import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Palette,
  Plus,
  Search,
  ShoppingBag,
  Sun,
  Tag,
  TerminalSquare,
  Trash2,
  Upload,
  UserCog,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  AlibabaRawImport,
  AuditLogEntry,
  BulkQuote,
  CurrencyCode,
  FaqItem,
  FulfillmentStatus,
  NewsletterSubscriber,
  Order,
  Product,
  ProductReview,
  ProductSupplierInfo,
  PromoCode,
  ShippingCountry,
  ShippingZoneRate,
  SolarGuide,
  StaffProfile,
  StoreSettings,
  SupportClaim,
  ThemeMode,
} from '../types';
import {
  CATEGORY_LABELS,
  FULFILLMENT_LABELS,
  PAYMENT_LABELS,
  exportRowsToCsv,
  formatDate,
  formatRawCurrency,
  getPaymentTextColor,
  getStatusTextColor,
  isSafeMediaUrl,
} from '../lib/format';
import {
  deleteProduct,
  deleteShippingZoneRate,
  fetchOrders,
  fetchProductSuppliers,
  getActiveStaffSession,
  resetPreviewData,
  saveProduct,
  saveShippingCountry,
  saveShippingZoneRate,
  saveStoreSettings,
  sendStaffPasswordReset,
  signInStaff,
  signOutStaff,
} from '../lib/dataService';
import {
  extractImportFromUrlHash,
  loadImportQueue,
  saveImportQueue,
} from '../lib/alibabaImporter';
import {
  fetchAuditLogs,
  fetchBulkQuotes,
  fetchNewsletterSubscribers,
  fetchPromos,
  fetchSupportClaims,
  logStaffAction,
} from '../lib/contentService';
import { isSupabaseConfigured } from '../lib/supabase';
import { ProductEditorDrawer } from '../components/admin/ProductEditorDrawer';
import { OrderDetailDrawer } from '../components/admin/OrderDetailDrawer';
import { SetupPanel } from '../components/admin/SetupPanel';
import { StorefrontEditorPanel } from '../components/admin/StorefrontEditorPanel';
import {
  ContentCmsPanel,
  InboxPanel,
  PromosPanel,
} from '../components/admin/OperationsPanels';
import { TeamPanel } from '../components/admin/TeamPanel';
import { CustomersPanel } from '../components/admin/CustomersPanel';
import { ManualOrderModal } from '../components/admin/ManualOrderModal';
import { AlibabaImporterPanel } from '../components/admin/AlibabaImporterPanel';
import { ProductImage } from '../components/ProductImage';

