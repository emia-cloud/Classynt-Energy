-- ============================================================================
-- Classynt Energy (formerly JeoHelios) — Full E-Commerce Schema & Safe Migration
-- Safe to run on both brand-new AND existing Supabase databases (idempotent).
-- Run in Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Staff Profiles
create table if not exists public.staff_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_active_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.staff_profiles where id = auth.uid() and active = true
  );
$$;

create or replace function public.is_active_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.staff_profiles where id = auth.uid() and active = true and role = 'admin'
  );
$$;

-- 2. Store Settings (single row id = 1 + CMS + analytics + bank transfer + VAT)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'Classynt Energy',
  former_brand_name text not null default 'JeoHelios',
  announcement_text text not null default 'Now delivering to Nigeria & Ghana via GIG Logistics · Secure checkout with Flutterwave.',
  show_announcement boolean not null default true,
  ngn_to_ghs_rate numeric(12, 6) not null default 0.0098 check (ngn_to_ghs_rate > 0),
  free_shipping_threshold_ngn numeric(12, 2) not null default 450000 check (free_shipping_threshold_ngn >= 0),
  support_email text not null default 'support@jeohelios.com',
  whatsapp_number text not null default '+2348000000000',
  logistics_partner text not null default 'GIG Logistics',
  hero_image_url text not null default '',
  hero_eyebrow text not null default 'Trusted Partnerships · Classynt Group',
  hero_headline text not null default 'Premium Solar Systems From Trusted Global Brands',
  hero_subtitle text not null default 'We partner with leading solar manufacturers to bring certified panels, inverters, batteries, and everyday solar essentials—delivering dependable performance for African homes and businesses.',
  hero_cta_text text not null default 'View Solutions',
  hero_slides jsonb not null default '[]'::jsonb,
  story_image_url text not null default '',
  story_eyebrow text not null default 'Formerly JeoHelios · Under Classynt Group',
  story_headline text not null default 'Empowering Africa Through Solar Innovation.',
  story_body text not null default 'Formerly known as JeoHelios, now Classynt Energy under Classynt Group, founded by Emmanuel Oche Jerome. Our mission is to provide affordable, dependable solar solutions that improve everyday life while supporting Africa''s transition toward cleaner, sustainable energy—evolving from a trusted solar retailer into an innovative clean-energy technology developer.',
  footer_tagline text not null default 'Empowering Africa Through Solar Innovation. Formerly known as JeoHelios, now Classynt Energy under Classynt Group.',
  accent_color text not null default '#b87314',
  social_facebook text not null default '',
  social_instagram text not null default '',
  social_youtube text not null default '',
  meta_pixel_id text not null default '',
  ga4_measurement_id text not null default '',
  cookie_banner_enabled boolean not null default true,
  bank_transfer_enabled boolean not null default false,
  bank_name text not null default '',
  bank_account_name text not null default 'Classynt Energy Ltd',
  bank_account_number text not null default '',
  bank_instructions text not null default 'Use your Order Reference as narration. Orders are confirmed within 1 business hour.',
  business_address text not null default 'Lagos, Nigeria · Delivering across Nigeria & Ghana',
  tax_id_label text not null default '',
  vat_percent numeric(5, 2) not null default 0,
  page_contents jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Safe migrations for existing store_settings tables
