import React from 'react';
import {
  LayoutDashboard,
  Mail,
  Package,
  Search,
  ShoppingCart,
  User as UserIcon,
  LogOut,
} from 'lucide-react';
import { AppView, ProductCategory, User } from '../types';
import { PRODUCT_CATEGORIES } from '../lib/catalogueMeta';
import { useLocale } from '../lib/i18n';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  selectedCategory: 'All' | ProductCategory;
  onCategorySelect: (cat: 'All' | ProductCategory) => void;
  cartCount: number;
  unreadEmails: number;
  user: User | null;
  onOpenCart: () => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
  onLogout: () => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = ['All', ...PRODUCT_CATEGORIES];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  selectedCategory,
  onCategorySelect,
  cartCount,
  unreadEmails,
  user,
  onOpenCart,
  onOpenAuth,
  onLogout,
}) => {
  const { locale, setLocale, t, categoryLabel } = useLocale();
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="w-full">
      {/* Market header */}
      <div className="sticky top-0 z-40 bg-[#075E54] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              onCategorySelect('All');
              onNavigate('storefront');
            }}
            className="text-xl font-extrabold tracking-tight text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t('brand')}</span>
            <span className="text-[#F59E0B] text-2xl leading-none">·</span>
          </button>

          {/* Zone 2: Integrated Category + Search Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="hidden sm:flex flex-1 max-w-2xl h-10 rounded-md overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#F59E0B]"
          >
            <select
              aria-label={t('allDepartments')}
              value={selectedCategory}
              onChange={(e) => {
                onCategorySelect(e.target.value as 'All' | ProductCategory);
                onNavigate('storefront');
              }}
              className="bg-[#EAEDED] text-[#0F172A] text-xs font-medium px-3 border-r border-slate-300 focus:outline-none cursor-pointer shrink-0"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="flex-1 px-3.5 text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none bg-white"
            />
            <button
              type="submit"
              aria-label={t('search')}
              className="bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] px-4 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>

          {/* Zone 3: Account, Orders & Cart */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-1 text-[11px]">
              <button
                type="button"
                aria-pressed={locale === 'en'}
                onClick={() => setLocale('en')}
                className={locale === 'en' ? 'font-bold text-white' : 'text-white/70 hover:text-white'}
              >
                {t('languageEnglish')}
              </button>
              <span className="text-white/40">|</span>
              <button
                type="button"
                aria-pressed={locale === 'am'}
                onClick={() => setLocale('am')}
                className={locale === 'am' ? 'font-bold text-white' : 'text-white/70 hover:text-white'}
              >
                {t('languageAmharic')}
              </button>
            </div>
            {user ? (
              <div className="hidden md:flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(user.role === 'admin' ? 'admin' : 'orders')}
                  className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <div className="text-[11px] text-slate-300 leading-tight">
                    {user.role === 'admin' ? t('administrator') : t('hello')}
                  </div>
                  <div className="text-xs font-semibold leading-tight max-w-[120px] truncate">
                    {user.fullName}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title={t('signOut')}
                  aria-label={t('signOut')}
                  className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-slate-300" />
                <span>{t('signIn')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'orders'
                  ? 'text-amber-400 bg-white/10'
                  : 'text-slate-100 hover:bg-white/10'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>{t('orders')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`${t('cart')} · ${t('itemsCount', { count: cartCount })}`}
              className="flex items-center gap-2 px-3 py-2 rounded bg-[#128C7E] hover:bg-[#075E54] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-[#F59E0B]" />
              <span className="text-xs font-bold tabular-nums">{cartCount}</span>
              <span className="hidden lg:inline text-xs font-medium">{t('cart')}</span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleFormSubmit} className="sm:hidden px-4 pb-3">
          <div className="flex h-9 rounded-md overflow-hidden bg-white">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('searchPlaceholderMobile')}
              className="flex-1 px-3 text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t('search')}
              className="bg-[#F59E0B] text-[#075E54] px-3.5 flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Market departments and account shortcuts */}
      <nav
        aria-label={t('allDepartments')}
        className="bg-[#128C7E] text-slate-100 border-b border-[#064E45]"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-6 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5 shrink-0">
            {CATEGORIES.map((cat) => {
              const isActive = activeView === 'storefront' && selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onCategorySelect(cat);
                    onNavigate('storefront');
                  }}
                  className={`text-xs font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#F59E0B] text-white'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  {categoryLabel(cat)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-5 shrink-0 pl-4 border-l border-white/15">
            {user && (
              <button
                type="button"
                onClick={() => onNavigate('inbox')}
                className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors cursor-pointer ${
                  activeView === 'inbox'
                    ? 'border-[#F59E0B] text-white'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{t('inbox')}</span>
                {unreadEmails > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-amber-400">
                    ({unreadEmails})
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors cursor-pointer ${
                activeView === 'admin'
                  ? 'border-[#F59E0B] text-white'
                  : 'border-transparent text-slate-300 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>{t('admin')}</span>
            </button>
          </div>
        </div>
      </nav>
    </header>
  );
};
