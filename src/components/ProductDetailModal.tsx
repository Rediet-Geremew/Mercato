import React from 'react';
import { Minus, Plus, ShieldCheck, Star, Truck, X } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD_ETB } from '../lib/currency';
import { useLocale } from '../lib/i18n';
import { Product } from '../types';
import { ProductArtwork } from './ProductArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onBuyNow,
}) => {
  const { t, money, productName, productBrand, productDescription, productSpecs, categoryLabel } = useLocale();
  const [quantity, setQuantity] = React.useState(1);

  React.useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  if (!product) return null;

  const isOutOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdp-title"
        className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg border border-slate-200 shadow-2xl grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Product Visual */}
        <div className="md:col-span-6 bg-[#F3F4F6] p-6 flex items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
          <div className="w-full aspect-[4/3] rounded-md overflow-hidden">
            <ProductArtwork artworkKey={product.artworkKey} className="w-full h-full" />
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col">
          <div className="flex items-start justify-between gap-4">
            <div className="text-xs font-medium text-slate-500">
              {productBrand(product)} · {categoryLabel(product.category)} · <span className="font-mono">{product.sku}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="p-1.5 -mr-1.5 -mt-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <h2 id="pdp-title" className="text-2xl font-bold text-slate-900 mt-2 leading-tight">
            {productName(product)}
          </h2>

          <div className="flex items-center gap-2 mt-2 text-xs tabular-nums">
            <div className="flex items-center text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.round(product.rating)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-200'
                  }`}
                />
              ))}
            </div>
            <span className="font-semibold text-slate-800">{product.rating.toFixed(1)}</span>
            <span className="text-slate-500">({t('reviews', { count: product.reviewCount })})</span>
          </div>

          <div className="flex items-baseline gap-2.5 mt-4 pb-4 border-b border-slate-200 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">{money(product.price)}</span>
            {product.compareAtPrice && (
              <>
                <span className="text-sm text-slate-400 line-through">
                  {money(product.compareAtPrice)}
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  {t('saveAmount', { amount: money(product.compareAtPrice - product.price) })}
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-slate-700 leading-relaxed mt-4">{productDescription(product)}</p>

          {/* Specifications */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 pt-4 border-t border-slate-200 text-xs">
            {Object.entries(productSpecs(product)).map(([k, v]) => (
              <div key={k}>
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-medium text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>

          {/* Purchase Controls */}
          <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className={isOutOfStock ? 'text-red-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                {isOutOfStock ? t('currentlyOut') : t('inStockUnits', { count: product.stock })}
              </span>
              <span className="text-slate-500">
                {t('deliveryIn', { days: product.deliveryDays })}
              </span>
            </div>

            {!isOutOfStock && (
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-slate-300 rounded-md h-10 bg-white">
                  <button
                    type="button"
                    aria-label={t('decreaseQuantity')}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-9 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    aria-label={t('increaseQuantity')}
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    className="w-9 h-full flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, quantity);
                    onClose();
                  }}
                  className="flex-1 h-10 bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] font-semibold text-sm rounded-md transition-colors cursor-pointer"
                >
                  {t('addToCart')}
                </button>
              </div>
            )}

            {!isOutOfStock && (
              <button
                type="button"
                onClick={() => {
                  onBuyNow(product, quantity);
                  onClose();
                }}
                className="w-full h-10 bg-[#075E54] hover:bg-[#128C7E] text-white font-semibold text-sm rounded-md transition-colors cursor-pointer"
              >
                {t('buyNow', { amount: money(product.price * quantity) })}
              </button>
            )}

            <div className="flex items-center gap-4 pt-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#007185]" />
                {t('freeOver', { amount: money(FREE_SHIPPING_THRESHOLD_ETB, 0) })}
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#007185]" />
                {t('demoPayProtect')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
