import {
  INITIAL_COUNTRIES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../data/seed';
import type {
  CheckoutInput,
  FulfillmentStatus,
  Order,
  Product,
  ShippingCountry,
  StaffProfile,
  StoreSettings,
  TrackedOrderSummary,
} from '../types';
import { convertFromNgn, slugify } from './format';
import { isSupabaseConfigured, supabase } from './supabase';

const STORAGE_KEYS = {
  products: 'classynt_energy_products_v1',
  countries: 'classynt_energy_countries_v1',
  orders: 'classynt_energy_orders_v1',
  settings: 'classynt_energy_settings_v1',
} as const;

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

// Row mappers between Supabase snake_case and frontend camelCase
function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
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
    imageUrl: String(row.image_url ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapCountryRow(row: Record<string, unknown>): ShippingCountry {
  return {
    isoCode: String(row.iso_code),
    name: String(row.name),
    currencyCode: (row.currency_code === 'GHS' ? 'GHS' : 'NGN') as ShippingCountry['currencyCode'],
    regions: Array.isArray(row.regions) ? (row.regions as string[]) : [],
    baseFeeNgn: Number(row.base_fee_ngn ?? 0),
    estimatedDays: String(row.estimated_days ?? '2–5 business days'),
    carrierName: String(row.carrier_name ?? 'GIG Logistics'),
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 1),
  };
}

function mapSettingsRow(row: Record<string, unknown>): StoreSettings {
  return {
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
  };
}

function mapOrderRow(row: Record<string, unknown>): Order {
  const rawItems = Array.isArray(row.order_items)
    ? (row.order_items as Array<Record<string, unknown>>)
    : [];
  return {
    id: String(row.id),
    orderRef: String(row.order_ref),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    countryCode: String(row.country_code),
    stateRegion: String(row.state_region),
    deliveryAddress: String(row.delivery_address),
    currencyPaid: (row.currency_paid === 'GHS' ? 'GHS' : 'NGN') as Order['currencyPaid'],
    exchangeRateUsed: Number(row.exchange_rate_used ?? 1),
    subtotalNgn: Number(row.subtotal_ngn ?? 0),
    shippingFeeNgn: Number(row.shipping_fee_ngn ?? 0),
    totalNgn: Number(row.total_ngn ?? 0),
    totalCharged: Number(row.total_charged ?? 0),
    paymentStatus: row.payment_status as Order['paymentStatus'],
    fulfillmentStatus: row.fulfillment_status as Order['fulfillmentStatus'],
    flwTxRef: row.flw_tx_ref ? String(row.flw_tx_ref) : null,
    flwTransactionId: row.flw_transaction_id ? String(row.flw_transaction_id) : null,
    carrierName: String(row.carrier_name ?? 'GIG Logistics'),
    trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
    staffNotes: row.staff_notes ? String(row.staff_notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    items: rawItems.map((it) => ({
      productId: it.product_id ? String(it.product_id) : null,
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
  settings: StoreSettings;
}

export async function fetchStorefrontData(): Promise<BootstrapData> {
  if (isSupabaseConfigured && supabase) {
    const [prodRes, countryRes, settingsRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('shipping_countries').select('*').order('sort_order', { ascending: true }),
      supabase.from('store_settings').select('*').eq('id', 1).single(),
    ]);

    if (prodRes.error) throw prodRes.error;
    if (countryRes.error) throw countryRes.error;
    if (settingsRes.error) throw settingsRes.error;

    return {
      products: (prodRes.data ?? []).map((r) => mapProductRow(r as Record<string, unknown>)),
      countries: (countryRes.data ?? []).map((r) => mapCountryRow(r as Record<string, unknown>)),
      settings: mapSettingsRow(settingsRes.data as Record<string, unknown>),
    };
  }

  return {
    products: readLocal<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS),
    countries: readLocal<ShippingCountry[]>(STORAGE_KEYS.countries, INITIAL_COUNTRIES),
    settings: readLocal<StoreSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS),
  };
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

  if (isSupabaseConfigured && supabase) {
    const payload = {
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
      image_url: productInput.imageUrl.trim(),
    };

    const query = productInput.id
      ? supabase.from('products').update(payload).eq('id', productInput.id).select().single()
      : supabase.from('products').insert(payload).select().single();

    const { data, error } = await query;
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
      updatedAt: now,
      createdAt: list.find((p) => p.id === productInput.id)?.createdAt ?? now,
    };
    const next = list.map((p) => (p.id === updated.id ? updated : p));
    writeLocal(STORAGE_KEYS.products, next);
    return updated;
  }

  const created: Product = {
    ...productInput,
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    slug: cleanSlug,
    sku: productInput.sku.trim().toUpperCase(),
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

export async function uploadProductImage(file: File): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read selected image.'));
      reader.readAsDataURL(file);
    });
  }

  const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const filePath = `catalog/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${safeExt}`;

  const { error } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, { upsert: false });
  if (error) throw error;

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function updateOrderFulfillment(
  orderId: string,
  updates: {
    fulfillmentStatus: FulfillmentStatus;
    trackingNumber: string | null;
    staffNotes: string | null;
  },
): Promise<Order> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('orders')
      .update({
        fulfillment_status: updates.fulfillmentStatus,
        tracking_number: updates.trackingNumber?.trim() || null,
        staff_notes: updates.staffNotes?.trim() || null,
      })
      .eq('id', orderId)
      .select('*, order_items(*)')
      .single();
    if (error) throw error;
    return mapOrderRow(data as Record<string, unknown>);
  }

  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  let updatedOrder: Order | null = null;
  const next = orders.map((order) => {
    if (order.id !== orderId) return order;
    updatedOrder = {
      ...order,
      fulfillmentStatus: updates.fulfillmentStatus,
      trackingNumber: updates.trackingNumber?.trim() || null,
      staffNotes: updates.staffNotes?.trim() || null,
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

export async function saveStoreSettings(settings: StoreSettings): Promise<StoreSettings> {
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(settings.accentColor)
    ? settings.accentColor
    : INITIAL_SETTINGS.accentColor;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('store_settings')
      .update({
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
        story_image_url: settings.storyImageUrl.trim(),
        story_eyebrow: settings.storyEyebrow.trim(),
        story_headline: settings.storyHeadline.trim(),
        story_body: settings.storyBody.trim(),
        footer_tagline: settings.footerTagline.trim(),
        accent_color: safeAccent,
      })
      .eq('id', 1)
      .select()
      .single();
    if (error) throw error;
    return mapSettingsRow(data as Record<string, unknown>);
  }

  const normalized = { ...settings, accentColor: safeAccent };
  writeLocal(STORAGE_KEYS.settings, normalized);
  return normalized;
}

export async function submitCheckout(
  input: CheckoutInput,
  products: Product[],
  countries: ShippingCountry[],
  settings: StoreSettings,
): Promise<{ mode: 'live'; paymentLink: string; orderRef: string } | { mode: 'preview'; order: Order }> {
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
            if (text) detailedMessage = text.slice(0, 220);
          } catch {
            // Keep default message
          }
        }
      }
      throw new Error(detailedMessage);
    }
    if (!data?.paymentLink || !data?.orderRef) {
      throw new Error(data?.error ?? 'Could not initialize Flutterwave payment.');
    }
    return { mode: 'live', paymentLink: String(data.paymentLink), orderRef: String(data.orderRef) };
  }

  // Preview mode: create a realistic local order record so checkout & tracking work immediately
  const country = countries.find((c) => c.isoCode === input.countryCode && c.active);
  if (!country) throw new Error('Please choose an active delivery country.');

  let subtotalNgn = 0;
  const orderItems = input.items.map((item) => {
    const product = products.find((p) => p.id === item.productId && p.active);
    if (!product) throw new Error('One of the items in your bag is no longer available.');
    const lineTotal = product.priceNgn * item.quantity;
    subtotalNgn += lineTotal;
    return {
      productId: product.id,
      productTitle: product.title,
      productSku: product.sku,
      imageUrl: product.imageUrl,
      unitPriceNgn: product.priceNgn,
      quantity: item.quantity,
      lineTotalNgn: lineTotal,
    };
  });

  const qualifiesFreeShipping =
    country.isoCode === 'NG' &&
    settings.freeShippingThresholdNgn > 0 &&
    subtotalNgn >= settings.freeShippingThresholdNgn;
  const shippingFeeNgn = qualifiesFreeShipping ? 0 : country.baseFeeNgn;
  const totalNgn = subtotalNgn + shippingFeeNgn;
  const totalCharged = convertFromNgn(totalNgn, input.currency, settings.ngnToGhsRate);
  const now = new Date().toISOString();
  const orderRef = `CE-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  const createdOrder: Order = {
    id: `ord-${crypto.randomUUID().slice(0, 8)}`,
    orderRef,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone.trim(),
    countryCode: country.isoCode,
    stateRegion: input.stateRegion.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
    currencyPaid: input.currency,
    exchangeRateUsed: input.currency === 'GHS' ? settings.ngnToGhsRate : 1,
    subtotalNgn,
    shippingFeeNgn,
    totalNgn,
    totalCharged,
    paymentStatus: 'paid',
    fulfillmentStatus: 'processing',
    flwTxRef: `PREVIEW-${orderRef}`,
    flwTransactionId: null,
    carrierName: country.carrierName,
    trackingNumber: null,
    staffNotes: 'Created in preview checkout mode.',
    createdAt: now,
    updatedAt: now,
    items: orderItems,
  };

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
      currencyPaid: (row.currency_paid === 'GHS' ? 'GHS' : 'NGN') as TrackedOrderSummary['currencyPaid'],
      subtotalNgn: Number(row.subtotal_ngn ?? 0),
      shippingFeeNgn: Number(row.shipping_fee_ngn ?? 0),
      totalNgn: Number(row.total_ngn ?? 0),
      totalCharged: Number(row.total_charged ?? 0),
      paymentStatus: row.payment_status as TrackedOrderSummary['paymentStatus'],
      fulfillmentStatus: row.fulfillment_status as TrackedOrderSummary['fulfillmentStatus'],
      carrierName: String(row.carrier_name ?? 'GIG Logistics'),
      trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
      createdAt: String(row.created_at),
      items: Array.isArray(row.items)
        ? (row.items as Array<Record<string, unknown>>).map((it) => ({
            productTitle: String(it.product_title),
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
    currencyPaid: match.currencyPaid,
    subtotalNgn: match.subtotalNgn,
    shippingFeeNgn: match.shippingFeeNgn,
    totalNgn: match.totalNgn,
    totalCharged: match.totalCharged,
    paymentStatus: match.paymentStatus,
    fulfillmentStatus: match.fulfillmentStatus,
    carrierName: match.carrierName,
    trackingNumber: match.trackingNumber,
    createdAt: match.createdAt,
    items: match.items.map((it) => ({
      productTitle: it.productTitle,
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
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not connected yet.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Enter your staff email address first.');
  }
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
    .single();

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
