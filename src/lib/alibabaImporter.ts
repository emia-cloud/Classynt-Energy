import type {
  AlibabaRawImport,
  ImportRules,
  ProcurementStatus,
  ProductCategory,
} from '../types';
import { isSafeMediaUrl, safeUuid } from './format';

export const IMPORT_RULES_STORAGE_KEY = 'classynt_import_rules_v1';
export const IMPORT_QUEUE_STORAGE_KEY = 'classynt_import_queue_v1';

export const PROCUREMENT_LABELS: Record<ProcurementStatus, string> = {
  not_ordered: 'Not ordered yet',
  ordered_from_supplier: 'Ordered from supplier',
  at_china_warehouse: 'At China warehouse',
  in_transit_to_ng: 'In transit to Nigeria',
  received_in_ng: 'Received in Nigeria',
};

export const PROCUREMENT_OPTIONS: ProcurementStatus[] = [
  'not_ordered',
  'ordered_from_supplier',
  'at_china_warehouse',
  'in_transit_to_ng',
  'received_in_ng',
];

export const GIGL_AIR_FREIGHT_RATES = {
  normalUsdPerKg: 12.9,
  normalEta: '10–14 days',
  sensitiveUsdPerKg: 14.4,
  sensitiveEta: 'About 2 weeks',
  below5kgSurchargeUsdPerKg: 0.5,
  below5kgThresholdKg: 5,
  vatAndInsurancePercent: 7.5,
  specialFlatPhoneUsd: 28,
  specialFlatLaptopUsd: 60,
  seaPerCbmUsd: 550,
  seaMinChargeUsd: 118.25,
  seaMinCbm: 0.2,
  seaEta: '55–60 working days',
  freeConsolidationDays: 5,
  storageFeePerDayUsd: 4,
  paymentDueDays: 3,
} as const;

export interface GiglFreightResult {
  itemType: 'normal' | 'sensitive';
  billedWeightKg: number;
  baseRateUsdPerKg: number;
  below5kgSurchargeApplied: boolean;
  surchargeUsdPerKg: number;
  effectiveRateUsdPerKg: number;
  freightSubtotalUsd: number;
  vatAndInsuranceUsd: number;
  totalUsd: number;
  estimatedDays: string;
}

export function calculateGiglAirFreight(params: {
  weightKg: number;
  itemType?: 'normal' | 'sensitive';
  below5kgSurchargeUsdPerKg?: number;
  vatAndInsurancePercent?: number;
  customRateUsdPerKg?: number;
}): GiglFreightResult {
  const itemType = params.itemType === 'normal' ? 'normal' : 'sensitive';
  const billedWeightKg = Math.max(0.2, Number(params.weightKg) || 0);
  const baseRateUsdPerKg =
    params.customRateUsdPerKg !== undefined && params.customRateUsdPerKg > 0
      ? Number(params.customRateUsdPerKg)
      : itemType === 'normal'
        ? GIGL_AIR_FREIGHT_RATES.normalUsdPerKg
        : GIGL_AIR_FREIGHT_RATES.sensitiveUsdPerKg;

  const below5kgSurchargeApplied = billedWeightKg < GIGL_AIR_FREIGHT_RATES.below5kgThresholdKg;
  const surchargeRate =
    params.below5kgSurchargeUsdPerKg !== undefined
      ? Math.max(0, Number(params.below5kgSurchargeUsdPerKg))
      : GIGL_AIR_FREIGHT_RATES.below5kgSurchargeUsdPerKg;
  const surchargeUsdPerKg = below5kgSurchargeApplied ? surchargeRate : 0;
  const effectiveRateUsdPerKg = Math.round((baseRateUsdPerKg + surchargeUsdPerKg) * 100) / 100;

  const freightSubtotalUsd = Math.round(billedWeightKg * effectiveRateUsdPerKg * 100) / 100;
  const vatPct =
    params.vatAndInsurancePercent !== undefined
      ? Math.max(0, Number(params.vatAndInsurancePercent))
      : GIGL_AIR_FREIGHT_RATES.vatAndInsurancePercent;
  const vatAndInsuranceUsd = Math.round(freightSubtotalUsd * (vatPct / 100) * 100) / 100;
  const totalUsd = Math.round((freightSubtotalUsd + vatAndInsuranceUsd) * 100) / 100;

  return {
    itemType,
    billedWeightKg,
    baseRateUsdPerKg,
    below5kgSurchargeApplied,
    surchargeUsdPerKg,
    effectiveRateUsdPerKg,
    freightSubtotalUsd,
    vatAndInsuranceUsd,
    totalUsd,
    estimatedDays:
      itemType === 'normal' ? GIGL_AIR_FREIGHT_RATES.normalEta : GIGL_AIR_FREIGHT_RATES.sensitiveEta,
  };
}

export const DEFAULT_IMPORT_RULES: ImportRules = {
  stripWords: [
    'hot sale',
    'best selling',
    'wholesale',
    'factory direct',
    'factory price',
    'factory supply',
    'oem',
    'odm',
    'oem/odm',
    'high quality',
    'good quality',
    'new arrival',
    'free shipping',
    'drop shipping',
    'dropshipping',
    'in stock',
    'ready to ship',
    'fast shipping',
    'low price',
    'cheap',
    'china',
    'manufacturer',
    'supplier',
    'customization',
    'custom logo',
    'moq',
    '2024',
    '2025',
    '2026',
    '2027',
    'top quality',
    'super bright',
  ],
  replaceRules: [
    { find: 'standing pedestal fan', replace: 'Stand Fan' },
    { find: 'solar standing fan', replace: 'SolarBreeze Stand Fan' },
    { find: 'outdoor 4g lte wifi router', replace: 'SolarLink 4G Outdoor Router' },
    { find: 'portable power station', replace: 'Solar Power Station' },
  ],
  brandPrefix: '',
  skuPrefix: 'CE',
  maxTitleWords: 8,
  usdToNgnRate: 1600,
  chinaDomesticShippingUsd: 2,
  freightMode: 'per_kg',
  freightItemType: 'sensitive',
  freightUsdPerKg: GIGL_AIR_FREIGHT_RATES.sensitiveUsdPerKg,
  giglBelow5kgSurchargeUsd: GIGL_AIR_FREIGHT_RATES.below5kgSurchargeUsdPerKg,
  freightVatPercent: GIGL_AIR_FREIGHT_RATES.vatAndInsurancePercent,
  flatLogisticsNgn: 18000,
  customsBufferPercent: 0,
  markupPercent: 35,
  roundToNearestNgn: 500,
  compareAtMarkupPercent: 18,
  defaultCategory: 'lighting',
  defaultStockQuantity: 10,
  defaultLeadTimeNote: 'Free shipping included. Estimated delivery: 10–14 days via GIG Logistics Air Freight (China → Nigeria).',
};

