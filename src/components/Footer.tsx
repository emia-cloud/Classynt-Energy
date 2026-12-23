import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { InfoPageSlug, ProductCategory, StoreSettings } from '../types';
import { CATEGORY_OPTIONS, isSafeExternalUrl } from '../lib/format';
import { subscribeNewsletter } from '../lib/contentService';

interface FooterProps {
  settings: StoreSettings;
  onSelectCategory: (category: 'all' | ProductCategory) => void;
  onGoTrack: () => void;
  onGoGuides: () => void;
  onGoInfo: (page: InfoPageSlug) => void;
  onGoAdmin: () => void;
}

export function Footer({
  settings,
  onSelectCategory,
  onGoTrack,
  onGoGuides,
  onGoInfo,
  onGoAdmin,
}: FooterProps) {
  const year = new Date().getFullYear();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catJump, setCatJump] = useState('');

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await subscribeNewsletter(email, 'footer');
      setSubscribed(true);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to subscribe.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDigits = settings.whatsappNumber.replace(/[^\d]/g, '');

  return (
    <footer className="border-t border-line bg-surface transition-colors no-print">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Newsletter Banner */}
        <div className="mb-12 flex flex-col gap-5 rounded-3xl border border-line bg-well p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-md">
            <p className="font-display text-lg font-semibold text-ink">
              Solar tips &amp; subscriber offers
            </p>
            <p className="mt-1 text-sm text-muted">
              New arrivals, practical buying guides, and exclusive discounts for Nigeria &amp; Ghana.
            </p>
          </div>
          {subscribed ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/30 bg-[#F0FDF4] px-5 py-2.5 text-sm font-medium text-[#15803D] dark:bg-[#052e16] dark:text-[#4ADE80]">
              <Check className="h-4 w-4" />
              <span>You&apos;re subscribed!</span>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
              <div className="flex-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  aria-label="Email for newsletter"
                  className="min-h-[44px] w-full rounded-full border border-line bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none sm:w-64"
                />
                {error && <p className="mt-1 pl-3 text-xs text-[#B91C1C]">{error}</p>}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-6 text-sm font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <span>{submitting ? 'Joining...' : 'Subscribe'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <p className="font-display text-lg font-semibold tracking-tight text-ink">
              {settings.brandName}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
              {settings.footerTagline}
              {!settings.footerTagline
                .toLowerCase()
                .includes(settings.formerBrandName.toLowerCase()) &&
                ` Formerly ${settings.formerBrandName}.`}
            </p>
            <div className="mt-4">
              <label htmlFor="footer-cat-jump" className="block text-xs font-medium text-ink-secondary">
                Browse category
              </label>
              <select
                id="footer-cat-jump"
                value={catJump}
                onChange={(e) => {
                  const val = e.target.value as ProductCategory | '';
                  if (val) {
                    onSelectCategory(val);
                    setCatJump('');
                  }
                }}
                className="mt-1.5 min-h-[40px] w-full max-w-[220px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink cursor-pointer"
              >
                <option value="">Select a category...</option>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
              {settings.socialFacebook && isSafeExternalUrl(settings.socialFacebook) && (
                <a href={settings.socialFacebook} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
                  Facebook
                </a>
              )}
              {settings.socialInstagram && isSafeExternalUrl(settings.socialInstagram) && (
                <a href={settings.socialInstagram} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
                  Instagram
                </a>
              )}
              {settings.socialYoutube && isSafeExternalUrl(settings.socialYoutube) && (
                <a href={settings.socialYoutube} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
                  YouTube
                </a>
              )}
              {whatsappDigits && (
                <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
                  WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-ink">Shop</p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              {CATEGORY_OPTIONS.map((opt) => (
                <li key={opt.value}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(opt.value)}
                    className="cursor-pointer transition-colors hover:text-ink"
                  >
                    {opt.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="text-sm font-semibold text-ink">Information</p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li><button type="button" onClick={() => onGoInfo('about')} className="cursor-pointer hover:text-ink transition-colors">About Us</button></li>
              <li><button type="button" onClick={onGoGuides} className="cursor-pointer hover:text-ink transition-colors">Knowledge Hub</button></li>
              <li><button type="button" onClick={() => onGoInfo('quote')} className="cursor-pointer hover:text-ink transition-colors">Bulk / Commercial Quotes</button></li>
              <li><button type="button" onClick={() => onGoInfo('faq')} className="cursor-pointer hover:text-ink transition-colors">FAQ</button></li>
              <li><button type="button" onClick={() => onGoInfo('shipping')} className="cursor-pointer hover:text-ink transition-colors">Delivery Policy</button></li>
              <li><button type="button" onClick={() => onGoInfo('returns')} className="cursor-pointer hover:text-ink transition-colors">Refund &amp; Returns Policy</button></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="text-sm font-semibold text-ink">Legal &amp; Support</p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li><button type="button" onClick={onGoTrack} className="cursor-pointer hover:text-ink transition-colors">Track Order / Claim</button></li>
              <li><button type="button" onClick={() => onGoInfo('contact')} className="cursor-pointer hover:text-ink transition-colors">Contact Us</button></li>
              <li><button type="button" onClick={() => onGoInfo('terms')} className="cursor-pointer hover:text-ink transition-colors">Terms &amp; Conditions</button></li>
              <li><button type="button" onClick={() => onGoInfo('privacy')} className="cursor-pointer hover:text-ink transition-colors">Privacy Policy</button></li>
              <li><button type="button" onClick={() => onGoInfo('cookies')} className="cursor-pointer hover:text-ink transition-colors">Cookie Policy</button></li>
              <li><button type="button" onClick={() => onGoInfo('disclaimer')} className="cursor-pointer hover:text-ink transition-colors">Disclaimer</button></li>
              <li>
                <button
                  type="button"
                  onClick={onGoAdmin}
                  className="cursor-pointer font-medium text-ink-secondary hover:text-ink transition-colors"
                >
                  Staff Portal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.brandName}. All rights reserved.
          </p>
          <p>
            Payments secured by Flutterwave · Fulfillment by {settings.logisticsPartner}
          </p>
        </div>
      </div>
    </footer>
  );
}
