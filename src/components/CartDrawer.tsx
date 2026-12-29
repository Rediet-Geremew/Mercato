import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD_ETB } from '../lib/currency';
import { useLocale } from '../lib/i18n';
import { CartState } from '../types';
import { ProductArtwork } from './ProductArtwork';

interface CartDrawerProps {
  open: boolean;
  cart: CartState;
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  onClose,
  onUpdateQuantity,
  onProceedToCheckout,
}) => {
  const { t, money, productName } = useLocale();
  if (!open) return null;

  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD_ETB - cart.subtotal);
  const progressPct = Math.min(100, (cart.subtotal / FREE_SHIPPING_THRESHOLD_ETB) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex justify-end"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('cartTitle')}
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t('cartTitle')}</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {t('cartItems', { count: cart.items.reduce((acc, i) => acc + i.quantity, 0) })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {cart.items.length > 0 && (
          <div className="px-5 py-3 bg-[#F8FAFC] border-b border-slate-200">
            <div className="text-xs text-slate-700 tabular-nums mb-1.5">
              {remainingForFree <= 0 ? (
                <span className="text-emerald-700 font-semibold">
                  {t('freeDeliveryQualified')}
                </span>
              ) : (
                <>
                  {t('addMoreForDelivery', { amount: money(remainingForFree) })}
                </>
              )}
            </div>
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  remainingForFree <= 0 ? 'bg-emerald-600' : 'bg-[#F59E0B]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 mb-3" />
              <h3 className="text-base font-semibold text-slate-900">{t('cartEmpty')}</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                {t('cartEmptyBody')}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-4 py-2 text-xs font-semibold bg-[#075E54] text-white rounded-md hover:bg-[#128C7E] transition-colors cursor-pointer"
              >
                {t('continueShopping')}
              </button>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.productId}
                className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="w-20 h-16 rounded border border-slate-200 overflow-hidden shrink-0">
                  <ProductArtwork artworkKey={item.product.artworkKey} compact />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {productName(item.product)}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {money(item.product.price)} {t('each')}
                  </div>
                  <div className="flex items-center justify-between mt-2.5">
                    <div className="inline-flex items-center border border-slate-300 rounded h-7">
                      <button
                        type="button"
                        aria-label={t('decreaseQuantity')}
                        onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                        className="w-7 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={t('increaseQuantity')}
                        onClick={() =>
                          onUpdateQuantity(
                            item.productId,
                            Math.min(item.product.stock, item.quantity + 1),
                          )
                        }
                        className="w-7 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {money(item.lineTotal)}
                      </span>
                      <button
                        type="button"
                        aria-label={t('removeItem', { name: productName(item.product) })}
                        onClick={() => onUpdateQuantity(item.productId, 0)}
                        className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Summary Footer */}
        {cart.items.length > 0 && (
          <div className="px-5 py-4 border-t border-slate-200 bg-[#F8FAFC] space-y-3">
            <dl className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <dt>{t('subtotal')}</dt>
                <dd className="font-medium text-slate-900">{money(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>{t('shipping')}</dt>
                <dd className="font-medium text-slate-900">
                  {cart.shippingFee === 0 ? t('free') : money(cart.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>{t('tax')}</dt>
                <dd className="font-medium text-slate-900">{money(cart.tax)}</dd>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <dt>{t('orderTotal')}</dt>
                <dd>{money(cart.total)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-11 bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] font-semibold text-sm rounded-md transition-colors cursor-pointer"
            >
              {t('checkout')}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
