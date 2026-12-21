import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { HERO_IMAGE, STORY_IMAGE } from '../data/seed';
import type {
  CurrencyCode,
  Product,
  ProductCategory,
  ShippingCountry,
  StoreSettings,
} from '../types';
import { CATEGORY_LABELS } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';

interface HomeViewProps {
  products: Product[];
  countries: ShippingCountry[];
  settings: StoreSettings;
  currency: CurrencyCode;
  selectedCategory: 'all' | ProductCategory;
  onChangeCategory: (category: 'all' | ProductCategory) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
  onGoTrack: () => void;
}

type SortKey = 'featured' | 'price_asc' | 'price_desc' | 'newest';

const FILTER_TABS: Array<'all' | ProductCategory> = [
  'all',
  'solar_fans',
  'routers',
  'speakers',
  'lighting',
];

export function HomeView({
  products,
  countries,
  settings,
  currency,
  selectedCategory,
  onChangeCategory,
  onChangeCurrency,
  onOpenProduct,
  onQuickAdd,
  onGoTrack,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('featured');

  const activeCountries = useMemo(() => countries.filter((c) => c.active), [countries]);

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

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main>
      {/* Section 1: Sunlit Editorial Campaign Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 sm:pt-8 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#E9EBE7] aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/8]">
          <img
            src={HERO_IMAGE}
            alt="Sunlit minimalist living room with a white Classynt Energy solar stand fan"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#121417]/80 via-[#121417]/30 to-transparent sm:bg-gradient-to-r sm:from-[#121417]/75 sm:via-[#121417]/30 sm:to-transparent"
          />

          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:justify-center sm:p-12 lg:p-16">
            <div className="max-w-lg text-[#F8F9F8]">
              <p className="text-xs font-medium text-[#F8F9F8]/85">
                {settings.brandName}
                <span className="mx-2 opacity-50">·</span>
                Formerly {settings.formerBrandName}
              </p>
              <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.35rem)] font-semibold leading-[1.08] tracking-tight text-balance">
                Quiet solar essentials built for everyday Africa.
              </h1>
              <p className="mt-4 max-w-md text-sm sm:text-base leading-relaxed text-[#F8F9F8]/90">
                Minimalist stand fans, outdoor 4G WiFi routers, wireless speakers, and backup lamps—shipped
                directly to Nigeria and Ghana via {settings.logisticsPartner}.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F8F9F8] px-6 py-2.5 text-sm font-medium text-[#121417] transition-colors hover:bg-[#FFFFFF] whitespace-nowrap cursor-pointer"
                >
                  <span>Shop the collection</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onGoTrack}
                  className="min-h-[44px] border-b border-[#F8F9F8]/60 text-sm font-medium text-[#F8F9F8] transition-colors hover:border-[#F8F9F8] whitespace-nowrap cursor-pointer"
                >
                  Track an order
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Catalog Toolbar & Uniform 3-Column Grid */}
      <section id="catalog" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-[#E4E6E3] pb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[#121417] sm:text-3xl">
                {CATEGORY_LABELS[selectedCategory]}
              </h2>
              <p className="mt-1 text-sm text-[#5C6268] tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'} ·
                Pricing in {currency === 'NGN' ? 'Nigerian Naira (₦)' : 'Ghanaian Cedi (GH₵)'}
              </p>
            </div>

            {/* Currency switcher lives cleanly in the catalog toolbar */}
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="text-xs text-[#5C6268]">Currency</span>
              <div
                role="group"
                aria-label="Currency selector"
                className="inline-flex rounded-full border border-[#E4E6E3] bg-[#FFFFFF] p-1"
              >
                {(['NGN', 'GHS'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeCurrency(code)}
                    className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      currency === code
                        ? 'bg-[#121417] text-[#F8F9F8]'
                        : 'text-[#5C6268] hover:text-[#121417]'
                    }`}
                  >
                    {code === 'NGN' ? '₦ NGN' : 'GH₵ GHS'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Interactive Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {FILTER_TABS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeCategory(cat)}
                  className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#121417] text-[#F8F9F8]'
                      : 'border border-[#E4E6E3] bg-[#FFFFFF] text-[#3B4046] hover:border-[#CDD1CC] hover:text-[#121417]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            {/* Search & Sort */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6268]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search essentials..."
                  aria-label="Search products"
                  className="min-h-[40px] w-full rounded-full border border-[#E4E6E3] bg-[#FFFFFF] pl-10 pr-4 text-sm text-[#121417] placeholder:text-[#5C6268] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort products"
                className="min-h-[40px] rounded-full border border-[#E4E6E3] bg-[#FFFFFF] px-4 text-xs font-medium text-[#121417] focus:border-[#121417] focus:outline-none cursor-pointer"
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
          <div className="my-16 flex flex-col items-center justify-center rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] px-6 py-16 text-center">
            <p className="font-display text-lg font-semibold text-[#121417]">
              No matching products found
            </p>
            <p className="mt-2 max-w-sm text-sm text-[#5C6268]">
              Try clearing your search or switching back to all essentials.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onChangeCategory('all');
              }}
              className="mt-6 min-h-[42px] rounded-full bg-[#121417] px-5 py-2 text-xs font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                currency={currency}
                settings={settings}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Editorial Brand Story & Africa Fulfillment */}
      <section id="about" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-stretch gap-8 overflow-hidden rounded-3xl border border-[#E4E6E3] bg-[#FFFFFF] lg:grid-cols-12">
          <div className="aspect-[4/3] lg:col-span-6 lg:aspect-auto">
            <ProductImage
              src={STORY_IMAGE}
              alt="Classynt Energy portable solar table fan, wireless speaker, and frosted lantern on a sunlit stone terrace"
              className="h-full w-full"
              fallbackLabel="Classynt Energy collection"
            />
          </div>

          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-6 lg:p-12">
            <p className="text-xs font-medium text-[#B87314]">
              Our transition from {settings.formerBrandName}
            </p>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#121417] sm:text-3xl text-balance">
              Thoughtful off-grid hardware, delivered with care.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5C6268] sm:text-base">
              What started as {settings.formerBrandName} continues as {settings.brandName}—bringing
              directly sourced solar fans, outdoor 4G routers, wireless audio, and backup lighting
              to modern homes and workspaces across West Africa.
            </p>

            <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-[#E4E6E3] pt-6">
              <div>
                <dt className="text-xs text-[#5C6268]">Active Markets</dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#121417]">
                  {activeCountries.map((c) => c.name).join(' & ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Fulfillment Partner</dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#121417]">
                  {settings.logisticsPartner}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Secure Checkout</dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#121417]">
                  Flutterwave (NGN / GHS)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Hardware Coverage</dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#121417]">
                  12-month warranty
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
