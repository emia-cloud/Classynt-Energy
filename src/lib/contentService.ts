import {
  INITIAL_CLAIMS,
  INITIAL_FAQS,
  INITIAL_GUIDES,
  INITIAL_ORDERS,
  INITIAL_PROMOS,
  INITIAL_QUOTES,
  INITIAL_REVIEWS,
} from '../data/seed';
import type {
  AuditLogEntry,
  BulkQuote,
  CustomerProfile,
  FaqItem,
  NewsletterSubscriber,
  Order,
  ProductReview,
  PromoCode,
  SavedAddress,
  SolarGuide,
  SupportClaim,
} from '../types';
import { STORAGE_KEYS, mapOrderRow, readLocal, writeLocal } from './dataService';
import { safeUuid, slugify } from './format';
import { friendlyNetworkError } from './media';
import { isSupabaseConfigured, supabase } from './supabase';

// ======================== CUSTOMER AUTH & PROFILE ========================

export async function getActiveCustomerSession(): Promise<CustomerProfile | null> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await supabase
      .from('customer_profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();
    return {
      id: data.user.id,
      email: data.user.email ?? String(profile?.email ?? ''),
      fullName: String(profile?.full_name ?? data.user.user_metadata?.full_name ?? ''),
      phone: String(profile?.phone ?? ''),
      savedAddresses: Array.isArray(profile?.saved_addresses)
        ? (profile.saved_addresses as SavedAddress[])
        : [],
      createdAt: String(profile?.created_at ?? data.user.created_at),
    };
  }
  return readLocal<CustomerProfile | null>(STORAGE_KEYS.customer, null);
}

export async function signInCustomer(email: string, password: string): Promise<CustomerProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error || !data.user) {
      throw new Error(
        /invalid login credentials/i.test(error?.message ?? '')
          ? 'Invalid email or password. Please try again.'
          : friendlyNetworkError(error?.message ?? 'Unable to sign in.', 'account'),
      );
    }
    const profile = await getActiveCustomerSession();
    if (!profile) throw new Error('Could not load account profile.');
    return profile;
  }

  if (!cleanEmail || password.length < 6) {
    throw new Error('Enter a valid email and password (at least 6 characters).');
  }
  const existing = readLocal<CustomerProfile | null>(STORAGE_KEYS.customer, null);
  const profile: CustomerProfile = existing && existing.email === cleanEmail
    ? existing
    : {
        id: `cust-${safeUuid().slice(0, 8)}`,
        email: cleanEmail,
        fullName: cleanEmail.split('@')[0],
        phone: '',
        savedAddresses: [],
        createdAt: new Date().toISOString(),
      };
  writeLocal(STORAGE_KEYS.customer, profile);
  return profile;
}

export async function signUpCustomer(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  initialAddress?: SavedAddress;
}): Promise<{ profile: CustomerProfile | null; needsEmailConfirmation: boolean }> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: input.password,
      options: { data: { full_name: input.fullName.trim() } },
    });
    if (error) throw new Error(friendlyNetworkError(error.message, 'account'));
    if (!data.user) throw new Error('Could not create account.');

    if (data.session) {
      const addresses = input.initialAddress ? [input.initialAddress] : [];
      await supabase.from('customer_profiles').upsert({
        id: data.user.id,
        email: cleanEmail,
        full_name: input.fullName.trim(),
        phone: input.phone?.trim() ?? '',
        saved_addresses: addresses,
      });
      return {
        profile: {
          id: data.user.id,
          email: cleanEmail,
          fullName: input.fullName.trim(),
          phone: input.phone?.trim() ?? '',
          savedAddresses: addresses,
          createdAt: new Date().toISOString(),
        },
        needsEmailConfirmation: false,
      };
    }
    return { profile: null, needsEmailConfirmation: true };
  }

  const profile: CustomerProfile = {
    id: `cust-${safeUuid().slice(0, 8)}`,
    email: cleanEmail,
    fullName: input.fullName.trim() || cleanEmail.split('@')[0],
    phone: input.phone?.trim() ?? '',
    savedAddresses: input.initialAddress ? [input.initialAddress] : [],
    createdAt: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.customer, profile);
  return { profile, needsEmailConfirmation: false };
}

export async function signOutCustomer(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
    return;
  }
  window.localStorage.removeItem(STORAGE_KEYS.customer);
}

