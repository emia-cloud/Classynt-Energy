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
  freightUsdPerKg: 9,
  flatLogisticsNgn: 18000,
  customsBufferPercent: 8,
  markupPercent: 45,
  roundToNearestNgn: 500,
  compareAtMarkupPercent: 18,
  defaultCategory: 'lighting',
  defaultStockQuantity: 10,
  defaultLeadTimeNote: 'Estimated delivery: 7–15 business days via our China → Nigeria logistics network.',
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

  const intlFreightNgn =
    params.flatLogisticsNgnOverride !== undefined && params.flatLogisticsNgnOverride > 0
      ? Math.round(params.flatLogisticsNgnOverride)
      : rules.freightMode === 'per_kg'
        ? Math.round(Math.max(0.2, weightKg) * Math.max(0, rules.freightUsdPerKg) * rate)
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
    customsBufferNgn,
    logisticsTotalNgn,
    landedCostNgn,
    suggestedPriceNgn,
    compareAtPriceNgn,
    estimatedProfitNgn,
    profitMarginPercent,
  };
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

export function normalizeRawImport(input: Record<string, unknown>): AlibabaRawImport | null {
  const rawTitle = String(input.rawTitle ?? input.title ?? '').trim();
  const sourceUrl = String(input.sourceUrl ?? input.url ?? '').trim();
  if (!rawTitle) return null;

  const parsedPrice = Number(input.priceUsd ?? input.price ?? 0);
  const parsedWeight = Number(input.weightKg ?? input.weight ?? 0);
  const specs = Array.isArray(input.specs)
    ? (input.specs as Array<Record<string, unknown>>)
        .map((s) => ({
          label: String(s.label ?? s.key ?? '').trim(),
          value: String(s.value ?? '').trim(),
        }))
        .filter((s) => s.label && s.value)
        .slice(0, 20)
    : [];

  const variants = Array.isArray(input.variants)
    ? (input.variants as Array<Record<string, unknown>>)
        .map((v) => ({
          label: String(v.label ?? v.name ?? '').trim(),
          priceUsd: Number.isFinite(Number(v.priceUsd)) ? Number(v.priceUsd) : undefined,
        }))
        .filter((v) => v.label)
        .slice(0, 20)
    : [];

  return {
    id: `imp-${safeUuid().slice(0, 8)}`,
    sourceUrl: sourceUrl && isSafeMediaUrl(sourceUrl) ? sourceUrl : '',
    supplierName: String(input.supplierName ?? input.supplier ?? '').trim() || undefined,
    rawTitle,
    priceUsd: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : undefined,
    supplierSku: String(input.supplierSku ?? input.sku ?? '').trim() || undefined,
    weightKg: Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : undefined,
    images: cleanMediaUrls(input.images ?? input.galleryUrls ?? []),
    descriptionImages: cleanMediaUrls(input.descriptionImages ?? input.descImages ?? []),
    descriptionText: String(input.descriptionText ?? input.description ?? '').trim(),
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

export function parsePastedImportJson(raw: string): AlibabaRawImport | null {
  try {
    const parsed = JSON.parse(raw.trim()) as Record<string, unknown>;
    return normalizeRawImport(parsed);
  } catch {
    return null;
  }
}

/**
 * Generates the shared DOM extractor script used by both the Chrome Extension and Bookmarklet.
 */
function buildExtractorSource(): string {
  return `(function(){
  function normUrl(u){if(!u)return '';u=u.trim();if(u.indexOf('//')===0)u='https:'+u;u=u.replace(/_\\d{2,3}x\\d{2,3}(?:q\\d+)?\\.(jpg|jpeg|png|webp)(\\?.*)?$/i,'.$1');return u;}
  function isGoodImg(u){if(!u||!/^https?:\\/\\//i.test(u))return false;if(/(logo|icon|badge|avatar|sprite|payment|1x1|svg|gif$)/i.test(u))return false;return true;}
  var titleEl=document.querySelector('h1, .module_title h1, .product-title-container h1, [data-testid="product-title"]');
  var rawTitle=titleEl?titleEl.innerText.trim():(document.title||'').replace(/\\s*[-|].*Alibaba.*/i,'').trim();
  var priceMatch=document.body.innerText.match(/(?:US\\$|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)/);
  var priceUsd=priceMatch?parseFloat(priceMatch[1].replace(/,/g,'')):0;
  var supplierEl=document.querySelector('.company-name, .company-name-container a, [class*="company-name"] a, [data-testid="company-name"]');
  var supplierName=supplierEl?supplierEl.innerText.trim():'';
  var skuMatch=location.pathname.match(/(\\d{8,16})\\.html/);
  var supplierSku=skuMatch?skuMatch[1]:'';
  var gallery=[];var seenG={};
  document.querySelectorAll('.main-image-container img, .detail-gallery-turn-wrapper img, [class*="module_productImage"] img, [class*="image-view"] img, [class*="slider"] img').forEach(function(img){
    var u=normUrl(img.getAttribute('data-src')||img.currentSrc||img.src);
    if(isGoodImg(u)&&!seenG[u]){seenG[u]=1;gallery.push(u);}
  });
  var descImgs=[];var seenD={};
  var descContainers=document.querySelectorAll('#J-rich-text-description, .richtext-detail, .detail-decorate-json-renderer-container, [data-module="detailDescription"], [class*="description"], [id*="description"]');
  descContainers.forEach(function(box){
    box.querySelectorAll('img').forEach(function(img){
      var u=normUrl(img.getAttribute('data-src')||img.getAttribute('data-lazy-src')||img.currentSrc||img.src);
      if(isGoodImg(u)&&!seenD[u]&&!seenG[u]){seenD[u]=1;descImgs.push(u);}
    });
  });
  if(gallery.length===0){
    document.querySelectorAll('meta[property="og:image"]').forEach(function(m){var u=normUrl(m.content);if(isGoodImg(u)&&!seenG[u]){seenG[u]=1;gallery.push(u);}});
  }
  var specs=[];var seenS={};
  document.querySelectorAll('.attribute-item, [class*="attr-item"], [class*="specification"] tr, [class*="do-entry-item"]').forEach(function(row){
    var k='',v='';
    var cells=row.querySelectorAll('td, th, .left, .right, [class*="key"], [class*="value"], .do-entry-item-val');
    if(cells.length>=2){k=cells[0].innerText.trim();v=cells[1].innerText.trim();}
    else{var parts=(row.innerText||'').split(/[:\\n]/);if(parts.length>=2){k=parts[0].trim();v=parts.slice(1).join(' ').trim();}}
    if(k&&v&&k.length<50&&v.length<120&&!seenS[k]){seenS[k]=1;specs.push({label:k,value:v});}
  });
  var weightKg=0;
  for(var i=0;i<specs.length;i++){
    if(/weight/i.test(specs[i].label)){
      var wm=specs[i].value.match(/(\\d+(?:\\.\\d+)?)\\s*(kg|g)/i);
      if(wm){weightKg=wm[2].toLowerCase()==='g'?parseFloat(wm[1])/1000:parseFloat(wm[1]);break;}
    }
  }
  var variants=[];var seenV={};
  document.querySelectorAll('[class*="sku-item"] button, [class*="sku-item"] span, [class*="prop-item"]').forEach(function(el){
    var t=(el.innerText||'').trim();
    if(t&&t.length<40&&!seenV[t]){seenV[t]=1;variants.push({label:t});}
  });
  return {
    sourceUrl:location.href.split('#')[0],
    supplierName:supplierName,
    rawTitle:rawTitle,
    priceUsd:priceUsd,
    supplierSku:supplierSku,
    weightKg:weightKg,
    images:gallery.slice(0,12),
    descriptionImages:descImgs.slice(0,20),
    descriptionText:'',
    specs:specs.slice(0,18),
    variants:variants.slice(0,12)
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
      version: '1.0.0',
      description:
        'Import product titles, gallery photos, description images, specs, prices, and supplier links from Alibaba straight to your Classynt Energy Staff Portal.',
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
    body { width: 290px; margin: 0; padding: 16px; font-family: system-ui, -apple-system, sans-serif; background: #f8f9f8; color: #121417; }
    h1 { font-size: 15px; margin: 0 0 4px; }
    p { font-size: 12px; color: #5c6268; margin: 0 0 12px; line-height: 1.45; }
    button { width: 100%; border: 0; border-radius: 999px; padding: 10px 14px; font-size: 12px; font-weight: 600; cursor: pointer; }
    #send { background: #121417; color: #f8f9f8; }
    #copy { background: #ffffff; color: #121417; border: 1px solid #d5d8d4; margin-top: 8px; }
    #status { margin-top: 10px; font-size: 11px; color: #b87314; min-height: 14px; }
    label { display: block; font-size: 11px; color: #5c6268; margin-bottom: 4px; }
    input { width: 100%; box-sizing: border-box; border: 1px solid #d5d8d4; border-radius: 8px; padding: 7px 9px; font-size: 11px; margin-bottom: 10px; }
  </style>
</head>
<body>
  <h1>Classynt Alibaba Importer</h1>
  <p>Open any Alibaba product page, then click below to send it to your Staff Portal as a Draft.</p>
  <label for="portal">Staff Portal URL</label>
  <input id="portal" type="url" value="${cleanOrigin}/admin" />
  <button id="send">Send to Staff Portal Drafts</button>
  <button id="copy">Copy Product JSON</button>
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

document.getElementById('send').addEventListener('click', async () => {
  const status = document.getElementById('status');
  status.textContent = 'Reading product page...';
  try {
    const data = await captureFromActiveTab();
    const portal = document.getElementById('portal').value.trim().replace(/\\/$/, '') || '${cleanOrigin}/admin';
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const encoded = encodeURIComponent(btoa(bin));
    chrome.tabs.create({ url: portal + '#alibaba-import=' + encoded });
    status.textContent = 'Sent! Opening your Staff Portal...';
  } catch (err) {
    status.textContent = err.message || 'Could not capture product.';
  }
});

document.getElementById('copy').addEventListener('click', async () => {
  const status = document.getElementById('status');
  try {
    const data = await captureFromActiveTab();
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    status.textContent = 'Copied! Paste into Staff Portal → Importer.';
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
