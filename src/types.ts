export type CurrencyCode = 'NGN' | 'GHS';

export type ProductCategory = 'solar_fans' | 'routers' | 'speakers' | 'lighting';

export type PaymentStatus = 'pending' | 'paid' | 'failed';

export type FulfillmentStatus =
  | 'awaiting_payment'
  | 'processing'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface ProductSpec {
  label: string;
  value: string;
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
  imagePosition?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingCountry {
  isoCode: string;
  name: string;
  currencyCode: CurrencyCode;
  regions: string[];
  baseFeeNgn: number;
  estimatedDays: string;
  carrierName: string;
  active: boolean;
  sortOrder: number;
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
  storyImageUrl: string;
  storyEyebrow: string;
  storyHeadline: string;
  storyBody: string;
  footerTagline: string;
  accentColor: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string | null;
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
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  countryCode: string;
  stateRegion: string;
  deliveryAddress: string;
  currencyPaid: CurrencyCode;
  exchangeRateUsed: number;
  subtotalNgn: number;
  shippingFeeNgn: number;
  totalNgn: number;
  totalCharged: number;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  flwTxRef: string | null;
  flwTransactionId: string | null;
  carrierName: string;
  trackingNumber: string | null;
  staffNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface TrackedOrderSummary {
  orderRef: string;
  countryCode: string;
  stateRegion: string;
  currencyPaid: CurrencyCode;
  subtotalNgn: number;
  shippingFeeNgn: number;
  totalNgn: number;
  totalCharged: number;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  carrierName: string;
  trackingNumber: string | null;
  createdAt: string;
  items: Array<{
    productTitle: string;
    quantity: number;
    unitPriceNgn: number;
    lineTotalNgn: number;
    imageUrl: string;
  }>;
}

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'staff';
  active: boolean;
}

export interface CheckoutInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  countryCode: string;
  stateRegion: string;
  deliveryAddress: string;
  currency: CurrencyCode;
  items: CartItem[];
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'product'; slug: string }
  | { view: 'checkout' }
  | { view: 'confirmation'; orderRef: string; simulated?: boolean }
  | { view: 'track' }
  | { view: 'admin' };
