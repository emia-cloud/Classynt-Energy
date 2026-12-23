import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Heart, LogOut, MapPin, Package, Plus, Printer, Trash2 } from 'lucide-react';
import type {
  CurrencyCode,
  CustomerProfile,
  Order,
  Product,
  SavedAddress,
  StoreSettings,
} from '../types';
import {
  FULFILLMENT_LABELS,
  formatDate,
  formatMoney,
  formatRawCurrency,
  getStatusTextColor,
  safeUuid,
} from '../lib/format';
import {
  fetchCustomerOrders,
  saveCustomerProfile,
  sendCustomerPasswordReset,
  signInCustomer,
  signOutCustomer,
  signUpCustomer,
} from '../lib/contentService';
import { NIGERIA_STATES_LGAS, GHANA_REGIONS_DISTRICTS } from '../data/regions';
import { ProductImage } from '../components/ProductImage';
import { InvoiceModal } from '../components/InvoiceModal';

interface AccountViewProps {
  customer: CustomerProfile | null;
  products: Product[];
  wishlistIds: string[];
  currency: CurrencyCode;
  settings: StoreSettings;
  onCustomerChange: (profile: CustomerProfile | null) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
  onBack: () => void;
}

type Tab = 'orders' | 'wishlist' | 'addresses';

