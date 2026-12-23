import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Leaf,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { HERO_IMAGE, IMG_FAN, IMG_LAMP, IMG_ROUTER, IMG_SPEAKER, STORY_IMAGE } from '../data/seed';
import type {
  CurrencyCode,
  FaqItem,
  InfoPageSlug,
  Product,
  ProductCategory,
  ProductReview,
  ShippingCountry,
  SolarGuide,
  StoreSettings,
} from '../types';
import { CATEGORY_LABELS } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { useReveal } from '../hooks/useReveal';

interface HomeViewProps {
  products: Product[];
  countries: ShippingCountry[];
  settings: StoreSettings;
  guides: SolarGuide[];
  faqs: FaqItem[];
  reviews: ProductReview[];
  wishlistIds: string[];
  currency: CurrencyCode;
  selectedCategory: 'all' | ProductCategory;
  onChangeCategory: (category: 'all' | ProductCategory) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
  onGoTrack: () => void;
  onGoGuides: (slug?: string) => void;
  onGoInfo: (page: InfoPageSlug) => void;
  onGoShop: (category?: 'all' | ProductCategory) => void;
  onGoCalculator: () => void;
}

type SortKey = 'featured' | 'price_asc' | 'price_desc' | 'newest';

const FILTER_TABS: Array<'all' | ProductCategory> = [
  'all',
  'solar_fans',
  'routers',
  'power_banks',
  'speakers',
  'lighting',
];

const VISUAL_CATEGORIES: Array<{ key: ProductCategory; subtitle: string; image: string }> = [
  { key: 'power_banks', subtitle: 'Portable blackout backup', image: STORY_IMAGE },
  { key: 'solar_fans', subtitle: 'Quiet all-night cooling', image: IMG_FAN },
  { key: 'routers', subtitle: 'IP66 outdoor 4G WiFi', image: IMG_ROUTER },
  { key: 'lighting', subtitle: 'Warm solar lanterns', image: IMG_LAMP },
  { key: 'speakers', subtitle: 'Off-grid wireless audio', image: IMG_SPEAKER },
];

