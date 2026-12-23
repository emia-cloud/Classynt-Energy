import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Product,
  ProductCategory,
  ProductReview,
  StoreSettings,
  ThemeMode,
} from '../types';
import { CATEGORY_LABELS, formatMoney } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const ShowroomExperience = lazyWithRetry(() =>
  import('../components/showroom/ShowroomExperience').then((m) => ({
    default: m.ShowroomExperience,
  })),
);

interface ShopViewProps {
  products: Product[];
  reviews: ProductReview[];
  settings: StoreSettings;
  currency: CurrencyCode;
  theme?: ThemeMode;
  initialCategory?: 'all' | ProductCategory;
  wishlistIds: string[];
  compareIds: string[];
  recentlyViewedIds: string[];
  onChangeCurrency: (currency: CurrencyCode) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
  onAddToBag?: (
    product: Product,
    qty?: number,
    variantId?: string | null,
    variantLabel?: string | null,
  ) => void;
  onGoCalculator: () => void;
  onGoHome?: () => void;
}

type SortKey = 'featured' | 'price_asc' | 'price_desc' | 'newest' | 'name_asc';

const FILTER_CATEGORIES: Array<'all' | ProductCategory> = [
  'all',
  'solar_fans',
  'routers',
  'power_banks',
  'speakers',
  'lighting',
];

const PAGE_SIZE_OPTIONS = [12, 24] as const;

