import type {
  CurrencyCode,
  FulfillmentStatus,
  PaymentStatus,
  ProductCategory,
} from '../types';

export const CATEGORY_LABELS: Record<'all' | ProductCategory, string> = {
  all: 'All Essentials',
  solar_fans: 'Solar Fans',
  routers: '4G Routers',
  speakers: 'Speakers',
  lighting: 'Lighting',
};

export const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> = [
  { value: 'solar_fans', label: 'Solar Fans' },
  { value: 'routers', label: '4G Routers' },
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
};

export function convertFromNgn(amountNgn: number, currency: CurrencyCode, ngnToGhsRate: number): number {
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

export function getStatusTextColor(status: FulfillmentStatus): string {
  switch (status) {
    case 'delivered':
      return 'text-[#15803D]';
    case 'dispatched':
      return 'text-[#1D4ED8]';
    case 'processing':
      return 'text-[#B45309]';
    case 'cancelled':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#5C6268]';
  }
}

export function getPaymentTextColor(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'text-[#15803D]';
    case 'failed':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#B45309]';
  }
}