export function HomeView({
  products,
  countries,
  settings,
  guides,
  faqs,
  reviews,
  wishlistIds,
  currency,
  selectedCategory,
  onChangeCategory,
  onChangeCurrency,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
  onGoTrack,
  onGoGuides,
  onGoInfo,
  onGoShop,
  onGoCalculator,
}: HomeViewProps) {
  const slides = settings.heroSlides?.length
    ? settings.heroSlides
    : [
        {
          id: 'default',
          eyebrow: settings.heroEyebrow,
          headline: settings.heroHeadline,
          subtitle: settings.heroSubtitle,
          ctaText: settings.heroCtaText,
          secondaryCtaText: 'Get a bulk quote',
          imageUrl: settings.heroImageUrl || HERO_IMAGE,
          targetCategory: 'all' as const,
        },
      ];

  const [slideIndex, setSlideIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);

  const trustReveal = useReveal<HTMLElement>();
  const categoryReveal = useReveal<HTMLElement>();
  const guidesReveal = useReveal<HTMLElement>();
  const storyReveal = useReveal<HTMLElement>();
  const faqReveal = useReveal<HTMLElement>();

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const activeSlide = slides[slideIndex % slides.length];
  const activeCountries = useMemo(() => countries.filter((c) => c.active), [countries]);

  const reviewStats = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      if (!r.approved) continue;
      const cur = map.get(r.productId) ?? { sum: 0, count: 0 };
      cur.sum += r.rating;
      cur.count += 1;
      map.set(r.productId, cur);
    }
    return map;
  }, [reviews]);

  const newArrivals = useMemo(
    () =>
      [...products]
        .filter((p) => p.active)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const visible = products
      .filter((p) => p.active)
      .filter((p) => (selectedCategory === 'all' ? true : p.category === selectedCategory))
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.shortTagline.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      });

    const sorted = [...visible];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.priceNgn - b.priceNgn);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.priceNgn - a.priceNgn);
        break;
      case 'newest':
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }
    return sorted;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const publishedGuides = useMemo(() => guides.filter((g) => g.published).slice(0, 2), [guides]);
  const activeFaqs = useMemo(
    () => [...faqs].filter((f) => f.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [faqs],
  );

  const scrollToCatalog = (cat?: 'all' | ProductCategory) => {
    if (cat) onChangeCategory(cat);
    window.setTimeout(() => {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  const renderCard = (product: Product) => {
    const stat = reviewStats.get(product.id);
    return (
      <ProductCard
        key={product.id}
        product={product}
        currency={currency}
        settings={settings}
        averageRating={stat ? stat.sum / stat.count : 0}
        reviewCount={stat?.count ?? 0}
        wishlisted={wishlistIds.includes(product.id)}
        onToggleWishlist={onToggleWishlist}
        onOpenProduct={onOpenProduct}
        onQuickAdd={onQuickAdd}
      />
    );
  };

  return (
    <main>
      {/* Section 1: Animated Multi-Slide Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-8 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#121417] min-h-[430px] aspect-[4/5] sm:min-h-0 sm:aspect-[16/10] lg:aspect-[16/8]">
          <img
            key={activeSlide.id}
            src={activeSlide.imageUrl || HERO_IMAGE}
            alt={activeSlide.headline}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center animate-hero-zoom"
          />
          <div aria-hidden="true" className="hero-scrim absolute inset-0" />

          <div
            key={`copy-${activeSlide.id}`}
            className="absolute inset-0 flex flex-col justify-end p-5 pb-6 sm:justify-center sm:p-12 lg:p-16 animate-fade-rise"
          >
            <div className="max-w-lg text-[#F8F9F8]">
              <p className="hero-text-shadow text-xs font-medium tracking-wide text-[#F8F9F8]">
                {activeSlide.eyebrow}
              </p>
              <h1 className="hero-text-shadow mt-2.5 font-display text-[clamp(1.75rem,4vw,3.3rem)] font-semibold leading-[1.08] tracking-tight text-balance">
                {activeSlide.headline}
              </h1>
              <p className="hero-text-shadow mt-3 max-w-md text-sm sm:text-base leading-relaxed text-[#F8F9F8]">
                {activeSlide.subtitle}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-7">
                <button
                  type="button"
                  onClick={() => scrollToCatalog(activeSlide.targetCategory)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F8F9F8] px-5 py-2.5 text-sm font-medium text-[#121417] shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap cursor-pointer sm:min-h-[46px] sm:px-6"
                >
                  <span>{activeSlide.ctaText}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    activeSlide.secondaryCtaText.toLowerCase().includes('quote')
                      ? onGoInfo('quote')
                      : activeSlide.secondaryCtaText.toLowerCase().includes('guide')
                        ? onGoGuides()
                        : onGoTrack()
                  }
                  className="hero-text-shadow inline-flex min-h-[40px] items-center border-b-2 border-[#F8F9F8] text-sm font-medium text-[#F8F9F8] transition-opacity hover:opacity-80 whitespace-nowrap cursor-pointer"
                >
                  {activeSlide.secondaryCtaText}
                </button>
              </div>
            </div>
          </div>

          {/* Desktop / Tablet overlay slider controls */}
          {slides.length > 1 && (
            <div className="hidden sm:flex absolute bottom-5 right-5 items-center gap-2">
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                aria-label="Previous slide"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0C0E11] text-white opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5 px-1">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === slideIndex % slides.length ? 'w-6 bg-white' : 'w-2 bg-white opacity-50'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
                aria-label="Next slide"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0C0E11] text-white opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Mobile slider controls placed cleanly below the hero image so buttons never overlap */}
        {slides.length > 1 && (
          <div className="mt-3 flex items-center justify-center gap-3 sm:hidden">
            <button
              type="button"
              onClick={() => setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Previous slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-ink cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 px-1">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex % slides.length ? 'w-6 bg-ink' : 'w-2 bg-line-strong'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
              aria-label="Next slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-ink cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {/* Section 2: 3-Pillar Trust Strip */}
      <section
        ref={trustReveal.ref}
        className={`mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 reveal-section ${trustReveal.visible ? 'is-visible' : ''}`}
      >
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-line bg-surface p-6 sm:grid-cols-3 sm:p-8">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.75} />
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">High Quality Hardware</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Brand-new, factory-tested solar essentials backed by a 12-month warranty.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.75} />
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Fast NG &amp; GH Delivery</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Reliable dispatch via {settings.logisticsPartner} across Nigeria &amp; Ghana.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.75} />
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Customer-First Support</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Dedicated WhatsApp desk, easy returns, and bulk/commercial quotes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Visual Category Bento Grid (all 5 lines including Solar Power Banks) */}
      <section
        ref={categoryReveal.ref}
        className={`mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 reveal-section ${categoryReveal.visible ? 'is-visible' : ''}`}
      >
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Shop by Category
            </h2>
            <p className="mt-1 text-sm text-muted">Dependable off-grid gear for every room and site.</p>
          </div>
          <button
            type="button"
            onClick={() => scrollToCatalog('all')}
            className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
          >
            View all →
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {VISUAL_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => scrollToCatalog(cat.key)}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-well text-left cursor-pointer"
            >
              <ProductImage
                src={cat.image}
                alt={CATEGORY_LABELS[cat.key]}
                fit="cover"
                className="h-full w-full transition-transform duration-500 group-hover:scale-105"
              />
              <div className="card-scrim absolute inset-0" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white hero-text-shadow">
                <p className="font-display text-sm font-semibold leading-tight">
                  {CATEGORY_LABELS[cat.key]}
                </p>
                <p className="mt-1 text-[11px] text-white/80 line-clamp-1">{cat.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Section 4: New Arrivals Row */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-4">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              New Arrivals
            </h2>
            <button
              type="button"
              onClick={() => {
                setSortBy('newest');
                scrollToCatalog('all');
              }}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
            >
              See newest →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map(renderCard)}
          </div>
        </section>
      )}

      {/* Section 5: Full Interactive Catalog */}
      <section id="catalog" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-line pb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {CATEGORY_LABELS[selectedCategory]}
              </h2>
              <p className="mt-1 text-sm text-muted tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'} ·
                Pricing in {currency === 'NGN' ? 'Nigerian Naira (₦)' : 'Ghanaian Cedi (GH₵)'}
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="text-xs text-muted">Currency</span>
              <div
                role="group"
                aria-label="Currency selector"
                className="inline-flex rounded-full border border-line bg-surface p-1"
              >
                {(['NGN', 'GHS'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeCurrency(code)}
                    className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      currency === code ? 'bg-ink text-canvas' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {code === 'NGN' ? '₦ NGN' : 'GH₵ GHS'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {FILTER_TABS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeCategory(cat)}
                  className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-ink text-canvas'
                      : 'border border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search essentials..."
                  aria-label="Search products"
                  className="min-h-[40px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort products"
                className="min-h-[40px] rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink focus:border-ink focus:outline-none cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="my-16 flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
            <p className="font-display text-lg font-semibold text-ink">No matching products found</p>
            <p className="mt-2 max-w-sm text-sm text-muted">
              Try clearing your search or switching back to all essentials.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onChangeCategory('all');
              }}
              className="mt-6 min-h-[42px] rounded-full bg-ink px-5 py-2 text-xs font-medium text-canvas cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {(selectedCategory === 'all' ? filteredProducts.slice(0, 6) : filteredProducts).map(renderCard)}
            </div>
            <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onGoShop(selectedCategory)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-ink px-8 text-sm font-medium text-canvas transition hover:opacity-90 cursor-pointer"
              >
                <span>
                  {filteredProducts.length > 6
                    ? `Browse all ${filteredProducts.length} products`
                    : 'Open Full Store Catalog'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onGoCalculator}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-line bg-surface px-7 text-sm font-medium text-ink transition hover:border-ink cursor-pointer"
              >
                <span>Solar Sizing Calculator</span>
              </button>
            </div>
          </>
        )}
      </section>

      {/* Section 6: Editorial Brand Story & Our Promise */}
      <section
        id="about"
        ref={storyReveal.ref}
        className={`mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6 lg:px-8 reveal-section ${storyReveal.visible ? 'is-visible' : ''}`}
      >
        <div className="grid grid-cols-1 items-stretch gap-8 overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-12">
          <div className="aspect-[4/3] lg:col-span-6 lg:aspect-auto">
            <ProductImage
              src={settings.storyImageUrl || STORY_IMAGE}
              alt={settings.storyHeadline}
              fit="cover"
              className="h-full w-full"
              fallbackLabel={settings.brandName}
            />
          </div>

          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-6 lg:p-12">
            <p className="text-xs font-medium text-accent">{settings.storyEyebrow}</p>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl text-balance">
              {settings.storyHeadline}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              {settings.storyBody}
            </p>

            <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6">
              <div>
                <dt className="text-xs text-muted">Active Markets</dt>
                <dd className="mt-1 font-display text-base font-semibold text-ink">
                  {activeCountries.map((c) => c.name).join(' & ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Fulfillment Partner</dt>
                <dd className="mt-1 font-display text-base font-semibold text-ink">
                  {settings.logisticsPartner}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Bulk &amp; Commercial</dt>
                <dd className="mt-1">
                  <button
                    type="button"
                    onClick={() => onGoInfo('quote')}
                    className="font-display text-base font-semibold text-accent hover:underline cursor-pointer"
                  >
                    Request a quote →
                  </button>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Hardware Coverage</dt>
                <dd className="mt-1 font-display text-base font-semibold text-ink">
                  14-day claim window
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Section 7: Solar Guides & Tips (Knowledge Hub preview) */}
      {publishedGuides.length > 0 && (
        <section
          ref={guidesReveal.ref}
          className={`mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 reveal-section ${guidesReveal.visible ? 'is-visible' : ''}`}
        >
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                Solar Guides &amp; Tips
              </h2>
              <p className="mt-1 text-sm text-muted">
                Practical buying advice and care tips for African homes and businesses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoGuides()}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
            >
              All guides →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {publishedGuides.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => onGoGuides(guide.slug)}
                className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface text-left transition-transform duration-300 hover:-translate-y-1 sm:flex-row cursor-pointer"
              >
                <div className="aspect-[16/10] w-full shrink-0 overflow-hidden bg-well sm:w-48 sm:aspect-auto">
                  <ProductImage
                    src={guide.coverImageUrl || HERO_IMAGE}
                    alt={guide.title}
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-center p-6">
                  <p className="text-[11px] font-medium text-accent">
                    {guide.tag} · {guide.readTimeMinutes} min read
                  </p>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-ink leading-snug group-hover:text-accent transition-colors">
                    {guide.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                    {guide.excerpt}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Section 8: Our Promise Banner */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-ink px-6 py-12 text-canvas sm:px-12">
          <p className="text-center text-xs uppercase tracking-widest text-canvas/70">Our Promise</p>
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-3 text-center">
            <div className="flex flex-col items-center">
              <ShieldCheck className="h-7 w-7 text-accent" strokeWidth={1.75} />
              <h3 className="mt-3 font-display text-base font-semibold">Quality You Can Trust</h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-canvas/75">
                Every product passes rigorous checks for heat, humidity, and daily off-grid runtime.
              </p>
            </div>
            <div className="flex flex-col items-center">
              <HeartHandshake className="h-7 w-7 text-accent" strokeWidth={1.75} />
              <h3 className="mt-3 font-display text-base font-semibold">Support After Delivery</h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-canvas/75">
                Real human help before and after checkout via WhatsApp, email, and self-service claims.
              </p>
            </div>
            <div className="flex flex-col items-center">
              <Leaf className="h-7 w-7 text-accent" strokeWidth={1.75} />
              <h3 className="mt-3 font-display text-base font-semibold">Cleaner Everyday Energy</h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-canvas/75">
                Cut generator fuel spending and noise with quiet rechargeable solar hardware.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 9: FAQ Accordion */}
      {activeFaqs.length > 0 && (
        <section
          id="faq"
          ref={faqReveal.ref}
          className={`mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 reveal-section ${faqReveal.visible ? 'is-visible' : ''}`}
        >
          <div className="text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-muted">
              Answers to the most common delivery, payment, and warranty questions.
            </p>
          </div>

          <div className="mt-8 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
            {activeFaqs.slice(0, 8).map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-medium text-ink transition-colors hover:bg-well cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm leading-relaxed text-muted animate-fade-rise">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => onGoInfo('faq')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              View all FAQs &amp; policies →
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
