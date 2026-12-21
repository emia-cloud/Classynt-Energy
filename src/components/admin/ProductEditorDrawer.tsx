import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import type { Product, ProductCategory, ProductSpec } from '../../types';
import { CATEGORY_OPTIONS, isSafeMediaUrl, slugify } from '../../lib/format';
import { saveProduct, uploadProductImage } from '../../lib/dataService';
import { ProductImage } from '../ProductImage';

interface ProductEditorDrawerProps {
  product: Product | null;
  onClose: () => void;
  onSaved: (product: Product) => void;
  onDelete?: (productId: string) => Promise<void>;
}

export function ProductEditorDrawer({
  product,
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
  const [description, setDescription] = useState(product?.description ?? '');
  const [priceNgn, setPriceNgn] = useState(String(product?.priceNgn ?? 0));
  const [compareAtPriceNgn, setCompareAtPriceNgn] = useState(
    product?.compareAtPriceNgn ? String(product.compareAtPriceNgn) : '',
  );
  const [stockQuantity, setStockQuantity] = useState(String(product?.stockQuantity ?? 10));
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [active, setActive] = useState(product?.active ?? true);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '');
  const [specs, setSpecs] = useState<ProductSpec[]>(
    product?.specs?.length ? product.specs : [{ label: 'Warranty', value: '12 months' }],
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const url = await uploadProductImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSpecChange = (index: number, field: 'label' | 'value', val: string) => {
    setSpecs((prev) => prev.map((spec, i) => (i === index ? { ...spec, [field]: val } : spec)));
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

    setSaving(true);
    try {
      const saved = await saveProduct({
        id: product?.id,
        title: title.trim(),
        sku: sku.trim().toUpperCase(),
        slug: slug.trim() || slugify(title),
        category,
        shortTagline: shortTagline.trim(),
        description: description.trim(),
        specs: specs.filter((s) => s.label.trim() && s.value.trim()),
        priceNgn: parsedPrice,
        compareAtPriceNgn: parsedCompare && parsedCompare > 0 ? parsedCompare : null,
        stockQuantity: Math.floor(parsedStock),
        featured,
        active,
        imageUrl: imageUrl.trim(),
        imagePosition: product?.imagePosition,
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Add product' : `Edit ${product.title}`}
    >
      <div className="fixed inset-0 bg-[#121417]/35" onClick={onClose} aria-hidden="true" />
      <aside className="relative flex h-full w-full max-w-xl flex-col bg-[#FFFFFF] shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-[#E4E6E3] px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-[#121417]">
            {isNew ? 'Add Product' : 'Edit Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#3B4046] hover:bg-[#F2F3F2] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <p className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
                {error}
              </p>
            )}

            {/* Image Upload & Preview */}
            <div className="flex items-center gap-4">
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-[#E4E6E3] bg-[#F2F3F2]">
                <ProductImage src={imageUrl} alt={title || 'Preview'} className="h-full w-full" />
              </div>
              <div className="flex-1 space-y-2">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-[#E4E6E3] px-4 py-1.5 text-xs font-medium text-[#121417] transition-colors hover:border-[#121417]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload image'}</span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste image URL (https://...)"
                  className="min-h-[38px] w-full rounded-lg border border-[#E4E6E3] px-3 text-xs text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3B4046]">Product title</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (isNew) setSlug(slugify(e.target.value));
                  }}
                  placeholder="SolarBreeze 18″ Stand Fan"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">SKU</label>
                <input
                  required
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm uppercase text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none cursor-pointer"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">Price (NGN)</label>
                <input
                  required
                  type="number"
                  min={0}
                  step="1"
                  value={priceNgn}
                  onChange={(e) => setPriceNgn(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm text-[#121417] tabular-nums focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">
                  Compare-at price (optional)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={compareAtPriceNgn}
                  onChange={(e) => setCompareAtPriceNgn(e.target.value)}
                  placeholder="478000"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm text-[#121417] tabular-nums focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">Stock quantity</label>
                <input
                  required
                  type="number"
                  min={0}
                  step="1"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm text-[#121417] tabular-nums focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">URL slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-xs text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3B4046]">Short tagline</label>
                <input
                  type="text"
                  value={shortTagline}
                  onChange={(e) => setShortTagline(e.target.value)}
                  placeholder="One concise sentence displayed on the product card"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#3B4046]">Full description</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4E6E3] px-3.5 py-2.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>
            </div>

            {/* Specifications */}
            <div className="border-t border-[#E4E6E3] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#121417]">Specifications</span>
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3B4046] hover:text-[#121417] cursor-pointer"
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
                      className="min-h-[38px] w-2/5 rounded-lg border border-[#E4E6E3] px-3 text-xs text-[#121417]"
                    />
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                      placeholder="Value (e.g. 18 hours)"
                      className="min-h-[38px] flex-1 rounded-lg border border-[#E4E6E3] px-3 text-xs text-[#121417]"
                    />
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove specification"
                      className="flex h-9 w-9 shrink-0 items-center justify-center text-[#5C6268] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Visibility toggles */}
            <div className="flex flex-wrap gap-6 border-t border-[#E4E6E3] pt-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-[#121417]"
                />
                <span>Published on storefront</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#121417]"
                />
                <span>Featured in top sort</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#E4E6E3] px-6 py-4">
            <div>
              {product && onDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(product.id);
                      }}
                      className="min-h-[38px] rounded-full bg-[#B91C1C] px-3.5 text-xs font-medium text-white cursor-pointer"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-[#5C6268] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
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
                className="min-h-[42px] rounded-full border border-[#E4E6E3] px-5 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] rounded-full bg-[#121417] px-6 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : isNew ? 'Create Product' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
