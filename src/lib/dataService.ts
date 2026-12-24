import {
  INITIAL_COUNTRIES,
  INITIAL_FAQS,
  INITIAL_GUIDES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PROMOS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
  INITIAL_ZONE_RATES,
} from '../data/seed';
import type {
  CheckoutInput,
  CurrencyCode,
  FulfillmentStatus,
  HeroSlide,
  InfoPageSlug,
  Order,
  PageContentEntry,
  PaymentMethod,
  PaymentStatus,
  ProcurementStatus,
  Product,
  ProductReview,
  ProductSupplierInfo,
  ProductVariant,
  PromoCode,
  RefundStatus,
  ShippingCountry,
  ShippingZoneRate,
  SolarGuide,
  FaqItem,
  StaffProfile,
  StoreSettings,
  TrackedOrderSummary,
} from '../types';
import { convertFromNgn, safeUuid, slugify } from './format';
import {
  HERO_AFRICA_IMAGE,
  HERO_IMAGE,
  HERO_LIVING_IMAGE,
  HERO_SYSTEMS_IMAGE,
  IMG_GUIDE_CHOOSE,
  IMG_GUIDE_EXPLAINED,
  STORY_IMAGE,
  TRANSITION_STORY_IMAGE,
  friendlyNetworkError,
  resolveMediaUrl,
} from './media';
import { isSupabaseConfigured, supabase } from './supabase';

const HERO_IMAGE_URLS = new Set<string>([
  HERO_IMAGE,
  HERO_SYSTEMS_IMAGE,
  HERO_AFRICA_IMAGE,
  HERO_LIVING_IMAGE,
  STORY_IMAGE,
  '/assets/solar-hero.jpg',
]);

function upgradeLegacySettings(s: StoreSettings): StoreSettings {
  const headline = (s.storyHeadline ?? '').trim();
  const body = (s.storyBody ?? '').trim();
  const eyebrow = (s.storyEyebrow ?? '').trim();
  const email = (s.supportEmail ?? '').trim();
  const resolvedStoryImg = resolveMediaUrl(s.storyImageUrl);

  const isLegacyHeadline =
    !headline ||
    headline.startsWith('Empowering Africa Through Solar Innovation') ||
    headline.startsWith('Thoughtful off-grid hardware, delivered with care') ||
    headline === 'Our transition from JeoHelios';

  const isLegacyBody =
    !body ||
    body.startsWith('Formerly known as JeoHelios, now Classynt Energy under Classynt Group, founded by') ||
    body.startsWith('What started as JeoHelios continues as Classynt Energy');

  const isLegacyEyebrow =
    !eyebrow ||
    eyebrow.toLowerCase() === 'our transition from jeohelios';

  const isHeroImageOnStory =
    !resolvedStoryImg ||
    HERO_IMAGE_URLS.has(resolvedStoryImg) ||
    /story_solar_lifestyle|story_classynt_transition|story_transition_simple|hero_solar_systems|hero_africa_rooftop|hero_solar_living_room/i.test(
      resolvedStoryImg,
    );

  const resolvedHeroImg = resolveMediaUrl(s.heroImageUrl);
  const isLegacyHeroSystems =
    !resolvedHeroImg ||
    /hero_solar_systems|\/assets\/solar-hero\.jpg/i.test(resolvedHeroImg);

  const upgradedSlides = (s.heroSlides ?? []).map((slide, idx) => {
    const resolvedSlideImg = resolveMediaUrl(slide.imageUrl);
    const shouldReplaceSlide1 =
      !resolvedSlideImg ||
      /hero_solar_systems|\/assets\/solar-hero\.jpg/i.test(resolvedSlideImg) ||
      (idx === 0 && slide.id === 'slide-1' && /hero_solar_living_room/i.test(resolvedSlideImg));
    return {
      ...slide,
      imageUrl: shouldReplaceSlide1 ? HERO_SYSTEMS_IMAGE : resolvedSlideImg,
    };
  });

  return {
    ...s,
    supportEmail:
      !email || email.toLowerCase() === 'support@jeohelios.com'
        ? INITIAL_SETTINGS.supportEmail
        : email,
    heroImageUrl: isLegacyHeroSystems ? HERO_SYSTEMS_IMAGE : resolvedHeroImg,
    heroSlides: upgradedSlides.length > 0 ? upgradedSlides : INITIAL_SETTINGS.heroSlides,
    storyImageUrl: isHeroImageOnStory ? TRANSITION_STORY_IMAGE : resolvedStoryImg,
    storyEyebrow: isLegacyEyebrow ? INITIAL_SETTINGS.storyEyebrow : eyebrow,
    storyHeadline: isLegacyHeadline ? INITIAL_SETTINGS.storyHeadline : headline,
    storyBody: isLegacyBody ? INITIAL_SETTINGS.storyBody : body,
  };
}

function normalizeGuideImage(guide: SolarGuide): SolarGuide {
  const current = resolveMediaUrl(guide.coverImageUrl);
  const isHeroFallback =
    !current ||
    HERO_IMAGE_URLS.has(current) ||
    /hero_solar_systems|hero_africa_rooftop|hero_solar_living_room/i.test(current);

  if (!isHeroFallback) {
    return current === guide.coverImageUrl ? guide : { ...guide, coverImageUrl: current };
  }

  if (
    guide.id === 'guide-1' ||
    guide.slug === 'how-to-choose-the-right-solar-power-system-for-your-home'
  ) {
    return { ...guide, coverImageUrl: IMG_GUIDE_CHOOSE };
  }
  if (
    guide.id === 'guide-2' ||
    guide.slug === 'solar-energy-explained-everything-you-need-to-know'
  ) {
    return { ...guide, coverImageUrl: IMG_GUIDE_EXPLAINED };
  }
  return { ...guide, coverImageUrl: current || IMG_GUIDE_CHOOSE };
}

export const STORAGE_KEYS = {
  products: 'classynt_energy_products_v2',
  countries: 'classynt_energy_countries_v2',
  zones: 'classynt_energy_zones_v1',
  orders: 'classynt_energy_orders_v2',
  settings: 'classynt_energy_settings_v2',
  promos: 'classynt_energy_promos_v1',
  reviews: 'classynt_energy_reviews_v1',
  guides: 'classynt_energy_guides_v1',
  faqs: 'classynt_energy_faqs_v1',
  quotes: 'classynt_energy_quotes_v1',
  claims: 'classynt_energy_claims_v1',
  newsletter: 'classynt_energy_newsletter_v1',
  audit: 'classynt_energy_audit_v1',
  wishlist: 'classynt_energy_wishlist_v1',
  customer: 'classynt_energy_preview_customer_v1',
  staffTeam: 'classynt_energy_preview_staff_v1',
  recentlyViewed: 'classynt_energy_recent_v1',
} as const;

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