export function loadImportRules(): ImportRules {
  try {
    const raw = window.localStorage.getItem(IMPORT_RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_IMPORT_RULES;
    const parsed = JSON.parse(raw) as Partial<ImportRules>;
    return {
      ...DEFAULT_IMPORT_RULES,
      ...parsed,
      stripWords: Array.isArray(parsed.stripWords)
        ? parsed.stripWords
        : DEFAULT_IMPORT_RULES.stripWords,
      replaceRules: Array.isArray(parsed.replaceRules)
        ? parsed.replaceRules
        : DEFAULT_IMPORT_RULES.replaceRules,
    };
  } catch {
    return DEFAULT_IMPORT_RULES;
  }
}

export function saveImportRules(rules: ImportRules): void {
  try {
    window.localStorage.setItem(IMPORT_RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage errors
  }
}

export function loadImportQueue(): AlibabaRawImport[] {
  try {
    const raw = window.localStorage.getItem(IMPORT_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AlibabaRawImport[]) : [];
  } catch {
    return [];
  }
}

export function saveImportQueue(items: AlibabaRawImport[]): void {
  try {
    window.localStorage.setItem(IMPORT_QUEUE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SMALL_WORDS = new Set(['and', 'or', 'for', 'with', 'of', 'in', 'to', 'a', 'an', 'on', 'by']);

function toSmartTitleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => {
      // Preserve technical tokens like 4G, 30W, 12V, LTE, IP66, LiFePO4, USB-C, LED
      if (/\d/.test(word) || /^[A-Z]{2,5}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function applyRenameRules(rawTitle: string, rules: ImportRules): string {
  let clean = rawTitle
    .replace(/[\[\]()【】|]+/g, ' ')
    .replace(/[,;/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 1. Apply custom find-and-replace rules first (longest phrase first)
  const orderedReplace = [...rules.replaceRules]
    .filter((r) => r.find.trim())
    .sort((a, b) => b.find.length - a.find.length);

  for (const rule of orderedReplace) {
    const re = new RegExp(`\\b${escapeRegExp(rule.find.trim())}\\b`, 'gi');
    clean = clean.replace(re, rule.replace.trim());
  }

  // 2. Strip junk supplier keywords (longest phrase first)
  const orderedStrip = [...rules.stripWords]
    .map((w) => w.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  for (const phrase of orderedStrip) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    clean = clean.replace(re, ' ');
  }

  // 3. Remove duplicate consecutive words
  const deduped: string[] = [];
  for (const token of clean.split(/\s+/).filter(Boolean)) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.toLowerCase() === token.toLowerCase()) continue;
    deduped.push(token);
  }

  const maxWords = Math.max(2, Math.floor(rules.maxTitleWords || 8));
  let result = toSmartTitleCase(deduped.slice(0, maxWords).join(' '));

  const prefix = rules.brandPrefix.trim();
  if (prefix && !result.toLowerCase().startsWith(prefix.toLowerCase())) {
    result = `${prefix} ${result}`.trim();
  }

  return result || 'New Solar Product';
}

export function guessCategory(rawTitle: string, fallback: ProductCategory): ProductCategory {
  const lower = rawTitle.toLowerCase();
  if (/(fan|ventilat|cooling)/.test(lower)) return 'solar_fans';
  if (/(router|wifi|wi-fi|4g|lte|modem|hotspot|repeater|cctv|camera)/.test(lower)) return 'routers';
  if (/(speaker|bluetooth|audio|radio|soundbar|boombox)/.test(lower)) return 'speakers';
  if (/(power ?bank|power station|lifepo4|portable charger|solar generator|battery pack)/.test(lower))
    return 'power_banks';
  if (/(light|lamp|bulb|lantern|flood|street|spotlight|torch|led)/.test(lower)) return 'lighting';
  return fallback;
}

export function generateSku(category: ProductCategory, rules: ImportRules, seed?: string): string {
  const prefix = (rules.skuPrefix.trim() || 'CE').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const catCode: Record<ProductCategory, string> = {
    solar_fans: 'FAN',
    routers: 'RTR',
    speakers: 'SPK',
    lighting: 'LGT',
    power_banks: 'PWR',
  };
  const tail = seed
    ? seed.replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase().padStart(4, '0')
    : String(Math.floor(1000 + Math.random() * 9000));
  return `${prefix}-${catCode[category]}-${tail}`;
}

export interface LandedCostBreakdown {
  productCostNgn: number;
  chinaShippingNgn: number;
  intlFreightNgn: number;
  intlFreightUsd: number;
  giglBreakdown: GiglFreightResult;
  customsBufferNgn: number;
  logisticsTotalNgn: number;
  landedCostNgn: number;
  suggestedPriceNgn: number;
  compareAtPriceNgn: number | null;
  estimatedProfitNgn: number;
  profitMarginPercent: number;
}

export function calculateLandedCostAndPrice(
  params: {
    costUsd: number;
    weightKg: number;
    chinaShippingUsdOverride?: number;
    flatLogisticsNgnOverride?: number;
    itemTypeOverride?: 'normal' | 'sensitive';
    vatPercentOverride?: number;
  },
  rules: ImportRules,
): LandedCostBreakdown {
  const rate = Math.max(1, Number(rules.usdToNgnRate) || 1600);
  const costUsd = Math.max(0, Number(params.costUsd) || 0);
  const weightKg = Math.max(0, Number(params.weightKg) || 0);
  const chinaUsd =
    params.chinaShippingUsdOverride !== undefined
      ? Math.max(0, Number(params.chinaShippingUsdOverride) || 0)
      : Math.max(0, Number(rules.chinaDomesticShippingUsd) || 0);

  const productCostNgn = Math.round(costUsd * rate);
  const chinaShippingNgn = Math.round(chinaUsd * rate);

  const itemType = params.itemTypeOverride ?? rules.freightItemType ?? 'sensitive';
  const giglBreakdown = calculateGiglAirFreight({
    weightKg,
    itemType,
    below5kgSurchargeUsdPerKg: rules.giglBelow5kgSurchargeUsd ?? GIGL_AIR_FREIGHT_RATES.below5kgSurchargeUsdPerKg,
    vatAndInsurancePercent:
      params.vatPercentOverride !== undefined
        ? params.vatPercentOverride
        : rules.freightVatPercent ?? GIGL_AIR_FREIGHT_RATES.vatAndInsurancePercent,
    customRateUsdPerKg:
      params.itemTypeOverride !== undefined
        ? undefined
        : rules.freightUsdPerKg > 0
          ? rules.freightUsdPerKg
          : undefined,
  });

  const intlFreightUsd = giglBreakdown.totalUsd;
  const intlFreightNgn =
    params.flatLogisticsNgnOverride !== undefined && params.flatLogisticsNgnOverride > 0
      ? Math.round(params.flatLogisticsNgnOverride)
      : rules.freightMode === 'per_kg'
        ? Math.round(giglBreakdown.totalUsd * rate)
        : Math.round(Math.max(0, rules.flatLogisticsNgn));

  const customsBufferNgn = Math.round(
    (productCostNgn + chinaShippingNgn) * (Math.max(0, rules.customsBufferPercent) / 100),
  );

  const logisticsTotalNgn = chinaShippingNgn + intlFreightNgn + customsBufferNgn;
  const landedCostNgn = productCostNgn + logisticsTotalNgn;

  const rawSell = landedCostNgn * (1 + Math.max(0, rules.markupPercent) / 100);
  const roundStep = Math.max(100, Number(rules.roundToNearestNgn) || 500);
  const suggestedPriceNgn = landedCostNgn > 0 ? Math.ceil(rawSell / roundStep) * roundStep : 0;

  const compareAtPriceNgn =
    suggestedPriceNgn > 0 && rules.compareAtMarkupPercent > 0
      ? Math.ceil((suggestedPriceNgn * (1 + rules.compareAtMarkupPercent / 100)) / roundStep) *
        roundStep
      : null;

  const estimatedProfitNgn = suggestedPriceNgn - landedCostNgn;
  const profitMarginPercent =
    suggestedPriceNgn > 0 ? Math.round((estimatedProfitNgn / suggestedPriceNgn) * 1000) / 10 : 0;

  return {
    productCostNgn,
    chinaShippingNgn,
    intlFreightNgn,
    intlFreightUsd,
    giglBreakdown,
    customsBufferNgn,
    logisticsTotalNgn,
    landedCostNgn,
    suggestedPriceNgn,
    compareAtPriceNgn,
    estimatedProfitNgn,
    profitMarginPercent,
  };
}

export function computeVariantPriceDeltaNgn(
  variantPriceUsd: number | undefined,
  baseCostUsd: number,
  rules: ImportRules,
): number {
  if (variantPriceUsd === undefined || !Number.isFinite(variantPriceUsd) || variantPriceUsd <= 0) {
    return 0;
  }
  const diffUsd = variantPriceUsd - (Number(baseCostUsd) || 0);
  if (Math.abs(diffUsd) < 0.01) return 0;
  const rate = Math.max(1, Number(rules.usdToNgnRate) || 1600);
  const markupFactor = 1 + Math.max(0, Number(rules.markupPercent) || 0) / 100;
  const roundStep = Math.max(100, Number(rules.roundToNearestNgn) || 500);
  const raw = diffUsd * rate * markupFactor;
  return raw >= 0
    ? Math.round(raw / roundStep) * roundStep
    : -Math.round(Math.abs(raw) / roundStep) * roundStep;
}

export function cleanMediaUrls(urls: unknown): string[] {
  if (!Array.isArray(urls)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of urls) {
    if (typeof item !== 'string') continue;
    let url = item.trim();
    if (url.startsWith('//')) url = `https:${url}`;
    // Upgrade small Alibaba thumbnails (e.g. _50x50.jpg / _100x100.jpg) to crisp large versions
    url = url.replace(/_\d{2,3}x\d{2,3}(?:q\d+)?\.(jpg|jpeg|png|webp)$/i, '.$1');
    if (!url || !isSafeMediaUrl(url)) continue;
    if (/logo|icon|badge|avatar|sprite|payment|visa|mastercard|placeholder|1x1/i.test(url)) {
      continue;
    }
    if (!seen.has(url)) {
      seen.add(url);
      clean.push(url);
    }
  }
  return clean;
}

export function computeVolumetricWeightKg(packageSize?: string): number | null {
  if (!packageSize) return null;
  const match = packageSize.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(cm|mm|m)?/i);
  if (!match) return null;
  const unit = (match[4] || 'cm').toLowerCase();
  const factor = unit === 'mm' ? 0.1 : unit === 'm' ? 100 : 1;
  const l = parseFloat(match[1]) * factor;
  const w = parseFloat(match[2]) * factor;
  const h = parseFloat(match[3]) * factor;
  if (!(l > 0 && w > 0 && h > 0)) return null;
  return Math.round(((l * w * h) / 6000) * 10) / 10;
}

export function normalizeRawImport(input: Record<string, unknown>): AlibabaRawImport | null {
  const rawTitle = String(input.rawTitle ?? input.title ?? '').trim();
  const sourceUrl = String(input.sourceUrl ?? input.url ?? '').trim();
  if (!rawTitle) return null;

  const parsedPrice = Number(input.priceUsd ?? input.price ?? 0);
  const parsedWeight = Number(input.weightKg ?? input.weight ?? 0);

  const seenSpecKeys = new Set<string>();
  const specs = Array.isArray(input.specs)
    ? (input.specs as Array<Record<string, unknown>>)
        .map((s) => ({
          label: String(s.label ?? s.key ?? '').replace(/\s+/g, ' ').trim(),
          value: String(s.value ?? '').replace(/\s+/g, ' ').trim(),
        }))
        .filter((s) => {
          if (!s.label || !s.value) return false;
          const norm = s.label.toLowerCase();
          if (/^selling\s*units?$/i.test(norm)) return false;
          if (seenSpecKeys.has(norm)) return false;
          seenSpecKeys.add(norm);
          return true;
        })
        .slice(0, 50)
    : [];

  let resolvedWeight = Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 0;
  let packageSize = String(input.packageSize ?? '').trim();
  let modelNumber = String(input.modelNumber ?? '').trim();
  let warranty = String(input.warranty ?? '').trim();

  for (const s of specs) {
    const lk = s.label.toLowerCase();
    if (!resolvedWeight && /(gross\s*weight|package\s*weight|weight)/i.test(lk)) {
      const wm = s.value.match(/(\d+(?:\.\d+)?)\s*(kg|g|lbs?|lb)\b/i);
      if (wm) {
        const val = parseFloat(wm[1]);
        const unit = wm[2].toLowerCase();
        resolvedWeight = unit === 'g' ? val / 1000 : unit.startsWith('lb') ? val * 0.4536 : val;
        resolvedWeight = Math.round(resolvedWeight * 100) / 100;
      }
    }
    if (!packageSize && /(package\s*size|dimension|carton\s*size)/i.test(lk)) {
      packageSize = s.value;
    }
    if (!modelNumber && /(model\s*number|model\s*no|model\s*code|^model$)/i.test(lk)) {
      modelNumber = s.value;
    }
    if (!warranty && /^warranty$/i.test(lk)) {
      warranty = s.value;
    }
  }

  const priceTiers = Array.isArray(input.priceTiers)
    ? (input.priceTiers as Array<Record<string, unknown>>)
        .map((t) => ({
          priceUsd: Number(t.priceUsd ?? t.price ?? 0),
          qtyLabel: String(t.qtyLabel ?? t.qty ?? '').replace(/\s+/g, ' ').trim(),
        }))
        .filter((t) => Number.isFinite(t.priceUsd) && t.priceUsd > 0 && t.qtyLabel)
        .slice(0, 8)
    : [];

  const variants = Array.isArray(input.variants)
    ? (input.variants as Array<Record<string, unknown>>)
        .map((v) => ({
          label: String(v.label ?? v.name ?? '').replace(/\s+/g, ' ').trim(),
          priceUsd:
            v.priceUsd !== undefined && Number.isFinite(Number(v.priceUsd))
              ? Number(v.priceUsd)
              : undefined,
        }))
        .filter((v) => v.label)
        .slice(0, 24)
    : [];

  const descriptionText = String(input.descriptionText ?? input.description ?? '').trim();

  const primaryPrice =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? parsedPrice
      : priceTiers[0]?.priceUsd ?? 0;

  return {
    id: `imp-${safeUuid().slice(0, 8)}`,
    sourceUrl: sourceUrl && isSafeMediaUrl(sourceUrl) ? sourceUrl : '',
    supplierName: String(input.supplierName ?? input.supplier ?? '').trim() || undefined,
    rawTitle,
    priceUsd: primaryPrice > 0 ? primaryPrice : undefined,
    priceTiers: priceTiers.length > 0 ? priceTiers : undefined,
    soldCount: String(input.soldCount ?? '').trim() || undefined,
    supplierSku: String(input.supplierSku ?? input.sku ?? '').trim() || undefined,
    modelNumber: modelNumber || undefined,
    weightKg: resolvedWeight > 0 ? resolvedWeight : undefined,
    packageSize: packageSize || undefined,
    warranty: warranty || undefined,
    images: cleanMediaUrls(input.images ?? input.galleryUrls ?? []),
    descriptionImages: cleanMediaUrls(input.descriptionImages ?? input.descImages ?? []),
    descriptionText,
    specs,
    variants,
    capturedAt: new Date().toISOString(),
  };
}

export function extractImportFromUrlHash(): AlibabaRawImport | null {
  try {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#alibaba-import=')) return null;
    const encoded = hash.slice('#alibaba-import='.length);
    if (!encoded) return null;
    const binary = atob(decodeURIComponent(encoded));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    return normalizeRawImport(parsed);
  } catch {
    return null;
  }
}

/**
 * Parses raw text copied straight from an Alibaba product page when JSON isn't used.
 */
export function parsePastedAlibabaText(raw: string): AlibabaRawImport | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length < 3) return null;

  const rawTitle = lines.find(
    (l) => l.length >= 12 && !/^(see reviews|certified|\d+\s*sold|us\$|\$|moq)/i.test(l),
  );
  if (!rawTitle) return null;

  const stopIdx = lines.findIndex((l) => /^other recommendations/i.test(l));
  const headText = (stopIdx > 0 ? lines.slice(0, stopIdx) : lines).join('\n');

  // Tiered prices (look before "Other recommendations")
  const priceTiers: Array<{ priceUsd: number; qtyLabel: string }> = [];
  const headLines = stopIdx > 0 ? lines.slice(0, stopIdx) : lines;
  for (let i = 0; i < headLines.length; i++) {
    const pm = headLines[i].match(/^(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$/i);
    if (pm) {
      const nextLine = headLines[i + 1] || '';
      if (/(?:pieces?|sets?|units?|pcs?|boxes?|pairs?|cartons?|≥|>=)/i.test(nextLine)) {
        priceTiers.push({
          priceUsd: parseFloat(pm[1].replace(/,/g, '')),
          qtyLabel: nextLine,
        });
      }
    }
  }
  const firstPriceMatch = headText.match(/(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  const priceUsd = priceTiers[0]?.priceUsd || (firstPriceMatch ? parseFloat(firstPriceMatch[1].replace(/,/g, '')) : 0);
  const soldMatch = headText.match(/\b(\d[\d,]*\s*sold)\b/i);

  // Key attributes & Packaging and delivery (label/value alternating lines)
  const specs: Array<{ label: string; value: string }> = [];
  const seenSpec = new Set<string>();
  const addPair = (label: string, value: string) => {
    const k = label.replace(/[:：]+$/, '').trim();
    const v = value.trim();
    if (!k || !v || k.length > 52 || v.length > 160) return;
    const norm = k.toLowerCase();
    if (/^selling\s*units?$/i.test(norm)) return;
    if (seenSpec.has(norm)) return;
    seenSpec.add(norm);
    specs.push({ label: k, value: v });
  };

  for (let i = 0; i < lines.length; i++) {
    if (/^(key attributes|packaging and delivery)$/i.test(lines[i])) {
      const isPkg = /packaging/i.test(lines[i]);
      let j = i + 1;
      while (j + 1 < lines.length) {
        const lk = lines[j];
        const lv = lines[j + 1];
        if (/^(at a glance|shipping|alibaba\.com|other recommendations|service|reviews|supplier|description|previous slide|next slide|packaging and delivery|key attributes)$/i.test(lk)) {
          break;
        }
        if (/^(at a glance|shipping|alibaba\.com|other recommendations|service|reviews|supplier|description)$/i.test(lv)) {
          break;
        }
        addPair(lk, lv);
        j += 2;
        if (isPkg && j - i > 16) break;
      }
    }
  }

  // Extract selectable variants (color, plug type, voltage, size, etc.) with optional per-variant prices
  const variants: Array<{ label: string; priceUsd?: number }> = [];
  const seenVariant = new Set<string>();
  const addVariant = (label: string, vPrice?: number) => {
    const clean = label.replace(/\s+/g, ' ').replace(/[:：]+$/, '').trim();
    if (!clean || clean.length > 64) return;
    if (/^(select now|color|plug type|voltage|size|quantity|qty|shipping|customization|at a glance)$/i.test(clean)) return;
    if (/^[-+0\d.,\s]+$/.test(clean)) return;
    const key = clean.toLowerCase();
    if (seenVariant.has(key)) return;
    seenVariant.add(key);
    variants.push(
      vPrice !== undefined && Number.isFinite(vPrice) && vPrice > 0
        ? { label: clean, priceUsd: vPrice }
        : { label: clean },
    );
  };

  const VARIANT_HEADER_RE =
    /^(colou?r(?:\s*family)?|plug(?:\s*type)?|voltage(?:\s*\(v\))?|size|power(?:\s*\(w\))?|capacity|wattage|model|material|style|battery|panel)\s*(?:[:：]\s*(.+))?$/i;

  for (let i = 0; i < headLines.length; i++) {
    const line = headLines[i];
    const headerMatch = line.match(VARIANT_HEADER_RE);
    if (!headerMatch) continue;
    const rawGroup = headerMatch[1].replace(/\s+/g, ' ').trim();
    const groupLabel = rawGroup.replace(/\b\w/g, (c) => c.toUpperCase());
    const inlineVal = headerMatch[2]?.trim();

    if (inlineVal) {
      // e.g. "color: Black" or "voltage (v): 220"
      const priceInline = inlineVal.match(/(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/i);
      const cleanVal = inlineVal.replace(/(?:US\$|\$)\s*[\d,.]+/i, '').trim();
      if (cleanVal) {
        addVariant(`${groupLabel}: ${cleanVal}`, priceInline ? parseFloat(priceInline[1].replace(/,/g, '')) : undefined);
      }
      continue;
    }

    // e.g. "plug type" followed by option names and/or "US$25 / - / 0 / +" rows
    const collectedPrices: number[] = [];
    const collectedLabels: string[] = [];
    let j = i + 1;
    while (j < headLines.length && j - i <= 28) {
      const next = headLines[j];
      if (VARIANT_HEADER_RE.test(next)) break;
      if (/^(supplier.?s?\s*custom|key attributes|at a glance|shipping|alibaba\.com|other recommendations|service|reviews|description)/i.test(next)) {
        break;
      }
      const pm = next.match(/^(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$/i);
      if (pm) {
        collectedPrices.push(parseFloat(pm[1].replace(/,/g, '')));
      } else if (!/^[-+–—]$/.test(next) && !/^\d+$/.test(next) && !/^select now$/i.test(next) && next.length <= 42) {
        // Inline "UK Plug US$25" form
        const mixed = next.match(/^(.+?)\s+(?:US\$|\$)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$/i);
        if (mixed) {
          addVariant(`${groupLabel}: ${mixed[1].trim()}`, parseFloat(mixed[2].replace(/,/g, '')));
        } else {
          collectedLabels.push(next);
        }
      }
      j += 1;
    }

    if (collectedLabels.length > 0) {
      collectedLabels.forEach((lbl, idx) => {
        addVariant(`${groupLabel}: ${lbl}`, collectedPrices[idx]);
      });
    } else if (collectedPrices.length > 0) {
      // When pasted text dropped image-only plug/color labels, keep priced slots clearly labeled so staff can rename them in one tap
      collectedPrices.forEach((p, idx) => {
        addVariant(`${groupLabel}: Option ${idx + 1}`, p);
      });
    }
    i = j - 1;
  }

  const urlMatch = raw.match(/https?:\/\/[^\s]*alibaba\.com\/product-detail\/[^\s]+/i);
  const skuMatch = urlMatch?.[0].match(/(\d{8,16})\.html/);

  return normalizeRawImport({
    sourceUrl: urlMatch?.[0] ?? '',
    rawTitle,
    priceUsd,
    priceTiers,
    soldCount: soldMatch?.[1] ?? '',
    supplierSku: skuMatch?.[1] ?? '',
    specs,
    images: [],
    descriptionImages: [],
    variants: variants.slice(0, 24),
  });
}

export function parsePastedImportJson(raw: string): AlibabaRawImport | null {
  try {
    const parsed = JSON.parse(raw.trim()) as Record<string, unknown>;
    return normalizeRawImport(parsed);
  } catch {
    return null;
  }
}

export function parsePastedImport(raw: string): AlibabaRawImport | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    return parsePastedImportJson(trimmed);
  }
  return parsePastedAlibabaText(trimmed);
}

/**
 * Generates the shared DOM extractor script used by both the Chrome Extension and Bookmarklet.
 */
function buildExtractorSource(): string {
  return `(function(){
  function clean(s){return (s||'').replace(/\\s+/g,' ').trim();}
  function normUrl(u){if(!u)return '';u=u.trim();if(u.indexOf('//')===0)u='https:'+u;u=u.replace(/_\\d{2,3}x\\d{2,3}(?:q\\d+)?\\.(jpg|jpeg|png|webp)(\\?.*)?$/i,'.$1');return u;}
  function isGoodImg(u){if(!u||!/^https?:\\/\\//i.test(u))return false;if(/(logo|icon|badge|avatar|sprite|payment|1x1|svg|gif$)/i.test(u))return false;return true;}
  var titleEl=document.querySelector('h1, .module_title h1, .product-title-container h1, [data-testid="product-title"]');
  var rawTitle=titleEl?clean(titleEl.innerText):clean((document.title||'').replace(/\\s*[-|].*Alibaba.*/i,''));
  var supplierEl=document.querySelector('.company-name, .company-name-container a, [class*="company-name"] a, [class*="supplier-name"], [data-testid="company-name"]');
  var supplierName=supplierEl?clean(supplierEl.innerText):'';
  var skuMatch=location.href.match(/(\\d{8,16})\\.html/);
  var supplierSku=skuMatch?skuMatch[1]:'';
  var priceTiers=[];var seenP={};
  var priceBoxes=document.querySelectorAll('[class*="price-item"], [class*="price-range"], [class*="price-list"], [class*="ladder-price"], [class*="module_price"], [data-testid*="price"]');
  priceBoxes.forEach(function(box){
    var txt=clean(box.innerText);
    var pm=txt.match(/(?:US\\$|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)/);
    if(!pm)return;
    var pVal=parseFloat(pm[1].replace(/,/g,''));
    var qm=txt.match(/(?:≥|>=)?\\s*[\\d,]+(?:\\s*[-–~]\\s*[\\d,]+)?\\s*(?:pieces?|sets?|units?|pcs?|boxes?|pairs?|cartons?)/i);
    var qLabel=qm?clean(qm[0]):'';
    var key=pVal+'|'+qLabel;
    if(pVal>0&&qLabel&&!seenP[key]&&priceTiers.length<8){seenP[key]=1;priceTiers.push({priceUsd:pVal,qtyLabel:qLabel});}
  });
  var pageText=document.body.innerText||'';
  var recIdx=pageText.search(/Other recommendations/i);
  var mainText=recIdx>0?pageText.slice(0,recIdx):pageText;
  var mainLines=mainText.split(/\\r?\\n/).map(clean).filter(Boolean);
  if(priceTiers.length===0){
    for(var pi=0;pi<mainLines.length-1;pi++){
      var lpm=mainLines[pi].match(/^(?:US\\$|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)$/i);
      if(lpm&&/(?:pieces?|sets?|units?|pcs?|boxes?|pairs?|cartons?|≥|>=)/i.test(mainLines[pi+1])){
        var pv=parseFloat(lpm[1].replace(/,/g,''));
        var ql=mainLines[pi+1];
        var pk=pv+'|'+ql;
        if(pv>0&&!seenP[pk]&&priceTiers.length<8){seenP[pk]=1;priceTiers.push({priceUsd:pv,qtyLabel:ql});}
      }
    }
  }
  var priceUsd=priceTiers.length>0?priceTiers[0].priceUsd:0;
  if(!priceUsd){
    var pScope=document.querySelector('[class*="module_price"], [class*="price-wrap"], [class*="product-price"], [class*="price-list"]')||null;
    var pTxt=pScope?pScope.innerText:mainText.slice(0,2500);
    var firstPm=pTxt.match(/(?:US\\$|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)/);
    priceUsd=firstPm?parseFloat(firstPm[1].replace(/,/g,'')):0;
  }
  var soldMatch=mainText.slice(0,2500).match(/\\b(\\d[\\d,]*\\s*sold)\\b/i);
  var soldCount=soldMatch?clean(soldMatch[1]):'';
  var gallery=[];var seenG={};
  document.querySelectorAll('.main-image-container img, .detail-gallery-turn-wrapper img, [class*="module_productImage"] img, [class*="image-view"] img, [class*="slider"] img').forEach(function(img){
    var u=normUrl(img.getAttribute('data-src')||img.currentSrc||img.src);
    if(isGoodImg(u)&&!seenG[u]){seenG[u]=1;gallery.push(u);}
  });
  var descImgs=[];var seenD={};
  document.querySelectorAll('#J-rich-text-description, .richtext-detail, .detail-decorate-json-renderer-container, [data-module="detailDescription"], [class*="description"], [id*="description"]').forEach(function(box){
    box.querySelectorAll('img').forEach(function(img){
      var u=normUrl(img.getAttribute('data-src')||img.getAttribute('data-lazy-src')||img.currentSrc||img.src);
      if(isGoodImg(u)&&!seenD[u]&&!seenG[u]){seenD[u]=1;descImgs.push(u);}
    });
  });
  if(gallery.length===0){
    document.querySelectorAll('meta[property="og:image"]').forEach(function(m){var u=normUrl(m.content);if(isGoodImg(u)&&!seenG[u]){seenG[u]=1;gallery.push(u);}});
  }
  var specs=[];var seenS={};
  function addSpec(k,v){
    k=clean(k).replace(/[:：]+$/,'');v=clean(v);
    if(!k||!v||k.length>52||v.length>160)return;
    var lk=k.toLowerCase();
    if(/^(selling\\s*units?|key attributes|packaging and delivery|service|description|reviews|supplier|at a glance|other recommendations)$/.test(lk))return;
    if(seenS[lk])return;
    seenS[lk]=1;specs.push({label:k,value:v});
  }
  document.querySelectorAll('.attribute-item, [class*="attribute-item"], [class*="attr-item"], [class*="attribute-row"], [class*="do-entry-item"], [class*="specification"] tr, [class*="packaging"] tr, [class*="packaging-item"], [data-testid*="attribute"] tr, table[class*="attr"] tr').forEach(function(row){
    var k='',v='';
    var cells=row.querySelectorAll('td, th, .left, .right, [class*="key"], [class*="name"], [class*="title"], [class*="label"], [class*="value"], .do-entry-item-val');
    if(cells.length>=2){
      k=cells[0].innerText;v=cells[1].innerText;
      if(cells.length>=4){addSpec(k,v);addSpec(cells[2].innerText,cells[3].innerText);return;}
    }else{
      var parts=(row.innerText||'').split(/\\n|:/);
      if(parts.length>=2){k=parts[0];v=parts.slice(1).join(' ');}
    }
    addSpec(k,v);
  });
  document.querySelectorAll('dl').forEach(function(dl){
    var dts=dl.querySelectorAll('dt'),dds=dl.querySelectorAll('dd');
    for(var di=0;di<Math.min(dts.length,dds.length);di++){addSpec(dts[di].innerText,dds[di].innerText);}
  });
  var allLines=pageText.split(/\\r?\\n/).map(clean).filter(Boolean);
  for(var li=0;li<allLines.length;li++){
    if(/^(key attributes|packaging and delivery)$/i.test(allLines[li])){
      var isPkg=/packaging/i.test(allLines[li]);
      var lj=li+1;
      while(lj+1<allLines.length){
        var ak=allLines[lj],av=allLines[lj+1];
        if(/^(at a glance|shipping|alibaba\\.com|other recommendations|service|reviews|supplier|description|previous slide|next slide|packaging and delivery|key attributes)$/i.test(ak))break;
        if(/^(at a glance|shipping|alibaba\\.com|other recommendations|service|reviews|supplier|description)$/i.test(av))break;
        addSpec(ak,av);lj+=2;
        if(isPkg&&lj-li>16)break;
      }
    }
  }
  var weightKg=0,packageSize='',modelNumber='',warranty='';
  for(var si=0;si<specs.length;si++){
    var sl=specs[si].label.toLowerCase(),sv=specs[si].value;
    if(!weightKg&&/(gross\\s*weight|package\\s*weight|weight)/i.test(sl)){
      var wm=sv.match(/(\\d+(?:\\.\\d+)?)\\s*(kg|g|lbs?|lb)\\b/i);
      if(wm){var wv=parseFloat(wm[1]),wu=wm[2].toLowerCase();weightKg=wu==='g'?wv/1000:wu.indexOf('lb')===0?wv*0.4536:wv;weightKg=Math.round(weightKg*100)/100;}
    }
    if(!packageSize&&/(package\\s*size|dimension|carton\\s*size)/i.test(sl))packageSize=sv;
    if(!modelNumber&&/(model\\s*number|model\\s*no|model\\s*code|^model$)/i.test(sl))modelNumber=sv;
    if(!warranty&&/^warranty$/i.test(sl))warranty=sv;
  }
  var variants=[];var seenV={};
  function pushVar(lbl,pr){
    lbl=clean(lbl).replace(/[:：]+$/,'');
    if(!lbl||lbl.length>64||/^[-+0\\d.,\\s]+$/.test(lbl))return;
    var k=lbl.toLowerCase();
    if(seenV[k]||variants.length>=24)return;
    seenV[k]=1;
    var obj={label:lbl};
    if(pr&&isFinite(pr)&&pr>0)obj.priceUsd=pr;
    variants.push(obj);
  }
  document.querySelectorAll('[class*="sku-list"] [class*="prop"], [class*="sku-item"], [class*="sku-attr"], [data-testid*="sku-prop"], [class*="selector-row"]').forEach(function(group){
    var gLabelEl=group.querySelector('[class*="name"], [class*="title"], [class*="label"], dt');
    var gRaw=gLabelEl?clean(gLabelEl.innerText):'';
    var gLabel=gRaw.replace(/[:：].*/,'').trim();
    var gSelected=gRaw.indexOf(':')>-1?clean(gRaw.split(':').slice(1).join(':')):'';
    if(gLabel.length>28)gLabel='';
    if(gLabel&&gSelected&&gSelected.length<=36){pushVar(gLabel+': '+gSelected,0);}
    var items=group.querySelectorAll('button, [class*="value-item"], [class*="sku-value"], [class*="prop-item"], [class*="option-item"], [data-testid*="sku-item"], span[title], img[alt]');
    items.forEach(function(el){
      var row=el.closest('tr, [class*="sku-row"], [class*="price-item"], li')||el.parentElement;
      var rowTxt=row?clean(row.innerText):'';
      var pm=rowTxt.match(/(?:US\\$|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)/i);
      var pr=pm?parseFloat(pm[1].replace(/,/g,'')):0;
      var t=clean(el.getAttribute('title')||el.getAttribute('aria-label')||el.getAttribute('alt')||(el.querySelector('img')&&el.querySelector('img').getAttribute('alt'))||el.innerText);
      t=t.replace(/(?:US\\$|\\$)\\s*[\\d,.]+/gi,'').replace(/[-+]\\s*\\d+\\s*[+]/g,'').trim();
      if(!t||t.length>40||t.toLowerCase()===gLabel.toLowerCase())return;
      pushVar(gLabel?gLabel+': '+t:t,pr);
    });
  });
  if(variants.length===0){
    document.querySelectorAll('[class*="sku-item"] button, [class*="sku-item"] span, [class*="prop-item"], [class*="sku-value"]').forEach(function(el){
      var t=clean(el.getAttribute('title')||el.getAttribute('alt')||el.innerText);
      if(t&&t.length<40)pushVar(t,0);
    });
  }
  return {
    sourceUrl:location.href.split('#')[0],
    supplierName:supplierName,
    rawTitle:rawTitle,
    priceUsd:priceUsd,
    priceTiers:priceTiers,
    soldCount:soldCount,
    supplierSku:supplierSku,
    modelNumber:modelNumber,
    weightKg:weightKg,
    packageSize:packageSize,
    warranty:warranty,
    images:gallery.slice(0,12),
    descriptionImages:descImgs.slice(0,20),
    descriptionText:'',
    specs:specs.slice(0,50),
    variants:variants.slice(0,24)
  };
})`;
}

export function buildBookmarkletHref(portalOrigin: string): string {
  const cleanOrigin = portalOrigin.replace(/\/$/, '');
  const code = `javascript:(function(){try{var data=${buildExtractorSource()}();var json=JSON.stringify(data);var bytes=new TextEncoder().encode(json);var bin='';for(var i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);var hash=encodeURIComponent(btoa(bin));window.open('${cleanOrigin}/admin#alibaba-import='+hash,'_blank');}catch(e){alert('Could not read product details: '+e.message);}})();`;
  return code;
}

// Pure-TypeScript CRC32 & uncompressed ZIP builder (zero dependencies)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function createStoredZip(files: Array<{ name: string; content: string }>): Blob {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const dataBytes = enc.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob(
    [...localParts, ...centralParts, eocd].map((part) => part.slice().buffer as ArrayBuffer),
    { type: 'application/zip' },
  );
}

export function buildExtensionZipBlob(portalOrigin: string): Blob {
  const cleanOrigin = portalOrigin.replace(/\/$/, '');
  const manifest = JSON.stringify(
    {
      manifest_version: 3,
      name: 'Classynt Energy — Alibaba Importer',
      version: '1.1.0',
      description:
        'Import product titles, prices, full specs & attributes, package size/weight, warranty, variants, gallery & description images, and supplier links from Alibaba.',
      permissions: ['activeTab', 'scripting'],
      action: {
        default_popup: 'popup.html',
        default_title: 'Import to Classynt Energy',
      },
    },
    null,
    2,
  );

  const popupHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { width: 300px; margin: 0; padding: 16px; font-family: system-ui, -apple-system, sans-serif; background: #f8f9f8; color: #121417; }
    h1 { font-size: 15px; margin: 0 0 4px; }
    p { font-size: 12px; color: #5c6268; margin: 0 0 12px; line-height: 1.45; }
    button { width: 100%; border: 0; border-radius: 999px; padding: 10px 14px; font-size: 12px; font-weight: 600; cursor: pointer; }
    #send { background: #121417; color: #f8f9f8; }
    #copy { background: #ffffff; color: #121417; border: 1px solid #d5d8d4; margin-top: 8px; }
    #status { margin-top: 10px; font-size: 11px; color: #b87314; min-height: 14px; line-height: 1.4; }
    label { display: block; font-size: 11px; color: #5c6268; margin-bottom: 4px; }
    input { width: 100%; box-sizing: border-box; border: 1px solid #d5d8d4; border-radius: 8px; padding: 7px 9px; font-size: 11px; margin-bottom: 10px; }
  </style>
</head>
<body>
  <h1>Classynt Alibaba Importer v1.1</h1>
  <p>Open any Alibaba product page, scroll down to expand Attributes &amp; Packaging, then click below.</p>
  <label for="portal">Staff Portal URL</label>
  <input id="portal" type="url" value="${cleanOrigin}/admin" />
  <button id="send">Send to Staff Portal Drafts</button>
  <button id="copy">Copy Full Product JSON</button>
  <div id="status"></div>
  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `const extractor = ${buildExtractorSource()};

async function captureFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error('No active browser tab found.');
  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: extractor,
  });
  const payload = results && results[0] && results[0].result;
  if (!payload || !payload.rawTitle) {
    throw new Error('Open a product page on Alibaba first.');
  }
  return payload;
}

function summarize(data) {
  const parts = [
    data.specs ? data.specs.length + ' specs' : '0 specs',
    data.priceTiers && data.priceTiers.length ? data.priceTiers.length + ' tiers' : null,
    data.weightKg ? data.weightKg + ' kg' : null,
    data.packageSize ? data.packageSize : null,
    data.images ? data.images.length + 'g/' + (data.descriptionImages ? data.descriptionImages.length : 0) + 'd imgs' : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

document.getElementById('send').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Reading full product details...';
  try {
    const data = await captureFromActiveTab();
    const portal = document.getElementById('portal').value.trim().replace(/\\/$/, '') || '${cleanOrigin}/admin';
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const encoded = encodeURIComponent(btoa(bin));
    const url = portal + '#alibaba-import=' + encoded;
    if (url.length > 14000) {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      status.textContent = 'Too large for URL — full JSON copied! Paste it into Staff Portal → Importer.';
      chrome.tabs.create({ url: portal });
      return;
    }
    chrome.tabs.create({ url });
    status.textContent = 'Sent (' + summarize(data) + ')! Opening Staff Portal...';
  } catch (err) {
    status.textContent = err.message || 'Could not capture product.';
  }
});

document.getElementById('copy').addEventListener('click', async () => {
  const status = document.getElementById('status');
  try {
    const data = await captureFromActiveTab();
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    status.textContent = 'Copied (' + summarize(data) + ')! Paste into Staff Portal → Importer.';
  } catch (err) {
    status.textContent = err.message || 'Copy failed.';
  }
});`;

  const readme = `Classynt Energy — Alibaba Importer Chrome Extension
=================================================

Install in 30 seconds (Chrome, Edge, Brave, Arc):
1. Unzip this folder somewhere safe (e.g. Documents/classynt-alibaba-extension).
2. Open chrome://extensions in your browser.
3. Turn ON "Developer mode" (top-right toggle).
4. Click "Load unpacked" and select the unzipped folder.
5. Pin the "Classynt Energy — Alibaba Importer" icon to your toolbar.

How to use:
1. Open any product page on Alibaba.com.
2. Scroll down once so lazy-loaded description images appear.
3. Click the extension icon → "Send to Staff Portal Drafts".
4. Review the auto-renamed title, gallery & description images, China → Nigeria logistics cost, profit margin, and supplier link.
5. Save as Draft or Publish Live!
`;

  return createStoredZip([
    { name: 'classynt-alibaba-extension/manifest.json', content: manifest },
    { name: 'classynt-alibaba-extension/popup.html', content: popupHtml },
    { name: 'classynt-alibaba-extension/popup.js', content: popupJs },
    { name: 'classynt-alibaba-extension/README.txt', content: readme },
  ]);
}
