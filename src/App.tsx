import React from 'react';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Header } from './components/Header';
import { MailpitInboxView } from './components/MailpitInboxView';
import { OrdersView } from './components/OrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StorefrontView } from './components/StorefrontView';
import { useLocale } from './lib/i18n';
import { api, ApiError, setAuthToken } from './lib/api';
import { FREE_SHIPPING_THRESHOLD_ETB, STANDARD_SHIPPING_FEE_ETB, TAX_RATE } from './lib/currency';
import { AppView, CartItem, CartState, Product, ProductCategory, User } from './types';

function computeLocalCart(items: CartItem[]): CartState {
  const subtotal = Math.round(items.reduce((acc, i) => acc + i.product.price * i.quantity, 0) * 100) / 100;
  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD_ETB ? 0 : STANDARD_SHIPPING_FEE_ETB;
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + shippingFee + tax) * 100) / 100;
  return { items, subtotal, shippingFee, tax, total };
}

function readInitialViewFromUrl(): { view: AppView; needsAuth: boolean } {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const viewParam = new URLSearchParams(window.location.search).get('view')?.toLowerCase();

  if (path === '/inbox' || hash === '#inbox' || viewParam === 'inbox') {
    return { view: 'inbox', needsAuth: true };
  }
  if (path === '/orders' || hash === '#orders' || viewParam === 'orders') {
    return { view: 'orders', needsAuth: false };
  }
  if (path === '/admin' || hash === '#admin' || viewParam === 'admin') {
    return { view: 'admin', needsAuth: false };
  }
  // /architecture and any unknown path fall back cleanly to storefront
  if (path === '/architecture' || hash === '#architecture' || viewParam === 'architecture') {
    window.history.replaceState({}, '', '/');
  }
  return { view: 'storefront', needsAuth: false };
}

