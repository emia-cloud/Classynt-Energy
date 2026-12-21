import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Heart, MessageCircle, Minus, Plus, ShieldCheck, Star, Truck } from 'lucide-react';
import type {
  CurrencyCode,
  Product,
  ProductReview,
  ShippingCountry,
  StoreSettings,
} from '../types';
import { CATEGORY_LABELS, formatDate, formatMoney, getDiscountPercent } from '../lib/format';
import { submitReview, subscribeNewsletter } from '../lib/contentService';
import { trackViewContent } from '../lib/analytics';
import { ProductImage } from '../components/ProductImage';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  reviews: ProductReview[];
  countries: ShippingCountry[];
  currency: CurrencyCode;
  settings: StoreSettings;
  wishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onReviewAdded: (review: ProductReview) => void;
  onBack: () => void;
  onAddToBag: (product: Product, quantity: number, variantId?: string | null, variantLabel?: string | null) => void;
  onOpenProduct: (slug: string) => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  reviews,
  countries: _countries,
  currency,
  settings,
  wishlisted,
  onToggleWishlist,
  onReviewAdded,
  onBack,
  onAddToBag,
  onOpenProduct,
}: ProductDetailViewProps) {
  const gallery = useMemo(() => {
    const merged = Array.from(new Set([product.imageUrl, ...(product.galleryUrls ?? [])].filter(Boolean)));
    return merged.length > 0 ? merged : [''];
  }, [product.imageUrl, product.galleryUrls]);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revEmail, setRevEmail] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [revBusy, setRevBusy] = useState(false);
  const [revMessage, setRevMessage] = useState<string | null>(null);
  const [restockEmail, setRestockEmail] = useState('');
  const [restockDone, setRestockDone] = useState(false);

  useEffect(() => {
    setActiveImgIdx(0);
    setSelectedVariantId(product.variants[0]?.id ?? null);
    setQuantity(1);
    trackViewContent(product, currency);
  }, [product.id]);

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId) ?? null;
  const effectivePriceNgn = Math.max(0, product.priceNgn + (selectedVariant?.priceDeltaNgn ?? 0));
  const effectiveStock = selectedVariant ? selectedVariant.stockQuantity : product.stockQuantity;
  const effectiveSku = selectedVariant?.skuSuffix
    ? `${product.sku}-${selectedVariant.skuSuffix}`
    : product.sku;
  const isOutOfStock = effectiveStock <= 0;
  const discountPct = getDiscountPercent(effectivePriceNgn, product.compareAtPriceNgn);

  const productReviews = useMemo(
    () => reviews.filter((r) => r.productId === product.id && r.approved),
    [reviews, product.id],
  );
  const avgRating =
    productReviews.length > 0
      ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length
      : 0;

  const whatsappDigits = settings.whatsappNumber.replace(/[^\d]/g, '');

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revEmail.trim() || !revBody.trim()) return;
    setRevBusy(true);
    setRevMessage(null);
    try {
      const created = await submitReview({
        productId: product.id,
        authorName: revName,
        authorEmail: revEmail,
        rating: revRating,
        title: revTitle,
        body: revBody,
      });
      onReviewAdded(created);
      setRevName('');
      setRevEmail('');
      setRevTitle('');
      setRevBody('');
      setRevRating(5);
      setRevMessage('Thank you! Your review is now live.');
    } catch (err) {
      setRevMessage(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setRevBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 pb-28 sm:px-6 lg:px-8 lg:pb-20 animate-fade-rise">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to catalog</span>
      </button>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Multi-image Gallery Left */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24 space-y-3">
            <div className="relative overflow-hidden rounded-3xl bg-well aspect-[4/3]">
              <ProductImage
                key={gallery[activeImgIdx]}
                src={gallery[activeImgIdx] ?? ''}
                alt={product.title}
                objectPosition={product.imagePosition}
                fallbackLabel={product.title}
                className="h-full w-full animate-fade-rise"
              />
              {discountPct && (
                <span className="absolute left-4 top-4 rounded-full bg-ink px-3 py-1 font-mono text-xs font-semibold text-canvas">
                  Save {discountPct}%
                </span>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImgIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-2xl border-2 transition-all cursor-pointer ${
                      idx === activeImgIdx ? 'border-ink opacity-100' : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <ProductImage src={img} alt={`${product.title} ${idx + 1}`} className="h-full w-full" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Purchase Module Right */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <div className="flex items-center gap-2">
                <span>{CATEGORY_LABELS[product.category]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{effectiveSku}</span>
              </div>
              {productReviews.length > 0 && (
                <a href="#reviews" className="inline-flex items-center gap-1 font-medium text-ink">
                  <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{avgRating.toFixed(1)}</span>
                  <span className="text-muted">({productReviews.length})</span>
                </a>
              )}
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl text-balance">
              {product.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-2xl font-medium text-ink tabular-nums">
                {formatMoney(effectivePriceNgn, currency, settings.ngnToGhsRate)}
              </span>
              {product.compareAtPriceNgn && product.compareAtPriceNgn > effectivePriceNgn && (
                <span className="font-mono text-sm text-muted line-through tabular-nums">
                  {formatMoney(product.compareAtPriceNgn, currency, settings.ngnToGhsRate)}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-muted">
              {isOutOfStock
                ? 'Currently out of stock'
                : `${effectiveStock} units available for dispatch`}
            </p>

            {/* Variant Selector */}
            {product.variants.length > 0 && (
              <div className="mt-6">
                <p className="text-xs font-semibold text-ink">Choose option</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const selected = variant.id === selectedVariantId;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setQuantity(1);
                        }}
                        className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                          selected
                            ? 'border-ink bg-ink text-canvas'
                            : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {variant.label}
                        {variant.priceDeltaNgn > 0 && (
                          <span className="ml-1.5 font-mono opacity-80">
                            +{formatMoney(variant.priceDeltaNgn, currency, settings.ngnToGhsRate)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="mt-6 text-sm leading-relaxed text-ink-secondary sm:text-base">
              {product.description}
            </p>

            {/* Purchase Controls */}
            <div className="mt-8 flex items-center gap-2.5">
              <div className="inline-flex items-center rounded-full border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-12 w-11 items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-medium text-ink tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(effectiveStock || 1, q + 1))}
                  disabled={isOutOfStock || quantity >= effectiveStock}
                  aria-label="Increase quantity"
                  className="flex h-12 w-11 items-center justify-center text-ink-secondary hover:text-ink disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() =>
                  onAddToBag(
                    product,
                    quantity,
                    selectedVariant?.id ?? null,
                    selectedVariant?.label ?? null,
                  )
                }
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-40 cursor-pointer"
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface transition-colors hover:border-ink cursor-pointer"
              >
                <Heart
                  className={`h-4 w-4 ${wishlisted ? 'fill-[#E11D48] text-[#E11D48]' : 'text-ink-secondary'}`}
                />
              </button>
            </div>

            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                  `Hello ${settings.brandName}, I'd like to ask about ${product.title} (${effectiveSku}).`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#16A34A]/40 bg-[#16A34A]/5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] transition-colors hover:bg-[#16A34A]/10"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Ask about this product on WhatsApp</span>
              </a>
            )}

            {isOutOfStock && (
              <div className="mt-4 rounded-2xl border border-line bg-well/60 p-4">
                <p className="text-xs font-semibold text-ink">Notify me when back in stock</p>
                {restockDone ? (
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                    You&apos;re on the list! We&apos;ll email you as soon as {product.title} returns.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!restockEmail.trim()) return;
                      try {
                        await subscribeNewsletter(restockEmail.trim(), `restock:${product.sku}`);
                        setRestockDone(true);
                        setRestockEmail('');
                      } catch {
                        // ignore errors cleanly
                      }
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="email"
                      required
                      value={restockEmail}
                      onChange={(e) => setRestockEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="min-h-[38px] flex-1 rounded-full border border-line bg-surface px-3.5 text-xs text-ink"
                    />
                    <button
                      type="submit"
                      className="min-h-[38px] rounded-full bg-ink px-4 text-xs font-medium text-canvas cursor-pointer"
                    >
                      Notify me
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Shipping & Warranty */}
            <div className="mt-8 space-y-3 border-t border-line pt-6 text-sm text-ink-secondary">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <div>
                  <p className="font-medium text-ink">Dispatched via {settings.logisticsPartner}</p>
                  <p className="text-xs text-muted">
                    Standard delivery 7–15 business days across Nigeria &amp; Ghana (faster when locally stocked)
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <div>
                  <p className="font-medium text-ink">Manufacturer warranty (varies by product)</p>
                  <p className="text-xs text-muted">
                    14-day claim window for incorrect, damaged, or defective items · {settings.supportEmail}
                  </p>
                </div>
              </div>
            </div>

            {/* Specifications */}
            {product.specs.length > 0 && (
              <div className="mt-8 border-t border-line pt-6">
                <h2 className="font-display text-sm font-semibold text-ink">Specifications</h2>
                <dl className="mt-3 divide-y divide-line">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <dt className="text-muted">{spec.label}</dt>
                      <dd className="text-right font-medium text-ink">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section id="reviews" className="mt-20 border-t border-line pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-xl font-semibold text-ink">
              Customer Reviews ({productReviews.length})
            </h2>
            {productReviews.length === 0 ? (
              <p className="mt-4 text-sm text-muted">
                No reviews yet. Be the first to share your experience with {product.title}.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {productReviews.map((review) => (
                  <article key={review.id} className="rounded-2xl border border-line bg-surface p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3.5 w-3.5 ${
                              star <= review.rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-line-strong'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-muted">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.title && (
                      <h3 className="mt-2 font-display text-sm font-semibold text-ink">
                        {review.title}
                      </h3>
                    )}
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{review.body}</p>
                    <p className="mt-3 text-xs text-muted">
                      {review.authorName}
                      {review.verifiedPurchase && (
                        <span className="ml-2 font-medium text-[#15803D] dark:text-[#4ADE80]">
                          · Verified Buyer
                        </span>
                      )}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-2xl border border-line bg-surface p-6 space-y-4"
            >
              <h3 className="font-display text-base font-semibold text-ink">Write a review</h3>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">Rating</label>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      aria-label={`${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          star <= revRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-line-strong'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  required
                  type="text"
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="Your name"
                  className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
                <input
                  required
                  type="email"
                  value={revEmail}
                  onChange={(e) => setRevEmail(e.target.value)}
                  placeholder="Email (not shown)"
                  className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>
              <input
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Review headline (optional)"
                className="min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
              <textarea
                required
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="How has it performed for you?"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink"
              />
              {revMessage && <p className="text-xs font-medium text-accent">{revMessage}</p>}
              <button
                type="submit"
                disabled={revBusy}
                className="min-h-[42px] w-full rounded-full bg-ink text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {revBusy ? 'Posting...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Related Essentials */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 border-t border-line pt-12">
          <h2 className="font-display text-xl font-semibold text-ink">More essentials</h2>
          <div className="mt-6 grid grid-cols-1 gap-7 sm:grid-cols-3">
            {relatedProducts.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item.slug)}
                className="group flex flex-col text-left cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-well">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.title}
                    objectPosition={item.imagePosition}
                    fallbackLabel={item.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                  {formatMoney(item.priceNgn, currency, settings.ngnToGhsRate)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky buy bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden no-print">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted truncate">{product.title}</p>
            <p className="font-mono text-sm font-medium text-ink tabular-nums">
              {formatMoney(effectivePriceNgn * quantity, currency, settings.ngnToGhsRate)}
            </p>
          </div>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() =>
              onAddToBag(
                product,
                quantity,
                selectedVariant?.id ?? null,
                selectedVariant?.label ?? null,
              )
            }
            className="min-h-[44px] rounded-full bg-ink px-6 text-sm font-medium text-canvas disabled:opacity-40 shrink-0 cursor-pointer"
          >
            {isOutOfStock ? 'Out of stock' : 'Add to Bag'}
          </button>
        </div>
      </div>
    </main>
  );
}
