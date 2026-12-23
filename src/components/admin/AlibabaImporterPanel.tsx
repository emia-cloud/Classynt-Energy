import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AlibabaRawImport,
  ImportRules,
  Product,
  ProductCategory,
  ProductSpec,
  ProductSupplierInfo,
} from '../../types';
import { CATEGORY_OPTIONS, formatRawCurrency, isSafeExternalUrl, isSafeMediaUrl, safeUuid, slugify } from '../../lib/format';
import { saveProduct, saveProductSupplier } from '../../lib/dataService';
import {
  DEFAULT_IMPORT_RULES,
  GIGL_AIR_FREIGHT_RATES,
  applyRenameRules,
  buildBookmarkletHref,
  buildExtensionZipBlob,
  calculateLandedCostAndPrice,
  computeVariantPriceDeltaNgn,
  computeVolumetricWeightKg,
  generateSku,
  guessCategory,
  loadImportRules,
  parsePastedImport,
  saveImportQueue,
  saveImportRules,
} from '../../lib/alibabaImporter';
import { ProductImage } from '../ProductImage';

interface AlibabaImporterPanelProps {
  queue: AlibabaRawImport[];
  onQueueChange: (items: AlibabaRawImport[]) => void;
  onProductImported: (product: Product, supplier: ProductSupplierInfo) => void;
  onToast: (message: string) => void;
}

type SubTab = 'queue' | 'rules' | 'extension';

interface DraftState {
  title: string;
  shortTagline: string;
  category: ProductCategory;
  sku: string;
  stockQuantity: number;
  costUsd: number;
  weightKg: number;
  chinaShippingUsd: number;
  flatLogisticsNgn: number;
  priceNgn: number;
  compareAtPriceNgn: string;
  descriptionText: string;
  selectedGallery: string[];
  coverUrl: string;
  selectedDescImages: string[];
  supplierUrl: string;
  supplierName: string;
  supplierSku: string;
  supplierNotes: string;
  specs: ProductSpec[];
  variants: Array<{
    id: string;
    label: string;
    skuSuffix: string;
    priceDeltaNgn: number;
    stockQuantity: number;
    sourcePriceUsd?: number;
  }>;
}

function buildDraftFromRaw(raw: AlibabaRawImport, rules: ImportRules): DraftState {
  const category = guessCategory(raw.rawTitle, rules.defaultCategory);
  const title = applyRenameRules(raw.rawTitle, rules);
  const costUsd = raw.priceUsd ?? raw.priceTiers?.[0]?.priceUsd ?? 0;
  const weightKg = raw.weightKg ?? 1;
  const breakdown = calculateLandedCostAndPrice(
    { costUsd, weightKg, chinaShippingUsdOverride: rules.chinaDomesticShippingUsd },
    rules,
  );
  const cleanGallery = raw.images.filter(Boolean);
  const cleanDescImgs = raw.descriptionImages.filter(Boolean);

  const volumetricKg = computeVolumetricWeightKg(raw.packageSize);
  const noteParts: string[] = [];
  if (raw.modelNumber) noteParts.push(`Model: ${raw.modelNumber}`);
  if (raw.soldCount) noteParts.push(`Sold: ${raw.soldCount}`);
  if (raw.priceTiers && raw.priceTiers.length > 0) {
    noteParts.push(
      `Tiers: ${raw.priceTiers.map((t) => `$${t.priceUsd} (${t.qtyLabel})`).join(' / ')}`,
    );
  }
  if (raw.packageSize) {
    noteParts.push(
      `Pkg: ${raw.packageSize}${volumetricKg ? ` (Vol. ~${volumetricKg} kg)` : ''}`,
    );
  }

  const baseSpecs =
    raw.specs.length > 0
      ? [...raw.specs]
      : [{ label: 'Warranty', value: raw.warranty || '12 months' }];
  if (raw.warranty && !baseSpecs.some((s) => /^warranty$/i.test(s.label))) {
    baseSpecs.push({ label: 'Warranty', value: raw.warranty });
  }

  return {
    title,
    shortTagline:
      raw.specs.length > 0
        ? raw.specs
            .slice(0, 2)
            .map((s) => `${s.label}: ${s.value}`)
            .join(' · ')
        : 'Reliable solar-powered essential built for daily performance.',
    category,
    sku: generateSku(category, rules, raw.supplierSku || raw.modelNumber),
    stockQuantity: rules.defaultStockQuantity,
    costUsd,
    weightKg,
    chinaShippingUsd: rules.chinaDomesticShippingUsd,
    flatLogisticsNgn: 0,
    priceNgn: breakdown.suggestedPriceNgn,
    compareAtPriceNgn: breakdown.compareAtPriceNgn ? String(breakdown.compareAtPriceNgn) : '',
    descriptionText: raw.descriptionText
      ? `${raw.descriptionText}\n\n${rules.defaultLeadTimeNote}`.trim()
      : `${title} — curated by Classynt Energy for dependable performance across Nigeria & Ghana.\n\n${rules.defaultLeadTimeNote}`.trim(),
    selectedGallery: cleanGallery,
    coverUrl: cleanGallery[0] ?? cleanDescImgs[0] ?? '',
    selectedDescImages: cleanDescImgs,
    supplierUrl: raw.sourceUrl,
    supplierName: raw.supplierName ?? '',
    supplierSku: raw.supplierSku ?? '',
    supplierNotes: noteParts.join(' | '),
    specs: baseSpecs,
    variants: raw.variants.slice(0, 24).map((v, idx) => ({
      id: `var-${idx + 1}-${safeUuid().slice(0, 4)}`,
      label: v.label,
      skuSuffix: `V${idx + 1}`,
      priceDeltaNgn: computeVariantPriceDeltaNgn(v.priceUsd, costUsd, rules),
      stockQuantity: rules.defaultStockQuantity,
      sourcePriceUsd: v.priceUsd,
    })),
  };
}

