import { useState } from 'react';
import { Building2, CheckCircle2, MessageCircle, Printer } from 'lucide-react';
import type { CurrencyCode, Order, StoreSettings } from '../types';
import { formatRawCurrency } from '../lib/format';
import { InvoiceModal } from '../components/InvoiceModal';

interface OrderConfirmationViewProps {
  orderRef: string;
  order: Order | null;
  simulated?: boolean;
  bankTransfer?: boolean;
  amount?: number;
  currency?: CurrencyCode;
  createdAccountEmail?: string;
  settings: StoreSettings;
  onContinueShopping: () => void;
  onTrackOrder: () => void;
}

export function OrderConfirmationView({
  orderRef,
  order,
  simulated,
  bankTransfer,
  amount,
  currency,
  createdAccountEmail,
  settings,
  onContinueShopping,
  onTrackOrder,
}: OrderConfirmationViewProps) {
  const [showInvoice, setShowInvoice] = useState(false);

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24 animate-fade-rise">
      <div className="rounded-3xl border border-line bg-surface p-8 sm:p-10">
        {bankTransfer ? (
          <Building2 className="h-9 w-9 text-accent" strokeWidth={1.75} />
        ) : (
          <CheckCircle2 className="h-9 w-9 text-[#15803D] dark:text-[#4ADE80]" strokeWidth={1.75} />
        )}
        <p className="mt-4 text-xs font-medium text-muted">
          {bankTransfer
            ? 'Awaiting Bank Transfer'
            : simulated
              ? 'Order Confirmed · Preview mode'
              : 'Order Confirmed · Payment verified'}
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">
          Thank you for your order.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your order reference is{' '}
          <span className="font-mono font-medium text-ink">{orderRef}</span>.{' '}
          {bankTransfer
            ? 'Please complete the transfer below so our team can dispatch your package.'
            : `Our fulfillment team is preparing your items for dispatch via ${settings.logisticsPartner}.`}
        </p>

        {createdAccountEmail && (
          <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-xs text-ink">
            Your customer account for <strong>{createdAccountEmail}</strong> has been created. Sign in
            anytime under <strong>Account</strong> to view order history and saved addresses.
          </div>
        )}

        {bankTransfer && (
          <div className="mt-6 rounded-2xl border border-line bg-well/60 p-5 text-sm space-y-2">
            <p className="font-display font-semibold text-ink">Bank Transfer Instructions</p>
            {settings.bankName && (
              <p className="text-xs text-ink-secondary">
                Bank: <strong className="text-ink">{settings.bankName}</strong>
              </p>
            )}
            <p className="text-xs text-ink-secondary">
              Account Name: <strong className="text-ink">{settings.bankAccountName}</strong>
            </p>
            {settings.bankAccountNumber && (
              <p className="text-xs text-ink-secondary">
                Account Number:{' '}
                <strong className="font-mono text-sm text-ink">{settings.bankAccountNumber}</strong>
              </p>
            )}
            {(amount !== undefined || order) && (
              <p className="text-xs text-ink-secondary">
                Amount to Transfer:{' '}
                <strong className="font-mono text-ink">
                  {formatRawCurrency(
                    order ? order.totalCharged : amount ?? 0,
                    order ? order.currencyPaid : currency ?? 'NGN',
                  )}
                </strong>
              </p>
            )}
            <p className="text-xs text-ink-secondary">
              Narration / Reference: <strong className="font-mono text-ink">{orderRef}</strong>
            </p>
            <p className="pt-1 text-xs text-muted">{settings.bankInstructions}</p>
          </div>
        )}

        {order && (
          <div className="mt-8 border-t border-line pt-6">
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Recipient</dt>
                <dd className="mt-0.5 font-medium text-ink">{order.recipientName || order.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Destination</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {[order.lgaDistrict, order.stateRegion, order.countryCode].filter(Boolean).join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Total</dt>
                <dd className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                  {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Carrier</dt>
                <dd className="mt-0.5 font-medium text-ink">{order.carrierName}</dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onTrackOrder}
            className="min-h-[44px] rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-canvas hover:opacity-90 cursor-pointer"
          >
            Track this order
          </button>
          {order && (
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-ink cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Invoice / PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={onContinueShopping}
            className="min-h-[44px] rounded-full border border-line bg-surface px-6 py-2.5 text-sm font-medium text-ink hover:border-ink cursor-pointer"
          >
            Continue shopping
          </button>
          {settings.whatsappNumber.replace(/[^\d]/g, '') && (
            <a
              href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                `Hello ${settings.brandName}, I just placed order *${orderRef}*` +
                  (order ? ` for ${formatRawCurrency(order.totalCharged, order.currencyPaid)}` : '') +
                  `. Please confirm receipt.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#16A34A] px-5 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Send order on WhatsApp</span>
            </a>
          )}
        </div>
      </div>

      {showInvoice && order && (
        <InvoiceModal order={order} settings={settings} onClose={() => setShowInvoice(false)} />
      )}
    </main>
  );
}