export function AccountView({
  customer,
  products,
  wishlistIds,
  currency,
  settings,
  onCustomerChange,
  onToggleWishlist,
  onOpenProduct,
  onQuickAdd,
  onBack,
}: AccountViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Add address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrCountry, setAddrCountry] = useState<'NG' | 'GH'>('NG');
  const [addrState, setAddrState] = useState('Lagos');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrGps, setAddrGps] = useState('');
  const [addrPhone, setAddrPhone] = useState('');

  useEffect(() => {
    if (!customer) return;
    fetchCustomerOrders(customer)
      .then(setOrders)
      .catch(() => setOrders([]));
  }, [customer]);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id) && p.active);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      if (mode === 'login') {
        const prof = await signInCustomer(email, password);
        onCustomerChange(prof);
      } else {
        const res = await signUpCustomer({ email, password, fullName });
        if (res.needsEmailConfirmation) {
          setAuthNotice('Account created! Please check your email to confirm before signing in.');
          setMode('login');
        } else if (res.profile) {
          onCustomerChange(res.profile);
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!customer || !addrStreet.trim()) return;
    const newAddr: SavedAddress = {
      id: `addr-${safeUuid().slice(0, 6)}`,
      label: addrLabel.trim() || 'Home',
      recipientName: customer.fullName,
      phone: addrPhone.trim() || customer.phone,
      countryCode: addrCountry,
      stateRegion: addrState,
      lgaDistrict: '',
      digitalAddress: addrGps.trim().toUpperCase(),
      postalCode: '',
      streetAddress: addrStreet.trim(),
      landmark: addrLandmark.trim(),
      isDefault: customer.savedAddresses.length === 0,
    };
    const updated = await saveCustomerProfile({
      ...customer,
      savedAddresses: [...customer.savedAddresses, newAddr],
    });
    onCustomerChange(updated);
    setAddrStreet('');
    setAddrLandmark('');
    setAddrGps('');
    setShowAddrForm(false);
  };

  const handleDeleteAddress = async (id: string) => {
    if (!customer) return;
    const updated = await saveCustomerProfile({
      ...customer,
      savedAddresses: customer.savedAddresses.filter((a) => a.id !== id),
    });
    onCustomerChange(updated);
  };

  if (!customer) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-rise">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-muted hover:text-ink cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to storefront</span>
        </button>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="min-w-0 rounded-3xl border border-line bg-surface p-6 sm:p-8 lg:col-span-5">
            <h1 className="font-display text-2xl font-semibold text-ink">
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Track orders, save delivery addresses, and keep your wishlist synced.
            </p>

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {authError && (
                <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]">
                  {authError}
                </p>
              )}
              {authNotice && (
                <p className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#15803D] dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80]">
                  {authNotice}
                </p>
              )}
              {mode === 'register' && (
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                />
              )}
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="min-h-[46px] w-full rounded-full bg-ink text-sm font-medium text-canvas hover:opacity-90 cursor-pointer"
              >
                {authBusy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <button
                type="button"
                onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                className="font-medium text-ink hover:underline cursor-pointer"
              >
                {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
              </button>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!email.trim()) return setAuthError('Enter your email first.');
                    try {
                      await sendCustomerPasswordReset(email);
                      setAuthNotice('Password reset link sent to your email.');
                    } catch (err) {
                      setAuthError(err instanceof Error ? err.message : 'Unable to send reset.');
                    }
                  }}
                  className="hover:text-ink cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
          </div>

          {/* Guest Wishlist visible even before login */}
          <div className="min-w-0 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-ink">
              Saved Wishlist ({wishlistProducts.length})
            </h2>
            {wishlistProducts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Tap the heart icon on any product to save it here for later.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {wishlistProducts.map((product) => (
                  <div key={product.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-3">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.slug)}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-well cursor-pointer"
                    >
                      <ProductImage src={product.imageUrl} alt={product.title} className="h-full w-full" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product.slug)}
                        className="truncate text-sm font-semibold text-ink hover:text-accent cursor-pointer block"
                      >
                        {product.title}
                      </button>
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onQuickAdd(product)}
                          className="rounded-full bg-ink px-3 py-1 text-[11px] font-medium text-canvas cursor-pointer"
                        >
                          Add to bag
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(product.id)}
                          className="text-[11px] text-muted hover:text-[#B91C1C] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-rise">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            Hello, {customer.fullName || customer.email.split('@')[0]}
          </h1>
          <p className="text-xs text-muted">{customer.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOutCustomer();
            onCustomerChange(null);
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium text-ink-secondary hover:border-ink hover:text-ink cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>

      <div className="mt-6 flex max-w-full min-w-0 gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
            { id: 'addresses', label: `Addresses (${customer.savedAddresses.length})`, icon: MapPin },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id ? 'bg-ink text-canvas' : 'border border-line bg-surface text-ink-secondary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'orders' && (
        <div className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
              No orders linked to this account yet.
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink">{order.orderRef}</p>
                    <p className="text-xs text-muted">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-xs font-medium ${getStatusTextColor(order.fulfillmentStatus)}`}>
                      {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                    </span>
                    <span className="font-mono text-sm font-medium text-ink">
                      {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-ink hover:border-ink cursor-pointer"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Invoice</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wishlistProducts.length === 0 ? (
            <p className="text-sm text-muted">No saved items yet.</p>
          ) : (
            wishlistProducts.map((product) => (
              <div key={product.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="aspect-[4/3] overflow-hidden rounded-xl bg-well">
                  <ProductImage src={product.imageUrl} alt={product.title} className="h-full w-full" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink">{product.title}</p>
                <p className="font-mono text-xs text-muted">
                  {formatMoney(product.priceNgn, currency, settings.ngnToGhsRate)}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickAdd(product)}
                    className="flex-1 rounded-full bg-ink py-2 text-xs font-medium text-canvas cursor-pointer"
                  >
                    Add to bag
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    className="rounded-full border border-line px-3 py-2 text-xs text-muted hover:text-[#B91C1C] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {customer.savedAddresses.map((addr) => (
              <div key={addr.id} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-ink">{addr.label}</p>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="text-muted hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-xs text-ink-secondary">{addr.streetAddress}</p>
                {addr.landmark && <p className="text-xs text-muted">Landmark: {addr.landmark}</p>}
                {addr.digitalAddress && (
                  <p className="font-mono text-xs text-accent">{addr.digitalAddress}</p>
                )}
                <p className="mt-1 text-xs text-muted">
                  {addr.stateRegion}, {addr.countryCode}
                </p>
              </div>
            ))}
          </div>

          {!showAddrForm ? (
            <button
              type="button"
              onClick={() => setShowAddrForm(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium text-ink hover:border-ink cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add delivery address</span>
            </button>
          ) : (
            <form onSubmit={handleAddAddress} className="max-w-lg space-y-3 rounded-2xl border border-line bg-surface p-5">
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home / Office)"
                  className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                />
                <select
                  value={addrCountry}
                  onChange={(e) => {
                    const next = e.target.value as 'NG' | 'GH';
                    setAddrCountry(next);
                    setAddrState(next === 'GH' ? 'Greater Accra' : 'Lagos');
                  }}
                  className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                >
                  <option value="NG">Nigeria</option>
                  <option value="GH">Ghana</option>
                </select>
              </div>
              <select
                value={addrState}
                onChange={(e) => setAddrState(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
              >
                {Object.keys(addrCountry === 'GH' ? GHANA_REGIONS_DISTRICTS : NIGERIA_STATES_LGAS).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                required
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                placeholder="Street address"
                className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
              />
              <input
                value={addrLandmark}
                onChange={(e) => setAddrLandmark(e.target.value)}
                placeholder="Nearest landmark"
                className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
              />
              {addrCountry === 'GH' && (
                <input
                  value={addrGps}
                  onChange={(e) => setAddrGps(e.target.value.toUpperCase())}
                  placeholder="GhanaPostGPS (GA-183-8164)"
                  className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs uppercase text-ink"
                />
              )}
              <input
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Phone (+234... or +233...)"
                className="min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
              />
              <div className="flex gap-2">
                <button type="submit" className="min-h-[38px] rounded-full bg-ink px-5 text-xs font-medium text-canvas cursor-pointer">
                  Save Address
                </button>
                <button type="button" onClick={() => setShowAddrForm(false)} className="min-h-[38px] rounded-full border border-line px-4 text-xs text-muted cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} settings={settings} onClose={() => setInvoiceOrder(null)} />
      )}
    </main>
  );
}
