import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Building2, Check, Lock, Tag, UserCheck, X } from 'lucide-react';
import type {
  CartItem,
  CurrencyCode,
  CustomerProfile,
  Order,
  PaymentMethod,
  Product,
  SavedAddress,
  ShippingCountry,
  ShippingZoneRate,
  StoreSettings,
} from '../types';
import {
  COUNTRY_DIAL_CODES,
  getStatesForCountry,
  getSubRegionsForState,
  isValidGhanaPostGps,
  isValidLocalPhone,
  normalizePhoneWithDialCode,
} from '../data/regions';
import { formatMoney, isSafeExternalUrl, safeUuid } from '../lib/format';
import { friendlyNetworkError } from '../lib/media';
import {
  resolveShippingFeeNgn,
  submitCheckout,
  validatePromoCode,
} from '../lib/dataService';
import { signUpCustomer } from '../lib/contentService';
import { isSupabaseConfigured } from '../lib/supabase';
import { trackInitiateCheckout } from '../lib/analytics';
import { ProductImage } from '../components/ProductImage';

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  countries: ShippingCountry[];
  zones: ShippingZoneRate[];
  settings: StoreSettings;
  customer: CustomerProfile | null;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onCustomerChange: (profile: CustomerProfile) => void;
  onGoAccount: () => void;
  onBack: () => void;
  onOrderComplete: (
    payload:
      | { orderRef: string; order: Order | null; simulated?: boolean; bankTransfer?: boolean; amount?: number; currency?: CurrencyCode; createdAccountEmail?: string }
  ) => void;
}

