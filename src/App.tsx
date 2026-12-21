import { useCallback, useEffect, useState } from 'react';
import type {
  AppRoute,
  CartItem,
  CurrencyCode,
  CustomerProfile,
  FaqItem,
  InfoPageSlug,
  Order,
  Product,
  ProductCategory,
  ProductReview,
  ShippingCountry,
  ShippingZoneRate,
  SolarGuide,
  StoreSettings,
} from './types';
import {
  INITIAL_COUNTRIES,
  INITIAL_FAQS,
  INITIAL_GUIDES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
  INITIAL_ZONE_RATES,
} from './data/seed';
import {
  fetchStorefrontData,
  loadRecentlyViewed,
  pushRecentlyViewed,
} from './lib/dataService';
import { updateDocumentSeo } from './lib/seo';
import {
  getActiveCustomerSession,
  loadLocalWishlist,
  saveLocalWishlist,
  syncCustomerWishlist,
  toggleWishlistServer,
} from './lib/contentService';
import {
  getCookieConsent,
  initAnalytics,
  setCookieConsent,
  trackAddToCart,
  trackPageView,
  trackPurchase,
} from './lib/analytics';
import { supabase } from './lib/supabase';
import { useTheme } from './hooks/useTheme';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { CookieBanner } from './components/CookieBanner';
import { CompareBarAndModal } from './components/CompareModal';
import { HomeView } from './views/HomeView';
import { ShopView } from './views/ShopView';
import { SolarCalculatorView } from './views/SolarCalculatorView';
import { ProductDetailView } from './views/ProductDetailView';
import { CheckoutView } from './views/CheckoutView';
import { OrderConfirmationView } from './views/OrderConfirmationView';
import { TrackOrderView } from './views/TrackOrderView';
import { AccountView } from './views/AccountView';
import { GuidesView } from './views/GuidesView';
import { InfoPagesView } from './views/InfoPagesView';
import { AdminDashboardView } from './views/AdminDashboardView';

const CART_STORAGE_KEY = 'classynt_energy_cart_v1';
const CURRENCY_STORAGE_KEY = 'classynt_energy_currency_v1';

const INFO_PAGES: InfoPageSlug[] = [
  'about',
  'contact',
  'faq',
  'shipping',
  'returns',
  'privacy',
  'terms',
  'cookies',
  'disclaimer',
  'quote',
];

function parseRouteFromPath(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/admin') return { view: 'admin' };
  if (path === '/shop') return { view: 'shop', category: 'all' };
  if (path === '/calculator') return { view: 'calculator' };
  if (path === '/track') return { view: 'track' };
  if (path === '/checkout') return { view: 'checkout' };
  if (path === '/account') return { view: 'account' };
  if (path === '/guides') return { view: 'guides' };
  if (path.startsWith('/guides/')) {
    return { view: 'guides', slug: decodeURIComponent(path.slice('/guides/'.length)) };
  }
  if (path.startsWith('/product/')) {
    return { view: 'product', slug: decodeURIComponent(path.slice('/product/'.length)) };
  }
  const maybeInfo = path.slice(1) as InfoPageSlug;
  if (INFO_PAGES.includes(maybeInfo)) {
    return { view: 'info', page: maybeInfo };
  }
  return { view: 'home' };
}

