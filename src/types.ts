import { ProductCategory } from './lib/catalogueMeta';

export type { ProductCategory } from './lib/catalogueMeta';

export type UserRole = 'customer' | 'admin';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameAm: string;
  name: string;
  brandEn: string;
  brandAm: string;
  brand: string;
  category: ProductCategory;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  rating: number;
  reviewCount: number;
  artworkKey: string;
  summaryEn: string;
  summaryAm: string;
  summary: string;
  descriptionEn: string;
  descriptionAm: string;
  description: string;
  specsEn: Record<string, string>;
  specsAm: Record<string, string>;
  specs: Record<string, string>;
  featured: boolean;
  deliveryDays: number;
  isActive: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  product: Product;
  lineTotal: number;
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED';

export type PaymentProvider =
  | 'sandbox_card'
  | 'chapa_sandbox'
  | 'cbe_sandbox'
  | 'stripe_test'
  | 'telebirr_sandbox';

export type PaymentOutcomeMode = 'approve' | 'decline' | 'timeout';

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
  status: 'SUCCEEDED' | 'DECLINED' | 'TIMEOUT';
  failureReason: string | null;
  maskedAccount: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  sku: string;
  productName: string;
  productNameAm: string;
  category: string;
  artworkKey: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPhone: string;
  locale: 'en' | 'am';
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
  paymentProvider: PaymentProvider;
  latestPayment: PaymentRecord | null;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationEmail {
  id: string;
  messageId: string;
  orderId: string | null;
  orderNumber: string | null;
  recipientEmail: string;
  recipientName: string;
  senderEmail: string;
  subject: string;
  eventType:
    | 'ORDER_CONFIRMED'
    | 'PAYMENT_FAILED'
    | 'ORDER_PROCESSING'
    | 'ORDER_SHIPPED'
    | 'ORDER_DELIVERED'
    | 'ORDER_CANCELLED';
  bodyText: string;
  isRead: boolean;
  createdAt: string;
}

export interface SalesReportData {
  generatedAt: string;
  filters: {
    startDate?: string;
    endDate?: string;
    status?: string;
    category?: string;
    search?: string;
  };
  summary: {
    totalRevenue: number;
    grossOrderValue: number;
    totalOrders: number;
    paidOrders: number;
    failedOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
    paymentSuccessRate: number;
    totalUnitsSold: number;
  };
  revenueByCategory: Array<{ category: string; revenue: number; units: number }>;
  ordersByStatus: Array<{ status: string; count: number; total: number }>;
  dailySales: Array<{ date: string; revenue: number; orders: number }>;
  topProducts: Array<{ productName: string; sku: string; category: string; units: number; revenue: number }>;
  orders: Order[];
}

export interface PaymentProviderInfo {
  id: PaymentProvider;
  label: string;
  description: string;
}

export type AppView = 'storefront' | 'orders' | 'inbox' | 'admin';
