import { Suspense, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Box, Check, Copy, ExternalLink, Eye, EyeOff, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  Product,
  ProductCategory,
  ProductSpec,
  ProductSupplierInfo,
  ProductVariant,
} from '../../types';
import {
  CATEGORY_OPTIONS,
  formatRawCurrency,
  isSafeExternalUrl,
  isSafeMediaUrl,
  isSafeModel3dUrl,
  safeUuid,
  slugify,
} from '../../lib/format';
import {
  GIGL_AIR_FREIGHT_RATES,
  calculateLandedCostAndPrice,
  loadImportRules,
} from '../../lib/alibabaImporter';
import {
  saveProduct,
  saveProductSupplier,
  uploadProductImage,
  uploadProductModel3d,
} from '../../lib/dataService';
import { ProductImage } from '../ProductImage';
import { SectionErrorBoundary } from '../ErrorBoundary';
import { lazyWithRetry } from '../../lib/lazyWithRetry';

const Product3DViewer = lazyWithRetry(() =>
  import('../showroom/Product3DViewer').then((m) => ({ default: m.Product3DViewer })),
);

const SUPABASE_3D_SQL_FIX = `ALTER TABLE public.products ADD COLUMN IF NOT EXISTS model_3d_url text NOT NULL DEFAULT '';
UPDATE storage.buckets
SET file_size_limit = 26214400,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','model/gltf-binary','model/gltf+json','application/octet-stream']::text[]
WHERE id = 'product-images';
NOTIFY pgrst, 'reload schema';`;

const STANDALONE_DESC_IMG_RE =
  /^(\/[^\s]+|https?:\/\/[^\s]+\.(?:png|jpe?g|jfif|bmp|webp|gif|avif)(?:\?[^\s]*)?)$/i;
const MARKDOWN_DESC_IMG_RE = /^!\[[^\]]*\]\(([^)\s]+)\)$/;

function splitDescriptionAndImages(raw: string): { text: string; images: string[] } {
  const lines = (raw || '').split(/\r?\n/);
  const textLines: string[] = [];
  const images: string[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const md = trimmed.match(MARKDOWN_DESC_IMG_RE);
    if (md && isSafeMediaUrl(md[1].trim())) {
      images.push(md[1].trim());
      continue;
    }
    if (STANDALONE_DESC_IMG_RE.test(trimmed) && isSafeMediaUrl(trimmed)) {
      images.push(trimmed);
      continue;
    }
    textLines.push(rawLine);
  }
  return {
    text: textLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    images: Array.from(new Set(images)),
  };
}

interface ProductEditorDrawerProps {
  product: Product | null;
  supplierInfo?: ProductSupplierInfo | null;
  onClose: () => void;
  onSaved: (product: Product, supplier?: ProductSupplierInfo) => void;
  onDelete?: (productId: string) => Promise<void>;
}

