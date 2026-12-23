import type {
  CurrencyCode,
  FulfillmentStatus,
  PaymentStatus,
  ProductCategory,
  RefundStatus,
} from '../types';

export const CATEGORY_LABELS: Record<'all' | ProductCategory, string> = {
  all: 'All Essentials',
  solar_fans: 'Solar Fans',
  routers: '4G Routers',
  power_banks: 'Solar Power Banks',
  speakers: 'Speakers',
  lighting: 'Lighting',
};

export const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> = [
  { value: 'solar_fans', label: 'Solar Fans' },
  { value: 'routers', label: '4G Routers' },
  { value: 'power_banks', label: 'Solar Power Banks' },
  { value: 'speakers', label: 'Speakers' },
  { value: 'lighting', label: 'Lighting' },
];

export const FULFILLMENT_LABELS: Record<FulfillmentStatus, string> = {
  awaiting_payment: 'Awaiting payment',
  processing: 'Preparing dispatch',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

export const REFUND_LABELS: Record<RefundStatus, string> = {
  none: 'None',
  requested: 'Refund requested',
  partial: 'Partially refunded',
  refunded: 'Refunded',
};

export function convertFromNgn(
  amountNgn: number,
  currency: CurrencyCode,
  ngnToGhsRate: number,
): number {
  if (currency === 'GHS') {
    return Math.round(amountNgn * ngnToGhsRate * 100) / 100;
  }
  return Math.round(amountNgn);
}

export function formatMoney(
  amountNgn: number,
  currency: CurrencyCode,
  ngnToGhsRate: number,
): string {
  const converted = convertFromNgn(amountNgn, currency, ngnToGhsRate);
  if (currency === 'GHS') {
    return `GH₵${converted.toLocaleString('en-GH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `₦${converted.toLocaleString('en-NG', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatRawCurrency(amount: number, currency: CurrencyCode): string {
  if (currency === 'GHS') {
    return `GH₵${Number(amount).toLocaleString('en-GH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `₦${Math.round(Number(amount)).toLocaleString('en-NG')}`;
}

export function getDiscountPercent(priceNgn: number, compareAtPriceNgn: number | null): number | null {
  if (!compareAtPriceNgn || compareAtPriceNgn <= priceNgn || compareAtPriceNgn <= 0) return null;
  return Math.round(((compareAtPriceNgn - priceNgn) / compareAtPriceNgn) * 100);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (/^data:image\/(png|jpeg|jpg|pjpeg|jfif|webp|avif|gif|bmp|svg\+xml)[;,]/i.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeModel3dUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^data:(model\/gltf-binary|model\/gltf\+json|application\/octet-stream)[;,]/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getStatusTextColor(status: FulfillmentStatus): string {
  switch (status) {
    case 'delivered':
      return 'text-[#15803D] dark:text-[#4ADE80]';
    case 'dispatched':
      return 'text-[#1D4ED8] dark:text-[#60A5FA]';
    case 'processing':
      return 'text-[#B45309] dark:text-[#FBBF24]';
    case 'cancelled':
      return 'text-[#B91C1C] dark:text-[#F87171]';
    default:
      return 'text-muted';
  }
}

export function getPaymentTextColor(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'text-[#15803D] dark:text-[#4ADE80]';
    case 'failed':
      return 'text-[#B91C1C] dark:text-[#F87171]';
    case 'refunded':
      return 'text-[#7C3AED] dark:text-[#C4B5FD]';
    default:
      return 'text-[#B45309] dark:text-[#FBBF24]';
  }
}

export function safeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 6)}`;
}


export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): void {
  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '');
    const safe = str.replace(/"/g, '""');
    // Prevent CSV formula injection
    const prefixed = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
    return `"${prefixed}"`;
  };

  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
