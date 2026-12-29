import crypto from 'crypto';
import { Response, Router } from 'express';
import {
  FREE_SHIPPING_THRESHOLD_ETB,
  STANDARD_SHIPPING_FEE_ETB,
  TAX_RATE,
  formatETB,
  formatBirr,
  roundCurrency,
} from '../currency';
import { SqliteStore } from '../db';
import { requireInternalKey } from '../internalAuth';
import { ETHIOPIAN_CITIES } from '../catalogueMeta';
import { localizedError, requestLocale } from '../locale';
import {
  CartItemView,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentOutcomeMode,
  PaymentProvider,
} from '../types';
import { AuthenticatedRequest, IAuthService } from './authService';
import { ICatalogueService } from './catalogueService';
import { INotificationService } from './notificationService';
import { IPaymentService } from './paymentService';

export interface IOrderService {
  router: Router;
  listAllOrders(): Promise<OrderRecord[]> | OrderRecord[];
  getOrderById(orderId: string): Promise<OrderRecord | null> | OrderRecord | null;
}

type OrderAuthDep = Pick<IAuthService, 'requireAuth' | 'requireAdmin'>;
type OrderCatalogueDep = Pick<
  ICatalogueService,
  'getProductById' | 'checkAndReserveStock' | 'decrementStock' | 'restoreStock'
>;
type OrderPaymentDep = Pick<IPaymentService, 'charge' | 'getLatestPaymentForOrder'>;
type OrderNotificationDep = Pick<INotificationService, 'sendOrderEmail'>;

interface OrderRow {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  shipping_address: string;
  shipping_city: string;
  shipping_phone: string;
  locale: 'en' | 'am';
  status: OrderStatus;
  subtotal: number;
  shipping_fee: number;
  tax: number;
  total: number;
  payment_provider: PaymentProvider;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  sku: string;
  product_name: string;
  product_name_am: string;
  category: string;
  artwork_key: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'PAYMENT_FAILED', 'CANCELLED'],
  PAYMENT_FAILED: ['CANCELLED'],
  PAID: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function formatOrderMoney(amount: number, locale: 'en' | 'am'): string {
  return locale === 'am' ? formatBirr(amount, 0) : formatETB(amount, 0);
}

export class OrderService implements IOrderService {
  // Keys of payments currently being processed, so a double click cannot charge twice.
  // In-memory: valid because Compose runs a single order-service container.
  private readonly paymentsInFlight = new Set<string>();

  private async runExclusive(
    key: string,
    req: AuthenticatedRequest,
    res: Response,
    work: () => Promise<void>,
  ): Promise<void> {
    if (this.paymentsInFlight.has(key)) {
      res.status(409).json({
        error: localizedError(
          req,
          'A payment is already being processed. Please wait.',
          'ክፍያ አሁን በሂደት ላይ ነው። እባክዎ ይጠብቁ።',
        ),
      });
      return;
    }
    this.paymentsInFlight.add(key);
    try {
      await work();
    } finally {
      this.paymentsInFlight.delete(key);
    }
  }

  readonly router: Router;

  constructor(
    private readonly db: SqliteStore,
    private readonly auth: OrderAuthDep,
    private readonly catalogue: OrderCatalogueDep,
    private readonly payment: OrderPaymentDep,
    private readonly notifications: OrderNotificationDep,
  ) {
    this.router = Router();
    this.registerRoutes();
  }