alter table public.store_settings add column if not exists show_announcement boolean not null default true;
alter table public.store_settings add column if not exists hero_image_url text not null default '';
alter table public.store_settings add column if not exists hero_eyebrow text not null default 'Trusted Partnerships · Classynt Group';
alter table public.store_settings add column if not exists hero_headline text not null default 'Premium Solar Systems From Trusted Global Brands';
alter table public.store_settings add column if not exists hero_subtitle text not null default 'We partner with leading solar manufacturers to bring certified panels, inverters, batteries, and everyday solar essentials—delivering dependable performance for African homes and businesses.';
alter table public.store_settings add column if not exists hero_cta_text text not null default 'View Solutions';
alter table public.store_settings add column if not exists hero_slides jsonb not null default '[]'::jsonb;
alter table public.store_settings add column if not exists story_image_url text not null default '';
alter table public.store_settings add column if not exists story_eyebrow text not null default 'Formerly JeoHelios · Under Classynt Group';
alter table public.store_settings add column if not exists story_headline text not null default 'Empowering Africa Through Solar Innovation.';
alter table public.store_settings add column if not exists story_body text not null default 'Formerly known as JeoHelios, now Classynt Energy under Classynt Group, founded by Emmanuel Oche Jerome. Our mission is to provide affordable, dependable solar solutions that improve everyday life while supporting Africa''s transition toward cleaner, sustainable energy—evolving from a trusted solar retailer into an innovative clean-energy technology developer.';
alter table public.store_settings add column if not exists footer_tagline text not null default 'Empowering Africa Through Solar Innovation. Formerly known as JeoHelios, now Classynt Energy under Classynt Group.';
alter table public.store_settings add column if not exists accent_color text not null default '#b87314';
alter table public.store_settings add column if not exists social_facebook text not null default '';
alter table public.store_settings add column if not exists social_instagram text not null default '';
alter table public.store_settings add column if not exists social_youtube text not null default '';
alter table public.store_settings add column if not exists meta_pixel_id text not null default '';
alter table public.store_settings add column if not exists ga4_measurement_id text not null default '';
alter table public.store_settings add column if not exists cookie_banner_enabled boolean not null default true;
alter table public.store_settings add column if not exists bank_transfer_enabled boolean not null default false;
alter table public.store_settings add column if not exists bank_name text not null default '';
alter table public.store_settings add column if not exists bank_account_name text not null default 'Classynt Energy Ltd';
alter table public.store_settings add column if not exists bank_account_number text not null default '';
alter table public.store_settings add column if not exists bank_instructions text not null default 'Use your Order Reference as narration. Orders are confirmed within 1 business hour.';
alter table public.store_settings add column if not exists business_address text not null default 'Lagos, Nigeria · Delivering across Nigeria & Ghana';
alter table public.store_settings add column if not exists tax_id_label text not null default '';
alter table public.store_settings add column if not exists vat_percent numeric(5, 2) not null default 0;
alter table public.store_settings add column if not exists christmas_mode boolean not null default true;
alter table public.store_settings add column if not exists free_shipping_enabled boolean not null default true;
alter table public.store_settings add column if not exists page_contents jsonb not null default '{}'::jsonb;

-- Ensure row id = 1 ALWAYS exists (prevents "Store settings unavailable.")
insert into public.store_settings (id) values (1) on conflict (id) do nothing;

