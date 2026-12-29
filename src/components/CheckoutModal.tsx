import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Mail,
  Package,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLocale } from '../lib/i18n';
import { ADDIS_SUBCITIES, ETHIOPIAN_CITIES } from '../lib/catalogueMeta';
import {
  CartState,
  Order,
  PaymentOutcomeMode,
  PaymentProvider,
  PaymentProviderInfo,
  PaymentRecord,
  User,
} from '../types';

interface CheckoutModalProps {
  open: boolean;
  cart: CartState;
  user: User;
  onClose: () => void;
  onOrderComplete: () => void;
  onViewOrders: () => void;
  onViewInbox: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  cart,
  user,
  onClose,
  onOrderComplete,
  onViewOrders,
  onViewInbox,
}) => {
  const [providers, setProviders] = React.useState<PaymentProviderInfo[]>([]);
  const [shippingAddress, setShippingAddress] = React.useState('ቦሌ መንገድ');
  const [shippingCity, setShippingCity] = React.useState('Addis Ababa');
  const [shippingArea, setShippingArea] = React.useState('Bole');
  const [shippingPhone, setShippingPhone] = React.useState('0911223344');
  const [provider, setProvider] = React.useState<PaymentProvider>('chapa_sandbox');
  const [outcomeMode, setOutcomeMode] = React.useState<PaymentOutcomeMode>('approve');
  const [accountHint, setAccountHint] = React.useState('4242');
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<{
    ok: boolean;
    order?: Order;
    payment?: PaymentRecord;
    error?: string;
  } | null>(null);
  const { t, money, productName, paymentProviderLabel, paymentStatusLabel, locale } = useLocale();

  React.useEffect(() => {
    if (!open) return;
    setResult(null);
    api.payments
      .providers()
      .then((res) => setProviders(res.providers))
      .catch(() => setProviders([]));
  }, [open]);

  if (!open) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await api.orders.checkout({
        shippingAddress: `${shippingArea}, ${shippingAddress}`,
        shippingCity,
        shippingPhone,
        locale,
        paymentProvider: provider,
        outcomeMode,
        accountHint,
      });
      setResult({ ok: true, order: res.order, payment: res.payment });
      onOrderComplete();
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        const payload = err.payload as { order?: Order; payment?: PaymentRecord } | undefined;
        setResult({
          ok: false,
          order: payload?.order,
          payment: payload?.payment,
          error: err.message,
        });
        onOrderComplete();
      } else {
        setResult({
          ok: false,
          error: err instanceof ApiError ? err.message : t('checkoutFailed'),
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-lg border border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#075E54] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 id="checkout-title" className="text-base font-bold">
              {t('checkoutTitle')}
            </h2>
            <p className="text-xs text-slate-300">
              {t('checkoutSignedIn', { name: user.fullName })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="text-slate-400 hover:text-white p-1.5 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {result ? (
          <div className="p-8 text-center space-y-5">
            {result.ok ? (
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            ) : (
              <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
            )}

            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {result.ok
                  ? t('orderConfirmed', { id: result.order?.orderNumber ?? '' })
                  : result.order
                    ? t('paymentDeclined', { id: result.order.orderNumber })
                    : t('checkoutFailed')}
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
                {result.ok
                  ? t('orderConfirmedBody')
                  : result.error}
              </p>
            </div>

            {result.payment && (
              <div className="max-w-md mx-auto bg-[#F8FAFC] border border-slate-200 rounded-md p-4 text-left text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('paymentRef')}</span>
                  <span className="font-mono font-medium text-slate-900">{result.payment.reference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('provider')}</span>
                  <span className="font-medium text-slate-900">{paymentProviderLabel(result.payment.provider)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('status')}</span>
                  <span
                    className={`font-semibold ${
                      result.ok ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {paymentStatusLabel(result.payment.status)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('amount')}</span>
                  <span className="font-bold text-slate-900">
                    {money(result.payment.amount)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewOrders();
                }}
                className="inline-flex items-center gap-2 bg-[#075E54] hover:bg-[#128C7E] text-white text-xs font-semibold px-4 py-2.5 rounded-md cursor-pointer"
              >
                <Package className="w-4 h-4" />
                <span>{t('trackOrder')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewInbox();
                }}
                className="inline-flex items-center gap-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] text-xs font-semibold px-4 py-2.5 rounded-md cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{t('viewInbox')}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="grid grid-cols-1 md:grid-cols-12">
            {/* Left: Form */}
            <div className="md:col-span-7 p-6 space-y-5 border-b md:border-b-0 md:border-r border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">{t('deliveryAddress')}</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t('street')}
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t('city')}</label>
                      <select
                        required
                        value={shippingCity}
                        onChange={(e) => {
                          setShippingCity(e.target.value);
                          setShippingArea(e.target.value === 'Addis Ababa' ? 'Bole' : '');
                        }}
                        className="w-full h-9 px-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                      >
                        {ETHIOPIAN_CITIES.map((city) => (
                          <option key={city} value={city}>{t(`city_${city}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">{t('area')}</label>
                      {shippingCity === 'Addis Ababa' ? (
                        <select
                          value={shippingArea}
                          onChange={(e) => setShippingArea(e.target.value)}
                          className="w-full h-9 px-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                        >
                          {ADDIS_SUBCITIES.map((area) => (
                            <option key={area} value={area}>{t(`area_${area}`)}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          value={shippingArea}
                          onChange={(e) => setShippingArea(e.target.value)}
                          placeholder={t('regionArea')}
                          className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{t('phone')}</label>
                    <input
                      type="tel"
                      required
                      pattern="(?:09\d{8}|\+2519\d{8}|2519\d{8})"
                      title={t('phoneInvalid')}
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      placeholder="0912345678"
                      className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900">{t('paymentMethod')}</h3>
                  <CreditCard className="w-4 h-4 text-slate-400" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(providers.length > 0
                    ? providers
                    : [
                        { id: 'chapa_sandbox' as PaymentProvider, label: 'Chapa Test Mode (Sandbox ETB)', description: 'Ethiopian gateway mock (no real money)' },
                        { id: 'cbe_sandbox' as PaymentProvider, label: 'CBE Birr Sandbox (Mock ETB)', description: 'Bank mobile mock (no real money)' },
                        { id: 'stripe_test' as PaymentProvider, label: 'Stripe Test Mode (Sandbox ETB)', description: 'Card test adapter mock (no real money)' },
                        { id: 'sandbox_card' as PaymentProvider, label: 'Sandbox Card (Mock ETB)', description: 'Simulated card payment' },
                        { id: 'telebirr_sandbox' as PaymentProvider, label: 'Telebirr (Demo)', description: 'Simulated Telebirr payment' },
                      ]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProvider(p.id)}
                      className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                        provider === p.id
                          ? 'border-[#075E54] bg-slate-50 ring-1 ring-[#075E54]'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">{paymentProviderLabel(p.id)}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {t('demoPaymentDescription')}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t('demoOutcome')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'approve', label: t('approve') },
                        { id: 'decline', label: t('decline') },
                        { id: 'timeout', label: t('timeout') },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setOutcomeMode(opt.id)}
                        className={`h-9 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                          outcomeMode === opt.id
                            ? opt.id === 'approve'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                              : 'bg-red-50 border-red-600 text-red-800'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t('last4')}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={accountHint}
                    onChange={(e) => setAccountHint(e.target.value.replace(/\D/g, ''))}
                    className="w-28 h-9 px-3 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                  />
                </div>
              </div>
            </div>

            {/* Right: Order Summary */}
            <div className="md:col-span-5 p-6 bg-[#F8FAFC] flex flex-col">
              <h3 className="text-sm font-bold text-slate-900 mb-3">{t('orderSummary')}</h3>
              <div className="space-y-2.5 flex-1">
                {cart.items.map((item) => (
                  <div key={item.productId} className="flex justify-between gap-2 text-xs">
                    <span className="text-slate-700 line-clamp-1">
                      <span className="font-semibold tabular-nums">{item.quantity}×</span>{' '}
                      {productName(item.product)}
                    </span>
                    <span className="font-medium text-slate-900 tabular-nums shrink-0">
                      {money(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <dl className="space-y-1.5 text-xs tabular-nums pt-4 mt-4 border-t border-slate-200">
                <div className="flex justify-between text-slate-600">
                  <dt>{t('itemsSubtotal')}</dt>
                  <dd>{money(cart.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>{t('shipping')}</dt>
                  <dd>{cart.shippingFee === 0 ? t('free') : money(cart.shippingFee)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>{t('tax')}</dt>
                  <dd>{money(cart.tax)}</dd>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-300">
                  <dt>{t('total')}</dt>
                  <dd>{money(cart.total)}</dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={submitting || cart.items.length === 0}
                className="mt-5 w-full h-11 bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#075E54] font-semibold text-sm rounded-md transition-colors cursor-pointer"
              >
                {submitting
                  ? t('processingPay')
                  : t('placeOrder', { amount: money(cart.total) })}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 mt-3">
                <ShieldCheck className="w-3.5 h-3.5 text-[#007185]" />
                {t('serverTotals')}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
