import { useState, type FormEvent } from 'react';
import { Printer, X } from 'lucide-react';
import type {
  FulfillmentStatus,
  Order,
  PaymentStatus,
  RefundStatus,
  StoreSettings,
} from '../../types';
import {
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  REFUND_LABELS,
  formatDate,
  formatRawCurrency,
  getPaymentTextColor,
} from '../../lib/format';
import { updateOrderFulfillment } from '../../lib/dataService';
import { InvoiceModal } from '../InvoiceModal';

interface OrderDetailDrawerProps {
  order: Order;
  settings: StoreSettings;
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

const PAYMENT_OPTIONS: PaymentStatus[] = ['pending', 'paid', 'failed', 'refunded'];
const REFUND_OPTIONS: RefundStatus[] = ['none', 'requested', 'partial', 'refunded'];

export function OrderDetailDrawer({ order, settings, onClose, onUpdated }: OrderDetailDrawerProps) {
  const [fulfillmentStatus, setFulfillmentStatus] = useState<FulfillmentStatus>(
    order.fulfillmentStatus,
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(order.paymentStatus);
  const [refundStatus, setRefundStatus] = useState<RefundStatus>(order.refundStatus);
  const [refundAmountNgn, setRefundAmountNgn] = useState(String(order.refundAmountNgn || 0));
  const [refundReason, setRefundReason] = useState(order.refundReason ?? '');
  const [restockItems, setRestockItems] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');
  const [staffNotes, setStaffNotes] = useState(order.staffNotes ?? '');
  const [showInvoice, setShowInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateOrderFulfillment(order.id, {
        fulfillmentStatus,
        paymentStatus,
        refundStatus,
        refundAmountNgn: Number(refundAmountNgn) || 0,
        refundReason: refundReason.trim() || null,
        restockItems,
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
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${order.orderRef}`}
      >
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
        <aside className="relative flex h-full w-full max-w-lg flex-col bg-surface text-ink shadow-2xl animate-drawer-in">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div>
              <h2 className="font-mono text-lg font-medium text-ink">{order.orderRef}</h2>
              <p className="text-xs text-muted">
                Placed {formatDate(order.createdAt)} ·{' '}
                {order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Flutterwave'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                title="Print invoice / packing slip"
                className="flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Invoice</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close order details"
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary hover:bg-well cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <section className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted">Customer</p>
                  <p className="mt-0.5 font-medium text-ink">{order.customerName}</p>
                  <p className="text-xs text-muted">{order.customerEmail}</p>
                  <p className="text-xs font-mono text-muted">{order.customerPhone}</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Payment</p>
                  <p className={`mt-0.5 font-medium ${getPaymentTextColor(order.paymentStatus)}`}>
                    {PAYMENT_LABELS[order.paymentStatus]}
                  </p>
                  <p className="font-mono text-xs text-ink tabular-nums">
                    {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                  </p>
                  {order.flwTxRef && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                      {order.flwTxRef}
                    </p>
                  )}
                </div>

                <div className="col-span-2 rounded-2xl bg-well/60 p-3.5 text-xs">
                  <p className="font-semibold text-ink">
                    Delivery Address ({order.carrierName})
                  </p>
                  {order.recipientName && order.recipientName !== order.customerName && (
                    <p className="mt-1 text-ink-secondary">
                      Recipient: <strong>{order.recipientName}</strong>
                    </p>
                  )}
                  <p className="mt-1 text-ink-secondary">{order.deliveryAddress}</p>
                  <p className="text-muted">
                    {[order.lgaDistrict, order.stateRegion, order.countryCode]
                      .filter(Boolean)
                      .join(', ')}
                    {order.postalCode ? ` · Postal: ${order.postalCode}` : ''}
                  </p>
                  {order.digitalAddress && (
                    <p className="mt-0.5 font-mono text-accent">
                      GhanaPostGPS: {order.digitalAddress}
                    </p>
                  )}
                  {order.landmark && (
                    <p className="mt-0.5 text-muted">Landmark: {order.landmark}</p>
                  )}
                  {order.deliveryNotes && (
                    <p className="mt-1 italic text-muted">Note: &ldquo;{order.deliveryNotes}&rdquo;</p>
                  )}
                </div>
              </section>

              <section className="border-t border-line pt-4">
                <p className="text-xs font-semibold text-ink">Items &amp; Totals</p>
                <ul className="mt-2 divide-y divide-line text-sm">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-medium text-ink">
                          {item.productTitle}
                          {item.variantLabel ? (
                            <span className="ml-1 text-xs text-muted">({item.variantLabel})</span>
                          ) : null}
                        </p>
                        <p className="font-mono text-xs text-muted">
                          {item.productSku} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-ink tabular-nums">
                        {formatRawCurrency(item.lineTotalNgn, 'NGN')}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-muted">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatRawCurrency(order.subtotalNgn, 'NGN')}</span>
                  </div>
                  {order.discountNgn > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Discount {order.discountCode ? `(${order.discountCode})` : ''}</span>
                      <span className="font-mono">-{formatRawCurrency(order.discountNgn, 'NGN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className="font-mono">
                      {order.shippingFeeNgn === 0
                        ? 'Free'
                        : formatRawCurrency(order.shippingFeeNgn, 'NGN')}
                    </span>
                  </div>
                  {order.taxNgn > 0 && (
                    <div className="flex justify-between">
                      <span>VAT</span>
                      <span className="font-mono">{formatRawCurrency(order.taxNgn, 'NGN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 font-semibold text-ink">
                    <span>Total (NGN base)</span>
                    <span className="font-mono">{formatRawCurrency(order.totalNgn, 'NGN')}</span>
                  </div>
                </div>
              </section>

              <section className="space-y-4 border-t border-line pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Payment status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none cursor-pointer"
                    >
                      {PAYMENT_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {PAYMENT_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Fulfillment status
                    </label>
                    <select
                      value={fulfillmentStatus}
                      onChange={(e) => setFulfillmentStatus(e.target.value as FulfillmentStatus)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {FULFILLMENT_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {order.paymentMethod === 'bank_transfer' && order.paymentStatus === 'pending' && (
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
                    Setting Payment to <strong>Paid</strong> confirms this bank transfer and
                    automatically deducts item stock.
                  </p>
                )}

                <div>
                  <label className="block text-xs font-medium text-ink-secondary">
                    {order.carrierName} waybill / tracking number
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="GIGL-LG-XXXXXX"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </div>

                {/* Refund Tracking */}
                <div className="rounded-2xl border border-line bg-well/40 p-4 space-y-3">
                  <p className="text-xs font-semibold text-ink">Refund Tracking</p>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={refundStatus}
                      onChange={(e) => setRefundStatus(e.target.value as RefundStatus)}
                      className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                    >
                      {REFUND_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {REFUND_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={refundAmountNgn}
                      onChange={(e) => setRefundAmountNgn(e.target.value)}
                      placeholder="Amount (NGN)"
                      className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                    />
                  </div>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Reason / Flutterwave refund ref"
                    className="min-h-[38px] w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                  />
                  <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restockItems}
                      onChange={(e) => setRestockItems(e.target.checked)}
                      className="h-3.5 w-3.5 accent-accent"
                    />
                    <span>Return these item quantities back to inventory stock</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary">
                    Internal staff notes
                  </label>
                  <textarea
                    rows={3}
                    value={staffNotes}
                    onChange={(e) => setStaffNotes(e.target.value)}
                    placeholder="Hub handoff details, dispatch date, or customer note"
                    className="mt-1 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </div>
              </section>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-full border border-line px-5 text-xs font-medium text-ink-secondary hover:border-line-strong cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Updating...' : 'Save Order Update'}
              </button>
            </div>
          </form>
        </aside>
      </div>

      {showInvoice && (
        <InvoiceModal order={order} settings={settings} onClose={() => setShowInvoice(false)} />
      )}
    </>
  );
}
