import type { CurrencyCode, Product } from '../types';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

const CONSENT_STORAGE_KEY = 'classynt_cookie_consent_v1';

export type CookieConsent = 'accepted' | 'declined' | null;

export function getCookieConsent(): CookieConsent {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'accepted' || value === 'declined' ? value : null;
  } catch {
    return null;
  }
}

export function setCookieConsent(choice: 'accepted' | 'declined'): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // ignore storage errors
  }
}

let loadedGa4Id = '';
let loadedPixelId = '';

export function initAnalytics(ga4Id: string, pixelId: string, consent: CookieConsent): void {
  if (consent === 'declined') return;

  const cleanGa4 = ga4Id.trim();
  if (cleanGa4 && /^G-[A-Z0-9]+$/i.test(cleanGa4) && loadedGa4Id !== cleanGa4) {
    loadedGa4Id = cleanGa4;
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa4)}`;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', cleanGa4);
  }

  const cleanPixel = pixelId.trim();
  if (cleanPixel && /^\d{6,20}$/.test(cleanPixel) && loadedPixelId !== cleanPixel) {
    loadedPixelId = cleanPixel;
    const fbq = function (...args: unknown[]) {
      (fbq as unknown as { queue: unknown[][] }).queue.push(args);
    } as unknown as {
      (...args: unknown[]): void;
      queue: unknown[][];
      loaded: boolean;
      version: string;
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = '2.0';
    window.fbq = fbq;
    window._fbq = fbq;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
    window.fbq('init', cleanPixel);
    window.fbq('track', 'PageView');
  }
}

export function trackPageView(path: string): void {
  try {
    window.gtag?.('event', 'page_view', { page_path: path });
    window.fbq?.('track', 'PageView');
  } catch {
    // ignore analytics errors
  }
}

export function trackViewContent(product: Product, currency: CurrencyCode): void {
  try {
    window.gtag?.('event', 'view_item', {
      currency,
      value: product.priceNgn,
      items: [{ item_id: product.sku, item_name: product.title, price: product.priceNgn }],
    });
    window.fbq?.('track', 'ViewContent', {
      content_ids: [product.sku],
      content_name: product.title,
      content_type: 'product',
      currency,
      value: product.priceNgn,
    });
  } catch {
    // ignore analytics errors
  }
}

export function trackAddToCart(product: Product, quantity: number, currency: CurrencyCode): void {
  try {
    window.gtag?.('event', 'add_to_cart', {
      currency,
      value: product.priceNgn * quantity,
      items: [{ item_id: product.sku, item_name: product.title, quantity, price: product.priceNgn }],
    });
    window.fbq?.('track', 'AddToCart', {
      content_ids: [product.sku],
      content_name: product.title,
      content_type: 'product',
      currency,
      value: product.priceNgn * quantity,
    });
  } catch {
    // ignore analytics errors
  }
}

export function trackInitiateCheckout(totalValue: number, currency: CurrencyCode, itemCount: number): void {
  try {
    window.gtag?.('event', 'begin_checkout', { currency, value: totalValue });
    window.fbq?.('track', 'InitiateCheckout', {
      currency,
      value: totalValue,
      num_items: itemCount,
    });
  } catch {
    // ignore analytics errors
  }
}

export function trackPurchase(orderRef: string, totalValue: number, currency: CurrencyCode): void {
  try {
    window.gtag?.('event', 'purchase', {
      transaction_id: orderRef,
      currency,
      value: totalValue,
    });
    window.fbq?.('track', 'Purchase', {
      currency,
      value: totalValue,
      order_id: orderRef,
    });
  } catch {
    // ignore analytics errors
  }
}
