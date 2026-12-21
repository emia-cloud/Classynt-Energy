import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { CurrencyCode, Product, SolarGuide, StoreSettings } from '../types';
import { CATEGORY_LABELS, formatMoney } from '../lib/format';
import { ProductImage } from './ProductImage';

interface SearchOverlayProps {
  open: boolean;
  products: Product[];
  guides: SolarGuide[];
  currency: CurrencyCode;
  settings: StoreSettings;
  onClose: () => void;
  onOpenProduct: (slug: string) => void;
  onOpenGuide: (slug: string) => void;
}

export function SearchOverlay({
  open,
  products,
  guides,
  currency,
  settings,
  onClose,
  onOpenProduct,
  onOpenGuide,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const matchedProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = products.filter((p) => p.active);
    if (!q) return active.slice(0, 5);
    return active.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.shortTagline.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        CATEGORY_LABELS[p.category].toLowerCase().includes(q),
    );
  }, [products, query]);

  const matchedGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pub = guides.filter((g) => g.published);
    if (!q) return pub.slice(0, 2);
    return pub.filter(
      (g) => g.title.toLowerCase().includes(q) || g.excerpt.toLowerCase().includes(q),
    );
  }, [guides, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 backdrop-blur-xs sm:pt-24 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search store"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <Search className="h-5 w-5 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search solar fans, routers, power banks, guides..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none sm:text-base"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-well hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-5 space-y-6">
          <div>
            <p className="text-xs font-medium text-muted">
              {query.trim() ? `Products (${matchedProducts.length})` : 'Popular Essentials'}
            </p>
            {matchedProducts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No matching products found.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line/60">
                {matchedProducts.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProduct(p.slug);
                        onClose();
                      }}
                      className="flex w-full items-center gap-3.5 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-well cursor-pointer"
                    >
                      <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-well">
                        <ProductImage src={p.imageUrl} alt={p.title} className="h-full w-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{p.title}</p>
                        <p className="truncate text-xs text-muted">{CATEGORY_LABELS[p.category]}</p>
                      </div>
                      <span className="font-mono text-xs font-medium text-ink tabular-nums shrink-0">
                        {formatMoney(p.priceNgn, currency, settings.ngnToGhsRate)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {matchedGuides.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted">Solar Guides</p>
              <ul className="mt-2 space-y-1.5">
                {matchedGuides.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenGuide(g.slug);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-well cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{g.title}</p>
                        <p className="text-xs text-accent">{g.tag}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
