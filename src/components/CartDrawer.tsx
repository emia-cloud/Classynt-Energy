import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import type { CartItem, CurrencyCode, Product, StoreSettings } from '../types';
import { formatMoney } from '../lib/format';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  products: Product[];
  currency: CurrencyCode;
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (productId: string, variantId: string | null | undefined, delta: number) => void;
  onRemoveItem: (productId: string, variantId?: string | null) => void;
  onProceedToCheckout: () => void;
  onExploreProducts: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  products,
  currency,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
  onExploreProducts,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId)
        : undefined;
      const unitPriceNgn = Math.max(0, product.priceNgn + (variant?.priceDeltaNgn ?? 0));
      const maxStock = variant ? variant.stockQuantity : product.stockQuantity;
      return {
        product,
        variant,
        maxStock,
        variantLabel: variant?.label ?? item.variantLabel ?? null,
        unitPriceNgn,
        quantity: item.quantity,
        lineTotalNgn: unitPriceNgn * item.quantity,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotalNgn = lines.reduce((sum, entry) => sum + entry.lineTotalNgn, 0);
  const freeThreshold = settings.freeShippingThresholdNgn;
  const remainingForFreeNg = Math.max(0, freeThreshold - subtotalNgn);
  const progressPct = freeThreshold > 0 ? Math.min(100, Math.round((subtotalNgn / freeThreshold) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative flex h-full w-full max-w-md flex-col bg-surface text-ink shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Your Bag</h2>
            <p className="text-xs text-muted tabular-nums">
              {lines.reduce((acc, l) => acc + l.quantity, 0)} items · {currency} pricing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-well cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lines.length > 0 && settings.freeShippingEnabled ? (
          <div className="border-b border-line bg-well px-6 py-3 text-xs text-ink-secondary">
            <p className="font-medium text-[#15803D] dark:text-[#4ADE80]">
              Free shipping included via {settings.logisticsPartner}
            </p>
          </div>
        ) : lines.length > 0 && freeThreshold > 0 ? (
          <div className="border-b border-line bg-well px-6 py-3 text-xs text-ink-secondary">
            <p>
              {remainingForFreeNg === 0
                ? `Unlocked free ${settings.logisticsPartner} delivery in Nigeria.`
                : `Add ${formatMoney(remainingForFreeNg, currency, settings.ngnToGhsRate)} more for free Nigeria delivery.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="font-display text-base font-semibold text-ink">Your bag is empty</p>
              <p className="mt-2 max-w-xs text-sm text-muted">
                Explore solar fans, outdoor 4G routers, power banks, speakers, and lamps.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExploreProducts();
                }}
                className="mt-6 min-h-[44px] rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-canvas transition-opacity hover:opacity-90 cursor-pointer"
              >
                Shop essentials
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {lines.map(({ product, variant, maxStock, variantLabel, unitPriceNgn, quantity, lineTotalNgn }) => (
                <li key={`${product.id}-${variant?.id ?? 'base'}`} className="flex gap-4 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-well">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      objectPosition={product.imagePosition}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink leading-snug truncate">
                            {product.title}
                          </p>
                          {variantLabel && (
                            <p className="text-xs text-accent truncate">{variantLabel}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id, variant?.id ?? null)}
                          aria-label={`Remove ${product.title}`}
                          className="shrink-0 p-1 text-muted transition-colors hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                        {formatMoney(unitPriceNgn, currency, settings.ngnToGhsRate)} each
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-line bg-canvas">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, variant?.id ?? null, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center text-ink-secondary transition-colors hover:text-ink cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-medium text-ink tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, variant?.id ?? null, 1)}
                          disabled={quantity >= maxStock}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center text-ink-secondary transition-colors hover:text-ink disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="font-mono text-sm font-medium text-ink tabular-nums">
                        {formatMoney(lineTotalNgn, currency, settings.ngnToGhsRate)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-line bg-surface px-6 py-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Subtotal</span>
              <span className="font-mono text-base font-medium text-ink tabular-nums">
                {formatMoney(subtotalNgn, currency, settings.ngnToGhsRate)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {settings.freeShippingEnabled
                ? 'Promo codes are applied at checkout · Free shipping included.'
                : 'Promo codes and Nigeria/Ghana delivery rates are applied at checkout.'}
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-opacity hover:opacity-90 active:scale-[0.99] cursor-pointer"
            >
              Proceed to Checkout
            </button>
            {settings.whatsappNumber.replace(/[^\d]/g, '') && (
              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                  `Hello ${settings.brandName}, I'd like help/to order these items:\n` +
                    lines
                      .map(
                        (l) =>
                          `• ${l.quantity}x ${l.product.title}${l.variantLabel ? ` (${l.variantLabel})` : ''}`,
                      )
                      .join('\n') +
                    `\nSubtotal: ${formatMoney(subtotalNgn, currency, settings.ngnToGhsRate)}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#86EFAC] bg-[#F0FDF4] text-xs font-medium text-[#15803D] transition hover:bg-[#DCFCE7] dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80] dark:hover:bg-[#143D24]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Share bag on WhatsApp</span>
              </a>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