interface AdminDashboardViewProps {
  products: Product[];
  countries: ShippingCountry[];
  zones: ShippingZoneRate[];
  settings: StoreSettings;
  guides: SolarGuide[];
  faqs: FaqItem[];
  reviews: ProductReview[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onProductsChange: (products: Product[]) => void;
  onCountriesChange: (countries: ShippingCountry[]) => void;
  onZonesChange: (zones: ShippingZoneRate[]) => void;
  onSettingsChange: (settings: StoreSettings) => void;
  onGuidesChange: (guides: SolarGuide[]) => void;
  onFaqsChange: (faqs: FaqItem[]) => void;
  onReviewsChange: (reviews: ProductReview[]) => void;
  onExitToStore: () => void;
  onToast: (message: string) => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'importer'
  | 'orders'
  | 'customers'
  | 'promos'
  | 'inbox'
  | 'content'
  | 'design'
  | 'shipping'
  | 'team'
  | 'setup';

export function AdminDashboardView({
  products,
  countries,
  zones,
  settings,
  guides,
  faqs,
  reviews,
  theme,
  onToggleTheme,
  onProductsChange,
  onCountriesChange,
  onZonesChange,
  onSettingsChange,
  onGuidesChange,
  onFaqsChange,
  onReviewsChange,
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
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [quotes, setQuotes] = useState<BulkQuote[]>([]);
  const [claims, setClaims] = useState<SupportClaim[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [suppliersMap, setSuppliersMap] = useState<Record<string, ProductSupplierInfo>>({});
  const [importQueue, setImportQueue] = useState<AlibabaRawImport[]>(() => loadImportQueue());

  // Filters
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | FulfillmentStatus>('all');

  // Drawers & modals
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkConfirmDelete, setBulkConfirmDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Settings & New Country / Zone form
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryIso, setNewCountryIso] = useState('');
  const [newCountryFee, setNewCountryFee] = useState('28000');
  const [newCountryDays, setNewCountryDays] = useState('5–10 business days');
  const [newCountryRegions, setNewCountryRegions] = useState('Capital Region, Central');
  const [newCountryCurrency, setNewCountryCurrency] = useState<CurrencyCode>('NGN');
  const [newCountryDialCode, setNewCountryDialCode] = useState('+234');

  const [zoneCountry, setZoneCountry] = useState('NG');
  const [zoneState, setZoneState] = useState('');
  const [zoneLga, setZoneLga] = useState('');
  const [zoneFee, setZoneFee] = useState('5500');
  const [zoneDays, setZoneDays] = useState('1–2 business days');

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getActiveStaffSession()
      .then((profile) => setStaff(profile))
      .finally(() => setCheckingAuth(false));
  }, []);

  // Capture incoming product payload sent from the Alibaba Chrome Extension or Bookmarklet
  useEffect(() => {
    const incoming = extractImportFromUrlHash();
    if (incoming) {
      setImportQueue((prev) => {
        const next = [incoming, ...prev];
        saveImportQueue(next);
        return next;
      });
      setTab('importer');
      window.history.replaceState({}, '', '/admin');
      onToast(`Captured "${incoming.rawTitle.slice(0, 42)}" from Alibaba!`);
    }
  }, [onToast]);

  useEffect(() => {
    if (!staff) return;
    setLoadingOrders(true);
    Promise.all([
      fetchOrders(),
      fetchPromos(),
      fetchBulkQuotes(),
      fetchSupportClaims(),
      fetchNewsletterSubscribers(),
      fetchAuditLogs(),
      fetchProductSuppliers(),
    ])
      .then(([ord, prm, qts, clm, sub, logs, supMap]) => {
        setOrders(ord);
        setPromos(prm);
        setQuotes(qts);
        setClaims(clm);
        setSubscribers(sub);
        setAuditLogs(logs);
        setSuppliersMap(supMap);
      })
      .catch(() => onToast('Some operations data could not load right now.'))
      .finally(() => setLoadingOrders(false));
  }, [staff, onToast]);

  const recordAudit = (action: string, entityType: string, entityRef: string, details: string) => {
    if (!staff) return;
    void logStaffAction(staff.email, action, entityType, entityRef, details).then(() => {
      void fetchAuditLogs().then(setAuditLogs);
    });
  };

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
  const pendingBankCount = useMemo(
    () =>
      orders.filter((o) => o.paymentMethod === 'bank_transfer' && o.paymentStatus === 'pending')
        .length,
    [orders],
  );
  const refundedCount = useMemo(
    () => orders.filter((o) => o.refundStatus === 'refunded' || o.refundStatus === 'partial').length,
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
      recordAudit('Updated store settings', 'settings', 'store_settings', `FX ${updated.ngnToGhsRate}`);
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
        dialCode: newCountryDialCode.trim() || '+234',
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

  const handleAddZoneRate = async (e: FormEvent) => {
    e.preventDefault();
    if (!zoneState.trim()) {
      onToast('Enter a state or region name.');
      return;
    }
    try {
      const created = await saveShippingZoneRate({
        countryCode: zoneCountry,
        stateRegion: zoneState.trim(),
        lgaDistrict: zoneLga.trim(),
        feeNgn: Number(zoneFee) || 0,
        estimatedDays: zoneDays.trim() || '2–4 business days',
        active: true,
      });
      onZonesChange([created, ...zones]);
      setZoneState('');
      setZoneLga('');
      onToast(`Added shipping override for ${created.stateRegion}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add zone override.');
    }
  };

  const handleExportOrdersCsv = () => {
    exportRowsToCsv(
      `classynt-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Order Ref',
        'Date',
        'Customer',
        'Email',
        'Phone',
        'Country',
        'State/Region',
        'LGA/District',
        'Digital Address',
        'Address',
        'Method',
        'Payment Status',
        'Fulfillment',
        'Refund Status',
        'Waybill',
        'Currency',
        'Total Charged',
        'Total NGN',
      ],
      filteredOrders.map((o) => [
        o.orderRef,
        o.createdAt,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.countryCode,
        o.stateRegion,
        o.lgaDistrict ?? '',
        o.digitalAddress ?? '',
        o.deliveryAddress,
        o.paymentMethod,
        o.paymentStatus,
        o.fulfillmentStatus,
        o.refundStatus,
        o.trackingNumber ?? '',
        o.currencyPaid,
        o.totalCharged,
        o.totalNgn,
      ]),
    );
    onToast(`Exported ${filteredOrders.length} orders to CSV.`);
  };

  const selectedProductSet = new Set(selectedProductIds);
  const allFilteredProductsSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((product) => selectedProductSet.has(product.id));
  const someFilteredProductsSelected = filteredProducts.some((product) =>
    selectedProductSet.has(product.id),
  );

  const toggleProductSelection = (productId: string) => {
    setBulkConfirmDelete(false);
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const toggleAllFilteredProducts = () => {
    setBulkConfirmDelete(false);
    const visibleIds = filteredProducts.map((p) => p.id);
    if (visibleIds.length === 0) return;
    setSelectedProductIds((prev) => {
      if (visibleIds.every((id) => prev.includes(id))) {
        const visibleSet = new Set(visibleIds);
        return prev.filter((id) => !visibleSet.has(id));
      }
      return Array.from(new Set([...prev, ...visibleIds]));
    });
  };

  const handleBulkDeleteProducts = async () => {
    const targetProducts = products.filter((p) => selectedProductSet.has(p.id));
    if (targetProducts.length === 0) return;
    setBulkDeleting(true);
    try {
      const results = await Promise.allSettled(
        targetProducts.map(async (product) => {
          await deleteProduct(product.id);
          return product;
        }),
      );
      const deletedProducts = results
        .filter((r): r is PromiseFulfilledResult<Product> => r.status === 'fulfilled')
        .map((r) => r.value);
      const failedCount = targetProducts.length - deletedProducts.length;
      if (deletedProducts.length > 0) {
        const deletedIds = new Set(deletedProducts.map((p) => p.id));
        onProductsChange(products.filter((p) => !deletedIds.has(p.id)));
        setSelectedProductIds((prev) => prev.filter((id) => !deletedIds.has(id)));
        recordAudit(
          'Bulk deleted products',
          'product',
          `${deletedProducts.length} items`,
          deletedProducts
            .slice(0, 5)
            .map((p) => p.sku)
            .join(', '),
        );
      }
      setBulkConfirmDelete(false);
      if (failedCount > 0) {
        onToast(
          `Deleted ${deletedProducts.length} product(s); ${failedCount} failed to delete.`,
        );
      } else {
        onToast(`Deleted ${deletedProducts.length} product(s).`);
      }
    } finally {
      setBulkDeleting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">
        Checking staff session...
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 text-ink">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExitToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to storefront</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-ink cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>

          <h1 className="mt-6 font-display text-2xl font-semibold tracking-tight text-ink">
            Staff Portal
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Sign in to manage {settings.brandName} products, orders, content, and shipping rates.
          </p>

          {isSupabaseConfigured ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              {loginError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]"
                >
                  {loginError}
                </p>
              )}
              {resetMessage && (
                <p
                  role="status"
                  className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-xs leading-relaxed text-[#15803D] dark:border-[#166534] dark:bg-[#0B2918] dark:text-[#4ADE80]"
                >
                  {resetMessage}
                </p>
              )}
              <div>
                <label className="block text-xs font-medium text-ink-secondary">Staff email</label>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-ink-secondary">Password</label>
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={() => void handleResetPassword()}
                    className="text-xs font-medium text-muted hover:text-ink cursor-pointer"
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
                    className="min-h-[44px] w-full rounded-xl border border-line bg-canvas pl-3.5 pr-11 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={signingIn}
                className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-ink text-sm font-medium text-canvas hover:opacity-90 cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-well p-4 text-xs leading-relaxed text-ink-secondary">
                Preview mode active. Open the workspace to manage products, promos, reviews,
                guides, orders, and NG/GH shipping rates.
              </div>
              <button
                type="button"
                onClick={enterPreviewWorkspace}
                className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-ink text-sm font-medium text-canvas transition hover:opacity-90 cursor-pointer"
              >
                Open Preview Workspace
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const unreadInboxCount =
    quotes.filter((q) => q.status === 'new').length +
    claims.filter((c) => c.status === 'open').length;

  const ngRevenueNgn = orders
    .filter((o) => o.paymentStatus === 'paid' && o.countryCode === 'NG')
    .reduce((s, o) => s + o.totalNgn, 0);
  const ghRevenueNgn = orders
    .filter((o) => o.paymentStatus === 'paid' && o.countryCode === 'GH')
    .reduce((s, o) => s + o.totalNgn, 0);
  const topSellers = (() => {
    const map = new Map<string, { title: string; qty: number; rev: number }>();
    for (const o of orders) {
      if (o.paymentStatus !== 'paid') continue;
      for (const it of o.items) {
        const cur = map.get(it.productSku) ?? { title: it.productTitle, qty: 0, rev: 0 };
        cur.qty += it.quantity;
        cur.rev += it.lineTotalNgn;
        map.set(it.productSku, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.rev - a.rev).slice(0, 5);
  })();

  const CSV_HEADERS = [
    'title',
    'sku',
    'category',
    'priceNgn',
    'compareAtPriceNgn',
    'stockQuantity',
    'shortTagline',
    'description',
    'imageUrl',
    'featured',
    'active',
  ];

  const handleDownloadCsvTemplate = () => {
    exportRowsToCsv('classynt-products-template.csv', CSV_HEADERS, [
      [
        'Example 100W Solar Panel',
        'CE-PNL-100W',
        'lighting',
        85000,
        95000,
        25,
        'Monocrystalline high-efficiency 100W solar panel.',
        'Built with tempered glass and weatherproof aluminum frame.',
        '',
        'false',
        'true',
      ],
    ]);
    onToast('Downloaded product CSV template.');
  };

  const handleExportProductsCsv = () => {
    exportRowsToCsv(
      `classynt-products-${new Date().toISOString().slice(0, 10)}.csv`,
      CSV_HEADERS,
      products.map((p) => [
        p.title,
        p.sku,
        p.category,
        p.priceNgn,
        p.compareAtPriceNgn ?? '',
        p.stockQuantity,
        p.shortTagline,
        p.description,
        p.imageUrl,
        p.featured ? 'true' : 'false',
        p.active ? 'true' : 'false',
      ]),
    );
    onToast(`Exported ${products.length} products to CSV.`);
  };

  const handleImportProductsCsv = async (file: File) => {
    setImportingCsv(true);
    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('CSV file must be 2 MB or smaller.');
      }
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) throw new Error('CSV file must include a header row and at least 1 product.');
      if (lines.length - 1 > 500) {
        throw new Error('CSV import is limited to 500 products per upload.');
      }
      const splitCsv = (row: string) =>
        row.match(/("([^"]|"")*"|[^,]+)/g)?.map((cell) => cell.trim().replace(/^"|"$/g, '').replace(/""/g, '"')) ?? [];
      const headers = splitCsv(lines[0]).map((h) => h.toLowerCase());
      const validCats = ['solar_fans', 'routers', 'speakers', 'lighting', 'power_banks'] as const;
      let added = 0;
      const nextList = [...products];
      for (let i = 1; i < lines.length; i++) {
        const vals = splitCsv(lines[i]);
        const get = (key: string) => vals[headers.indexOf(key.toLowerCase())] ?? '';
        const title = get('title');
        const sku = get('sku');
        if (!title || !sku) continue;
        const rawCat = get('category');
        const category = (validCats as readonly string[]).includes(rawCat)
          ? (rawCat as Product['category'])
          : 'lighting';
        const rawImg = get('imageurl');
        const safeImg = rawImg && isSafeMediaUrl(rawImg) ? rawImg : '';
        const saved = await saveProduct({
          title,
          sku,
          slug: '',
          category,
          priceNgn: Math.max(0, Number(get('pricengn')) || 0),
          compareAtPriceNgn: get('compareatpricengn') ? Math.max(0, Number(get('compareatpricengn')) || 0) : null,
          stockQuantity: Math.max(0, Math.round(Number(get('stockquantity')) || 0)),
          shortTagline: get('shorttagline') || title,
          description: get('description') || title,
          imageUrl: safeImg,
          galleryUrls: [],
          variants: [],
          specs: [],
          featured: get('featured').toLowerCase() === 'true',
          active: get('active').toLowerCase() !== 'false',
        });
        const idx = nextList.findIndex((p) => p.sku === saved.sku);
        if (idx >= 0) nextList[idx] = saved;
        else nextList.unshift(saved);
        added += 1;
      }
      onProductsChange(nextList);
      recordAudit('Bulk imported products', 'product', 'CSV', `${added} products imported`);
      onToast(`Imported ${added} product${added === 1 ? '' : 's'} from CSV.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setImportingCsv(false);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'importer', label: 'Alibaba Importer', icon: Wand2, badge: importQueue.length || undefined },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: pendingDispatchCount || undefined },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'promos', label: 'Promos', icon: Tag },
    { id: 'inbox', label: 'Inbox', icon: Inbox, badge: unreadInboxCount || undefined },
    { id: 'content', label: 'Guides & FAQ', icon: BookOpen },
    { id: 'design', label: 'Design & CMS', icon: Palette },
    { id: 'shipping', label: 'Shipping & Zones', icon: Globe },
    { id: 'team', label: 'Team & Staff', icon: UserCog },
    { id: 'setup', label: 'Setup & Logs', icon: TerminalSquare },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:flex-row">
      {/* Sidebar */}
      <aside className="border-b border-line bg-surface lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-line lg:py-5">
          <div>
            <p className="font-display text-base font-semibold tracking-tight text-ink">
              {settings.brandName}
            </p>
            <p className="text-xs text-muted">
              Staff Portal · {isSupabaseConfigured ? 'Live' : 'Preview'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-ink cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="text-xs font-medium text-ink-secondary hover:text-ink lg:hidden cursor-pointer"
            >
              Store
            </button>
          </div>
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
                className={`flex min-h-[40px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-ink text-canvas'
                    : 'text-ink-secondary hover:bg-well hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="flex-1 text-left">{item.label}</span>
                {item.badge ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active ? 'bg-accent text-white' : 'bg-accent text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-line p-4 lg:block">
          <p className="truncate text-xs font-medium text-ink">{staff.fullName}</p>
          <p className="truncate text-xs text-muted">{staff.email}</p>
          <div className="mt-3 flex items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={onExitToStore}
              className="text-ink-secondary hover:text-ink cursor-pointer"
            >
              View store
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-muted hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl min-w-0">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-xs text-muted">
                Staff Portal / {navItems.find((n) => n.id === tab)?.label}
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>

            {tab === 'products' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                >
                  Template
                </button>
                <button
                  type="button"
                  onClick={handleExportProductsCsv}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
                <label className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink hover:border-ink cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{importingCsv ? 'Importing...' : 'Import CSV'}</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    disabled={importingCsv}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportProductsCsv(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-ink px-5 text-xs font-medium text-canvas hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Product</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('importer')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-accent bg-well px-4 text-xs font-medium text-accent hover:bg-surface whitespace-nowrap cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Import from Alibaba</span>
                </button>
              </div>
            )}
            {tab === 'orders' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManualOrderOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Manual Order</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink hover:border-ink whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
              </div>
            )}
          </div>

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="mt-6 space-y-8 animate-fade-rise">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-xs text-muted">Paid Revenue (NGN)</p>
                  <p className="mt-2 font-mono text-xl font-medium text-ink tabular-nums">
                    {formatRawCurrency(paidRevenueNgn, 'NGN')}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted tabular-nums">
                    ≈ {formatRawCurrency(paidRevenueNgn * settings.ngnToGhsRate, 'GHS')}
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-xs text-muted">Awaiting Dispatch</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
                    {pendingDispatchCount}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {pendingBankCount > 0
                      ? `${pendingBankCount} pending bank transfer`
                      : 'Ready for GIGL'}
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-xs text-muted">Catalog &amp; Low Stock</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
                    {products.filter((p) => p.active).length}
                  </p>
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    {lowStockCount} low stock (≤6)
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <p className="text-xs text-muted">Refunds &amp; Inbox</p>
                  <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
                    {refundedCount}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {quotes.filter((q) => q.status === 'new').length} new quotes ·{' '}
                    {claims.filter((c) => c.status === 'open').length} open claims
                  </p>
                </div>
              </div>

              {/* Analytics: NG vs GH Split & Top Products */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
                  <h2 className="font-display text-sm font-semibold text-ink">Market Split (Paid Revenue)</h2>
                  {[
                    { label: 'Nigeria (NGN)', amount: ngRevenueNgn },
                    { label: 'Ghana (NGN equiv.)', amount: ghRevenueNgn },
                  ].map((m) => {
                    const pct = paidRevenueNgn > 0 ? Math.round((m.amount / paidRevenueNgn) * 100) : 0;
                    return (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-ink-secondary">{m.label}</span>
                          <span className="font-mono text-ink tabular-nums">
                            {formatRawCurrency(m.amount, 'NGN')} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-well">
                          <div
                            className="h-full rounded-full bg-accent transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section className="rounded-2xl border border-line bg-surface p-5">
                  <h2 className="font-display text-sm font-semibold text-ink">Top Selling Products</h2>
                  {topSellers.length === 0 ? (
                    <p className="mt-3 text-xs text-muted">No paid sales recorded yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-line text-xs">
                      {topSellers.map((item) => (
                        <li key={item.title} className="flex items-center justify-between py-2.5">
                          <span className="truncate pr-3 font-medium text-ink">{item.title}</span>
                          <span className="shrink-0 font-mono text-muted tabular-nums">
                            {item.qty} sold · {formatRawCurrency(item.rev, 'NGN')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <section className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                  <h2 className="font-display text-sm font-semibold text-ink">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-line bg-well text-xs font-medium text-muted">
                      <tr>
                        <th className="px-5 py-3">Order</th>
                        <th className="px-5 py-3">Customer</th>
                        <th className="px-5 py-3">Market</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {orders.slice(0, 6).map((order) => (
                        <tr
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          className="cursor-pointer transition-colors hover:bg-well"
                        >
                          <td className="px-5 py-3 font-mono text-xs font-medium text-ink">
                            {order.orderRef}
                          </td>
                          <td className="px-5 py-3 text-ink">{order.customerName}</td>
                          <td className="px-5 py-3 text-xs text-muted">
                            {order.stateRegion}, {order.countryCode}
                          </td>
                          <td
                            className={`px-5 py-3 text-xs font-medium ${getStatusTextColor(order.fulfillmentStatus)}`}
                          >
                            {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-ink tabular-nums">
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

          {/* PRODUCTS */}
          {tab === 'products' && (
            <div className="mt-6 space-y-5 animate-fade-rise">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search by title, SKU, or category..."
                    className="min-h-[40px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </div>

                {selectedProductIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2">
                    <span className="text-xs font-medium text-ink">
                      {selectedProductIds.length} selected
                    </span>
                    <button
                      type="button"
                      disabled={bulkDeleting}
                      onClick={() => {
                        setSelectedProductIds([]);
                        setBulkConfirmDelete(false);
                      }}
                      className="min-h-[34px] rounded-full border border-line px-3 text-xs font-medium text-ink-secondary hover:border-ink hover:text-ink disabled:opacity-50 cursor-pointer"
                    >
                      Clear
                    </button>
                    {bulkConfirmDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={bulkDeleting}
                          onClick={() => void handleBulkDeleteProducts()}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-red-600 px-3.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>
                            {bulkDeleting
                              ? 'Deleting...'
                              : `Confirm delete (${selectedProductIds.length})`}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={bulkDeleting}
                          onClick={() => setBulkConfirmDelete(false)}
                          className="min-h-[34px] rounded-full border border-line px-3 text-xs font-medium text-muted hover:text-ink disabled:opacity-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setBulkConfirmDelete(true)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-3.5 text-xs font-medium text-red-700 transition hover:bg-red-500/15 dark:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete selected ({selectedProductIds.length})</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left text-sm">
                    <thead className="border-b border-line bg-well text-xs font-medium text-muted">
                      <tr>
                        <th className="w-11 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label="Select all visible products"
                            checked={allFilteredProductsSelected}
                            ref={(el) => {
                              if (el) {
                                el.indeterminate =
                                  someFilteredProductsSelected && !allFilteredProductsSelected;
                              }
                            }}
                            onChange={toggleAllFilteredProducts}
                            className="h-4 w-4 rounded border-line accent-ink cursor-pointer"
                          />
                        </th>
                        <th className="px-5 py-3">Product</th>
                        <th className="px-5 py-3">SKU</th>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-5 py-3 text-right">Stock</th>
                        <th className="px-5 py-3 text-right">Price (NGN)</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredProducts.map((product) => {
                        const isSelected = selectedProductSet.has(product.id);
                        return (
                          <tr
                            key={product.id}
                            onClick={() => setEditingProduct(product)}
                            className={`cursor-pointer transition-colors hover:bg-well ${
                              isSelected ? 'bg-well/70' : ''
                            }`}
                          >
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${product.title}`}
                                checked={isSelected}
                                onChange={() => toggleProductSelection(product.id)}
                                className="h-4 w-4 rounded border-line accent-ink cursor-pointer"
                              />
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-well">
                                  <ProductImage
                                    src={product.imageUrl}
                                    alt={product.title}
                                    objectPosition={product.imagePosition}
                                    className="h-full w-full"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-ink">{product.title}</p>
                                  <p className="text-[11px] text-muted">
                                    {product.featured ? 'Featured · ' : ''}
                                    {product.variants?.length
                                      ? `${product.variants.length} variants`
                                      : `${product.galleryUrls?.length || 1} img`}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-muted">{product.sku}</td>
                            <td className="px-5 py-3 text-xs text-muted">
                              {CATEGORY_LABELS[product.category]}
                            </td>
                            <td
                              className={`px-5 py-3 text-right font-mono text-xs tabular-nums ${
                                product.stockQuantity <= 6
                                  ? 'font-medium text-amber-600 dark:text-amber-400'
                                  : 'text-ink'
                              }`}
                            >
                              {product.stockQuantity}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs text-ink tabular-nums">
                              {formatRawCurrency(product.priceNgn, 'NGN')}
                            </td>
                            <td className="px-5 py-3 text-xs">
                              <span
                                className={
                                  product.active
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-muted'
                                }
                              >
                                {product.active ? 'Published' : 'Draft'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredProducts.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                            No products match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="mt-6 space-y-5 animate-fade-rise">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {(
                    [
                      'all',
                      'processing',
                      'dispatched',
                      'delivered',
                      'awaiting_payment',
                      'cancelled',
                    ] as const
                  ).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setOrderStatusFilter(status)}
                      className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-medium cursor-pointer ${
                        orderStatusFilter === status
                          ? 'bg-ink text-canvas'
                          : 'border border-line bg-surface text-ink-secondary'
                      }`}
                    >
                      {status === 'all' ? 'All' : FULFILLMENT_LABELS[status]}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-60">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Order ref, name, waybill..."
                    className="min-h-[40px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-xs text-ink focus:border-ink focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                {loadingOrders ? (
                  <div className="p-10 text-center text-sm text-muted">Loading orders...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-muted">
                    No orders match the current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-sm">
                      <thead className="border-b border-line bg-well text-xs font-medium text-muted">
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
                      <tbody className="divide-y divide-line">
                        {filteredOrders.map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedOrder(order)}
                            className="cursor-pointer transition-colors hover:bg-well"
                          >
                            <td className="px-5 py-3 font-mono text-xs font-medium text-ink">
                              {order.orderRef}
                            </td>
                            <td className="px-5 py-3 text-xs text-muted">
                              {formatDate(order.createdAt)}
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-ink">{order.customerName}</p>
                              <p className="text-xs text-muted">
                                {order.stateRegion}, {order.countryCode}
                              </p>
                            </td>
                            <td
                              className={`px-5 py-3 text-xs font-medium ${getPaymentTextColor(order.paymentStatus)}`}
                            >
                              {PAYMENT_LABELS[order.paymentStatus]}
                              {order.paymentMethod === 'bank_transfer' ? ' (Bank)' : ''}
                            </td>
                            <td
                              className={`px-5 py-3 text-xs font-medium ${getStatusTextColor(order.fulfillmentStatus)}`}
                            >
                              {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-muted">
                              {order.trackingNumber ?? '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs text-ink tabular-nums">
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

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <CustomersPanel orders={orders} onToast={onToast} />
          )}

          {/* PROMOS */}
          {tab === 'promos' && (
            <PromosPanel promos={promos} onPromosChange={setPromos} onToast={onToast} />
          )}

          {/* INBOX */}
          {tab === 'inbox' && (
            <InboxPanel
              reviews={reviews}
              products={products}
              quotes={quotes}
              claims={claims}
              subscribers={subscribers}
              onReviewsChange={onReviewsChange}
              onQuotesChange={setQuotes}
              onClaimsChange={setClaims}
              onToast={onToast}
            />
          )}

          {/* GUIDES & FAQ */}
          {tab === 'content' && (
            <ContentCmsPanel
              guides={guides}
              faqs={faqs}
              onGuidesChange={onGuidesChange}
              onFaqsChange={onFaqsChange}
              onToast={onToast}
            />
          )}

          {/* DESIGN & CMS */}
          {tab === 'design' && (
            <StorefrontEditorPanel
              settings={settings}
              onSettingsChange={(updated) => {
                onSettingsChange(updated);
                recordAudit('Updated storefront design', 'settings', 'design', updated.brandName);
              }}
              onToast={onToast}
            />
          )}

          {/* SHIPPING & ZONES */}
          {tab === 'shipping' && (
            <div className="mt-6 space-y-8 animate-fade-rise">
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-line bg-surface p-6"
              >
                <h2 className="font-display text-base font-semibold text-ink">
                  Exchange Rate &amp; Store Contact Settings
                </h2>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
                      Support email
                    </label>
                    <input
                      type="email"
                      value={draftSettings.supportEmail}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, supportEmail: e.target.value })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary">
                      WhatsApp support number
                    </label>
                    <input
                      type="text"
                      value={draftSettings.whatsappNumber}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm text-ink"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[42px] rounded-full bg-ink px-6 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>

              {/* Shipping Countries */}
              <section className="rounded-2xl border border-line bg-surface p-6">
                <h2 className="font-display text-base font-semibold text-ink">
                  Active Delivery Countries ({settings.logisticsPartner})
                </h2>
                <div className="mt-4 divide-y divide-line">
                  {countries.map((country) => (
                    <div
                      key={country.isoCode}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {country.name}{' '}
                          <span className="font-mono text-xs font-normal text-muted">
                            ({country.isoCode} · {country.dialCode} · {country.currencyCode})
                          </span>
                        </p>
                        <p className="text-xs text-muted">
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
                          className="min-h-[38px] w-28 rounded-lg border border-line bg-canvas px-3 font-mono text-xs text-ink tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => void handleToggleCountry(country)}
                          className={`min-h-[38px] rounded-full px-4 text-xs font-medium cursor-pointer ${
                            country.active ? 'bg-ink text-canvas' : 'border border-line text-muted'
                          }`}
                        >
                          {country.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Country */}
                <form
                  onSubmit={handleAddCountry}
                  className="mt-6 grid grid-cols-1 gap-3 border-t border-line pt-5 sm:grid-cols-6"
                >
                  <input
                    type="text"
                    value={newCountryName}
                    onChange={(e) => setNewCountryName(e.target.value)}
                    placeholder="Country (e.g. Kenya)"
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink sm:col-span-2"
                  />
                  <input
                    type="text"
                    maxLength={2}
                    value={newCountryIso}
                    onChange={(e) => setNewCountryIso(e.target.value.toUpperCase())}
                    placeholder="ISO (KE)"
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 font-mono text-xs uppercase text-ink"
                  />
                  <input
                    type="text"
                    value={newCountryDialCode}
                    onChange={(e) => setNewCountryDialCode(e.target.value)}
                    placeholder="+254"
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newCountryFee}
                    onChange={(e) => setNewCountryFee(e.target.value)}
                    placeholder="Fee (NGN)"
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink"
                  />
                  <select
                    value={newCountryCurrency}
                    onChange={(e) => setNewCountryCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="NGN">NGN</option>
                    <option value="GHS">GHS</option>
                  </select>
                  <input
                    type="text"
                    value={newCountryRegions}
                    onChange={(e) => setNewCountryRegions(e.target.value)}
                    placeholder="Comma-separated regions/states"
                    className="min-h-[38px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink sm:col-span-3"
                  />
                  <input
                    type="text"
                    value={newCountryDays}
                    onChange={(e) => setNewCountryDays(e.target.value)}
                    placeholder="Est. delivery window"
                    className="min-h-[38px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink sm:col-span-2"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
                  >
                    Add Country
                  </button>
                </form>
              </section>

              {/* State / LGA Shipping Zone Overrides */}
              <section className="rounded-2xl border border-line bg-surface p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-ink">
                    Per-State / LGA Rate Overrides ({zones.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Override the base country fee for specific states, regions, or LGAs (e.g. Lagos Island, Lekki, Greater Accra).
                  </p>
                </div>

                <form
                  onSubmit={handleAddZoneRate}
                  className="grid grid-cols-1 gap-3 rounded-xl bg-well p-4 sm:grid-cols-5"
                >
                  <select
                    value={zoneCountry}
                    onChange={(e) => setZoneCountry(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                  >
                    {countries.map((c) => (
                      <option key={c.isoCode} value={c.isoCode}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={zoneState}
                    onChange={(e) => setZoneState(e.target.value)}
                    placeholder="State/Region (e.g. Lagos)"
                    className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                  />
                  <input
                    type="text"
                    value={zoneLga}
                    onChange={(e) => setZoneLga(e.target.value)}
                    placeholder="LGA (optional)"
                    className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                  />
                  <input
                    type="number"
                    min={0}
                    value={zoneFee}
                    onChange={(e) => setZoneFee(e.target.value)}
                    placeholder="Fee (NGN)"
                    className="min-h-[38px] rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] rounded-full bg-ink px-4 text-xs font-medium text-canvas cursor-pointer"
                  >
                    Add Override
                  </button>
                  <input
                    type="text"
                    value={zoneDays}
                    onChange={(e) => setZoneDays(e.target.value)}
                    placeholder="Delivery window (e.g. 1–2 business days)"
                    className="min-h-[36px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink sm:col-span-5"
                  />
                </form>

                <div className="divide-y divide-line">
                  {zones.map((z) => (
                    <div
                      key={z.id}
                      className="flex items-center justify-between py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {z.stateRegion}
                          {z.lgaDistrict ? ` · ${z.lgaDistrict}` : ''}{' '}
                          <span className="font-normal text-muted">({z.countryCode})</span>
                        </p>
                        <p className="text-muted">
                          {formatRawCurrency(z.feeNgn, 'NGN')} · {z.estimatedDays}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteShippingZoneRate(z.id);
                          onZonesChange(zones.filter((x) => x.id !== z.id));
                          onToast('Removed zone override.');
                        }}
                        className="flex h-8 w-8 items-center justify-center text-muted hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TEAM & STAFF */}
          {tab === 'team' && staff && (
            <TeamPanel
              currentStaff={staff}
              onToast={onToast}
              onAudit={(action, ref, details) => recordAudit(action, 'staff', ref, details)}
            />
          )}

          {/* ALIBABA IMPORTER */}
          {tab === 'importer' && (
            <AlibabaImporterPanel
              queue={importQueue}
              onQueueChange={setImportQueue}
              onProductImported={(savedProduct, savedSupplier) => {
                onProductsChange([savedProduct, ...products]);
                setSuppliersMap((prev) => ({ ...prev, [savedProduct.id]: savedSupplier }));
                recordAudit(
                  savedProduct.active ? 'Imported & published product' : 'Imported draft product',
                  'product',
                  savedProduct.sku,
                  savedProduct.title,
                );
              }}
              onToast={onToast}
            />
          )}

          {/* SETUP & AUDIT LOGS */}
          {tab === 'setup' && (
            <SetupPanel
              isSupabaseConfigured={isSupabaseConfigured}
              auditLogs={auditLogs}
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
          supplierInfo={editingProduct ? suppliersMap[editingProduct.id] ?? null : null}
          onClose={() => setEditingProduct(undefined)}
          onSaved={(saved, savedSupplier) => {
            const exists = products.some((p) => p.id === saved.id);
            onProductsChange(
              exists ? products.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...products],
            );
            if (savedSupplier) {
              setSuppliersMap((prev) => ({ ...prev, [saved.id]: savedSupplier }));
            }
            recordAudit(exists ? 'Updated product' : 'Created product', 'product', saved.sku, saved.title);
            setEditingProduct(undefined);
            onToast(exists ? 'Product updated.' : 'Product added to catalog.');
          }}
          onDelete={async (productId) => {
            const removed = products.find((p) => p.id === productId);
            await deleteProduct(productId);
            onProductsChange(products.filter((p) => p.id !== productId));
            setSelectedProductIds((prev) => prev.filter((id) => id !== productId));
            recordAudit('Deleted product', 'product', removed?.sku ?? productId, removed?.title ?? '');
            setEditingProduct(undefined);
            onToast('Product deleted.');
          }}
        />
      )}

      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          settings={settings}
          suppliersMap={suppliersMap}
          onClose={() => setSelectedOrder(null)}
          onUpdated={(updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            recordAudit(
              'Updated order',
              'order',
              updated.orderRef,
              `${updated.paymentStatus} / ${updated.fulfillmentStatus}`,
            );
            setSelectedOrder(null);
            onToast(`Order ${updated.orderRef} updated.`);
          }}
        />
      )}

      {manualOrderOpen && (
        <ManualOrderModal
          products={products}
          settings={settings}
          onClose={() => setManualOrderOpen(false)}
          onCreated={(created) => {
            setOrders((prev) => [created, ...prev]);
            recordAudit('Created manual order', 'order', created.orderRef, created.customerName);
            setManualOrderOpen(false);
            onToast(`Created manual order ${created.orderRef}.`);
          }}
        />
      )}
    </div>
  );
}