-- 3. Shipping Countries & Per-State/LGA Zone Overrides
create table if not exists public.shipping_countries (
  iso_code text primary key check (char_length(iso_code) = 2),
  name text not null,
  currency_code text not null check (currency_code in ('NGN', 'GHS')),
  dial_code text not null default '+234',
  regions jsonb not null default '[]'::jsonb,
  base_fee_ngn numeric(12, 2) not null default 0 check (base_fee_ngn >= 0),
  estimated_days text not null default '2–5 business days',
  carrier_name text not null default 'GIG Logistics',
  active boolean not null default true,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.shipping_countries add column if not exists dial_code text not null default '+234';

create table if not exists public.shipping_zone_rates (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.shipping_countries(iso_code) on delete cascade,
  state_region text not null,
  lga_district text not null default '',
  fee_ngn numeric(12, 2) not null default 0 check (fee_ngn >= 0),
  estimated_days text not null default '2–4 business days',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Products Catalog (with 5th category power_banks, gallery_urls, variants)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sku text not null unique,
  title text not null,
  short_tagline text not null default '',
  category text not null check (category in ('solar_fans', 'routers', 'speakers', 'lighting', 'power_banks')),
  description text not null,
  specs jsonb not null default '[]'::jsonb,
  price_ngn numeric(12, 2) not null check (price_ngn >= 0),
  compare_at_price_ngn numeric(12, 2) check (compare_at_price_ngn is null or compare_at_price_ngn >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  image_url text not null default '',
  gallery_urls jsonb not null default '[]'::jsonb,
  variants jsonb not null default '[]'::jsonb,
  model_3d_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists gallery_urls jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists variants jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists model_3d_url text not null default '';
-- Allow 5th category 'power_banks' on existing installs
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('solar_fans', 'routers', 'speakers', 'lighting', 'power_banks'));

create index if not exists idx_products_category_active on public.products (category, active);
create index if not exists idx_products_featured on public.products (featured) where active = true;

-- 4b. Staff-Only Supplier & Logistics Records (never exposed to public shoppers)
create table if not exists public.product_suppliers (
  product_id uuid primary key references public.products(id) on delete cascade,
  supplier_url text not null default '',
  supplier_name text not null default '',
  supplier_sku text not null default '',
  cost_usd numeric(12, 2) not null default 0,
  weight_kg numeric(10, 2) not null default 0,
  china_shipping_usd numeric(12, 2) not null default 0,
  logistics_cost_ngn numeric(12, 2) not null default 0,
  supplier_notes text not null default '',
  updated_at timestamptz not null default now()
);

-- 5. Customer Accounts & Wishlists
create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text not null default '',
  saved_addresses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_wishlist (
  customer_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, product_id)
);

-- 6. Promo Codes
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percent', 'fixed_ngn')),
  discount_value numeric(12, 2) not null check (discount_value > 0),
  min_order_ngn numeric(12, 2) not null default 0 check (min_order_ngn >= 0),
  max_uses integer,
  uses_count integer not null default 0,
  expires_at date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Orders & Order Items (structured NG/GH address + promo + bank transfer + refund + stock tracking)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null unique,
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  recipient_name text,
  country_code text not null references public.shipping_countries(iso_code),
  state_region text not null,
  lga_district text,
  digital_address text,
  postal_code text,
  delivery_address text not null,
  landmark text,
  delivery_notes text,
  currency_paid text not null check (currency_paid in ('NGN', 'GHS')),
  exchange_rate_used numeric(12, 6) not null default 1,
  subtotal_ngn numeric(12, 2) not null check (subtotal_ngn >= 0),
  discount_code text,
  discount_ngn numeric(12, 2) not null default 0 check (discount_ngn >= 0),
  shipping_fee_ngn numeric(12, 2) not null default 0 check (shipping_fee_ngn >= 0),
  tax_ngn numeric(12, 2) not null default 0 check (tax_ngn >= 0),
  total_ngn numeric(12, 2) not null check (total_ngn >= 0),
  total_charged numeric(12, 2) not null check (total_charged >= 0),
  payment_method text not null default 'flutterwave' check (payment_method in ('flutterwave', 'bank_transfer')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  fulfillment_status text not null default 'awaiting_payment'
    check (fulfillment_status in ('awaiting_payment', 'processing', 'dispatched', 'delivered', 'cancelled')),
  refund_status text not null default 'none' check (refund_status in ('none', 'requested', 'partial', 'refunded')),
  refund_amount_ngn numeric(12, 2) not null default 0,
  refund_reason text,
  refunded_at timestamptz,
  flw_tx_ref text unique,
  flw_transaction_id text,
  carrier_name text not null default 'GIG Logistics',
  tracking_number text,
  staff_notes text,
  stock_deducted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists customer_id uuid references auth.users(id) on delete set null;
alter table public.orders add column if not exists recipient_name text;
alter table public.orders add column if not exists lga_district text;
alter table public.orders add column if not exists digital_address text;
alter table public.orders add column if not exists postal_code text;
alter table public.orders add column if not exists landmark text;
alter table public.orders add column if not exists delivery_notes text;
alter table public.orders add column if not exists discount_code text;
alter table public.orders add column if not exists discount_ngn numeric(12, 2) not null default 0;
alter table public.orders add column if not exists tax_ngn numeric(12, 2) not null default 0;
alter table public.orders add column if not exists payment_method text not null default 'flutterwave';
alter table public.orders add column if not exists refund_status text not null default 'none';
alter table public.orders add column if not exists refund_amount_ngn numeric(12, 2) not null default 0;
alter table public.orders add column if not exists refund_reason text;
alter table public.orders add column if not exists refunded_at timestamptz;
alter table public.orders add column if not exists stock_deducted boolean not null default false;
alter table public.orders add column if not exists procurement_status text not null default 'not_ordered';
alter table public.orders add column if not exists supplier_order_ref text;
alter table public.orders add column if not exists china_tracking_number text;
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('pending', 'paid', 'failed', 'refunded'));

create index if not exists idx_orders_ref_email on public.orders (upper(order_ref), lower(customer_email));
create index if not exists idx_orders_customer_id on public.orders (customer_id);
create index if not exists idx_orders_status_created on public.orders (fulfillment_status, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id text,
  variant_label text,
  product_title text not null,
  product_sku text not null,
  image_url text not null default '',
  unit_price_ngn numeric(12, 2) not null check (unit_price_ngn >= 0),
  quantity integer not null check (quantity > 0),
  line_total_ngn numeric(12, 2) not null check (line_total_ngn >= 0)
);
alter table public.order_items add column if not exists variant_id text;
alter table public.order_items add column if not exists variant_label text;

-- 8. Reviews, Guides, FAQs, Quotes, Claims, Newsletter, Audit Logs
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  author_name text not null,
  author_email text not null,
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  body text not null,
  verified_purchase boolean not null default false,
  approved boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.solar_guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  tag text not null default 'Solar Guide',
  title text not null,
  excerpt text not null default '',
  content text not null,
  cover_image_url text not null default '',
  read_time_minutes integer not null default 4,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'General',
  question text not null,
  answer text not null,
  sort_order integer not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bulk_quotes (
  id uuid primary key default gen_random_uuid(),
  company_name text not null default '',
  contact_name text not null,
  email text not null,
  phone text not null,
  country_code text not null default 'NG',
  items_needed text not null,
  estimated_quantity text not null default '',
  budget_range text not null default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'closed')),
  staff_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.support_claims (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null,
  customer_name text not null,
  customer_email text not null,
  claim_type text not null check (claim_type in ('cancellation', 'return', 'damaged', 'warranty')),
  description text not null,
  photo_url text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'rejected')),
  staff_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'footer',
  subscribed boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  entity_type text not null,
  entity_ref text not null default '',
  details text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Triggers & Atomic Helper RPCs
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_staff_updated_at on public.staff_profiles;
create trigger trg_staff_updated_at before update on public.staff_profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_settings_updated_at on public.store_settings;
create trigger trg_settings_updated_at before update on public.store_settings for each row execute function public.set_updated_at();
drop trigger if exists trg_countries_updated_at on public.shipping_countries;
create trigger trg_countries_updated_at before update on public.shipping_countries for each row execute function public.set_updated_at();
drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
drop trigger if exists trg_customer_updated_at on public.customer_profiles;
create trigger trg_customer_updated_at before update on public.customer_profiles for each row execute function public.set_updated_at();

