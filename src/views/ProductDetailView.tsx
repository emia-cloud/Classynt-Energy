import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Box,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  Images,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Product,
  ProductReview,
  ShippingCountry,
  StoreSettings,
} from '../types';
import { CATEGORY_LABELS, formatDate, formatMoney, getDiscountPercent, isSafeMediaUrl } from '../lib/format';
import { resolveMediaUrl } from '../lib/media';
import { submitReview, subscribeNewsletter } from '../lib/contentService';
import { trackViewContent } from '../lib/analytics';
import { ProductImage } from '../components/ProductImage';
import { SectionErrorBoundary } from '../components/ErrorBoundary';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const Product3DViewer = lazyWithRetry(() =>
  import('../components/showroom/Product3DViewer').then((m) => ({ default: m.Product3DViewer })),
);

type DescriptionBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'image'; url: string; alt: string };

const STANDALONE_IMAGE_RE = /^(\/[^\s]+|https?:\/\/[^\s]+\.(?:png|jpe?g|jfif|bmp|webp|gif|avif)(?:\?[^\s]*)?)$/i;
const MARKDOWN_IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function parseDescriptionBlocks(raw: string): DescriptionBlock[] {
  const lines = raw.split(/\r?\n/);
  const blocks: DescriptionBlock[] = [];
  let listBuffer: string[] = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: 'list', items: listBuffer });
      listBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const mdMatch = line.match(MARKDOWN_IMAGE_RE);
    if (mdMatch) {
      const candidateUrl = mdMatch[2].trim();
      if (isSafeMediaUrl(candidateUrl)) {
        flushList();
        blocks.push({
          type: 'image',
          url: candidateUrl,
          alt: mdMatch[1].trim() || 'Product highlight',
        });
        continue;
      }
    }

    if (STANDALONE_IMAGE_RE.test(line) && isSafeMediaUrl(line)) {
      flushList();
      blocks.push({ type: 'image', url: line, alt: 'Product highlight' });
      continue;
    }

    if (/^[-•*]\s+/.test(line)) {
      listBuffer.push(line.replace(/^[-•*]\s+/, '').trim());
      continue;
    }

    flushList();
    blocks.push({ type: 'paragraph', text: line });
  }

  flushList();
  return blocks;
}

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  reviews: ProductReview[];
  countries: ShippingCountry[];
  currency: CurrencyCode;
  settings: StoreSettings;
  customerEmail?: string | null;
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
  customerEmail,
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
  const [mediaMode, setMediaMode] = useState<'photos' | '3d'>('photos');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);

  // Review form state (verified buyers only)
  const [revName, setRevName] = useState('');
  const [revEmail, setRevEmail] = useState(customerEmail ?? '');
  const [revOrderRef, setRevOrderRef] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [revBusy, setRevBusy] = useState(false);
  const [revMessage, setRevMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [restockEmail, setRestockEmail] = useState('');
  const [restockDone, setRestockDone] = useState(false);
  const [restockError, setRestockError] = useState<string | null>(null);

  const showPrevImage = useCallback(() => {
    setActiveImgIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
  }, [gallery.length]);

  const showNextImage = useCallback(() => {
    setActiveImgIdx((prev) => (prev + 1) % gallery.length);
  }, [gallery.length]);

  const handleGalleryTouchStart = (e: TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleGalleryTouchEnd = (e: TouchEvent) => {
    if (touchStartXRef.current === null || gallery.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 40) {
      if (delta < 0) showNextImage();
      else showPrevImage();
    }
  };

  useEffect(() => {
    if (mediaMode !== 'photos' && !lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      if (e.key === 'ArrowLeft' && gallery.length > 1) {
        showPrevImage();
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        showNextImage();
      } else if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mediaMode, lightboxOpen, gallery.length, showPrevImage, showNextImage]);

  useEffect(() => {
    if (customerEmail && !revEmail) {
      setRevEmail(customerEmail);
    }
  }, [customerEmail]);

  useEffect(() => {
    setActiveImgIdx(0);
    setMediaMode('photos');
    setLightboxOpen(false);
    setSelectedVariantId(product.variants[0]?.id ?? null);
    setQuantity(1);
    setRestockDone(false);
    setRestockError(null);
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

  const descriptionBlocks = useMemo(
    () => parseDescriptionBlocks(product.description || ''),
    [product.description],
  );

  const shortIntro = useMemo(() => {
    const firstParagraph = descriptionBlocks.find((b) => b.type === 'paragraph');
    if (firstParagraph && firstParagraph.type === 'paragraph') {
      return firstParagraph.text;
    }
    return product.shortTagline || '';
  }, [descriptionBlocks, product.shortTagline]);

  const visualHighlights = useMemo(() => {
    const validImages = gallery.filter(Boolean);
    if (validImages.length === 0) return [];
    return validImages.map((img, idx) => {
      const specSlice = product.specs.slice(idx * 2, idx * 2 + 2);
      const heading =
        idx === 0
          ? `Designed for reliable daily power`
          : idx === 1
            ? `Built for performance & durability`
            : `Detail view ${idx + 1}`;
      const body =
        idx === 0
          ? product.shortTagline ||
            `${product.title} delivers dependable solar-powered operation engineered for homes, offices, and off-grid spaces across Nigeria and Ghana.`
          : specSlice.length > 0
            ? specSlice.map((s) => `${s.label}: ${s.value}`).join(' · ')
            : `Every ${product.title} unit is carefully inspected before dispatch via ${settings.logisticsPartner}.`;
      return { img, heading, body, specs: specSlice };
    });
  }, [gallery, product.shortTagline, product.specs, product.title, settings.logisticsPartner]);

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
        orderRef: revOrderRef.trim() || undefined,
        rating: revRating,
        title: revTitle,
        body: revBody,
      });
      onReviewAdded(created);
      setRevName('');
      if (!customerEmail) setRevEmail('');
      setRevOrderRef('');
      setRevTitle('');
      setRevBody('');
      setRevRating(5);
      setRevMessage({ text: 'Thank you! Your verified review is now live.', ok: true });
    } catch (err) {
      setRevMessage({
        text: err instanceof Error ? err.message : 'Unable to submit review.',
        ok: false,
      });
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
        {/* Multi-image Gallery + Interactive 3D Left */}
        <div className="min-w-0 lg:col-span-7">
          <div className="lg:sticky lg:top-24 space-y-3">
            <div className="flex justify-center">
              <div
                role="tablist"
                aria-label="Product inspection mode"
                className="inline-flex items-center rounded-full border border-line bg-surface p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaMode === 'photos'}
                  onClick={() => setMediaMode('photos')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${
                    mediaMode === 'photos'
                      ? 'bg-ink text-canvas'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Images className="h-3.5 w-3.5" />
                  <span>Photos ({gallery.filter(Boolean).length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaMode === '3d'}
                  onClick={() => setMediaMode('3d')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${
                    mediaMode === '3d'
                      ? 'bg-ink text-canvas'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" />
                  <span>{product.model3dUrl?.trim() ? '3D Model' : '3D View'}</span>
                </button>
              </div>
            </div>

            {mediaMode === '3d' ? (
              <SectionErrorBoundary
                title="3D preview couldn't load"
                description="Your browser paused WebGL rendering or hit a temporary connection error. Switch back to Photos to view all product angles."
                actionLabel="Back to Photos"
                onAction={() => setMediaMode('photos')}
                resetKey={product.id}
                className="h-[420px]"
              >
                <Suspense
                  fallback={
                    <div className="flex h-[440px] items-center justify-center rounded-3xl border border-line bg-well text-sm text-muted">
                      Loading interactive 3D studio...
                    </div>
                  }
                >
                  <Product3DViewer
                    product={product}
                    onBackToPhotos={() => setMediaMode('photos')}
                  />
                </Suspense>
              </SectionErrorBoundary>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                {/* Desktop vertical thumbnail rail kept right next to main image */}
                {gallery.length > 1 && (
                  <div className="hidden sm:flex sm:w-20 sm:shrink-0 sm:flex-col sm:gap-2.5 sm:max-h-[480px] sm:overflow-y-auto pr-0.5">
                    {gallery.map((img, idx) => (
                      <button
                        key={`rail-${img}-${idx}`}
                        type="button"
                        onClick={() => setActiveImgIdx(idx)}
                        aria-label={`View image ${idx + 1}`}
                        className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-well p-1 transition-all cursor-pointer ${
                          idx === activeImgIdx
                            ? 'border-ink opacity-100'
                            : 'border-transparent opacity-65 hover:opacity-100'
                        }`}
                      >
                        <ProductImage
                          src={img}
                          alt={`${product.title} thumbnail ${idx + 1}`}
                          naturalSize
                          className="h-full w-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Main Swipeable Gallery Frame */}
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div
                    onTouchStart={handleGalleryTouchStart}
                    onTouchEnd={handleGalleryTouchEnd}
                    className="group relative flex h-[320px] w-full items-center justify-center overflow-hidden rounded-3xl border border-line/70 bg-well p-2 sm:h-[420px] lg:h-[480px]"
                  >
                    <button
                      type="button"
                      onClick={() => gallery[activeImgIdx] && setLightboxOpen(true)}
                      aria-label="Zoom product image"
                      className="flex h-full w-full items-center justify-center cursor-zoom-in"
                    >
                      <ProductImage
                        key={gallery[activeImgIdx]}
                        src={gallery[activeImgIdx] ?? ''}
                        alt={product.title}
                        naturalSize
                        objectPosition={product.imagePosition}
                        fallbackLabel={product.title}
                        className="max-h-full max-w-full object-contain animate-fade-rise"
                      />
                    </button>

                    {/* Prev / Next arrows */}
                    {gallery.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={showPrevImage}
                          aria-label="Previous image"
                          className="absolute left-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e4e6e3] bg-[rgba(255,255,255,0.92)] text-[#121417] shadow-sm transition-opacity hover:bg-white dark:border-[#272c35] dark:bg-[rgba(20,23,28,0.92)] dark:text-[#f3f5f7] dark:hover:bg-[#14171c] sm:opacity-85 sm:group-hover:opacity-100 cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={showNextImage}
                          aria-label="Next image"
                          className="absolute right-2.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#e4e6e3] bg-[rgba(255,255,255,0.92)] text-[#121417] shadow-sm transition-opacity hover:bg-white dark:border-[#272c35] dark:bg-[rgba(20,23,28,0.92)] dark:text-[#f3f5f7] dark:hover:bg-[#14171c] sm:opacity-85 sm:group-hover:opacity-100 cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </>
                    )}

                    {/* Bottom utility controls: counter + zoom */}
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between">
                      {gallery.length > 1 ? (
                        <span className="rounded-md bg-black/60 px-2.5 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-xs tabular-nums">
                          {activeImgIdx + 1} / {gallery.length}
                        </span>
                      ) : (
                        <span />
                      )}
                      {gallery[activeImgIdx] && (
                        <button
                          type="button"
                          onClick={() => setLightboxOpen(true)}
                          aria-label="Open fullscreen view"
                          className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-xs transition-opacity hover:bg-black/80 cursor-pointer"
                        >
                          <Expand className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile horizontal thumbnail strip directly beneath constrained main photo */}
                  {gallery.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1 sm:hidden">
                      {gallery.map((img, idx) => (
                        <button
                          key={`mob-${img}-${idx}`}
                          type="button"
                          onClick={() => setActiveImgIdx(idx)}
                          aria-label={`View image ${idx + 1}`}
                          className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-well p-1 transition-all cursor-pointer ${
                            idx === activeImgIdx
                              ? 'border-ink opacity-100'
                              : 'border-transparent opacity-65'
                          }`}
                        >
                          <ProductImage
                            src={img}
                            alt={`${product.title} ${idx + 1}`}
                            naturalSize
                            className="h-full w-full object-contain"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Purchase Module Right */}
        <div className="min-w-0 lg:col-span-5">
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
              {discountPct && (
                <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] font-semibold text-canvas tabular-nums">
                  Save {discountPct}%
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-muted">
              {isOutOfStock
                ? 'Currently out of stock'
                : `${effectiveStock} units available for dispatch`}
            </p>

            {/* Variant Selector (grouped by attribute when labeled "Group: Value") */}
            {product.variants.length > 0 && (() => {
              const groups = new Map<string, Array<{ variant: (typeof product.variants)[number]; displayLabel: string }>>();
              for (const variant of product.variants) {
                const colonIdx = variant.label.indexOf(':');
                const groupName = colonIdx > 0 && colonIdx < 28 ? variant.label.slice(0, colonIdx).trim() : 'Choose option';
                const displayLabel = colonIdx > 0 && colonIdx < 28 ? variant.label.slice(colonIdx + 1).trim() || variant.label : variant.label;
                const list = groups.get(groupName) ?? [];
                list.push({ variant, displayLabel });
                groups.set(groupName, list);
              }
              return (
                <div className="mt-6 space-y-4">
                  {Array.from(groups.entries()).map(([groupName, entries]) => (
                    <div key={groupName}>
                      <p className="text-xs font-semibold text-ink">
                        {groupName}
                        {(() => {
                          const match = entries.find((e) => e.variant.id === selectedVariantId);
                          return match ? (
                            <span className="ml-1.5 font-normal text-muted">— {match.displayLabel}</span>
                          ) : null;
                        })()}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {entries.map(({ variant, displayLabel }) => {
                          const selected = variant.id === selectedVariantId;
                          const oos = variant.stockQuantity <= 0;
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
                                  : oos
                                    ? 'border-line bg-well text-muted line-through hover:border-line-strong'
                                    : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                              }`}
                            >
                              <span>{displayLabel}</span>
                              {variant.priceDeltaNgn !== 0 && (
                                <span className="ml-1.5 font-mono opacity-80 tabular-nums">
                                  {variant.priceDeltaNgn > 0 ? '+' : '-'}
                                  {formatMoney(Math.abs(variant.priceDeltaNgn), currency, settings.ngnToGhsRate)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {shortIntro && (
              <p className="mt-6 text-sm leading-relaxed text-ink-secondary sm:text-base line-clamp-3">
                {shortIntro}
              </p>
            )}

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
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#86EFAC] bg-[#F0FDF4] text-xs font-medium text-[#15803D] transition-colors hover:bg-[#DCFCE7] dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80] dark:hover:bg-[#143D24]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Ask about this product on WhatsApp</span>
              </a>
            )}

            {isOutOfStock && (
              <div className="mt-4 rounded-2xl border border-line bg-well p-4">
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
                      setRestockError(null);
                      try {
                        await subscribeNewsletter(restockEmail.trim(), `restock:${product.sku}`);
                        setRestockDone(true);
                        setRestockEmail('');
                      } catch (err) {
                        setRestockError(
                          err instanceof Error ? err.message : 'Unable to save alert right now.',
                        );
                      }
                    }}
                    className="mt-2 space-y-2"
                  >
                    <div className="flex gap-2">
                      <input
                        type="email"
                        required
                        value={restockEmail}
                        onChange={(e) => setRestockEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="min-h-[38px] min-w-0 flex-1 rounded-full border border-line bg-surface px-3.5 text-xs text-ink"
                      />
                      <button
                        type="submit"
                        className="min-h-[38px] shrink-0 rounded-full bg-ink px-4 text-xs font-medium text-canvas cursor-pointer"
                      >
                        Notify me
                      </button>
                    </div>
                    {restockError && (
                      <p role="alert" className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                        {restockError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Shipping & Warranty */}
            <div className="mt-8 space-y-3 border-t border-line pt-6 text-sm text-ink-secondary">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <div>
                  <p className="font-medium text-ink">
                    {settings.freeShippingEnabled
                      ? `Free Shipping via ${settings.logisticsPartner}`
                      : `Dispatched via ${settings.logisticsPartner}`}
                  </p>
                  <p className="text-xs text-muted">
                    {settings.freeShippingEnabled
                      ? 'Shipping fee included in price · Estimated delivery 10–14 days via air freight'
                      : 'Standard delivery 10–14 days across Nigeria & Ghana (faster when locally stocked)'}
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

      {/* Product Description & Visual Highlights */}
      <section
        id="description"
        className="mt-16 overflow-hidden border-t border-line pt-12 sm:mt-20"
      >
        <div className="max-w-3xl">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
            Product Description
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Key details, usage notes, and visual highlights for {product.title}.
          </p>

          {descriptionBlocks.length > 0 && (
            <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-secondary sm:text-base">
              {descriptionBlocks.map((block, idx) => {
                if (block.type === 'image') {
                  return (
                    <figure key={`desc-img-${idx}`} className="w-fit max-w-full overflow-hidden rounded-3xl border border-line bg-well">
                      <img
                        src={resolveMediaUrl(block.url)}
                        alt={block.alt}
                        loading="lazy"
                        className="block h-auto max-h-[760px] w-auto max-w-full object-contain"
                      />
                      {block.alt && block.alt !== 'Product highlight' && (
                        <figcaption className="px-4 py-2.5 text-xs text-muted">
                          {block.alt}
                        </figcaption>
                      )}
                    </figure>
                  );
                }
                if (block.type === 'list') {
                  return (
                    <ul key={`desc-list-${idx}`} className="list-disc space-y-2 pl-5">
                      {block.items.map((item, itemIdx) => (
                        <li key={itemIdx}>{item}</li>
                      ))}
                    </ul>
                  );
                }
                return <p key={`desc-p-${idx}`}>{block.text}</p>;
              })}
            </div>
          )}
        </div>

        {visualHighlights.length > 0 && (
          <div className="mt-12 space-y-10">
            {visualHighlights.map((highlight, idx) => (
              <div
                key={`${highlight.img}-${idx}`}
                className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl border border-line bg-surface p-4 sm:gap-10 sm:p-6 lg:grid-cols-12"
              >
                <div
                  className={`flex min-w-0 justify-center lg:col-span-6 ${
                    idx % 2 === 1 ? 'lg:order-2' : ''
                  }`}
                >
                  <div className="w-fit max-w-full overflow-hidden rounded-2xl bg-well">
                    <ProductImage
                      src={highlight.img}
                      alt={`${product.title} visual highlight ${idx + 1}`}
                      naturalSize
                      objectPosition={product.imagePosition}
                      fallbackLabel={product.title}
                      className="max-h-[460px]"
                    />
                  </div>
                </div>
                <div
                  className={`min-w-0 space-y-3 px-1 sm:px-3 lg:col-span-6 ${
                    idx % 2 === 1 ? 'lg:order-1' : ''
                  }`}
                >
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
                    Highlight {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                    {highlight.heading}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {highlight.body}
                  </p>
                  {highlight.specs.length > 0 && (
                    <dl className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
                      {highlight.specs.map((spec) => (
                        <div key={spec.label} className="min-w-0">
                          <dt className="text-xs text-muted">{spec.label}</dt>
                          <dd className="mt-0.5 text-sm font-semibold text-ink">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Customer Reviews Section */}
      <section id="reviews" className="mt-20 border-t border-line pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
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

          <div className="min-w-0 lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-2xl border border-line bg-surface p-6 space-y-4"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-ink">Write a review</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Verified buyers only — enter the email (and optional order ref) from a paid order
                  containing this product.
                </p>
              </div>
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
                  placeholder="Checkout email (not shown)"
                  className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>
              <input
                type="text"
                value={revOrderRef}
                onChange={(e) => setRevOrderRef(e.target.value.toUpperCase())}
                placeholder="Order reference (optional, e.g. CE-123456)"
                className="min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs uppercase text-ink"
              />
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
              {revMessage && (
                <p
                  role={revMessage.ok ? 'status' : 'alert'}
                  className={`text-xs font-medium ${
                    revMessage.ok
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                  }`}
                >
                  {revMessage.text}
                </p>
              )}
              <button
                type="submit"
                disabled={revBusy}
                className="min-h-[42px] w-full rounded-full bg-ink text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {revBusy ? 'Verifying & posting...' : 'Submit Verified Review'}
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
                <div className="flex h-[240px] w-full items-center justify-center">
                  <div className="w-fit max-w-full overflow-hidden rounded-2xl bg-well">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.title}
                      naturalSize
                      objectPosition={item.imagePosition}
                      fallbackLabel={item.title}
                      className="max-h-[240px] transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </div>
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
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 py-3 lg:hidden no-print">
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
      {/* Fullscreen Image Zoom Lightbox (portaled to body to escape transform containing blocks) */}
      {lightboxOpen &&
        gallery[activeImgIdx] &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Product image viewer"
            className="fixed inset-0 z-[9999] flex h-[100dvh] w-screen items-center justify-center bg-black/95 p-4 no-print"
            onClick={() => setLightboxOpen(false)}
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close fullscreen view"
              className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevImage();
                  }}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer sm:left-6"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNextImage();
                  }}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer sm:right-6"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <img
              src={resolveMediaUrl(gallery[activeImgIdx])}
              alt={`${product.title} enlarged`}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
            />

            {gallery.length > 1 && (
              <span className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/15 px-3.5 py-1 font-mono text-xs text-white tabular-nums">
                {activeImgIdx + 1} / {gallery.length}
              </span>
            )}
          </div>,
          document.body,
        )}
    </main>
  );
}
