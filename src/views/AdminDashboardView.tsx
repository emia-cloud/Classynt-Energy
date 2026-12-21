import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Globe,
  LayoutDashboard,
  LogOut,
  Package,
  Palette,
  Plus,
  Search,
  ShoppingBag,
  TerminalSquare,
} from 'lucide-react';
import type {
  CurrencyCode,
  FulfillmentStatus,
  Order,
  Product,
  ShippingCountry,
  StaffProfile,
  StoreSettings,
} from '../types';
import {
  CATEGORY_LABELS,
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  formatDate,
  formatRawCurrency,
  getPaymentTextColor,
  getStatusTextColor,
} from '../lib/format';
import {
  deleteProduct,
  fetchOrders,
  getActiveStaffSession,
  resetPreviewData,
  saveShippingCountry,
  saveStoreSettings,
  sendStaffPasswordReset,
  signInStaff,
  signOutStaff,
} from '../lib/dataService';
import { isSupabaseConfigured } from '../lib/supabase';
import { ProductEditorDrawer } from '../components/admin/ProductEditorDrawer';
import { OrderDetailDrawer } from '../components/admin/OrderDetailDrawer';
import { SetupPanel } from '../components/admin/SetupPanel';
import { StorefrontEditorPanel } from '../components/admin/StorefrontEditorPanel';
import { ProductImage } from '../components/ProductImage';

interface AdminDashboardViewProps {
  products: Product[];
  countries: ShippingCountry[];
  settings: StoreSettings;
  onProductsChange: (products: Product[]) => void;
  onCountriesChange: (countries: ShippingCountry[]) => void;
  onSettingsChange: (settings: StoreSettings) => void;
  onExitToStore: () => void;
  onToast: (message: string) => void;
}

type AdminTab = 'overview' | 'products' | 'orders' | 'design' | 'shipping' | 'setup';