-- Atomic, idempotent stock deduction when an order is paid
create or replace function public.decrement_order_stock(p_order_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_already boolean;
  v_discount_code text;
  v_item record;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  select stock_deducted, discount_code into v_already, v_discount_code
  from public.orders where id = p_order_id for update;

  if not found or v_already = true then
    return false;
  end if;

  for v_item in
    select product_id, variant_id, quantity from public.order_items where order_id = p_order_id and product_id is not null
  loop
    update public.products
    set stock_quantity = greatest(0, stock_quantity - v_item.quantity)
    where id = v_item.product_id;

    if v_item.variant_id is not null then
      update public.products p
      set variants = (
        select coalesce(jsonb_agg(
          case
            when v->>'id' = v_item.variant_id
            then jsonb_set(v, '{stockQuantity}', to_jsonb(greatest(0, coalesce((v->>'stockQuantity')::int, 0) - v_item.quantity)))
            else v
          end
        ), '[]'::jsonb)
        from jsonb_array_elements(coalesce(p.variants, '[]'::jsonb)) as v
      )
      where p.id = v_item.product_id
        and jsonb_typeof(p.variants) = 'array';
    end if;
  end loop;

  if v_discount_code is not null and v_discount_code <> '' then
    update public.promo_codes
    set uses_count = uses_count + 1
    where upper(code) = upper(v_discount_code);
  end if;

  update public.orders set stock_deducted = true where id = p_order_id;
  return true;
end;
$$;

-- Staff restock RPC on cancellation/refund
create or replace function public.restock_order_items(p_order_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_deducted boolean;
  v_item record;
begin
  if not public.is_active_staff() then
    raise exception 'Staff access required';
  end if;

  select stock_deducted into v_deducted from public.orders where id = p_order_id for update;
  if not found or v_deducted = false then
    return false;
  end if;

  for v_item in
    select product_id, variant_id, quantity from public.order_items where order_id = p_order_id and product_id is not null
  loop
    update public.products set stock_quantity = stock_quantity + v_item.quantity where id = v_item.product_id;

    if v_item.variant_id is not null then
      update public.products p
      set variants = (
        select coalesce(jsonb_agg(
          case
            when v->>'id' = v_item.variant_id
            then jsonb_set(v, '{stockQuantity}', to_jsonb(coalesce((v->>'stockQuantity')::int, 0) + v_item.quantity))
            else v
          end
        ), '[]'::jsonb)
        from jsonb_array_elements(coalesce(p.variants, '[]'::jsonb)) as v
      )
      where p.id = v_item.product_id
        and jsonb_typeof(p.variants) = 'array';
    end if;
  end loop;

  update public.orders set stock_deducted = false where id = p_order_id;
  return true;
end;
$$;

grant execute on function public.restock_order_items(uuid) to authenticated;

-- Public Promo Code validator (safe, read-only)
create or replace function public.validate_promo_code(p_code text, p_subtotal_ngn numeric)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_promo public.promo_codes%rowtype;
  v_discount numeric := 0;
begin
  select * into v_promo
  from public.promo_codes
  where upper(code) = upper(trim(p_code)) and active = true
  limit 1;

  if not found then
    return jsonb_build_object('valid', false, 'error', 'Promo code not found.');
  end if;
  if v_promo.expires_at is not null and v_promo.expires_at < current_date then
    return jsonb_build_object('valid', false, 'error', 'This promo code has expired.');
  end if;
  if v_promo.max_uses is not null and v_promo.uses_count >= v_promo.max_uses then
    return jsonb_build_object('valid', false, 'error', 'This promo code has reached its usage limit.');
  end if;
  if p_subtotal_ngn < v_promo.min_order_ngn then
    return jsonb_build_object('valid', false, 'error', 'Order subtotal does not meet the minimum for this code.');
  end if;

  if v_promo.discount_type = 'percent' then
    v_discount := least(p_subtotal_ngn, round(p_subtotal_ngn * (v_promo.discount_value / 100.0)));
  else
    v_discount := least(p_subtotal_ngn, v_promo.discount_value);
  end if;

  return jsonb_build_object(
    'valid', true,
    'code', v_promo.code,
    'discount_type', v_promo.discount_type,
    'discount_value', v_promo.discount_value,
    'discount_ngn', v_discount,
    'description', v_promo.description
  );
end;
$$;
grant execute on function public.validate_promo_code(text, numeric) to anon, authenticated;

-- Public safe Order Tracking RPC
create or replace function public.lookup_order(p_order_ref text, p_email text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  select * into v_order
  from public.orders
  where upper(order_ref) = upper(trim(p_order_ref))
    and lower(customer_email) = lower(trim(p_email))
  limit 1;

  if not found then return null; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_title', product_title,
    'variant_label', variant_label,
    'quantity', quantity,
    'unit_price_ngn', unit_price_ngn,
    'line_total_ngn', line_total_ngn,
    'image_url', image_url
  )), '[]'::jsonb)
  into v_items
  from public.order_items where order_id = v_order.id;

  return jsonb_build_object(
    'order_ref', v_order.order_ref,
    'country_code', v_order.country_code,
    'state_region', v_order.state_region,
    'lga_district', v_order.lga_district,
    'digital_address', v_order.digital_address,
    'currency_paid', v_order.currency_paid,
    'subtotal_ngn', v_order.subtotal_ngn,
    'discount_code', v_order.discount_code,
    'discount_ngn', v_order.discount_ngn,
    'shipping_fee_ngn', v_order.shipping_fee_ngn,
    'tax_ngn', v_order.tax_ngn,
    'total_ngn', v_order.total_ngn,
    'total_charged', v_order.total_charged,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'refund_status', v_order.refund_status,
    'refund_amount_ngn', v_order.refund_amount_ngn,
    'refund_reason', v_order.refund_reason,
    'carrier_name', v_order.carrier_name,
    'tracking_number', v_order.tracking_number,
    'created_at', v_order.created_at,
    'items', v_items
  );