  private async hydrateOrder(row: OrderRow): Promise<OrderRecord> {
    const itemRows = this.db.all<OrderItemRow>('SELECT * FROM order_items WHERE order_id = ?', [
      row.id,
    ]);
    const items: OrderItemRecord[] = itemRows.map((i) => ({
      id: i.id,
      orderId: i.order_id,
      productId: i.product_id,
      sku: i.sku,
      productName: i.product_name,
      productNameAm: i.product_name_am,
      category: i.category,
      artworkKey: i.artwork_key,
      unitPrice: Number(i.unit_price),
      quantity: Number(i.quantity),
      lineTotal: Number(i.line_total),
    }));
    let latestPayment = null;
    try {
      latestPayment = await this.payment.getLatestPaymentForOrder(row.id);
    } catch (err) {
      console.error(`OrderService: could not fetch payment for ${row.id}:`, err);
    }

    return {
      id: row.id,
      orderNumber: row.order_number,
      userId: row.user_id,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      shippingAddress: row.shipping_address,
      shippingCity: row.shipping_city,
      shippingPhone: row.shipping_phone,
      locale: row.locale === 'en' ? 'en' : 'am',
      status: row.status,
      subtotal: Number(row.subtotal),
      shippingFee: Number(row.shipping_fee),
      tax: Number(row.tax),
      total: Number(row.total),
      paymentProvider: row.payment_provider,
      latestPayment,
      items,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async listAllOrders(): Promise<OrderRecord[]> {
    const rows = this.db.all<OrderRow>('SELECT * FROM orders ORDER BY created_at DESC');
    return Promise.all(rows.map((r) => this.hydrateOrder(r)));
  }

  async getOrderById(orderId: string): Promise<OrderRecord | null> {
    const row = this.db.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [orderId]);
    return row ? this.hydrateOrder(row) : null;
  }

  private async getCartForUser(userId: string): Promise<{
    items: CartItemView[];
    subtotal: number;
    shippingFee: number;
    tax: number;
    total: number;
  }> {
    const rows = this.db.all<{ product_id: string; quantity: number }>(
      'SELECT product_id, quantity FROM cart_items WHERE user_id = ?',
      [userId],
    );
    const items: CartItemView[] = [];
    let subtotal = 0;

    for (const r of rows) {
      const product = await this.catalogue.getProductById(r.product_id);
      if (!product || !product.isActive) continue;
      const lineTotal = roundCurrency(product.price * r.quantity);
      subtotal += lineTotal;
      items.push({
        productId: r.product_id,
        quantity: r.quantity,
        product,
        lineTotal,
      });
    }

    subtotal = roundCurrency(subtotal);
    const shippingFee =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD_ETB ? 0 : STANDARD_SHIPPING_FEE_ETB;
    const tax = roundCurrency(subtotal * TAX_RATE);
    const total = roundCurrency(subtotal + shippingFee + tax);
    return { items, subtotal, shippingFee, tax, total };
  }

  private generateUniqueOrderNumber(): string {
    const year = new Date().getUTCFullYear();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = `MRC-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const exists = this.db.get<{ id: string }>('SELECT id FROM orders WHERE order_number = ?', [
        candidate,
      ]);
      if (!exists) return candidate;
    }
    return `MRC-${year}-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
  }

  private async safeSendEmail(
    input: Parameters<OrderNotificationDep['sendOrderEmail']>[0],
  ): Promise<{ email: Awaited<ReturnType<OrderNotificationDep['sendOrderEmail']>> | null; emailWarning?: string }> {
    try {
      const email = await this.notifications.sendOrderEmail(input);
      return { email };
    } catch (err) {
      console.error(`OrderService: notification email failed for order ${input.orderNumber}:`, err);
      return {
        email: null,
        emailWarning: 'Email notification service is temporarily unavailable; order action succeeded.',
      };
    }
  }

  private async safeRestoreStock(items: Array<{ productId: string; quantity: number }>): Promise<void> {
    try {
      await this.catalogue.restoreStock(items);
    } catch (err) {
      console.error('OrderService: failed to restore reserved stock:', err);
    }
  }

  private handleAsync(
    label: string,
    handler: (req: AuthenticatedRequest, res: Response) => Promise<void>,
  ) {
    return (req: AuthenticatedRequest, res: Response): void => {
      handler(req, res).catch((err) => {
        console.error(`OrderService error (${label}):`, err);
        if (!res.headersSent) {
          res.status(503).json({
            error: localizedError(
              req,
              'A required downstream service is temporarily unavailable. Please try again.',
              'አስፈላጊ አገልግሎት ለጊዜው አይገኝም። እንደገና ይሞክሩ።',
            ),
          });
        }
      });
    };
  }

  private registerRoutes(): void {
    // Persistent server-side cart
    this.router.get(
      '/cart',
      this.auth.requireAuth,
      this.handleAsync('GET /cart', async (req: AuthenticatedRequest, res: Response) => {
        res.json(await this.getCartForUser(req.user!.id));
      }),
    );

    this.router.post(
      '/cart/items',
      this.auth.requireAuth,
      this.handleAsync('POST /cart/items', async (req: AuthenticatedRequest, res: Response) => {
        const productId = String(req.body?.productId ?? '');
        const quantity = Number(req.body?.quantity ?? 1);
        const product = await this.catalogue.getProductById(productId);
        if (!product || !product.isActive) {
          res.status(404).json({ error: localizedError(req, 'Product not found.', 'እቃው አልተገኘም።') });
          return;
        }
        if (!Number.isInteger(quantity) || quantity < 1) {
          res.status(400).json({
            error: localizedError(req, 'Quantity must be a positive integer.', 'ብዛቱ አዎንታዊ ሙሉ ቁጥር መሆን አለበት።'),
          });
          return;
        }
        if (quantity > product.stock) {
          res.status(409).json({
            error: localizedError(
              req,
              `Only ${product.stock} unit(s) available.`,
              `${product.stock} ብቻ ይገኛል።`,
            ),
          });
          return;
        }

        const existing = this.db.get<{ quantity: number }>(
          'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
          [req.user!.id, productId],
        );
        const now = new Date().toISOString();
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          this.db.run(
            'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?',
            [nextQty, now, req.user!.id, productId],
          );
        } else {
          this.db.run(
            'INSERT INTO cart_items (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)',
            [req.user!.id, productId, quantity, now],
          );
        }
        res.json(await this.getCartForUser(req.user!.id));
      }),
    );

    this.router.patch(
      '/cart/items/:productId',
      this.auth.requireAuth,
      this.handleAsync('PATCH /cart/items/:productId', async (req: AuthenticatedRequest, res: Response) => {
        const productId = String(req.params.productId);
        const quantity = Number(req.body?.quantity);
        if (!Number.isInteger(quantity) || quantity < 0) {
          res.status(400).json({
            error: localizedError(req, 'Quantity must be 0 or greater.', 'ብዛቱ 0 ወይም ከዚያ በላይ መሆን አለበት።'),
          });
          return;
        }
        if (quantity === 0) {
          this.db.run('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [
            req.user!.id,
            productId,
          ]);
        } else {
          const product = await this.catalogue.getProductById(productId);
          if (!product) {
            res.status(404).json({ error: localizedError(req, 'Product not found.', 'እቃው አልተገኘም።') });
            return;
          }
          if (quantity > product.stock) {
            res.status(409).json({
              error: localizedError(
                req,
                `Only ${product.stock} unit(s) in stock.`,
                `በክምችት ${product.stock} ብቻ አለ።`,
              ),
            });
            return;
          }
          this.db.run(
            'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?',
            [quantity, new Date().toISOString(), req.user!.id, productId],
          );
        }
        res.json(await this.getCartForUser(req.user!.id));
      }),
    );

