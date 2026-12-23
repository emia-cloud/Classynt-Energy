import { useState, type FormEvent } from 'react';
import { CheckCircle2, Download, Plus, Star, Trash2 } from 'lucide-react';
import type {
  AuditLogEntry,
  BulkQuote,
  FaqItem,
  NewsletterSubscriber,
  Product,
  ProductReview,
  PromoCode,
  SolarGuide,
  SupportClaim,
} from '../../types';
import {
  deleteFaq,
  deletePromo,
  deleteReview,
  deleteSolarGuide,
  saveFaq,
  savePromo,
  saveSolarGuide,
  toggleReviewApproval,
  updateBulkQuoteStatus,
  updateSupportClaimStatus,
} from '../../lib/contentService';
import { exportRowsToCsv, formatDate, formatRawCurrency } from '../../lib/format';
import { IMG_GUIDE_CHOOSE } from '../../lib/media';

// ==================== PROMOS PANEL ====================

export function PromosPanel({
  promos,
  onPromosChange,
  onToast,
}: {
  promos: PromoCode[];
  onPromosChange: (promos: PromoCode[]) => void;
  onToast: (m: string) => void;
}) {
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_ngn'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderNgn, setMinOrderNgn] = useState('0');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    try {
      const created = await savePromo({
        code,
        description,
        discountType,
        discountValue: Number(discountValue) || 10,
        minOrderNgn: Number(minOrderNgn) || 0,
        maxUses: maxUses.trim() ? Number(maxUses) : null,
        expiresAt: expiresAt || null,
        active: true,
      });
      onPromosChange([created, ...promos]);
      setCode('');
      setDescription('');
      onToast(`Promo ${created.code} created.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create promo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-6 animate-fade-rise">
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-line bg-surface p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-ink">Create Discount Code</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. SOLAR10)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs uppercase text-ink"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_ngn')}
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
          >
            <option value="percent">Percentage (% off)</option>
            <option value="fixed_ngn">Fixed NGN amount off</option>
          </select>
          <input
            required
            type="number"
            min={1}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="Value (e.g. 10 or 15000)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
          />
          <input
            type="number"
            min={0}
            value={minOrderNgn}
            onChange={(e) => setMinOrderNgn(e.target.value)}
            placeholder="Min order NGN (0 = none)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
          />
          <input
            type="number"
            min={1}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            placeholder="Max uses (optional)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 font-mono text-xs text-ink"
          />
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short note (e.g. Launch week 10% off)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-xs text-ink sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] rounded-full bg-ink px-5 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Create Code'}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {promos.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">No promo codes yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {promos.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">
                    {p.code}{' '}
                    <span className="ml-2 text-xs font-normal text-accent">
                      {p.discountType === 'percent'
                        ? `${p.discountValue}% off`
                        : `${formatRawCurrency(p.discountValue, 'NGN')} off`}
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    {p.description || 'Discount'} · Used {p.usesCount}
                    {p.maxUses ? `/${p.maxUses}` : ''}
                    {p.minOrderNgn > 0
                      ? ` · Min ${formatRawCurrency(p.minOrderNgn, 'NGN')}`
                      : ''}
                    {p.expiresAt ? ` · Exp ${p.expiresAt}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = await savePromo({ ...p, active: !p.active });
                      onPromosChange(promos.map((x) => (x.id === updated.id ? updated : x)));
                    }}
                    className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium cursor-pointer ${
                      p.active ? 'bg-ink text-canvas' : 'border border-line text-muted'
                    }`}
                  >
                    {p.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePromo(p.id);
                      onPromosChange(promos.filter((x) => x.id !== p.id));
                      onToast(`Deleted ${p.code}.`);
                    }}
                    className="flex h-8 w-8 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== INBOX PANEL ====================

export function InboxPanel({
  reviews,
  products,
  quotes,
  claims,
  subscribers,
  onReviewsChange,
  onQuotesChange,
  onClaimsChange,
  onToast,
}: {
  reviews: ProductReview[];
  products: Product[];
  quotes: BulkQuote[];
  claims: SupportClaim[];
  subscribers: NewsletterSubscriber[];
  onReviewsChange: (r: ProductReview[]) => void;
  onQuotesChange: (q: BulkQuote[]) => void;
  onClaimsChange: (c: SupportClaim[]) => void;
  onToast: (m: string) => void;
}) {
  const [subTab, setSubTab] = useState<'reviews' | 'quotes' | 'claims' | 'newsletter'>('reviews');

  return (
    <div className="mt-6 space-y-5 animate-fade-rise">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['reviews', `Reviews (${reviews.length})`],
            ['quotes', `Bulk Quotes (${quotes.length})`],
            ['claims', `Returns & Claims (${claims.length})`],
            ['newsletter', `Newsletter (${subscribers.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
              subTab === id
                ? 'bg-ink text-canvas'
                : 'border border-line bg-surface text-ink-secondary hover:border-line-strong'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'reviews' && (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {reviews.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">No customer reviews yet.</p>
          ) : (
            reviews.map((rev) => {
              const prod = products.find((p) => p.id === rev.productId);
              return (
                <div
                  key={rev.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        <Star className="h-3.5 w-3.5 fill-amber-500" />
                        {rev.rating}
                      </span>
                      <strong className="text-ink">{rev.title || 'Review'}</strong>
                      <span className="text-muted">· {prod?.title ?? 'Product'}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-secondary">{rev.body}</p>
                    <p className="text-[11px] text-muted">
                      {rev.authorName} ({rev.authorEmail}) · {formatDate(rev.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleReviewApproval(rev.id, !rev.approved);
                        onReviewsChange(
                          reviews.map((x) =>
                            x.id === rev.id ? { ...x, approved: !rev.approved } : x,
                          ),
                        );
                      }}
                      className={`min-h-[32px] rounded-full px-3 text-xs font-medium cursor-pointer ${
                        rev.approved ? 'bg-emerald-600 text-white' : 'border border-line text-muted'
                      }`}
                    >
                      {rev.approved ? 'Published' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteReview(rev.id);
                        onReviewsChange(reviews.filter((x) => x.id !== rev.id));
                        onToast('Review deleted.');
                      }}
                      className="flex h-8 w-8 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'quotes' && (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {quotes.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">No bulk quote requests yet.</p>
          ) : (
            quotes.map((q) => (
              <div
                key={q.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-semibold text-ink">
                    {q.companyName || q.contactName}{' '}
                    <span className="font-normal text-muted">({q.countryCode})</span>
                  </p>
                  <p className="text-ink-secondary">{q.itemsNeeded}</p>
                  <p className="text-muted">
                    Qty: {q.estimatedQuantity || '—'} · Budget: {q.budgetRange || '—'} · {q.email}{' '}
                    · {q.phone}
                  </p>
                </div>
                <select
                  value={q.status}
                  onChange={async (e) => {
                    const next = e.target.value as BulkQuote['status'];
                    await updateBulkQuoteStatus(q.id, next);
                    onQuotesChange(quotes.map((x) => (x.id === q.id ? { ...x, status: next } : x)));
                  }}
                  className="min-h-[34px] shrink-0 rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="quoted">Quoted</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'claims' && (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {claims.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">No support or warranty claims yet.</p>
          ) : (
            claims.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1 text-xs">
                  <p className="text-sm font-semibold text-ink">
                    <span className="font-mono">{c.orderRef}</span> ·{' '}
                    <span className="uppercase text-accent">{c.claimType}</span>
                  </p>
                  <p className="text-ink-secondary">{c.description}</p>
                  <p className="text-muted">
                    {c.customerName} ({c.customerEmail}) · {formatDate(c.createdAt)}
                  </p>
                </div>
                <select
                  value={c.status}
                  onChange={async (e) => {
                    const next = e.target.value as SupportClaim['status'];
                    await updateSupportClaimStatus(c.id, next);
                    onClaimsChange(claims.map((x) => (x.id === c.id ? { ...x, status: next } : x)));
                  }}
                  className="min-h-[34px] shrink-0 rounded-full border border-line bg-canvas px-3 text-xs text-ink"
                >
                  <option value="open">Open</option>
                  <option value="reviewing">Reviewing</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'newsletter' && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <span className="text-xs font-semibold text-ink">
              {subscribers.length} subscribers
            </span>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  'classynt-newsletter.csv',
                  ['Email', 'Source', 'Subscribed At'],
                  subscribers.map((s) => [s.email, s.source, s.createdAt]),
                )
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
          {subscribers.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">No subscribers yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {subscribers.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <span className="font-medium text-ink">{s.email}</span>
                  <span className="text-muted">
                    {s.source} · {formatDate(s.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ==================== CONTENT CMS (GUIDES + FAQS) ====================

export function ContentCmsPanel({
  guides,
  faqs,
  onGuidesChange,
  onFaqsChange,
  onToast,
}: {
  guides: SolarGuide[];
  faqs: FaqItem[];
  onGuidesChange: (g: SolarGuide[]) => void;
  onFaqsChange: (f: FaqItem[]) => void;
  onToast: (m: string) => void;
}) {
  const [gTitle, setGTitle] = useState('');
  const [gTag, setGTag] = useState('Sizing Guide');
  const [gExcerpt, setGExcerpt] = useState('');
  const [gContent, setGContent] = useState('');
  const [gImage, setGImage] = useState('');

  const [fCat, setFCat] = useState('Shipping');
  const [fQ, setFQ] = useState('');
  const [fA, setFA] = useState('');

  const handleAddGuide = async (e: FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim() || !gContent.trim()) return;
    const saved = await saveSolarGuide({
      slug: '',
      title: gTitle,
      tag: gTag,
      excerpt: gExcerpt || gContent.slice(0, 120),
      content: gContent,
      coverImageUrl: gImage || IMG_GUIDE_CHOOSE,
      readTimeMinutes: Math.max(2, Math.round(gContent.split(/\s+/).length / 180)),
      published: true,
    });
    onGuidesChange([saved, ...guides]);
    setGTitle('');
    setGExcerpt('');
    setGContent('');
    setGImage('');
    onToast('Solar guide published.');
  };

  const handleAddFaq = async (e: FormEvent) => {
    e.preventDefault();
    if (!fQ.trim() || !fA.trim()) return;
    const saved = await saveFaq({
      category: fCat,
      question: fQ,
      answer: fA,
      sortOrder: faqs.length + 1,
      active: true,
    });
    onFaqsChange([...faqs, saved]);
    setFQ('');
    setFA('');
    onToast('FAQ added.');
  };

  return (
    <div className="mt-6 space-y-8 animate-fade-rise">
      {/* Solar Guides */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink">
          Knowledge Hub / Solar Guides ({guides.length})
        </h2>
        <form onSubmit={handleAddGuide} className="grid gap-3 rounded-xl bg-well p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              type="text"
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
              placeholder="Guide title"
              className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink sm:col-span-2"
            />
            <input
              type="text"
              value={gTag}
              onChange={(e) => setGTag(e.target.value)}
              placeholder="Tag"
              className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
            />
          </div>
          <input
            type="text"
            value={gExcerpt}
            onChange={(e) => setGExcerpt(e.target.value)}
            placeholder="Short summary"
            className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
          />
          <input
            type="text"
            value={gImage}
            onChange={(e) => setGImage(e.target.value)}
            placeholder="Cover image URL (optional)"
            className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
          />
          <textarea
            required
            rows={4}
            value={gContent}
            onChange={(e) => setGContent(e.target.value)}
            placeholder="Write article content (use blank lines between paragraphs, ## for headings)..."
            className="rounded-xl border border-line bg-surface p-3 text-xs text-ink"
          />
          <button
            type="submit"
            className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Publish Guide
          </button>
        </form>

        <div className="divide-y divide-line">
          {guides.map((g) => (
            <div key={g.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <p className="font-semibold text-ink">{g.title}</p>
                <p className="text-muted">
                  {g.tag} · {g.readTimeMinutes} min read
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await deleteSolarGuide(g.id);
                  onGuidesChange(guides.filter((x) => x.id !== g.id));
                  onToast('Guide deleted.');
                }}
                className="flex h-8 w-8 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-ink">
          Storefront FAQs ({faqs.length})
        </h2>
        <form onSubmit={handleAddFaq} className="grid gap-3 rounded-xl bg-well p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={fCat}
              onChange={(e) => setFCat(e.target.value)}
              placeholder="Category"
              className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
            />
            <input
              required
              type="text"
              value={fQ}
              onChange={(e) => setFQ(e.target.value)}
              placeholder="Question"
              className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink sm:col-span-2"
            />
          </div>
          <textarea
            required
            rows={2}
            value={fA}
            onChange={(e) => setFA(e.target.value)}
            placeholder="Clear answer"
            className="rounded-xl border border-line bg-surface p-3 text-xs text-ink"
          />
          <button
            type="submit"
            className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add FAQ
          </button>
        </form>

        <div className="divide-y divide-line">
          {faqs.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-semibold text-ink">
                  <span className="text-accent">[{f.category}]</span> {f.question}
                </p>
                <p className="mt-0.5 text-muted">{f.answer}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await deleteFaq(f.id);
                  onFaqsChange(faqs.filter((x) => x.id !== f.id));
                  onToast('FAQ deleted.');
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ==================== AUDIT LOGS ====================

export function AuditLogsPanel({ logs }: { logs: AuditLogEntry[] }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <h2 className="font-display text-base font-semibold text-ink">Recent Staff Activity</h2>
      {logs.length === 0 ? (
        <p className="mt-3 text-xs text-muted">No staff actions recorded yet.</p>
      ) : (
        <div className="mt-3 divide-y divide-line">
          {logs.slice(0, 20).map((log) => (
            <div key={log.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
              <div>
                <p className="text-ink">
                  <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5 text-accent" />
                  <strong>{log.action}</strong>{' '}
                  {log.entityRef ? <span className="font-mono text-muted">{log.entityRef}</span> : null}
                </p>
                {log.details && <p className="mt-0.5 pl-5 text-muted">{log.details}</p>}
              </div>
              <span className="shrink-0 text-muted">{formatDate(log.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