// Row mappers between Supabase snake_case and frontend camelCase
export function mapProductRow(row: Record<string, unknown>): Product {
  const id = String(row.id ?? '');
  const imageUrl = String(row.image_url ?? '');
  const rawGallery = Array.isArray(row.gallery_urls)
    ? (row.gallery_urls as string[]).filter(Boolean)
    : [];
  const rawVariants = Array.isArray(row.variants)
    ? (row.variants as Array<Record<string, unknown>>).map((v) => ({
        id: String(v.id ?? safeUuid()),
        label: String(v.label ?? 'Standard'),
        skuSuffix: String(v.skuSuffix ?? v.sku_suffix ?? ''),
        priceDeltaNgn: Number(v.priceDeltaNgn ?? v.price_delta_ngn ?? 0),
        stockQuantity: Number(v.stockQuantity ?? v.stock_quantity ?? 0),
      }))
    : [];

  const modelUrlFromDb = typeof row.model_3d_url === 'string' ? row.model_3d_url.trim() : '';

  return {
    id,
    slug: String(row.slug),
    sku: String(row.sku),
    title: String(row.title),
    shortTagline: String(row.short_tagline ?? ''),
    category: row.category as Product['category'],
    description: String(row.description ?? ''),
    specs: Array.isArray(row.specs) ? (row.specs as Product['specs']) : [],
    priceNgn: Number(row.price_ngn ?? 0),
    compareAtPriceNgn:
      row.compare_at_price_ngn === null || row.compare_at_price_ngn === undefined
        ? null
        : Number(row.compare_at_price_ngn),
    stockQuantity: Number(row.stock_quantity ?? 0),
    featured: Boolean(row.featured),
    active: Boolean(row.active),
    imageUrl,
    galleryUrls: rawGallery.length > 0 ? rawGallery : imageUrl ? [imageUrl] : [],
    variants: rawVariants,
    model3dUrl: modelUrlFromDb,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapCountryRow(row: Record<string, unknown>): ShippingCountry {
  const iso = String(row.iso_code);
  return {
    isoCode: iso,
    name: String(row.name),
    currencyCode: (row.currency_code === 'GHS' ? 'GHS' : 'NGN') as CurrencyCode,
    dialCode: String(row.dial_code ?? (iso === 'GH' ? '+233' : '+234')),
    regions: Array.isArray(row.regions) ? (row.regions as string[]) : [],
    baseFeeNgn: Number(row.base_fee_ngn ?? 0),
    estimatedDays: String(row.estimated_days ?? '2–5 business days'),
    carrierName: String(row.carrier_name ?? 'GIG Logistics'),
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 1),
  };
}

function mapZoneRow(row: Record<string, unknown>): ShippingZoneRate {
  return {
    id: String(row.id),
    countryCode: String(row.country_code),
    stateRegion: String(row.state_region),
    lgaDistrict: String(row.lga_district ?? ''),
    feeNgn: Number(row.fee_ngn ?? 0),
    estimatedDays: String(row.estimated_days ?? '2–4 business days'),
    active: Boolean(row.active),
  };
}

function mapSettingsRow(row: Record<string, unknown>): StoreSettings {
  const rawSlides = Array.isArray(row.hero_slides) ? (row.hero_slides as HeroSlide[]) : [];

  return upgradeLegacySettings({
    brandName: String(row.brand_name ?? INITIAL_SETTINGS.brandName),
    formerBrandName: String(row.former_brand_name ?? INITIAL_SETTINGS.formerBrandName),
    announcementText: String(row.announcement_text ?? INITIAL_SETTINGS.announcementText),
    showAnnouncement:
      row.show_announcement === undefined
        ? INITIAL_SETTINGS.showAnnouncement
        : Boolean(row.show_announcement),
    ngnToGhsRate: Number(row.ngn_to_ghs_rate ?? INITIAL_SETTINGS.ngnToGhsRate),
    freeShippingThresholdNgn: Number(
      row.free_shipping_threshold_ngn ?? INITIAL_SETTINGS.freeShippingThresholdNgn,
    ),
    supportEmail: String(row.support_email ?? INITIAL_SETTINGS.supportEmail),
    whatsappNumber: String(row.whatsapp_number ?? INITIAL_SETTINGS.whatsappNumber),
    logisticsPartner: String(row.logistics_partner ?? INITIAL_SETTINGS.logisticsPartner),
    heroImageUrl:
      typeof row.hero_image_url === 'string' && row.hero_image_url.trim()
        ? row.hero_image_url
        : INITIAL_SETTINGS.heroImageUrl,
    heroEyebrow: String(row.hero_eyebrow ?? INITIAL_SETTINGS.heroEyebrow),
    heroHeadline: String(row.hero_headline ?? INITIAL_SETTINGS.heroHeadline),
    heroSubtitle: String(row.hero_subtitle ?? INITIAL_SETTINGS.heroSubtitle),
    heroCtaText: String(row.hero_cta_text ?? INITIAL_SETTINGS.heroCtaText),
    heroSlides: rawSlides.length > 0 ? rawSlides : INITIAL_SETTINGS.heroSlides,
    storyImageUrl:
      typeof row.story_image_url === 'string' && row.story_image_url.trim()
        ? row.story_image_url
        : INITIAL_SETTINGS.storyImageUrl,
    storyEyebrow: String(row.story_eyebrow ?? INITIAL_SETTINGS.storyEyebrow),
    storyHeadline: String(row.story_headline ?? INITIAL_SETTINGS.storyHeadline),
    storyBody: String(row.story_body ?? INITIAL_SETTINGS.storyBody),
    footerTagline: String(row.footer_tagline ?? INITIAL_SETTINGS.footerTagline),
    accentColor:
      typeof row.accent_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(row.accent_color)
        ? row.accent_color
        : INITIAL_SETTINGS.accentColor,
    socialFacebook: String(row.social_facebook ?? INITIAL_SETTINGS.socialFacebook),
    socialInstagram: String(row.social_instagram ?? INITIAL_SETTINGS.socialInstagram),
    socialYoutube: String(row.social_youtube ?? INITIAL_SETTINGS.socialYoutube),
    metaPixelId: String(row.meta_pixel_id ?? ''),
    ga4MeasurementId: String(row.ga4_measurement_id ?? ''),
    cookieBannerEnabled:
      row.cookie_banner_enabled === undefined ? true : Boolean(row.cookie_banner_enabled),
    bankTransferEnabled: Boolean(row.bank_transfer_enabled ?? false),
    bankName: String(row.bank_name ?? INITIAL_SETTINGS.bankName),
    bankAccountName: String(row.bank_account_name ?? INITIAL_SETTINGS.bankAccountName),
    bankAccountNumber: String(row.bank_account_number ?? ''),
    bankInstructions: String(row.bank_instructions ?? INITIAL_SETTINGS.bankInstructions),
    businessAddress: String(row.business_address ?? INITIAL_SETTINGS.businessAddress),
    taxIdLabel: String(row.tax_id_label ?? ''),
    vatPercent: Number(row.vat_percent ?? 0),
    christmasMode:
      row.christmas_mode === undefined
        ? readLocal<StoreSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS).christmasMode ??
          INITIAL_SETTINGS.christmasMode
        : Boolean(row.christmas_mode),
    freeShippingEnabled:
      row.free_shipping_enabled === undefined
        ? readLocal<StoreSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS).freeShippingEnabled ??
          INITIAL_SETTINGS.freeShippingEnabled
        : Boolean(row.free_shipping_enabled),
    pageContents:
      row.page_contents && typeof row.page_contents === 'object'
        ? (row.page_contents as Partial<Record<InfoPageSlug, PageContentEntry>>)
        : {},
  });
}

export function mapOrderRow(row: Record<string, unknown>): Order {
  const rawItems = Array.isArray(row.order_items)
    ? (row.order_items as Array<Record<string, unknown>>)
    : [];
  return {
    id: String(row.id),
    orderRef: String(row.order_ref),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    recipientName: row.recipient_name ? String(row.recipient_name) : null,
    countryCode: String(row.country_code),
    stateRegion: String(row.state_region),
    lgaDistrict: row.lga_district ? String(row.lga_district) : null,
    digitalAddress: row.digital_address ? String(row.digital_address) : null,
    postalCode: row.postal_code ? String(row.postal_code) : null,
    deliveryAddress: String(row.delivery_address),
    landmark: row.landmark ? String(row.landmark) : null,
    deliveryNotes: row.delivery_notes ? String(row.delivery_notes) : null,
    currencyPaid: (row.currency_paid === 'GHS' ? 'GHS' : 'NGN') as CurrencyCode,
    exchangeRateUsed: Number(row.exchange_rate_used ?? 1),
    subtotalNgn: Number(row.subtotal_ngn ?? 0),
    discountCode: row.discount_code ? String(row.discount_code) : null,
    discountNgn: Number(row.discount_ngn ?? 0),
    shippingFeeNgn: Number(row.shipping_fee_ngn ?? 0),
    taxNgn: Number(row.tax_ngn ?? 0),
    totalNgn: Number(row.total_ngn ?? 0),
    totalCharged: Number(row.total_charged ?? 0),
    paymentMethod: (row.payment_method === 'bank_transfer' ? 'bank_transfer' : 'flutterwave'),
    paymentStatus: (row.payment_status ?? 'pending') as PaymentStatus,
    fulfillmentStatus: (row.fulfillment_status ?? 'awaiting_payment') as FulfillmentStatus,
    refundStatus: (row.refund_status ?? 'none') as RefundStatus,
    refundAmountNgn: Number(row.refund_amount_ngn ?? 0),
    refundReason: row.refund_reason ? String(row.refund_reason) : null,
    refundedAt: row.refunded_at ? String(row.refunded_at) : null,
    flwTxRef: row.flw_tx_ref ? String(row.flw_tx_ref) : null,
    flwTransactionId: row.flw_transaction_id ? String(row.flw_transaction_id) : null,
    carrierName: String(row.carrier_name ?? 'GIG Logistics'),
    trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
    procurementStatus: (row.procurement_status ?? 'not_ordered') as ProcurementStatus,
    supplierOrderRef: row.supplier_order_ref ? String(row.supplier_order_ref) : null,
    chinaTrackingNumber: row.china_tracking_number ? String(row.china_tracking_number) : null,
    staffNotes: row.staff_notes ? String(row.staff_notes) : null,
    stockDeducted: Boolean(row.stock_deducted ?? false),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    items: rawItems.map((it) => ({
      productId: it.product_id ? String(it.product_id) : null,
      variantId: it.variant_id ? String(it.variant_id) : null,
      variantLabel: it.variant_label ? String(it.variant_label) : null,
      productTitle: String(it.product_title),
      productSku: String(it.product_sku),
      imageUrl: String(it.image_url ?? ''),
      unitPriceNgn: Number(it.unit_price_ngn ?? 0),
      quantity: Number(it.quantity ?? 1),
      lineTotalNgn: Number(it.line_total_ngn ?? 0),
    })),
  };
}