    // Sync guest cart items into user cart on login
    this.router.post(
      '/cart/sync',
      this.auth.requireAuth,
      this.handleAsync('POST /cart/sync', async (req: AuthenticatedRequest, res: Response) => {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        const now = new Date().toISOString();
        for (const raw of items) {
          const productId = String(raw?.productId ?? '');
          const qty = Number(raw?.quantity ?? 1);
          if (!productId || !Number.isInteger(qty) || qty < 1) continue;
          const product = await this.catalogue.getProductById(productId);
          if (!product || !product.isActive || product.stock < 1) continue;
          const existing = this.db.get<{ quantity: number }>(
            'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?',
            [req.user!.id, productId],
          );
          const targetQty = Math.min(product.stock, (existing?.quantity ?? 0) + qty);
          if (existing) {
            this.db.run(
              'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?',
              [targetQty, now, req.user!.id, productId],
            );
          } else {
            this.db.run(
              'INSERT INTO cart_items (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)',
              [req.user!.id, productId, targetQty, now],
            );
          }
        }
        res.json(await this.getCartForUser(req.user!.id));
      }),
    );

    // Sequential Checkout Orchestration (Catalogue -> Order -> Payment -> Notification)
    this.router.post(
      '/checkout',
      this.auth.requireAuth,
      this.handleAsync('POST /checkout', async (req: AuthenticatedRequest, res: Response) => {
        await this.runExclusive(`user:${req.user!.id}`, req, res, async () => {
          const isEnglish = requestLocale(req) === 'en';
          const shippingAddress = String(req.body?.shippingAddress ?? '').trim();
          const shippingCity = String(req.body?.shippingCity ?? '').trim();
          const shippingPhone = String(req.body?.shippingPhone ?? '').trim();
          const locale = req.body?.locale === 'en' ? 'en' : 'am';
          const orderMoney = (amount: number) => formatOrderMoney(amount, locale);
          const provider = String(req.body?.paymentProvider ?? 'sandbox_card') as PaymentProvider;
          const outcomeMode = (['approve', 'decline', 'timeout'].includes(req.body?.outcomeMode)
            ? req.body.outcomeMode
            : 'approve') as PaymentOutcomeMode;
          const accountHint = typeof req.body?.accountHint === 'string' ? req.body.accountHint : undefined;

          if (!shippingAddress || shippingAddress.length < 4) {
            res.status(400).json({
              error: isEnglish
                ? 'Please enter a complete delivery street address.'
                : 'የተሟላ የማድረሻ አድራሻ ያስገቡ።',
            });
            return;
          }
          if (!ETHIOPIAN_CITIES.includes(shippingCity as (typeof ETHIOPIAN_CITIES)[number])) {
            res.status(400).json({
              error: isEnglish
                ? 'Choose a valid Ethiopian delivery city.'
                : 'ትክክለኛ የኢትዮጵያ ማድረሻ ከተማ ይምረጡ።',
            });
            return;
          }
          if (!/^(?:09\d{8}|\+2519\d{8}|2519\d{8})$/.test(shippingPhone)) {
            res.status(400).json({
              error: isEnglish
                ? 'Please enter a valid contact phone number.'
                : 'ትክክለኛ የስልክ ቁጥር ያስገቡ።',
            });
            return;
          }

          const cart = await this.getCartForUser(req.user!.id);
          if (cart.items.length === 0) {
            res.status(400).json({
              error: isEnglish ? 'Your shopping cart is empty.' : 'የግዢ ቅርጫትዎ ባዶ ነው።',
            });
            return;
          }

          const cartItems = cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity }));

          // Step 1: Atomically reserve stock via Catalogue Service (in-process or HTTP)
          let stockCheck: { ok: boolean; error?: string };
          try {
            stockCheck = await this.catalogue.checkAndReserveStock(cartItems, requestLocale(req));
          } catch (err) {
            console.error('OrderService: catalogue stock reservation failed:', err);
            res.status(503).json({
              error: localizedError(
                req,
                'Catalogue service is temporarily unavailable. Please try again shortly.',
                'የካታሎግ አገልግሎት ለጊዜው አይገኝም። ትንሽ ቆይተው እንደገና ይሞክሩ።',
              ),
            });
            return;
          }
          if (!stockCheck.ok) {
            res.status(409).json({ error: stockCheck.error });
            return;
          }

          // Step 2: Create Order in PENDING_PAYMENT with guaranteed-unique order number
          const orderId = `ord-${crypto.randomUUID().slice(0, 10)}`;
          const orderNumber = this.generateUniqueOrderNumber();
          const now = new Date().toISOString();

          try {
            this.db.runBatch([
              {
                sql: `INSERT INTO orders (
                  id, order_number, user_id, customer_name, customer_email,
                  shipping_address, shipping_city, shipping_phone, locale, status,
                  subtotal, shipping_fee, tax, total, payment_provider, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                  orderId,
                  orderNumber,
                  req.user!.id,
                  req.user!.fullName,
                  req.user!.email,
                  shippingAddress,
                  shippingCity,
                  shippingPhone,
                  locale,
                  cart.subtotal,
                  cart.shippingFee,
                  cart.tax,
                  cart.total,
                  provider,
                  now,
                  now,
                ],
              },
              ...cart.items.map((item) => ({
                sql: `INSERT INTO order_items (
                  id, order_id, product_id, sku, product_name, product_name_am, category,
                  artwork_key, unit_price, quantity, line_total
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                  `oi-${crypto.randomUUID().slice(0, 8)}`,
                  orderId,
                  item.productId,
                  item.product.sku,
                  item.product.nameEn,
                  item.product.nameAm,
                  item.product.category,
                  item.product.artworkKey,
                  item.product.price,
                  item.quantity,
                  item.lineTotal,
                ],
              })),
            ]);
          } catch (err) {
            await this.safeRestoreStock(cartItems);
            throw err;
          }

