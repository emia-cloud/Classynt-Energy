import { useMemo, useState } from 'react';
import { ArrowLeft, Calculator, MessageCircle, Minus, Plus, Zap } from 'lucide-react';
import type { CurrencyCode, Product, StoreSettings } from '../types';
import { formatMoney } from '../lib/format';
import { ProductImage } from '../components/ProductImage';

interface SolarCalculatorViewProps {
  products: Product[];
  currency: CurrencyCode;
  settings: StoreSettings;
  onBack: () => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

interface AppliancePreset {
  id: string;
  label: string;
  watts: number;
  defaultQty: number;
  defaultHours: number;
}

const APPLIANCES: AppliancePreset[] = [
  { id: 'bulbs', label: 'LED Bulbs', watts: 10, defaultQty: 4, defaultHours: 6 },
  { id: 'fan', label: 'Stand / Table Fan', watts: 45, defaultQty: 1, defaultHours: 8 },
  { id: 'router', label: 'WiFi / 4G Router', watts: 15, defaultQty: 1, defaultHours: 12 },
  { id: 'phones', label: 'Phone / Power Bank Charging', watts: 20, defaultQty: 2, defaultHours: 3 },
  { id: 'tv', label: 'LED TV (32"–43")', watts: 65, defaultQty: 0, defaultHours: 5 },
  { id: 'laptop', label: 'Laptop / Work Setup', watts: 60, defaultQty: 0, defaultHours: 6 },
  { id: 'fridge', label: 'Small Energy-Saver Fridge', watts: 120, defaultQty: 0, defaultHours: 10 },
  { id: 'cctv', label: 'CCTV / Outdoor Security Lights', watts: 35, defaultQty: 0, defaultHours: 12 },
];

export function SolarCalculatorView({
  products,
  currency,
  settings,
  onBack,
  onOpenProduct,
  onQuickAdd,
}: SolarCalculatorViewProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(APPLIANCES.map((a) => [a.id, a.defaultQty])),
  );
  const [hours, setHours] = useState<Record<string, number>>(() =>
    Object.fromEntries(APPLIANCES.map((a) => [a.id, a.defaultHours])),
  );

  const calc = useMemo(() => {
    let peakWatts = 0;
    let dailyWh = 0;
    for (const a of APPLIANCES) {
      const q = quantities[a.id] ?? 0;
      const h = hours[a.id] ?? a.defaultHours;
      peakWatts += q * a.watts;
      dailyWh += q * a.watts * h;
    }
    const inverterVa = peakWatts === 0 ? 0 : Math.ceil((peakWatts * 1.4) / 250) * 250;
    const batteryWh = Math.ceil((dailyWh * 1.25) / 100) * 100;
    const recommendedPanelW = dailyWh === 0 ? 0 : Math.ceil((dailyWh / 4.2) / 50) * 50;
    return { peakWatts, dailyWh, inverterVa, batteryWh, recommendedPanelW };
  }, [quantities, hours]);

  const recommendations = useMemo(() => {
    const active = products.filter((p) => p.active && p.stockQuantity > 0);
    const wantedCats: string[] = [];
    if ((quantities.fan ?? 0) > 0) wantedCats.push('solar_fans');
    if ((quantities.router ?? 0) > 0) wantedCats.push('routers');
    if ((quantities.phones ?? 0) > 0 || (quantities.laptop ?? 0) > 0) wantedCats.push('power_banks');
    if ((quantities.bulbs ?? 0) > 0 || (quantities.cctv ?? 0) > 0) wantedCats.push('lighting');
    const matched = active.filter((p) => wantedCats.includes(p.category));
    return (matched.length > 0 ? matched : active).slice(0, 4);
  }, [products, quantities]);

