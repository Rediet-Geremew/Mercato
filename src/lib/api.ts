import {
  CartState,
  NotificationEmail,
  Order,
  OrderStatus,
  PaymentOutcomeMode,
  PaymentProvider,
  PaymentProviderInfo,
  PaymentRecord,
  Product,
  ProductCategory,
  SalesReportData,
  User,
} from '../types';

// In-memory JWT token store (never persisted in localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly payload?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  const locale = typeof window === 'undefined' ? null : window.localStorage.getItem('mercato.locale');
  headers['Accept-Language'] = locale === 'en' ? 'en' : 'am';
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`/api${path}`, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }
  return data as T;
}

async function downloadFile(path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  const locale = typeof window === 'undefined' ? null : window.localStorage.getItem('mercato.locale');
  headers['Accept-Language'] = locale === 'en' ? 'en' : 'am';
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  const res = await fetch(`/api${path}`, { headers });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error) msg = json.error;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(msg, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  auth: {
    bootstrapStatus: () =>
      request<{
        adminClaimed: boolean;
        envPasscodeConfigured: boolean;
        requiresAdminSetup: boolean;
      }>('/auth/bootstrap-status'),
    setupAdmin: (payload: { fullName: string; email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/setup-admin', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    register: (payload: { fullName: string; email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    me: () => request<{ user: User }>('/auth/me'),
  },

  catalogue: {
    list: (params: {
      search?: string;
      category?: string;
      inStock?: boolean;
      maxPrice?: number;
      sort?: string;
      includeInactive?: boolean;
    } = {}) => {
      const qs = new URLSearchParams();
      if (params.search) qs.set('search', params.search);
      if (params.category && params.category !== 'All') qs.set('category', params.category);
      if (params.inStock) qs.set('inStock', 'true');
      if (params.maxPrice) qs.set('maxPrice', String(params.maxPrice));
      if (params.sort) qs.set('sort', params.sort);
      if (params.includeInactive) qs.set('includeInactive', 'true');
      const query = qs.toString();
      return request<{ products: Product[]; total: number }>(
        `/catalogue/products${query ? `?${query}` : ''}`,
      );
    },
    categories: () =>
      request<{ categories: Array<{ category: string; count: number }> }>('/catalogue/categories'),
    create: (payload: {
      nameEn: string;
      nameAm: string;
      brandEn: string;
      brandAm: string;
      sku?: string;
      category: ProductCategory;
      price: number;
      compareAtPrice?: number | null;
      stock: number;
      artworkKey: string;
      summaryEn: string;
      summaryAm: string;
      description?: string;
      descriptionAm?: string;
      deliveryDays?: number;
    }) =>
      request<{ product: Product }>('/catalogue/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (
      id: string,
      payload: Partial<{
        name: string;
        brand: string;
        category: ProductCategory;
        price: number;
        stock: number;
        summary: string;
        isActive: boolean;
      }>,
    ) =>
      request<{ product: Product }>(`/catalogue/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    archive: (id: string) =>
      request<{ archived: boolean; id: string }>(`/catalogue/products/${id}`, {
        method: 'DELETE',
      }),
  },

  orders: {
    getCart: () => request<CartState>('/orders/cart'),
    addToCart: (productId: string, quantity = 1) =>
      request<CartState>('/orders/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      }),
    updateCartItem: (productId: string, quantity: number) =>
      request<CartState>(`/orders/cart/items/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      }),
    syncCart: (items: Array<{ productId: string; quantity: number }>) =>
      request<CartState>('/orders/cart/sync', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
    checkout: (payload: {
      shippingAddress: string;
      shippingCity: string;
      shippingPhone: string;
      locale: 'en' | 'am';
      paymentProvider: PaymentProvider;
      outcomeMode: PaymentOutcomeMode;
      accountHint?: string;
    }) =>
      request<{ order: Order; payment: PaymentRecord; email: NotificationEmail }>(
        '/orders/checkout',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    retryPayment: (
      orderId: string,
      payload: { paymentProvider: PaymentProvider; outcomeMode: PaymentOutcomeMode },
    ) =>
      request<{ order: Order; payment: PaymentRecord; email?: NotificationEmail }>(
        `/orders/${orderId}/retry-payment`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    mine: () => request<{ orders: Order[] }>('/orders/mine'),
    listAll: () => request<{ orders: Order[] }>('/orders'),
    updateStatus: (orderId: string, status: OrderStatus) =>
      request<{ order: Order }>(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },

  payments: {
    providers: () => request<{ providers: PaymentProviderInfo[] }>('/payments/providers'),
    ledger: () => request<{ payments: PaymentRecord[] }>('/payments/ledger'),
  },

  notifications: {
    messages: (params: { eventType?: string; search?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.eventType && params.eventType !== 'ALL') qs.set('eventType', params.eventType);
      if (params.search) qs.set('search', params.search);
      const query = qs.toString();
      return request<{ messages: NotificationEmail[]; unreadCount: number }>(
        `/notifications/messages${query ? `?${query}` : ''}`,
      );
    },
    markRead: (id: string) =>
      request<{ ok: boolean }>(`/notifications/messages/${id}/read`, { method: 'PATCH' }),
    markAllRead: () =>
      request<{ ok: boolean }>('/notifications/messages/mark-all-read', { method: 'POST' }),
  },

  reports: {
    sales: (params: {
      startDate?: string;
      endDate?: string;
      status?: string;
      category?: string;
      search?: string;
    } = {}) => {
      const qs = new URLSearchParams();
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      if (params.status && params.status !== 'ALL') qs.set('status', params.status);
      if (params.category && params.category !== 'ALL') qs.set('category', params.category);
      if (params.search) qs.set('search', params.search);
      const query = qs.toString();
      return request<SalesReportData>(`/reports/sales${query ? `?${query}` : ''}`);
    },
    downloadPdf: (params: Record<string, string | undefined>) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'ALL') qs.set(k, v);
      });
      return downloadFile(`/reports/export/pdf?${qs.toString()}`, 'mercato-sales-report.pdf');
    },
    downloadExcel: (params: Record<string, string | undefined>) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'ALL') qs.set(k, v);
      });
      return downloadFile(`/reports/export/xlsx?${qs.toString()}`, 'mercato-sales-report.xlsx');
    },
  },

  openApi: () => request<Record<string, unknown>>('/openapi.json'),
};