export default function App() {
  const { t, productName } = useLocale();
  const initialRoute = React.useMemo(() => readInitialViewFromUrl(), []);
  const [activeView, setActiveView] = React.useState<AppView>(
    initialRoute.needsAuth ? 'storefront' : initialRoute.view,
  );
  const [user, setUser] = React.useState<User | null>(null);

  // Catalogue Filters
  const [products, setProducts] = React.useState<Product[]>([]);
  const [catalogueLoading, setCatalogueLoading] = React.useState(true);
  const [catalogueError, setCatalogueError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<'All' | ProductCategory>('All');
  const [sortBy, setSortBy] = React.useState('featured');
  const [inStockOnly, setInStockOnly] = React.useState(false);
  const [maxPrice, setMaxPrice] = React.useState('');

  // Cart (server-synced when signed in, local in-memory when browsing as guest)
  const [cart, setCart] = React.useState<CartState>({
    items: [],
    subtotal: 0,
    shippingFee: 0,
    tax: 0,
    total: 0,
  });

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(null);
  const [cartOpen, setCartOpen] = React.useState(false);
  const [checkoutOpen, setCheckoutOpen] = React.useState(false);
  const [authModalOpen, setAuthModalOpen] = React.useState(initialRoute.needsAuth);
  const [authModalMode, setAuthModalMode] = React.useState<'login' | 'register' | 'admin'>('login');
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = React.useState(false);
  const [pendingInboxAfterAuth, setPendingInboxAfterAuth] = React.useState(initialRoute.needsAuth);

  // Refresh signals & unread email count
  const [unreadEmails, setUnreadEmails] = React.useState(0);
  const [ordersRefreshTick, setOrdersRefreshTick] = React.useState(0);
  const [inboxRefreshTick, setInboxRefreshTick] = React.useState(0);
  const [toast, setToast] = React.useState<string | null>(null);

  const showToast = React.useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  const handleNavigate = React.useCallback(
    (nextView: AppView) => {
      if (nextView === 'inbox' && !user) {
        setPendingInboxAfterAuth(true);
        setAuthModalMode('login');
        setAuthModalOpen(true);
        return;
      }
      setActiveView(nextView);
      const targetUrl = nextView === 'storefront' ? '/' : `/${nextView}`;
      window.history.replaceState({}, '', targetUrl);
    },
    [user],
  );

  const loadProducts = React.useCallback(async () => {
    setCatalogueLoading(true);
    setCatalogueError(null);
    try {
      const res = await api.catalogue.list({
        search: searchQuery || undefined,
        category: selectedCategory,
        sort: sortBy,
        inStock: inStockOnly,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      });
      setProducts(res.products);
    } catch (err) {
      setCatalogueError(err instanceof ApiError ? err.message : t('catalogueError'));
    } finally {
      setCatalogueLoading(false);
    }
  }, [searchQuery, selectedCategory, sortBy, inStockOnly, maxPrice, t]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      loadProducts();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  const loadUnreadCount = React.useCallback(async () => {
    if (!user) {
      setUnreadEmails(0);
      return;
    }
    try {
      const res = await api.notifications.messages();
      setUnreadEmails(res.unreadCount);
    } catch {
      setUnreadEmails(0);
    }
  }, [user]);

  React.useEffect(() => {
    loadUnreadCount();
  }, [loadUnreadCount, inboxRefreshTick]);

  const refreshServerCart = React.useCallback(async () => {
    if (!user) return;
    try {
      const nextCart = await api.orders.getCart();
      setCart(nextCart);
    } catch {
      // ignore silently
    }
  }, [user]);

  const handleAddToCart = async (product: Product, quantity = 1) => {
    if (user) {
      try {
        const nextCart = await api.orders.addToCart(product.id, quantity);
        setCart(nextCart);
        showToast(t('addedToast', { name: productName(product) }));
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : t('cartAddError'));
      }
      return;
    }

    setCart((prev) => {
      const existing = prev.items.find((i) => i.productId === product.id);
      const nextItems = existing
        ? prev.items.map((i) =>
            i.productId === product.id
              ? {
                  ...i,
                  quantity: Math.min(product.stock, i.quantity + quantity),
                  lineTotal: Math.min(product.stock, i.quantity + quantity) * product.price,
                }
              : i,
          )
        : [
            ...prev.items,
            {
              productId: product.id,
              quantity: Math.min(product.stock, quantity),
              product,
              lineTotal: Math.min(product.stock, quantity) * product.price,
            },
          ];
      return computeLocalCart(nextItems);
    });
    showToast(t('addedToast', { name: productName(product) }));
  };

  const handleUpdateCartQuantity = async (productId: string, quantity: number) => {
    if (user) {
      try {
        const nextCart = await api.orders.updateCartItem(productId, quantity);
        setCart(nextCart);
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : t('cartUpdateError'));
      }
      return;
    }

    setCart((prev) => {
      const nextItems =
        quantity <= 0
          ? prev.items.filter((i) => i.productId !== productId)
          : prev.items.map((i) =>
              i.productId === productId
                ? { ...i, quantity, lineTotal: quantity * i.product.price }
                : i,
            );
      return computeLocalCart(nextItems);
    });
  };

  const handleOpenAuth = (mode: 'login' | 'register' | 'admin' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = async (nextUser: User, token: string) => {
    setAuthToken(token);
    setUser(nextUser);
    setAuthModalOpen(false);
    setInboxRefreshTick((n) => n + 1);

    if (cart.items.length > 0) {
      try {
        const synced = await api.orders.syncCart(
          cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        );
        setCart(synced);
      } catch {
        // fallback
      }
    } else {
      try {
        const serverCart = await api.orders.getCart();
        setCart(serverCart);
      } catch {
        // ignore
      }
    }

    showToast(t('signedInToast', { name: nextUser.fullName }));

    if (pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      setCheckoutOpen(true);
    } else if (pendingInboxAfterAuth) {
      setPendingInboxAfterAuth(false);
      setActiveView('inbox');
      window.history.replaceState({}, '', '/inbox');
    } else if (nextUser.role === 'admin' && authModalMode === 'admin') {
      setActiveView('admin');
      window.history.replaceState({}, '', '/admin');
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setUnreadEmails(0);
    setCart({ items: [], subtotal: 0, shippingFee: 0, tax: 0, total: 0 });
    if (activeView === 'admin' || activeView === 'inbox') {
      setActiveView('storefront');
      window.history.replaceState({}, '', '/');
    }
    showToast(t('signedOutToast'));
  };

  const handleProceedToCheckout = () => {
    setCartOpen(false);
    if (!user) {
      setPendingCheckoutAfterAuth(true);
      handleOpenAuth('login');
      return;
    }
    setCheckoutOpen(true);
  };

  const handleBuyNow = async (product: Product, quantity: number) => {
    await handleAddToCart(product, quantity);
    if (!user) {
      setPendingCheckoutAfterAuth(true);
      handleOpenAuth('login');
      return;
    }
    setCheckoutOpen(true);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSortBy('featured');
    setInStockOnly(false);
    setMaxPrice('');
  };

  const cartCount = cart.items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6] text-[#0F172A]">
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={() => handleNavigate('storefront')}
        selectedCategory={selectedCategory}
        onCategorySelect={setSelectedCategory}
        cartCount={cartCount}
        unreadEmails={unreadEmails}
        user={user}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {activeView === 'storefront' && (
          <StorefrontView
            products={products}
            loading={catalogueLoading}
            error={catalogueError}
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            sortBy={sortBy}
            inStockOnly={inStockOnly}
            maxPrice={maxPrice}
            onSortChange={setSortBy}
            onInStockChange={setInStockOnly}
            onMaxPriceChange={setMaxPrice}
            onClearFilters={handleClearFilters}
            onSelectProduct={setSelectedProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onCategorySelect={(cat) => {
              setSelectedCategory(cat);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'orders' && (
          <OrdersView
            user={user}
            onOpenAuth={handleOpenAuth}
            onViewInbox={() => handleNavigate('inbox')}
            onBrowseStore={() => handleNavigate('storefront')}
            onRefreshTrigger={ordersRefreshTick}
          />
        )}

        {activeView === 'inbox' && (
          <MailpitInboxView
            user={user}
            refreshTrigger={inboxRefreshTick}
            onUnreadChange={setUnreadEmails}
            onOpenAuth={handleOpenAuth}
          />
        )}

        {activeView === 'admin' && (
          <AdminConsoleView
            user={user}
            onOpenAuth={handleOpenAuth}
            onCatalogueUpdated={loadProducts}
            onOrdersUpdated={() => {
              setOrdersRefreshTick((n) => n + 1);
              setInboxRefreshTick((n) => n + 1);
            }}
          />
        )}
      </main>

      <footer className="bg-[#075E54] text-slate-400 border-t border-white/10 mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="text-slate-300 font-medium">
            {t('footer')}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('storefront')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('storefront')}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('orders')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('orders')}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => handleNavigate('inbox')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {t('inboxTitle')}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t('admin')}
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onProceedToCheckout={handleProceedToCheckout}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCheckoutAfterAuth(false);
          setPendingInboxAfterAuth(false);
        }}
        onSuccess={handleAuthSuccess}
      />

      {user && (
        <CheckoutModal
          open={checkoutOpen}
          cart={cart}
          user={user}
          onClose={() => setCheckoutOpen(false)}
          onOrderComplete={() => {
            refreshServerCart();
            loadProducts();
            setOrdersRefreshTick((n) => n + 1);
            setInboxRefreshTick((n) => n + 1);
          }}
          onViewOrders={() => handleNavigate('orders')}
          onViewInbox={() => handleNavigate('inbox')}
        />
      )}

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#075E54] text-white text-xs font-medium px-4 py-2.5 rounded-md shadow-lg border border-white/15"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