export async function saveCustomerProfile(profile: CustomerProfile): Promise<CustomerProfile> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('customer_profiles').upsert({
      id: profile.id,
      email: profile.email,
      full_name: profile.fullName.trim(),
      phone: profile.phone.trim(),
      saved_addresses: profile.savedAddresses,
    });
    if (error) throw error;
    return profile;
  }
  writeLocal(STORAGE_KEYS.customer, profile);
  return profile;
}

export async function sendCustomerPasswordReset(email: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) throw new Error('Password reset requires live account mode.');
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/account`,
  });
  if (error) throw error;
}

export async function fetchCustomerOrders(customer: CustomerProfile): Promise<Order[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('customer_id', customer.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>));
  }
  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  return orders.filter(
    (o) => o.customerId === customer.id || o.customerEmail.toLowerCase() === customer.email.toLowerCase(),
  );
}

// ======================== WISHLIST ========================

export function loadLocalWishlist(): string[] {
  return readLocal<string[]>(STORAGE_KEYS.wishlist, []);
}

export function saveLocalWishlist(productIds: string[]): void {
  writeLocal(STORAGE_KEYS.wishlist, productIds);
}

export async function syncCustomerWishlist(customerId: string): Promise<string[]> {
  const local = loadLocalWishlist();
  if (!isSupabaseConfigured || !supabase) return local;
  const { data } = await supabase
    .from('customer_wishlist')
    .select('product_id')
    .eq('customer_id', customerId);
  const remote = (data ?? []).map((r) => String(r.product_id));
  const merged = Array.from(new Set([...remote, ...local]));
  saveLocalWishlist(merged);
  return merged;
}

export async function toggleWishlistServer(
  customerId: string | null,
  productId: string,
  adding: boolean,
): Promise<void> {
  if (!customerId || !isSupabaseConfigured || !supabase) return;
  if (adding) {
    await supabase
      .from('customer_wishlist')
      .upsert({ customer_id: customerId, product_id: productId });
  } else {
    await supabase
      .from('customer_wishlist')
      .delete()
      .eq('customer_id', customerId)
      .eq('product_id', productId);
  }
}

// ======================== PROMO CODES ========================

export async function fetchPromos(): Promise<PromoCode[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('promo_codes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      code: String(r.code),
      description: String(r.description ?? ''),
      discountType: r.discount_type === 'fixed_ngn' ? 'fixed_ngn' : 'percent',
      discountValue: Number(r.discount_value),
      minOrderNgn: Number(r.min_order_ngn ?? 0),
      maxUses: r.max_uses === null || r.max_uses === undefined ? null : Number(r.max_uses),
      usesCount: Number(r.uses_count ?? 0),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      active: Boolean(r.active),
      createdAt: String(r.created_at),
    }));
  }
  return readLocal<PromoCode[]>(STORAGE_KEYS.promos, INITIAL_PROMOS);
}

export async function savePromo(
  input: Omit<PromoCode, 'id' | 'usesCount' | 'createdAt'> & { id?: string },
): Promise<PromoCode> {
  const cleanCode = input.code.trim().toUpperCase().replace(/\s+/g, '');
  if (isSupabaseConfigured && supabase) {
    const payload = {
      code: cleanCode,
      description: input.description.trim(),
      discount_type: input.discountType,
      discount_value: Math.max(1, Number(input.discountValue)),
      min_order_ngn: Math.max(0, Number(input.minOrderNgn || 0)),
      max_uses: input.maxUses && input.maxUses > 0 ? Math.floor(input.maxUses) : null,
      expires_at: input.expiresAt || null,
      active: input.active,
    };
    const query = input.id
      ? supabase.from('promo_codes').update(payload).eq('id', input.id).select().single()
      : supabase.from('promo_codes').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw error;
    return {
      id: String(data.id),
      code: String(data.code),
      description: String(data.description ?? ''),
      discountType: data.discount_type === 'fixed_ngn' ? 'fixed_ngn' : 'percent',
      discountValue: Number(data.discount_value),
      minOrderNgn: Number(data.min_order_ngn ?? 0),
      maxUses: data.max_uses ? Number(data.max_uses) : null,
      usesCount: Number(data.uses_count ?? 0),
      expiresAt: data.expires_at ? String(data.expires_at) : null,
      active: Boolean(data.active),
      createdAt: String(data.created_at),
    };
  }

  const list = readLocal<PromoCode[]>(STORAGE_KEYS.promos, INITIAL_PROMOS);
  const created: PromoCode = {
    ...input,
    id: input.id ?? `promo-${safeUuid().slice(0, 6)}`,
    code: cleanCode,
    usesCount: list.find((p) => p.id === input.id)?.usesCount ?? 0,
    createdAt: new Date().toISOString(),
  };
  writeLocal(
    STORAGE_KEYS.promos,
    input.id ? list.map((p) => (p.id === input.id ? created : p)) : [created, ...list],
  );
  return created;
}

export async function deletePromo(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('promo_codes').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<PromoCode[]>(STORAGE_KEYS.promos, INITIAL_PROMOS);
  writeLocal(
    STORAGE_KEYS.promos,
    list.filter((p) => p.id !== id),
  );
}

// ======================== REVIEWS ========================

export async function checkVerifiedBuyerForProduct(
  productId: string,
  email: string,
  orderRef?: string,
): Promise<{ eligible: boolean; matchedOrderRef?: string; reason?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanRef = orderRef?.trim().toUpperCase() || '';
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { eligible: false, reason: 'Enter the email address used at checkout.' };
  }

  if (isSupabaseConfigured && supabase) {
    // Prefer safe SECURITY DEFINER RPC when schema migration has been run
    const { data: rpcData, error: rpcErr } = await supabase.rpc('check_verified_buyer', {
      p_product_id: productId,
      p_email: cleanEmail,
      p_order_ref: cleanRef || null,
    });
    if (!rpcErr && rpcData && typeof rpcData === 'object') {
      return {
        eligible: Boolean((rpcData as { eligible?: boolean }).eligible),
        matchedOrderRef: (rpcData as { order_ref?: string }).order_ref,
        reason: (rpcData as { reason?: string }).reason,
      };
    }

    // Fallback for signed-in customer reading their own paid orders
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      let query = supabase
        .from('orders')
        .select('order_ref, payment_status, customer_email, order_items(product_id)')
        .eq('customer_id', userData.user.id)
        .eq('payment_status', 'paid');
      if (cleanRef) query = query.ilike('order_ref', cleanRef);
      const { data: orders } = await query;
      const found = (orders ?? []).find((o) => {
        const items = Array.isArray(o.order_items) ? o.order_items : [];
        return (
          String(o.customer_email ?? '').toLowerCase() === cleanEmail &&
          items.some((it) => String((it as { product_id?: string }).product_id) === productId)
        );
      });
      if (found) {
        return { eligible: true, matchedOrderRef: String(found.order_ref) };
      }
      return {
        eligible: false,
        reason: 'Only verified buyers with a paid order for this product can leave a review.',
      };
    }

    return {
      eligible: false,
      reason:
        'Only verified buyers can post reviews. Sign in with your checkout account, or run the latest supabase/schema.sql update to enable guest order-reference verification.',
    };
  }

  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, INITIAL_ORDERS);
  const match = orders.find((o) => {
    if (o.paymentStatus !== 'paid') return false;
    if (o.customerEmail.toLowerCase() !== cleanEmail) return false;
    if (cleanRef && o.orderRef.toUpperCase() !== cleanRef) return false;
    return o.items.some((it) => it.productId === productId);
  });

  if (!match) {
    return {
      eligible: false,
      reason: 'No paid order found for this product under that email address. Only verified buyers can submit a review.',
    };
  }
  return { eligible: true, matchedOrderRef: match.orderRef };
}

export async function submitReview(input: {
  productId: string;
  authorName: string;
  authorEmail: string;
  orderRef?: string;
  rating: number;
  title: string;
  body: string;
}): Promise<ProductReview> {
  const cleanEmail = input.authorEmail.trim().toLowerCase();
  const cleanRating = Math.min(5, Math.max(1, Math.round(input.rating)));

  if (isSupabaseConfigured && supabase) {
    // Prefer atomic verified-buyer RPC in Postgres
    const { data: rpcRow, error: rpcErr } = await supabase.rpc('submit_verified_review', {
      p_product_id: input.productId,
      p_author_name: input.authorName.trim(),
      p_author_email: cleanEmail,
      p_order_ref: input.orderRef?.trim().toUpperCase() || null,
      p_rating: cleanRating,
      p_title: input.title.trim(),
      p_body: input.body.trim(),
    });

    if (!rpcErr && rpcRow) {
      const r = rpcRow as Record<string, unknown>;
      return {
        id: String(r.id),
        productId: String(r.product_id),
        authorName: String(r.author_name),
        authorEmail: String(r.author_email),
        rating: Number(r.rating),
        title: String(r.title ?? ''),
        body: String(r.body),
        verifiedPurchase: Boolean(r.verified_purchase ?? true),
        approved: Boolean(r.approved ?? true),
        createdAt: String(r.created_at),
      };
    }

    if (rpcErr && !/submit_verified_review|does not exist|schema cache/i.test(rpcErr.message)) {
      throw new Error(rpcErr.message || 'Only verified buyers can submit a review.');
    }

    // Fallback check when RPC is not yet deployed
    const check = await checkVerifiedBuyerForProduct(input.productId, cleanEmail, input.orderRef);
    if (!check.eligible) {
      throw new Error(
        check.reason || 'Only verified buyers with a paid order for this product can leave a review.',
      );
    }

    const { data, error } = await supabase
      .from('product_reviews')
      .insert({
        product_id: input.productId,
        author_name: input.authorName.trim(),
        author_email: cleanEmail,
        rating: cleanRating,
        title: input.title.trim(),
        body: input.body.trim(),
        approved: true,
      })
      .select()
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      productId: String(data.product_id),
      authorName: String(data.author_name),
      authorEmail: String(data.author_email),
      rating: Number(data.rating),
      title: String(data.title ?? ''),
      body: String(data.body),
      verifiedPurchase: true,
      approved: Boolean(data.approved),
      createdAt: String(data.created_at),
    };
  }

  const check = await checkVerifiedBuyerForProduct(input.productId, cleanEmail, input.orderRef);
  if (!check.eligible) {
    throw new Error(
      check.reason || 'Only verified buyers with a paid order for this product can leave a review.',
    );
  }

  const list = readLocal<ProductReview[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS);
  const created: ProductReview = {
    id: `rev-${safeUuid().slice(0, 6)}`,
    productId: input.productId,
    authorName: input.authorName.trim(),
    authorEmail: cleanEmail,
    rating: cleanRating,
    title: input.title.trim(),
    body: input.body.trim(),
    verifiedPurchase: true,
    approved: true,
    createdAt: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.reviews, [created, ...list]);
  return created;
}

export async function toggleReviewApproval(id: string, approved: boolean): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('product_reviews').update({ approved }).eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<ProductReview[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS);
  writeLocal(
    STORAGE_KEYS.reviews,
    list.map((r) => (r.id === id ? { ...r, approved } : r)),
  );
}

export async function deleteReview(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('product_reviews').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<ProductReview[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS);
  writeLocal(
    STORAGE_KEYS.reviews,
    list.filter((r) => r.id !== id),
  );
}

// ======================== SOLAR GUIDES ========================

export async function saveSolarGuide(
  input: Omit<SolarGuide, 'id' | 'createdAt'> & { id?: string },
): Promise<SolarGuide> {
  const cleanSlug = input.slug.trim() ? slugify(input.slug) : slugify(input.title);
  if (isSupabaseConfigured && supabase) {
    const payload = {
      slug: cleanSlug,
      tag: input.tag.trim() || 'Solar Guide',
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      content: input.content.trim(),
      cover_image_url: input.coverImageUrl.trim(),
      read_time_minutes: Math.max(1, Number(input.readTimeMinutes || 4)),
      published: input.published,
    };
    const query = input.id
      ? supabase.from('solar_guides').update(payload).eq('id', input.id).select().single()
      : supabase.from('solar_guides').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw error;
    return {
      id: String(data.id),
      slug: String(data.slug),
      tag: String(data.tag),
      title: String(data.title),
      excerpt: String(data.excerpt),
      content: String(data.content),
      coverImageUrl: String(data.cover_image_url),
      readTimeMinutes: Number(data.read_time_minutes),
      published: Boolean(data.published),
      createdAt: String(data.created_at),
    };
  }

  const list = readLocal<SolarGuide[]>(STORAGE_KEYS.guides, INITIAL_GUIDES);
  const created: SolarGuide = {
    ...input,
    id: input.id ?? `guide-${safeUuid().slice(0, 6)}`,
    slug: cleanSlug,
    createdAt: list.find((g) => g.id === input.id)?.createdAt ?? new Date().toISOString(),
  };
  writeLocal(
    STORAGE_KEYS.guides,
    input.id ? list.map((g) => (g.id === input.id ? created : g)) : [created, ...list],
  );
  return created;
}

export async function deleteSolarGuide(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('solar_guides').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<SolarGuide[]>(STORAGE_KEYS.guides, INITIAL_GUIDES);
  writeLocal(
    STORAGE_KEYS.guides,
    list.filter((g) => g.id !== id),
  );
}

// ======================== FAQS ========================

export async function saveFaq(input: Omit<FaqItem, 'id'> & { id?: string }): Promise<FaqItem> {
  if (isSupabaseConfigured && supabase) {
    const payload = {
      category: input.category.trim() || 'General',
      question: input.question.trim(),
      answer: input.answer.trim(),
      sort_order: Number(input.sortOrder || 1),
      active: input.active,
    };
    const query = input.id
      ? supabase.from('faqs').update(payload).eq('id', input.id).select().single()
      : supabase.from('faqs').insert(payload).select().single();
    const { data, error } = await query;
    if (error) throw error;
    return {
      id: String(data.id),
      category: String(data.category),
      question: String(data.question),
      answer: String(data.answer),
      sortOrder: Number(data.sort_order),
      active: Boolean(data.active),
    };
  }
  const list = readLocal<FaqItem[]>(STORAGE_KEYS.faqs, INITIAL_FAQS);
  const created: FaqItem = { ...input, id: input.id ?? `faq-${safeUuid().slice(0, 6)}` };
  writeLocal(
    STORAGE_KEYS.faqs,
    input.id ? list.map((f) => (f.id === input.id ? created : f)) : [...list, created],
  );
  return created;
}

export async function deleteFaq(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('faqs').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<FaqItem[]>(STORAGE_KEYS.faqs, INITIAL_FAQS);
  writeLocal(
    STORAGE_KEYS.faqs,
    list.filter((f) => f.id !== id),
  );
}

// ======================== QUOTES & CLAIMS & NEWSLETTER ========================

export async function submitBulkQuote(
  input: Omit<BulkQuote, 'id' | 'status' | 'staffNotes' | 'createdAt'>,
): Promise<BulkQuote> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('bulk_quotes')
      .insert({
        company_name: input.companyName.trim(),
        contact_name: input.contactName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        country_code: input.countryCode,
        items_needed: input.itemsNeeded.trim(),
        estimated_quantity: input.estimatedQuantity.trim(),
        budget_range: input.budgetRange.trim(),
      })
      .select()
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      companyName: String(data.company_name ?? ''),
      contactName: String(data.contact_name),
      email: String(data.email),
      phone: String(data.phone),
      countryCode: String(data.country_code),
      itemsNeeded: String(data.items_needed),
      estimatedQuantity: String(data.estimated_quantity ?? ''),
      budgetRange: String(data.budget_range ?? ''),
      status: data.status as BulkQuote['status'],
      staffNotes: data.staff_notes ? String(data.staff_notes) : null,
      createdAt: String(data.created_at),
    };
  }
  const list = readLocal<BulkQuote[]>(STORAGE_KEYS.quotes, INITIAL_QUOTES);
  const created: BulkQuote = {
    ...input,
    id: `qt-${safeUuid().slice(0, 6)}`,
    status: 'new',
    staffNotes: null,
    createdAt: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.quotes, [created, ...list]);
  return created;
}

export async function fetchBulkQuotes(): Promise<BulkQuote[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('bulk_quotes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      companyName: String(r.company_name ?? ''),
      contactName: String(r.contact_name),
      email: String(r.email),
      phone: String(r.phone),
      countryCode: String(r.country_code),
      itemsNeeded: String(r.items_needed),
      estimatedQuantity: String(r.estimated_quantity ?? ''),
      budgetRange: String(r.budget_range ?? ''),
      status: r.status as BulkQuote['status'],
      staffNotes: r.staff_notes ? String(r.staff_notes) : null,
      createdAt: String(r.created_at),
    }));
  }
  return readLocal<BulkQuote[]>(STORAGE_KEYS.quotes, INITIAL_QUOTES);
}

export async function updateBulkQuoteStatus(id: string, status: BulkQuote['status']): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('bulk_quotes').update({ status }).eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<BulkQuote[]>(STORAGE_KEYS.quotes, INITIAL_QUOTES);
  writeLocal(
    STORAGE_KEYS.quotes,
    list.map((q) => (q.id === id ? { ...q, status } : q)),
  );
}

export async function submitSupportClaim(
  input: Omit<SupportClaim, 'id' | 'status' | 'staffNotes' | 'createdAt'>,
): Promise<SupportClaim> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('support_claims')
      .insert({
        order_ref: input.orderRef.trim().toUpperCase(),
        customer_name: input.customerName.trim(),
        customer_email: input.customerEmail.trim().toLowerCase(),
        claim_type: input.claimType,
        description: input.description.trim(),
        photo_url: input.photoUrl.trim(),
      })
      .select()
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      orderRef: String(data.order_ref),
      customerName: String(data.customer_name),
      customerEmail: String(data.customer_email),
      claimType: data.claim_type as SupportClaim['claimType'],
      description: String(data.description),
      photoUrl: String(data.photo_url ?? ''),
      status: data.status as SupportClaim['status'],
      staffNotes: data.staff_notes ? String(data.staff_notes) : null,
      createdAt: String(data.created_at),
    };
  }
  const list = readLocal<SupportClaim[]>(STORAGE_KEYS.claims, INITIAL_CLAIMS);
  const created: SupportClaim = {
    ...input,
    id: `clm-${safeUuid().slice(0, 6)}`,
    orderRef: input.orderRef.trim().toUpperCase(),
    status: 'open',
    staffNotes: null,
    createdAt: new Date().toISOString(),
  };
  writeLocal(STORAGE_KEYS.claims, [created, ...list]);
  return created;
}

export async function fetchSupportClaims(): Promise<SupportClaim[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('support_claims')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      orderRef: String(r.order_ref),
      customerName: String(r.customer_name),
      customerEmail: String(r.customer_email),
      claimType: r.claim_type as SupportClaim['claimType'],
      description: String(r.description),
      photoUrl: String(r.photo_url ?? ''),
      status: r.status as SupportClaim['status'],
      staffNotes: r.staff_notes ? String(r.staff_notes) : null,
      createdAt: String(r.created_at),
    }));
  }
  return readLocal<SupportClaim[]>(STORAGE_KEYS.claims, INITIAL_CLAIMS);
}

export async function updateSupportClaimStatus(id: string, status: SupportClaim['status']): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('support_claims').update({ status }).eq('id', id);
    if (error) throw error;
    return;
  }
  const list = readLocal<SupportClaim[]>(STORAGE_KEYS.claims, INITIAL_CLAIMS);
  writeLocal(
    STORAGE_KEYS.claims,
    list.map((c) => (c.id === id ? { ...c, status } : c)),
  );
}

export async function subscribeNewsletter(email: string, source = 'footer'): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.');
  }
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email: cleanEmail, source, subscribed: true });
    if (error && !/duplicate|23505/i.test(error.message)) throw error;
    return;
  }
  const list = readLocal<NewsletterSubscriber[]>(STORAGE_KEYS.newsletter, []);
  if (list.some((s) => s.email === cleanEmail)) return;
  writeLocal(STORAGE_KEYS.newsletter, [
    {
      id: `nl-${safeUuid().slice(0, 6)}`,
      email: cleanEmail,
      source,
      subscribed: true,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ]);
}

export async function fetchNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      email: String(r.email),
      source: String(r.source ?? 'footer'),
      subscribed: Boolean(r.subscribed),
      createdAt: String(r.created_at),
    }));
  }
  return readLocal<NewsletterSubscriber[]>(STORAGE_KEYS.newsletter, []);
}

// ======================== AUDIT LOGS ========================

export async function logStaffAction(
  actorEmail: string,
  action: string,
  entityType: string,
  entityRef: string,
  details: string,
): Promise<void> {
  try {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('audit_logs').insert({
        actor_email: actorEmail,
        action,
        entity_type: entityType,
        entity_ref: entityRef,
        details,
      });
      return;
    }
    const list = readLocal<AuditLogEntry[]>(STORAGE_KEYS.audit, []);
    writeLocal(STORAGE_KEYS.audit, [
      {
        id: `log-${safeUuid().slice(0, 6)}`,
        actorEmail,
        action,
        entityType,
        entityRef,
        details,
        createdAt: new Date().toISOString(),
      },
      ...list.slice(0, 99),
    ]);
  } catch {
    // never block staff actions on audit log failure
  }
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      actorEmail: String(r.actor_email),
      action: String(r.action),
      entityType: String(r.entity_type),
      entityRef: String(r.entity_ref ?? ''),
      details: String(r.details ?? ''),
      createdAt: String(r.created_at),
    }));
  }
  return readLocal<AuditLogEntry[]>(STORAGE_KEYS.audit, []);
}
