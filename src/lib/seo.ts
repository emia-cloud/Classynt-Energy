import type { CurrencyCode, Product, StoreSettings } from '../types';
import { formatMoney } from './format';

function setMeta(selector: string, attr: string, value: string) {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    if (selector.includes('property=')) {
      const prop = selector.match(/property="([^"]+)"/)?.[1];
      if (prop) el.setAttribute('property', prop);
    } else if (selector.includes('name=')) {
      const name = selector.match(/name="([^"]+)"/)?.[1];
      if (name) el.setAttribute('name', name);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

export function updateDocumentSeo(options: {
  title: string;
  description: string;
  product?: Product;
  currency?: CurrencyCode;
  settings?: StoreSettings;
}) {
  document.title = options.title;
  setMeta('meta[name="description"]', 'content', options.description);
  setMeta('meta[property="og:title"]', 'content', options.title);
  setMeta('meta[property="og:description"]', 'content', options.description);

  const scriptId = 'classynt-product-jsonld';
  const existing = document.getElementById(scriptId);
  if (existing) existing.remove();

  if (options.product && options.settings && options.currency) {
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    const priceLabel = formatMoney(
      options.product.priceNgn,
      options.currency,
      options.settings.ngnToGhsRate,
    );
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: options.product.title,
      description: options.product.shortTagline || options.product.description,
      sku: options.product.sku,
      brand: {
        '@type': 'Brand',
        name: options.settings.brandName,
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'NGN',
        price: options.product.priceNgn,
        availability:
          options.product.stockQuantity > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        url: window.location.href,
        description: priceLabel,
      },
    }).replace(/</g, '\\u003c');
    document.head.appendChild(script);
  }
}