end;
$$;
grant execute on function public.lookup_order(text, text) to anon, authenticated;

-- Safe Verified-Buyer Review Check & Submission RPCs
create or replace function public.check_verified_buyer(
  p_product_id uuid,
  p_email text,
  p_order_ref text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_ref text;
begin
  select o.order_ref into v_ref
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  where o.payment_status = 'paid'
    and lower(o.customer_email) = lower(trim(p_email))
    and (p_order_ref is null or trim(p_order_ref) = '' or upper(o.order_ref) = upper(trim(p_order_ref)))
    and oi.product_id = p_product_id
  order by o.created_at desc
  limit 1;

  if v_ref is null then
    return jsonb_build_object(
      'eligible', false,
      'reason', 'Only verified buyers with a paid order for this product can leave a review.'
    );
  end if;

  return jsonb_build_object('eligible', true, 'order_ref', v_ref);
end;
$$;
grant execute on function public.check_verified_buyer(uuid, text, text) to anon, authenticated;

create or replace function public.submit_verified_review(
  p_product_id uuid,
  p_author_name text,
  p_author_email text,
  p_order_ref text default null,
  p_rating integer default 5,
  p_title text default '',
  p_body text default ''
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_check jsonb;
  v_row public.product_reviews%rowtype;
begin
  if length(trim(coalesce(p_author_name, ''))) < 1 or length(trim(coalesce(p_body, ''))) < 1 then
    raise exception 'Please enter your name and review message.';
  end if;

  v_check := public.check_verified_buyer(p_product_id, p_author_email, p_order_ref);
  if coalesce((v_check->>'eligible')::boolean, false) = false then
    raise exception 'Only verified buyers with a paid order for this product can leave a review.';
  end if;

  insert into public.product_reviews (
    product_id, author_name, author_email, rating, title, body, verified_purchase, approved
  )
  values (
    p_product_id,
    left(trim(p_author_name), 120),
    lower(trim(p_author_email)),
    least(5, greatest(1, coalesce(p_rating, 5))),
    left(trim(coalesce(p_title, '')), 140),
    left(trim(p_body), 2000),
    true,
    true
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'product_id', v_row.product_id,
    'author_name', v_row.author_name,
    'author_email', v_row.author_email,
    'rating', v_row.rating,
    'title', v_row.title,
    'body', v_row.body,
    'verified_purchase', v_row.verified_purchase,
    'approved', v_row.approved,
    'created_at', v_row.created_at
  );
end;
$$;
grant execute on function public.submit_verified_review(uuid, text, text, text, integer, text, text) to anon, authenticated;

-- ============================================================================
-- RLS Policies & Explicit Grants
-- ============================================================================

alter table public.staff_profiles enable row level security;
alter table public.store_settings enable row level security;
alter table public.shipping_countries enable row level security;
alter table public.shipping_zone_rates enable row level security;
alter table public.products enable row level security;
alter table public.product_suppliers enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.customer_wishlist enable row level security;
alter table public.promo_codes enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.product_reviews enable row level security;
alter table public.solar_guides enable row level security;
alter table public.faqs enable row level security;
alter table public.bulk_quotes enable row level security;
alter table public.support_claims enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.audit_logs enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;
revoke execute on function public.decrement_order_stock(uuid) from public, anon;
grant execute on function public.decrement_order_stock(uuid) to service_role, authenticated;
grant execute on function public.restock_order_items(uuid) to service_role, authenticated;
grant select on public.store_settings, public.shipping_countries, public.shipping_zone_rates, public.products, public.product_reviews, public.solar_guides, public.faqs to anon, authenticated;
grant insert on public.product_reviews, public.bulk_quotes, public.support_claims, public.newsletter_subscribers to anon, authenticated;
grant select, insert, update, delete on public.customer_profiles, public.customer_wishlist to authenticated;
grant select on public.staff_profiles to authenticated;
grant select, insert, update, delete on public.products, public.product_suppliers, public.shipping_countries, public.shipping_zone_rates, public.orders, public.order_items, public.promo_codes, public.product_reviews, public.solar_guides, public.faqs, public.bulk_quotes, public.support_claims, public.newsletter_subscribers, public.audit_logs, public.staff_profiles to authenticated;
grant insert, update on public.store_settings to authenticated;

-- Staff policies
drop policy if exists "staff_read_own_profile" on public.staff_profiles;
create policy "staff_read_own_profile" on public.staff_profiles for select to authenticated using (id = auth.uid() or public.is_active_admin());
drop policy if exists "admin_insert_staff" on public.staff_profiles;
create policy "admin_insert_staff" on public.staff_profiles for insert to authenticated with check (public.is_active_admin());
drop policy if exists "admin_update_staff" on public.staff_profiles;
create policy "admin_update_staff" on public.staff_profiles for update to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "admin_delete_staff" on public.staff_profiles;
create policy "admin_delete_staff" on public.staff_profiles for delete to authenticated using (public.is_active_admin());

-- Store settings
drop policy if exists "public_read_store_settings" on public.store_settings;
create policy "public_read_store_settings" on public.store_settings for select to anon, authenticated using (true);
drop policy if exists "staff_insert_store_settings" on public.store_settings;
create policy "staff_insert_store_settings" on public.store_settings for insert to authenticated with check (public.is_active_staff());
drop policy if exists "staff_update_store_settings" on public.store_settings;
create policy "staff_update_store_settings" on public.store_settings for update to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Countries & zones
drop policy if exists "public_read_active_countries" on public.shipping_countries;
create policy "public_read_active_countries" on public.shipping_countries for select to anon, authenticated using (active = true or public.is_active_staff());
drop policy if exists "staff_manage_countries" on public.shipping_countries;
create policy "staff_manage_countries" on public.shipping_countries for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

drop policy if exists "public_read_active_zones" on public.shipping_zone_rates;
create policy "public_read_active_zones" on public.shipping_zone_rates for select to anon, authenticated using (active = true or public.is_active_staff());
drop policy if exists "staff_manage_zones" on public.shipping_zone_rates;
create policy "staff_manage_zones" on public.shipping_zone_rates for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Products
drop policy if exists "public_read_active_products" on public.products;
create policy "public_read_active_products" on public.products for select to anon, authenticated using (active = true or public.is_active_staff());
drop policy if exists "staff_manage_products" on public.products;
create policy "staff_manage_products" on public.products for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Staff-only Product Suppliers (wholesale links, USD cost, logistics notes)
drop policy if exists "staff_manage_product_suppliers" on public.product_suppliers;
create policy "staff_manage_product_suppliers" on public.product_suppliers for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Customer profiles & wishlist
drop policy if exists "customer_manage_own_profile" on public.customer_profiles;
create policy "customer_manage_own_profile" on public.customer_profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "customer_manage_own_wishlist" on public.customer_wishlist;
create policy "customer_manage_own_wishlist" on public.customer_wishlist for all to authenticated using (customer_id = auth.uid()) with check (customer_id = auth.uid());

-- Promo codes (staff manages; public uses validate_promo_code RPC)
drop policy if exists "staff_manage_promos" on public.promo_codes;
create policy "staff_manage_promos" on public.promo_codes for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Orders (customers read own orders; staff reads/inserts/updates all)
drop policy if exists "staff_read_orders" on public.orders;
create policy "staff_read_orders" on public.orders for select to authenticated using (public.is_active_staff() or customer_id = auth.uid());
drop policy if exists "staff_insert_orders" on public.orders;
create policy "staff_insert_orders" on public.orders for insert to authenticated with check (public.is_active_staff());
drop policy if exists "staff_update_orders" on public.orders;
create policy "staff_update_orders" on public.orders for update to authenticated using (public.is_active_staff()) with check (public.is_active_staff());
drop policy if exists "staff_read_order_items" on public.order_items;
create policy "staff_read_order_items" on public.order_items for select to authenticated using (
  public.is_active_staff() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
drop policy if exists "staff_insert_order_items" on public.order_items;
create policy "staff_insert_order_items" on public.order_items for insert to authenticated with check (public.is_active_staff());

-- Reviews
drop policy if exists "public_read_approved_reviews" on public.product_reviews;
create policy "public_read_approved_reviews" on public.product_reviews for select to anon, authenticated using (approved = true or public.is_active_staff());
drop policy if exists "public_insert_reviews" on public.product_reviews;
create policy "public_insert_reviews" on public.product_reviews for insert to anon, authenticated
  with check (
    rating between 1 and 5
    and verified_purchase = false
    and length(trim(author_name)) between 1 and 120
    and author_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and length(coalesce(title, '')) <= 140
    and length(trim(body)) between 1 and 2000
  );
drop policy if exists "staff_manage_reviews" on public.product_reviews;
create policy "staff_manage_reviews" on public.product_reviews for update to authenticated using (public.is_active_staff()) with check (public.is_active_staff());
drop policy if exists "staff_delete_reviews" on public.product_reviews;
create policy "staff_delete_reviews" on public.product_reviews for delete to authenticated using (public.is_active_staff());

-- Guides & FAQs
drop policy if exists "public_read_guides" on public.solar_guides;
create policy "public_read_guides" on public.solar_guides for select to anon, authenticated using (published = true or public.is_active_staff());
drop policy if exists "staff_manage_guides" on public.solar_guides;
create policy "staff_manage_guides" on public.solar_guides for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

drop policy if exists "public_read_faqs" on public.faqs;
create policy "public_read_faqs" on public.faqs for select to anon, authenticated using (active = true or public.is_active_staff());
drop policy if exists "staff_manage_faqs" on public.faqs;
create policy "staff_manage_faqs" on public.faqs for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Quotes, Claims, Newsletter, Audit Logs
drop policy if exists "public_submit_quotes" on public.bulk_quotes;
create policy "public_submit_quotes" on public.bulk_quotes for insert to anon, authenticated
  with check (
    status = 'new'
    and staff_notes is null
    and length(trim(contact_name)) between 1 and 120
    and length(trim(email)) between 3 and 180
    and length(trim(phone)) between 5 and 40
    and length(trim(items_needed)) between 1 and 2000
  );
drop policy if exists "staff_manage_quotes" on public.bulk_quotes;
create policy "staff_manage_quotes" on public.bulk_quotes for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

drop policy if exists "public_submit_claims" on public.support_claims;
create policy "public_submit_claims" on public.support_claims for insert to anon, authenticated
  with check (
    status = 'open'
    and staff_notes is null
    and length(trim(order_ref)) between 1 and 60
    and length(trim(customer_name)) between 1 and 120
    and length(trim(customer_email)) between 3 and 180
    and length(trim(description)) between 1 and 2000
    and (photo_url = '' or photo_url ~* '^https?://')
  );
drop policy if exists "staff_manage_claims" on public.support_claims;
create policy "staff_manage_claims" on public.support_claims for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

drop policy if exists "public_subscribe_newsletter" on public.newsletter_subscribers;
create policy "public_subscribe_newsletter" on public.newsletter_subscribers for insert to anon, authenticated
  with check (
    subscribed = true
    and length(trim(email)) between 5 and 180
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  );
drop policy if exists "staff_manage_newsletter" on public.newsletter_subscribers;
create policy "staff_manage_newsletter" on public.newsletter_subscribers for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

drop policy if exists "staff_read_insert_audit" on public.audit_logs;
create policy "staff_read_insert_audit" on public.audit_logs for all to authenticated using (public.is_active_staff()) with check (public.is_active_staff());

-- Storage Bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  26214400,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'model/gltf-binary',
    'model/gltf+json',
    'application/octet-stream'
  ]::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "public_view_product_images" on storage.objects;
create policy "public_view_product_images" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
drop policy if exists "staff_upload_product_images" on storage.objects;
create policy "staff_upload_product_images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_active_staff());
drop policy if exists "staff_update_product_images" on storage.objects;
create policy "staff_update_product_images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_active_staff());
drop policy if exists "staff_delete_product_images" on storage.objects;
create policy "staff_delete_product_images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_active_staff());

-- Seed Countries
insert into public.shipping_countries (iso_code, name, currency_code, dial_code, regions, base_fee_ngn, estimated_days, carrier_name, active, sort_order)
values
  ('NG', 'Nigeria', 'NGN', '+234', '["Lagos","Abuja (FCT)","Rivers","Oyo","Ogun","Kano","Enugu","Delta","Anambra","Kaduna","Edo","Akwa Ibom","Kwara","Ondo","Osun"]'::jsonb, 6500, '2–4 business days', 'GIG Logistics', true, 1),
  ('GH', 'Ghana', 'GHS', '+233', '["Greater Accra","Ashanti","Western","Eastern","Central","Northern","Volta","Bono","Upper East","Upper West"]'::jsonb, 24000, '4–7 business days', 'GIG Logistics', true, 2)
on conflict (iso_code) do nothing;

-- Seed Starter Promo
insert into public.promo_codes (code, description, discount_type, discount_value, min_order_ngn, max_uses, active)
values
  ('WELCOME10', '10% off your first Classynt Energy order.', 'percent', 10, 30000, 500, true),
  ('SOLAR5000', '₦5,000 off orders above ₦150,000.', 'fixed_ngn', 5000, 150000, 200, true)
on conflict (code) do nothing;

-- Seed Starter Solar Power Bank product alongside existing catalog
insert into public.products (slug, sku, title, short_tagline, category, description, specs, price_ngn, compare_at_price_ngn, stock_quantity, featured, active, image_url)
values
  ('heliosbank-30000-solar-power-bank', 'CE-PWB-30K', 'HeliosBank 30,000mAh Solar Power Bank', 'Rugged PD fast-charge power bank with foldable solar boost & torch.', 'power_banks', 'Keep phones, tablets, and MiFi routers powered through blackouts and long travel days. Built with lithium-polymer safety cells, 22.5W USB-C fast charging, triple output ports, and emergency LED floodlight.', '[{"label":"Capacity","value":"30,000 mAh Li-Polymer"},{"label":"Fast Charging","value":"22.5W USB-C PD + dual USB-A"},{"label":"Solar Input","value":"Monocrystalline trickle panel"},{"label":"Warranty","value":"12 months"}]'::jsonb, 58500, 72000, 36, true, true, '')
on conflict (sku) do nothing;

notify pgrst, 'reload schema';
