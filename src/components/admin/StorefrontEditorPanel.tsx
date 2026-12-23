import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import type { HeroSlide, InfoPageSlug, ProductCategory, StoreSettings } from '../../types';
import { CATEGORY_OPTIONS, isSafeMediaUrl, safeUuid } from '../../lib/format';
import { saveStoreSettings, uploadProductImage } from '../../lib/dataService';

const EDITABLE_PAGES: Array<{ slug: InfoPageSlug; label: string }> = [
  { slug: 'about', label: 'About Us' },
  { slug: 'shipping', label: 'Delivery Policy' },
  { slug: 'returns', label: 'Refund & Returns Policy' },
  { slug: 'privacy', label: 'Privacy Policy' },
  { slug: 'terms', label: 'Terms & Conditions' },
  { slug: 'cookies', label: 'Cookie Policy' },
  { slug: 'disclaimer', label: 'Disclaimer' },
];
import { ProductImage } from '../ProductImage';

interface StorefrontEditorPanelProps {
  settings: StoreSettings;
  onSettingsChange: (settings: StoreSettings) => void;
  onToast: (message: string) => void;
}

const ACCENT_PRESETS = [
  { name: 'Solar Amber', hex: '#b87314' },
  { name: 'Forest Pine', hex: '#166534' },
  { name: 'Ocean Slate', hex: '#1d4ed8' },
  { name: 'Copper Sun', hex: '#c2410c' },
];