export interface BootstrapData {
  products: Product[];
  countries: ShippingCountry[];
  zones: ShippingZoneRate[];
  settings: StoreSettings;
  guides: SolarGuide[];
  faqs: FaqItem[];
  reviews: ProductReview[];
}

export async function fetchStorefrontData(): Promise<BootstrapData> {
  if (isSupabaseConfigured && supabase) {
    const [prodRes, countryRes, settingsRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('shipping_countries').select('*').order('sort_order', { ascending: true }),
      supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (prodRes.error) throw prodRes.error;
    if (countryRes.error) throw countryRes.error;

    // Fetch optional new tables gracefully so older live DBs still render cleanly before migration
    const [zonesRes, guidesRes, faqsRes, reviewsRes] = await Promise.all([
      supabase.from('shipping_zone_rates').select('*').eq('active', true),
      supabase.from('solar_guides').select('*').order('created_at', { ascending: false }),
      supabase.from('faqs').select('*').order('sort_order', { ascending: true }),
      supabase.from('product_reviews').select('*').order('created_at', { ascending: false }),
    ]);

    return {
      products: (prodRes.data ?? []).map((r) => mapProductRow(r as Record<string, unknown>)),
      countries: (countryRes.data ?? []).map((r) => mapCountryRow(r as Record<string, unknown>)),
      zones:
        !zonesRes.error && zonesRes.data
          ? zonesRes.data.map((r) => mapZoneRow(r as Record<string, unknown>))
          : INITIAL_ZONE_RATES,
      settings: settingsRes.data
        ? mapSettingsRow(settingsRes.data as Record<string, unknown>)
        : INITIAL_SETTINGS,
      guides:
        !guidesRes.error && guidesRes.data && guidesRes.data.length > 0
          ? guidesRes.data.map((r) =>
              normalizeGuideImage({
                id: String(r.id),
                slug: String(r.slug),
                tag: String(r.tag ?? 'Solar Guide'),
                title: String(r.title),
                excerpt: String(r.excerpt ?? ''),
                content: String(r.content ?? ''),
                coverImageUrl: String(r.cover_image_url ?? ''),
                readTimeMinutes: Number(r.read_time_minutes ?? 4),
                published: Boolean(r.published),
                createdAt: String(r.created_at),
              }),
            )
          : INITIAL_GUIDES,
      faqs:
        !faqsRes.error && faqsRes.data && faqsRes.data.length > 0
          ? faqsRes.data.map((r) => ({
              id: String(r.id),
              category: String(r.category ?? 'General'),
              question: String(r.question),
              answer: String(r.answer),
              sortOrder: Number(r.sort_order ?? 1),
              active: Boolean(r.active),
            }))
          : INITIAL_FAQS,
      reviews:
        !reviewsRes.error && reviewsRes.data
          ? reviewsRes.data.map((r) => ({
              id: String(r.id),
              productId: String(r.product_id),
              authorName: String(r.author_name),
              authorEmail: String(r.author_email),
              rating: Number(r.rating),
              title: String(r.title ?? ''),
              body: String(r.body),
              verifiedPurchase: Boolean(r.verified_purchase),
              approved: Boolean(r.approved),
              createdAt: String(r.created_at),
            }))
          : [],
    };
  }

  return {
    products: readLocal<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS),
    countries: readLocal<ShippingCountry[]>(STORAGE_KEYS.countries, INITIAL_COUNTRIES),
    zones: readLocal<ShippingZoneRate[]>(STORAGE_KEYS.zones, INITIAL_ZONE_RATES),
    settings: upgradeLegacySettings(readLocal<StoreSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS)),
    guides: readLocal<SolarGuide[]>(STORAGE_KEYS.guides, INITIAL_GUIDES).map(normalizeGuideImage),
    faqs: readLocal<FaqItem[]>(STORAGE_KEYS.faqs, INITIAL_FAQS),
    reviews: readLocal<ProductReview[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS),
  };
}

export function resolveShippingFeeNgn(
  country: ShippingCountry | undefined,
  zones: ShippingZoneRate[],
  stateRegion: string,
  lgaDistrict: string,
  discountedSubtotalNgn: number,
  freeThresholdNgn: number,
  freeShippingEnabled = false,
): { feeNgn: number; estimatedDays: string; isFree: boolean } {
  if (!country) return { feeNgn: 0, estimatedDays: '10–14 days', isFree: true };
  if (freeShippingEnabled) {
    return { feeNgn: 0, estimatedDays: country.estimatedDays, isFree: true };
  }
  if (country.isoCode === 'NG' && freeThresholdNgn > 0 && discountedSubtotalNgn >= freeThresholdNgn) {
    return { feeNgn: 0, estimatedDays: country.estimatedDays, isFree: true };
  }

  const activeZones = zones.filter((z) => z.active && z.countryCode === country.isoCode);
  const lgaMatch = activeZones.find(
    (z) =>
      z.stateRegion.toLowerCase() === stateRegion.trim().toLowerCase() &&
      z.lgaDistrict.trim() !== '' &&
      lgaDistrict.trim() !== '' &&
      z.lgaDistrict.toLowerCase() === lgaDistrict.trim().toLowerCase(),
  );
  if (lgaMatch) {
    return { feeNgn: lgaMatch.feeNgn, estimatedDays: lgaMatch.estimatedDays, isFree: false };
  }

  const stateMatch = activeZones.find(
    (z) =>
      z.stateRegion.toLowerCase() === stateRegion.trim().toLowerCase() &&
      z.lgaDistrict.trim() === '',
  );
  if (stateMatch) {
    return { feeNgn: stateMatch.feeNgn, estimatedDays: stateMatch.estimatedDays, isFree: false };
  }

  return { feeNgn: country.baseFeeNgn, estimatedDays: country.estimatedDays, isFree: false };
}

export async function fetchOrders(): Promise<Order[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>));
  }
  return readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
}

