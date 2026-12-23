import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Layers,
  LayoutGrid,
  List,
  Play,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Square,
  Box,
} from 'lucide-react';
import type {
  CurrencyCode,
  Product,
  ProductCategory,
  StoreSettings,
  ThemeMode,
} from '../../types';
import { CATEGORY_LABELS, formatMoney, getDiscountPercent } from '../../lib/format';
import { ShowroomEngine, type CameraPreset } from '../../lib/three/showroomEngine';
import { getProductFinishes, type FinishPreset } from '../../lib/three/variantFinish';
import { ProductImage } from '../ProductImage';

interface ShowroomExperienceProps {
  products: Product[];
  settings: StoreSettings;
  currency: CurrencyCode;
  theme: ThemeMode;
  category: 'all' | ProductCategory;
  viewMode: 'showroom' | 'grid' | 'list';
  onChangeCategory: (category: 'all' | ProductCategory) => void;
  onChangeViewMode: (mode: 'showroom' | 'grid' | 'list') => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenProduct: (slug: string) => void;
  onAddToBag: (
    product: Product,
    qty?: number,
    variantId?: string | null,
    variantLabel?: string | null,
  ) => void;
  onGoCalculator: () => void;
  onGoHome?: () => void;
}

const ZONE_TABS: Array<'all' | ProductCategory> = [
  'all',
  'solar_fans',
  'routers',
  'power_banks',
  'speakers',
  'lighting',
];

const VIEW_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'hero', label: '3/4' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
  { id: 'back', label: 'Back' },
];

const DEMO_ACTION_LABELS: Record<ProductCategory, string> = {
  solar_fans: 'Run Fan Blades',
  routers: 'Test LTE Signal',
  power_banks: 'Power & Solar Wings',
  speakers: 'Pulse Woofer',
  lighting: 'Switch Lamp On',
};