export function StorefrontEditorPanel({
  settings,
  onSettingsChange,
  onToast,
}: StorefrontEditorPanelProps) {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingPageSlug, setEditingPageSlug] = useState<InfoPageSlug>('about');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleImageUpload = async (
    slot: 'hero' | 'story' | `slide-${number}`,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(jpe?g|jfif|png|webp|avif)$/i.test(file.name)) {
      onToast('Please pick a valid JPG, PNG, WebP, or AVIF image file.');
      return;
    }
    setUploadingSlot(slot);
    try {
      const url = await uploadProductImage(file);
      if (slot === 'hero') {
        setDraft((prev) => ({ ...prev, heroImageUrl: url }));
      } else if (slot === 'story') {
        setDraft((prev) => ({ ...prev, storyImageUrl: url }));
      } else {
        const idx = Number(slot.split('-')[1]);
        setDraft((prev) => ({
          ...prev,
          heroSlides: prev.heroSlides.map((s, i) => (i === idx ? { ...s, imageUrl: url } : s)),
        }));
      }
      onToast('Image uploaded. Click Save & Publish Live.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const updateSlide = (index: number, patch: Partial<HeroSlide>) => {
    setDraft((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    }));
  };

  const addSlide = () => {
    setDraft((prev) => ({
      ...prev,
      heroSlides: [
        ...prev.heroSlides,
        {
          id: `slide-${safeUuid().slice(0, 6)}`,
          eyebrow: prev.brandName,
          headline: 'New seasonal solar offer.',
          subtitle: 'Quiet off-grid essentials delivered across Nigeria & Ghana.',
          ctaText: 'Shop collection',
          secondaryCtaText: 'Track an order',
          imageUrl: prev.heroImageUrl,
          targetCategory: 'all',
        },
      ],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      draft.storyImageUrl.trim() &&
      !draft.storyImageUrl.startsWith('data:image/') &&
      !isSafeMediaUrl(draft.storyImageUrl.trim())
    ) {
      onToast('Story image URL must start with https:// or /.');
      return;
    }

    setSaving(true);
    try {
      const updated = await saveStoreSettings(draft);
      onSettingsChange(updated);
      onToast('Live storefront updated immediately.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save storefront changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-6 animate-fade-rise">
      {/* Brand & Accent */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Brand Identity &amp; Accent Color
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Changes update your live storefront immediately—no rebuild or ZIP upload needed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showAnnouncement}
                onChange={(e) => setDraft({ ...draft, showAnnouncement: e.target.checked })}
                className="h-4 w-4 accent-accent"
              />
              <span>Show top announcement bar</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.christmasMode)}
                onChange={(e) => setDraft({ ...draft, christmasMode: e.target.checked })}
                className="h-4 w-4 accent-accent"
              />
              <span>Christmas mode (snowfall &amp; holiday accents)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.freeShippingEnabled)}
                onChange={(e) => setDraft({ ...draft, freeShippingEnabled: e.target.checked })}
                className="h-4 w-4 accent-accent"
              />
              <span>Free shipping (built into prices)</span>
            </label>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-ink-secondary">Brand name</label>
            <input
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary">
              Former brand name
            </label>
            <input
              type="text"
              value={draft.formerBrandName}
              onChange={(e) => setDraft({ ...draft, formerBrandName: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary">
              Announcement bar text
            </label>
            <input
              type="text"
              value={draft.announcementText}
              onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary">Accent color</label>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setDraft({ ...draft, accentColor: preset.hex })}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-xs font-medium cursor-pointer ${
                    draft.accentColor.toLowerCase() === preset.hex
                      ? 'border-ink bg-well text-ink'
                      : 'border-line text-muted hover:border-line-strong'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: preset.hex }}
                    aria-hidden="true"
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
              <input
                type="color"
                aria-label="Custom accent color"
                value={draft.accentColor}
                onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                className="h-9 w-12 cursor-pointer rounded-lg border border-line bg-surface p-0.5"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Hero Carousel Multi-Slide Editor */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Homepage Hero Slides ({draft.heroSlides.length})
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Add seasonal promotions, featured product launches, or category highlights.
            </p>
          </div>
          <button
            type="button"
            onClick={addSlide}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Slide</span>
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {draft.heroSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className="rounded-2xl border border-line bg-well p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Slide {idx + 1}</span>
                {draft.heroSlides.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        heroSlides: prev.heroSlides.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-line bg-well sm:w-44">
                  <ProductImage src={slide.imageUrl} alt={slide.headline} className="h-full w-full" />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-ink">
                      <Upload className="h-3 w-3" />
                      <span>
                        {uploadingSlot === `slide-${idx}` ? 'Uploading...' : 'Upload photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif"
                        onChange={(e) => void handleImageUpload(`slide-${idx}`, e)}
                        className="hidden"
                      />
                    </label>
                    <select
                      value={slide.targetCategory}
                      onChange={(e) =>
                        updateSlide(idx, {
                          targetCategory: e.target.value as 'all' | ProductCategory,
                        })
                      }
                      className="min-h-[34px] rounded-full border border-line bg-surface px-3 text-xs text-ink"
                    >
                      <option value="all">Link: All Products</option>
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          Link: {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={slide.imageUrl}
                    onChange={(e) => updateSlide(idx, { imageUrl: e.target.value })}
                    placeholder="Image URL"
                    className="min-h-[36px] w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={slide.eyebrow}
                      onChange={(e) => updateSlide(idx, { eyebrow: e.target.value })}
                      placeholder="Eyebrow label"
                      className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                    />
                    <input
                      type="text"
                      value={slide.ctaText}
                      onChange={(e) => updateSlide(idx, { ctaText: e.target.value })}
                      placeholder="Button label"
                      className="min-h-[36px] rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                    />
                  </div>
                  <input
                    type="text"
                    value={slide.headline}
                    onChange={(e) => updateSlide(idx, { headline: e.target.value })}
                    placeholder="Main headline"
                    className="min-h-[38px] w-full rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink"
                  />
                  <input
                    type="text"
                    value={slide.subtitle}
                    onChange={(e) => updateSlide(idx, { subtitle: e.target.value })}
                    placeholder="Subtitle"
                    className="min-h-[36px] w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Brand Story */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">Brand Story Section</h2>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-2xl border border-line bg-well sm:w-52">
            <ProductImage src={draft.storyImageUrl} alt="Brand story preview" className="h-full w-full" />
          </div>
          <div className="flex-1 space-y-3">
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-1.5 text-xs font-medium text-ink hover:border-ink">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingSlot === 'story' ? 'Uploading...' : 'Upload new story photo'}</span>
              <input
                type="file"
                accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif"
                onChange={(e) => void handleImageUpload('story', e)}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={draft.storyImageUrl}
              onChange={(e) => setDraft({ ...draft, storyImageUrl: e.target.value })}
              placeholder="Or paste image URL (https://...)"
              className="min-h-[38px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
            />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4">
          <input
            type="text"
            value={draft.storyEyebrow}
            onChange={(e) => setDraft({ ...draft, storyEyebrow: e.target.value })}
            placeholder="Eyebrow label"
            className="min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
          <input
            type="text"
            value={draft.storyHeadline}
            onChange={(e) => setDraft({ ...draft, storyHeadline: e.target.value })}
            placeholder="Story headline"
            className="min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
          <textarea
            rows={3}
            value={draft.storyBody}
            onChange={(e) => setDraft({ ...draft, storyBody: e.target.value })}
            placeholder="Story paragraph"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink"
          />
          <textarea
            rows={2}
            value={draft.footerTagline}
            onChange={(e) => setDraft({ ...draft, footerTagline: e.target.value })}
            placeholder="Footer tagline"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink"
          />
        </div>
      </section>

      {/* Bank Transfer Checkout Option */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Direct Bank Transfer Checkout
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Optional manual transfer method alongside Flutterwave. Orders stay pending until you mark them Paid.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={draft.bankTransferEnabled}
              onChange={(e) => setDraft({ ...draft, bankTransferEnabled: e.target.checked })}
              className="h-4 w-4 accent-accent"
            />
            <span>Enable bank transfer</span>
          </label>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <input
            type="text"
            value={draft.bankName}
            onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
            placeholder="Bank name (e.g. GTBank)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
          <input
            type="text"
            value={draft.bankAccountName}
            onChange={(e) => setDraft({ ...draft, bankAccountName: e.target.value })}
            placeholder="Account name"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
          <input
            type="text"
            value={draft.bankAccountNumber}
            onChange={(e) => setDraft({ ...draft, bankAccountNumber: e.target.value })}
            placeholder="Account number"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink"
          />
          <textarea
            rows={2}
            value={draft.bankInstructions}
            onChange={(e) => setDraft({ ...draft, bankInstructions: e.target.value })}
            placeholder="Instructions shown after order placement"
            className="sm:col-span-3 rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-ink"
          />
        </div>
      </section>

      {/* Analytics, Social & Business / VAT */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink">
          Social Links, Analytics &amp; Tax / Invoice Info
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <input
            type="url"
            value={draft.socialFacebook}
            onChange={(e) => setDraft({ ...draft, socialFacebook: e.target.value })}
            placeholder="Facebook URL"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
          />
          <input
            type="url"
            value={draft.socialInstagram}
            onChange={(e) => setDraft({ ...draft, socialInstagram: e.target.value })}
            placeholder="Instagram URL"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
          />
          <input
            type="url"
            value={draft.socialYoutube}
            onChange={(e) => setDraft({ ...draft, socialYoutube: e.target.value })}
            placeholder="YouTube URL"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block text-xs font-medium text-ink-secondary">
            GA4 Measurement ID
            <input
              type="text"
              value={draft.ga4MeasurementId}
              onChange={(e) => setDraft({ ...draft, ga4MeasurementId: e.target.value })}
              placeholder="G-XXXXXXXXXX"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
            />
          </label>
          <label className="block text-xs font-medium text-ink-secondary">
            Meta Pixel ID
            <input
              type="text"
              value={draft.metaPixelId}
              onChange={(e) => setDraft({ ...draft, metaPixelId: e.target.value })}
              placeholder="123456789012345"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
            />
          </label>
          <label className="flex items-end pb-2.5 gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={draft.cookieBannerEnabled}
              onChange={(e) => setDraft({ ...draft, cookieBannerEnabled: e.target.checked })}
              className="h-4 w-4 accent-accent"
            />
            <span>Show cookie consent banner</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block text-xs font-medium text-ink-secondary sm:col-span-1">
            Business address (invoices)
            <input
              type="text"
              value={draft.businessAddress}
              onChange={(e) => setDraft({ ...draft, businessAddress: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
            />
          </label>
          <label className="block text-xs font-medium text-ink-secondary">
            Tax / RC ID label
            <input
              type="text"
              value={draft.taxIdLabel}
              onChange={(e) => setDraft({ ...draft, taxIdLabel: e.target.value })}
              placeholder="RC 1234567 · TIN 000..."
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
            />
          </label>
          <label className="block text-xs font-medium text-ink-secondary">
            Checkout VAT % (0 to disable)
            <input
              type="number"
              min={0}
              max={25}
              step="0.5"
              value={draft.vatPercent}
              onChange={(e) => setDraft({ ...draft, vatPercent: Number(e.target.value) })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
            />
          </label>
        </div>

        <div className="space-y-3 border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-ink">
                Editable Store Pages (About, Shipping, Returns &amp; Legal)
              </h3>
              <p className="text-xs text-muted">
                Leave blank to keep the default {draft.formerBrandName} / {draft.brandName} policy wording.
              </p>
            </div>
            <select
              value={editingPageSlug}
              onChange={(e) => setEditingPageSlug(e.target.value as InfoPageSlug)}
              className="min-h-[38px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
            >
              {EDITABLE_PAGES.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={draft.pageContents?.[editingPageSlug]?.headline ?? ''}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                pageContents: {
                  ...(prev.pageContents ?? {}),
                  [editingPageSlug]: {
                    ...(prev.pageContents?.[editingPageSlug] ?? {}),
                    headline: e.target.value,
                  },
                },
              }))
            }
            placeholder="Custom page headline (optional)"
            className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
          <textarea
            rows={5}
            value={draft.pageContents?.[editingPageSlug]?.body ?? ''}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                pageContents: {
                  ...(prev.pageContents ?? {}),
                  [editingPageSlug]: {
                    ...(prev.pageContents?.[editingPageSlug] ?? {}),
                    body: e.target.value,
                  },
                },
              }))
            }
            placeholder="Custom page body text (leave empty to show default authentic text)"
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink"
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-full bg-ink px-7 text-sm font-medium text-canvas transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Publishing...' : 'Save & Publish Live'}
          </button>
        </div>
      </section>
    </form>
  );
}