function sameCartKey(a: CartItem, productId: string, variantId?: string | null) {
  return a.productId === productId && (a.variantId ?? null) === (variantId ?? null);
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromPath());
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [countries, setCountries] = useState<ShippingCountry[]>(INITIAL_COUNTRIES);
  const [zones, setZones] = useState<ShippingZoneRate[]>(INITIAL_ZONE_RATES);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [guides, setGuides] = useState<SolarGuide[]>(INITIAL_GUIDES);
  const [faqs, setFaqs] = useState<FaqItem[]>(INITIAL_FAQS);
  const [reviews, setReviews] = useState<ProductReview[]>(INITIAL_REVIEWS);
  const [loading, setLoading] = useState(true);

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => loadLocalWishlist());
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => loadRecentlyViewed());
  const [cookieConsent, setCookieConsentState] = useState(() => getCookieConsent());
  const [lastConfirmation, setLastConfirmation] = useState<{
    order: Order | null;
    bankTransfer?: boolean;
    amount?: number;
    currency?: CurrencyCode;
    createdAccountEmail?: string;
  }>({ order: null });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist cart & currency
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
    } catch {
      // ignore storage errors
    }
  }, [currency]);

  // Sync brand accent token
  useEffect(() => {
    if (/^#[0-9a-fA-F]{6}$/.test(settings.accentColor)) {
      document.documentElement.style.setProperty('--color-accent', settings.accentColor);
    }
  }, [settings.accentColor]);

  // Initialize consent-gated analytics
  useEffect(() => {
    if (cookieConsent === 'accepted' || (!settings.cookieBannerEnabled && cookieConsent !== 'declined')) {
      initAnalytics(settings.ga4MeasurementId, settings.metaPixelId, cookieConsent ?? 'accepted');
    }
  }, [cookieConsent, settings.cookieBannerEnabled, settings.ga4MeasurementId, settings.metaPixelId]);

  // Load initial storefront data + customer session
  useEffect(() => {
    fetchStorefrontData()
      .then((data) => {
        setProducts(data.products);
        setCountries(data.countries);
        setZones(data.zones);
        setSettings(data.settings);
        setGuides(data.guides);
        setFaqs(data.faqs);
        setReviews(data.reviews);
      })
      .catch(() => {
        showToast('Could not refresh live catalog; showing cached items.');
      })
      .finally(() => setLoading(false));

    getActiveCustomerSession()
      .then(async (session) => {
        if (session) {
          setCustomer(session);
          const merged = await syncCustomerWishlist(session.id);
          setWishlistIds(merged);
        }
      })
      .catch(() => {
        // ignore anonymous session errors
      });
  }, [showToast]);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Flutterwave live redirect callback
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
            const ref = String(data.orderRef ?? orderRef ?? '');
            setCart([]);
            trackPurchase(ref, Number(data.amount ?? 0), (data.currency as CurrencyCode) ?? 'NGN');
            window.history.replaceState({}, '', '/');
            setLastConfirmation({
              order: null,
              amount: Number(data.amount ?? 0) || undefined,
              currency: (data.currency as CurrencyCode) || undefined,
            });
            setRoute({ view: 'confirmation', orderRef: ref });
          } else {
            showToast('Payment could not be verified yet. Please check Track Order.');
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
    trackPageView(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: 'all' | ProductCategory) => {
    setSelectedCategory(category);
    navigate({ view: 'shop', category }, '/shop');
  };

  const handleToggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 products side by side.');
        return prev;
      }
      return [...prev, productId];
    });
  };

  const openProduct = (slug: string) => {
    const match = products.find((p) => p.slug === slug);
    if (match) setRecentlyViewedIds(pushRecentlyViewed(match.id));
    navigate({ view: 'product', slug }, `/product/${slug}`);
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      saveLocalWishlist(next);
      void toggleWishlistServer(customer?.id ?? null, productId, !exists);
      showToast(exists ? 'Removed from saved items.' : 'Saved to your wishlist.');
      return next;
    });
  };

  const handleAddToBag = (
    product: Product,
    qty = 1,
    variantId?: string | null,
    variantLabel?: string | null,
  ) => {
    const matchedVariant = variantId
      ? product.variants?.find((v) => v.id === variantId)
      : undefined;
    const maxStock = matchedVariant ? matchedVariant.stockQuantity : product.stockQuantity;
    if (maxStock <= 0) {
      showToast('This option is currently out of stock.');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => sameCartKey(i, product.id, variantId));
      if (existing) {
        const nextQty = Math.min(maxStock, existing.quantity + qty);
        return prev.map((i) =>
          sameCartKey(i, product.id, variantId) ? { ...i, quantity: nextQty } : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variantId ?? null,
          variantLabel: variantLabel ?? matchedVariant?.label ?? null,
          quantity: Math.min(maxStock, qty),
        },
      ];
    });
    trackAddToCart(product, qty, currency);
    showToast(`Added ${product.title}${variantLabel ? ` (${variantLabel})` : ''} to bag.`);
  };

  const handleUpdateQty = (productId: string, variantId: string | null | undefined, delta: number) => {
    const product = products.find((p) => p.id === productId);
    const matchedVariant = variantId
      ? product?.variants?.find((v) => v.id === variantId)
      : undefined;
    const maxStock = matchedVariant ? matchedVariant.stockQuantity : product?.stockQuantity;

    setCart((prev) =>
      prev
        .map((item) => {
          if (!sameCartKey(item, productId, variantId)) return item;
          const next = item.quantity + delta;
          if (maxStock !== undefined && next > maxStock) return item;
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string, variantId?: string | null) => {
    setCart((prev) => prev.filter((item) => !sameCartKey(item, productId, variantId)));
  };

  const handleAcceptCookies = () => {
    setCookieConsent('accepted');
    setCookieConsentState('accepted');
    initAnalytics(settings.ga4MeasurementId, settings.metaPixelId, 'accepted');
  };

  const handleDeclineCookies = () => {
    setCookieConsent('declined');
    setCookieConsentState('declined');
  };

  const activeProduct =
    route.view === 'product'
      ? products.find((p) => p.slug === route.slug && p.active) ?? null
      : null;

  useEffect(() => {
    if (route.view === 'admin') {
      updateDocumentSeo({
        title: `Staff Portal | ${settings.brandName}`,
        description: `Manage ${settings.brandName} products, orders, team, and storefront content.`,
      });
    } else if (activeProduct) {
      updateDocumentSeo({
        title: `${activeProduct.title} | ${settings.brandName}`,
        description: activeProduct.shortTagline || activeProduct.description.slice(0, 155),
        product: activeProduct,
        currency,
        settings,
      });
    } else if (route.view === 'shop') {
      updateDocumentSeo({
        title: `Shop Solar Solutions | ${settings.brandName}`,
        description: `Browse solar fans, outdoor 4G routers, power banks, speakers, and lighting delivered to Nigeria & Ghana.`,
      });
    } else if (route.view === 'calculator') {
      updateDocumentSeo({
        title: `Solar Sizing Calculator | ${settings.brandName}`,
        description: `Calculate your home or office solar load and backup hours to find the right solar system.`,
      });
    } else {
      updateDocumentSeo({
        title: `${settings.brandName} — Empowering Africa Through Solar Innovation`,
        description: settings.heroSubtitle,
      });
    }
  }, [activeProduct, route.view, settings, currency]);

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Admin portal uses dedicated full-screen workspace shell
  if (route.view === 'admin') {
    return (
      <>
        <AdminDashboardView
          products={products}
          countries={countries}
          zones={zones}
          settings={settings}
          guides={guides}
          faqs={faqs}
          reviews={reviews}
          theme={theme}
          onToggleTheme={toggleTheme}
          onProductsChange={setProducts}
          onCountriesChange={setCountries}
          onZonesChange={setZones}
          onSettingsChange={setSettings}
          onGuidesChange={setGuides}
          onFaqsChange={setFaqs}
          onReviewsChange={setReviews}
          onExitToStore={() => navigate({ view: 'home' }, '/')}
          onToast={showToast}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-[80] rounded-full bg-ink px-5 py-2.5 text-xs font-medium text-canvas shadow-lg animate-toast-in"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  const showCookieBanner =
    settings.cookieBannerEnabled &&
    cookieConsent === null &&
    (Boolean(settings.ga4MeasurementId.trim()) || Boolean(settings.metaPixelId.trim()) || route.view === 'home');

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-canvas text-ink transition-colors duration-200">
      <Header
        brandName={settings.brandName}
        announcementText={settings.announcementText}
        showAnnouncement={settings.showAnnouncement}
        bagCount={bagCount}
        wishlistCount={wishlistIds.length}
        isCustomerSignedIn={Boolean(customer)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onGoHome={() => {
          setSelectedCategory('all');
          navigate({ view: 'home' }, '/');
        }}
        onSelectCategory={handleSelectCategory}
        onGoGuides={() => navigate({ view: 'guides' }, '/guides')}
        onGoInfo={(page) => navigate({ view: 'info', page }, `/${page}`)}
        onGoAccount={() => navigate({ view: 'account' }, '/account')}
        onOpenBag={() => setBagOpen(true)}
        onGoTrack={() => navigate({ view: 'track' }, '/track')}
        onGoAdmin={() => navigate({ view: 'admin' }, '/admin')}
        onGoCalculator={() => navigate({ view: 'calculator' }, '/calculator')}
      />

      <div className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-6xl px-4 py-24 text-center text-sm text-muted sm:px-6 lg:px-8">
            Loading {settings.brandName}...
          </div>
        ) : route.view === 'home' ? (
          <HomeView
            products={products}
            countries={countries}
            settings={settings}
            guides={guides}
            faqs={faqs}
            reviews={reviews}
            wishlistIds={wishlistIds}
            currency={currency}
            selectedCategory={selectedCategory}
            onChangeCategory={setSelectedCategory}
            onChangeCurrency={setCurrency}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={openProduct}
            onQuickAdd={(product) => handleAddToBag(product, 1)}
            onGoTrack={() => navigate({ view: 'track' }, '/track')}
            onGoGuides={(slug) => navigate({ view: 'guides', slug }, slug ? `/guides/${slug}` : '/guides')}
            onGoInfo={(page) => navigate({ view: 'info', page }, `/${page}`)}
            onGoShop={(cat) => handleSelectCategory(cat ?? 'all')}
            onGoCalculator={() => navigate({ view: 'calculator' }, '/calculator')}
          />
        ) : route.view === 'shop' ? (
          <ShopView
            products={products}
            reviews={reviews}
            settings={settings}
            currency={currency}
            initialCategory={route.category ?? selectedCategory}
            wishlistIds={wishlistIds}
            compareIds={compareIds}
            recentlyViewedIds={recentlyViewedIds}
            onChangeCurrency={setCurrency}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onOpenProduct={openProduct}
            onQuickAdd={(product) => handleAddToBag(product, 1)}
            onGoCalculator={() => navigate({ view: 'calculator' }, '/calculator')}
            onGoHome={() => {
              setSelectedCategory('all');
              navigate({ view: 'home' }, '/');
            }}
          />
        ) : route.view === 'calculator' ? (
          <SolarCalculatorView
            products={products}
            currency={currency}
            settings={settings}
            onBack={() => navigate({ view: 'shop', category: 'all' }, '/shop')}
            onOpenProduct={openProduct}
            onQuickAdd={(product) => handleAddToBag(product, 1)}
          />
        ) : route.view === 'product' ? (
          activeProduct ? (
            <ProductDetailView
              product={activeProduct}
              relatedProducts={products.filter((p) => p.active && p.id !== activeProduct.id)}
              reviews={reviews.filter((r) => r.productId === activeProduct.id)}
              countries={countries}
              currency={currency}
              settings={settings}
              wishlisted={wishlistIds.includes(activeProduct.id)}
              onToggleWishlist={handleToggleWishlist}
              onReviewAdded={(review) => {
                setReviews((prev) => [review, ...prev]);
                showToast('Thanks for sharing your review.');
              }}
              onBack={() => navigate({ view: 'home' }, '/')}
              onAddToBag={(prod, qty, variantId, variantLabel) => {
                handleAddToBag(prod, qty, variantId, variantLabel);
                setBagOpen(true);
              }}
              onOpenProduct={(slug) => navigate({ view: 'product', slug }, `/product/${slug}`)}
            />
          ) : (
            <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
              <h1 className="font-display text-2xl font-semibold text-ink">Product not found</h1>
              <p className="mt-2 text-sm text-muted">
                This item may have been archived or moved.
              </p>
              <button
                type="button"
                onClick={() => navigate({ view: 'home' }, '/')}
                className="mt-6 min-h-[44px] rounded-full bg-ink px-6 text-sm font-medium text-canvas cursor-pointer"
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
            zones={zones}
            settings={settings}
            customer={customer}
            currency={currency}
            onChangeCurrency={setCurrency}
            onCustomerChange={(profile) => setCustomer(profile)}
            onGoAccount={() => navigate({ view: 'account' }, '/account')}
            onBack={() => navigate({ view: 'home' }, '/')}
            onOrderComplete={(payload) => {
              setLastConfirmation({
                order: payload.order,
                bankTransfer: payload.bankTransfer,
                amount: payload.amount,
                currency: payload.currency,
                createdAccountEmail: payload.createdAccountEmail,
              });
              setCart([]);
              trackPurchase(
                payload.orderRef,
                payload.amount ?? payload.order?.totalCharged ?? 0,
                payload.currency ?? payload.order?.currencyPaid ?? currency,
              );
              navigate(
                { view: 'confirmation', orderRef: payload.orderRef, simulated: payload.simulated },
                '/',
              );
            }}
          />
        ) : route.view === 'confirmation' ? (
          <OrderConfirmationView
            orderRef={route.orderRef}
            order={lastConfirmation.order}
            simulated={route.simulated}
            bankTransfer={lastConfirmation.bankTransfer}
            amount={lastConfirmation.amount}
            currency={lastConfirmation.currency}
            createdAccountEmail={lastConfirmation.createdAccountEmail}
            settings={settings}
            onContinueShopping={() => navigate({ view: 'home' }, '/')}
            onTrackOrder={() => navigate({ view: 'track' }, '/track')}
          />
        ) : route.view === 'account' ? (
          <AccountView
            customer={customer}
            products={products}
            wishlistIds={wishlistIds}
            currency={currency}
            settings={settings}
            onCustomerChange={(profile) => {
              setCustomer(profile);
              if (profile) {
                void syncCustomerWishlist(profile.id).then(setWishlistIds);
              }
            }}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(slug) => navigate({ view: 'product', slug }, `/product/${slug}`)}
            onQuickAdd={(product) => handleAddToBag(product, 1)}
            onBack={() => navigate({ view: 'home' }, '/')}
          />
        ) : route.view === 'guides' ? (
          <GuidesView
            guides={guides}
            activeSlug={route.slug}
            settings={settings}
            onOpenGuide={(slug) => navigate({ view: 'guides', slug }, slug ? `/guides/${slug}` : '/guides')}
            onShopNow={() => handleSelectCategory('all')}
          />
        ) : route.view === 'info' ? (
          <InfoPagesView
            page={route.page}
            settings={settings}
            faqs={faqs}
            onNavigateInfo={(page) => navigate({ view: 'info', page }, `/${page}`)}
            onGoHome={() => navigate({ view: 'home' }, '/')}
            onGoTrack={() => navigate({ view: 'track' }, '/track')}
            onToast={showToast}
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
        onGoGuides={() => navigate({ view: 'guides' }, '/guides')}
        onGoInfo={(page) => navigate({ view: 'info', page }, `/${page}`)}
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

      <SearchOverlay
        open={searchOpen}
        products={products}
        guides={guides}
        currency={currency}
        settings={settings}
        onClose={() => setSearchOpen(false)}
        onOpenProduct={(slug) => navigate({ view: 'product', slug }, `/product/${slug}`)}
        onOpenGuide={(slug) => navigate({ view: 'guides', slug }, `/guides/${slug}`)}
      />

      <FloatingWhatsApp
        settings={settings}
        contextLabel={activeProduct ? activeProduct.title : undefined}
        hasMobileBuyBar={Boolean(activeProduct)}
      />

      <CompareBarAndModal
        products={compareIds
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))}
        currency={currency}
        settings={settings}
        open={compareOpen}
        onOpen={() => setCompareOpen(true)}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => {
          setCompareIds([]);
          setCompareOpen(false);
        }}
        onQuickAdd={(p) => handleAddToBag(p, 1)}
        onOpenProduct={openProduct}
      />

      <CookieBanner
        visible={showCookieBanner}
        onAccept={handleAcceptCookies}
        onDecline={handleDeclineCookies}
        onLearnMore={(page) => navigate({ view: 'info', page }, `/${page}`)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-xs font-medium text-canvas shadow-lg animate-toast-in sm:left-auto sm:right-5 sm:translate-x-0"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
