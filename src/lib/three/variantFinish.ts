import type { Product, ProductVariant } from '../../types';

export interface FinishPreset {
  id: string;
  label: string;
  swatchHex: string;
  primaryHex: number;
  trimHex: number;
  accentHex: number;
  roughness: number;
  metalness: number;
  panelScale: number;
  variant?: ProductVariant;
}

const DEFAULT_FINISHES: FinishPreset[] = [
  {
    id: 'graphite-amber',
    label: 'Graphite Matte',
    swatchHex: '#252930',
    primaryHex: 0x252930,
    trimHex: 0x9aa2ad,
    accentHex: 0xb87314,
    roughness: 0.42,
    metalness: 0.25,
    panelScale: 1,
  },
  {
    id: 'pearl-white',
    label: 'Pearl White',
    swatchHex: '#eceef0',
    primaryHex: 0xeceef0,
    trimHex: 0x7a808a,
    accentHex: 0xb87314,
    roughness: 0.34,
    metalness: 0.12,
    panelScale: 1,
  },
  {
    id: 'anodized-champagne',
    label: 'Anodized Brass',
    swatchHex: '#b8843b',
    primaryHex: 0x35312c,
    trimHex: 0xc99346,
    accentHex: 0xd99b38,
    roughness: 0.28,
    metalness: 0.72,
    panelScale: 1,
  },
];

function inferFinishFromLabel(label: string, idx: number): Omit<FinishPreset, 'id' | 'label' | 'variant'> {
  const lower = label.toLowerCase();
  const wattageBoost = /(\d+)\s*w/i.exec(lower);
  const watts = wattageBoost ? Number(wattageBoost[1]) : 0;
  const panelScale = watts >= 40 ? 1.16 : watts >= 20 ? 1.08 : 1;

  if (/white|ivory|silver|pearl|cream/i.test(lower)) {
    return {
      swatchHex: '#eaeced',
      primaryHex: 0xeaeced,
      trimHex: 0x6f7682,
      accentHex: 0xb87314,
      roughness: 0.32,
      metalness: 0.14,
      panelScale,
    };
  }
  if (/gold|amber|brass|bronze|champagne|copper/i.test(lower)) {
    return {
      swatchHex: '#c28329',
      primaryHex: 0x2c2823,
      trimHex: 0xc68a32,
      accentHex: 0xdca03d,
      roughness: 0.28,
      metalness: 0.74,
      panelScale,
    };
  }
  if (/blue|navy|ocean|indigo/i.test(lower)) {
    return {
      swatchHex: '#254c78',
      primaryHex: 0x24466d,
      trimHex: 0x9ca5b0,
      accentHex: 0x4ea3d9,
      roughness: 0.38,
      metalness: 0.3,
      panelScale,
    };
  }
  if (/green|olive|forest|sage/i.test(lower)) {
    return {
      swatchHex: '#2f5a46',
      primaryHex: 0x2f5a46,
      trimHex: 0xa4acb5,
      accentHex: 0xd48d2a,
      roughness: 0.44,
      metalness: 0.2,
      panelScale,
    };
  }
  if (/grey|gray|titanium|slate|steel/i.test(lower)) {
    return {
      swatchHex: '#59616d',
      primaryHex: 0x59616d,
      trimHex: 0xc2c8cf,
      accentHex: 0xb87314,
      roughness: 0.3,
      metalness: 0.58,
      panelScale,
    };
  }

  const fallback = DEFAULT_FINISHES[idx % DEFAULT_FINISHES.length];
  return {
    swatchHex: fallback.swatchHex,
    primaryHex: fallback.primaryHex,
    trimHex: fallback.trimHex,
    accentHex: fallback.accentHex,
    roughness: fallback.roughness,
    metalness: fallback.metalness,
    panelScale,
  };
}

export function getProductFinishes(product: Product): FinishPreset[] {
  if (product.variants && product.variants.length > 0) {
    return product.variants.map((variant, idx) => ({
      id: variant.id,
      label: variant.label,
      variant,
      ...inferFinishFromLabel(variant.label, idx),
    }));
  }

  // Category-tailored default showroom finishes when product has no custom variants
  if (product.category === 'solar_fans') {
    return [DEFAULT_FINISHES[1], DEFAULT_FINISHES[0], DEFAULT_FINISHES[2]];
  }
  if (product.category === 'lighting') {
    return [DEFAULT_FINISHES[2], DEFAULT_FINISHES[0], DEFAULT_FINISHES[1]];
  }
  return DEFAULT_FINISHES;
}
