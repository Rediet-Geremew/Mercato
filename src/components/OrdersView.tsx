import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  Package,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLocale } from '../lib/i18n';
import { Order, OrderStatus, User } from '../types';
import { ProductArtwork } from './ProductArtwork';

interface OrdersViewProps {
  user: User | null;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
  onViewInbox: () => void;
  onBrowseStore: () => void;
  onRefreshTrigger: number;
}

const STEPS: OrderStatus[] = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export const OrdersView: React.FC<OrdersViewProps> = ({
  user,
  onOpenAuth,
  onViewInbox,
  onBrowseStore,
  onRefreshTrigger,
}) => {
  const { t, money, productName, statusLabel, paymentProviderLabel, date } = useLocale();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);

  const loadOrders = React.useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.orders.mine();
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    } finally {
      setLoading(false);
    }
  }, [user, t]);

  React.useEffect(() => {
    loadOrders();
  }, [loadOrders, onRefreshTrigger]);

  const handleRetryPayment = async (order: Order) => {
    setRetryingId(order.id);
    setError(null);
    try {
      await api.orders.retryPayment(order.id, {
        paymentProvider: order.paymentProvider,
        outcomeMode: 'approve',
      });
      await loadOrders();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    } finally {
      setRetryingId(null);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">{t('yourOrders')}</h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          {t('signInToTrack')}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] text-sm font-semibold px-5 py-2.5 rounded-md cursor-pointer"
          >
            {t('signIn')}
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="bg-[#075E54] hover:bg-[#128C7E] text-white text-sm font-semibold px-5 py-2.5 rounded-md cursor-pointer"
          >
            {t('createAccount')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('yourOrders')}</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {t('ordersFor', { count: orders.length, email: user.email })}
          </p>
        </div>
        <button
          type="button"
          onClick={onViewInbox}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline cursor-pointer"
        >
          <Mail className="w-4 h-4" />
          <span>{t('viewInbox')}</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-md px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 bg-white border border-slate-200 rounded-md animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md py-16 text-center px-6">
          <Truck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">{t('noOrders')}</h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            {t('noOrdersBody')}
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] text-sm font-semibold px-5 py-2.5 rounded-md cursor-pointer"
          >
            {t('browseProducts')}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const currentIdx = STEPS.indexOf(order.status);
            const isFailed = order.status === 'PAYMENT_FAILED';
            const isCancelled = order.status === 'CANCELLED';

            return (
              <article
                key={order.id}
                className="bg-white border border-slate-200 rounded-md overflow-hidden"
              >
                {/* Top Summary Strip */}
                <div className="bg-[#F3F4F6] px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-6 tabular-nums">
                    <div>
                      <div className="text-slate-500">{t('orderPlaced')}</div>
                      <div className="font-semibold text-slate-900">
                        {date(order.createdAt)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t('total')}</div>
                      <div className="font-bold text-slate-900">{money(order.total)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t('shipTo')}</div>
                      <div className="font-medium text-slate-900">{order.shippingCity}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t('orderNumber')}</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {order.orderNumber}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 font-semibold">
                    {isFailed ? (
                      <span className="inline-flex items-center gap-1 text-red-700">
                        <AlertCircle className="w-4 h-4" />
                        {statusLabel(order.status)}
                      </span>
                    ) : isCancelled ? (
                      <span className="text-slate-600">{statusLabel(order.status)}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        {statusLabel(order.status)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Stepper */}
                {!isFailed && !isCancelled && (
                  <div className="px-5 pt-4 pb-2 border-b border-slate-100">
                    <div className="grid grid-cols-4 gap-2">
                      {STEPS.map((step, idx) => {
                        const done = currentIdx >= idx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                done ? 'bg-[#007185]' : 'bg-slate-200'
                              }`}
                            />
                            <div
                              className={`text-[11px] font-medium ${
                                done ? 'text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {statusLabel(step)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Failed Payment Banner */}
                {isFailed && (
                  <div className="px-5 py-3 bg-red-50 border-b border-red-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-red-800">
                      {order.latestPayment?.failureReason || t('checkoutFailed')}
                    </span>
                    <button
                      type="button"
                      disabled={retryingId === order.id}
                      onClick={() => handleRetryPayment(order)}
                      className="inline-flex items-center gap-1.5 bg-[#075E54] hover:bg-[#128C7E] text-white font-semibold px-3 py-1.5 rounded cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {retryingId === order.id ? t('retrying') : t('retryPayment')}
                      </span>
                    </button>
                  </div>
                )}

                {/* Items */}
                <div className="p-5 space-y-3">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-4">
                      <div className="w-16 h-12 rounded border border-slate-200 overflow-hidden shrink-0">
                        <ProductArtwork artworkKey={item.artworkKey} compact />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {order.locale === 'am' && item.productNameAm ? item.productNameAm : item.productName}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {t('qty')} {item.quantity} · {money(item.unitPrice)} {t('each')} ·{' '}
                          <span className="font-mono">{item.sku}</span>
                        </div>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 tabular-nums">
                        {money(item.lineTotal)}
                      </div>
                    </div>
                  ))}
                  {order.latestPayment && (
                    <div className="pt-3 mt-2 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                      <span>{t('provider')}: {paymentProviderLabel(order.latestPayment.provider)}</span>
                      <span>{t('account')}: {order.latestPayment.maskedAccount}</span>
                      <span className="font-mono">{t('paymentRef')}: {order.latestPayment.reference}</span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
