import { useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, Printer, X } from 'lucide-react';
import type {
  FulfillmentStatus,
  Order,
  PaymentStatus,
  ProcurementStatus,
  ProductSupplierInfo,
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
  isSafeExternalUrl,
  isSafeMediaUrl,
} from '../../lib/format';
import { PROCUREMENT_LABELS, PROCUREMENT_OPTIONS } from '../../lib/alibabaImporter';
import { updateOrderFulfillment } from '../../lib/dataService';
import { InvoiceModal } from '../InvoiceModal';

interface OrderDetailDrawerProps {
  order: Order;
  settings: StoreSettings;
  suppliersMap?: Record<string, ProductSupplierInfo>;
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

export function OrderDetailDrawer({
  order,
  settings,
  suppliersMap = {},
  onClose,
  onUpdated,
}: OrderDetailDrawerProps) {
  const [fulfillmentStatus, setFulfillmentStatus] = useState<FulfillmentStatus>(
    order.fulfillmentStatus,
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(order.paymentStatus);
  const [procurementStatus, setProcurementStatus] = useState<ProcurementStatus>(
    order.procurementStatus ?? 'not_ordered',
  );
  const [supplierOrderRef, setSupplierOrderRef] = useState(order.supplierOrderRef ?? '');
  const [chinaTrackingNumber, setChinaTrackingNumber] = useState(order.chinaTrackingNumber ?? '');
  const [copiedSupplierOrder, setCopiedSupplierOrder] = useState(false);
  const [refundStatus, setRefundStatus] = useState<RefundStatus>(order.refundStatus);
  const [refundAmountNgn, setRefundAmountNgn] = useState(String(order.refundAmountNgn || 0));
  const [refundReason, setRefundReason] = useState(order.refundReason ?? '');
  const [restockItems, setRestockItems] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');
  const [staffNotes, setStaffNotes] = useState(order.staffNotes ?? '');
  const [showInvoice, setShowInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopySupplierSummary = async () => {
    const lines = order.items.map((item) => {
      const sup = item.productId ? suppliersMap[item.productId] : undefined;
      return [
        `- ${item.productTitle}${item.variantLabel ? ` (${item.variantLabel})` : ''} × ${item.quantity}`,
        sup?.supplierSku ? `  Supplier ID: ${sup.supplierSku}` : '',
        sup?.supplierName ? `  Supplier: ${sup.supplierName}` : '',
        sup?.supplierUrl ? `  Link: ${sup.supplierUrl}` : '',
        sup?.supplierNotes ? `  Note: ${sup.supplierNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    });
    const text = `Order ${order.orderRef} Procurement List\nDestination: ${order.stateRegion}, ${order.countryCode}\n\n${lines.join('\n\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSupplierOrder(true);
      window.setTimeout(() => setCopiedSupplierOrder(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateOrderFulfillment(order.id, {
        fulfillmentStatus,
        paymentStatus,
        procurementStatus,
        supplierOrderRef: supplierOrderRef.trim() || null,
        chinaTrackingNumber: chinaTrackingNumber.trim() || null,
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
                <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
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

                <div className="col-span-2 rounded-2xl bg-well p-3.5 text-xs">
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
                  {order.items.map((item, idx) => {
                    const sup = item.productId ? suppliersMap[item.productId] : undefined;
                    return (
                      <li key={idx} className="py-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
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
                        </div>
                        {sup && (sup.supplierUrl || sup.supplierName || sup.costUsd > 0) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-well px-2.5 py-1.5 text-[11px]">
                            <span className="text-muted">
                              {sup.supplierName || 'Supplier'}
                              {sup.costUsd > 0 ? ` · $${sup.costUsd}/unit` : ''}
                              {sup.logisticsCostNgn > 0
                                ? ` · ~${formatRawCurrency(sup.logisticsCostNgn, 'NGN')} freight`
                                : ''}
                            </span>
                            {sup.supplierUrl && isSafeExternalUrl(sup.supplierUrl) && (
                              <a
                                href={sup.supplierUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                              >
                                <span>Order from supplier</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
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
                  <p className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#92400E] dark:border-[#78350F] dark:bg-[#261B07] dark:text-[#FDE68A]">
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

                {/* Supplier Procurement & China -> Nigeria Logistics */}
                <div className="rounded-2xl border border-accent/30 bg-well p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      Supplier Procurement (China → Nigeria)
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopySupplierSummary()}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-ink cursor-pointer"
                    >
                      {copiedSupplierOrder ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedSupplierOrder ? 'Copied list' : 'Copy for supplier'}</span>
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted">Procurement stage</label>
                    <select
                      value={procurementStatus}
                      onChange={(e) => setProcurementStatus(e.target.value as ProcurementStatus)}
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                    >
                      {PROCUREMENT_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {PROCUREMENT_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={supplierOrderRef}
                      onChange={(e) => setSupplierOrderRef(e.target.value)}
                      placeholder="Alibaba order ID"
                      className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                    />
                    <input
                      type="text"
                      value={chinaTrackingNumber}
                      onChange={(e) => setChinaTrackingNumber(e.target.value)}
                      placeholder="China → NG waybill"
                      className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                    />
                  </div>
                </div>

                {/* Refund Tracking */}
                <div className="rounded-2xl border border-line bg-well p-4 space-y-3">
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
