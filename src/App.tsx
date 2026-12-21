import { useCallback, useEffect, useState } from 'react';
import type {
  AppRoute,
  CartItem,
  CurrencyCode,
  Order,
  Product,
  ProductCategory,
  ShippingCountry,
  StoreSettings,
} from './types';
import { INITIAL_COUNTRIES, INITIAL_PRODUCTS, INITIAL_SETTINGS } from './data/seed';
import { fetchStorefrontData } from './lib/dataService';
import { supabase } from './lib/supabase';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { HomeView } from './views/HomeView';
import { ProductDetailView } from './views/ProductDetailView';
import { CheckoutView } from './views/CheckoutView';
import { OrderConfirmationView } from './views/OrderConfirmationView';
import { TrackOrderView } from './views/TrackOrderView';
import { AdminDashboardView } from './views/AdminDashboardView';

const CART_STORAGE_KEY = 'classynt_energy_cart_v1';
const CURRENCY_STORAGE_KEY = 'classynt_energy_currency_v1';

function parseRouteFromPath(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/admin') return { view: 'admin' };
  if (path === '/track') return { view: 'track' };
  if (path === '/checkout') return { view: 'checkout' };
  if (path.startsWith('/product/')) {
    return { view: 'product', slug: decodeURIComponent(path.slice('/product/'.length)) };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromPath());
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [countries, setCountries] = useState<ShippingCountry[]>(INITIAL_COUNTRIES);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
      return saved === 'GHS' ? 'GHS' : 'NGN';
    } catch {
      return 'NGN';
    }
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [bagOpen, setBagOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist cart & currency safely in browser storage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
    } catch {
      // Ignore storage errors
    }
  }, [currency]);

  // Sync live brand accent color token chosen in Staff Portal
  useEffect(() => {
    if (/^#[0-9a-fA-F]{6}$/.test(settings.accentColor)) {
      document.documentElement.style.setProperty('--color-accent', settings.accentColor);
    }
  }, [settings.accentColor]);

  // Load initial storefront data (Supabase or preview storage)
  useEffect(() => {
    fetchStorefrontData()
      .then((data) => {
        setProducts(data.products);
        setCountries(data.countries);
        setSettings(data.settings);
      })
      .catch(() => {
        showToast('Could not refresh live catalog; showing cached items.');
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Handle Flutterwave live redirect callback (?transaction_id=...&tx_ref=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const txId = params.get('transaction_id');
    const txRef = params.get('tx_ref');
    const orderRef = params.get('order_ref');
    if (window.location.pathname === '/checkout/callback' && txId && txRef && supabase) {
      supabase.functions
        .invoke('verify-flutterwave-payment', {
          body: { transactionId: txId, txRef },
        })
        .then(({ data }) => {
          if (data?.verified) {
            setCart([]);
            window.history.replaceState({}, '', '/');
            setRoute({ view: 'confirmation', orderRef: String(data.orderRef ?? orderRef ?? '') });
          } else {
            showToast('Payment could not be verified yet. Please contact support.');
            setRoute({ view: 'track' });
          }
        })
        .catch(() => {
          showToast('Verification failed. Please check Track Order.');
          setRoute({ view: 'track' });
        });
    }
  }, [showToast]);

  const navigate = (nextRoute: AppRoute, path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: 'all' | ProductCategory) => {
    setSelectedCategory(category);
    if (route.view !== 'home') {
      navigate({ view: 'home' }, '/');
      window.setTimeout(() => {
        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleScrollToAbout = () => {
    if (route.view !== 'home') {
      navigate({ view: 'home' }, '/');
      window.setTimeout(() => {
        document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAddToBag = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stockQuantity, existing.quantity + qty);
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: nextQty } : i,
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stockQuantity, qty) }];
    });
    showToast(`Added ${product.title} to bag.`);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = item.quantity + delta;
          if (product && next > product.stockQuantity) return item;
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Admin route renders dedicated full-screen workspace shell
  if (route.view === 'admin') {
    return (
      <>
        <AdminDashboardView
          products={products}
          countries={countries}
          settings={settings}
          onProductsChange={setProducts}
          onCountriesChange={setCountries}
          onSettingsChange={setSettings}
          onExitToStore={() => navigate({ view: 'home' }, '/')}
          onToast={showToast}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#121417] px-5 py-2.5 text-xs font-medium text-[#F8F9F8] shadow-lg animate-fade-rise"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const activeProduct =
    route.view === 'product'
      ? products.find((p) => p.slug === route.slug && p.active) ?? null
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9F8] text-[#121417]">
      <Header
        brandName={settings.brandName}
        announcementText={settings.announcementText}
        showAnnouncement={settings.showAnnouncement}
        bagCount={bagCount}
        onGoHome={() => {
          setSelectedCategory('all');
          navigate({ view: 'home' }, '/');
        }}
        onSelectCategory={handleSelectCategory}
        onScrollToAbout={handleScrollToAbout}
        onOpenBag={() => setBagOpen(true)}
        onGoTrack={() => navigate({ view: 'track' }, '/track')}
        onGoAdmin={() => navigate({ view: 'admin' }, '/admin')}
      />

      <div className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-6xl px-4 py-20 text-sm text-[#5C6268] sm:px-6 lg:px-8">
            Loading {settings.brandName}...
          </div>
        ) : route.view === 'home' ? (
          <HomeView
            products={products}
            countries={countries}
            settings={settings}
            currency={currency}
            selectedCategory={selectedCategory}
            onChangeCategory={setSelectedCategory}
            onChangeCurrency={setCurrency}
            onOpenProduct={(slug) => navigate({ view: 'product', slug }, `/product/${slug}`)}
            onQuickAdd={(product) => handleAddToBag(product, 1)}
            onGoTrack={() => navigate({ view: 'track' }, '/track')}
          />
        ) : route.view === 'product' ? (
          activeProduct ? (
            <ProductDetailView
              product={activeProduct}
              relatedProducts={products.filter(
                (p) => p.active && p.id !== activeProduct.id,
              )}
              countries={countries}
              currency={currency}
              settings={settings}
              onBack={() => navigate({ view: 'home' }, '/')}
              onAddToBag={(prod, qty) => {
                handleAddToBag(prod, qty);
                setBagOpen(true);
              }}
              onOpenProduct={(slug) => navigate({ view: 'product', slug }, `/product/${slug}`)}
            />
          ) : (
            <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
              <h1 className="font-display text-2xl font-semibold text-[#121417]">
                Product not found
              </h1>
              <p className="mt-2 text-sm text-[#5C6268]">
                This item may have been archived or moved.
              </p>
              <button
                type="button"
                onClick={() => navigate({ view: 'home' }, '/')}
                className="mt-6 min-h-[44px] rounded-full bg-[#121417] px-6 text-sm font-medium text-[#F8F9F8] cursor-pointer"
              >
                Back to catalog
              </button>
            </main>
          )
        ) : route.view === 'checkout' ? (
          <CheckoutView
            items={cart}
            products={products}
            countries={countries}
            settings={settings}
            currency={currency}
            onChangeCurrency={setCurrency}
            onBack={() => navigate({ view: 'home' }, '/')}
            onOrderComplete={(order, simulated) => {
              setLastOrder(order);
              setCart([]);
              navigate(
                { view: 'confirmation', orderRef: order.orderRef, simulated },
                `/`,
              );
            }}
          />
        ) : route.view === 'confirmation' ? (
          <OrderConfirmationView
            orderRef={route.orderRef}
            order={lastOrder}
            simulated={route.simulated}
            settings={settings}
            onContinueShopping={() => navigate({ view: 'home' }, '/')}
            onTrackOrder={() => navigate({ view: 'track' }, '/track')}
          />
        ) : (
          <TrackOrderView
            settings={settings}
            onBack={() => navigate({ view: 'home' }, '/')}
          />
        )}
      </div>

      <Footer
        settings={settings}
        onSelectCategory={handleSelectCategory}
        onGoTrack={() => navigate({ view: 'track' }, '/track')}
        onGoAdmin={() => navigate({ view: 'admin' }, '/admin')}
      />

      <CartDrawer
        isOpen={bagOpen}
        items={cart}
        products={products}
        currency={currency}
        settings={settings}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setBagOpen(false);
          navigate({ view: 'checkout' }, '/checkout');
        }}
        onExploreProducts={() => handleSelectCategory('all')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[60] rounded-full bg-[#121417] px-5 py-2.5 text-xs font-medium text-[#F8F9F8] shadow-lg animate-fade-rise"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