export async function saveProduct(
  productInput: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<Product> {
  const cleanSlug = productInput.slug.trim() ? slugify(productInput.slug) : slugify(productInput.title);
  const galleryUrls =
    productInput.galleryUrls && productInput.galleryUrls.length > 0
      ? productInput.galleryUrls
      : productInput.imageUrl.trim()
        ? [productInput.imageUrl.trim()]
        : [];
  const mainImg = productInput.imageUrl.trim() || galleryUrls[0] || '';
  const cleanVariants: ProductVariant[] = (productInput.variants ?? []).filter((v) => v.label.trim());

  const cleanModelUrl = (productInput.model3dUrl ?? '').trim();

  if (isSupabaseConfigured && supabase) {
    const payload: Record<string, unknown> = {
      slug: cleanSlug,
      sku: productInput.sku.trim().toUpperCase(),
      title: productInput.title.trim(),
      short_tagline: productInput.shortTagline.trim(),
      category: productInput.category,
      description: productInput.description.trim(),
      specs: productInput.specs,
      price_ngn: Math.max(0, Math.round(productInput.priceNgn)),
      compare_at_price_ngn:
        productInput.compareAtPriceNgn && productInput.compareAtPriceNgn > 0
          ? Math.round(productInput.compareAtPriceNgn)
          : null,
      stock_quantity: Math.max(0, Math.floor(productInput.stockQuantity)),
      featured: productInput.featured,
      active: productInput.active,
      image_url: mainImg,
      gallery_urls: galleryUrls,
      variants: cleanVariants,
      model_3d_url: cleanModelUrl,
    };

    const runSave = (body: Record<string, unknown>) =>
      productInput.id
        ? supabase!.from('products').update(body).eq('id', productInput.id).select().single()
        : supabase!.from('products').insert(body).select().single();

    let { data, error } = await runSave(payload);
    if (error && /model_3d_url/i.test(error.message)) {
      if (cleanModelUrl !== '') {
        throw new Error(
          "Your Supabase database is missing the model_3d_url column. Run this in Supabase SQL Editor and try saving again:\nALTER TABLE public.products ADD COLUMN IF NOT EXISTS model_3d_url text NOT NULL DEFAULT '';\nNOTIFY pgrst, 'reload schema';",
        );
      }
      const retryPayload = { ...payload };
      delete retryPayload.model_3d_url;
      ({ data, error } = await runSave(retryPayload));
    }
    if (error) throw error;
    return mapProductRow(data as Record<string, unknown>);
  }

  const list = readLocal<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS);
  const now = new Date().toISOString();

  if (productInput.id) {
    const updated: Product = {
      ...productInput,
      id: productInput.id,
      slug: cleanSlug,
      sku: productInput.sku.trim().toUpperCase(),
      imageUrl: mainImg,
      galleryUrls,
      variants: cleanVariants,
      model3dUrl: cleanModelUrl,
      updatedAt: now,
      createdAt: list.find((p) => p.id === productInput.id)?.createdAt ?? now,
    };
    writeLocal(
      STORAGE_KEYS.products,
      list.map((p) => (p.id === updated.id ? updated : p)),
    );
    return updated;
  }

  const created: Product = {
    ...productInput,
    id: `prod-${safeUuid().slice(0, 8)}`,
    slug: cleanSlug,
    sku: productInput.sku.trim().toUpperCase(),
    imageUrl: mainImg,
    galleryUrls,
    variants: cleanVariants,
    model3dUrl: cleanModelUrl,
    createdAt: now,
    updatedAt: now,
  };
  writeLocal(STORAGE_KEYS.products, [created, ...list]);
  return created;
}

export async function deleteProduct(productId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('products').delete().eq('id', productId);
    if (error) throw error;
    return;
  }
  const list = readLocal<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS);
  writeLocal(
    STORAGE_KEYS.products,
    list.filter((p) => p.id !== productId),
  );
}

const ALLOWED_IMAGE_TYPES: Record<string, { ext: string; mime: string }> = {
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/jpg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/pjpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/jfif': { ext: 'jpg', mime: 'image/jpeg' },
  'image/png': { ext: 'png', mime: 'image/png' },
  'image/webp': { ext: 'webp', mime: 'image/webp' },
  'image/avif': { ext: 'avif', mime: 'image/avif' },
};

function resolveImageFormat(file: File): { ext: string; mime: string } | null {
  const byMime = ALLOWED_IMAGE_TYPES[file.type.toLowerCase()];
  if (byMime) return byMime;
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  switch (extMatch) {
    case 'jpg':
    case 'jpeg':
    case 'jfif':
      return { ext: 'jpg', mime: 'image/jpeg' };
    case 'png':
      return { ext: 'png', mime: 'image/png' };
    case 'webp':
      return { ext: 'webp', mime: 'image/webp' };
    case 'avif':
      return { ext: 'avif', mime: 'image/avif' };
    default:
      return null;
  }
}

export async function uploadProductImage(file: File): Promise<string> {
  const format = resolveImageFormat(file);
  if (!format) {
    throw new Error('Please upload a JPG, PNG, WebP, or AVIF image.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Image must be 6 MB or smaller.');
  }

  if (!isSupabaseConfigured || !supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read selected image.'));
      reader.readAsDataURL(file);
    });
  }

  const filePath = `catalog/${Date.now()}-${safeUuid().slice(0, 6)}.${format.ext}`;

  const { error } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, { upsert: false, contentType: format.mime });
  if (error) throw error;

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function uploadProductModel3d(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  const isGlb = lower.endsWith('.glb');
  const isGltf = lower.endsWith('.gltf');
  if (!isGlb && !isGltf) {
    throw new Error('Please upload a .glb or .gltf 3D model file.');
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      '3D model must be 25 MB or smaller. Compress it on gltf.report first for faster mobile loading.',
    );
  }

  if (!isSupabaseConfigured || !supabase) {
    if (file.size > 2.5 * 1024 * 1024) {
      throw new Error(
        'Local preview mode supports .glb files up to 2.5 MB. Compress this model on gltf.report or connect Supabase Storage to upload files up to 25 MB.',
      );
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read selected 3D model file.'));
      reader.readAsDataURL(file);
    });
  }

  const ext = isGlb ? 'glb' : 'gltf';
  const primaryContentType = isGlb ? 'model/gltf-binary' : 'model/gltf+json';
  const filePath = `models-3d/${Date.now()}-${safeUuid().slice(0, 6)}.${ext}`;

  let { error } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, { upsert: false, contentType: primaryContentType });

  // Retry once with generic binary MIME type if bucket restricts model/gltf-binary
  if (error && /mime|content.?type|not supported|invalid/i.test(error.message)) {
    ({ error } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, { upsert: false, contentType: 'application/octet-stream' }));
  }

  if (error) {
    throw new Error(
      `3D model upload to Supabase Storage failed: ${error.message}. Make sure the 'product-images' bucket allows .glb MIME types (model/gltf-binary, application/octet-stream), has a 25 MB limit, and your staff account has upload permissions (re-run supabase/schema.sql if needed).`,
    );
  }

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Supabase Storage did not return a public URL for the uploaded 3D model.');
  }
  return data.publicUrl;
}

const SUPPLIERS_STORAGE_KEY = 'classynt_product_suppliers_v1';

export async function fetchProductSuppliers(): Promise<Record<string, ProductSupplierInfo>> {
  const localMap = readLocal<Record<string, ProductSupplierInfo>>(SUPPLIERS_STORAGE_KEY, {});
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('product_suppliers').select('*');
    if (error || !data) return localMap;
    const map: Record<string, ProductSupplierInfo> = { ...localMap };
    for (const row of data as Array<Record<string, unknown>>) {
      const pid = String(row.product_id);
      map[pid] = {
        productId: pid,
        supplierUrl: String(row.supplier_url ?? ''),
        supplierName: String(row.supplier_name ?? ''),
        supplierSku: String(row.supplier_sku ?? ''),
        costUsd: Number(row.cost_usd ?? 0),
        weightKg: Number(row.weight_kg ?? 0),
        chinaShippingUsd: Number(row.china_shipping_usd ?? 0),
        logisticsCostNgn: Number(row.logistics_cost_ngn ?? 0),
        supplierNotes: String(row.supplier_notes ?? ''),
        updatedAt: String(row.updated_at ?? new Date().toISOString()),
      };
    }
    return map;
  }
  return localMap;
}

export async function saveProductSupplier(
  info: Omit<ProductSupplierInfo, 'updatedAt'>,
): Promise<ProductSupplierInfo> {
  const record: ProductSupplierInfo = {
    ...info,
    supplierUrl: info.supplierUrl.trim(),
    supplierName: info.supplierName.trim(),
    supplierSku: info.supplierSku.trim(),
    costUsd: Math.max(0, Number(info.costUsd) || 0),
    weightKg: Math.max(0, Number(info.weightKg) || 0),
    chinaShippingUsd: Math.max(0, Number(info.chinaShippingUsd) || 0),
    logisticsCostNgn: Math.max(0, Math.round(Number(info.logisticsCostNgn) || 0)),
    supplierNotes: info.supplierNotes.trim(),
    updatedAt: new Date().toISOString(),
  };

  // Always mirror locally so staff keep data even before re-running schema.sql
  const localMap = readLocal<Record<string, ProductSupplierInfo>>(SUPPLIERS_STORAGE_KEY, {});
  writeLocal(SUPPLIERS_STORAGE_KEY, { ...localMap, [record.productId]: record });

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('product_suppliers').upsert({
      product_id: record.productId,
      supplier_url: record.supplierUrl,
      supplier_name: record.supplierName,
      supplier_sku: record.supplierSku,
      cost_usd: record.costUsd,
      weight_kg: record.weightKg,
      china_shipping_usd: record.chinaShippingUsd,
      logistics_cost_ngn: record.logisticsCostNgn,
      supplier_notes: record.supplierNotes,
      updated_at: record.updatedAt,
    });
    if (error && !/product_suppliers|does not exist|schema cache/i.test(error.message)) {
      throw error;
    }
  }
  return record;
}