          // Step 3: Execute charge through Payment Adapter Service (in-process or HTTP)
          let paymentRecord;
          try {
            paymentRecord = await this.payment.charge({
              orderId,
              amount: cart.total,
              provider,
              outcomeMode,
              locale,
              accountHint,
            });
          } catch (err) {
            console.error('OrderService: payment service unavailable during checkout:', err);
            await this.safeRestoreStock(cartItems);
            this.db.run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [
              'PAYMENT_FAILED',
              new Date().toISOString(),
              orderId,
            ]);
            res.status(503).json({
              error: localizedError(
                req,
                'Payment service is temporarily unavailable. Reserved stock has been released.',
                'የክፍያ አገልግሎት ለጊዜው አይገኝም። የተያዘው ክምችት ተመልሷል።',
              ),
              order: await this.getOrderById(orderId),
            });
            return;
          }

          // Step 4: Branch on payment result & send best-effort email through Notification Service
          if (paymentRecord.status === 'SUCCEEDED') {
            this.db.runBatch([
              { sql: 'DELETE FROM cart_items WHERE user_id = ?', params: [req.user!.id] },
              {
                sql: 'UPDATE orders SET status = ?, updated_at = ? WHERE id = ?',
                params: ['PAID', new Date().toISOString(), orderId],
              },
            ]);

            const emailResult = await this.safeSendEmail({
              orderId,
              orderNumber,
              recipientEmail: req.user!.email,
              recipientName: req.user!.fullName,
              eventType: 'ORDER_CONFIRMED',
              subject: locale === 'am'
                ? `የትዕዛዝ ማረጋገጫ: ${orderNumber} (${orderMoney(cart.total)})`
                : `Order Confirmed: ${orderNumber} (${orderMoney(cart.total)})`,
              bodyText: locale === 'am'
                ? `ሰላም ${req.user!.fullName},\n\nከመርካቶ ስለገዙ እናመሰግናለን። የሙከራ ክፍያዎ ተረጋግጧል።\n\nየትዕዛዝ ቁጥር: ${orderNumber}\nየክፍያ ማጣቀሻ: ${paymentRecord.reference} (${paymentRecord.maskedAccount})\nእቃዎች:\n${cart.items
                  .map((i) => `- ${i.quantity} × ${i.product.nameAm || i.product.nameEn} (${orderMoney(i.lineTotal)})`)
                  .join('\n')}\n\nንዑስ ድምር: ${orderMoney(cart.subtotal)}\nማድረስ: ${cart.shippingFee === 0 ? 'ነፃ' : orderMoney(cart.shippingFee)}\nተ.እ.ታ: ${orderMoney(cart.tax)}\nጠቅላላ: ${orderMoney(cart.total)}\n\nየማድረሻ አድራሻ: ${shippingAddress}, ${shippingCity}\nስልክ: ${shippingPhone}\n\n— የመርካቶ ትዕዛዝ አገልግሎት`
                : `Hello ${req.user!.fullName},\n\nThank you for your order with Merkato. Your demo payment has been authorized.\n\nOrder number: ${orderNumber}\nPayment reference: ${paymentRecord.reference} (${paymentRecord.maskedAccount})\nItems:\n${cart.items
                  .map((i) => `- ${i.quantity} × ${i.product.nameEn} (${orderMoney(i.lineTotal)})`)
                  .join('\n')}\n\nSubtotal: ${orderMoney(cart.subtotal)}\nDelivery: ${cart.shippingFee === 0 ? 'Free' : orderMoney(cart.shippingFee)}\nVAT: ${orderMoney(cart.tax)}\nTotal: ${orderMoney(cart.total)}\n\nDelivery address: ${shippingAddress}, ${shippingCity}\nPhone: ${shippingPhone}\n\n— Merkato Orders`,
            });

            res.status(201).json({
              order: await this.getOrderById(orderId),
              payment: paymentRecord,
              email: emailResult.email,
              ...(emailResult.emailWarning ? { emailWarning: emailResult.emailWarning } : {}),
            });
            return;
          }

          // Payment Declined or Timeout — release reserved stock, mark order PAYMENT_FAILED
          await this.safeRestoreStock(cartItems);
          this.db.run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [
            'PAYMENT_FAILED',
            new Date().toISOString(),
            orderId,
          ]);
          const emailResult = await this.safeSendEmail({
            orderId,
            orderNumber,
            recipientEmail: req.user!.email,
            recipientName: req.user!.fullName,
            eventType: 'PAYMENT_FAILED',
            subject: locale === 'am' ? `የክፍያ ሙከራ አልተሳካም: ${orderNumber}` : `Payment failed for order ${orderNumber}`,
            bodyText: locale === 'am'
              ? `ሰላም ${req.user!.fullName},\n\nለትዕዛዝ ${orderNumber} የተደረገው የሙከራ ክፍያ አልተሳካም።\nምክንያት: ${paymentRecord.failureReason}\nማጣቀሻ: ${paymentRecord.reference}\nመጠን: ${orderMoney(cart.total)}\n\nክምችቱ ተመልሷል፤ እውነተኛ ገንዘብ አልተቀነሰም። ከትዕዛዞች ገጽ እንደገና መሞከር ይችላሉ።\n\n— የመርካቶ ክፍያ`
              : `Hello ${req.user!.fullName},\n\nThe demo payment attempt for order ${orderNumber} did not succeed.\nReason: ${paymentRecord.failureReason}\nReference: ${paymentRecord.reference}\nAmount: ${orderMoney(cart.total)}\n\nInventory has been released and no real funds were captured. Retry from your Orders page.\n\n— Merkato Payments`,
          });

          res.status(402).json({
            error: paymentRecord.failureReason || localizedError(req, 'Payment failed.', 'ክፍያው አልተሳካም።'),
            order: await this.getOrderById(orderId),
            payment: paymentRecord,
            email: emailResult.email,
            ...(emailResult.emailWarning ? { emailWarning: emailResult.emailWarning } : {}),
          });
        });
      }),
    );

    // Retry payment on a PAYMENT_FAILED order
    this.router.post(
      '/:id/retry-payment',
      this.auth.requireAuth,
      this.handleAsync('POST /:id/retry-payment', async (req: AuthenticatedRequest, res: Response) => {
        await this.runExclusive(`order:${String(req.params.id)}`, req, res, async () => {
          const orderId = String(req.params.id);
          const order = await this.getOrderById(orderId);
          if (!order) {
            res.status(404).json({ error: localizedError(req, 'Order not found.', 'ትዕዛዙ አልተገኘም።') });
            return;
          }
          if (order.userId !== req.user!.id && req.user!.role !== 'admin') {
            res.status(403).json({ error: localizedError(req, 'Access denied.', 'መዳረሻ ተከልክሏል።') });
            return;
          }
          if (order.status !== 'PAYMENT_FAILED') {
            res.status(409).json({
              error: localizedError(
                req,
                'Only failed-payment orders can be retried.',
                'እንደገና መሞከር የሚቻለው ክፍያቸው ያልተሳካ ትዕዛዞችን ብቻ ነው።',
              ),
            });
            return;
          }

          const orderItems = order.items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
          let stockCheck: { ok: boolean; error?: string };
          try {
            stockCheck = await this.catalogue.checkAndReserveStock(orderItems, requestLocale(req));
          } catch (err) {
            console.error('OrderService: catalogue service unavailable on retry:', err);
            res.status(503).json({
              error: localizedError(
                req,
                'Catalogue service is temporarily unavailable. Please try again shortly.',
                'የካታሎግ አገልግሎት ለጊዜው አይገኝም። ትንሽ ቆይተው እንደገና ይሞክሩ።',
              ),
            });
            return;
          }
          if (!stockCheck.ok) {
            res.status(409).json({ error: stockCheck.error });
            return;
          }

          const provider = (req.body?.paymentProvider ?? order.paymentProvider) as PaymentProvider;
          const outcomeMode = (['approve', 'decline', 'timeout'].includes(req.body?.outcomeMode)
            ? req.body.outcomeMode
            : 'approve') as PaymentOutcomeMode;

          let paymentRecord;
          try {
            paymentRecord = await this.payment.charge({
              orderId,
              amount: order.total,
              provider,
              outcomeMode,
              locale: order.locale,
            });
          } catch (err) {
            console.error('OrderService: payment service unavailable on retry:', err);
            await this.safeRestoreStock(orderItems);
            res.status(503).json({
              error: localizedError(
                req,
                'Payment service is temporarily unavailable. Reserved stock has been released.',
                'የክፍያ አገልግሎት ለጊዜው አይገኝም። የተያዘው ክምችት ተመልሷል።',
              ),
              order: await this.getOrderById(orderId),
            });
            return;
          }

          if (paymentRecord.status === 'SUCCEEDED') {
            this.db.run(
              'UPDATE orders SET status = ?, payment_provider = ?, updated_at = ? WHERE id = ?',
              ['PAID', provider, new Date().toISOString(), orderId],
            );
            const emailResult = await this.safeSendEmail({
              orderId,
              orderNumber: order.orderNumber,
              recipientEmail: order.customerEmail,
              recipientName: order.customerName,
              eventType: 'ORDER_CONFIRMED',
              subject: order.locale === 'am'
                ? `ክፍያ ተረጋግጧል: ${order.orderNumber}`
                : `Payment received — order confirmed: ${order.orderNumber}`,
              bodyText: order.locale === 'am'
                ? `ሰላም ${order.customerName},\n\nየእንደገና የሙከራ ክፍያዎ ተሳክቷል።\nትዕዛዝ: ${order.orderNumber}\nማጣቀሻ: ${paymentRecord.reference}\nመጠን: ${formatOrderMoney(order.total, order.locale)}\n\n— የመርካቶ ትዕዛዝ አገልግሎት`
                : `Hello ${order.customerName},\n\nYour demo retry payment succeeded.\nOrder: ${order.orderNumber}\nReference: ${paymentRecord.reference}\nAmount: ${formatOrderMoney(order.total, order.locale)}\n\n— Merkato Orders`,
            });
            res.json({
              order: await this.getOrderById(orderId),
              payment: paymentRecord,
              email: emailResult.email,
              ...(emailResult.emailWarning ? { emailWarning: emailResult.emailWarning } : {}),
            });
            return;
          }

          await this.safeRestoreStock(orderItems);
          res.status(402).json({
            error: paymentRecord.failureReason || localizedError(req, 'Retry payment failed.', 'እንደገና የተደረገው ክፍያ አልተሳካም።'),
            order: await this.getOrderById(orderId),
            payment: paymentRecord,
          });
        });
      }),
    );

    // Private internal orders endpoint for Report Service container
    this.router.get(
      '/internal/all',
      requireInternalKey,
      this.handleAsync('GET /internal/all', async (_req, res: Response) => {
        res.json({ orders: await this.listAllOrders() });
      }),
    );

    // Current user's orders
    this.router.get(
      '/mine',
      this.auth.requireAuth,
      this.handleAsync('GET /mine', async (req: AuthenticatedRequest, res: Response) => {
        const rows = this.db.all<OrderRow>(
          'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
          [req.user!.id],
        );
        res.json({ orders: await Promise.all(rows.map((r) => this.hydrateOrder(r))) });
      }),
    );

    // All orders (Admin only)
    this.router.get(
      '/',
      this.auth.requireAdmin,
      this.handleAsync('GET /', async (_req: AuthenticatedRequest, res: Response) => {
        res.json({ orders: await this.listAllOrders() });
      }),
    );

    // Single order lookup
    this.router.get(
      '/:id',
      this.auth.requireAuth,
      this.handleAsync('GET /:id', async (req: AuthenticatedRequest, res: Response) => {
        const order = await this.getOrderById(String(req.params.id));
        if (!order) {
          res.status(404).json({ error: localizedError(req, 'Order not found.', 'ትዕዛዙ አልተገኘም።') });
          return;
        }
        if (order.userId !== req.user!.id && req.user!.role !== 'admin') {
          res.status(403).json({ error: localizedError(req, 'Access denied.', 'መዳረሻ ተከልክሏል።') });
          return;
        }
        res.json({ order });
      }),
    );

    // Admin status transition with stock restore on cancel & fault-tolerant email notification
    this.router.patch(
      '/:id/status',
      this.auth.requireAdmin,
      this.handleAsync('PATCH /:id/status', async (req: AuthenticatedRequest, res: Response) => {
        const orderId = String(req.params.id);
        const nextStatus = String(req.body?.status ?? '') as OrderStatus;
        const order = await this.getOrderById(orderId);
        if (!order) {
          res.status(404).json({ error: localizedError(req, 'Order not found.', 'ትዕዛዙ አልተገኘም።') });
          return;
        }
        const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
        if (!allowed.includes(nextStatus)) {
          res.status(400).json({
            error: localizedError(
              req,
              `Cannot move order from ${order.status} to ${nextStatus}.`,
              `ትዕዛዙን ከ${order.status} ወደ ${nextStatus} ማዘዋወር አይቻልም።`,
            ),
          });
          return;
        }

        if (nextStatus === 'CANCELLED' && ['PAID', 'PROCESSING'].includes(order.status)) {
          try {
            await this.catalogue.restoreStock(
              order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
            );
          } catch (err) {
            console.error('OrderService: failed to restore stock on cancel:', err);
            res.status(503).json({
              error: localizedError(
                req,
                'Catalogue service is temporarily unavailable; order cancellation was not applied.',
                'የካታሎግ አገልግሎት ለጊዜው አይገኝም፤ የትዕዛዙ ስረዛ አልተተገበረም።',
              ),
            });
            return;
          }
        }

        this.db.run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [
          nextStatus,
          new Date().toISOString(),
          orderId,
        ]);

        const eventMap: Partial<
          Record<OrderStatus, 'ORDER_PROCESSING' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_CANCELLED'>
        > = {
          PROCESSING: 'ORDER_PROCESSING',
          SHIPPED: 'ORDER_SHIPPED',
          DELIVERED: 'ORDER_DELIVERED',
          CANCELLED: 'ORDER_CANCELLED',
        };
        const eventType = eventMap[nextStatus];
        let emailWarning: string | undefined;
        if (eventType) {
          const subjectMap = order.locale === 'am'
            ? {
                ORDER_PROCESSING: `ትዕዛዝ ${order.orderNumber} በመዘጋጀት ላይ ነው`,
                ORDER_SHIPPED: `ትዕዛዝ ${order.orderNumber} ተልኳል`,
                ORDER_DELIVERED: `ትዕዛዝ ${order.orderNumber} ደርሷል`,
                ORDER_CANCELLED: `ትዕዛዝ ${order.orderNumber} ተሰርዟል`,
              }
            : {
                ORDER_PROCESSING: `Order ${order.orderNumber} is being prepared`,
                ORDER_SHIPPED: `Your order ${order.orderNumber} has shipped`,
                ORDER_DELIVERED: `Order ${order.orderNumber} delivered`,
                ORDER_CANCELLED: `Order ${order.orderNumber} cancelled`,
              };
          const messageMap = order.locale === 'am'
            ? {
                ORDER_PROCESSING: `የትዕዛዝ ${order.orderNumber} ዕቃዎች እየተዘጋጁ ነው።`,
                ORDER_SHIPPED: `የትዕዛዝ ${order.orderNumber} ጥቅል ወደ ${order.shippingAddress}, ${order.shippingCity} ተልኳል።`,
                ORDER_DELIVERED: `ትዕዛዝ ${order.orderNumber} እንደደረሰ ተመዝግቧል። ስለመረጡን እናመሰግናለን።`,
                ORDER_CANCELLED: `ትዕዛዝ ${order.orderNumber} ተሰርዟል፤ የተያዘው ክምችት ወደ ሱቅ ተመልሷል።`,
              }
            : {
                ORDER_PROCESSING: `Our team is preparing the items in order ${order.orderNumber}.`,
                ORDER_SHIPPED: `Order ${order.orderNumber} is on the way to ${order.shippingAddress}, ${order.shippingCity}.`,
                ORDER_DELIVERED: `Order ${order.orderNumber} has been marked delivered. Thank you for choosing Merkato.`,
                ORDER_CANCELLED: `Order ${order.orderNumber} was cancelled and the reserved inventory returned to stock.`,
              };
          const emailResult = await this.safeSendEmail({
            orderId,
            orderNumber: order.orderNumber,
            recipientEmail: order.customerEmail,
            recipientName: order.customerName,
            eventType,
            subject: subjectMap[eventType],
            bodyText: order.locale === 'am'
              ? `ሰላም ${order.customerName},\n\n${messageMap[eventType]}\n\nጠቅላላ ዋጋ: ${formatOrderMoney(order.total, order.locale)}\n\n— የመርካቶ ማድረሻ`
              : `Hello ${order.customerName},\n\n${messageMap[eventType]}\n\nOrder total: ${formatOrderMoney(order.total, order.locale)}\n\n— Merkato Delivery`,
          });
          emailWarning = emailResult.emailWarning;
        }

        res.json({
          order: await this.getOrderById(orderId),
          ...(emailWarning ? { emailWarning } : {}),
        });
      }),
    );
  }
}
