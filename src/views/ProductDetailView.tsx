import { useState } from 'react';
import { ArrowLeft, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import type { CurrencyCode, Product, ShippingCountry, StoreSettings } from '../types';
import { CATEGORY_LABELS, formatMoney } from '../lib/format';
import { ProductImage } from '../components/ProductImage';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  countries: ShippingCountry[];
  currency: CurrencyCode;
  settings: StoreSettings;
  onBack: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
  onOpenProduct: (slug: string) => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  countries,
  currency,
  settings,
  onBack,
  onAddToBag,
  onOpenProduct,
}: ProductDetailViewProps) {
  const [quantity, setQuantity] = useState(1);
  const isOutOfStock = product.stockQuantity <= 0;
  const activeCountries = countries.filter((c) => c.active);

  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 pb-28 sm:px-6 lg:px-8 lg:pb-20">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#5C6268] transition-colors hover:text-[#121417] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to catalog</span>
      </button>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-3xl bg-[#F2F3F2] aspect-[4/3] lg:sticky lg:top-28">
            <ProductImage
              src={product.imageUrl}
              alt={product.title}
              objectPosition={product.imagePosition}
              fallbackLabel={product.title}
              className="h-full w-full"
            />
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <div className="flex items-center gap-2 text-xs text-[#5C6268]">
              <span>{CATEGORY_LABELS[product.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#121417] sm:text-4xl text-balance">
              {product.title}
            </h1>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono text-2xl font-medium text-[#121417] tabular-nums">
                {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
              </span>
              {product.compareAtPriceNgn && product.compareAtPriceNgn > product.priceNgn && (
                <span className="font-mono text-sm text-[#5C6268] line-through tabular-nums">
                  {formatMoney(product.compareAtPriceNgn, currency, settings.ngnToGhsRate)}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-[#5C6268]">
              {isOutOfStock
                ? 'Currently out of stock'
                : `${product.stockQuantity} units available for dispatch`}
            </p>

            <p className="mt-6 text-sm leading-relaxed text-[#3B4046] sm:text-base">
              {product.description}
            </p>

            {/* Purchase Controls */}
            <div className="mt-8 flex items-center gap-3">
              <div className="inline-flex items-center rounded-full border border-[#E4E6E3] bg-[#FFFFFF]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-12 w-11 items-center justify-center text-[#3B4046] hover:text-[#121417] cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-medium text-[#121417] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stockQuantity || 1, q + 1))}
                  disabled={isOutOfStock || quantity >= product.stockQuantity}
                  aria-label="Increase quantity"
                  className="flex h-12 w-11 items-center justify-center text-[#3B4046] hover:text-[#121417] disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onAddToBag(product, quantity)}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#121417] px-6 py-3 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
              </button>
            </div>

            {/* Shipping & Warranty */}
            <div className="mt-8 space-y-3 border-t border-[#E4E6E3] pt-6 text-sm text-[#3B4046]">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#5C6268]" strokeWidth={1.75} />
                <div>
                  <p className="font-medium text-[#121417]">
                    Dispatched via {settings.logisticsPartner}
                  </p>
                  <p className="text-xs text-[#5C6268]">
                    {activeCountries
                      .map((c) => `${c.name}: ${c.estimatedDays}`)
                      .join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5C6268]" strokeWidth={1.75} />
                <div>
                  <p className="font-medium text-[#121417]">12-month hardware warranty</p>
                  <p className="text-xs text-[#5C6268]">
                    Direct support via WhatsApp or {settings.supportEmail}
                  </p>
                </div>
              </div>
            </div>

            {/* Technical Specifications */}
            {product.specs.length > 0 && (
              <div className="mt-8 border-t border-[#E4E6E3] pt-6">
                <h2 className="font-display text-sm font-semibold text-[#121417]">
                  Specifications
                </h2>
                <dl className="mt-3 divide-y divide-[#E4E6E3]">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-[#5C6268]">{spec.label}</dt>
                      <dd className="text-right font-medium text-[#121417]">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Essentials */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 border-t border-[#E4E6E3] pt-12">
          <h2 className="font-display text-xl font-semibold text-[#121417]">More essentials</h2>
          <div className="mt-6 grid grid-cols-1 gap-7 sm:grid-cols-3">
            {relatedProducts.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item.slug)}
                className="group flex flex-col text-left cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F2F3F2]">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.title}
                    objectPosition={item.imagePosition}
                    fallbackLabel={item.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#121417]">{item.title}</p>
                <p className="mt-0.5 font-mono text-xs text-[#5C6268] tabular-nums">
                  {formatMoney(item.priceNgn, currency, settings.ngnToGhsRate)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky buy bar (well under 15% viewport height) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E4E6E3] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#5C6268] truncate max-w-[160px]">{product.title}</p>
            <p className="font-mono text-sm font-medium text-[#121417] tabular-nums">
              {formatMoney(product.priceNgn * quantity, currency, settings.ngnToGhsRate)}
            </p>
          </div>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onAddToBag(product, quantity)}
            className="min-h-[44px] rounded-full bg-[#121417] px-6 text-sm font-medium text-[#F8F9F8] disabled:opacity-40"
          >
            {isOutOfStock ? 'Out of stock' : 'Add to Bag'}
          </button>
        </div>
      </div>
    </main>
  );
}
