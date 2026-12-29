import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import { CURRENCY_CODE, roundCurrency } from '../currency';
import { SqliteStore } from '../db';
import { requireInternalKey } from '../internalAuth';
import { localizedError } from '../locale';
import {
  PaymentOutcomeMode,
  PaymentProvider,
  PaymentRecord,
  PaymentStatus,
} from '../types';
import { IAuthService } from './authService';

export interface ChargeRequest {
  orderId: string;
  amount: number;
  provider: PaymentProvider;
  outcomeMode: PaymentOutcomeMode;
  locale?: 'en' | 'am';
  accountHint?: string;
}

export interface IPaymentService {
  router: Router;
  charge(req: ChargeRequest): Promise<PaymentRecord> | PaymentRecord;
  getLatestPaymentForOrder(orderId: string): Promise<PaymentRecord | null> | PaymentRecord | null;
  listPaymentsForOrder(orderId: string): PaymentRecord[];
}

interface PaymentRow {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failure_reason: string | null;
  masked_account: string;
  created_at: string;
}

const VALID_PROVIDERS: PaymentProvider[] = [
  'sandbox_card',
  'chapa_sandbox',
  'cbe_sandbox',
  'telebirr_sandbox',
  'stripe_test',
];

function mapPayment(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    orderId: row.order_id,
    provider: row.provider,
    reference: row.reference,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    failureReason: row.failure_reason,
    maskedAccount: row.masked_account,
    createdAt: row.created_at,
  };
}

function formatMaskedAccount(provider: PaymentProvider, hint?: string): string {
  const digits = (hint ?? '').replace(/\D/g, '').slice(-4) || '4242';
  switch (provider) {
    case 'chapa_sandbox':
      return `Chapa •••• ${digits}`;
    case 'cbe_sandbox':
      return `CBE-***${digits}`;
    case 'telebirr_sandbox':
      return `Telebirr-***${digits}`;
    case 'stripe_test':
      return `Visa •••• ${digits}`;
    default:
      return `Sandbox •••• ${digits}`;
  }
}

export class PaymentService implements IPaymentService {
  readonly router: Router;

  constructor(
    private readonly db: SqliteStore,
    private readonly auth: Pick<IAuthService, 'requireAuth' | 'requireAdmin'>,
  ) {
    this.router = Router();
    this.registerRoutes();
  }

  charge(req: ChargeRequest): PaymentRecord {
    const provider: PaymentProvider = VALID_PROVIDERS.includes(req.provider)
      ? req.provider
      : 'sandbox_card';
    const id = `pay-${crypto.randomUUID().slice(0, 10)}`;
    const reference = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const createdAt = new Date().toISOString();

    let status: PaymentStatus = 'SUCCEEDED';
    let failureReason: string | null = null;

    if (req.outcomeMode === 'decline') {
      status = 'DECLINED';
      failureReason = req.locale === 'en'
        ? 'The demo payment was declined.'
        : 'የሙከራ ክፍያው ውድቅ ሆኗል።';
    } else if (req.outcomeMode === 'timeout') {
      status = 'TIMEOUT';
      failureReason = req.locale === 'en'
        ? 'The demo payment timed out before confirmation. Please retry.'
        : 'የሙከራ ክፍያው ከማረጋገጡ በፊት ጊዜው አልቋል። እንደገና ይሞክሩ።';
    }

    const maskedAccount = formatMaskedAccount(provider, req.accountHint);

    this.db.run(
      `INSERT INTO payments (
        id, order_id, provider, reference, amount, currency,
        status, failure_reason, masked_account, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.orderId,
        provider,
        reference,
        roundCurrency(req.amount),
        CURRENCY_CODE,
        status,
        failureReason,
        maskedAccount,
        createdAt,
      ],
    );

    return {
      id,
      orderId: req.orderId,
      provider,
      reference,
      amount: roundCurrency(req.amount),
      currency: CURRENCY_CODE,
      status,
      failureReason,
      maskedAccount,
      createdAt,
    };
  }

  getLatestPaymentForOrder(orderId: string): PaymentRecord | null {
    const row = this.db.get<PaymentRow>(
      'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1',
      [orderId],
    );
    return row ? mapPayment(row) : null;
  }

  listPaymentsForOrder(orderId: string): PaymentRecord[] {
    const rows = this.db.all<PaymentRow>(
      'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC',
      [orderId],
    );
    return rows.map(mapPayment);
  }

  private registerRoutes(): void {
    this.router.get('/providers', (_req: Request, res: Response) => {
      res.json({
        currency: CURRENCY_CODE,
        providers: [
          {
            id: 'sandbox_card',
            label: 'Sandbox Card (Mock ETB)',
            description: 'Simulated debit/credit authorization adapter in ETB (no real charges)',
          },
          {
            id: 'chapa_sandbox',
            label: 'Chapa Test Mode (Sandbox ETB)',
            description: 'Ethiopian digital gateway mock adapter in ETB (no real charges)',
          },
          {
            id: 'cbe_sandbox',
            label: 'CBE Birr Sandbox (Mock ETB)',
            description: 'Commercial Bank mobile payment mock adapter in ETB (no real charges)',
          },
          {
            id: 'telebirr_sandbox',
            label: 'Telebirr Demo (Mock ETB)',
            description: 'Telebirr mobile payment mock adapter in ETB (no real charges)',
          },
          {
            id: 'stripe_test',
            label: 'Stripe Test Mode (Sandbox ETB)',
            description: 'International card test-mode mock adapter in ETB (no real charges)',
          },
        ],
      });
    });

    this.router.get('/ledger', this.auth.requireAdmin, (_req: Request, res: Response) => {
      const rows = this.db.all<PaymentRow>('SELECT * FROM payments ORDER BY created_at DESC LIMIT 100');
      res.json({ payments: rows.map(mapPayment) });
    });

    // Private internal endpoints for container-to-container calls from Order Service
    this.router.post('/internal/charge', requireInternalKey, (req: Request, res: Response) => {
      const body = req.body as Partial<ChargeRequest>;
      if (!body.orderId || typeof body.amount !== 'number' || !Number.isFinite(body.amount)) {
        res.status(400).json({
          error: localizedError(req, 'Invalid payment charge payload.', 'የክፍያ ጥያቄው ልክ አይደለም።'),
        });
        return;
      }
      const record = this.charge({
        orderId: String(body.orderId),
        amount: body.amount,
        provider: (body.provider || 'sandbox_card') as PaymentProvider,
        outcomeMode: (['approve', 'decline', 'timeout'].includes(String(body.outcomeMode))
          ? body.outcomeMode
          : 'approve') as PaymentOutcomeMode,
        locale: body.locale === 'en' ? 'en' : 'am',
        accountHint: typeof body.accountHint === 'string' ? body.accountHint : undefined,
      });
      res.status(201).json({ payment: record });
    });

    this.router.get(
      '/internal/orders/:orderId/latest',
      requireInternalKey,
      (req: Request, res: Response) => {
        const payment = this.getLatestPaymentForOrder(String(req.params.orderId));
        res.json({ payment });
      },
    );
  }
}
