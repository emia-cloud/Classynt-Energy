import { Minus, Plus, Trash2, X } from 'lucide-react';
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
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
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
      return {
        product,
        quantity: item.quantity,
        lineTotalNgn: product.priceNgn * item.quantity,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotalNgn = lines.reduce((sum, entry) => sum + entry.lineTotalNgn, 0);
  const freeThreshold = settings.freeShippingThresholdNgn;
  const remainingForFreeNg = Math.max(0, freeThreshold - subtotalNgn);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div
        className="fixed inset-0 bg-[#121417]/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative flex h-full w-full max-w-md flex-col bg-[#FFFFFF] shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-[#E4E6E3] px-6 py-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#121417]">Your Bag</h2>
            <p className="text-xs text-[#5C6268] tabular-nums">
              {lines.reduce((acc, l) => acc + l.quantity, 0)} items · {currency} pricing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#3B4046] transition-colors hover:bg-[#F2F3F2] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lines.length > 0 && freeThreshold > 0 && (
          <div className="border-b border-[#E4E6E3] bg-[#F8F9F8] px-6 py-3 text-xs text-[#3B4046]">
            {remainingForFreeNg === 0
              ? `Your order qualifies for free ${settings.logisticsPartner} delivery across Nigeria.`
              : `Add ${formatMoney(remainingForFreeNg, currency, settings.ngnToGhsRate)} more for free delivery in Nigeria.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="font-display text-base font-semibold text-[#121417]">
                Your bag is empty
              </p>
              <p className="mt-2 max-w-xs text-sm text-[#5C6268]">
                Explore solar fans, outdoor 4G routers, speakers, and portable lamps.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExploreProducts();
                }}
                className="mt-6 min-h-[44px] rounded-full bg-[#121417] px-6 py-2.5 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
              >
                Shop essentials
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E6E3]">
              {lines.map(({ product, quantity, lineTotalNgn }) => (
                <li key={product.id} className="flex gap-4 py-4">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F2F3F2]">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      objectPosition={product.imagePosition}
                      fallbackLabel={product.title}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#121417] leading-snug">
                          {product.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.title}`}
                          className="shrink-0 p-1 text-[#5C6268] transition-colors hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-[#5C6268] tabular-nums">
                        {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)} each
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-[#E4E6E3]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#3B4046] transition-colors hover:text-[#121417] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-medium text-[#121417] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, 1)}
                          disabled={quantity >= product.stockQuantity}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center text-[#3B4046] transition-colors hover:text-[#121417] disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="font-mono text-sm font-medium text-[#121417] tabular-nums">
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
          <div className="border-t border-[#E4E6E3] bg-[#FFFFFF] px-6 py-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#5C6268]">Subtotal</span>
              <span className="font-mono text-base font-medium text-[#121417] tabular-nums">
                {formatMoney(subtotalNgn, currency, settings.ngnToGhsRate)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5C6268]">
              Shipping for Nigeria or Ghana is calculated at checkout.
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#121417] px-6 py-3 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
