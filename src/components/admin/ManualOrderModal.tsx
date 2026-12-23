import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { CurrencyCode, Order, PaymentMethod, PaymentStatus, Product, StoreSettings } from '../../types';
import { createManualOrder } from '../../lib/dataService';
import { formatRawCurrency } from '../../lib/format';

interface ManualOrderModalProps {
  products: Product[];
  settings: StoreSettings;
  onClose: () => void;
  onCreated: (order: Order) => void;
}

export function ManualOrderModal({ products, settings, onClose, onCreated }: ManualOrderModalProps) {
  const activeProducts = products.filter((p) => p.active);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [countryCode, setCountryCode] = useState<'NG' | 'GH'>('NG');
  const [stateRegion, setStateRegion] = useState('Lagos');
  const [lgaDistrict, setLgaDistrict] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [productId, setProductId] = useState(activeProducts[0]?.id ?? '');
  const [qty, setQty] = useState(1);
  const [shippingFeeNgn, setShippingFeeNgn] = useState(6500);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [staffNotes, setStaffNotes] = useState('WhatsApp / Phone order');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProduct = activeProducts.find((p) => p.id === productId);
  const currencyPaid: CurrencyCode = countryCode === 'GH' ? 'GHS' : 'NGN';
  const subtotalNgn = (selectedProduct?.priceNgn ?? 0) * Math.max(1, qty);
  const totalNgn = subtotalNgn + Math.max(0, shippingFeeNgn);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      setError('Select a product.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await createManualOrder({
        customerName,
        customerEmail: customerEmail || 'phone-order@classynt.com',
        customerPhone,
        countryCode,
        stateRegion,
        lgaDistrict,
        deliveryAddress,
        currencyPaid,
        exchangeRateUsed: settings.ngnToGhsRate,
        shippingFeeNgn,
        paymentMethod,
        paymentStatus,
        carrierName: settings.logisticsPartner,
        staffNotes,
        items: [{ product: selectedProduct, quantity: Math.max(1, qty) }],
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create order.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-line bg-surface p-6 text-ink shadow-2xl space-y-4 animate-fade-rise"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="font-display text-lg font-semibold">Create Manual / WhatsApp Order</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-well cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer full name *"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
          <input
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Phone / WhatsApp *"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="Customer email (optional)"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink sm:col-span-2"
          />
          <select
            value={countryCode}
            onChange={(e) => {
              const next = e.target.value as 'NG' | 'GH';
              setCountryCode(next);
              setShippingFeeNgn(next === 'GH' ? 24000 : 6500);
            }}
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          >
            <option value="NG">Nigeria (NGN)</option>
            <option value="GH">Ghana (GHS)</option>
          </select>
          <input
            required
            value={stateRegion}
            onChange={(e) => setStateRegion(e.target.value)}
            placeholder="State / Region *"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
          <input
            value={lgaDistrict}
            onChange={(e) => setLgaDistrict(e.target.value)}
            placeholder="LGA / District"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
          <input
            required
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Delivery address *"
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-[1fr_90px] gap-3 border-t border-line pt-4">
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          >
            {activeProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({formatRawCurrency(p.priceNgn, 'NGN')})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            className="min-h-[42px] rounded-xl border border-line bg-canvas px-3 text-center font-mono text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="number"
            min={0}
            value={shippingFeeNgn}
            onChange={(e) => setShippingFeeNgn(Math.max(0, Number(e.target.value) || 0))}
            placeholder="Shipping (NGN)"
            className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
          />
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
          >
            <option value="bank_transfer">Bank Transfer</option>
            <option value="flutterwave">Flutterwave</option>
          </select>
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
            className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
          >
            <option value="paid">Paid</option>
            <option value="pending">Awaiting payment</option>
          </select>
        </div>

        <input
          value={staffNotes}
          onChange={(e) => setStaffNotes(e.target.value)}
          placeholder="Internal note"
          className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
        />

        <div className="flex items-center justify-between border-t border-line pt-4">
          <div className="text-xs text-muted">
            Total:{' '}
            <strong className="font-mono text-sm text-ink">
              {formatRawCurrency(totalNgn, 'NGN')}
            </strong>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Creating...' : 'Create Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
