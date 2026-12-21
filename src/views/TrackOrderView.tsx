import { useState, type FormEvent } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { FulfillmentStatus, StoreSettings, TrackedOrderSummary } from '../types';
import {
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  formatDate,
  formatRawCurrency,
  getStatusTextColor,
} from '../lib/format';
import { trackOrder } from '../lib/dataService';
import { isSupabaseConfigured } from '../lib/supabase';

interface TrackOrderViewProps {
  settings: StoreSettings;
  onBack: () => void;
}

const STEPS: FulfillmentStatus[] = ['processing', 'dispatched', 'delivered'];

export function TrackOrderView({ settings, onBack }: TrackOrderViewProps) {
  const [orderRef, setOrderRef] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackedOrderSummary | null>(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSearched(false);
    setLoading(true);
    try {
      const found = await trackOrder(orderRef, email);
      setResult(found);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check order status.');
    } finally {
      setLoading(false);
    }
  };

  const activeStepIndex = result ? STEPS.indexOf(result.fulfillmentStatus) : -1;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#5C6268] hover:text-[#121417] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to store</span>
      </button>

      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-[#121417]">
        Track Your Order
      </h1>
      <p className="mt-2 text-sm text-[#5C6268]">
        Enter your Classynt Energy order reference and email to view fulfillment progress and your{' '}
        {settings.logisticsPartner} waybill number.
      </p>

      {!isSupabaseConfigured && (
        <p className="mt-3 text-xs text-[#5C6268]">
          Sample lookup to try: <span className="font-mono text-[#121417]">CE-8492A1</span> with{' '}
          <span className="font-mono text-[#121417]">tunde.adeyemi@example.com</span>
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6 sm:grid-cols-12"
      >
        <div className="sm:col-span-5">
          <label htmlFor="track-ref" className="block text-xs font-medium text-[#3B4046]">
            Order reference
          </label>
          <input
            id="track-ref"
            required
            type="text"
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            placeholder="CE-8492A1"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm uppercase text-[#121417] focus:border-[#121417] focus:outline-none"
          />
        </div>

        <div className="sm:col-span-5">
          <label htmlFor="track-email" className="block text-xs font-medium text-[#3B4046]">
            Email address
          </label>
          <input
            id="track-email"
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
          />
        </div>

        <div className="flex items-end sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#121417] px-4 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>Find</span>
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          {error}
        </p>
      )}

      {searched && !result && (
        <div className="mt-6 rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-8 text-center">
          <p className="font-display text-base font-semibold text-[#121417]">No order matched</p>
          <p className="mt-1 text-sm text-[#5C6268]">
            Double-check both your order reference and the email used at checkout.
          </p>
        </div>
      )}

      {result && (
        <section className="mt-6 rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6 sm:p-8 animate-fade-rise">
          <div className="flex flex-col gap-3 border-b border-[#E4E6E3] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-lg font-medium text-[#121417]">{result.orderRef}</p>
              <p className="text-xs text-[#5C6268]">
                Placed {formatDate(result.createdAt)} · {result.stateRegion}, {result.countryCode}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className={`text-sm font-semibold ${getStatusTextColor(result.fulfillmentStatus)}`}>
                {FULFILLMENT_LABELS[result.fulfillmentStatus]}
              </p>
              <p className="text-xs text-[#5C6268]">
                Payment: {PAYMENT_LABELS[result.paymentStatus]}
              </p>
            </div>
          </div>

          {result.fulfillmentStatus !== 'cancelled' && (
            <div className="mt-6 grid grid-cols-3 gap-2">
              {STEPS.map((step, index) => {
                const reached = activeStepIndex >= index;
                return (
                  <div key={step}>
                    <div
                      className={`h-1.5 rounded-full ${reached ? 'bg-[#121417]' : 'bg-[#E4E6E3]'}`}
                    />
                    <p
                      className={`mt-2 text-xs font-medium ${
                        reached ? 'text-[#121417]' : 'text-[#5C6268]'
                      }`}
                    >
                      {FULFILLMENT_LABELS[step]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-[#F8F9F8] p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#5C6268]">Carrier</p>
              <p className="mt-0.5 font-medium text-[#121417]">{result.carrierName}</p>
            </div>
            <div>
              <p className="text-xs text-[#5C6268]">Waybill / Tracking Number</p>
              <p className="mt-0.5 font-mono font-medium text-[#121417]">
                {result.trackingNumber ?? 'Assigned at dispatch'}
              </p>
            </div>
          </div>

          <ul className="mt-6 divide-y divide-[#E4E6E3]">
            {result.items.map((item, idx) => (
              <li key={`${item.productTitle}-${idx}`} className="flex items-center justify-between py-3 text-sm">
                <span className="text-[#121417]">
                  {item.productTitle}{' '}
                  <span className="text-[#5C6268] tabular-nums">× {item.quantity}</span>
                </span>
                <span className="font-mono text-[#121417] tabular-nums">
                  {formatRawCurrency(item.lineTotalNgn, 'NGN')}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-[#E4E6E3] pt-4 text-sm font-semibold">
            <span>Total Paid ({result.currencyPaid})</span>
            <span className="font-mono tabular-nums">
              {formatRawCurrency(result.totalCharged, result.currencyPaid)}
            </span>
          </div>
        </section>
      )}
    </main>
  );
}
