import React from 'react';
import {
  ArrowRight,
  Check,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD_ETB } from '../lib/currency';
import { useLocale } from '../lib/i18n';
import { Product, ProductCategory } from '../types';
import { ProductArtwork } from './ProductArtwork';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  selectedCategory: 'All' | ProductCategory;
  sortBy: string;
  inStockOnly: boolean;
  maxPrice: string;
  onSortChange: (val: string) => void;
  onInStockChange: (val: boolean) => void;
  onMaxPriceChange: (val: string) => void;
  onClearFilters: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onCategorySelect: (cat: 'All' | ProductCategory) => void;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  products,
  loading,
  error,
  searchQuery,
  selectedCategory,
  sortBy,
  inStockOnly,
  maxPrice,
  onSortChange,
  onInStockChange,
  onMaxPriceChange,
  onClearFilters,
  onSelectProduct,
  onAddToCart,
  onCategorySelect,
}) => {
  const { t, money, productName, productBrand, productSummary, categoryLabel } = useLocale();
  const [recentlyAddedId, setRecentlyAddedId] = React.useState<string | null>(null);
  const heroProduct = products.find((p) => p.artworkKey === 'coffee') ?? products[0];
  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All' ||
    inStockOnly ||
    Boolean(maxPrice);

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    onAddToCart(product);
    setRecentlyAddedId(product.id);
    window.setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === product.id ? null : prev));
    }, 1100);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Storefront Hero Spotlight (shown on unfiltered default view) */}
      {!hasActiveFilter && heroProduct && (
        <section className="grid grid-cols-1 overflow-hidden rounded-[1.75rem] border border-[#DDE7DD] bg-[#F5F2E9] text-[#183A31] shadow-sm lg:min-h-[480px] lg:grid-cols-2">
          <div className="flex flex-col justify-center px-7 py-10 sm:px-11 sm:py-12 lg:px-14">
            <p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#075E54]">
              <span className="h-px w-7 bg-[#F59E0B]" aria-hidden="true" />
              {t('heroKicker', { amount: money(FREE_SHIPPING_THRESHOLD_ETB) })}
            </p>
            <h1 className="mb-4 max-w-xl text-4xl font-black leading-[1.04] tracking-tight text-[#183A31] text-balance sm:text-5xl lg:text-6xl">
              {t('heroTitle')}
            </h1>
            <p className="mb-7 max-w-lg text-sm leading-relaxed text-[#53665C] sm:text-base">
              {t('storeIntro')}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectProduct(heroProduct)}
                className="inline-flex items-center gap-2 rounded-full bg-[#F59E0B] px-5 py-3 text-sm font-semibold text-[#075E54] transition-colors hover:bg-[#D97706] cursor-pointer whitespace-nowrap"
              >
                <span>{t('shopHero', { name: productName(heroProduct) })}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onCategorySelect('Coffee')}
                className="inline-flex items-center gap-2 rounded-full border border-[#BFCFC2] px-5 py-3 text-sm font-semibold text-[#075E54] transition-colors hover:bg-white/70 cursor-pointer whitespace-nowrap"
              >
                {t('shopByStall')}
              </button>
            </div>
          </div>

          <div className="relative h-[330px] overflow-hidden bg-[#E7EEE5] sm:h-[390px] lg:h-auto lg:min-h-[480px]">
            <div className="absolute left-[16%] top-[8%] h-[82%] w-[68%] rounded-full bg-[#F5F2E9]" aria-hidden="true" />
            <div className="absolute left-[13%] top-[8%] h-[84%] w-[55%] overflow-hidden rounded-[2rem] border-[6px] border-white shadow-xl">
              <ProductArtwork artworkKey="coffee" className="h-full w-full" />
            </div>
            <div className="absolute right-[7%] top-[13%] h-[31%] w-[31%] overflow-hidden rounded-2xl border-4 border-white shadow-lg">
              <ProductArtwork artworkKey="berbere" className="h-full w-full" />
            </div>
            <div className="absolute bottom-[12%] right-[7%] h-[31%] w-[31%] overflow-hidden rounded-2xl border-4 border-white shadow-lg">
              <ProductArtwork artworkKey="netela" className="h-full w-full" />
            </div>
            <div className="absolute bottom-[7%] left-[10%] rounded-xl border border-[#E7E5DC] bg-white/95 px-4 py-2.5 shadow-md">
              <div className="text-[11px] font-medium text-[#68766E]">{productBrand(heroProduct)}</div>
              <div className="text-sm font-bold text-[#183A31]">{productName(heroProduct)} · {money(heroProduct.price)}</div>
            </div>
          </div>
        </section>
      )}

      {/* Trust Strip (full-width row directly beneath hero) */}
      {!hasActiveFilter && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-[#E9EDF2] pb-6">
          <div className="flex items-center gap-3 text-sm text-slate-700">
            <Truck className="w-5 h-5 text-[#007185] shrink-0" />
            <div>
            <div className="font-semibold text-slate-900">{t('localDelivery')}</div>
            <div className="text-xs text-slate-500">{t('localDeliveryBody')}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-700">
            <ShieldCheck className="w-5 h-5 text-[#007185] shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">{t('paymentMethods')}</div>
              <div className="text-xs text-slate-500">{t('paymentMethodsBody')}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-700">
            <RotateCcw className="w-5 h-5 text-[#007185] shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">{t('localGoods')}</div>
              <div className="text-xs text-slate-500">{t('localGoodsBody')}</div>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#E9EDF2]">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {categoryLabel(selectedCategory)}
            {searchQuery.trim() ? ` ${t('matching', { q: searchQuery.trim() })}` : ''}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {products.length === 1 ? t('itemAvailable') : t('itemsAvailable', { count: products.length })}
            {hasActiveFilter && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="text-[#007185] hover:underline font-medium cursor-pointer"
                >
                  {t('clearFilters')}
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockChange(e.target.checked)}
              className="rounded border-slate-300 text-[#007185] focus:ring-[#007185]"
            />
            <span>{t('inStockOnly')}</span>
          </label>

          <select
            aria-label={t('underPrice', { amount: money(0) })}
            value={maxPrice}
            onChange={(e) => onMaxPriceChange(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] cursor-pointer"
          >
            <option value="">{t('anyPrice')}</option>
            <option value="15000">{t('underPrice', { amount: money(15000) })}</option>
            <option value="25000">{t('underPrice', { amount: money(25000) })}</option>
            <option value="45000">{t('underPrice', { amount: money(45000) })}</option>
            <option value="90000">{t('underPrice', { amount: money(90000) })}</option>
          </select>

          <select
            aria-label={t('sortFeatured')}
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] cursor-pointer"
          >
            <option value="featured">{t('sortFeatured')}</option>
            <option value="price_asc">{t('sortPriceAsc')}</option>
            <option value="price_desc">{t('sortPriceDesc')}</option>
            <option value="rating">{t('sortRating')}</option>
          </select>
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-md px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#E9EDF2] rounded-md overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-20 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-9 w-full bg-slate-200 rounded mt-3" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-[#E9EDF2] rounded-md py-16 px-6 text-center">
          <h3 className="text-lg font-semibold text-slate-900 mb-1">{t('noProducts')}</h3>
          <p className="text-sm text-slate-500 mb-5">
            {t('noProductsBody')}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="bg-[#075E54] hover:bg-[#128C7E] text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors cursor-pointer"
          >
            {t('resetFilters')}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {products.map((product) => {
            const isOutOfStock = product.stock <= 0;
            const isLowStock = product.stock > 0 && product.stock <= 5;
            const justAdded = recentlyAddedId === product.id;

            return (
              <article
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="group bg-white border border-[#E9EDF2] hover:border-slate-300 rounded-md overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
              >
                {/* Uniform 4:3 Studio Image */}
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-slate-100">
                  <ProductArtwork
                    artworkKey={product.artworkKey}
                    className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>

                {/* Strict identical field order */}
                <div className="p-4 flex flex-col flex-1">
                  <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
                    {productBrand(product)} · {categoryLabel(product.category)}
                  </div>
                  <h3 className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#007185] transition-colors">
                    {productName(product)}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {productSummary(product)}
                  </p>

                  {/* Rating row */}
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-600 tabular-nums">
                    <div className="flex items-center text-amber-500" aria-label={`${product.rating} / 5`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < Math.round(product.rating)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-medium text-slate-700">{product.rating.toFixed(1)}</span>
                    <span className="text-slate-400">({product.reviewCount.toLocaleString()})</span>
                  </div>

                  {/* Price & Availability */}
                  <div className="mt-auto pt-3">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-lg font-bold text-slate-900">
                        {money(product.price)}
                      </span>
                      {product.compareAtPrice && (
                        <span className="text-xs text-slate-400 line-through">
                          {money(product.compareAtPrice)}
                        </span>
                      )}
                    </div>

                    <div className="text-xs mt-1 tabular-nums">
                      {isOutOfStock ? (
                        <span className="text-red-700 font-medium">{t('outOfStock')}</span>
                      ) : isLowStock ? (
                        <span className="text-amber-700 font-medium">
                          {t('onlyLeft', { count: product.stock })}
                        </span>
                      ) : (
                        <span className="text-emerald-700">
                          {t('inStockShips', { days: product.deliveryDays })}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={(e) => handleQuickAdd(e, product)}
                      className={`mt-3 w-full h-9 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed ${
                        justAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54]'
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('addedToCart')}</span>
                        </>
                      ) : isOutOfStock ? (
                        <span>{t('unavailable')}</span>
                      ) : (
                        <span>{t('addToCart')}</span>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
