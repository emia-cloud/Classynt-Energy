import { Printer, X } from 'lucide-react';
import type { Order, StoreSettings } from '../types';
import { formatDate, formatRawCurrency } from '../lib/format';

interface InvoiceModalProps {
  order: Order;
  settings: StoreSettings;
  onClose: () => void;
}

export function InvoiceModal({ order, settings, onClose }: InvoiceModalProps) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice for ${order.orderRef}`}
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 text-[#121417] shadow-2xl sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between border-b border-[#E4E6E3] pb-4 no-print">
          <p className="text-xs font-medium text-[#5C6268]">Printable Invoice / Packing Slip</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#121417] px-4 text-xs font-medium text-white cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#5C6268] hover:bg-[#F2F3F2] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Invoice body */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight">{settings.brandName}</h2>
              <p className="mt-1 text-xs text-[#5C6268]">{settings.businessAddress}</p>
              <p className="text-xs text-[#5C6268]">
                {settings.supportEmail} · {settings.whatsappNumber}
              </p>
              {settings.taxIdLabel && (
                <p className="mt-1 font-mono text-xs text-[#5C6268]">{settings.taxIdLabel}</p>
              )}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs uppercase tracking-wider text-[#5C6268]">Invoice</p>
              <p className="font-mono text-lg font-semibold">{order.orderRef}</p>
              <p className="text-xs text-[#5C6268]">Date: {formatDate(order.createdAt)}</p>
              <p className="mt-1 text-xs font-medium capitalize text-[#15803D]">
                Payment: {order.paymentStatus} ({order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Flutterwave'})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#F8F9F8] p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-semibold text-[#121417]">Bill &amp; Ship To</p>
              <p className="mt-1 font-medium">{order.recipientName || order.customerName}</p>
              <p>{order.deliveryAddress}</p>
              {order.landmark && <p>Landmark: {order.landmark}</p>}
              {order.digitalAddress && <p className="font-mono">GhanaPostGPS: {order.digitalAddress}</p>}
              <p>
                {[order.lgaDistrict, order.stateRegion, order.countryCode].filter(Boolean).join(', ')}
              </p>
              {order.postalCode && <p>Postal Code: {order.postalCode}</p>}
            </div>
            <div>
              <p className="font-semibold text-[#121417]">Contact &amp; Dispatch</p>
              <p className="mt-1">{order.customerEmail}</p>
              <p className="font-mono">{order.customerPhone}</p>
              <p className="mt-2">Carrier: {order.carrierName}</p>
              {order.trackingNumber && <p className="font-mono">Waybill: {order.trackingNumber}</p>}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="border-b border-[#E4E6E3] text-[#5C6268]">
                <tr>
                  <th className="py-2">Item</th>
                  <th className="py-2">SKU</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit (NGN)</th>
                  <th className="py-2 text-right">Total (NGN)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6E3]">
                {order.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2.5 font-medium">
                      {item.productTitle}
                      {item.variantLabel ? ` — ${item.variantLabel}` : ''}
                    </td>
                    <td className="py-2.5 font-mono text-[#5C6268]">{item.productSku}</td>
                    <td className="py-2.5 text-right font-mono">{item.quantity}</td>
                    <td className="py-2.5 text-right font-mono">{formatRawCurrency(item.unitPriceNgn, 'NGN')}</td>
                    <td className="py-2.5 text-right font-mono">{formatRawCurrency(item.lineTotalNgn, 'NGN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ml-auto max-w-xs space-y-1.5 border-t border-[#E4E6E3] pt-3 text-xs">
            <div className="flex justify-between"><span className="text-[#5C6268]">Subtotal</span><span className="font-mono">{formatRawCurrency(order.subtotalNgn, 'NGN')}</span></div>
            {order.discountNgn > 0 && (
              <div className="flex justify-between text-[#15803D]"><span>Discount ({order.discountCode})</span><span className="font-mono">-{formatRawCurrency(order.discountNgn, 'NGN')}</span></div>
            )}
            <div className="flex justify-between"><span className="text-[#5C6268]">Shipping</span><span className="font-mono">{order.shippingFeeNgn === 0 ? 'Free' : formatRawCurrency(order.shippingFeeNgn, 'NGN')}</span></div>
            {order.taxNgn > 0 && (
              <div className="flex justify-between"><span className="text-[#5C6268]">VAT ({settings.vatPercent}%)</span><span className="font-mono">{formatRawCurrency(order.taxNgn, 'NGN')}</span></div>
            )}
            <div className="flex justify-between border-t border-[#E4E6E3] pt-2 text-sm font-semibold">
              <span>Total Paid ({order.currencyPaid})</span>
              <span className="font-mono">{formatRawCurrency(order.totalCharged, order.currencyPaid)}</span>
            </div>
            {order.refundAmountNgn > 0 && (
              <div className="flex justify-between text-[#7C3AED]">
                <span>Refunded</span>
                <span className="font-mono">-{formatRawCurrency(order.refundAmountNgn, 'NGN')}</span>
              </div>
            )}
          </div>

          <p className="border-t border-[#E4E6E3] pt-4 text-center text-[11px] text-[#5C6268]">
            Thank you for choosing {settings.brandName}. Hardware carries a 12-month warranty.
          </p>
        </div>
      </div>
    </div>
  );
}
