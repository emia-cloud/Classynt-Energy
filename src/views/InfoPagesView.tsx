import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { FaqItem, InfoPageSlug, StoreSettings } from '../types';
import { submitBulkQuote, submitSupportClaim } from '../lib/contentService';
import { COUNTRY_DIAL_CODES } from '../data/regions';
import { LegalPolicyContent } from '../components/LegalPolicyContent';

interface InfoPagesViewProps {
  page: InfoPageSlug;
  settings: StoreSettings;
  faqs: FaqItem[];
  onNavigateInfo: (page: InfoPageSlug) => void;
  onGoHome: () => void;
  onGoTrack: () => void;
  onToast: (message: string) => void;
}

const INFO_NAV: Array<{ slug: InfoPageSlug; label: string }> = [
  { slug: 'about', label: 'About Us' },
  { slug: 'contact', label: 'Contact' },
  { slug: 'quote', label: 'Bulk Quote' },
  { slug: 'faq', label: 'FAQ' },
  { slug: 'shipping', label: 'Delivery Policy' },
  { slug: 'returns', label: 'Refund & Returns Policy' },
  { slug: 'privacy', label: 'Privacy Policy' },
  { slug: 'terms', label: 'Terms & Conditions' },
  { slug: 'cookies', label: 'Cookie Policy' },
  { slug: 'disclaimer', label: 'Disclaimer' },
];