export async function updateOrderFulfillment(
  orderId: string,
  updates: {
    fulfillmentStatus: FulfillmentStatus;
    paymentStatus?: PaymentStatus;
    trackingNumber: string | null;
    staffNotes: string | null;
    procurementStatus?: ProcurementStatus;
    supplierOrderRef?: string | null;
    chinaTrackingNumber?: string | null;
    refundStatus?: RefundStatus;
    refundAmountNgn?: number;
    refundReason?: string | null;
    restockItems?: boolean;
  },
): Promise<Order> {
  if (isSupabaseConfigured && supabase) {
    const patch: Record<string, unknown> = {
      fulfillment_status: updates.fulfillmentStatus,
      tracking_number: updates.trackingNumber?.trim() || null,
      staff_notes: updates.staffNotes?.trim() || null,
    };
    if (updates.paymentStatus) patch.payment_status = updates.paymentStatus;
    if (updates.procurementStatus) patch.procurement_status = updates.procurementStatus;
    if (updates.supplierOrderRef !== undefined) {
      patch.supplier_order_ref = updates.supplierOrderRef?.trim() || null;
    }
    if (updates.chinaTrackingNumber !== undefined) {
      patch.china_tracking_number = updates.chinaTrackingNumber?.trim() || null;
    }
    if (updates.refundStatus) patch.refund_status = updates.refundStatus;
    if (updates.refundAmountNgn !== undefined) patch.refund_amount_ngn = Math.max(0, updates.refundAmountNgn);
    if (updates.refundReason !== undefined) patch.refund_reason = updates.refundReason?.trim() || null;
    if (updates.refundStatus === 'refunded' || updates.refundStatus === 'partial') {
      patch.refunded_at = new Date().toISOString();
    }

    let { data, error } = await supabase
      .from('orders')
      .update(patch)
      .eq('id', orderId)
      .select('*, order_items(*)')
      .single();

    // Graceful retry if older live DB hasn't added procurement columns yet
    if (error && /procurement_status|supplier_order_ref|china_tracking_number/i.test(error.message)) {
      delete patch.procurement_status;
      delete patch.supplier_order_ref;
      delete patch.china_tracking_number;
      ({ data, error } = await supabase
        .from('orders')
        .update(patch)
        .eq('id', orderId)
        .select('*, order_items(*)')
        .single());
    }
    if (error) throw error;

    if (updates.restockItems) {
      await supabase.rpc('restock_order_items', { p_order_id: orderId });
    }
    if (updates.paymentStatus === 'paid') {
      await supabase.rpc('decrement_order_stock', { p_order_id: orderId });
    }
    return mapOrderRow(data as Record<string, unknown>);
  }

  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  let updatedOrder: Order | null = null;
  const next = orders.map((order) => {
    if (order.id !== orderId) return order;
    updatedOrder = {
      ...order,
      fulfillmentStatus: updates.fulfillmentStatus,
      paymentStatus: updates.paymentStatus ?? order.paymentStatus,
      trackingNumber: updates.trackingNumber?.trim() || null,
      procurementStatus: updates.procurementStatus ?? order.procurementStatus ?? 'not_ordered',
      supplierOrderRef:
        updates.supplierOrderRef !== undefined
          ? updates.supplierOrderRef?.trim() || null
          : order.supplierOrderRef,
      chinaTrackingNumber:
        updates.chinaTrackingNumber !== undefined
          ? updates.chinaTrackingNumber?.trim() || null
          : order.chinaTrackingNumber,
      staffNotes: updates.staffNotes?.trim() || null,
      refundStatus: updates.refundStatus ?? order.refundStatus,
      refundAmountNgn:
        updates.refundAmountNgn !== undefined ? Math.max(0, updates.refundAmountNgn) : order.refundAmountNgn,
      refundReason:
        updates.refundReason !== undefined ? updates.refundReason?.trim() || null : order.refundReason,
      refundedAt:
        updates.refundStatus === 'refunded' || updates.refundStatus === 'partial'
          ? new Date().toISOString()
          : order.refundedAt,
      updatedAt: new Date().toISOString(),
    };
    return updatedOrder;
  });
  if (!updatedOrder) throw new Error('Order not found.');
  writeLocal(STORAGE_KEYS.orders, next);
  return updatedOrder;
}

export async function saveShippingCountry(country: ShippingCountry): Promise<ShippingCountry> {
  const cleanIso = country.isoCode.trim().toUpperCase().slice(0, 2);
  const normalized: ShippingCountry = {
    ...country,
    isoCode: cleanIso,
    name: country.name.trim(),
    dialCode: country.dialCode.trim() || (cleanIso === 'GH' ? '+233' : '+234'),
    baseFeeNgn: Math.max(0, Math.round(country.baseFeeNgn)),
    estimatedDays: country.estimatedDays.trim() || '3–7 business days',
    carrierName: country.carrierName.trim() || 'GIG Logistics',
    regions: country.regions.map((r) => r.trim()).filter(Boolean),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('shipping_countries')
      .upsert({
        iso_code: normalized.isoCode,
        name: normalized.name,
        currency_code: normalized.currencyCode,
        dial_code: normalized.dialCode,
        regions: normalized.regions,
        base_fee_ngn: normalized.baseFeeNgn,
        estimated_days: normalized.estimatedDays,
        carrier_name: normalized.carrierName,
        active: normalized.active,
        sort_order: normalized.sortOrder,
      })
      .select()
      .single();
    if (error) throw error;
    return mapCountryRow(data as Record<string, unknown>);
  }

  const countries = readLocal<ShippingCountry[]>(STORAGE_KEYS.countries, INITIAL_COUNTRIES);
  const exists = countries.some((c) => c.isoCode === normalized.isoCode);
  const next = exists
    ? countries.map((c) => (c.isoCode === normalized.isoCode ? normalized : c))
    : [...countries, normalized];
  writeLocal(STORAGE_KEYS.countries, next.sort((a, b) => a.sortOrder - b.sortOrder));
  return normalized;
}

export async function saveShippingZoneRate(
  zone: Omit<ShippingZoneRate, 'id'> & { id?: string },
): Promise<ShippingZoneRate> {
  if (isSupabaseConfigured && supabase) {
    const payload = {
      country_code: zone.countryCode.toUpperCase(),
      state_region: zone.stateRegion.trim(),
      lga_district: zone.lgaDistrict.trim(),
      fee_ngn: Math.max(0, Math.round(zone.feeNgn)),
      estimated_days: zone.estimatedDays.trim() || '2–4 business days',
      active: zone.active,
    };
    const query = zone.id
      ? supabase.from('shipping_zone_rates').update(payload).eq('id', zone.id).select().single()
      : supabase.from('shipping_zone_rates').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw error;
    return mapZoneRow(data as Record<string, unknown>);
  }

  const list = readLocal<ShippingZoneRate[]>(STORAGE_KEYS.zones, INITIAL_ZONE_RATES);
  const created: ShippingZoneRate = { ...zone, id: zone.id ?? `zone-${safeUuid().slice(0, 6)}` };
  const next = zone.id ? list.map((z) => (z.id === zone.id ? created : z)) : [created, ...list];
  writeLocal(STORAGE_KEYS.zones, next);
  return created;
}

export async function deleteShippingZoneRate(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('shipping_zone_rates').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<ShippingZoneRate[]>(STORAGE_KEYS.zones, INITIAL_ZONE_RATES);
  writeLocal(
    STORAGE_KEYS.zones,
    list.filter((z) => z.id !== id),
  );
}

