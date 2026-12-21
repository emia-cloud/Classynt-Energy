import { Plus } from 'lucide-react';
import type { CurrencyCode, Product, StoreSettings } from '../types';
import { CATEGORY_LABELS, formatMoney } from '../lib/format';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  currency: CurrencyCode;
  settings: StoreSettings;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  currency,
  settings,
  onOpenProduct,
  onQuickAdd,
}: ProductCardProps) {
  const isOutOfStock = product.stockQuantity <= 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 6;

  return (
    <article className="group flex h-full flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onOpenProduct(product.slug)}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F2F3F2] text-left cursor-pointer"
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.title}
          objectPosition={product.imagePosition}
          fallbackLabel={product.title}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </button>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center gap-2 text-xs text-[#5C6268]">
          <span>{CATEGORY_LABELS[product.category]}</span>
          <span aria-hidden="true">·</span>
          <span className={isOutOfStock ? 'text-[#B91C1C]' : isLowStock ? 'text-[#B45309]' : ''}>
            {isOutOfStock ? 'Out of stock' : isLowStock ? `Only ${product.stockQuantity} left` : 'In stock'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className="mt-1.5 text-left font-display text-base font-semibold text-[#121417] leading-snug transition-colors hover:text-[#B87314] cursor-pointer"
        >
          {product.title}
        </button>

        <p className="mt-1 line-clamp-2 text-sm text-[#5C6268] leading-relaxed">
          {product.shortTagline}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[15px] font-medium text-[#121417] tabular-nums">
              {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
            </span>
            {product.compareAtPriceNgn && product.compareAtPriceNgn > product.priceNgn && (
              <span className="font-mono text-xs text-[#5C6268]/80 line-through tabular-nums">
                {formatMoney(product.compareAtPriceNgn, currency, settings.ngnToGhsRate)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#121417] transition-colors hover:border-[#121417] hover:bg-[#121417] hover:text-[#F8F9F8] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}