export function ShowroomExperience({
  products,
  settings,
  currency,
  theme,
  category,
  viewMode,
  onChangeCategory,
  onChangeViewMode,
  onChangeCurrency,
  onOpenProduct,
  onAddToBag,
  onGoCalculator,
  onGoHome,
}: ShowroomExperienceProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShowroomEngine | null>(null);

  const [hoveredInfo, setHoveredInfo] = useState<{
    product: Product;
    x: number;
    y: number;
  } | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [activeFinish, setActiveFinish] = useState<FinishPreset | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [demoActive, setDemoActive] = useState(false);
  const [explodeValue, setExplodeValue] = useState(0);
  const [layerLabels, setLayerLabels] = useState<string[]>([]);
  const [customModelState, setCustomModelState] = useState<'idle' | 'loading' | 'loaded' | 'fallback'>('idle');
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [mobileInspectTab, setMobileInspectTab] = useState<'views' | 'explode' | 'finish'>('views');
  const [webglError, setWebglError] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const inspectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === inspectedId) ?? null,
    [activeProducts, inspectedId],
  );

  const finishes = useMemo(
    () => (inspectedProduct ? getProductFinishes(inspectedProduct) : []),
    [inspectedProduct],
  );

  const categoryProducts = useMemo(
    () =>
      category === 'all'
        ? activeProducts
        : activeProducts.filter((p) => p.category === category),
    [activeProducts, category],
  );

  const handleSelectProduct = useCallback((product: Product) => {
    setInspectedId(product.id);
    setHoveredInfo(null);
    setCameraPreset('hero');
    setExplodeValue(0);
    setDemoActive(false);
    setControlsCollapsed(false);
    setMobileInspectTab('views');
    const list = getProductFinishes(product);
    setActiveFinish(list[0] ?? null);
  }, []);

  // Initialize Three.js engine once cleanly
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new ShowroomEngine(container, theme === 'dark', {
        onHoverProduct: (prod, pos) => {
          if (!prod || !pos) {
            setHoveredInfo(null);
          } else {
            setHoveredInfo({ product: prod, x: pos.x, y: pos.y });
          }
        },
        onSelectProduct: (prod) => {
          handleSelectProduct(prod);
        },
        onCustomModelState: (state) => {
          setCustomModelState(state);
          if (state === 'idle' || state === 'loading' || state === 'loaded') {
            setCustomModelError(null);
          }
        },
        onCustomModelError: (msg) => {
          setCustomModelError(msg);
        },
        onWebglLost: (lost) => {
          setWebglError(lost);
        },
        onInspectLabels: (labels) => {
          setLayerLabels(labels);
        },
      });
      engineRef.current = engine;
      setWebglError(false);

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
    // Intentionally mount WebGL context once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync light/dark showroom theme
  useEffect(() => {
    engineRef.current?.applyTheme(theme === 'dark');
  }, [theme]);

  // Sync catalog items & zone layout (renders ALL category items in 3D amphitheater)
  useEffect(() => {
    engineRef.current?.setCatalogLayout(products, category);
  }, [products, category]);

  // Reset inspect selection when changing zone
  useEffect(() => {
    setInspectedId(null);
    setDemoActive(false);
    setExplodeValue(0);
  }, [category]);

  // Sync inspect product selection with 3D camera
  useEffect(() => {
    engineRef.current?.inspectProduct(inspectedId, 'hero');
  }, [inspectedId]);

  // Sync exploded view slider
  useEffect(() => {
    engineRef.current?.setExplodeTarget(explodeValue);
  }, [explodeValue]);

  // Sync live demo toggle
  useEffect(() => {
    engineRef.current?.setDemoActive(demoActive);
  }, [demoActive]);

  // Keyboard shortcut: 'H' toggles controls dock; 'Escape' exits inspect mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && inspectedId) {
        setInspectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedId]);

  const handleSelectFinish = (finish: FinishPreset) => {
    setActiveFinish(finish);
    engineRef.current?.setFinishForInspected(finish);
  };

  const handleSelectPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  };

  const handleOneTapBag = () => {
    if (!inspectedProduct) return;
    const chosenVariant = activeFinish?.variant;
    onAddToBag(
      inspectedProduct,
      1,
      chosenVariant ? chosenVariant.id : null,
      chosenVariant ? chosenVariant.label : activeFinish?.label ?? null,
    );
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  // Price & stock calculation for inspected item
  const effectiveVariant = activeFinish?.variant;
  const effectivePriceNgn = inspectedProduct
    ? Math.max(0, inspectedProduct.priceNgn + (effectiveVariant?.priceDeltaNgn ?? 0))
    : 0;
  const effectiveStock = inspectedProduct
    ? effectiveVariant
      ? effectiveVariant.stockQuantity
      : inspectedProduct.stockQuantity
    : 0;
  const discountPct = inspectedProduct
    ? getDiscountPercent(effectivePriceNgn, inspectedProduct.compareAtPriceNgn)
    : null;

  return (
    <section
      aria-label="Interactive 3D Solar Showroom"
      className="relative w-full overflow-hidden bg-canvas"
      style={{ height: 'calc(100svh - 84px)', minHeight: '540px', maxHeight: '920px' }}
    >
      {/* Dedicated WebGL Canvas Container (no backdrop-blur siblings) */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* WebGL Error / Unsupported Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-canvas p-6">
          <div className="max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-lg">
            <Box className="mx-auto h-8 w-8 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold text-ink">
              3D Graphics Paused on This Device
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              Your browser paused WebGL rendering. Switch instantly to the full catalog grid or
              reload the 3D showroom.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onChangeViewMode('grid')}
                className="min-h-[42px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
              >
                Open Catalog Grid
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] rounded-full border border-line bg-well px-5 text-xs font-medium text-ink cursor-pointer"
              >
                Reload 3D View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Strip inside Showroom (Non-blocking, crisp solid surface) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        {/* Left: Breadcrumb / Zone Title */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2 shadow-sm">
          {inspectedProduct ? (
            <button
              type="button"
              onClick={() => setInspectedId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-accent cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Gallery</span>
            </button>
          ) : (
            <>
              {onGoHome && (
                <button
                  type="button"
                  onClick={onGoHome}
                  className="text-xs text-muted hover:text-ink cursor-pointer"
                >
                  Home /
                </button>
              )}
              <span className="font-display text-xs font-semibold text-ink sm:text-sm">
                {category === 'all' ? `${settings.brandName} 3D Showroom` : CATEGORY_LABELS[category]}
              </span>
              <span className="hidden font-mono text-[11px] text-muted sm:inline">
                ({categoryProducts.length})
              </span>
            </>
          )}
        </div>

        {/* Right: Currency + View Switcher (3D Showroom / Grid / List) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5 shadow-sm">
            {(['NGN', 'GHS'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeCurrency(code)}
                className={`min-h-[32px] rounded-full px-2.5 text-[11px] font-medium transition cursor-pointer ${
                  currency === code ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {code === 'NGN' ? '₦ NGN' : 'GH₵'}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-line bg-surface p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => onChangeViewMode('showroom')}
              aria-label="3D Showroom view"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 text-xs font-medium cursor-pointer ${
                viewMode === 'showroom' ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">3D</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('grid')}
              aria-label="Grid catalog view"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-2.5 text-xs font-medium cursor-pointer ${
                viewMode === 'grid' ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('list')}
              aria-label="List catalog view"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-full px-2.5 text-xs font-medium cursor-pointer ${
                viewMode === 'list' ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Hover Tooltip on Desktop Pointer Over Product */}
      {hoveredInfo && !inspectedProduct && (
        <div
          className="pointer-events-none absolute z-20 hidden max-w-[230px] rounded-xl border border-line bg-surface px-3 py-2 shadow-lg sm:block"
          style={{
            left: `${Math.min(Math.max(hoveredInfo.x + 14, 16), 720)}px`,
            top: `${Math.max(hoveredInfo.y - 54, 68)}px`,
          }}
        >
          <p className="font-display text-xs font-semibold text-ink line-clamp-1">
            {hoveredInfo.product.title}
          </p>
          <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono font-semibold text-accent tabular-nums">
              {formatMoney(hoveredInfo.product.priceNgn, currency, settings.ngnToGhsRate)}
            </span>
            <span className="text-muted">Click to inspect</span>
          </div>
        </div>
      )}

      {/* Optional Custom GLB loading or fallback badge (top-left under breadcrumb) */}
      {inspectedProduct && customModelState === 'loading' && (
        <div className="pointer-events-none absolute left-4 top-16 z-10 rounded-xl border border-line bg-surface px-3 py-1.5 text-[11px] font-medium text-ink-secondary shadow-sm">
          Loading custom 3D hardware scan...
        </div>
      )}
      {inspectedProduct && customModelState === 'fallback' && customModelError && (
        <div className="pointer-events-none absolute left-4 top-16 z-10 max-w-xs rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1.5 text-[11px] text-[#92400E] shadow-sm dark:border-[#78350F] dark:bg-[#2B1F0A] dark:text-[#FCD34D]">
          Showing standard 3D model — custom file failed to load: {customModelError}
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3 sm:bottom-4"
      >
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-line bg-surface px-3.5 py-1 text-[11px] font-medium text-ink-secondary shadow-sm hover:text-ink cursor-pointer"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="pointer-events-auto w-full max-w-[960px] rounded-2xl border border-line bg-surface p-3 shadow-xl">
            {!inspectedProduct ? (
              /* ── OVERVIEW / ZONE NAVIGATION DOCK ── */
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {ZONE_TABS.map((zone) => {
                      const active = category === zone;
                      return (
                        <button
                          key={zone}
                          type="button"
                          onClick={() => onChangeCategory(zone)}
                          className={`shrink-0 min-h-[32px] rounded-full px-3 text-xs font-medium transition cursor-pointer ${
                            active
                              ? 'bg-ink text-canvas'
                              : 'border border-line bg-well text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {zone === 'all' ? 'All Zones' : CATEGORY_LABELS[zone]}
                        </button>
                      );
                    })}
                  </div>
                  {category !== 'all' && categoryProducts.length > 0 && (
                    <span className="hidden shrink-0 font-mono text-[11px] text-muted sm:inline">
                      {categoryProducts.length} in 3D
                    </span>
                  )}
                </div>

                {/* Quick Product Strip showing all items in selected category for instant 1-tap inspect */}
                <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
                  {categoryProducts.length === 0 ? (
                    <p className="py-1 text-xs text-muted">
                      No products in this zone yet. Tap All Zones or add products in Staff Portal.
                    </p>
                  ) : (
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      {categoryProducts.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleSelectProduct(prod)}
                          className="flex shrink-0 items-center gap-2 rounded-xl border border-line bg-well px-2.5 py-1.5 text-left transition hover:border-accent cursor-pointer"
                        >
                          <div className="h-7 w-7 shrink-0 overflow-hidden rounded-lg bg-surface">
                            <ProductImage src={prod.imageUrl} alt={prod.title} className="h-full w-full" />
                          </div>
                          <div className="max-w-[155px]">
                            <p className="truncate text-[11px] font-medium text-ink">{prod.title}</p>
                            <p className="font-mono text-[10px] text-accent tabular-nums">
                              {formatMoney(prod.priceNgn, currency, settings.ngnToGhsRate)}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onGoCalculator}
                    className="hidden shrink-0 items-center gap-1.5 rounded-full border border-line bg-well px-3.5 py-2 text-xs font-medium text-ink hover:border-ink sm:inline-flex cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                    <span>Solar Sizing</span>
                  </button>
                </div>
              </div>
            ) : (
              /* ── 3D PRODUCT INSPECT STAGE DOCK + ONE-TAP PURCHASE CARD ── */
              <div>
                {/* Compact Mobile Inspect Dock (< lg): keeps 70%+ of portrait canvas open */}
                <div className="space-y-2 lg:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-xs font-semibold text-ink">
                        {inspectedProduct.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                        <span className="font-mono font-bold text-ink tabular-nums">
                          {formatMoney(effectivePriceNgn, currency, settings.ngnToGhsRate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(inspectedProduct.slug)}
                          className="font-medium text-accent hover:underline cursor-pointer"
                        >
                          Full Specs
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={effectiveStock <= 0}
                      onClick={handleOneTapBag}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition cursor-pointer disabled:opacity-45 ${
                        addedFeedback ? 'bg-[#15803D] text-white' : 'bg-ink text-canvas'
                      }`}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>{addedFeedback ? 'Added' : effectiveStock > 0 ? 'Add to Bag' : 'Sold Out'}</span>
                    </button>
                  </div>

                  {/* Mobile 3-Tab Switcher */}
                  <div className="flex items-center gap-1 border-t border-line pt-2">
                    {(
                      [
                        { id: 'views', label: 'Angles & Demo' },
                        { id: 'explode', label: 'Explode' },
                        ...(finishes.length > 0 ? [{ id: 'finish', label: 'Finish' }] : []),
                      ] as Array<{ id: 'views' | 'explode' | 'finish'; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setMobileInspectTab(t.id)}
                        className={`min-h-[28px] rounded-full px-3 text-[11px] font-medium cursor-pointer ${
                          mobileInspectTab === t.id
                            ? 'bg-ink text-canvas'
                            : 'bg-well text-ink-secondary'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {mobileInspectTab === 'views' && (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 overflow-x-auto">
                        {VIEW_PRESETS.map((vp) => (
                          <button
                            key={vp.id}
                            type="button"
                            onClick={() => handleSelectPreset(vp.id)}
                            className={`min-h-[28px] shrink-0 rounded-full px-2.5 text-[11px] font-medium cursor-pointer ${
                              cameraPreset === vp.id
                                ? 'bg-ink text-canvas'
                                : 'border border-line bg-well text-ink-secondary'
                            }`}
                          >
                            {vp.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDemoActive((prev) => !prev)}
                        className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium cursor-pointer ${
                          demoActive ? 'bg-accent text-white' : 'border border-accent bg-well text-ink'
                        }`}
                      >
                        {demoActive ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                        <span>{demoActive ? 'Stop' : 'Demo'}</span>
                      </button>
                    </div>
                  )}

                  {mobileInspectTab === 'explode' && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-well px-3 py-1.5">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(explodeValue * 100)}
                        onChange={(e) => setExplodeValue(Number(e.target.value) / 100)}
                        aria-label="Exploded internal layers"
                        className="h-1.5 flex-1 accent-accent cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-muted tabular-nums w-8 text-right">
                        {Math.round(explodeValue * 100)}%
                      </span>
                    </div>
                  )}

                  {mobileInspectTab === 'finish' && finishes.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {finishes.map((fin) => {
                        const selected = activeFinish?.id === fin.id;
                        return (
                          <button
                            key={fin.id}
                            type="button"
                            onClick={() => handleSelectFinish(fin)}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] cursor-pointer ${
                              selected
                                ? 'border-accent bg-well font-semibold text-ink'
                                : 'border-line bg-surface text-ink-secondary'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/20"
                              style={{ backgroundColor: fin.swatchHex }}
                            />
                            <span>{fin.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Spacious Desktop Inspect Dock (lg+) */}
                <div className="hidden lg:grid lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-3">
                  {/* Left Column: Demo, Explode, Swatches & Camera Presets */}
                  <div className="space-y-2.5 min-w-0">
                    {/* Row 1: Camera Views + Live Demo Button */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 overflow-x-auto">
                        {VIEW_PRESETS.map((vp) => (
                          <button
                            key={vp.id}
                            type="button"
                            onClick={() => handleSelectPreset(vp.id)}
                            className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-medium transition cursor-pointer ${
                              cameraPreset === vp.id
                                ? 'bg-ink text-canvas'
                                : 'border border-line bg-well text-ink-secondary hover:text-ink'
                            }`}
                          >
                            {vp.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDemoActive((prev) => !prev)}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition cursor-pointer ${
                          demoActive
                            ? 'bg-accent text-white'
                            : 'border border-accent bg-well text-ink hover:bg-accent hover:text-white'
                        }`}
                      >
                        {demoActive ? (
                          <>
                            <Square className="h-3 w-3 fill-current" />
                            <span>Stop Demo</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            <span>{DEMO_ACTION_LABELS[inspectedProduct.category]}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Row 2: Exploded Internal Layers Slider */}
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-well px-3 py-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                        <Layers className="h-3.5 w-3.5 text-accent" />
                        <span>Explode View</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(explodeValue * 100)}
                        onChange={(e) => setExplodeValue(Number(e.target.value) / 100)}
                        aria-label="Exploded internal layers"
                        className="h-1.5 flex-1 min-w-[110px] accent-accent cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-muted tabular-nums w-9 text-right">
                        {Math.round(explodeValue * 100)}%
                      </span>
                      {explodeValue > 0.05 && (
                        <button
                          type="button"
                          onClick={() => setExplodeValue(0)}
                          aria-label="Assemble layers"
                          className="text-muted hover:text-ink cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Optional visible layer readout when exploded */}
                    {explodeValue > 0.15 && layerLabels.length > 0 && (
                      <p className="truncate text-[11px] text-muted">
                        Layers: <span className="text-ink-secondary">{layerLabels.join(' · ')}</span>
                      </p>
                    )}

                    {/* Row 3: Finish / Variant Swatches */}
                    {finishes.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-medium text-muted">Finish / Option:</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {finishes.map((fin) => {
                            const selected = activeFinish?.id === fin.id;
                            return (
                              <button
                                key={fin.id}
                                type="button"
                                onClick={() => handleSelectFinish(fin)}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition cursor-pointer ${
                                  selected
                                    ? 'border-accent bg-well font-semibold text-ink'
                                    : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 rounded-full border border-black/20"
                                  style={{ backgroundColor: fin.swatchHex }}
                                />
                                <span>{fin.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column: One-Tap Purchase Card */}
                  <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-line bg-well p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-ink">
                          {inspectedProduct.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          {activeFinish?.label ?? CATEGORY_LABELS[inspectedProduct.category]} · SKU{' '}
                          <span className="font-mono">{inspectedProduct.sku}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(inspectedProduct.slug)}
                        className="shrink-0 text-[11px] font-medium text-accent hover:underline cursor-pointer"
                      >
                        Full Specs
                      </button>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-base font-bold text-ink tabular-nums">
                          {formatMoney(effectivePriceNgn, currency, settings.ngnToGhsRate)}
                        </span>
                        {inspectedProduct.compareAtPriceNgn && discountPct && (
                          <span className="font-mono text-xs text-muted line-through tabular-nums">
                            {formatMoney(
                              inspectedProduct.compareAtPriceNgn,
                              currency,
                              settings.ngnToGhsRate,
                            )}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-medium ${
                          effectiveStock > 0
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#B91C1C] dark:text-[#F87171]'
                        }`}
                      >
                        {effectiveStock > 0 ? `${effectiveStock} ready to ship` : 'Out of stock'}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={effectiveStock <= 0}
                      onClick={handleOneTapBag}
                      className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition cursor-pointer disabled:opacity-45 ${
                        addedFeedback
                          ? 'bg-[#15803D] text-white'
                          : 'bg-ink text-canvas hover:opacity-90'
                      }`}
                    >
                      {addedFeedback ? (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Added to Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>{effectiveStock > 0 ? 'Add to Bag' : 'Sold Out'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