export function ShopView({
  products,
  reviews,
  settings,
  currency,
  theme = 'light',
  initialCategory = 'all',
  wishlistIds,
  compareIds,
  recentlyViewedIds,
  onChangeCurrency,
  onToggleWishlist,
  onToggleCompare,
  onOpenProduct,
  onQuickAdd,
  onAddToBag,
  onGoCalculator,
  onGoHome,
}: ShopViewProps) {
  const [category, setCategory] = useState<'all' | ProductCategory>(initialCategory);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [viewMode, setViewMode] = useState<'showroom' | 'grid' | 'list'>('showroom');
  const [pageSize, setPageSize] = useState<number>(12);
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setCategory(initialCategory);
    setPage(1);
  }, [initialCategory]);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: activeProducts.length };
    for (const p of activeProducts) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [activeProducts]);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;
    const factor = currency === 'GHS' ? settings.ngnToGhsRate : 1;

    const list = activeProducts.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;
      if (featuredOnly && !p.featured) return false;
      const displayPrice = p.priceNgn * factor;
      if (min !== null && !Number.isNaN(min) && displayPrice < min) return false;
      if (max !== null && !Number.isNaN(max) && displayPrice > max) return false;
      if (q) {
        const hay = `${p.title} ${p.shortTagline} ${p.sku} ${CATEGORY_LABELS[p.category]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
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
      case 'name_asc':
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }
    return sorted;
  }, [activeProducts, category, search, inStockOnly, featuredOnly, minPrice, maxPrice, sortBy, currency, settings.ngnToGhsRate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => activeProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, activeProducts],
  );

  const activeFilterCount =
    (category !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (featuredOnly ? 1 : 0) +
    (minPrice.trim() ? 1 : 0) +
    (maxPrice.trim() ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const clearAll = () => {
    setCategory('all');
    setSearch('');
    setInStockOnly(false);
    setFeaturedOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSortBy('featured');
    setPage(1);
  };

  const FiltersBody = (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Category</h3>
        <ul className="mt-3 space-y-1">
          {FILTER_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <li key={cat}>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition cursor-pointer ${
                    active
                      ? 'bg-ink font-medium text-canvas'
                      : 'text-ink-secondary hover:bg-well hover:text-ink'
                  }`}
                >
                  <span>{cat === 'all' ? 'All Products' : CATEGORY_LABELS[cat]}</span>
                  <span className={`font-mono text-xs ${active ? 'opacity-80' : 'text-muted'}`}>
                    {categoryCounts[cat] ?? 0}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Price Range ({currency})
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Min"
            aria-label="Minimum price"
            className="min-h-[38px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink focus:border-ink focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Max"
            aria-label="Maximum price"
            className="min-h-[38px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-2.5 border-t border-line pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Availability</h3>
        <label className="flex items-center gap-2.5 text-sm text-ink-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-accent"
          />
          <span>In stock only</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-ink-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={featuredOnly}
            onChange={(e) => {
              setFeaturedOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-accent"
          />
          <span>Featured best sellers</span>
        </label>
      </div>

      <div className="rounded-2xl border border-accent bg-well p-4 text-xs">
        <p className="font-display font-semibold text-ink">Unsure what size to buy?</p>
        <p className="mt-1 text-muted">
          Use our solar sizing calculator to match appliances and backup hours.
        </p>
        <button
          type="button"
          onClick={onGoCalculator}
          className="mt-3 min-h-[36px] w-full rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
        >
          Open Sizing Calculator
        </button>
      </div>
    </div>
  );

  if (viewMode === 'showroom') {
    return (
      <main className="w-full max-w-full bg-canvas px-0">
        <SectionErrorBoundary
          title="3D Showroom couldn't load on this device"
          description="Your mobile browser paused WebGL or lost connection while loading the 3D engine. You can browse every product smoothly in the catalog grid."
          actionLabel="Open Catalog Grid"
          onAction={() => setViewMode('grid')}
          resetKey={category}
          className="mx-4 my-10 min-h-[56vh] sm:mx-6"
        >
          <Suspense
            fallback={
              <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
                <p className="text-sm font-medium text-ink">Loading interactive 3D showroom...</p>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="min-h-[40px] rounded-full border border-line bg-surface px-5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                >
                  Switch to Catalog Grid
                </button>
              </div>
            }
          >
            <ShowroomExperience
              products={products}
              settings={settings}
              currency={currency}
              theme={theme}
              category={category}
              viewMode={viewMode}
              onChangeCategory={(cat) => {
                setCategory(cat);
                setPage(1);
              }}
              onChangeViewMode={setViewMode}
              onChangeCurrency={onChangeCurrency}
              onOpenProduct={onOpenProduct}
              onAddToBag={(product, qty = 1, variantId, variantLabel) => {
                if (onAddToBag) {
                  onAddToBag(product, qty, variantId, variantLabel);
                } else {
                  onQuickAdd(product);
                }
              }}
              onGoCalculator={onGoCalculator}
              onGoHome={onGoHome}
            />
          </Suspense>
        </SectionErrorBoundary>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
      {/* Page Banner */}
      <div className="flex flex-col gap-4 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          {onGoHome && (
            <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs text-muted">
              <button
                type="button"
                onClick={onGoHome}
                className="transition-colors hover:text-ink cursor-pointer"
              >
                Home
              </button>
              <span aria-hidden="true">/</span>
              <span className="text-ink-secondary">
                {category === 'all' ? 'Shop' : CATEGORY_LABELS[category]}
              </span>
            </nav>
          )}
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            {settings.brandName} Catalog
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {category === 'all' ? 'All Solar Solutions' : CATEGORY_LABELS[category]}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Browse certified solar fans, outdoor 4G routers, power banks, speakers, and backup
            lighting built for Nigeria &amp; Ghana.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <span className="text-xs text-muted">Currency</span>
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
            {(['NGN', 'GHS'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeCurrency(code)}
                className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition cursor-pointer ${
                  currency === code ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {code === 'NGN' ? '₦ NGN' : 'GH₵ GHS'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="mt-8 grid w-full max-w-full gap-8 lg:grid-cols-[240px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden min-w-0 lg:block lg:sticky lg:top-24 lg:self-start">{FiltersBody}</aside>

        {/* Catalog Column */}
        <div className="min-w-0">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search products, models, SKU..."
                className="min-h-[42px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink lg:hidden cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort products"
                className="min-h-[40px] rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink focus:border-ink focus:outline-none cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>

              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Items per page"
                className="hidden sm:block min-h-[40px] rounded-full border border-line bg-surface px-3 text-xs text-ink-secondary cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('showroom')}
                  aria-label="3D Showroom view"
                  className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <Box className="h-4 w-4 text-accent" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`flex h-9 w-9 items-center justify-center rounded-full cursor-pointer ${
                    viewMode === 'grid' ? 'bg-ink text-canvas' : 'text-muted hover:text-ink'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`flex h-9 w-9 items-center justify-center rounded-full cursor-pointer ${
                    viewMode === 'list' ? 'bg-ink text-canvas' : 'text-muted hover:text-ink'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Count & Active Filter Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <p className="tabular-nums">
              Showing{' '}
              <strong className="text-ink">
                {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filtered.length)}
              </strong>{' '}
              of <strong className="text-ink">{filtered.length}</strong> products
            </p>
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {category !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setCategory('all')}
                    className="inline-flex items-center gap-1 rounded-full bg-well px-2.5 py-1 text-ink cursor-pointer"
                  >
                    {CATEGORY_LABELS[category]} <X className="h-3 w-3" />
                  </button>
                )}
                {inStockOnly && (
                  <button
                    type="button"
                    onClick={() => setInStockOnly(false)}
                    className="inline-flex items-center gap-1 rounded-full bg-well px-2.5 py-1 text-ink cursor-pointer"
                  >
                    In stock <X className="h-3 w-3" />
                  </button>
                )}
                {featuredOnly && (
                  <button
                    type="button"
                    onClick={() => setFeaturedOnly(false)}
                    className="inline-flex items-center gap-1 rounded-full bg-well px-2.5 py-1 text-ink cursor-pointer"
                  >
                    Featured <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearAll}
                  className="font-medium text-accent hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Product Results */}
          {pageItems.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-line bg-surface p-12 text-center">
              <p className="font-display text-lg font-semibold text-ink">No matching products</p>
              <p className="mt-1 text-sm text-muted">
                Try adjusting your search query, price range, or category filter.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-5 min-h-[42px] rounded-full bg-ink px-6 text-xs font-medium text-canvas cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
              {pageItems.map((product) => {
                const stats = reviewStats.get(product.id);
                const comparing = compareIds.includes(product.id);
                return (
                  <div key={product.id} className="flex flex-col">
                    <ProductCard
                      product={product}
                      currency={currency}
                      settings={settings}
                      averageRating={stats ? stats.sum / stats.count : 0}
                      reviewCount={stats?.count ?? 0}
                      wishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      onOpenProduct={onOpenProduct}
                      onQuickAdd={onQuickAdd}
                    />
                    <button
                      type="button"
                      onClick={() => onToggleCompare(product.id)}
                      className={`mt-2 inline-flex items-center gap-1 self-start text-[11px] font-medium transition cursor-pointer ${
                        comparing ? 'text-accent' : 'text-muted hover:text-ink'
                      }`}
                    >
                      <GitCompareArrows className="h-3 w-3" />
                      <span>{comparing ? 'Added to compare' : 'Compare'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {pageItems.map((product) => {
                const comparing = compareIds.includes(product.id);
                return (
                  <div
                    key={product.id}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product.slug)}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-well cursor-pointer"
                      >
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.title}
                          objectPosition={product.imagePosition}
                          className="h-full w-full"
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="text-[11px] text-muted">
                          {CATEGORY_LABELS[product.category]} · {product.sku}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product.slug)}
                          className="mt-0.5 block truncate text-left font-display text-base font-semibold text-ink hover:text-accent cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                          {product.shortTagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                      <p className="font-mono text-sm font-medium text-ink tabular-nums">
                        {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(product.id)}
                        className={`text-xs font-medium cursor-pointer ${
                          comparing ? 'text-accent' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {comparing ? 'Comparing' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        disabled={product.stockQuantity <= 0}
                        onClick={() => onQuickAdd(product)}
                        className="min-h-[38px] rounded-full bg-ink px-4 text-xs font-medium text-canvas disabled:opacity-40 cursor-pointer"
                      >
                        {product.stockQuantity <= 0 ? 'Sold out' : '+ Add'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-10 items-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="px-3 font-mono text-xs text-muted tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-10 items-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Recently Viewed */}
          {recentlyViewed.length > 0 && (
            <section className="mt-16 border-t border-line pt-10">
              <h2 className="font-display text-lg font-semibold text-ink">Recently Viewed</h2>
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {recentlyViewed.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenProduct(item.slug)}
                    className="group rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-line-strong cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden rounded-xl bg-well">
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.title}
                        objectPosition={item.imagePosition}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 truncate text-xs font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                      {formatMoney(item.priceNgn, currency, settings.ngnToGhsRate)}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <aside className="relative flex h-full w-full max-w-xs flex-col bg-surface p-6 text-ink shadow-2xl overflow-y-auto animate-drawer-in">
            <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
              <h2 className="font-display text-base font-semibold">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-well cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FiltersBody}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 min-h-[44px] w-full rounded-full bg-ink text-xs font-medium text-canvas cursor-pointer"
            >
              Show {filtered.length} products
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
