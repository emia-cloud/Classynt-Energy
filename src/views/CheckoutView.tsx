import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import type {
  CartItem,
  CurrencyCode,
  Order,
  Product,
  ShippingCountry,
  StoreSettings,
} from '../types';
import { formatMoney, isSafeExternalUrl } from '../lib/format';
import { submitCheckout } from '../lib/dataService';
import { isSupabaseConfigured } from '../lib/supabase';
import { ProductImage } from '../components/ProductImage';

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  countries: ShippingCountry[];
  settings: StoreSettings;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onBack: () => void;
  onOrderComplete: (order: Order, simulated: boolean) => void;
}

export function CheckoutView({
  items,
  products,
  countries,
  settings,
  currency,
  onChangeCurrency,
  onBack,
  onOrderComplete,
}: CheckoutViewProps) {
  const activeCountries = useMemo(() => countries.filter((c) => c.active), [countries]);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [countryCode, setCountryCode] = useState(
    currency === 'GHS' && activeCountries.some((c) => c.isoCode === 'GH')
      ? 'GH'
      : activeCountries[0]?.isoCode ?? 'NG',
  );
  const selectedCountry =
    activeCountries.find((c) => c.isoCode === countryCode) ?? activeCountries[0];

  const [stateRegion, setStateRegion] = useState(selectedCountry?.regions[0] ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return { product, quantity: item.quantity, lineTotalNgn: product.priceNgn * item.quantity };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotalNgn = lines.reduce((sum, entry) => sum + entry.lineTotalNgn, 0);
  const qualifiesFreeShipping =
    selectedCountry?.isoCode === 'NG' &&
    settings.freeShippingThresholdNgn > 0 &&
    subtotalNgn >= settings.freeShippingThresholdNgn;
  const shippingFeeNgn = qualifiesFreeShipping ? 0 : selectedCountry?.baseFeeNgn ?? 0;
  const totalNgn = subtotalNgn + shippingFeeNgn;

  const handleCountryChange = (nextCode: string) => {
    setCountryCode(nextCode);
    const nextCountry = activeCountries.find((c) => c.isoCode === nextCode);
    setStateRegion(nextCountry?.regions[0] ?? '');
    if (nextCountry) {
      onChangeCurrency(nextCountry.currencyCode);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (lines.length === 0) {
      setErrorMessage('Your bag is empty.');
      return;
    }
    if (!selectedCountry) {
      setErrorMessage('Please choose an available delivery country.');
      return;
    }
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      setErrorMessage('Please fill in all contact and delivery fields.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitCheckout(
        {
          customerName,
          customerEmail,
          customerPhone,
          countryCode: selectedCountry.isoCode,
          stateRegion: stateRegion || selectedCountry.regions[0] || '',
          deliveryAddress,
          currency,
          items,
        },
        products,
        countries,
        settings,
      );

      if (result.mode === 'live') {
        if (!isSafeExternalUrl(result.paymentLink)) {
          throw new Error('Invalid payment gateway redirect link.');
        }
        window.location.href = result.paymentLink;
        return;
      }

      onOrderComplete(result.order, true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  if (lines.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-semibold text-[#121417]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#5C6268]">
          Add an item before heading to checkout.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 min-h-[44px] rounded-full bg-[#121417] px-6 text-sm font-medium text-[#F8F9F8] cursor-pointer"
        >
          Return to storefront
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#5C6268] hover:text-[#121417] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to shopping</span>
      </button>

      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-[#121417]">
        Checkout
      </h1>
      {!isSupabaseConfigured && (
        <p className="mt-2 text-sm text-[#5C6268]">
          Preview checkout mode — placing an order records a local sample confirmation so you can
          test receipts, order tracking, and staff fulfillment right away. Connect Supabase +
          Flutterwave keys for live payments.
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14"
      >
        <div className="space-y-8 lg:col-span-7">
          {/* Contact Details */}
          <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
            <h2 className="font-display text-base font-semibold text-[#121417]">
              1. Contact Information
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="co-name" className="block text-xs font-medium text-[#3B4046]">
                  Full name
                </label>
                <input
                  id="co-name"
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Adaeze Okonkwo"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="co-email" className="block text-xs font-medium text-[#3B4046]">
                  Email address
                </label>
                <input
                  id="co-email"
                  required
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="co-phone" className="block text-xs font-medium text-[#3B4046]">
                  Phone / WhatsApp
                </label>
                <input
                  id="co-phone"
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={selectedCountry?.isoCode === 'GH' ? '+233 24 000 0000' : '+234 803 000 0000'}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Delivery Details */}
          <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
            <h2 className="font-display text-base font-semibold text-[#121417]">
              2. Delivery Destination ({settings.logisticsPartner})
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="co-country" className="block text-xs font-medium text-[#3B4046]">
                  Country
                </label>
                <select
                  id="co-country"
                  value={countryCode}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none cursor-pointer"
                >
                  {activeCountries.map((country) => (
                    <option key={country.isoCode} value={country.isoCode}>
                      {country.name} ({country.currencyCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="co-state" className="block text-xs font-medium text-[#3B4046]">
                  State / Region
                </label>
                <select
                  id="co-state"
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none cursor-pointer"
                >
                  {(selectedCountry?.regions ?? []).map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="co-address" className="block text-xs font-medium text-[#3B4046]">
                  Street address &amp; nearest landmark
                </label>
                <textarea
                  id="co-address"
                  required
                  rows={3}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House number, street name, city, and landmark for dispatch"
                  className="mt-1.5 w-full rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
                />
              </div>
            </div>

            {selectedCountry && (
              <p className="mt-4 text-xs text-[#5C6268]">
                Estimated delivery via {selectedCountry.carrierName}: {selectedCountry.estimatedDays}.
              </p>
            )}
          </section>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
            >
              {errorMessage}
            </p>
          )}
        </div>

        {/* Order Summary Right */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6 lg:sticky lg:top-28">
            <h2 className="font-display text-base font-semibold text-[#121417]">Order Summary</h2>

            <ul className="mt-5 divide-y divide-[#E4E6E3]">
              {lines.map(({ product, quantity, lineTotalNgn }) => (
                <li key={product.id} className="flex items-center gap-3.5 py-3.5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F2F3F2]">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      objectPosition={product.imagePosition}
                      fallbackLabel={product.title}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#121417]">{product.title}</p>
                    <p className="text-xs text-[#5C6268] tabular-nums">Qty {quantity}</p>
                  </div>
                  <p className="font-mono text-sm text-[#121417] tabular-nums">
                    {formatMoney(lineTotalNgn, currency, settings.ngnToGhsRate)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 border-t border-[#E4E6E3] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#5C6268]">Subtotal</dt>
                <dd className="font-mono text-[#121417] tabular-nums">
                  {formatMoney(subtotalNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5C6268]">
                  Shipping ({selectedCountry?.name ?? 'Delivery'})
                </dt>
                <dd className="font-mono text-[#121417] tabular-nums">
                  {shippingFeeNgn === 0
                    ? 'Free'
                    : formatMoney(shippingFeeNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E4E6E3] pt-3 text-base font-semibold">
                <dt className="text-[#121417]">Total ({currency})</dt>
                <dd className="font-mono text-[#121417] tabular-nums">
                  {formatMoney(totalNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#121417] px-6 py-3 text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Preparing payment...'
                  : isSupabaseConfigured
                    ? `Pay ${formatMoney(totalNgn, currency, settings.ngnToGhsRate)} with Flutterwave`
                    : `Complete Preview Order (${formatMoney(totalNgn, currency, settings.ngnToGhsRate)})`}
              </span>
            </button>

            <p className="mt-3 text-center text-xs text-[#5C6268]">
              Card, bank transfer, and mobile money supported via Flutterwave.
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