export function InfoPagesView({
  page,
  settings,
  faqs,
  onNavigateInfo,
  onGoHome,
  onGoTrack,
  onToast,
}: InfoPagesViewProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);

  // Bulk quote form
  const [qCompany, setQCompany] = useState('');
  const [qName, setQName] = useState('');
  const [qEmail, setQEmail] = useState('');
  const [qCountry, setQCountry] = useState('NG');
  const [qPhone, setQPhone] = useState('');
  const [qItems, setQItems] = useState('');
  const [qQty, setQQty] = useState('10–50 units');
  const [qBudget, setQBudget] = useState('');
  const [qBusy, setQBusy] = useState(false);
  const [qDone, setQDone] = useState(false);
  const [qError, setQError] = useState<string | null>(null);

  // Contact / Support inquiry form
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cOrderRef, setCOrderRef] = useState('');
  const [cType, setCType] = useState<'warranty' | 'return' | 'damaged' | 'cancellation'>('warranty');
  const [cMessage, setCMessage] = useState('');
  const [cBusy, setCBusy] = useState(false);
  const [cDone, setCDone] = useState(false);
  const [cError, setCError] = useState<string | null>(null);

  const waDigits = settings.whatsappNumber.replace(/[^\d]/g, '');

  const handleQuoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setQError(null);
    if (!qName.trim() || !qEmail.trim() || !qPhone.trim() || !qItems.trim()) {
      setQError('Please fill in your name, email, phone, and required items.');
      return;
    }
    setQBusy(true);
    try {
      const dial =
        COUNTRY_DIAL_CODES.find((c) => c.isoCode === qCountry)?.dialCode ?? '+234';
      const cleaned = qPhone.trim().replace(/^0+/, '');
      const fullPhone = qPhone.trim().startsWith('+') ? qPhone.trim() : `${dial}${cleaned}`;
      await submitBulkQuote({
        companyName: qCompany,
        contactName: qName,
        email: qEmail,
        phone: fullPhone,
        countryCode: qCountry,
        itemsNeeded: qItems,
        estimatedQuantity: qQty,
        budgetRange: qBudget,
      });
      setQDone(true);
      onToast('Quote request received. Our team will contact you shortly.');
    } catch (err) {
      setQError(err instanceof Error ? err.message : 'Could not submit quote request.');
    } finally {
      setQBusy(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCError(null);
    if (!cName.trim() || !cEmail.trim() || !cMessage.trim()) {
      setCError('Please fill in your name, email, and message.');
      return;
    }
    setCBusy(true);
    try {
      await submitSupportClaim({
        orderRef: cOrderRef.trim() || 'INQUIRY',
        customerName: cName,
        customerEmail: cEmail,
        claimType: cType,
        description: cMessage,
        photoUrl: '',
      });
      setCDone(true);
      onToast('Message sent to our support desk.');
    } catch (err) {
      setCError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setCBusy(false);
    }
  };

  const activeFaqs = faqs.filter((f) => f.active).sort((a, b) => a.sortOrder - b.sortOrder);
  const faqCategories = Array.from(new Set(activeFaqs.map((f) => f.category)));

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
      <button
        type="button"
        onClick={onGoHome}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        Back to store
      </button>

      <div className="grid w-full max-w-full gap-10 lg:grid-cols-[220px_1fr]">
        {/* Sidebar nav */}
        <aside className="min-w-0 max-w-full lg:sticky lg:top-24 lg:self-start">
          <div className="flex max-w-full gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {INFO_NAV.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => onNavigateInfo(item.slug)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-left text-sm transition cursor-pointer ${
                  page === item.slug
                    ? 'bg-ink font-medium text-canvas'
                    : 'text-ink-secondary hover:bg-well hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Page Content */}
        <div className="min-w-0 rounded-3xl border border-line bg-surface p-6 sm:p-10">
          {page === 'about' && (
            <div className="space-y-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Formerly {settings.formerBrandName} · Under Classynt Group
              </p>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl text-balance">
                {settings.pageContents?.about?.headline?.trim() || 'Our Transition from JeoHelios'}
              </h1>
              {settings.pageContents?.about?.body?.trim() ? (
                <div className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {settings.pageContents.about.body}
                </div>
              ) : (
                <div className="space-y-4 text-base leading-relaxed text-ink-secondary">
                  <p>
                    JeoHelios was founded with a simple mission: to deliver reliable solar energy
                    solutions across Africa. As our vision expanded beyond a single product
                    line—and as we joined the wider Classynt Group ecosystem alongside our
                    education technology arm—we evolved our identity to {settings.brandName}.
                  </p>
                  <p>
                    The name changed to reflect a bigger structure and shared engineering standards,
                    but the core mission remains the same: providing practical solar e-commerce
                    today, and building toward local solar manufacturing for Africa tomorrow.
                  </p>
                </div>
              )}
              <div className="rounded-2xl border border-line bg-well px-5 py-4 text-sm text-ink">
                <p className="font-medium">Emmanuel Oche Jerome</p>
                <p className="mt-0.5 text-xs text-muted">
                  Founder &amp; Chief Executive Officer · Classynt Group
                </p>
              </div>
              <div className="grid gap-4 pt-2 sm:grid-cols-3">
                <div className="min-w-0 rounded-2xl bg-well p-5">
                  <ShieldCheck className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 font-display text-base font-semibold text-ink">
                    Our Mission
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    To provide affordable, dependable solar solutions that improve everyday life
                    while supporting Africa&apos;s ongoing transition toward cleaner, more
                    sustainable energy.
                  </p>
                </div>
                <div className="min-w-0 rounded-2xl bg-well p-5">
                  <Truck className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 font-display text-base font-semibold text-ink">
                    Our Vision
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    An Africa where reliable electricity is no longer a luxury—serving Nigeria and
                    Ghana today with {settings.logisticsPartner} and expanding further across the
                    continent.
                  </p>
                </div>
                <div className="min-w-0 rounded-2xl bg-well p-5">
                  <Building2 className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 font-display text-base font-semibold text-ink">
                    Our Solutions
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    End-to-end solar products and lighting tailored for residential estates,
                    commercial developments, schools, hospitals, industrial sites, and everyday
                    backup power.
                  </p>
                </div>
              </div>
              <p className="pt-2 text-xs leading-relaxed text-muted">
                Every product we offer is selected with performance, durability, and lasting value
                in mind—backed by clear product information, honest policies, and responsive human
                support.
              </p>
            </div>
          )}

          {page === 'contact' && (
            <div className="space-y-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                  Support Desk
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
                  Contact {settings.brandName}
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Questions about sizing, orders, warranty coverage, or corporate supply? Reach us anytime.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="min-w-0 rounded-2xl border border-line bg-well p-4 transition hover:border-line-strong"
                >
                  <Mail className="h-5 w-5 text-accent" />
                  <p className="mt-2 text-xs font-semibold text-ink">Email</p>
                  <p className="mt-0.5 break-all text-xs text-muted">{settings.supportEmail}</p>
                </a>
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 rounded-2xl border border-line bg-well p-4 transition hover:border-line-strong"
                  >
                    <MessageCircle className="h-5 w-5 text-accent" />
                    <p className="mt-2 text-xs font-semibold text-ink">WhatsApp</p>
                    <p className="mt-0.5 text-xs text-muted">{settings.whatsappNumber}</p>
                  </a>
                )}
                <div className="min-w-0 rounded-2xl border border-line bg-well p-4">
                  <MapPin className="h-5 w-5 text-accent" />
                  <p className="mt-2 text-xs font-semibold text-ink">Operations</p>
                  <p className="mt-0.5 text-xs text-muted">{settings.businessAddress}</p>
                </div>
              </div>

              {cDone ? (
                <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-6 text-center dark:border-[#166534] dark:bg-[#0B2918]">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="mt-2 font-display text-lg font-semibold text-ink">
                    Message received
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Our support desk will respond to <strong>{cEmail}</strong> within one business day.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCDone(false);
                      setCMessage('');
                    }}
                    className="mt-4 min-h-[40px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Full name *
                      <input
                        type="text"
                        required
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Email address *
                      <input
                        type="email"
                        required
                        value={cEmail}
                        onChange={(e) => setCEmail(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Order reference (optional)
                      <input
                        type="text"
                        placeholder="CE-2026-..."
                        value={cOrderRef}
                        onChange={(e) => setCOrderRef(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Topic
                      <select
                        value={cType}
                        onChange={(e) => setCType(e.target.value as typeof cType)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      >
                        <option value="warranty">General / Warranty question</option>
                        <option value="return">Return request</option>
                        <option value="damaged">Damaged item report</option>
                        <option value="cancellation">Order cancellation</option>
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-ink-secondary">
                    How can we help? *
                    <textarea
                      required
                      rows={4}
                      value={cMessage}
                      onChange={(e) => setCMessage(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-canvas p-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </label>

                  {cError && (
                    <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
                      {cError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={cBusy}
                    className="min-h-[46px] rounded-full bg-ink px-7 text-sm font-medium text-canvas transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {cBusy ? 'Sending...' : 'Send message'}
                  </button>
                </form>
              )}
            </div>
          )}

          {page === 'quote' && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                  Commercial &amp; Wholesale
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
                  Request a Bulk Quote
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Outfitting an estate, school, clinic, hotel, or retail store in Nigeria or Ghana? Get volume pricing and dedicated GIG Logistics freight scheduling.
                </p>
              </div>

              {qDone ? (
                <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-6 text-center dark:border-[#166534] dark:bg-[#0B2918]">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="mt-2 font-display text-xl font-semibold text-ink">
                    Quote request submitted
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Our commercial team will send a tailored pro-forma invoice to <strong>{qEmail}</strong> within 24 hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQDone(false);
                      setQItems('');
                    }}
                    className="mt-4 min-h-[40px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleQuoteSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Organization / Company
                      <input
                        type="text"
                        placeholder="e.g. Horizon Estates Ltd"
                        value={qCompany}
                        onChange={(e) => setQCompany(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Contact person *
                      <input
                        type="text"
                        required
                        value={qName}
                        onChange={(e) => setQName(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-xs font-medium text-ink-secondary sm:col-span-1">
                      Email *
                      <input
                        type="email"
                        required
                        value={qEmail}
                        onChange={(e) => setQEmail(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Country
                      <select
                        value={qCountry}
                        onChange={(e) => setQCountry(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      >
                        <option value="NG">Nigeria (+234)</option>
                        <option value="GH">Ghana (+233)</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Phone / WhatsApp *
                      <input
                        type="tel"
                        required
                        placeholder="803 123 4567"
                        value={qPhone}
                        onChange={(e) => setQPhone(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Estimated quantity
                      <select
                        value={qQty}
                        onChange={(e) => setQQty(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      >
                        <option value="5–10 units">5–10 units</option>
                        <option value="10–50 units">10–50 units</option>
                        <option value="50–100 units">50–100 units</option>
                        <option value="100+ units">100+ units</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Approximate budget (optional)
                      <input
                        type="text"
                        placeholder="e.g. ₦3,000,000 or GH₵25,000"
                        value={qBudget}
                        onChange={(e) => setQBudget(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-ink-secondary">
                    Products &amp; delivery location needed *
                    <textarea
                      required
                      rows={4}
                      placeholder="List items (e.g., 15x SolarBreeze 18&quot; Stand Fans, 10x SolarLink 4G Routers) and your delivery city/state."
                      value={qItems}
                      onChange={(e) => setQItems(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-line bg-canvas p-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </label>

                  {qError && (
                    <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
                      {qError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={qBusy}
                    className="min-h-[46px] rounded-full bg-ink px-7 text-sm font-medium text-canvas transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {qBusy ? 'Submitting...' : 'Request Bulk Quote'}
                  </button>
                </form>
              )}
            </div>
          )}

          {page === 'faq' && (
            <div className="space-y-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                  Help Center
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
                  Frequently Asked Questions
                </h1>
              </div>

              {faqCategories.map((cat) => (
                <section key={cat} className="space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {cat}
                  </h2>
                  <div className="divide-y divide-line rounded-2xl border border-line">
                    {activeFaqs
                      .filter((f) => f.category === cat)
                      .map((faq) => {
                        const isOpen = openFaqId === faq.id;
                        return (
                          <div key={faq.id}>
                            <button
                              type="button"
                              onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-ink transition hover:bg-well cursor-pointer"
                            >
                              <span>{faq.question}</span>
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                                  isOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                            {isOpen && (
                              <div className="px-5 pb-4 text-sm leading-relaxed text-ink-secondary">
                                {faq.answer}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {(page === 'shipping' ||
            page === 'returns' ||
            page === 'privacy' ||
            page === 'terms' ||
            page === 'cookies' ||
            page === 'disclaimer') && (
            <LegalPolicyContent slug={page} settings={settings} onGoTrack={onGoTrack} />
          )}
        </div>
      </div>
    </main>
  );
}