export function AdminDashboardView({
  products,
  countries,
  settings,
  onProductsChange,
  onCountriesChange,
  onSettingsChange,
  onExitToStore,
  onToast,
}: AdminDashboardViewProps) {
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(isSupabaseConfigured);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Filters
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | FulfillmentStatus>('all');

  // Drawers
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Settings & New Country form
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryIso, setNewCountryIso] = useState('');
  const [newCountryFee, setNewCountryFee] = useState('28000');
  const [newCountryDays, setNewCountryDays] = useState('5–10 business days');
  const [newCountryRegions, setNewCountryRegions] = useState('Capital Region, Central');
  const [newCountryCurrency, setNewCountryCurrency] = useState<CurrencyCode>('NGN');

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getActiveStaffSession()
      .then((profile) => setStaff(profile))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (!staff) return;
    setLoadingOrders(true);
    fetchOrders()
      .then((data) => setOrders(data))
      .catch(() => onToast('Unable to load orders right now.'))
      .finally(() => setLoadingOrders(false));
  }, [staff, onToast]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setResetMessage(null);
    setSigningIn(true);
    try {
      const profile = await signInStaff(loginEmail, loginPassword);
      setStaff(profile);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async () => {
    setLoginError(null);
    setResetMessage(null);
    setSendingReset(true);
    try {
      await sendStaffPasswordReset(loginEmail);
      setResetMessage('Password reset link sent. Check your inbox (and spam folder).');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setSendingReset(false);
    }
  };

  const enterPreviewWorkspace = () => {
    setStaff({
      id: 'preview-admin',
      email: settings.supportEmail,
      fullName: 'Preview Staff',
      role: 'admin',
      active: true,
    });
  };

  const handleLogout = async () => {
    await signOutStaff();
    setStaff(null);
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        CATEGORY_LABELS[p.category].toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders
      .filter((o) => (orderStatusFilter === 'all' ? true : o.fulfillmentStatus === orderStatusFilter))
      .filter(
        (o) =>
          !q ||
          o.orderRef.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          (o.trackingNumber ?? '').toLowerCase().includes(q),
      );
  }, [orders, orderSearch, orderStatusFilter]);

  const paidRevenueNgn = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'paid').reduce((sum, o) => sum + o.totalNgn, 0),
    [orders],
  );
  const pendingDispatchCount = useMemo(
    () => orders.filter((o) => o.fulfillmentStatus === 'processing').length,
    [orders],
  );
  const lowStockCount = useMemo(
    () => products.filter((p) => p.active && p.stockQuantity <= 6).length,
    [products],
  );

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await saveStoreSettings(draftSettings);
      onSettingsChange(updated);
      onToast('Store settings saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleCountry = async (country: ShippingCountry) => {
    try {
      const updated = await saveShippingCountry({ ...country, active: !country.active });
      onCountriesChange(countries.map((c) => (c.isoCode === updated.isoCode ? updated : c)));
      onToast(`${updated.name} ${updated.active ? 'enabled' : 'paused'}.`);
    } catch {
      onToast('Could not update delivery country.');
    }
  };

  const handleUpdateCountryFee = async (country: ShippingCountry, feeNgn: number) => {
    try {
      const updated = await saveShippingCountry({ ...country, baseFeeNgn: feeNgn });
      onCountriesChange(countries.map((c) => (c.isoCode === updated.isoCode ? updated : c)));
      onToast(`Updated ${updated.name} shipping fee.`);
    } catch {
      onToast('Could not update fee.');
    }
  };

  const handleAddCountry = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCountryName.trim() || newCountryIso.trim().length !== 2) {
      onToast('Enter a country name and 2-letter ISO code.');
      return;
    }
    try {
      const created = await saveShippingCountry({
        isoCode: newCountryIso.trim().toUpperCase(),
        name: newCountryName.trim(),
        currencyCode: newCountryCurrency,
        baseFeeNgn: Number(newCountryFee) || 0,
        estimatedDays: newCountryDays.trim() || '5–10 business days',
        carrierName: settings.logisticsPartner,
        regions: newCountryRegions.split(',').map((s) => s.trim()).filter(Boolean),
        active: true,
        sortOrder: countries.length + 1,
      });
      onCountriesChange([...countries.filter((c) => c.isoCode !== created.isoCode), created]);
      setNewCountryName('');
      setNewCountryIso('');
      onToast(`Added ${created.name} delivery zone.`);
    } catch {
      onToast('Could not add delivery country.');
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9F8] text-sm text-[#5C6268]">
        Checking staff session...
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9F8] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-[#E4E6E3] bg-[#FFFFFF] p-8">
          <button
            type="button"
            onClick={onExitToStore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C6268] hover:text-[#121417] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to storefront</span>
          </button>

          <h1 className="mt-6 font-display text-2xl font-semibold tracking-tight text-[#121417]">
            Staff Portal
          </h1>
          <p className="mt-1.5 text-sm text-[#5C6268]">
            Sign in to manage {settings.brandName} products, orders, and shipping rates.
          </p>

          {isSupabaseConfigured ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              {loginError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#B91C1C]"
                >
                  {loginError}
                </p>
              )}
              {resetMessage && (
                <p
                  role="status"
                  className="rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] px-3.5 py-2.5 text-xs leading-relaxed text-[#15803D]"
                >
                  {resetMessage}
                </p>
              )}
              <div>
                <label className="block text-xs font-medium text-[#3B4046]">Staff email</label>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm focus:border-[#121417] focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#3B4046]">Password</label>
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={() => void handleResetPassword()}
                    className="text-xs font-medium text-[#5C6268] hover:text-[#121417] cursor-pointer"
                  >
                    {sendingReset ? 'Sending...' : 'Forgot password?'}
                  </button>
                </div>
                <div className="relative mt-1">
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E4E6E3] pl-3.5 pr-11 text-sm focus:border-[#121417] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C6268] hover:text-[#121417] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={signingIn}
                className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#121417] text-sm font-medium text-[#F8F9F8] hover:bg-[#2A2F35] cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-[#F8F9F8] p-4 text-xs leading-relaxed text-[#3B4046]">
                Supabase credentials are not connected in this build yet. You can open the
                interactive workspace now to test editing products, updating GIG Logistics tracking
                numbers, and adjusting Nigeria/Ghana shipping rates. Once you add your Supabase URL
                and public key, real staff login locks this portal automatically.
              </div>
              <button
                type="button"
                onClick={enterPreviewWorkspace}
                className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#121417] text-sm font-medium text-[#F8F9F8] transition-colors hover:bg-[#2A2F35] cursor-pointer"
              >
                Open Preview Workspace
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'design', label: 'Design & Content', icon: Palette },
    { id: 'shipping', label: 'Shipping & Rates', icon: Globe },
    { id: 'setup', label: 'Supabase & cPanel', icon: TerminalSquare },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9F8] lg:flex-row">
      {/* Left Sidebar (Desktop) */}
      <aside className="border-b border-[#E4E6E3] bg-[#FFFFFF] lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-[#E4E6E3] lg:py-5">
          <div>
            <p className="font-display text-base font-semibold tracking-tight text-[#121417]">
              {settings.brandName}
            </p>
            <p className="text-xs text-[#5C6268]">
              Operations · {isSupabaseConfigured ? 'Live' : 'Preview'}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitToStore}
            className="text-xs font-medium text-[#3B4046] hover:text-[#121417] lg:hidden cursor-pointer"
          >
            Storefront
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex min-h-[42px] items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#121417] text-[#F8F9F8]'
                    : 'text-[#3B4046] hover:bg-[#F2F3F2] hover:text-[#121417]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#E4E6E3] p-4 lg:block">
          <p className="truncate text-xs font-medium text-[#121417]">{staff.fullName}</p>
          <p className="truncate text-xs text-[#5C6268]">{staff.email}</p>
          <div className="mt-3 flex items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={onExitToStore}
              className="text-[#3B4046] hover:text-[#121417] cursor-pointer"
            >
              View store
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-[#5C6268] hover:text-[#B91C1C] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl">
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E6E3] pb-5">
            <div>
              <p className="text-xs text-[#5C6268]">
                Staff Portal / {navItems.find((n) => n.id === tab)?.label}
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#121417]">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>

            {tab === 'products' && (
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#121417] px-5 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            )}
            {tab === 'overview' && (
              <button
                type="button"
                onClick={() => {
                  setTab('products');
                  setEditingProduct(null);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#121417] px-5 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>New Product</span>
              </button>
            )}
          </div>

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="mt-6 space-y-8 animate-fade-rise">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C6268]">Paid Revenue (NGN)</p>
                  <p className="mt-2 font-mono text-xl font-medium text-[#121417] tabular-nums">
                    {formatRawCurrency(paidRevenueNgn, 'NGN')}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#5C6268] tabular-nums">
                    ≈ {formatRawCurrency(paidRevenueNgn * settings.ngnToGhsRate, 'GHS')}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C6268]">Awaiting Dispatch</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-[#121417] tabular-nums">
                    {pendingDispatchCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6268]">Orders ready for GIGL</p>
                </div>

                <div className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C6268]">Active Catalog SKUs</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-[#121417] tabular-nums">
                    {products.filter((p) => p.active).length}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6268]">{products.length} total items</p>
                </div>

                <div className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C6268]">Low Stock Alerts</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-[#121417] tabular-nums">
                    {lowStockCount}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6268]">6 units or fewer</p>
                </div>
              </div>

              <section className="overflow-hidden rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF]">
                <div className="flex items-center justify-between border-b border-[#E4E6E3] px-5 py-4">
                  <h2 className="font-display text-sm font-semibold text-[#121417]">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-medium text-[#3B4046] hover:text-[#121417] cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-[#E4E6E3] bg-[#F8F9F8] text-xs font-medium text-[#5C6268]">
                      <tr>
                        <th className="px-5 py-3">Order</th>
                        <th className="px-5 py-3">Customer</th>
                        <th className="px-5 py-3">Market</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6E3]">
                      {orders.slice(0, 5).map((order) => (
                        <tr
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          className="cursor-pointer transition-colors hover:bg-[#F8F9F8]"
                        >
                          <td className="px-5 py-3 font-mono text-xs font-medium text-[#121417]">
                            {order.orderRef}
                          </td>
                          <td className="px-5 py-3 text-[#121417]">{order.customerName}</td>
                          <td className="px-5 py-3 text-xs text-[#5C6268]">
                            {order.stateRegion}, {order.countryCode}
                          </td>
                          <td className={`px-5 py-3 text-xs font-medium ${getStatusTextColor(order.fulfillmentStatus)}`}>
                            {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-[#121417] tabular-nums">
                            {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {tab === 'products' && (
            <div className="mt-6 space-y-5 animate-fade-rise">
              <div className="relative max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6268]" />
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search by title, SKU, or category..."
                  className="min-h-[40px] w-full rounded-full border border-[#E4E6E3] bg-[#FFFFFF] pl-10 pr-4 text-sm focus:border-[#121417] focus:outline-none"
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="border-b border-[#E4E6E3] bg-[#F8F9F8] text-xs font-medium text-[#5C6268]">
                      <tr>
                        <th className="px-5 py-3">Product</th>
                        <th className="px-5 py-3">SKU</th>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-5 py-3 text-right">Stock</th>
                        <th className="px-5 py-3 text-right">Price (NGN)</th>
                        <th className="px-5 py-3">Visibility</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6E3]">
                      {filteredProducts.map((product) => (
                        <tr
                          key={product.id}
                          onClick={() => setEditingProduct(product)}
                          className="cursor-pointer transition-colors hover:bg-[#F8F9F8]"
                        >
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F2F3F2]">
                                <ProductImage
                                  src={product.imageUrl}
                                  alt={product.title}
                                  objectPosition={product.imagePosition}
                                  className="h-full w-full"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#121417]">{product.title}</p>
                                {product.featured && (
                                  <p className="text-[11px] text-[#B87314]">Featured</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-[#5C6268]">
                            {product.sku}
                          </td>
                          <td className="px-5 py-3 text-xs text-[#5C6268]">
                            {CATEGORY_LABELS[product.category]}
                          </td>
                          <td
                            className={`px-5 py-3 text-right font-mono text-xs tabular-nums ${
                              product.stockQuantity <= 6 ? 'font-medium text-[#B45309]' : 'text-[#121417]'
                            }`}
                          >
                            {product.stockQuantity}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-[#121417] tabular-nums">
                            {formatRawCurrency(product.priceNgn, 'NGN')}
                          </td>
                          <td className="px-5 py-3 text-xs">
                            <span className={product.active ? 'text-[#15803D]' : 'text-[#5C6268]'}>
                              {product.active ? 'Published' : 'Draft'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div className="mt-6 space-y-5 animate-fade-rise">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {(['all', 'processing', 'dispatched', 'delivered', 'awaiting_payment', 'cancelled'] as const).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setOrderStatusFilter(status)}
                        className={`min-h-[38px] rounded-full px-3.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          orderStatusFilter === status
                            ? 'bg-[#121417] text-[#F8F9F8]'
                            : 'border border-[#E4E6E3] bg-[#FFFFFF] text-[#3B4046]'
                        }`}
                      >
                        {status === 'all' ? 'All' : FULFILLMENT_LABELS[status]}
                      </button>
                    ),
                  )}
                </div>

                <div className="relative sm:w-60">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6268]" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Order ref, name, waybill..."
                    className="min-h-[40px] w-full rounded-full border border-[#E4E6E3] bg-[#FFFFFF] pl-10 pr-4 text-xs focus:border-[#121417] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF]">
                {loadingOrders ? (
                  <div className="p-10 text-center text-sm text-[#5C6268]">Loading orders...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#5C6268]">
                    No orders match the current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="border-b border-[#E4E6E3] bg-[#F8F9F8] text-xs font-medium text-[#5C6268]">
                        <tr>
                          <th className="px-5 py-3">Order</th>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Payment</th>
                          <th className="px-5 py-3">Fulfillment</th>
                          <th className="px-5 py-3">Waybill</th>
                          <th className="px-5 py-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E6E3]">
                        {filteredOrders.map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedOrder(order)}
                            className="cursor-pointer transition-colors hover:bg-[#F8F9F8]"
                          >
                            <td className="px-5 py-3 font-mono text-xs font-medium text-[#121417]">
                              {order.orderRef}
                            </td>
                            <td className="px-5 py-3 text-xs text-[#5C6268]">
                              {formatDate(order.createdAt)}
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-[#121417]">{order.customerName}</p>
                              <p className="text-xs text-[#5C6268]">
                                {order.stateRegion}, {order.countryCode}
                              </p>
                            </td>
                            <td className={`px-5 py-3 text-xs font-medium ${getPaymentTextColor(order.paymentStatus)}`}>
                              {PAYMENT_LABELS[order.paymentStatus]}
                            </td>
                            <td className={`px-5 py-3 text-xs font-medium ${getStatusTextColor(order.fulfillmentStatus)}`}>
                              {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-[#5C6268]">
                              {order.trackingNumber ?? '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs text-[#121417] tabular-nums">
                              {formatRawCurrency(order.totalCharged, order.currencyPaid)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DESIGN & CONTENT TAB */}
          {tab === 'design' && (
            <StorefrontEditorPanel
              settings={settings}
              onSettingsChange={onSettingsChange}
              onToast={onToast}
            />
          )}

          {/* SHIPPING & SETTINGS TAB */}
          {tab === 'shipping' && (
            <div className="mt-6 space-y-8 animate-fade-rise">
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6"
              >
                <h2 className="font-display text-base font-semibold text-[#121417]">
                  Storefront &amp; Exchange Rate Settings
                </h2>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#3B4046]">
                      1 NGN to GHS exchange rate
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      value={draftSettings.ngnToGhsRate}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          ngnToGhsRate: Number(e.target.value),
                        })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3B4046]">
                      Free Nigeria shipping threshold (NGN)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={draftSettings.freeShippingThresholdNgn}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          freeShippingThresholdNgn: Number(e.target.value),
                        })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3B4046]">
                      Support email
                    </label>
                    <input
                      type="email"
                      value={draftSettings.supportEmail}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, supportEmail: e.target.value })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3B4046]">
                      WhatsApp support number
                    </label>
                    <input
                      type="text"
                      value={draftSettings.whatsappNumber}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 font-mono text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#3B4046]">
                      Announcement bar text
                    </label>
                    <input
                      type="text"
                      value={draftSettings.announcementText}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, announcementText: e.target.value })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E4E6E3] px-3.5 text-sm"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[42px] rounded-full bg-[#121417] px-6 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>

              {/* Shipping Countries */}
              <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
                <h2 className="font-display text-base font-semibold text-[#121417]">
                  Active Delivery Countries ({settings.logisticsPartner})
                </h2>
                <div className="mt-4 divide-y divide-[#E4E6E3]">
                  {countries.map((country) => (
                    <div
                      key={country.isoCode}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#121417]">
                          {country.name}{' '}
                          <span className="font-mono text-xs font-normal text-[#5C6268]">
                            ({country.isoCode} · {country.currencyCode})
                          </span>
                        </p>
                        <p className="text-xs text-[#5C6268]">
                          {country.estimatedDays} · {country.regions.length} regions configured
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number"
                          min="0"
                          step="500"
                          defaultValue={country.baseFeeNgn}
                          onBlur={(e) => {
                            const nextFee = Number(e.target.value);
                            if (nextFee !== country.baseFeeNgn) {
                              void handleUpdateCountryFee(country, nextFee);
                            }
                          }}
                          aria-label={`${country.name} shipping fee in NGN`}
                          className="min-h-[38px] w-28 rounded-lg border border-[#E4E6E3] px-3 font-mono text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => void handleToggleCountry(country)}
                          className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
                            country.active
                              ? 'bg-[#121417] text-[#F8F9F8]'
                              : 'border border-[#E4E6E3] text-[#5C6268]'
                          }`}
                        >
                          {country.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add new African country */}
                <form
                  onSubmit={handleAddCountry}
                  className="mt-6 grid grid-cols-1 gap-3 border-t border-[#E4E6E3] pt-5 sm:grid-cols-6"
                >
                  <input
                    type="text"
                    value={newCountryName}
                    onChange={(e) => setNewCountryName(e.target.value)}
                    placeholder="Country (e.g. Kenya)"
                    className="min-h-[40px] rounded-xl border border-[#E4E6E3] px-3 text-xs sm:col-span-2"
                  />
                  <input
                    type="text"
                    maxLength={2}
                    value={newCountryIso}
                    onChange={(e) => setNewCountryIso(e.target.value.toUpperCase())}
                    placeholder="ISO (KE)"
                    className="min-h-[40px] rounded-xl border border-[#E4E6E3] px-3 font-mono text-xs uppercase"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newCountryFee}
                    onChange={(e) => setNewCountryFee(e.target.value)}
                    placeholder="Fee (NGN)"
                    className="min-h-[40px] rounded-xl border border-[#E4E6E3] px-3 font-mono text-xs tabular-nums"
                  />
                  <select
                    value={newCountryCurrency}
                    onChange={(e) => setNewCountryCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[40px] rounded-xl border border-[#E4E6E3] bg-[#FFFFFF] px-3 text-xs"
                  >
                    <option value="NGN">NGN</option>
                    <option value="GHS">GHS</option>
                  </select>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-full bg-[#121417] px-4 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] cursor-pointer"
                  >
                    Add Country
                  </button>
                  <input
                    type="text"
                    value={newCountryRegions}
                    onChange={(e) => setNewCountryRegions(e.target.value)}
                    placeholder="Comma-separated regions/states"
                    className="min-h-[38px] rounded-xl border border-[#E4E6E3] px-3 text-xs sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={newCountryDays}
                    onChange={(e) => setNewCountryDays(e.target.value)}
                    placeholder="Est. delivery window"
                    className="min-h-[38px] rounded-xl border border-[#E4E6E3] px-3 text-xs sm:col-span-2"
                  />
                </form>
              </section>
            </div>
          )}

          {/* SUPABASE & CPANEL DEPLOYMENT CENTER */}
          {tab === 'setup' && (
            <SetupPanel
              isSupabaseConfigured={isSupabaseConfigured}
              onResetPreview={() => {
                resetPreviewData();
                window.location.reload();
              }}
              onToast={onToast}
            />
          )}
        </div>
      </main>

      {editingProduct !== undefined && (
        <ProductEditorDrawer
          product={editingProduct}
          onClose={() => setEditingProduct(undefined)}
          onSaved={(saved) => {
            const exists = products.some((p) => p.id === saved.id);
            onProductsChange(
              exists ? products.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...products],
            );
            setEditingProduct(undefined);
            onToast(exists ? 'Product updated.' : 'Product added to catalog.');
          }}
          onDelete={async (productId) => {
            await deleteProduct(productId);
            onProductsChange(products.filter((p) => p.id !== productId));
            setEditingProduct(undefined);
            onToast('Product deleted.');
          }}
        />
      )}

      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdated={(updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            setSelectedOrder(null);
            onToast(`Order ${updated.orderRef} updated.`);
          }}
        />
      )}
    </div>
  );
}
