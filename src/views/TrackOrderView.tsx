import { useState, type FormEvent } from 'react';
import { ArrowLeft, Search, Truck } from 'lucide-react';
import type { StoreSettings, SupportClaim, TrackedOrderSummary } from '../types';
import {
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  REFUND_LABELS,
  formatDate,
  formatRawCurrency,
  getPaymentTextColor,
  getStatusTextColor,
} from '../lib/format';
import { trackOrder } from '../lib/dataService';
import { submitSupportClaim } from '../lib/contentService';

interface TrackOrderViewProps {
  settings: StoreSettings;
  onBack: () => void;
}

const PROGRESS_STEPS = ['processing', 'dispatched', 'delivered'] as const;

export function TrackOrderView({ settings, onBack }: TrackOrderViewProps) {
  const [orderRef, setOrderRef] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackedOrderSummary | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Claim / Return / Cancel request form
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimType, setClaimType] = useState<SupportClaim['claimType']>('cancellation');
  const [claimName, setClaimName] = useState('');
  const [claimDesc, setClaimDesc] = useState('');
  const [claimPhoto, setClaimPhoto] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimDone, setClaimDone] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotFound(false);
    setResult(null);
    setLoading(true);
    try {
      const match = await trackOrder(orderRef, email);
      if (!match) setNotFound(true);
      else setResult(match);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up order.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!claimName.trim() || !claimDesc.trim()) return;
    setClaimBusy(true);
    setClaimDone(null);
    try {
      await submitSupportClaim({
        orderRef: result?.orderRef || orderRef,
        customerName: claimName,
        customerEmail: email,
        claimType,
        description: claimDesc,
        photoUrl: claimPhoto,
      });
      setClaimDone('Your request has been logged. Our team will reach out within 24 hours.');
      setClaimDesc('');
      setClaimPhoto('');
      setShowClaimForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setClaimBusy(false);
    }
  };

  const currentStepIdx = result
    ? PROGRESS_STEPS.indexOf(result.fulfillmentStatus as (typeof PROGRESS_STEPS)[number])
    : -1;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-rise">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-muted hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to storefront</span>
      </button>

      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-ink">
        Track Order &amp; Returns
      </h1>
      <p className="mt-2 text-sm text-muted">
        Enter your order reference and checkout email to view live {settings.logisticsPartner}{' '}
        dispatch status, refund updates, or request a cancellation/warranty claim.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-6 sm:grid-cols-12"
      >
        <div className="min-w-0 sm:col-span-4">
          <label htmlFor="track-ref" className="block text-xs font-medium text-ink-secondary">
            Order reference
          </label>
          <input
            id="track-ref"
            required
            type="text"
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            placeholder="CE-8492A1"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm uppercase text-ink"
          />
        </div>

        <div className="min-w-0 sm:col-span-5">
          <label htmlFor="track-email" className="block text-xs font-medium text-ink-secondary">
            Checkout email
          </label>
          <input
            id="track-email"
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
        </div>

        <div className="flex min-w-0 items-end sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-sm font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? 'Checking...' : 'Track'}</span>
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
          {error}
        </p>
      )}
      {claimDone && (
        <p role="status" className="mt-5 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-sm text-[#15803D] dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80]">
          {claimDone}
        </p>
      )}

      {notFound && (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
          No matching order was found. Double-check your reference (for example{' '}
          <span className="font-mono text-ink">CE-8492A1</span>) and email address.
        </div>
      )}

      {result && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8 animate-fade-rise">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="font-mono text-lg font-medium text-ink">{result.orderRef}</p>
              <p className="text-xs text-muted">
                Placed {formatDate(result.createdAt)} ·{' '}
                {[result.lgaDistrict, result.stateRegion, result.countryCode].filter(Boolean).join(', ')}
                {result.digitalAddress ? ` · ${result.digitalAddress}` : ''}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className={`text-sm font-semibold ${getStatusTextColor(result.fulfillmentStatus)}`}>
                {FULFILLMENT_LABELS[result.fulfillmentStatus]}
              </p>
              <p className={`text-xs ${getPaymentTextColor(result.paymentStatus)}`}>
                Payment: {PAYMENT_LABELS[result.paymentStatus]}
              </p>
              {result.refundStatus !== 'none' && (
                <p className="mt-0.5 text-xs font-medium text-[#7C3AED] dark:text-[#C4B5FD]">
                  {REFUND_LABELS[result.refundStatus]}
                  {result.refundAmountNgn > 0 ? ` (${formatRawCurrency(result.refundAmountNgn, 'NGN')})` : ''}
                </p>
              )}
            </div>
          </div>

          {result.fulfillmentStatus !== 'cancelled' && (
            <div className="mt-6 grid grid-cols-3 gap-3">
              {PROGRESS_STEPS.map((step, idx) => {
                const done = currentStepIdx >= idx;
                return (
                  <div key={step} className="flex flex-col gap-1.5">
                    <div className={`h-1.5 rounded-full transition-colors ${done ? 'bg-ink' : 'bg-line'}`} />
                    <span className={`text-xs ${done ? 'font-medium text-ink' : 'text-muted'}`}>
                      {FULFILLMENT_LABELS[step]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex items-start gap-3 rounded-xl bg-well p-4 text-sm">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <div>
              <p className="font-medium text-ink">{result.carrierName}</p>
              <p className="mt-0.5 font-mono text-xs text-ink-secondary">
                {result.trackingNumber
                  ? `Waybill: ${result.trackingNumber}`
                  : 'Tracking number will appear once dispatched.'}
              </p>
            </div>
          </div>

          <ul className="mt-6 divide-y divide-line">
            {result.items.map((item, i) => (
              <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="text-ink">
                  {item.productTitle}
                  {item.variantLabel ? ` (${item.variantLabel})` : ''}{' '}
                  <span className="text-muted">× {item.quantity}</span>
                </span>
                <span className="font-mono text-ink tabular-nums">
                  {formatRawCurrency(item.lineTotalNgn, 'NGN')}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
            {result.discountNgn > 0 && (
              <div className="flex justify-between text-xs text-[#15803D] dark:text-[#4ADE80]">
                <span>Discount ({result.discountCode})</span>
                <span className="font-mono">-{formatRawCurrency(result.discountNgn, 'NGN')}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold">
              <span className="text-ink">Total ({result.currencyPaid})</span>
              <span className="font-mono text-ink tabular-nums">
                {formatRawCurrency(result.totalCharged, result.currencyPaid)}
              </span>
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            {!showClaimForm ? (
              <button
                type="button"
                onClick={() => setShowClaimForm(true)}
                className="text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                Need to cancel, return, or report a damaged item? Open a request →
              </button>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-3 rounded-xl bg-well p-4">
                <p className="text-xs font-semibold text-ink">
                  Order Request ({result.orderRef})
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    value={claimType}
                    onChange={(e) => setClaimType(e.target.value as SupportClaim['claimType'])}
                    className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
                  >
                    <option value="cancellation">Cancel order</option>
                    <option value="return">7-day return request</option>
                    <option value="damaged">Item arrived damaged</option>
                    <option value="warranty">12-month warranty claim</option>
                  </select>
                  <input
                    required
                    type="text"
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    placeholder="Your full name"
                    className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-xs text-ink"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  value={claimDesc}
                  onChange={(e) => setClaimDesc(e.target.value)}
                  placeholder="Describe the issue or reason briefly..."
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                />
                <input
                  type="url"
                  value={claimPhoto}
                  onChange={(e) => setClaimPhoto(e.target.value)}
                  placeholder="Optional photo link (Google Drive / image URL)"
                  className="min-h-[38px] w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={claimBusy}
                    className="min-h-[38px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer"
                  >
                    {claimBusy ? 'Sending...' : 'Submit Request'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="min-h-[38px] rounded-full border border-line px-4 text-xs text-muted cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
