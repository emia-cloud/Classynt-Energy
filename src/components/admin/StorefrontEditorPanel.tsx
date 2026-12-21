import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import type { StoreSettings } from '../../types';
import { isSafeMediaUrl } from '../../lib/format';
import { saveStoreSettings, uploadProductImage } from '../../lib/dataService';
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
  { name: 'Deep Carbon', hex: '#121417' },
];

export function StorefrontEditorPanel({
  settings,
  onSettingsChange,
  onToast,
}: StorefrontEditorPanelProps) {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [uploadingSlot, setUploadingSlot] = useState<'hero' | 'story' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleImageUpload = async (slot: 'hero' | 'story', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please pick a valid image file.');
      return;
    }
    setUploadingSlot(slot);
    try {
      const url = await uploadProductImage(file);
      setDraft((prev) =>
        slot === 'hero' ? { ...prev, heroImageUrl: url } : { ...prev, storyImageUrl: url },
      );
      onToast(`${slot === 'hero' ? 'Hero' : 'Story'} image uploaded. Click Save & Publish Live.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      draft.heroImageUrl.trim() &&
      !draft.heroImageUrl.startsWith('data:image/') &&
      !isSafeMediaUrl(draft.heroImageUrl.trim())
    ) {
      onToast('Hero image URL must start with https:// or /.');
      return;
    }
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
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#121417]">
              Brand Identity &amp; Accent Color
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6268]">
              Changes update your live cPanel storefront instantly—no rebuild or ZIP upload needed.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3B4046] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showAnnouncement}
              onChange={(e) => setDraft({ ...draft, showAnnouncement: e.target.checked })}
              className="h-4 w-4 accent-[#121417]"
            />
            <span>Show top announcement bar</span>
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Brand name</label>
            <input
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">
              Former brand name (continuity note)
            </label>
            <input
              type="text"
              value={draft.formerBrandName}
              onChange={(e) => setDraft({ ...draft, formerBrandName: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#3B4046]">Announcement bar text</label>
            <input
              type="text"
              value={draft.announcementText}
              onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#3B4046]">Accent color</label>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setDraft({ ...draft, accentColor: preset.hex })}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-xs font-medium cursor-pointer ${
                    draft.accentColor.toLowerCase() === preset.hex
                      ? 'border-[#121417] bg-[#F8F9F8] text-[#121417]'
                      : 'border-[#E4E6E3] text-[#5C6268] hover:border-[#CDD1CC]'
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
                className="h-9 w-12 cursor-pointer rounded-lg border border-[#E4E6E3] bg-[#FFFFFF] p-0.5"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Hero Banner */}
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <h2 className="font-display text-base font-semibold text-[#121417]">Hero Banner</h2>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl border border-[#E4E6E3] bg-[#F2F3F2] sm:w-64">
            <ProductImage
              src={draft.heroImageUrl}
              alt="Hero banner preview"
              className="h-full w-full"
            />
          </div>
          <div className="flex-1 space-y-3">
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-[#E4E6E3] px-4 py-1.5 text-xs font-medium text-[#121417] hover:border-[#121417]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingSlot === 'hero' ? 'Uploading...' : 'Upload new hero photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleImageUpload('hero', e)}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={draft.heroImageUrl}
              onChange={(e) => setDraft({ ...draft, heroImageUrl: e.target.value })}
              placeholder="Or paste image URL (https://...)"
              className="min-h-[38px] w-full rounded-xl border border-[#E4E6E3] px-3 text-xs"
            />
            <p className="text-xs text-[#5C6268]">
              Recommended: wide landscape image (16:9 or 16:10).
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Small eyebrow label</label>
            <input
              type="text"
              value={draft.heroEyebrow}
              onChange={(e) => setDraft({ ...draft, heroEyebrow: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Button label</label>
            <input
              type="text"
              value={draft.heroCtaText}
              onChange={(e) => setDraft({ ...draft, heroCtaText: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#3B4046]">Main headline</label>
            <input
              type="text"
              value={draft.heroHeadline}
              onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#3B4046]">Subtitle</label>
            <textarea
              rows={2}
              value={draft.heroSubtitle}
              onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4E6E3] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Brand Story Section */}
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <h2 className="font-display text-base font-semibold text-[#121417]">Brand Story Section</h2>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-2xl border border-[#E4E6E3] bg-[#F2F3F2] sm:w-56">
            <ProductImage
              src={draft.storyImageUrl}
              alt="Brand story preview"
              className="h-full w-full"
            />
          </div>
          <div className="flex-1 space-y-3">
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-[#E4E6E3] px-4 py-1.5 text-xs font-medium text-[#121417] hover:border-[#121417]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingSlot === 'story' ? 'Uploading...' : 'Upload new story photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleImageUpload('story', e)}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={draft.storyImageUrl}
              onChange={(e) => setDraft({ ...draft, storyImageUrl: e.target.value })}
              placeholder="Or paste image URL (https://...)"
              className="min-h-[38px] w-full rounded-xl border border-[#E4E6E3] px-3 text-xs"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Eyebrow label</label>
            <input
              type="text"
              value={draft.storyEyebrow}
              onChange={(e) => setDraft({ ...draft, storyEyebrow: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Story headline</label>
            <input
              type="text"
              value={draft.storyHeadline}
              onChange={(e) => setDraft({ ...draft, storyHeadline: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Story paragraph</label>
            <textarea
              rows={3}
              value={draft.storyBody}
              onChange={(e) => setDraft({ ...draft, storyBody: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4E6E3] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3B4046]">Footer tagline</label>
            <textarea
              rows={2}
              value={draft.footerTagline}
              onChange={(e) => setDraft({ ...draft, footerTagline: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4E6E3] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-[#E4E6E3] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-full bg-[#121417] px-7 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Publishing...' : 'Save & Publish Live'}
          </button>
        </div>
      </section>
    </form>
  );
}