export function AlibabaImporterPanel({
  queue,
  onQueueChange,
  onProductImported,
  onToast,
}: AlibabaImporterPanelProps) {
  const [subTab, setSubTab] = useState<SubTab>('queue');
  const [rules, setRules] = useState<ImportRules>(() => loadImportRules());
  const [selectedId, setSelectedId] = useState<string | null>(queue[0]?.id ?? null);
  const [draft, setDraft] = useState<DraftState | null>(() =>
    queue[0] ? buildDraftFromRaw(queue[0], loadImportRules()) : null,
  );
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(queue.length === 0);
  const [newDescUrl, setNewDescUrl] = useState('');
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [stripWordsText, setStripWordsText] = useState(() => loadImportRules().stripWords.join(', '));
  const [testTitle, setTestTitle] = useState(
    '2026 Hot Sale Factory Direct Wholesale OEM Solar Standing Pedestal Fan 18 Inch High Quality China Supplier',
  );
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedRaw = useMemo(
    () => queue.find((item) => item.id === selectedId) ?? queue[0] ?? null,
    [queue, selectedId],
  );

  useEffect(() => {
    if (!selectedRaw) {
      setDraft(null);
      return;
    }
    if (selectedRaw.id !== selectedId) {
      setSelectedId(selectedRaw.id);
    }
    setDraft(buildDraftFromRaw(selectedRaw, rules));
    // Intentionally reset draft only when switching active queue item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRaw?.id]);

  const portalOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://energy.classynt.com';
  const bookmarkletHref = useMemo(() => buildBookmarkletHref(portalOrigin), [portalOrigin]);

  const liveBreakdown = useMemo(() => {
    if (!draft) return null;
    return calculateLandedCostAndPrice(
      {
        costUsd: draft.costUsd,
        weightKg: draft.weightKg,
        chinaShippingUsdOverride: draft.chinaShippingUsd,
        flatLogisticsNgnOverride: draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
      },
      rules,
    );
  }, [draft, rules]);

  const liveProfitNgn = useMemo(() => {
    if (!draft || !liveBreakdown) return 0;
    return draft.priceNgn - liveBreakdown.landedCostNgn;
  }, [draft, liveBreakdown]);

  const liveMarginPct = useMemo(() => {
    if (!draft || draft.priceNgn <= 0) return 0;
    return Math.round((liveProfitNgn / draft.priceNgn) * 1000) / 10;
  }, [draft, liveProfitNgn]);

  const updateRules = (next: ImportRules) => {
    setRules(next);
    saveImportRules(next);
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) return;
    const parsed = parsePastedImport(pasteText);
    if (!parsed) {
      onToast('Could not read product details. Paste Extension JSON or copied Alibaba page text.');
      return;
    }
    const nextQueue = [parsed, ...queue];
    onQueueChange(nextQueue);
    saveImportQueue(nextQueue);
    setSelectedId(parsed.id);
    setDraft(buildDraftFromRaw(parsed, rules));
    setPasteText('');
    setShowPasteBox(false);
    const meta = [
      `${parsed.specs.length} specs`,
      parsed.priceTiers?.length ? `${parsed.priceTiers.length} tiers` : null,
      parsed.weightKg ? `${parsed.weightKg} kg` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    onToast(`Added "${parsed.rawTitle.slice(0, 36)}" (${meta}).`);
  };

  const handleCreateQuickDraft = () => {
    const sample: AlibabaRawImport = {
      id: `imp-${safeUuid().slice(0, 8)}`,
      sourceUrl: '',
      rawTitle: 'New Solar Product',
      images: [],
      descriptionImages: [],
      descriptionText: '',
      specs: [{ label: 'Warranty', value: '12 months' }],
      variants: [],
      capturedAt: new Date().toISOString(),
    };
    const nextQueue = [sample, ...queue];
    onQueueChange(nextQueue);
    saveImportQueue(nextQueue);
    setSelectedId(sample.id);
    setDraft(buildDraftFromRaw(sample, rules));
    setShowPasteBox(false);
  };

  const handleRemoveFromQueue = (id: string) => {
    const next = queue.filter((q) => q.id !== id);
    onQueueChange(next);
    saveImportQueue(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
  };

  const handleApplyRulesToDraft = () => {
    if (!draft || !selectedRaw) return;
    const newTitle = applyRenameRules(selectedRaw.rawTitle, rules);
    const breakdown = calculateLandedCostAndPrice(
      {
        costUsd: draft.costUsd,
        weightKg: draft.weightKg,
        chinaShippingUsdOverride: draft.chinaShippingUsd,
        flatLogisticsNgnOverride: draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
      },
      rules,
    );
    setDraft({
      ...draft,
      title: newTitle,
      priceNgn: breakdown.suggestedPriceNgn,
      compareAtPriceNgn: breakdown.compareAtPriceNgn ? String(breakdown.compareAtPriceNgn) : '',
    });
    onToast('Applied naming rules & recalculated price.');
  };

  const handleSaveImport = async (publish: boolean) => {
    if (!draft || !selectedRaw) return;
    if (!draft.title.trim() || !draft.sku.trim()) {
      onToast('Product title and SKU are required.');
      return;
    }

    // Build final description including selected description images (rendered automatically on product page)
    const imageLines = draft.selectedDescImages
      .filter((u) => isSafeMediaUrl(u))
      .map((u) => `![${draft.title.trim()} detail](${u})`);
    const fullDescription = [draft.descriptionText.trim(), ...imageLines]
      .filter(Boolean)
      .join('\n\n');

    const finalCover = draft.coverUrl.trim() || draft.selectedGallery[0] || '';
    const finalGallery = finalCover
      ? [finalCover, ...draft.selectedGallery.filter((u) => u !== finalCover)]
      : draft.selectedGallery;

    setSaving(true);
    try {
      const savedProduct = await saveProduct({
        title: draft.title.trim(),
        slug: slugify(draft.title),
        sku: draft.sku.trim().toUpperCase(),
        category: draft.category,
        shortTagline: draft.shortTagline.trim(),
        description: fullDescription,
        specs: draft.specs.filter((s) => s.label.trim() && s.value.trim()),
        priceNgn: Math.max(0, Math.round(draft.priceNgn)),
        compareAtPriceNgn: draft.compareAtPriceNgn.trim()
          ? Math.max(0, Math.round(Number(draft.compareAtPriceNgn)))
          : null,
        stockQuantity: Math.max(0, Math.floor(draft.stockQuantity)),
        featured: false,
        active: publish,
        imageUrl: finalCover,
        galleryUrls: finalGallery,
        variants: draft.variants,
      });

      const savedSupplier = await saveProductSupplier({
        productId: savedProduct.id,
        supplierUrl: draft.supplierUrl,
        supplierName: draft.supplierName,
        supplierSku: draft.supplierSku,
        costUsd: draft.costUsd,
        weightKg: draft.weightKg,
        chinaShippingUsd: draft.chinaShippingUsd,
        logisticsCostNgn: liveBreakdown?.logisticsTotalNgn ?? draft.flatLogisticsNgn,
        supplierNotes: draft.supplierNotes,
      });

      onProductImported(savedProduct, savedSupplier);
      handleRemoveFromQueue(selectedRaw.id);
      onToast(
        publish
          ? `Published "${savedProduct.title}" with supplier tracking!`
          : `Saved "${savedProduct.title}" as Draft with supplier link.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save imported product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadExtension = () => {
    const blob = buildExtensionZipBlob(portalOrigin);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classynt-alibaba-extension.zip';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded classynt-alibaba-extension.zip.');
  };

  const handleCopyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletHref);
      setCopiedBookmarklet(true);
      onToast('Bookmarklet copied! Paste it into a new bookmark URL.');
      window.setTimeout(() => setCopiedBookmarklet(false), 2000);
    } catch {
      onToast('Copy failed. Right-click the bookmarklet link instead.');
    }
  };

  return (
    <div className="mt-6 space-y-6 animate-fade-rise">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-line bg-surface p-1">
          {[
            { id: 'queue' as SubTab, label: `Import Queue (${queue.length})` },
            { id: 'rules' as SubTab, label: 'Naming & Pricing Rules' },
            { id: 'extension' as SubTab, label: 'Extension & Bookmarklet' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`min-h-[36px] rounded-full px-4 text-xs font-medium transition cursor-pointer ${
                subTab === item.id ? 'bg-ink text-canvas' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {subTab === 'queue' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="min-h-[38px] rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink hover:border-ink cursor-pointer"
            >
              {showPasteBox ? 'Hide Paste Box' : 'Paste JSON / Page Text'}
            </button>
            <button
              type="button"
              onClick={handleCreateQuickDraft}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Manual Supplier Draft</span>
            </button>
          </div>
        )}
      </div>

      {/* QUEUE SUB-TAB */}
      {subTab === 'queue' && (
        <div className="space-y-6">
          {showPasteBox && (
            <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-ink">
                    Paste Extension JSON or Copied Alibaba Page Text
                  </h2>
                  <p className="text-xs text-muted">
                    Use the Chrome Extension v1.1 for photos + specs automatically, or paste raw
                    text copied straight from an Alibaba product page to pull tiers, attributes,
                    packaging size &amp; gross weight.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('extension')}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  Get Chrome Extension →
                </button>
              </div>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='Paste Extension JSON ({"rawTitle": ...}) OR copy & paste text straight from an Alibaba product page...'
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-xs text-ink"
              />
              <button
                type="button"
                onClick={handleParsePaste}
                className="min-h-[38px] rounded-full bg-ink px-5 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
              >
                Add to Import Queue
              </button>
            </section>
          )}

          {queue.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-10 text-center">
              <Wand2 className="mx-auto h-7 w-7 text-accent" />
              <h2 className="mt-3 font-display text-base font-semibold text-ink">
                Your Alibaba Import Queue is empty
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-muted leading-relaxed">
                Install the 1-click Chrome Extension (or Bookmarklet), open any product on Alibaba,
                scroll down once so description images load, and click{' '}
                <strong>Send to Staff Portal Drafts</strong>. No AI required.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadExtension}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Chrome Extension (.zip)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('extension')}
                  className="min-h-[40px] rounded-full border border-line px-5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                >
                  Setup Instructions
                </button>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Queue List */}
              <div className="space-y-2 lg:col-span-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Waiting Review ({queue.length})
                </p>
                {queue.map((item) => {
                  const active = item.id === selectedRaw?.id;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-start gap-2.5 rounded-2xl border p-3 transition cursor-pointer ${
                        active
                          ? 'border-ink bg-surface shadow-xs'
                          : 'border-line bg-well hover:border-line-strong'
                      }`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-well">
                        <ProductImage src={item.images[0] ?? ''} alt={item.rawTitle} className="h-full w-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-semibold text-ink">
                          {applyRenameRules(item.rawTitle, rules)}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">
                          {item.priceUsd ? `$${item.priceUsd}` : 'No price'} · {item.specs.length} specs ·{' '}
                          {item.images.length}g/{item.descriptionImages.length}d imgs
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Remove from queue"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFromQueue(item.id);
                        }}
                        className="p-1 text-muted hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right Draft Editor */}
              {draft && selectedRaw && (
                <div className="space-y-5 lg:col-span-9">
                  {/* Name & Category */}
                  <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                          Rule-Renamed Product Title
                        </p>
                        <p className="mt-0.5 text-xs text-muted line-clamp-1">
                          Original Alibaba: {selectedRaw.rawTitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyRulesToDraft}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Re-apply Rules</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-ink-secondary">
                          Your Brand Product Name
                        </label>
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm font-medium text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary">Category</label>
                        <select
                          value={draft.category}
                          onChange={(e) =>
                            setDraft({ ...draft, category: e.target.value as ProductCategory })
                          }
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                        >
                          {CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-medium text-ink-secondary">SKU</label>
                          <input
                            type="text"
                            value={draft.sku}
                            onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs uppercase text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-ink-secondary">Stock</label>
                          <input
                            type="number"
                            min={0}
                            value={draft.stockQuantity}
                            onChange={(e) =>
                              setDraft({ ...draft, stockQuantity: Number(e.target.value) })
                            }
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-ink-secondary">
                          Short Tagline
                        </label>
                        <input
                          type="text"
                          value={draft.shortTagline}
                          onChange={(e) => setDraft({ ...draft, shortTagline: e.target.value })}
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
                        />
                      </div>
                    </div>
                  </section>

                  {/* China -> Nigeria Landed Cost & Pricing */}
                  {liveBreakdown && (
                    <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-semibold text-ink">
                            GIGL China → Nigeria Landed Cost &amp; Profit Calculator
                          </h3>
                          <p className="text-xs text-muted">
                            Air freight ({liveBreakdown.giglBreakdown.estimatedDays}) + China ship +
                            VAT/insurance + markup built in for free shipping. Rate: ₦
                            {rules.usdToNgnRate.toLocaleString()}/$.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex rounded-full border border-line bg-well p-0.5 text-[11px] font-medium">
                            {(['normal', 'sensitive'] as const).map((mode) => {
                              const active = (rules.freightItemType ?? 'sensitive') === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => {
                                    const nextRules: ImportRules = {
                                      ...rules,
                                      freightItemType: mode,
                                      freightUsdPerKg:
                                        mode === 'normal'
                                          ? GIGL_AIR_FREIGHT_RATES.normalUsdPerKg
                                          : GIGL_AIR_FREIGHT_RATES.sensitiveUsdPerKg,
                                    };
                                    updateRules(nextRules);
                                    const b = calculateLandedCostAndPrice(
                                      {
                                        costUsd: draft.costUsd,
                                        weightKg: draft.weightKg,
                                        chinaShippingUsdOverride: draft.chinaShippingUsd,
                                        flatLogisticsNgnOverride:
                                          draft.flatLogisticsNgn > 0
                                            ? draft.flatLogisticsNgn
                                            : undefined,
                                        itemTypeOverride: mode,
                                      },
                                      nextRules,
                                    );
                                    setDraft({
                                      ...draft,
                                      priceNgn: b.suggestedPriceNgn,
                                      compareAtPriceNgn: b.compareAtPriceNgn
                                        ? String(b.compareAtPriceNgn)
                                        : '',
                                    });
                                  }}
                                  className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-ink text-canvas'
                                      : 'text-ink-secondary hover:text-ink'
                                  }`}
                                >
                                  {mode === 'normal' ? 'Normal $12.90/kg' : 'Sensitive $14.40/kg'}
                                </button>
                              );
                            })}
                          </div>
                        {(() => {
                          const volKg = computeVolumetricWeightKg(selectedRaw.packageSize);
                          if (!volKg || volKg <= draft.weightKg) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                const b = calculateLandedCostAndPrice(
                                  {
                                    costUsd: draft.costUsd,
                                    weightKg: volKg,
                                    chinaShippingUsdOverride: draft.chinaShippingUsd,
                                    flatLogisticsNgnOverride:
                                      draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
                                  },
                                  rules,
                                );
                                setDraft({
                                  ...draft,
                                  weightKg: volKg,
                                  priceNgn: b.suggestedPriceNgn,
                                  compareAtPriceNgn: b.compareAtPriceNgn
                                    ? String(b.compareAtPriceNgn)
                                    : '',
                                });
                                onToast(`Applied volumetric weight (${volKg} kg) from package size.`);
                              }}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-accent/50 bg-accent/10 px-3 text-[11px] font-medium text-accent hover:bg-accent/20 cursor-pointer"
                            >
                              Use vol. weight {volKg} kg
                            </button>
                          );
                        })()}
                        </div>
                      </div>

                      {selectedRaw.priceTiers && selectedRaw.priceTiers.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-well px-3 py-2">
                          <span className="text-[11px] font-medium text-muted">
                            Supplier tiers (click to use):
                          </span>
                          {selectedRaw.priceTiers.map((tier, idx) => {
                            const active = Math.abs(draft.costUsd - tier.priceUsd) < 0.001;
                            return (
                              <button
                                key={`${tier.priceUsd}-${idx}`}
                                type="button"
                                onClick={() => {
                                  const b = calculateLandedCostAndPrice(
                                    {
                                      costUsd: tier.priceUsd,
                                      weightKg: draft.weightKg,
                                      chinaShippingUsdOverride: draft.chinaShippingUsd,
                                      flatLogisticsNgnOverride:
                                        draft.flatLogisticsNgn > 0
                                          ? draft.flatLogisticsNgn
                                          : undefined,
                                    },
                                    rules,
                                  );
                                  setDraft({
                                    ...draft,
                                    costUsd: tier.priceUsd,
                                    priceNgn: b.suggestedPriceNgn,
                                    compareAtPriceNgn: b.compareAtPriceNgn
                                      ? String(b.compareAtPriceNgn)
                                      : '',
                                  });
                                }}
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono transition cursor-pointer ${
                                  active
                                    ? 'border-ink bg-ink text-canvas'
                                    : 'border-line bg-surface text-ink hover:border-ink'
                                }`}
                              >
                                ${tier.priceUsd} · {tier.qtyLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary">
                            Alibaba Cost (USD)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={draft.costUsd}
                            onChange={(e) => {
                              const nextUsd = Number(e.target.value) || 0;
                              const b = calculateLandedCostAndPrice(
                                {
                                  costUsd: nextUsd,
                                  weightKg: draft.weightKg,
                                  chinaShippingUsdOverride: draft.chinaShippingUsd,
                                  flatLogisticsNgnOverride:
                                    draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
                                },
                                rules,
                              );
                              setDraft({
                                ...draft,
                                costUsd: nextUsd,
                                priceNgn: b.suggestedPriceNgn,
                                compareAtPriceNgn: b.compareAtPriceNgn
                                  ? String(b.compareAtPriceNgn)
                                  : '',
                              });
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary">
                            Weight (kg)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={draft.weightKg}
                            onChange={(e) => {
                              const nextKg = Number(e.target.value) || 0;
                              const b = calculateLandedCostAndPrice(
                                {
                                  costUsd: draft.costUsd,
                                  weightKg: nextKg,
                                  chinaShippingUsdOverride: draft.chinaShippingUsd,
                                  flatLogisticsNgnOverride:
                                    draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
                                },
                                rules,
                              );
                              setDraft({
                                ...draft,
                                weightKg: nextKg,
                                priceNgn: b.suggestedPriceNgn,
                              });
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary">
                            China Ship (USD)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={draft.chinaShippingUsd}
                            onChange={(e) => {
                              const nextChina = Number(e.target.value) || 0;
                              const b = calculateLandedCostAndPrice(
                                {
                                  costUsd: draft.costUsd,
                                  weightKg: draft.weightKg,
                                  chinaShippingUsdOverride: nextChina,
                                  flatLogisticsNgnOverride:
                                    draft.flatLogisticsNgn > 0 ? draft.flatLogisticsNgn : undefined,
                                },
                                rules,
                              );
                              setDraft({
                                ...draft,
                                chinaShippingUsd: nextChina,
                                priceNgn: b.suggestedPriceNgn,
                              });
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary">
                            Custom Freight (₦)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draft.flatLogisticsNgn || ''}
                            placeholder={String(liveBreakdown.intlFreightNgn)}
                            onChange={(e) => {
                              const nextFlat = Number(e.target.value) || 0;
                              const b = calculateLandedCostAndPrice(
                                {
                                  costUsd: draft.costUsd,
                                  weightKg: draft.weightKg,
                                  chinaShippingUsdOverride: draft.chinaShippingUsd,
                                  flatLogisticsNgnOverride: nextFlat > 0 ? nextFlat : undefined,
                                },
                                rules,
                              );
                              setDraft({
                                ...draft,
                                flatLogisticsNgn: nextFlat,
                                priceNgn: b.suggestedPriceNgn,
                              });
                            }}
                            className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-xl bg-well p-3.5 text-xs sm:grid-cols-4">
                        <div>
                          <p className="text-muted">Product Cost</p>
                          <p className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                            {formatRawCurrency(liveBreakdown.productCostNgn, 'NGN')}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">
                            GIGL Air (${liveBreakdown.intlFreightUsd.toFixed(2)})
                          </p>
                          <p className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                            {formatRawCurrency(liveBreakdown.logisticsTotalNgn, 'NGN')}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Total Landed Cost</p>
                          <p className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                            {formatRawCurrency(liveBreakdown.landedCostNgn, 'NGN')}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted">Est. Profit / Margin</p>
                          <p
                            className={`mt-0.5 font-mono font-semibold tabular-nums ${
                              liveProfitNgn >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatRawCurrency(liveProfitNgn, 'NGN')} ({liveMarginPct}%)
                          </p>
                        </div>
                        <p className="col-span-2 sm:col-span-4 border-t border-line pt-2 text-[11px] text-muted">
                          Rate: ${liveBreakdown.giglBreakdown.effectiveRateUsdPerKg.toFixed(2)}/kg
                          {liveBreakdown.giglBreakdown.below5kgSurchargeApplied
                            ? ` (incl. +$${liveBreakdown.giglBreakdown.surchargeUsdPerKg.toFixed(2)}/kg under 5kg surcharge)`
                            : ''}{' '}
                          · VAT &amp; insurance: $
                          {liveBreakdown.giglBreakdown.vatAndInsuranceUsd.toFixed(2)} · Free
                          shipping baked into selling price.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-ink-secondary">
                            Storefront Selling Price (NGN)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draft.priceNgn}
                            onChange={(e) =>
                              setDraft({ ...draft, priceNgn: Number(e.target.value) || 0 })
                            }
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm font-semibold text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-ink-secondary">
                            Compare-at Price (NGN, optional % OFF)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draft.compareAtPriceNgn}
                            onChange={(e) =>
                              setDraft({ ...draft, compareAtPriceNgn: e.target.value })
                            }
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink"
                          />
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Staff-Only Supplier Tracking */}
                  <section className="rounded-2xl border border-accent/30 bg-surface p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-ink">
                          Supplier Link &amp; Procurement (Staff Only)
                        </h3>
                        <p className="text-xs text-muted">
                          Never shown to customers. Linked automatically inside Staff Portal → Orders
                          so you always order from the exact supplier.
                        </p>
                      </div>
                      {draft.supplierUrl && isSafeExternalUrl(draft.supplierUrl) && (
                        <a
                          href={draft.supplierUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-line px-3 text-xs font-medium text-ink hover:border-ink"
                        >
                          <span>Open Supplier</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {(selectedRaw.modelNumber ||
                      selectedRaw.soldCount ||
                      selectedRaw.packageSize ||
                      selectedRaw.warranty) && (
                      <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-well p-3.5 text-xs sm:grid-cols-4">
                        {selectedRaw.modelNumber && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted">
                              Model #
                            </span>
                            <span className="font-mono font-medium text-ink">
                              {selectedRaw.modelNumber}
                            </span>
                          </div>
                        )}
                        {selectedRaw.soldCount && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted">
                              Sold
                            </span>
                            <span className="font-medium text-ink">{selectedRaw.soldCount}</span>
                          </div>
                        )}
                        {selectedRaw.packageSize && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted">
                              Package Size
                            </span>
                            <span className="font-mono font-medium text-ink">
                              {selectedRaw.packageSize}
                              {(() => {
                                const v = computeVolumetricWeightKg(selectedRaw.packageSize);
                                return v ? ` (vol. ~${v} kg)` : '';
                              })()}
                            </span>
                          </div>
                        )}
                        {selectedRaw.warranty && (
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted">
                              Warranty
                            </span>
                            <span className="font-medium text-ink">{selectedRaw.warranty}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-ink-secondary">
                          Alibaba / Supplier Product URL
                        </label>
                        <input
                          type="url"
                          value={draft.supplierUrl}
                          onChange={(e) => setDraft({ ...draft, supplierUrl: e.target.value })}
                          placeholder="https://www.alibaba.com/product-detail/..."
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary">
                          Supplier Store Name
                        </label>
                        <input
                          type="text"
                          value={draft.supplierName}
                          onChange={(e) => setDraft({ ...draft, supplierName: e.target.value })}
                          placeholder="e.g. Shenzhen SolarTech Co."
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary">
                          Supplier Product ID / Model
                        </label>
                        <input
                          type="text"
                          value={draft.supplierSku}
                          onChange={(e) => setDraft({ ...draft, supplierSku: e.target.value })}
                          placeholder="e.g. 1600987654321"
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-ink-secondary">
                          Internal Supplier / China Logistics Notes
                        </label>
                        <input
                          type="text"
                          value={draft.supplierNotes}
                          onChange={(e) => setDraft({ ...draft, supplierNotes: e.target.value })}
                          placeholder="e.g. Ask for UK plug, ship to Guangzhou warehouse, MOQ 1 pc"
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                        />
                      </div>
                    </div>
                  </section>

                  {/* Gallery Images */}
                  <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-ink">
                        Gallery Photos ({draft.selectedGallery.length})
                      </h3>
                      <span className="text-[11px] text-muted">
                        Click a photo to set as cover · click × to remove watermarked ones
                      </span>
                    </div>
                    {draft.selectedGallery.length > 0 && (
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                        {draft.selectedGallery.map((url) => {
                          const isCover = draft.coverUrl === url;
                          return (
                            <div
                              key={url}
                              className={`group relative aspect-square overflow-hidden rounded-xl border-2 ${
                                isCover ? 'border-accent' : 'border-line'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, coverUrl: url })}
                                className="h-full w-full cursor-pointer"
                              >
                                <ProductImage src={url} alt="Gallery" className="h-full w-full" />
                              </button>
                              {isCover && (
                                <span className="absolute left-1 top-1 rounded bg-accent px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                  Cover
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const next = draft.selectedGallery.filter((u) => u !== url);
                                  setDraft({
                                    ...draft,
                                    selectedGallery: next,
                                    coverUrl: isCover ? next[0] ?? '' : draft.coverUrl,
                                  });
                                }}
                                aria-label="Remove gallery photo"
                                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={newGalleryUrl}
                        onChange={(e) => setNewGalleryUrl(e.target.value)}
                        placeholder="Add gallery image URL (https://...)"
                        className="min-h-[38px] flex-1 rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const u = newGalleryUrl.trim();
                          if (!u || !isSafeMediaUrl(u)) return;
                          const next = draft.selectedGallery.includes(u)
                            ? draft.selectedGallery
                            : [...draft.selectedGallery, u];
                          setDraft({
                            ...draft,
                            selectedGallery: next,
                            coverUrl: draft.coverUrl || u,
                          });
                          setNewGalleryUrl('');
                        }}
                        className="min-h-[38px] rounded-xl border border-line px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </section>

                  {/* Description Images + Copy */}
                  <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-ink">
                          Product Description &amp; Description Images (
                          {draft.selectedDescImages.length})
                        </h3>
                        <p className="text-xs text-muted">
                          Selected description images are embedded directly inside the rich Product
                          Description section on your storefront product page.
                        </p>
                      </div>
                    </div>

                    <textarea
                      rows={4}
                      value={draft.descriptionText}
                      onChange={(e) => setDraft({ ...draft, descriptionText: e.target.value })}
                      className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs text-ink"
                    />

                    {draft.selectedDescImages.length > 0 && (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {draft.selectedDescImages.map((url) => (
                          <div
                            key={url}
                            className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-well"
                          >
                            <ProductImage src={url} alt="Description" className="h-full w-full" />
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  selectedDescImages: draft.selectedDescImages.filter(
                                    (u) => u !== url,
                                  ),
                                })
                              }
                              aria-label="Remove description image"
                              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-xs text-white hover:bg-rose-600 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={newDescUrl}
                        onChange={(e) => setNewDescUrl(e.target.value)}
                        placeholder="Add description image URL (https://...)"
                        className="min-h-[38px] flex-1 rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const u = newDescUrl.trim();
                          if (!u || !isSafeMediaUrl(u)) return;
                          setDraft({
                            ...draft,
                            selectedDescImages: draft.selectedDescImages.includes(u)
                              ? draft.selectedDescImages
                              : [...draft.selectedDescImages, u],
                          });
                          setNewDescUrl('');
                        }}
                        className="min-h-[38px] rounded-xl border border-line px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </section>

                  {/* Editable Product Specifications */}
                  <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-ink">
                          Specifications ({draft.specs.length})
                        </h3>
                        <p className="text-xs text-muted">
                          Shown in the product&apos;s technical specs table. Remove internal
                          packaging rows if you prefer not to show them to shoppers.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            specs: [...draft.specs, { label: '', value: '' }],
                          })
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-line px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add spec</span>
                      </button>
                    </div>
                    {draft.specs.length === 0 ? (
                      <p className="text-xs text-muted">No specifications captured yet.</p>
                    ) : (
                      <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                        {draft.specs.map((spec, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={spec.label}
                              placeholder="Label"
                              onChange={(e) => {
                                const next = draft.specs.map((s, i) =>
                                  i === idx ? { ...s, label: e.target.value } : s,
                                );
                                setDraft({ ...draft, specs: next });
                              }}
                              className="min-h-[36px] w-2/5 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink"
                            />
                            <input
                              type="text"
                              value={spec.value}
                              placeholder="Value"
                              onChange={(e) => {
                                const next = draft.specs.map((s, i) =>
                                  i === idx ? { ...s, value: e.target.value } : s,
                                );
                                setDraft({ ...draft, specs: next });
                              }}
                              className="min-h-[36px] flex-1 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink"
                            />
                            <button
                              type="button"
                              aria-label="Remove spec"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  specs: draft.specs.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1.5 text-muted hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Editable Variants */}
                  <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-ink">
                          Variants ({draft.variants.length})
                        </h3>
                        <p className="text-xs text-muted">
                          Color, plug type, voltage, or size options captured from Alibaba.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            variants: [
                              ...draft.variants,
                              {
                                id: `var-${draft.variants.length + 1}-${safeUuid().slice(0, 4)}`,
                                label: '',
                                skuSuffix: `V${draft.variants.length + 1}`,
                                priceDeltaNgn: 0,
                                stockQuantity: rules.defaultStockQuantity,
                              },
                            ],
                          })
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-line px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add variant</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {[
                        'Color: Black',
                        'Color: White',
                        'Plug Type: UK Plug',
                        'Plug Type: EU Plug',
                        'Plug Type: US Plug',
                        'Voltage (V): 220V',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            if (draft.variants.some((v) => v.label.toLowerCase() === preset.toLowerCase())) return;
                            setDraft({
                              ...draft,
                              variants: [
                                ...draft.variants,
                                {
                                  id: `var-${draft.variants.length + 1}-${safeUuid().slice(0, 4)}`,
                                  label: preset,
                                  skuSuffix: `V${draft.variants.length + 1}`,
                                  priceDeltaNgn: 0,
                                  stockQuantity: rules.defaultStockQuantity,
                                },
                              ],
                            });
                          }}
                          className="rounded-lg border border-line bg-well px-2.5 py-1 text-ink-secondary hover:border-ink hover:text-ink cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                    {draft.variants.length === 0 ? (
                      <p className="text-xs text-muted">No variants captured for this product.</p>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-12 gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                          <span className="col-span-5">Option (Group: Value)</span>
                          <span className="col-span-2">SKU+</span>
                          <span className="col-span-2">Price ±₦</span>
                          <span className="col-span-2">Stock</span>
                          <span className="col-span-1" />
                        </div>
                        {draft.variants.map((variant, idx) => (
                          <div
                            key={variant.id}
                            className="grid grid-cols-12 items-center gap-2"
                          >
                            <div className="col-span-5 space-y-0.5">
                              <input
                                type="text"
                                value={variant.label}
                                placeholder="e.g. Plug Type: UK Plug"
                                onChange={(e) => {
                                  const next = draft.variants.map((v, i) =>
                                    i === idx ? { ...v, label: e.target.value } : v,
                                  );
                                  setDraft({ ...draft, variants: next });
                                }}
                                className="min-h-[36px] w-full rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink"
                              />
                              {variant.sourcePriceUsd !== undefined && variant.sourcePriceUsd > 0 && (
                                <p className="px-1 font-mono text-[10px] text-muted">
                                  Supplier: ${variant.sourcePriceUsd}
                                </p>
                              )}
                            </div>
                            <input
                              type="text"
                              value={variant.skuSuffix}
                              placeholder="SKU+"
                              onChange={(e) => {
                                const next = draft.variants.map((v, i) =>
                                  i === idx ? { ...v, skuSuffix: e.target.value } : v,
                                );
                                setDraft({ ...draft, variants: next });
                              }}
                              className="col-span-2 min-h-[36px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                            />
                            <input
                              type="number"
                              value={variant.priceDeltaNgn}
                              placeholder="±₦"
                              title="Price adjustment (NGN)"
                              onChange={(e) => {
                                const next = draft.variants.map((v, i) =>
                                  i === idx
                                    ? { ...v, priceDeltaNgn: Number(e.target.value) || 0 }
                                    : v,
                                );
                                setDraft({ ...draft, variants: next });
                              }}
                              className="col-span-2 min-h-[36px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                            />
                            <input
                              type="number"
                              min={0}
                              value={variant.stockQuantity}
                              placeholder="Qty"
                              title="Stock quantity"
                              onChange={(e) => {
                                const next = draft.variants.map((v, i) =>
                                  i === idx
                                    ? { ...v, stockQuantity: Number(e.target.value) || 0 }
                                    : v,
                                );
                                setDraft({ ...draft, variants: next });
                              }}
                              className="col-span-2 min-h-[36px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                            />
                            <button
                              type="button"
                              aria-label="Remove variant"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  variants: draft.variants.filter((_, i) => i !== idx),
                                })
                              }
                              className="col-span-1 flex justify-center p-1.5 text-muted hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Save / Publish Bar */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveImport(false)}
                      className="min-h-[44px] rounded-full border border-line bg-surface px-6 text-xs font-medium text-ink hover:border-ink disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save as Draft (Hidden)'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveImport(true)}
                      className="min-h-[44px] rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Publishing...' : 'Publish Live to Store'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* RULES SUB-TAB */}
      {subTab === 'rules' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Rule-Based Product Renaming (No AI)
                </h2>
                <p className="text-xs text-muted">
                  Automatically cleans messy Alibaba supplier titles every time you import a product.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateRules(DEFAULT_IMPORT_RULES);
                  setStripWordsText(DEFAULT_IMPORT_RULES.stripWords.join(', '));
                  onToast('Reset import rules to defaults.');
                }}
                className="text-xs font-medium text-muted hover:text-ink cursor-pointer"
              >
                Reset defaults
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Brand Prefix (optional)
                </label>
                <input
                  type="text"
                  value={rules.brandPrefix}
                  onChange={(e) => updateRules({ ...rules, brandPrefix: e.target.value })}
                  placeholder="e.g. Classynt"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">SKU Prefix</label>
                <input
                  type="text"
                  value={rules.skuPrefix}
                  onChange={(e) => updateRules({ ...rules, skuPrefix: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs uppercase text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Max Words in Title
                </label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={rules.maxTitleWords}
                  onChange={(e) =>
                    updateRules({ ...rules, maxTitleWords: Math.max(2, Number(e.target.value) || 8) })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary">
                Junk Supplier Words to Remove (comma-separated)
              </label>
              <textarea
                rows={3}
                value={stripWordsText}
                onChange={(e) => {
                  setStripWordsText(e.target.value);
                  const arr = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  updateRules({ ...rules, stripWords: arr });
                }}
                className="mt-1 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs text-ink"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-ink-secondary">
                  Find &amp; Replace Rules (swap supplier phrases for your brand names)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    updateRules({
                      ...rules,
                      replaceRules: [...rules.replaceRules, { find: '', replace: '' }],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add rule</span>
                </button>
              </div>
              {rules.replaceRules.map((pair, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={pair.find}
                    placeholder="Supplier phrase"
                    onChange={(e) => {
                      const next = rules.replaceRules.map((r, i) =>
                        i === idx ? { ...r, find: e.target.value } : r,
                      );
                      updateRules({ ...rules, replaceRules: next });
                    }}
                    className="min-h-[38px] flex-1 rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
                  />
                  <span className="text-xs text-muted">→</span>
                  <input
                    type="text"
                    value={pair.replace}
                    placeholder="Your product name"
                    onChange={(e) => {
                      const next = rules.replaceRules.map((r, i) =>
                        i === idx ? { ...r, replace: e.target.value } : r,
                      );
                      updateRules({ ...rules, replaceRules: next });
                    }}
                    className="min-h-[38px] flex-1 rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateRules({
                        ...rules,
                        replaceRules: rules.replaceRules.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1.5 text-muted hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-well p-4 space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Live Rename Preview
              </label>
              <input
                type="text"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink"
              />
              <p className="text-sm font-semibold text-ink">
                Result: <span className="text-accent">{applyRenameRules(testTitle, rules)}</span>
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">
              China → Nigeria Logistics &amp; Margin Defaults
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  USD → NGN Rate
                </label>
                <input
                  type="number"
                  min={1}
                  value={rules.usdToNgnRate}
                  onChange={(e) => updateRules({ ...rules, usdToNgnRate: Number(e.target.value) || 1600 })}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  China Domestic Shipping (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={rules.chinaDomesticShippingUsd}
                  onChange={(e) =>
                    updateRules({ ...rules, chinaDomesticShippingUsd: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Freight Calculation Mode
                </label>
                <select
                  value={rules.freightMode}
                  onChange={(e) =>
                    updateRules({ ...rules, freightMode: e.target.value as 'per_kg' | 'flat_ngn' })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                >
                  <option value="per_kg">By Weight (USD per kg)</option>
                  <option value="flat_ngn">Flat Logistics Fee (NGN)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Freight Rate (USD / kg)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={rules.freightUsdPerKg}
                  onChange={(e) =>
                    updateRules({ ...rules, freightUsdPerKg: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Flat Freight Fee (NGN)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.flatLogisticsNgn}
                  onChange={(e) =>
                    updateRules({ ...rules, flatLogisticsNgn: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Customs / Clearing Buffer (%)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.customsBufferPercent}
                  onChange={(e) =>
                    updateRules({ ...rules, customsBufferPercent: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Profit Markup (%)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.markupPercent}
                  onChange={(e) =>
                    updateRules({ ...rules, markupPercent: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Round Price Up to Nearest (₦)
                </label>
                <select
                  value={rules.roundToNearestNgn}
                  onChange={(e) =>
                    updateRules({ ...rules, roundToNearestNgn: Number(e.target.value) || 500 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                >
                  <option value={100}>₦100</option>
                  <option value={500}>₦500</option>
                  <option value={1000}>₦1,000</option>
                  <option value={5000}>₦5,000</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Compare-at Markup (%)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.compareAtMarkupPercent}
                  onChange={(e) =>
                    updateRules({ ...rules, compareAtMarkupPercent: Number(e.target.value) || 0 })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  GIGL Cargo Type
                </label>
                <select
                  value={rules.freightItemType ?? 'sensitive'}
                  onChange={(e) => {
                    const nextType = e.target.value as 'normal' | 'sensitive';
                    updateRules({
                      ...rules,
                      freightItemType: nextType,
                      freightUsdPerKg:
                        nextType === 'normal'
                          ? GIGL_AIR_FREIGHT_RATES.normalUsdPerKg
                          : GIGL_AIR_FREIGHT_RATES.sensitiveUsdPerKg,
                    });
                  }}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                >
                  <option value="sensitive">Sensitive / Battery ($14.40/kg)</option>
                  <option value="normal">Normal Items ($12.90/kg)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Below 5kg Surcharge ($/kg)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={rules.giglBelow5kgSurchargeUsd ?? GIGL_AIR_FREIGHT_RATES.below5kgSurchargeUsdPerKg}
                  onChange={(e) =>
                    updateRules({
                      ...rules,
                      giglBelow5kgSurchargeUsd: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  VAT &amp; Insurance (%)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={rules.freightVatPercent ?? GIGL_AIR_FREIGHT_RATES.vatAndInsurancePercent}
                  onChange={(e) =>
                    updateRules({
                      ...rules,
                      freightVatPercent: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
            </div>

            <div className="rounded-xl border border-line bg-well p-4 text-xs text-ink-secondary space-y-1.5">
              <p className="font-semibold text-ink">
                GIG Logistics Air Freight Reference (China → Nigeria)
              </p>
              <p className="tabular-nums">
                Normal: <strong>$12.90/kg</strong> (10–14 days) · Sensitive (batteries/solar):{' '}
                <strong>$14.40/kg</strong> (~2 weeks) · Below 5kg: <strong>+$0.50/kg</strong> ·
                Rates exclude <strong>7.5% VAT &amp; insurance</strong>.
              </p>
              <p className="text-[11px] text-muted">
                Special flat rates: Phones $28/unit · Laptops $60/unit · Sea reference: $550/CBM
                (min $118.25 / 0.2 CBM, 55–60 working days) · Free consolidation 5 days ($4/day
                after) · Payment due within 3 days of invoice.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* EXTENSION & BOOKMARKLET SUB-TAB */}
      {subTab === 'extension' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Option 1: Chrome / Edge Extension v1.1 (Recommended)
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Pre-configured for <strong>{portalOrigin}/admin</strong>. Captures only ecommerce
              essentials: title, price, model #, up to 50 deduplicated specs &amp; attributes,
              warranty, package size &amp; gross weight, variants, gallery &amp; description
              images, and supplier link in one click.
            </p>
            <button
              type="button"
              onClick={handleDownloadExtension}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-ink px-5 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download Extension v1.1 (.zip)</span>
            </button>
            <ol className="list-decimal space-y-1.5 pl-5 text-xs text-ink-secondary leading-relaxed">
              <li>Unzip <strong>classynt-alibaba-extension.zip</strong> on your computer.</li>
              <li>
                Open <strong>chrome://extensions</strong> (or <strong>edge://extensions</strong>).
              </li>
              <li>
                Turn <strong>ON</strong> &ldquo;Developer mode&rdquo; in the top-right corner.
              </li>
              <li>
                Click <strong>Load unpacked</strong> and select the unzipped folder.
              </li>
              <li>
                Open any Alibaba product, scroll down once so description images load, then click
                the extension icon → <strong>Send to Staff Portal Drafts</strong>.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Option 2: 1-Click Bookmarklet (No Install)
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Prefer not to install an extension? Create a new bookmark in your browser bookmarks
              bar, name it <strong>Import to Classynt</strong>, and paste the code below into the
              bookmark&apos;s URL field.
            </p>
            <button
              type="button"
              onClick={() => void handleCopyBookmarklet()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-line bg-canvas px-5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
            >
              {copiedBookmarklet ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedBookmarklet ? 'Copied Bookmarklet' : 'Copy Bookmarklet Code'}</span>
            </button>
            <p className="text-[11px] text-muted">
              Works on Chrome, Edge, Brave, Safari, and Firefox. Remember to scroll down the Alibaba
              page once first so lazy-loaded description images are picked up!
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
