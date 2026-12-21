import { CheckCircle2 } from 'lucide-react';
import type { Order, StoreSettings } from '../types';
import { formatRawCurrency } from '../lib/format';

interface OrderConfirmationViewProps {
  orderRef: string;
  order: Order | null;
  simulated?: boolean;
  settings: StoreSettings;
  onContinueShopping: () => void;
  onTrackOrder: () => void;
}

export function OrderConfirmationView({
  orderRef,
  order,
  simulated,
  settings,
  onContinueShopping,
  onTrackOrder,
}: OrderConfirmationViewProps) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <div className="rounded-3xl border border-[#E4E6E3] bg-[#FFFFFF] p-8 sm:p-10">
        <CheckCircle2 className="h-9 w-9 text-[#15803D]" strokeWidth={1.75} />
        <p className="mt-4 text-xs font-medium text-[#5C6268]">
          Order Confirmed · {simulated ? 'Preview mode' : 'Payment verified'}
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#121417]">
          Thank you for your order.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5C6268]">
          We have received order <span className="font-mono font-medium text-[#121417]">{orderRef}</span>.
          Our fulfillment team is preparing your items for dispatch via {settings.logisticsPartner}.
        </p>

        {order && (
          <div className="mt-8 border-t border-[#E4E6E3] pt-6">
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#5C6268]">Recipient</dt>
                <dd className="mt-0.5 font-medium text-[#121417]">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Destination</dt>
                <dd className="mt-0.5 font-medium text-[#121417]">
                  {order.stateRegion}, {order.countryCode}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Total Paid</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#121417] tabular-nums">
                  {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5C6268]">Carrier</dt>
                <dd className="mt-0.5 font-medium text-[#121417]">{order.carrierName}</dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onTrackOrder}
            className="min-h-[44px] rounded-full bg-[#121417] px-6 py-2.5 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
          >
            Track this order
          </button>
          <button
            type="button"
            onClick={onContinueShopping}
            className="min-h-[44px] rounded-full border border-[#E4E6E3] bg-[#FFFFFF] px-6 py-2.5 text-sm font-medium text-[#121417] transition-colors hover:border-[#121417] cursor-pointer"
          >
            Continue shopping
          </button>
        </div>
      </div>
    </main>
  );
}
