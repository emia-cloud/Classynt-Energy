export type CurrencyCode = 'NGN' | 'GHS';

export type ThemeMode = 'light' | 'dark';

export type ProductCategory =
  | 'solar_fans'
  | 'routers'
  | 'speakers'
  | 'lighting'
  | 'power_banks';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type PaymentMethod = 'flutterwave' | 'bank_transfer';

export type RefundStatus = 'none' | 'requested' | 'partial' | 'refunded';

export type FulfillmentStatus =
  | 'awaiting_payment'
  | 'processing'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type ProcurementStatus =
  | 'not_ordered'
  | 'ordered_from_supplier'
  | 'at_china_warehouse'
  | 'in_transit_to_ng'
  | 'received_in_ng';

export interface ProductSupplierInfo {
  productId: string;
  supplierUrl: string;
  supplierName: string;
  supplierSku: string;
  costUsd: number;
  weightKg: number;
  chinaShippingUsd: number;
  logisticsCostNgn: number;
  supplierNotes: string;
  updatedAt: string;
}

export interface AlibabaPriceTier {
  priceUsd: number;
  qtyLabel: string;
}

export interface AlibabaRawImport {
  id: string;
  sourceUrl: string;
  supplierName?: string;
  rawTitle: string;
  priceUsd?: number;
  priceTiers?: AlibabaPriceTier[];
  soldCount?: string;
  supplierSku?: string;
  modelNumber?: string;
  weightKg?: number;
  packageSize?: string;
  warranty?: string;
  images: string[];
  descriptionImages: string[];
  descriptionText: string;
  specs: ProductSpec[];
  variants: Array<{ label: string; priceUsd?: number }>;
  capturedAt: string;
}

export interface TitleReplaceRule {
  find: string;
  replace: string;
}