export function CheckoutView({
  items,
  products,
  countries,
  zones,
  settings,
  customer,
  currency,
  onChangeCurrency,
  onCustomerChange,
  onGoAccount,
  onBack,
  onOrderComplete,
}: CheckoutViewProps) {
  const activeCountries = useMemo(() => countries.filter((c) => c.active), [countries]);

  const initialCountry =
    currency === 'GHS' && activeCountries.some((c) => c.isoCode === 'GH')
      ? 'GH'
      : activeCountries[0]?.isoCode ?? 'NG';

  const defaultAddr = customer?.savedAddresses.find((a) => a.isDefault) ?? customer?.savedAddresses[0];

  const [countryCode, setCountryCode] = useState(defaultAddr?.countryCode || initialCountry);
  const selectedCountry =
    activeCountries.find((c) => c.isoCode === countryCode) ?? activeCountries[0];

  const statesList = useMemo(
    () => getStatesForCountry(selectedCountry?.isoCode ?? 'NG', selectedCountry?.regions ?? []),
    [selectedCountry],
  );

  const [customerName, setCustomerName] = useState(customer?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(customer?.email ?? '');
  const [dialCode, setDialCode] = useState(
    (defaultAddr?.countryCode || initialCountry) === 'GH' ? '+233' : '+234',
  );
  const [localPhone, setLocalPhone] = useState(
    defaultAddr?.phone?.replace(/^\+(234|233)/, '') ?? customer?.phone?.replace(/^\+(234|233)/, '') ?? '',
  );

  const [deliverToSomeoneElse, setDeliverToSomeoneElse] = useState(false);
  const [recipientName, setRecipientName] = useState(defaultAddr?.recipientName ?? '');

  const [stateRegion, setStateRegion] = useState(defaultAddr?.stateRegion || statesList[0] || '');
  const lgaOptions = useMemo(
    () => getSubRegionsForState(selectedCountry?.isoCode ?? 'NG', stateRegion),
    [selectedCountry, stateRegion],
  );
  const [lgaDistrict, setLgaDistrict] = useState(defaultAddr?.lgaDistrict || lgaOptions[0] || '');
  const [digitalAddress, setDigitalAddress] = useState(defaultAddr?.digitalAddress ?? '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddr?.streetAddress ?? '');
  const [landmark, setLandmark] = useState(defaultAddr?.landmark ?? '');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  // Account creation during checkout
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountNgn: number;
    description: string;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('flutterwave');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showGuestFallback, setShowGuestFallback] = useState(false);

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId)
        : undefined;
      const maxStock = !product.active
        ? 0
        : item.variantId
          ? (variant?.stockQuantity ?? 0)
          : product.stockQuantity;
      const unitPriceNgn = Math.max(0, product.priceNgn + (variant?.priceDeltaNgn ?? 0));
      return {
        item,
        product,
        maxStock,
        stockIssue: maxStock <= 0 || item.quantity > maxStock,
        variantLabel: variant?.label ?? item.variantLabel ?? null,
        unitPriceNgn,
        quantity: item.quantity,
        lineTotalNgn: unitPriceNgn * item.quantity,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const hasStockIssue = lines.some((l) => l.stockIssue);

  const subtotalNgn = lines.reduce((sum, entry) => sum + entry.lineTotalNgn, 0);
  const discountNgn = appliedPromo ? Math.min(subtotalNgn, appliedPromo.discountNgn) : 0;
  const discountedSubtotal = Math.max(0, subtotalNgn - discountNgn);

  const { feeNgn: shippingFeeNgn, estimatedDays } = resolveShippingFeeNgn(
    selectedCountry,
    zones,
    stateRegion,
    lgaDistrict,
    discountedSubtotal,
    settings.freeShippingThresholdNgn,
    Boolean(settings.freeShippingEnabled),
  );

  const taxNgn =
    settings.vatPercent > 0 ? Math.round(discountedSubtotal * (settings.vatPercent / 100)) : 0;
  const totalNgn = discountedSubtotal + shippingFeeNgn + taxNgn;

  const isGhana = selectedCountry?.isoCode === 'GH';
  const normalizedPhone = normalizePhoneWithDialCode(dialCode, localPhone);

  const handleCountryChange = (nextCode: string) => {
    setCountryCode(nextCode);
    const nextCountry = activeCountries.find((c) => c.isoCode === nextCode);
    const nextStates = getStatesForCountry(nextCode, nextCountry?.regions ?? []);
    const firstState = nextStates[0] ?? '';
    setStateRegion(firstState);
    const nextSub = getSubRegionsForState(nextCode, firstState);
    setLgaDistrict(nextSub[0] ?? '');
    setDialCode(nextCode === 'GH' ? '+233' : '+234');
    if (nextCountry) {
      onChangeCurrency(nextCountry.currencyCode);
    }
  };

  const handleStateChange = (nextState: string) => {
    setStateRegion(nextState);
    const nextSub = getSubRegionsForState(selectedCountry?.isoCode ?? 'NG', nextState);
    setLgaDistrict(nextSub[0] ?? '');
  };

  const applySavedAddress = (addr: SavedAddress) => {
    setCountryCode(addr.countryCode);
    setStateRegion(addr.stateRegion);
    setLgaDistrict(addr.lgaDistrict);
    setDigitalAddress(addr.digitalAddress);
    setPostalCode(addr.postalCode);
    setDeliveryAddress(addr.streetAddress);
    setLandmark(addr.landmark);
    if (addr.recipientName) {
      setRecipientName(addr.recipientName);
      setDeliverToSomeoneElse(addr.recipientName !== customerName);
    }
    if (addr.phone) {
      const isGh = addr.phone.startsWith('+233');
      setDialCode(isGh ? '+233' : '+234');
      setLocalPhone(addr.phone.replace(/^\+(234|233)/, ''));
    }
    const c = activeCountries.find((ac) => ac.isoCode === addr.countryCode);
    if (c) onChangeCurrency(c.currencyCode);
  };

  const handleApplyPromo = async () => {
    setPromoError(null);
    setCheckingPromo(true);
    try {
      const res = await validatePromoCode(promoInput, subtotalNgn);
      if (res.valid) {
        setAppliedPromo({
          code: res.code,
          discountNgn: res.discountNgn,
          description: res.description,
        });
      } else {
        setAppliedPromo(null);
        setPromoError(res.error);
      }
    } finally {
      setCheckingPromo(false);
    }
  };

  const proceedCheckout = async (skipAccountCreation = false) => {
    setErrorMessage(null);
    setShowGuestFallback(false);

    if (lines.length === 0) return setErrorMessage('Your bag is empty.');
    if (hasStockIssue) {
      return setErrorMessage(
        'One or more items in your bag are out of stock or exceed current availability. Please adjust your bag before paying.',
      );
    }
    if (!selectedCountry) return setErrorMessage('Please choose an available delivery country.');
    if (!customerName.trim() || !customerEmail.trim() || !deliveryAddress.trim()) {
      return setErrorMessage('Please complete your name, email, and street address.');
    }
    if (!isValidLocalPhone(dialCode, localPhone)) {
      return setErrorMessage(
        `Please enter a valid ${dialCode === '+233' ? 'Ghana (+233)' : 'Nigeria (+234)'} phone number.`,
      );
    }
    if (isGhana && digitalAddress.trim() && !isValidGhanaPostGps(digitalAddress)) {
      return setErrorMessage(
        'GhanaPostGPS Digital Address should look like GA-183-8164 (or leave blank if unsure).',
      );
    }
    if (!skipAccountCreation && createAccount && !customer && accountPassword.length < 6) {
      return setErrorMessage('Your new account password must be at least 6 characters.');
    }

    setSubmitting(true);
    trackInitiateCheckout(totalNgn, currency, items.reduce((s, i) => s + i.quantity, 0));

    try {
      let effectiveCustomerId = customer?.id ?? null;
      let createdAccountEmail: string | undefined;

      // Optional account creation directly during checkout
      if (!skipAccountCreation && createAccount && !customer) {
        try {
          const initialAddress: SavedAddress = {
            id: `addr-${safeUuid().slice(0, 6)}`,
            label: isGhana ? 'Ghana Home' : 'Nigeria Home',
            recipientName: deliverToSomeoneElse && recipientName.trim() ? recipientName.trim() : customerName.trim(),
            phone: normalizedPhone,
            countryCode: selectedCountry.isoCode,
            stateRegion,
            lgaDistrict,
            digitalAddress: digitalAddress.trim().toUpperCase(),
            postalCode: postalCode.trim(),
            streetAddress: deliveryAddress.trim(),
            landmark: landmark.trim(),
            isDefault: true,
          };
          const signUpRes = await signUpCustomer({
            email: customerEmail,
            password: accountPassword,
            fullName: customerName,
            phone: normalizedPhone,
            initialAddress,
          });
          if (signUpRes.profile) {
            effectiveCustomerId = signUpRes.profile.id;
            onCustomerChange(signUpRes.profile);
          }
          createdAccountEmail = customerEmail.trim().toLowerCase();
        } catch (authErr) {
          setErrorMessage(friendlyNetworkError(authErr, 'account'));
          setShowGuestFallback(true);
          setSubmitting(false);
          return;
        }
      }

      const result = await submitCheckout(
        {
          customerId: effectiveCustomerId,
          customerName,
          customerEmail,
          customerPhone: normalizedPhone,
          recipientName: deliverToSomeoneElse ? recipientName : customerName,
          countryCode: selectedCountry.isoCode,
          stateRegion,
          lgaDistrict,
          digitalAddress: isGhana ? digitalAddress.trim().toUpperCase() : '',
          postalCode: !isGhana ? postalCode.trim() : '',
          deliveryAddress,
          landmark,
          deliveryNotes,
          promoCode: appliedPromo?.code,
          paymentMethod,
          currency,
          items,
        },
        products,
        countries,
        zones,
        settings,
      );

      if (result.mode === 'live') {
        if (!isSafeExternalUrl(result.paymentLink)) {
          throw new Error('Invalid payment gateway redirect link.');
        }
        window.location.href = result.paymentLink;
        return;
      }

      if (result.mode === 'bank_transfer') {
        onOrderComplete({
          orderRef: result.orderRef,
          order: null,
          bankTransfer: true,
          amount: result.totalCharged,
          currency: result.currency,
          createdAccountEmail,
        });
        return;
      }

      onOrderComplete({
        orderRef: result.order.orderRef,
        order: result.order,
        simulated: true,
        bankTransfer: paymentMethod === 'bank_transfer',
        amount: result.order.totalCharged,
        currency: result.order.currencyPaid,
        createdAccountEmail,
      });
    } catch (err) {
      setErrorMessage(friendlyNetworkError(err, 'checkout'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void proceedCheckout(false);
  };

  if (lines.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Your bag is empty</h1>
        <p className="mt-2 text-sm text-muted">Add an item before heading to checkout.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 min-h-[44px] rounded-full bg-ink px-6 text-sm font-medium text-canvas cursor-pointer"
        >
          Return to storefront
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-muted hover:text-ink cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to shopping</span>
      </button>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Checkout</h1>
          {!isSupabaseConfigured && (
            <p className="mt-1 text-xs text-muted">
              Preview checkout mode — placing an order records a local sample confirmation.
            </p>
          )}
        </div>
        {!customer ? (
          <button
            type="button"
            onClick={onGoAccount}
            className="text-xs font-medium text-accent hover:underline cursor-pointer"
          >
            Already have an account? Sign in →
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            <UserCheck className="h-4 w-4" />
            Signed in as {customer.fullName || customer.email}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {/* 1. Delivery Country & Localized Address */}
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              1. Delivery Country &amp; Address
            </h2>

            {customer && customer.savedAddresses.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted">Saved addresses</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {customer.savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="rounded-full border border-line bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-ink hover:text-ink cursor-pointer"
                    >
                      {addr.label}: {addr.stateRegion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="co-country" className="block text-xs font-medium text-ink-secondary">
                  Country *
                </label>
                <select
                  id="co-country"
                  value={countryCode}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none cursor-pointer"
                >
                  {activeCountries.map((country) => (
                    <option key={country.isoCode} value={country.isoCode}>
                      {country.name} ({country.currencyCode} · {country.carrierName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="co-state" className="block text-xs font-medium text-ink-secondary">
                  {isGhana ? 'Region (16 regions) *' : 'State (36 states + FCT) *'}
                </label>
                <select
                  id="co-state"
                  value={stateRegion}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none cursor-pointer"
                >
                  {statesList.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="co-lga" className="block text-xs font-medium text-ink-secondary">
                  {isGhana ? 'City / District *' : 'LGA (Local Govt. Area) *'}
                </label>
                {lgaOptions.length > 0 ? (
                  <select
                    id="co-lga"
                    value={lgaDistrict}
                    onChange={(e) => setLgaDistrict(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none cursor-pointer"
                  >
                    {lgaOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    <option value="Other">Other area in {stateRegion}</option>
                  </select>
                ) : (
                  <input
                    id="co-lga"
                    type="text"
                    required
                    value={lgaDistrict}
                    onChange={(e) => setLgaDistrict(e.target.value)}
                    placeholder={isGhana ? 'Accra / Kumasi' : 'Enter LGA / City'}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                  />
                )}
              </div>

              {isGhana ? (
                <div className="sm:col-span-2">
                  <label htmlFor="co-gps" className="block text-xs font-medium text-ink-secondary">
                    GhanaPostGPS Digital Address (recommended)
                  </label>
                  <input
                    id="co-gps"
                    type="text"
                    value={digitalAddress}
                    onChange={(e) => setDigitalAddress(e.target.value.toUpperCase())}
                    placeholder="GA-183-8164"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm uppercase text-ink placeholder:text-muted"
                  />
                  <p className="mt-1 text-[11px] text-muted">
                    Helps riders find your exact 5m × 5m location cleanly.
                  </p>
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label htmlFor="co-postal" className="block text-xs font-medium text-ink-secondary">
                    Postal Code (optional)
                  </label>
                  <input
                    id="co-postal"
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="e.g. 101241"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="co-address" className="block text-xs font-medium text-ink-secondary">
                  {isGhana ? 'Street / Area / House Number *' : 'Street Address / Estate / Apt *'}
                </label>
                <input
                  id="co-address"
                  required
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder={
                    isGhana
                      ? 'e.g. East Legon, House 12, Lagos Avenue'
                      : 'e.g. 14 Admiralty Way, Lekki Phase 1, Flat 3B'
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="co-landmark" className="block text-xs font-medium text-ink-secondary">
                  Nearest Landmark (crucial for fast dispatch)
                </label>
                <input
                  id="co-landmark"
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder={
                    isGhana ? 'e.g. Opposite Goil Station' : 'e.g. Beside Zenith Bank / Estate Gate 2'
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="co-notes" className="block text-xs font-medium text-ink-secondary">
                  Delivery instructions (optional)
                </label>
                <textarea
                  id="co-notes"
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Call before arrival, preferred delivery hours, gate code..."
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-ink"
                />
              </div>
            </div>

            {selectedCountry && (
              <p className="mt-4 text-xs text-muted">
                Estimated delivery via {selectedCountry.carrierName}: <strong className="text-ink">{estimatedDays}</strong>.
              </p>
            )}
          </section>

          {/* 2. Contact Details + Phone Country Code */}
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              2. Contact &amp; Optional Account
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="co-name" className="block text-xs font-medium text-ink-secondary">
                  Full name *
                </label>
                <input
                  id="co-name"
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Adaeze Okonkwo"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="co-email" className="block text-xs font-medium text-ink-secondary">
                  Email address *
                </label>
                <input
                  id="co-email"
                  required
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="co-phone" className="block text-xs font-medium text-ink-secondary">
                  Phone / WhatsApp *
                </label>
                <div className="mt-1.5 flex overflow-hidden rounded-xl border border-line bg-canvas focus-within:border-ink">
                  <select
                    aria-label="Country dial code"
                    value={dialCode}
                    onChange={(e) => setDialCode(e.target.value)}
                    className="border-r border-line bg-well px-2.5 font-mono text-xs text-ink focus:outline-none cursor-pointer"
                  >
                    {COUNTRY_DIAL_CODES.map((c) => (
                      <option key={c.dialCode} value={c.dialCode}>
                        {c.flag} {c.dialCode}
                      </option>
                    ))}
                  </select>
                  <input
                    id="co-phone"
                    required
                    type="tel"
                    inputMode="tel"
                    value={localPhone}
                    onChange={(e) => setLocalPhone(e.target.value)}
                    placeholder={dialCode === '+233' ? '24 123 4567' : '803 123 4567'}
                    className="min-h-[44px] flex-1 bg-transparent px-3 font-mono text-sm text-ink focus:outline-none"
                  />
                </div>
                {localPhone.trim() && normalizedPhone && (
                  <p className="mt-1 font-mono text-[11px] text-muted">
                    Saved as {normalizedPhone} (leading 0 removed automatically)
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deliverToSomeoneElse}
                    onChange={(e) => setDeliverToSomeoneElse(e.target.checked)}
                    className="h-4 w-4 accent-ink"
                  />
                  <span>Delivering to someone else?</span>
                </label>
                {deliverToSomeoneElse && (
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Recipient full name"
                    className="mt-2 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                  />
                )}
              </div>

              {/* Create Account during Checkout */}
              {!customer && (
                <div className="sm:col-span-2 rounded-xl border border-line bg-well p-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => setCreateAccount(e.target.checked)}
                      className="h-4 w-4 accent-ink"
                    />
                    <span>Create an account for faster checkout &amp; order history</span>
                  </label>
                  <p className="mt-1 pl-6 text-[11px] text-muted">
                    Optional — we save your delivery details &amp; let you track all orders in one place.
                  </p>
                  {createAccount && (
                    <div className="mt-3 pl-6">
                      <label htmlFor="co-pw" className="block text-xs font-medium text-ink-secondary">
                        Choose a password (min 6 characters)
                      </label>
                      <input
                        id="co-pw"
                        type="password"
                        required={createAccount}
                        minLength={6}
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder="Create password"
                        className="mt-1 min-h-[42px] w-full max-w-xs rounded-xl border border-line bg-surface px-3.5 text-sm text-ink"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="font-display text-base font-semibold text-ink">3. Payment Method</h2>
            <div className="mt-4 space-y-3">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  paymentMethod === 'flutterwave' ? 'border-ink bg-well' : 'border-line hover:border-line-strong'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'flutterwave'}
                  onChange={() => setPaymentMethod('flutterwave')}
                  className="mt-1 accent-ink"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Flutterwave Secure Checkout (Card, Bank, USSD, MoMo)
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Instant confirmation in NGN or GHS.
                  </p>
                </div>
              </label>

              {settings.bankTransferEnabled && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                    paymentMethod === 'bank_transfer' ? 'border-ink bg-well' : 'border-line hover:border-line-strong'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mt-1 accent-ink"
                  />
                  <div className="flex-1">
                    <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <Building2 className="h-4 w-4 text-accent" />
                      <span>Direct Bank Transfer</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Transfer directly to our business account and receive manual confirmation.
                    </p>
                  </div>
                </label>
              )}
            </div>
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]"
            >
              <p>{errorMessage}</p>
              {showGuestFallback && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateAccount(false);
                    setShowGuestFallback(false);
                    void proceedCheckout(true);
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
                >
                  Continue as guest &amp; pay now
                </button>
              )}
            </div>
          )}
        </div>

        {/* Order Summary Right */}
        <aside className="min-w-0 lg:col-span-5">
          <div className="rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-base font-semibold text-ink">Order Summary</h2>

            <ul className="mt-5 divide-y divide-line">
              {lines.map(({ item, product, maxStock, stockIssue, variantLabel, quantity, lineTotalNgn }) => (
                <li key={`${product.id}-${item.variantId ?? 'base'}`} className="flex items-center gap-3.5 py-3.5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-well">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      objectPosition={product.imagePosition}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{product.title}</p>
                    {variantLabel && <p className="truncate text-xs text-accent">{variantLabel}</p>}
                    <p className="text-xs text-muted tabular-nums">Qty {quantity}</p>
                    {stockIssue && (
                      <p className="mt-0.5 text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                        {maxStock <= 0 ? 'Out of stock' : `Only ${maxStock} left in stock`}
                      </p>
                    )}
                  </div>
                  <p className="font-mono text-sm text-ink tabular-nums shrink-0">
                    {formatMoney(lineTotalNgn, currency, settings.ngnToGhsRate)}
                  </p>
                </li>
              ))}
            </ul>

            {/* Promo Code Input */}
            <div className="mt-4 border-t border-line pt-4">
              {appliedPromo ? (
                <div className="flex items-center justify-between rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-xs dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D] dark:text-[#4ADE80]">
                    <Check className="h-3.5 w-3.5" />
                    <span className="font-mono">{appliedPromo.code}</span> applied
                  </span>
                  <button
                    type="button"
                    onClick={() => setAppliedPromo(null)}
                    className="text-muted hover:text-ink cursor-pointer"
                    aria-label="Remove promo code"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Promo code (e.g. WELCOME10)"
                      className="min-h-[40px] w-full rounded-xl border border-line bg-canvas pl-9 pr-3 font-mono text-xs uppercase text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={checkingPromo || !promoInput.trim()}
                    onClick={() => void handleApplyPromo()}
                    className="min-h-[40px] rounded-xl border border-line bg-surface px-4 text-xs font-medium text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
                  >
                    {checkingPromo ? '...' : 'Apply'}
                  </button>
                </div>
              )}
              {promoError && <p className="mt-1.5 text-xs text-[#B91C1C]">{promoError}</p>}
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatMoney(subtotalNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
              {discountNgn > 0 && (
                <div className="flex justify-between text-[#15803D] dark:text-[#4ADE80]">
                  <dt>Discount ({appliedPromo?.code})</dt>
                  <dd className="font-mono tabular-nums">
                    -{formatMoney(discountNgn, currency, settings.ngnToGhsRate)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">
                  Shipping ({stateRegion}, {selectedCountry?.isoCode})
                </dt>
                <dd className="font-mono text-ink tabular-nums">
                  {shippingFeeNgn === 0
                    ? settings.freeShippingEnabled
                      ? 'Free (included)'
                      : 'Free'
                    : formatMoney(shippingFeeNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
              {taxNgn > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">VAT ({settings.vatPercent}%)</dt>
                  <dd className="font-mono text-ink tabular-nums">
                    {formatMoney(taxNgn, currency, settings.ngnToGhsRate)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
                <dt className="text-ink">Total ({currency})</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatMoney(totalNgn, currency, settings.ngnToGhsRate)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Preparing order...'
                  : paymentMethod === 'bank_transfer'
                    ? `Place Order · Bank Transfer`
                    : isSupabaseConfigured
                      ? `Pay ${formatMoney(totalNgn, currency, settings.ngnToGhsRate)}`
                      : `Complete Preview Order`}
              </span>
            </button>

            <p className="mt-3 text-center text-xs text-muted">
              Encrypted checkout · 12-month hardware warranty included.
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
