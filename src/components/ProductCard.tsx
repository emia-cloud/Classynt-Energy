import { useState } from 'react';
import { Heart, Plus, Star } from 'lucide-react';
import type { CurrencyCode, Product, StoreSettings } from '../types';
import { CATEGORY_LABELS, formatMoney, getDiscountPercent } from '../lib/format';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  currency: CurrencyCode;
  settings: StoreSettings;
  averageRating?: number;
  reviewCount?: number;
  wishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  currency,
  settings,
  averageRating = 0,
  reviewCount = 0,
  wishlisted = false,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
}: ProductCardProps) {
  const [popping, setPopping] = useState(false);
  const isOutOfStock = product.stockQuantity <= 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 6;
  const discountPct = getDiscountPercent(product.priceNgn, product.compareAtPriceNgn);

  const handleHeart = () => {
    setPopping(true);
    window.setTimeout(() => setPopping(false), 300);
    onToggleWishlist?.(product.id);
  };

  return (
    <article className="group flex h-full flex-col transition-transform duration-300 hover:-translate-y-1">
      <div className="relative flex h-[265px] w-full items-center justify-center sm:h-[245px] lg:h-[265px]">
        <div className="relative inline-flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl bg-well">
          <button
            type="button"
            onClick={() => onOpenProduct(product.slug)}
            className="block text-left cursor-pointer"
            aria-label={`View ${product.title}`}
          >
            <ProductImage
              src={product.imageUrl}
              alt={product.title}
              naturalSize
              objectPosition={product.imagePosition}
              fallbackLabel={product.title}
              className="max-h-[265px] sm:max-h-[245px] lg:max-h-[265px] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          </button>

          {discountPct && (
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] font-semibold text-canvas shadow-sm">
              -{discountPct}%
            </span>
          )}

          {onToggleWishlist && (
            <button
              type="button"
              onClick={handleHeart}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface transition-colors hover:border-ink cursor-pointer ${
                popping ? 'animate-heart-pop' : ''
              }`}
            >
              <Heart
                className={`h-4 w-4 transition-colors ${
                  wishlisted ? 'fill-[#E11D48] text-[#E11D48]' : 'text-ink-secondary'
                }`}
                strokeWidth={1.75}
              />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate">{CATEGORY_LABELS[product.category]}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                isOutOfStock
                  ? 'text-[#B91C1C] dark:text-[#F87171]'
                  : isLowStock
                    ? 'text-[#B45309] dark:text-[#FBBF24]'
                    : ''
              }
            >
              {isOutOfStock ? 'Out of stock' : isLowStock ? `Only ${product.stockQuantity} left` : 'In stock'}
            </span>
          </div>
          {reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 shrink-0 font-mono text-[11px] text-ink-secondary">
              <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
              {averageRating.toFixed(1)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className="mt-1.5 text-left font-display text-base font-semibold text-ink leading-snug transition-colors hover:text-accent cursor-pointer"
        >
          {product.title}
        </button>

        <p className="mt-1 line-clamp-2 text-sm text-muted leading-relaxed">
          {product.shortTagline}
        </p>

        {product.variants.length > 0 && (
          <p className="mt-1.5 text-[11px] font-medium text-accent">
            {product.variants.length} options available
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-[15px] font-medium text-ink tabular-nums">
              {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
            </span>
            {product.compareAtPriceNgn && product.compareAtPriceNgn > product.priceNgn && (
              <span className="font-mono text-xs text-muted/80 line-through tabular-nums">
                {formatMoney(product.compareAtPriceNgn, currency, settings.ngnToGhsRate)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition-all hover:border-ink hover:bg-ink hover:text-canvas active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}