export async function saveStoreSettings(settings: StoreSettings): Promise<StoreSettings> {
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(settings.accentColor)
    ? settings.accentColor
    : INITIAL_SETTINGS.accentColor;

  if (isSupabaseConfigured && supabase) {
    const basePayload: Record<string, unknown> = {
      id: 1,
      brand_name: settings.brandName.trim(),
      former_brand_name: settings.formerBrandName.trim(),
      announcement_text: settings.announcementText.trim(),
      show_announcement: settings.showAnnouncement,
      ngn_to_ghs_rate: Number(settings.ngnToGhsRate),
      free_shipping_threshold_ngn: Math.max(0, Math.round(settings.freeShippingThresholdNgn)),
      support_email: settings.supportEmail.trim(),
      whatsapp_number: settings.whatsappNumber.trim(),
      logistics_partner: settings.logisticsPartner.trim(),
      hero_image_url: settings.heroImageUrl.trim(),
      hero_eyebrow: settings.heroEyebrow.trim(),
      hero_headline: settings.heroHeadline.trim(),
      hero_subtitle: settings.heroSubtitle.trim(),
      hero_cta_text: settings.heroCtaText.trim(),
      hero_slides: settings.heroSlides,
      story_image_url: settings.storyImageUrl.trim(),
      story_eyebrow: settings.storyEyebrow.trim(),
      story_headline: settings.storyHeadline.trim(),
      story_body: settings.storyBody.trim(),
      footer_tagline: settings.footerTagline.trim(),
      accent_color: safeAccent,
      social_facebook: settings.socialFacebook.trim(),
      social_instagram: settings.socialInstagram.trim(),
      social_youtube: settings.socialYoutube.trim(),
      meta_pixel_id: settings.metaPixelId.trim(),
      ga4_measurement_id: settings.ga4MeasurementId.trim(),
      cookie_banner_enabled: settings.cookieBannerEnabled,
      bank_transfer_enabled: settings.bankTransferEnabled,
      bank_name: settings.bankName.trim(),
      bank_account_name: settings.bankAccountName.trim(),
      bank_account_number: settings.bankAccountNumber.trim(),
      bank_instructions: settings.bankInstructions.trim(),
      business_address: settings.businessAddress.trim(),
      tax_id_label: settings.taxIdLabel.trim(),
      vat_percent: Math.max(0, Number(settings.vatPercent || 0)),
      christmas_mode: Boolean(settings.christmasMode),
      free_shipping_enabled: Boolean(settings.freeShippingEnabled),
      page_contents: settings.pageContents ?? {},
    };

    // Always mirror settings locally so new toggle flags persist immediately even before schema migration
    writeLocal(STORAGE_KEYS.settings, { ...settings, accentColor: safeAccent });

    let { data, error } = await supabase
      .from('store_settings')
      .upsert(basePayload)
      .select()
      .single();

    // Fallback gracefully if older live DB hasn't added page_contents / christmas_mode / free_shipping_enabled yet
    if (error && /page_contents|christmas_mode|free_shipping_enabled/i.test(error.message)) {
      if (/page_contents/i.test(error.message)) delete basePayload.page_contents;
      if (/christmas_mode/i.test(error.message)) delete basePayload.christmas_mode;
      if (/free_shipping_enabled/i.test(error.message)) delete basePayload.free_shipping_enabled;
      const retry = await supabase
        .from('store_settings')
        .upsert(basePayload)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    const mapped = mapSettingsRow(data as Record<string, unknown>);
    return {
      ...mapped,
      christmasMode: Boolean(settings.christmasMode),
      freeShippingEnabled: Boolean(settings.freeShippingEnabled),
    };
  }

  const normalized = { ...settings, accentColor: safeAccent };
  writeLocal(STORAGE_KEYS.settings, normalized);
  return normalized;
}

export async function validatePromoCode(
  code: string,
  subtotalNgn: number,
): Promise<{ valid: true; code: string; discountNgn: number; description: string } | { valid: false; error: string }> {
  const clean = code.trim().toUpperCase();
  if (!clean) return { valid: false, error: 'Enter a promo code.' };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('validate_promo_code', {
      p_code: clean,
      p_subtotal_ngn: subtotalNgn,
    });
    if (error) return { valid: false, error: 'Could not verify promo code right now.' };
    if (data?.valid) {
      return {
        valid: true,
        code: String(data.code),
        discountNgn: Number(data.discount_ngn ?? 0),
        description: String(data.description ?? 'Discount applied'),
      };
    }
    return { valid: false, error: String(data?.error ?? 'Invalid promo code.') };
  }

  const promos = readLocal<PromoCode[]>(STORAGE_KEYS.promos, INITIAL_PROMOS);
  const match = promos.find((p) => p.code.toUpperCase() === clean && p.active);
  if (!match) return { valid: false, error: 'Promo code not found.' };
  if (match.expiresAt && match.expiresAt < new Date().toISOString().slice(0, 10)) {
    return { valid: false, error: 'This promo code has expired.' };
  }
  if (match.maxUses !== null && match.usesCount >= match.maxUses) {
    return { valid: false, error: 'This promo code has reached its usage limit.' };
  }
  if (subtotalNgn < match.minOrderNgn) {
    return {
      valid: false,
      error: `Minimum order of ₦${match.minOrderNgn.toLocaleString('en-NG')} required.`,
    };
  }
  const discountNgn =
    match.discountType === 'percent'
      ? Math.min(subtotalNgn, Math.round(subtotalNgn * (match.discountValue / 100)))
      : Math.min(subtotalNgn, match.discountValue);
  return { valid: true, code: match.code, discountNgn, description: match.description };
}

export async function submitCheckout(
  input: CheckoutInput,
  products: Product[],
  countries: ShippingCountry[],
  zones: ShippingZoneRate[],
  settings: StoreSettings,
): Promise<
  | { mode: 'live'; paymentLink: string; orderRef: string }
  | { mode: 'bank_transfer'; orderRef: string; totalCharged: number; currency: CurrencyCode }
  | { mode: 'preview'; order: Order }
> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('create-flutterwave-checkout', {
      body: input,
    });
    if (error) {
      let detailedMessage = error.message || 'Could not start payment.';
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const payload = (await ctx.json()) as { error?: string; message?: string };
          if (payload?.error) detailedMessage = payload.error;
          else if (payload?.message) detailedMessage = payload.message;
        } catch {
          try {
            const text = await ctx.text();
            if (text) detailedMessage = text.slice(0, 240);
          } catch {
            // keep default
          }
        }
      }
      throw new Error(friendlyNetworkError(detailedMessage, 'checkout'));
    }
    if (data?.mode === 'bank_transfer' && data?.orderRef) {
      return {
        mode: 'bank_transfer',
        orderRef: String(data.orderRef),
        totalCharged: Number(data.amount ?? 0),
        currency: (data.currency === 'GHS' ? 'GHS' : 'NGN') as CurrencyCode,
      };
    }
    if (!data?.paymentLink || !data?.orderRef) {
      throw new Error(data?.error ?? 'Could not initialize Flutterwave payment.');
    }
    return { mode: 'live', paymentLink: String(data.paymentLink), orderRef: String(data.orderRef) };
  }

  // Preview mode checkout
  const country = countries.find((c) => c.isoCode === input.countryCode && c.active);
  if (!country) throw new Error('Please choose an active delivery country.');

  let subtotalNgn = 0;
  const orderItems = input.items.map((item) => {
    const product = products.find((p) => p.id === item.productId && p.active);
    if (!product) throw new Error('One of the items in your bag is no longer available.');
    const variant = item.variantId
      ? product.variants.find((v) => v.id === item.variantId)
      : undefined;
    const unitPriceNgn = Math.max(0, product.priceNgn + (variant?.priceDeltaNgn ?? 0));
    const lineTotal = unitPriceNgn * item.quantity;
    subtotalNgn += lineTotal;
    return {
      productId: product.id,
      variantId: variant?.id ?? null,
      variantLabel: variant?.label ?? null,
      productTitle: product.title,
      productSku: variant?.skuSuffix ? `${product.sku}-${variant.skuSuffix}` : product.sku,
      imageUrl: product.imageUrl,
      unitPriceNgn,
      quantity: item.quantity,
      lineTotalNgn: lineTotal,
    };
  });

  let discountCode: string | null = null;
  let discountNgn = 0;
  if (input.promoCode?.trim()) {
    const promoRes = await validatePromoCode(input.promoCode, subtotalNgn);
    if (promoRes.valid) {
      discountCode = promoRes.code;
      discountNgn = promoRes.discountNgn;
    } else {
      throw new Error(promoRes.error);
    }
  }

  const discountedSubtotal = Math.max(0, subtotalNgn - discountNgn);
  const { feeNgn: shippingFeeNgn } = resolveShippingFeeNgn(
    country,
    zones,
    input.stateRegion,
    input.lgaDistrict ?? '',
    discountedSubtotal,
    settings.freeShippingThresholdNgn,
    Boolean(settings.freeShippingEnabled),
  );
  const taxNgn = settings.vatPercent > 0 ? Math.round(discountedSubtotal * (settings.vatPercent / 100)) : 0;
  const totalNgn = discountedSubtotal + shippingFeeNgn + taxNgn;
  const totalCharged = convertFromNgn(totalNgn, input.currency, settings.ngnToGhsRate);
  const now = new Date().toISOString();
  const orderRef = `CE-${safeUuid().slice(0, 6).toUpperCase()}`;

  const isTransfer = input.paymentMethod === 'bank_transfer';
  const createdOrder: Order = {
    id: `ord-${safeUuid().slice(0, 8)}`,
    orderRef,
    customerId: input.customerId ?? null,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone.trim(),
    recipientName: input.recipientName?.trim() || null,
    countryCode: country.isoCode,
    stateRegion: input.stateRegion.trim(),
    lgaDistrict: input.lgaDistrict?.trim() || null,
    digitalAddress: input.digitalAddress?.trim().toUpperCase() || null,
    postalCode: input.postalCode?.trim() || null,
    deliveryAddress: input.deliveryAddress.trim(),
    landmark: input.landmark?.trim() || null,
    deliveryNotes: input.deliveryNotes?.trim() || null,
    currencyPaid: input.currency,
    exchangeRateUsed: input.currency === 'GHS' ? settings.ngnToGhsRate : 1,
    subtotalNgn,
    discountCode,
    discountNgn,
    shippingFeeNgn,
    taxNgn,
    totalNgn,
    totalCharged,
    paymentMethod: input.paymentMethod,
    paymentStatus: isTransfer ? 'pending' : 'paid',
    fulfillmentStatus: isTransfer ? 'awaiting_payment' : 'processing',
    refundStatus: 'none',
    refundAmountNgn: 0,
    flwTxRef: `PREVIEW-${orderRef}`,
    flwTransactionId: null,
    carrierName: country.carrierName,
    trackingNumber: null,
    staffNotes: isTransfer
      ? 'Awaiting manual bank transfer confirmation (preview).'
      : 'Created in preview checkout mode.',
    stockDeducted: !isTransfer,
    createdAt: now,
    updatedAt: now,
    items: orderItems,
  };

  // Auto-deduct stock in preview mode when paid
  if (!isTransfer) {
    const curProducts = readLocal<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS);
    const updatedProducts = curProducts.map((p) => {
      const prodItems = orderItems.filter((oi) => oi.productId === p.id);
      if (prodItems.length === 0) return p;
      const orderedQty = prodItems.reduce((acc, oi) => acc + oi.quantity, 0);
      const updatedVariants = p.variants.map((v) => {
        const varQty = prodItems
          .filter((oi) => oi.variantId === v.id)
          .reduce((acc, oi) => acc + oi.quantity, 0);
        return varQty > 0 ? { ...v, stockQuantity: Math.max(0, v.stockQuantity - varQty) } : v;
      });
      return {
        ...p,
        stockQuantity: Math.max(0, p.stockQuantity - orderedQty),
        variants: updatedVariants,
      };
    });
    writeLocal(STORAGE_KEYS.products, updatedProducts);
  }

  const existing = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  writeLocal(STORAGE_KEYS.orders, [createdOrder, ...existing]);
  return { mode: 'preview', order: createdOrder };
}

export async function trackOrder(
  orderRef: string,
  email: string,
): Promise<TrackedOrderSummary | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('lookup_order', {
      p_order_ref: orderRef.trim(),
      p_email: email.trim().toLowerCase(),
    });
    if (error) throw error;
    if (!data) return null;
    const row = data as Record<string, unknown>;
    return {
      orderRef: String(row.order_ref),
      countryCode: String(row.country_code),
      stateRegion: String(row.state_region),
      lgaDistrict: row.lga_district ? String(row.lga_district) : null,
      digitalAddress: row.digital_address ? String(row.digital_address) : null,
      currencyPaid: (row.currency_paid === 'GHS' ? 'GHS' : 'NGN') as CurrencyCode,
      subtotalNgn: Number(row.subtotal_ngn ?? 0),
      discountCode: row.discount_code ? String(row.discount_code) : null,
      discountNgn: Number(row.discount_ngn ?? 0),
      shippingFeeNgn: Number(row.shipping_fee_ngn ?? 0),
      taxNgn: Number(row.tax_ngn ?? 0),
      totalNgn: Number(row.total_ngn ?? 0),
      totalCharged: Number(row.total_charged ?? 0),
      paymentMethod: row.payment_method === 'bank_transfer' ? 'bank_transfer' : 'flutterwave',
      paymentStatus: (row.payment_status ?? 'pending') as PaymentStatus,
      fulfillmentStatus: (row.fulfillment_status ?? 'awaiting_payment') as FulfillmentStatus,
      refundStatus: (row.refund_status ?? 'none') as RefundStatus,
      refundAmountNgn: Number(row.refund_amount_ngn ?? 0),
      refundReason: row.refund_reason ? String(row.refund_reason) : null,
      carrierName: String(row.carrier_name ?? 'GIG Logistics'),
      trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
      createdAt: String(row.created_at),
      items: Array.isArray(row.items)
        ? (row.items as Array<Record<string, unknown>>).map((it) => ({
            productTitle: String(it.product_title),
            variantLabel: it.variant_label ? String(it.variant_label) : null,
            quantity: Number(it.quantity ?? 1),
            unitPriceNgn: Number(it.unit_price_ngn ?? 0),
            lineTotalNgn: Number(it.line_total_ngn ?? 0),
            imageUrl: String(it.image_url ?? ''),
          }))
        : [],
    };
  }

  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  const match = orders.find(
    (o) =>
      o.orderRef.toUpperCase() === orderRef.trim().toUpperCase() &&
      o.customerEmail.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!match) return null;
  return {
    orderRef: match.orderRef,
    countryCode: match.countryCode,
    stateRegion: match.stateRegion,
    lgaDistrict: match.lgaDistrict,
    digitalAddress: match.digitalAddress,
    currencyPaid: match.currencyPaid,
    subtotalNgn: match.subtotalNgn,
    discountCode: match.discountCode,
    discountNgn: match.discountNgn,
    shippingFeeNgn: match.shippingFeeNgn,
    taxNgn: match.taxNgn,
    totalNgn: match.totalNgn,
    totalCharged: match.totalCharged,
    paymentMethod: match.paymentMethod,
    paymentStatus: match.paymentStatus,
    fulfillmentStatus: match.fulfillmentStatus,
    refundStatus: match.refundStatus,
    refundAmountNgn: match.refundAmountNgn,
    refundReason: match.refundReason,
    carrierName: match.carrierName,
    trackingNumber: match.trackingNumber,
    createdAt: match.createdAt,
    items: match.items.map((it) => ({
      productTitle: it.productTitle,
      variantLabel: it.variantLabel,
      quantity: it.quantity,
      unitPriceNgn: it.unitPriceNgn,
      lineTotalNgn: it.lineTotalNgn,
      imageUrl: it.imageUrl,
    })),
  };
}

export async function signInStaff(email: string, password: string): Promise<StaffProfile> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase credentials are not connected yet. Use Preview Workspace below.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });
  if (error || !data.user) {
    const rawMsg = error?.message ?? 'Sign in failed.';
    if (/invalid login credentials/i.test(rawMsg)) {
      throw new Error('Invalid email or password. Please try again.');
    }
    if (/email not confirmed/i.test(rawMsg)) {
      throw new Error('Please confirm your email address before signing in.');
    }
    throw new Error('Unable to sign in right now. Please try again.');
  }

  const { data: profile, error: profileErr } = await supabase
    .from('staff_profiles')
    .select('*')
    .eq('id', data.user.id)
    .eq('active', true)
    .maybeSingle();

  if (profileErr || !profile) {
    await supabase.auth.signOut();
    throw new Error('This account does not have staff access.');
  }

  return {
    id: String(profile.id),
    email: String(profile.email),
    fullName: String(profile.full_name),
    role: profile.role === 'admin' ? 'admin' : 'staff',
    active: Boolean(profile.active),
  };
}