  const waDigits = settings.whatsappNumber.replace(/[^\d]/g, '');
  const waSummary = encodeURIComponent(
    `Hello ${settings.brandName}, I used the Solar Sizing Calculator:\n` +
      `• Peak Load: ${calc.peakWatts}W\n` +
      `• Daily Energy: ${calc.dailyWh}Wh\n` +
      `• Recommended Inverter: ${calc.inverterVa}VA\n` +
      `• Recommended Battery: ${calc.batteryWh}Wh\n` +
      `• Suggested Solar Array: ${calc.recommendedPanelW}W\n` +
      `Please recommend the best package for my budget.`,
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" /> Back to store
      </button>

      <div className="max-w-2xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-accent">
          <Calculator className="h-3.5 w-3.5" /> Interactive Sizing Tool
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Solar Load &amp; Backup Calculator
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Select the appliances you want to power and how many hours of backup you need each day.
          We&apos;ll estimate the right solar capacity and match ready-to-ship essentials from our catalog.
        </p>
      </div>

      <div className="mt-8 grid w-full max-w-full gap-8 lg:grid-cols-[1.25fr_0.85fr]">
        {/* Appliance Picker */}
        <div className="min-w-0 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {APPLIANCES.map((a) => {
            const qty = quantities[a.id] ?? 0;
            const hrs = hours[a.id] ?? a.defaultHours;
            return (
              <div
                key={a.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{a.label}</p>
                  <p className="font-mono text-xs text-muted">{a.watts}W typical draw</p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="inline-flex items-center rounded-full border border-line bg-canvas">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantities((p) => ({ ...p, [a.id]: Math.max(0, (p[a.id] ?? 0) - 1) }))
                      }
                      aria-label={`Remove ${a.label}`}
                      className="flex h-8 w-8 items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono text-xs font-semibold text-ink tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantities((p) => ({ ...p, [a.id]: (p[a.id] ?? 0) + 1 }))}
                      aria-label={`Add ${a.label}`}
                      className="flex h-8 w-8 items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={hrs}
                      onChange={(e) =>
                        setHours((p) => ({
                          ...p,
                          [a.id]: Math.min(24, Math.max(1, Number(e.target.value) || 1)),
                        }))
                      }
                      className="h-8 w-14 rounded-lg border border-line bg-canvas px-2 text-center font-mono text-xs text-ink"
                    />
                    <span>hrs/day</span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recommendation Summary */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-line bg-surface p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold text-ink">
                Recommended Setup
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-well p-4">
                <p className="text-[11px] text-muted">Peak Load</p>
                <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                  {calc.peakWatts}W
                </p>
              </div>
              <div className="rounded-2xl bg-well p-4">
                <p className="text-[11px] text-muted">Daily Usage</p>
                <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                  {calc.dailyWh}Wh
                </p>
              </div>
              <div className="rounded-2xl bg-well p-4">
                <p className="text-[11px] text-muted">Suggested Inverter</p>
                <p className="mt-1 font-mono text-lg font-semibold text-accent tabular-nums">
                  {calc.inverterVa}VA+
                </p>
              </div>
              <div className="rounded-2xl bg-well p-4">
                <p className="text-[11px] text-muted">Battery Reserve</p>
                <p className="mt-1 font-mono text-lg font-semibold text-accent tabular-nums">
                  {calc.batteryWh}Wh+
                </p>
              </div>
            </div>

            <p className="rounded-xl border border-line bg-well px-4 py-3 text-xs leading-relaxed text-ink-secondary">
              Estimated solar array needed: <strong className="text-ink">{calc.recommendedPanelW}W+</strong>{' '}
              (assuming ~4.2 peak sun hours/day across West Africa and 25% safety headroom).
            </p>

            {waDigits && (
              <a
                href={`https://wa.me/${waDigits}?text=${waSummary}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#16A34A] px-5 text-sm font-medium text-white transition hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Send Plan to WhatsApp Desk</span>
              </a>
            )}
          </div>
        </aside>
      </div>

      {/* Matched Catalog Products */}
      <section className="mt-14 border-t border-line pt-10">
        <h2 className="font-display text-xl font-semibold text-ink">
          Matched Ready-to-Ship Essentials
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recommendations.map((product) => (
            <div
              key={product.id}
              className="flex flex-col rounded-2xl border border-line bg-surface p-4"
            >
              <button
                type="button"
                onClick={() => onOpenProduct(product.slug)}
                className="aspect-[4/3] overflow-hidden rounded-xl bg-well cursor-pointer"
              >
                <ProductImage
                  src={product.imageUrl}
                  alt={product.title}
                  objectPosition={product.imagePosition}
                  className="h-full w-full"
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenProduct(product.slug)}
                className="mt-3 text-left font-display text-sm font-semibold text-ink hover:text-accent cursor-pointer"
              >
                {product.title}
              </button>
              <p className="mt-auto pt-3 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium text-ink tabular-nums">
                  {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
                </span>
                <button
                  type="button"
                  onClick={() => onQuickAdd(product)}
                  className="min-h-[34px] rounded-full bg-ink px-3.5 text-xs font-medium text-canvas cursor-pointer"
                >
                  + Add
                </button>
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