export interface ImportRules {
  stripWords: string[];
  replaceRules: TitleReplaceRule[];
  brandPrefix: string;
  skuPrefix: string;
  maxTitleWords: number;
  usdToNgnRate: number;
  chinaDomesticShippingUsd: number;
  freightMode: 'per_kg' | 'flat_ngn';
  freightItemType?: 'normal' | 'sensitive';
  freightUsdPerKg: number;
  giglBelow5kgSurchargeUsd?: number;
  freightVatPercent?: number;
  flatLogisticsNgn: number;
  customsBufferPercent: number;
  markupPercent: number;
  roundToNearestNgn: number;
  compareAtMarkupPercent: number;
  defaultCategory: ProductCategory;
  defaultStockQuantity: number;
  defaultLeadTimeNote: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  skuSuffix: string;
  priceDeltaNgn: number;
  stockQuantity: number;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  title: string;
  shortTagline: string;
  category: ProductCategory;
  description: string;
  specs: ProductSpec[];
  priceNgn: number;
  compareAtPriceNgn: number | null;
  stockQuantity: number;
  featured: boolean;
  active: boolean;
  imageUrl: string;
  galleryUrls: string[];
  variants: ProductVariant[];
  model3dUrl?: string;
  imagePosition?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingZoneRate {
  id: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict: string;
  feeNgn: number;
  estimatedDays: string;
  active: boolean;
}

export interface ShippingCountry {
  isoCode: string;
  name: string;
  currencyCode: CurrencyCode;
  dialCode: string;
  regions: string[];
  baseFeeNgn: number;
  estimatedDays: string;
  carrierName: string;
  active: boolean;
  sortOrder: number;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  ctaText: string;
  secondaryCtaText: string;
  imageUrl: string;
  targetCategory: 'all' | ProductCategory;
}

export interface PageContentEntry {
  headline?: string;
  body?: string;
}

export interface StoreSettings {
  brandName: string;
  formerBrandName: string;
  announcementText: string;
  showAnnouncement: boolean;
  ngnToGhsRate: number;
  freeShippingThresholdNgn: number;
  supportEmail: string;
  whatsappNumber: string;
  logisticsPartner: string;
  heroImageUrl: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCtaText: string;
  heroSlides: HeroSlide[];
  storyImageUrl: string;
  storyEyebrow: string;
  storyHeadline: string;
  storyBody: string;
  footerTagline: string;
  accentColor: string;
  socialFacebook: string;
  socialInstagram: string;
  socialYoutube: string;
  metaPixelId: string;
  ga4MeasurementId: string;
  cookieBannerEnabled: boolean;
  bankTransferEnabled: boolean;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankInstructions: string;
  businessAddress: string;
  taxIdLabel: string;
  vatPercent: number;
  christmasMode?: boolean;
  freeShippingEnabled?: boolean;
  pageContents?: Partial<Record<InfoPageSlug, PageContentEntry>>;
}

export interface CartItem {
  productId: string;
  variantId?: string | null;
  variantLabel?: string | null;
  quantity: number;
}

export interface OrderItem {
  productId: string | null;
  variantId?: string | null;
  variantLabel?: string | null;
  productTitle: string;
  productSku: string;
  imageUrl: string;
  unitPriceNgn: number;
  quantity: number;
  lineTotalNgn: number;
}

export interface Order {
  id: string;
  orderRef: string;
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  recipientName?: string | null;
  countryCode: string;
  stateRegion: string;
  lgaDistrict?: string | null;
  digitalAddress?: string | null;
  postalCode?: string | null;
  deliveryAddress: string;
  landmark?: string | null;
  deliveryNotes?: string | null;
  currencyPaid: CurrencyCode;
  exchangeRateUsed: number;
  subtotalNgn: number;
  discountCode?: string | null;
  discountNgn: number;
  shippingFeeNgn: number;
  taxNgn: number;
  totalNgn: number;
  totalCharged: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  refundStatus: RefundStatus;
  refundAmountNgn: number;
  refundReason?: string | null;
  refundedAt?: string | null;
  flwTxRef: string | null;
  flwTransactionId: string | null;
  carrierName: string;
  trackingNumber: string | null;
  procurementStatus?: ProcurementStatus;
  supplierOrderRef?: string | null;
  chinaTrackingNumber?: string | null;
  staffNotes: string | null;
  stockDeducted?: boolean;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface TrackedOrderSummary {
  orderRef: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict?: string | null;
  digitalAddress?: string | null;
  currencyPaid: CurrencyCode;
  subtotalNgn: number;
  discountCode?: string | null;
  discountNgn: number;
  shippingFeeNgn: number;
  taxNgn: number;
  totalNgn: number;
  totalCharged: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  refundStatus: RefundStatus;
  refundAmountNgn: number;
  refundReason?: string | null;
  carrierName: string;
  trackingNumber: string | null;
  createdAt: string;
  items: Array<{
    productTitle: string;
    variantLabel?: string | null;
    quantity: number;
    unitPriceNgn: number;
    lineTotalNgn: number;
    imageUrl: string;
  }>;
}

export interface PromoCode {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'fixed_ngn';
  discountValue: number;
  minOrderNgn: number;
  maxUses: number | null;
  usesCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  approved: boolean;
  createdAt: string;
}

export interface SolarGuide {
  id: string;
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  readTimeMinutes: number;
  published: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  active: boolean;
}

export interface BulkQuote {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  countryCode: string;
  itemsNeeded: string;
  estimatedQuantity: string;
  budgetRange: string;
  status: 'new' | 'contacted' | 'quoted' | 'closed';
  staffNotes: string | null;
  createdAt: string;
}

export interface SupportClaim {
  id: string;
  orderRef: string;
  customerName: string;
  customerEmail: string;
  claimType: 'cancellation' | 'return' | 'damaged' | 'warranty';
  description: string;
  photoUrl: string;
  status: 'open' | 'reviewing' | 'resolved' | 'rejected';
  staffNotes: string | null;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: string;
  subscribed: boolean;
  createdAt: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict: string;
  digitalAddress: string;
  postalCode: string;
  streetAddress: string;
  landmark: string;
  isDefault: boolean;
}

export interface CustomerProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  savedAddresses: SavedAddress[];
  createdAt: string;
}

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'staff';
  active: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityRef: string;
  details: string;
  createdAt: string;
}

export interface CheckoutInput {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  recipientName?: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict?: string;
  digitalAddress?: string;
  postalCode?: string;
  deliveryAddress: string;
  landmark?: string;
  deliveryNotes?: string;
  promoCode?: string;
  paymentMethod: PaymentMethod;
  currency: CurrencyCode;
  items: CartItem[];
}

export type InfoPageSlug =
  | 'about'
  | 'contact'
  | 'faq'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'disclaimer'
  | 'quote';

export type AppRoute =
  | { view: 'home' }
  | { view: 'shop'; category?: 'all' | ProductCategory }
  | { view: 'calculator' }
  | { view: 'product'; slug: string }
  | { view: 'checkout' }
  | { view: 'confirmation'; orderRef: string; simulated?: boolean }
  | { view: 'track' }
  | { view: 'account' }
  | { view: 'guides'; slug?: string }
  | { view: 'info'; page: InfoPageSlug }
  | { view: 'admin' };