export async function sendStaffPasswordReset(email: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) throw new Error('Supabase is not connected yet.');
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) throw new Error('Enter your staff email address first.');
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${window.location.origin}/admin`,
  });
  if (error) throw error;
}

export async function getActiveStaffSession(): Promise<StaffProfile | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase
    .from('staff_profiles')
    .select('*')
    .eq('id', data.user.id)
    .eq('active', true)
    .maybeSingle();
  if (!profile) return null;
  return {
    id: String(profile.id),
    email: String(profile.email),
    fullName: String(profile.full_name),
    role: profile.role === 'admin' ? 'admin' : 'staff',
    active: Boolean(profile.active),
  };
}

export async function signOutStaff(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}

export function resetPreviewData(): void {
  Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
}

export function loadRecentlyViewed(): string[] {
  return readLocal<string[]>(STORAGE_KEYS.recentlyViewed, []);
}

export function pushRecentlyViewed(productId: string): string[] {
  const prev = loadRecentlyViewed().filter((id) => id !== productId);
  const next = [productId, ...prev].slice(0, 8);
  writeLocal(STORAGE_KEYS.recentlyViewed, next);
  return next;
}

const DEFAULT_PREVIEW_STAFF: StaffProfile[] = [
  {
    id: 'preview-admin',
    email: 'admin@classyntenergy.local',
    fullName: 'Store Administrator',
    role: 'admin',
    active: true,
  },
];

export async function fetchStaffTeam(): Promise<StaffProfile[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('manage-staff', {
      body: { action: 'list' },
    });
    if (!error && Array.isArray(data?.staff)) {
      return (data.staff as Array<Record<string, unknown>>).map((row) => ({
        id: String(row.id),
        email: String(row.email),
        fullName: String(row.full_name ?? row.fullName ?? ''),
        role: row.role === 'admin' ? 'admin' : 'staff',
        active: Boolean(row.active),
      }));
    }
    // Fallback to direct select (admins may read staff_profiles or at least own row)
    const { data: rows, error: selErr } = await supabase
      .from('staff_profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (selErr) throw new Error(error?.message || selErr.message);
    return (rows ?? []).map((row) => ({
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      role: row.role === 'admin' ? 'admin' : 'staff',
      active: Boolean(row.active),
    }));
  }
  return readLocal<StaffProfile[]>(STORAGE_KEYS.staffTeam, DEFAULT_PREVIEW_STAFF);
}

export async function manageStaffMember(payload:
  | { action: 'create'; email: string; fullName: string; role: 'admin' | 'staff'; password?: string }
  | { action: 'update'; staffId: string; role?: 'admin' | 'staff'; active?: boolean; fullName?: string }
  | { action: 'reset_password'; email: string },
): Promise<StaffProfile[]> {
  if (isSupabaseConfigured && supabase) {
    if (payload.action === 'reset_password') {
      await sendStaffPasswordReset(payload.email);
      return fetchStaffTeam();
    }
    const { data, error } = await supabase.functions.invoke('manage-staff', {
      body: payload,
    });
    if (error || data?.error) {
      throw new Error(
        friendlyNetworkError(
          data?.error || error?.message || 'Deploy the manage-staff Edge Function in Supabase to manage staff accounts.',
        ),
      );
    }
    return fetchStaffTeam();
  }

  // Preview mode fallback
  const team = readLocal<StaffProfile[]>(STORAGE_KEYS.staffTeam, DEFAULT_PREVIEW_STAFF);
  if (payload.action === 'create') {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (team.some((m) => m.email === cleanEmail)) {
      throw new Error('A staff member with that email already exists.');
    }
    const next: StaffProfile[] = [
      ...team,
      {
        id: `preview-${safeUuid().slice(0, 6)}`,
        email: cleanEmail,
        fullName: payload.fullName.trim() || cleanEmail,
        role: payload.role,
        active: true,
      },
    ];
    writeLocal(STORAGE_KEYS.staffTeam, next);
    return next;
  }
  if (payload.action === 'update') {
    const next = team.map((m) =>
      m.id === payload.staffId
        ? {
            ...m,
            role: payload.role ?? m.role,
            active: payload.active ?? m.active,
            fullName: payload.fullName ?? m.fullName,
          }
        : m,
    );
    writeLocal(STORAGE_KEYS.staffTeam, next);
    return next;
  }
  return team;
}

export async function createManualOrder(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict?: string;
  deliveryAddress: string;
  currencyPaid: CurrencyCode;
  exchangeRateUsed: number;
  shippingFeeNgn: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  carrierName: string;
  staffNotes?: string;
  items: Array<{ product: Product; quantity: number }>;
}): Promise<Order> {
  const subtotalNgn = input.items.reduce((sum, it) => sum + it.product.priceNgn * it.quantity, 0);
  const totalNgn = subtotalNgn + Math.max(0, input.shippingFeeNgn);
  const totalCharged =
    input.currencyPaid === 'GHS'
      ? Math.round(totalNgn * input.exchangeRateUsed * 100) / 100
      : Math.round(totalNgn);
  const orderRef = `CE-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const { data: created, error } = await supabase
      .from('orders')
      .insert({
        order_ref: orderRef,
        customer_name: input.customerName.trim(),
        customer_email: input.customerEmail.trim().toLowerCase(),
        customer_phone: input.customerPhone.trim(),
        recipient_name: input.customerName.trim(),
        country_code: input.countryCode,
        state_region: input.stateRegion.trim(),
        lga_district: input.lgaDistrict?.trim() || null,
        delivery_address: input.deliveryAddress.trim(),
        currency_paid: input.currencyPaid,
        exchange_rate_used: input.exchangeRateUsed,
        subtotal_ngn: subtotalNgn,
        discount_ngn: 0,
        shipping_fee_ngn: Math.max(0, input.shippingFeeNgn),
        tax_ngn: 0,
        total_ngn: totalNgn,
        total_charged: totalCharged,
        payment_method: input.paymentMethod,
        payment_status: input.paymentStatus,
        fulfillment_status: input.paymentStatus === 'paid' ? 'processing' : 'awaiting_payment',
        carrier_name: input.carrierName,
        staff_notes: input.staffNotes?.trim() || 'Manual / WhatsApp order',
      })
      .select()
      .single();
    if (error || !created) throw error ?? new Error('Could not create manual order.');

    const lineRows = input.items.map(({ product, quantity }) => ({
      order_id: created.id,
      product_id: product.id,
      product_title: product.title,
      product_sku: product.sku,
      image_url: product.imageUrl,
      unit_price_ngn: product.priceNgn,
      quantity,
      line_total_ngn: product.priceNgn * quantity,
    }));
    const { error: itemsErr } = await supabase.from('order_items').insert(lineRows);
    if (itemsErr) throw itemsErr;
    if (input.paymentStatus === 'paid') {
      await supabase.rpc('decrement_order_stock', { p_order_id: created.id });
    }
    const { data: full } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', created.id)
      .single();
    return mapOrderRow((full ?? { ...created, order_items: lineRows }) as Record<string, unknown>);
  }

  const order: Order = {
    id: `ord-${safeUuid().slice(0, 8)}`,
    orderRef,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone.trim(),
    recipientName: input.customerName.trim(),
    countryCode: input.countryCode,
    stateRegion: input.stateRegion.trim(),
    lgaDistrict: input.lgaDistrict?.trim() || null,
    deliveryAddress: input.deliveryAddress.trim(),
    currencyPaid: input.currencyPaid,
    exchangeRateUsed: input.exchangeRateUsed,
    subtotalNgn,
    discountNgn: 0,
    shippingFeeNgn: Math.max(0, input.shippingFeeNgn),
    taxNgn: 0,
    totalNgn,
    totalCharged,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    fulfillmentStatus: input.paymentStatus === 'paid' ? 'processing' : 'awaiting_payment',
    refundStatus: 'none',
    refundAmountNgn: 0,
    flwTxRef: null,
    flwTransactionId: null,
    carrierName: input.carrierName,
    trackingNumber: null,
    staffNotes: input.staffNotes?.trim() || 'Manual / WhatsApp order',
    stockDeducted: input.paymentStatus === 'paid',
    createdAt: now,
    updatedAt: now,
    items: input.items.map(({ product, quantity }) => ({
      productId: product.id,
      productTitle: product.title,
      productSku: product.sku,
      imageUrl: product.imageUrl,
      unitPriceNgn: product.priceNgn,
      quantity,
      lineTotalNgn: product.priceNgn * quantity,
    })),
  };
  const existing = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  writeLocal(STORAGE_KEYS.orders, [order, ...existing]);
  return order;
}