export function ProductEditorDrawer({
  product,
  supplierInfo,
  onClose,
  onSaved,
  onDelete,
}: ProductEditorDrawerProps) {
  const isNew = !product;
  const [title, setTitle] = useState(product?.title ?? '');
  const [sku, setSku] = useState(product?.sku ?? 'CE-NEW-01');
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'solar_fans');
  const [shortTagline, setShortTagline] = useState(product?.shortTagline ?? '');
  const initialDesc = useMemo(
    () => splitDescriptionAndImages(product?.description ?? ''),
    [product?.id],
  );
  const [description, setDescription] = useState(initialDesc.text);
  const [descImages, setDescImages] = useState<string[]>(initialDesc.images);
  const [newDescImageUrl, setNewDescImageUrl] = useState('');
  const [uploadingDescImage, setUploadingDescImage] = useState(false);
  const [priceNgn, setPriceNgn] = useState(String(product?.priceNgn ?? 0));
  const [compareAtPriceNgn, setCompareAtPriceNgn] = useState(
    product?.compareAtPriceNgn ? String(product.compareAtPriceNgn) : '',
  );
  const [stockQuantity, setStockQuantity] = useState(String(product?.stockQuantity ?? 10));
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [active, setActive] = useState(product?.active ?? true);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    product?.galleryUrls?.length
      ? product.galleryUrls
      : product?.imageUrl
        ? [product.imageUrl]
        : [],
  );
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [model3dUrl, setModel3dUrl] = useState(product?.model3dUrl ?? '');
  const [model3dFileLabel, setModel3dFileLabel] = useState<string | null>(null);
  const [model3dError, setModel3dError] = useState<string | null>(null);
  const [previewModel3dOpen, setPreviewModel3dOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [uploadingModel3d, setUploadingModel3d] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>(product?.variants ?? []);
  const [specs, setSpecs] = useState<ProductSpec[]>(
    product?.specs?.length ? product.specs : [{ label: 'Warranty', value: '12 months' }],
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Staff-only supplier & China -> Nigeria logistics tracking
  const [importRules] = useState(() => loadImportRules());
  const [supplierUrl, setSupplierUrl] = useState(supplierInfo?.supplierUrl ?? '');
  const [supplierName, setSupplierName] = useState(supplierInfo?.supplierName ?? '');
  const [supplierSku, setSupplierSku] = useState(supplierInfo?.supplierSku ?? '');
  const [costUsd, setCostUsd] = useState(supplierInfo?.costUsd ? String(supplierInfo.costUsd) : '');
  const [weightKg, setWeightKg] = useState(supplierInfo?.weightKg ? String(supplierInfo.weightKg) : '');
  const [chinaShippingUsd, setChinaShippingUsd] = useState(
    supplierInfo?.chinaShippingUsd !== undefined
      ? String(supplierInfo.chinaShippingUsd)
      : String(importRules.chinaDomesticShippingUsd ?? 2),
  );
  const [freightItemType, setFreightItemType] = useState<'normal' | 'sensitive'>(
    importRules.freightItemType ?? 'sensitive',
  );
  const [includeVatAndIns, setIncludeVatAndIns] = useState(true);
  const [usdRate, setUsdRate] = useState(String(importRules.usdToNgnRate || 1600));
  const [logisticsCostNgn, setLogisticsCostNgn] = useState(
    supplierInfo?.logisticsCostNgn ? String(supplierInfo.logisticsCostNgn) : '',
  );
  const [supplierNotes, setSupplierNotes] = useState(supplierInfo?.supplierNotes ?? '');

  const livePricing = useMemo(() => {
    const parsedUsdRate = Math.max(1, Number(usdRate) || 1600);
    const parsedCostUsd = Math.max(0, Number(costUsd) || 0);
    const parsedWeightKg = Math.max(0, Number(weightKg) || 0);
    const parsedChinaUsd = Math.max(0, Number(chinaShippingUsd) || 0);
    const breakdown = calculateLandedCostAndPrice(
      {
        costUsd: parsedCostUsd,
        weightKg: parsedWeightKg,
        chinaShippingUsdOverride: parsedChinaUsd,
        itemTypeOverride: freightItemType,
        vatPercentOverride: includeVatAndIns ? GIGL_AIR_FREIGHT_RATES.vatAndInsurancePercent : 0,
      },
      {
        ...importRules,
        usdToNgnRate: parsedUsdRate,
        freightMode: 'per_kg',
        freightItemType,
      },
    );
    const currentPrice = Math.max(0, Number(priceNgn) || 0);
    const profitNgn = currentPrice - breakdown.landedCostNgn;
    const marginPct = currentPrice > 0 ? Math.round((profitNgn / currentPrice) * 1000) / 10 : 0;
    return {
      breakdown,
      currentPrice,
      profitNgn,
      marginPct,
      hasInputs: parsedCostUsd > 0 || parsedWeightKg > 0,
    };
  }, [costUsd, weightKg, chinaShippingUsd, freightItemType, includeVatAndIns, usdRate, priceNgn, importRules]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>, addToGallery = false) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(jpe?g|jfif|png|webp|avif)$/i.test(file.name)) {
      setError('Please select a valid JPG, PNG, WebP, or AVIF image file.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const url = await uploadProductImage(file);
      if (addToGallery) {
        setGalleryUrls((prev) => [...prev, url]);
        if (!imageUrl) setImageUrl(url);
      } else {
        setImageUrl(url);
        setGalleryUrls((prev) => (prev.includes(url) ? prev : [url, ...prev]));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleModel3dFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    setError(null);
    setModel3dError(null);
    setUploadingModel3d(true);
    try {
      const url = await uploadProductModel3d(file);
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setModel3dUrl(url);
      setModel3dFileLabel(`${file.name} (${sizeMb} MB)`);
      setPreviewModel3dOpen(true);
    } catch (err) {
      setModel3dError(err instanceof Error ? err.message : '3D model upload failed.');
    } finally {
      setUploadingModel3d(false);
    }
  };

  const handleCopySqlFix = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_3D_SQL_FIX);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = newGalleryUrl.trim();
    if (!trimmed) return;
    if (!isSafeMediaUrl(trimmed)) {
      setError('Gallery image URL must start with https:// or /.');
      return;
    }
    setError(null);
    setGalleryUrls((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    if (!imageUrl) setImageUrl(trimmed);
    setNewGalleryUrl('');
  };

  const handleSpecChange = (index: number, field: 'label' | 'value', val: string) => {
    setSpecs((prev) => prev.map((spec, i) => (i === index ? { ...spec, [field]: val } : spec)));
  };

  const handleVariantChange = (
    index: number,
    field: keyof ProductVariant,
    val: string | number,
  ) => {
    setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, [field]: val } : v)));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(priceNgn);
    const parsedCompare = compareAtPriceNgn.trim() ? Number(compareAtPriceNgn) : null;
    const parsedStock = Number(stockQuantity);

    if (!title.trim() || !sku.trim()) {
      setError('Product title and SKU are required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Enter a valid price in NGN.');
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setError('Enter a valid stock count.');
      return;
    }
    if (imageUrl.trim() && !imageUrl.startsWith('data:image/') && !isSafeMediaUrl(imageUrl.trim())) {
      setError('Image URL must start with https:// or /.');
      return;
    }
    if (model3dUrl.trim() && !isSafeModel3dUrl(model3dUrl.trim())) {
      setError('3D model URL must start with https:// or / (or upload a .glb file).');
      return;
    }

    const finalMain = imageUrl.trim() || galleryUrls[0] || '';
    const finalGallery = finalMain
      ? [finalMain, ...galleryUrls.filter((u) => u !== finalMain)]
      : galleryUrls;
    const descImgLines = descImages
      .filter((u) => u.trim() && (u.startsWith('data:image/') || isSafeMediaUrl(u.trim())))
      .map((u) => `![${title.trim() || 'Product'} detail](${u.trim()})`);
    const finalDescription = [description.trim(), ...descImgLines].filter(Boolean).join('\n\n');

    setSaving(true);
    try {
      const saved = await saveProduct({
        id: product?.id,
        title: title.trim(),
        sku: sku.trim().toUpperCase(),
        slug: slug.trim() || slugify(title),
        category,
        shortTagline: shortTagline.trim(),
        description: finalDescription,
        specs: specs.filter((s) => s.label.trim() && s.value.trim()),
        priceNgn: parsedPrice,
        compareAtPriceNgn: parsedCompare && parsedCompare > 0 ? parsedCompare : null,
        stockQuantity: Math.floor(parsedStock),
        featured,
        active,
        imageUrl: finalMain,
        galleryUrls: finalGallery,
        variants: variants.filter((v) => v.label.trim()),
        model3dUrl: model3dUrl.trim(),
        imagePosition: product?.imagePosition,
      });
      let savedSupplier: ProductSupplierInfo | undefined;
      if (
        supplierUrl.trim() ||
        supplierName.trim() ||
        supplierSku.trim() ||
        costUsd.trim() ||
        weightKg.trim() ||
        logisticsCostNgn.trim() ||
        supplierNotes.trim()
      ) {
        const computedLogistics =
          Number(logisticsCostNgn) > 0
            ? Number(logisticsCostNgn)
            : livePricing.hasInputs
              ? livePricing.breakdown.logisticsTotalNgn
              : 0;
        savedSupplier = await saveProductSupplier({
          productId: saved.id,
          supplierUrl,
          supplierName,
          supplierSku,
          costUsd: Number(costUsd) || 0,
          weightKg: Number(weightKg) || 0,
          chinaShippingUsd: Number(chinaShippingUsd) || 0,
          logisticsCostNgn: computedLogistics,
          supplierNotes,
        });
      }
      onSaved(saved, savedSupplier);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const previewProduct = useMemo<Product>(
    () => ({
      id: product?.id ?? 'preview-draft',
      slug: product?.slug ?? 'preview',
      sku: product?.sku ?? 'PREVIEW',
      title: product?.title ?? '3D Preview',
      shortTagline: '',
      category,
      description: '',
      specs: [],
      priceNgn: product?.priceNgn ?? 0,
      compareAtPriceNgn: null,
      stockQuantity: 1,
      featured: false,
      active: true,
      imageUrl: product?.imageUrl ?? '',
      galleryUrls: product?.galleryUrls ?? [],
      variants: [],
      model3dUrl: model3dUrl.trim(),
      createdAt: '',
      updatedAt: '',
    }),
    [product?.id, product?.slug, product?.sku, product?.title, product?.priceNgn, product?.imageUrl, product?.galleryUrls, category, model3dUrl],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Add product' : `Edit ${product.title}`}
    >
      <div className="fixed inset-0 bg-black/45 backdrop-blur-xs" onClick={onClose} aria-hidden="true" />
      <aside className="relative flex h-full w-full max-w-2xl flex-col bg-surface text-ink shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-ink">
            {isNew ? 'Add Product' : 'Edit Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary hover:bg-well cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {error && (
              <div className="space-y-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
                <p className="whitespace-pre-line">{error}</p>
                {/model_3d_url|product-images|bucket|mime/i.test(error) && (
                  <button
                    type="button"
                    onClick={() => void handleCopySqlFix()}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#FCA5A5] bg-surface px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                  >
                    {copiedSql ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedSql ? 'SQL Copied' : 'Copy Supabase SQL Fix'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Main Image */}
            <div className="flex items-center gap-4">
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-line bg-well">
                <ProductImage src={imageUrl} alt={title || 'Preview'} className="h-full w-full" />
              </div>
              <div className="flex-1 space-y-2">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload cover image'}</span>
                  <input
                    type="file"
                    accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif"
                    onChange={(e) => void handleFileChange(e, false)}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste cover image URL (https://...)"
                  className="min-h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            {/* Multi-Image Gallery */}
            <div className="rounded-2xl border border-line bg-well p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  Product Gallery ({galleryUrls.length} images)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-accent hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload extra photo</span>
                  <input
                    type="file"
                    accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif"
                    onChange={(e) => void handleFileChange(e, true)}
                    className="hidden"
                  />
                </label>
              </div>
              {galleryUrls.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {galleryUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className={`group relative h-16 w-16 overflow-hidden rounded-xl border-2 ${
                        url === imageUrl ? 'border-accent' : 'border-line'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setImageUrl(url)}
                        title="Set as cover image"
                        className="h-full w-full cursor-pointer"
                      >
                        <ProductImage src={url} alt={`Gallery ${idx + 1}`} className="h-full w-full" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove image"
                        className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white opacity-90 hover:bg-rose-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="Paste another image URL (https://...)"
                  className="min-h-[36px] flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Optional 3D Product Model (.glb / .gltf) */}
            <div className="rounded-2xl border border-line bg-well p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-accent" />
                  <span className="text-xs font-semibold text-ink">
                    3D Product Model (Optional .glb)
                  </span>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-accent hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingModel3d ? 'Uploading 3D...' : 'Upload .glb / .gltf'}</span>
                  <input
                    type="file"
                    accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                    disabled={uploadingModel3d}
                    onChange={(e) => void handleModel3dFileChange(e)}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Leave blank to use {product ? 'this category’s' : 'the category’s'} interactive 3D solar hardware automatically, or upload/link a custom .glb (supports Meshopt &amp; Draco compression from{' '}
                <a
                  href="https://gltf.report"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent underline underline-offset-2"
                >
                  gltf.report
                </a>
                ).
              </p>

              {/* Honest attachment status badge */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {model3dUrl.trim() ? (
                  <span className="font-medium text-[#15803D] dark:text-[#4ADE80]">
                    {model3dUrl.startsWith('data:')
                      ? `Local preview binary ready${model3dFileLabel ? `: ${model3dFileLabel}` : ''}`
                      : `Custom 3D URL attached${model3dFileLabel ? `: ${model3dFileLabel}` : ''}`}
                  </span>
                ) : (
                  <span className="text-muted">Using automatic category 3D model</span>
                )}
                {model3dUrl.trim() && isSafeExternalUrl(model3dUrl.trim()) && (
                  <a
                    href={model3dUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink hover:underline"
                  >
                    <span>Open file</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {model3dError && (
                <div className="mt-2.5 space-y-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11px] leading-relaxed text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
                  <p className="whitespace-pre-line">{model3dError}</p>
                  <button
                    type="button"
                    onClick={() => void handleCopySqlFix()}
                    className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-[#FCA5A5] bg-surface px-2.5 text-[11px] font-medium text-ink hover:border-ink cursor-pointer"
                  >
                    {copiedSql ? <Check className="h-3 w-3 text-[#15803D]" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedSql ? 'SQL Copied' : 'Copy Supabase SQL Fix'}</span>
                  </button>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={model3dUrl.startsWith('data:') ? '[Local preview .glb attached]' : model3dUrl}
                  onChange={(e) => {
                    setModel3dUrl(e.target.value);
                    setModel3dFileLabel(null);
                    setModel3dError(null);
                  }}
                  readOnly={model3dUrl.startsWith('data:')}
                  placeholder="Optional https://.../hardware.glb URL"
                  className="min-h-[36px] min-w-[180px] flex-1 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink"
                />
                {model3dUrl.trim() && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewModel3dOpen((prev) => !prev)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                    >
                      {previewModel3dOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{previewModel3dOpen ? 'Hide Preview' : 'Preview 3D'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModel3dUrl('');
                        setModel3dFileLabel(null);
                        setModel3dError(null);
                        setPreviewModel3dOpen(false);
                      }}
                      className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>

              {previewModel3dOpen && model3dUrl.trim() && (
                <div className="mt-3">
                  <SectionErrorBoundary
                    title="3D preview failed"
                    description="Could not display this 3D file in the editor. Check that the URL is accessible and the .glb file is valid."
                    resetKey={model3dUrl}
                    className="h-[340px]"
                  >
                    <Suspense
                      fallback={
                        <div className="flex h-[340px] items-center justify-center rounded-2xl border border-line bg-surface text-xs text-muted">
                          Loading 3D preview...
                        </div>
                      }
                    >
                      <Product3DViewer product={previewProduct} />
                    </Suspense>
                  </SectionErrorBoundary>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary">Product title</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (isNew) setSlug(slugify(e.target.value));
                  }}
                  placeholder="SolarBreeze 18″ Stand Fan"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">SKU</label>
                <input
                  required
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm uppercase text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none cursor-pointer"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">Base Price (NGN)</label>
                <input
                  required
                  type="number"
                  min={0}
                  step="1"
                  value={priceNgn}
                  onChange={(e) => setPriceNgn(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink tabular-nums focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Compare-at price (shows % OFF badge)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={compareAtPriceNgn}
                  onChange={(e) => setCompareAtPriceNgn(e.target.value)}
                  placeholder="478000"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink tabular-nums focus:border-ink focus:outline-none"
                />
              </div>

              {/* Live Supplier Cost, GIGL Air Freight & Margin Calculator */}
              <div className="sm:col-span-2 rounded-2xl border border-line bg-well p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Cost, GIGL Air Freight &amp; Margin (Staff Only)
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Bake China → Nigeria air freight into your selling price so shoppers see free shipping.
                    </p>
                  </div>
                  <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setFreightItemType('normal')}
                      className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                        freightItemType === 'normal'
                          ? 'bg-ink text-canvas'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      Normal $12.90/kg
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreightItemType('sensitive')}
                      className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                        freightItemType === 'sensitive'
                          ? 'bg-ink text-canvas'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      Sensitive $14.40/kg
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="block text-[11px] font-medium text-ink-secondary">
                      Supplier Cost ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={costUsd}
                      onChange={(e) => setCostUsd(e.target.value)}
                      placeholder="17.50"
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink tabular-nums"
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
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="2.5"
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-ink-secondary">
                      China Ship ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={chinaShippingUsd}
                      onChange={(e) => setChinaShippingUsd(e.target.value)}
                      placeholder="2"
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-ink-secondary">
                      USD → NGN
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={usdRate}
                      onChange={(e) => setUsdRate(e.target.value)}
                      placeholder="1600"
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVatAndIns}
                      onChange={(e) => setIncludeVatAndIns(e.target.checked)}
                      className="h-3.5 w-3.5 accent-accent"
                    />
                    <span>Include 7.5% VAT &amp; insurance</span>
                  </label>
                  <span className="font-mono text-muted">
                    ETA: {livePricing.breakdown.giglBreakdown.estimatedDays}
                    {livePricing.breakdown.giglBreakdown.below5kgSurchargeApplied
                      ? ` · +$${livePricing.breakdown.giglBreakdown.surchargeUsdPerKg.toFixed(2)}/kg (<5kg)`
                      : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface p-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-muted">Product Cost</p>
                    <p className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                      {formatRawCurrency(livePricing.breakdown.productCostNgn, 'NGN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">
                      GIGL Freight (${livePricing.breakdown.intlFreightUsd.toFixed(2)})
                    </p>
                    <p className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                      {formatRawCurrency(livePricing.breakdown.intlFreightNgn, 'NGN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">Landed Cost</p>
                    <p className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                      {formatRawCurrency(livePricing.breakdown.landedCostNgn, 'NGN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">Profit / Margin</p>
                    <p
                      className={`mt-0.5 font-mono font-semibold tabular-nums ${
                        livePricing.profitNgn >= 0
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {formatRawCurrency(livePricing.profitNgn, 'NGN')} ({livePricing.marginPct}%)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <p className="text-[11px] text-muted">
                    Phones $28 flat · Laptops $60 flat · 5 days free consolidation ($4/day after)
                  </p>
                  {livePricing.breakdown.suggestedPriceNgn > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPriceNgn(String(livePricing.breakdown.suggestedPriceNgn));
                        if (livePricing.breakdown.compareAtPriceNgn) {
                          setCompareAtPriceNgn(String(livePricing.breakdown.compareAtPriceNgn));
                        }
                        setLogisticsCostNgn(String(livePricing.breakdown.logisticsTotalNgn));
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-full bg-ink px-3.5 text-[11px] font-medium text-canvas transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      Apply suggested price ({formatRawCurrency(livePricing.breakdown.suggestedPriceNgn, 'NGN')})
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">Stock quantity</label>
                <input
                  required
                  type="number"
                  min={0}
                  step="1"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink tabular-nums focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary">URL slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary">Short tagline</label>
                <input
                  type="text"
                  value={shortTagline}
                  onChange={(e) => setShortTagline(e.target.value)}
                  placeholder="One concise sentence displayed on the product card"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary">
                    Full description
                  </label>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write product details, benefits, and usage notes. Tip: start lines with '- ' for bullets."
                    className="mt-1 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </div>

                {/* Dedicated Description Images uploader & manager */}
                <div className="rounded-2xl border border-line bg-well p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-ink">
                        Description Images ({descImages.length})
                      </span>
                      <p className="text-[11px] text-muted">
                        Rendered inline inside the Product Description section below the fold.
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-accent hover:underline">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingDescImage ? 'Uploading...' : 'Upload description photo'}</span>
                      <input
                        type="file"
                        accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif"
                        disabled={uploadingDescImage}
                        onChange={async (e) => {
                          const inputEl = e.currentTarget;
                          const file = inputEl.files?.[0];
                          inputEl.value = '';
                          if (!file) return;
                          if (!file.type.startsWith('image/') && !/\.(jpe?g|jfif|png|webp|avif)$/i.test(file.name)) {
                            setError('Please select a valid JPG, PNG, WebP, or AVIF image file.');
                            return;
                          }
                          setError(null);
                          setUploadingDescImage(true);
                          try {
                            const url = await uploadProductImage(file);
                            setDescImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Description image upload failed.');
                          } finally {
                            setUploadingDescImage(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {descImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {descImages.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface"
                        >
                          <ProductImage src={url} alt={`Description ${idx + 1}`} className="h-full w-full" />
                          <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                setDescImages((prev) => {
                                  const next = [...prev];
                                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                  return next;
                                })
                              }
                              aria-label="Move image earlier"
                              className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-[10px] text-white disabled:opacity-30 cursor-pointer"
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              disabled={idx === descImages.length - 1}
                              onClick={() =>
                                setDescImages((prev) => {
                                  const next = [...prev];
                                  [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                  return next;
                                })
                              }
                              aria-label="Move image later"
                              className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-[10px] text-white disabled:opacity-30 cursor-pointer"
                            >
                              →
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDescImages((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove description image"
                            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDescImageUrl}
                      onChange={(e) => setNewDescImageUrl(e.target.value)}
                      placeholder="Paste description image URL (https://...)"
                      className="min-h-[36px] flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newDescImageUrl.trim();
                        if (!trimmed) return;
                        if (!isSafeMediaUrl(trimmed)) {
                          setError('Description image URL must start with https:// or /.');
                          return;
                        }
                        setError(null);
                        setDescImages((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
                        setNewDescImageUrl('');
                      }}
                      className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Variants (e.g. colors, panel wattage, battery sizes) */}
            <div className="border-t border-line pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-ink">Product Variants (optional)</span>
                  <p className="text-[11px] text-muted">
                    Options like colors, sizes, or solar panel wattage with price adjustment &amp; stock.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        id: `var-${safeUuid().slice(0, 6)}`,
                        label: '',
                        skuSuffix: '',
                        priceDeltaNgn: 0,
                        stockQuantity: 10,
                      },
                    ])
                  }
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add variant</span>
                </button>
              </div>
              {variants.length > 0 && (
                <div className="mt-3 space-y-2">
                  {variants.map((variant, idx) => (
                    <div key={variant.id} className="grid grid-cols-12 items-center gap-2">
                      <input
                        type="text"
                        value={variant.label}
                        onChange={(e) => handleVariantChange(idx, 'label', e.target.value)}
                        placeholder="Label (e.g. White + 20W)"
                        className="col-span-5 min-h-[38px] rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink"
                      />
                      <input
                        type="text"
                        value={variant.skuSuffix}
                        onChange={(e) => handleVariantChange(idx, 'skuSuffix', e.target.value)}
                        placeholder="SKU+"
                        className="col-span-2 min-h-[38px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                      />
                      <input
                        type="number"
                        value={variant.priceDeltaNgn}
                        onChange={(e) =>
                          handleVariantChange(idx, 'priceDeltaNgn', Number(e.target.value))
                        }
                        title="Price delta in NGN (+/-)"
                        placeholder="+/- ₦"
                        className="col-span-2 min-h-[38px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                      />
                      <input
                        type="number"
                        min={0}
                        value={variant.stockQuantity}
                        onChange={(e) =>
                          handleVariantChange(idx, 'stockQuantity', Number(e.target.value))
                        }
                        title="Stock"
                        placeholder="Qty"
                        className="col-span-2 min-h-[38px] rounded-lg border border-line bg-canvas px-2 font-mono text-xs text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove variant"
                        className="col-span-1 flex h-9 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Specifications */}
            <div className="border-t border-line pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Specifications</span>
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add spec</span>
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {specs.map((spec, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={spec.label}
                      onChange={(e) => handleSpecChange(idx, 'label', e.target.value)}
                      placeholder="Label (e.g. Runtime)"
                      className="min-h-[38px] w-2/5 rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
                    />
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                      placeholder="Value (e.g. 18 hours)"
                      className="min-h-[38px] flex-1 rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove specification"
                      className="flex h-9 w-9 shrink-0 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Staff-only Supplier & China Logistics Tracking */}
            <div className="border-t border-line pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-ink">
                    Supplier Link &amp; China Logistics (Staff Only)
                  </span>
                  <p className="text-[11px] text-muted">
                    Never visible to shoppers. Shown inside Orders so you can reorder from the exact
                    supplier.
                  </p>
                </div>
                {supplierUrl.trim() && isSafeExternalUrl(supplierUrl.trim()) && (
                  <a
                    href={supplierUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-[11px] font-medium text-ink hover:border-ink"
                  >
                    <span>Open supplier</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={supplierUrl}
                onChange={(e) => setSupplierUrl(e.target.value)}
                placeholder="Alibaba / Supplier product URL (https://...)"
                className="min-h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Supplier store name"
                  className="min-h-[38px] rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
                />
                <input
                  type="text"
                  value={supplierSku}
                  onChange={(e) => setSupplierSku(e.target.value)}
                  placeholder="Supplier ID / model code"
                  className="min-h-[38px] rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={costUsd}
                  onChange={(e) => setCostUsd(e.target.value)}
                  placeholder="Cost ($)"
                  className="min-h-[38px] rounded-lg border border-line bg-canvas px-2.5 font-mono text-xs text-ink"
                />
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="Weight (kg)"
                  className="min-h-[38px] rounded-lg border border-line bg-canvas px-2.5 font-mono text-xs text-ink"
                />
                <input
                  type="number"
                  min={0}
                  value={logisticsCostNgn}
                  onChange={(e) => setLogisticsCostNgn(e.target.value)}
                  placeholder="Logistics (₦)"
                  className="min-h-[38px] rounded-lg border border-line bg-canvas px-2.5 font-mono text-xs text-ink"
                />
              </div>
              <input
                type="text"
                value={supplierNotes}
                onChange={(e) => setSupplierNotes(e.target.value)}
                placeholder="Notes (e.g. Guangzhou warehouse, UK plug, color note)"
                className="min-h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink"
              />
            </div>

            {/* Visibility toggles */}
            <div className="flex flex-wrap gap-6 border-t border-line pt-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-accent"
                />
                <span>Published on storefront</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-accent"
                />
                <span>Featured in top sort</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
            <div>
              {product && onDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(product.id);
                      }}
                      className="min-h-[38px] rounded-full bg-rose-600 px-3.5 text-xs font-medium text-white cursor-pointer"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Delete product
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-full border border-line px-5 text-xs font-medium text-ink-secondary hover:border-line-strong cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingModel3d || uploading || uploadingDescImage}
                className="min-h-[42px] rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {uploadingModel3d
                  ? 'Uploading 3D...'
                  : uploading || uploadingDescImage
                    ? 'Uploading image...'
                    : saving
                      ? 'Saving...'
                      : isNew
                        ? 'Create Product'
                        : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
