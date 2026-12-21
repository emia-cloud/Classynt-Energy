import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { FulfillmentStatus, Order } from '../../types';
import {
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  formatDate,
  formatRawCurrency,
  getPaymentTextColor,
} from '../../lib/format';
import { updateOrderFulfillment } from '../../lib/dataService';

interface OrderDetailDrawerProps {
  order: Order;
  onClose: () => void;
  onUpdated: (order: Order) => void;
}

const STATUS_OPTIONS: FulfillmentStatus[] = [
  'awaiting_payment',
  'processing',
  'dispatched',
  'delivered',
  'cancelled',
];

export function OrderDetailDrawer({ order, onClose, onUpdated }: OrderDetailDrawerProps) {
  const [fulfillmentStatus, setFulfillmentStatus] = useState<FulfillmentStatus>(
    order.fulfillmentStatus,
  );
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');
  const [staffNotes, setStaffNotes] = useState(order.staffNotes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateOrderFulfillment(order.id, {
        fulfillmentStatus,
        trackingNumber: trackingNumber.trim() || null,
        staffNotes: staffNotes.trim() || null,
      });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${order.orderRef}`}
    >
      <div className="fixed inset-0 bg-[#121417]/35" onClick={onClose} aria-hidden="true" />
      <aside className="relative flex h-full w-full max-w-lg flex-col bg-[#FFFFFF] shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-[#E4E6E3] px-6 py-4">
          <div>
            <h2 className="font-mono text-lg font-medium text-[#121417]">{order.orderRef}</h2>
            <p className="text-xs text-[#5C6268]">Placed {formatDate(order.createdAt)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#3B4046] hover:bg-[#F2F3F2] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {error && (
              <p className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
                {error}
              </p>
            )}

            <section className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#5C6268]">Customer</p>
                <p className="mt-0.5 font-medium text-[#121417]">{order.customerName}</p>
                <p className="text-xs text-[#5C6268]">{order.customerEmail}</p>
                <p className="text-xs text-[#5C6268]">{order.customerPhone}</p>
              </div>
              <div>
                <p className="text-xs text-[#5C6268]">Payment</p>
                <p className={`mt-0.5 font-medium ${getPaymentTextColor(order.paymentStatus)}`}>
                  {PAYMENT_LABELS[order.paymentStatus]}
                </p>
                <p className="font-mono text-xs text-[#121417] tabular-nums">
                  {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                </p>
                {order.flwTxRef && (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[#5C6268]">
                    {order.flwTxRef}
                  </p>
                )}
              </div>
              <div className="col-span-2">
                <p className="text-xs text-[#5C6268]">Delivery Address ({order.carrierName})</p>
                <p className="mt-0.5 text-[#121417]">
                  {order.deliveryAddress}, {order.stateRegion}, {order.countryCode}
                </p>
              </div>
            </section>

            <section className="border-t border-[#E4E6E3] pt-4">
              <p className="text-xs font-semibold text-[#121417]">Items</p>
              <ul className="mt-2 divide-y divide-[#E4E6E3] text-sm">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-[#121417]">{item.productTitle}</p>
                      <p className="font-mono text-xs text-[#5C6268]">
                        {item.productSku} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono text-[#121417] tabular-nums">
                      {formatRawCurrency(item.lineTotalNgn, 'NGN')}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-4 border-t border-[#E4E6E3] pt-4">
              <div>
                <label className="block text-xs font-medium text-[#3B4046]">
                  Fulfillment status
                </label>
                <select
                  value={fulfillmentStatus}
                  onChange={(e) => setFulfillmentStatus(e.target.value as FulfillmentStatus)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none cursor-pointer"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {FULFILLMENT_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">
                  {order.carrierName} waybill / tracking number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="GIGL-LG-XXXXXX"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3B4046]">
                  Internal staff notes
                </label>
                <textarea
                  rows={3}
                  value={staffNotes}
                  onChange={(e) => setStaffNotes(e.target.value)}
                  placeholder="Hub handoff details, dispatch date, or customer note"
                  className="mt-1 w-full rounded-xl border border-[#E4E6E3] px-3.5 py-2.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>
            </section>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E6E3] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-full border border-[#E4E6E3] px-5 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] rounded-full bg-[#121417] px-6 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Updating...' : 'Save Dispatch Update'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
