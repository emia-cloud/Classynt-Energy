import { GitCompareArrows, X } from 'lucide-react';
import type { CurrencyCode, Product, StoreSettings } from '../types';
import { CATEGORY_LABELS, formatMoney } from '../lib/format';
import { ProductImage } from './ProductImage';

interface CompareBarAndModalProps {
  products: Product[];
  currency: CurrencyCode;
  settings: StoreSettings;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onQuickAdd: (product: Product) => void;
  onOpenProduct: (slug: string) => void;
}

export function CompareBarAndModal({
  products,
  currency,
  settings,
  open,
  onOpen,
  onClose,
  onRemove,
  onClear,
  onQuickAdd,
  onOpenProduct,
}: CompareBarAndModalProps) {
  if (products.length === 0) return null;

  const specLabels = Array.from(
    new Set(products.flatMap((p) => p.specs.map((s) => s.label))),
  ).slice(0, 8);

  return (
    <>
      {/* Floating Compare Pill */}
      {!open && (
        <div className="fixed bottom-5 left-5 z-40 flex items-center gap-2 rounded-full border border-line bg-ink px-4 py-2.5 text-xs font-medium text-canvas shadow-xl no-print animate-fade-rise">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            <GitCompareArrows className="h-4 w-4 text-accent" />
            <span>Compare ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear comparison"
            className="ml-1 rounded-full p-0.5 text-canvas/70 hover:text-canvas cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Compare products"
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
          <div className="relative z-10 max-h-[88vh] w-full max-w-4xl overflow-auto rounded-3xl border border-line bg-surface p-6 text-ink shadow-2xl animate-fade-rise">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-5 w-5 text-accent" />
                <h2 className="font-display text-lg font-semibold">Product Comparison</h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClear}
                  className="text-xs font-medium text-muted hover:text-ink cursor-pointer"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close comparison"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-well cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr>
                    <th className="w-36 py-2 pr-4 text-xs font-medium text-muted align-top">
                      Product
                    </th>
                    {products.map((p) => (
                      <th key={p.id} className="px-3 pb-4 align-top">
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => onRemove(p.id)}
                            aria-label={`Remove ${p.title}`}
                            className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-ink cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProduct(p.slug);
                            }}
                            className="block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-well cursor-pointer"
                          >
                            <ProductImage
                              src={p.imageUrl}
                              alt={p.title}
                              objectPosition={p.imagePosition}
                              className="h-full w-full"
                            />
                          </button>
                          <p className="mt-2 font-display text-sm font-semibold text-ink">
                            {p.title}
                          </p>
                          <p className="mt-0.5 font-mono text-xs font-medium text-accent tabular-nums">
                            {formatMoney(p.priceNgn, currency, settings.ngnToGhsRate)}
                          </p>
                          <button
                            type="button"
                            disabled={p.stockQuantity <= 0}
                            onClick={() => onQuickAdd(p)}
                            className="mt-2 min-h-[34px] w-full rounded-full bg-ink text-xs font-medium text-canvas disabled:opacity-40 cursor-pointer"
                          >
                            {p.stockQuantity <= 0 ? 'Out of stock' : 'Add to bag'}
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-xs">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-muted">Category</td>
                    {products.map((p) => (
                      <td key={p.id} className="px-3 py-3 text-ink-secondary">
                        {CATEGORY_LABELS[p.category]}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-muted">Availability</td>
                    {products.map((p) => (
                      <td key={p.id} className="px-3 py-3 text-ink-secondary">
                        {p.stockQuantity > 0 ? `In stock (${p.stockQuantity})` : 'Out of stock'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-muted">SKU</td>
                    {products.map((p) => (
                      <td key={p.id} className="px-3 py-3 font-mono text-muted">
                        {p.sku}
                      </td>
                    ))}
                  </tr>
                  {specLabels.map((label) => (
                    <tr key={label}>
                      <td className="py-3 pr-4 font-medium text-muted">{label}</td>
                      {products.map((p) => {
                        const match = p.specs.find((s) => s.label === label);
                        return (
                          <td key={p.id} className="px-3 py-3 text-ink-secondary">
                            {match?.value || '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
