-- ============================================================================
-- Classynt Energy (formerly JeoHelios) — Supabase Postgres Schema & RLS
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Staff Profiles (linked to Supabase Auth users)
create table if not exists public.staff_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: returns true only if current signed-in user is an active staff member
create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_profiles
    where id = auth.uid()
      and active = true
  );
$$;

-- Helper: returns true only if current signed-in user is an active admin
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_profiles
    where id = auth.uid()
      and active = true
      and role = 'admin'
  );
$$;

-- 2. Store Settings (single configuration row + live storefront content)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'Classynt Energy',
  former_brand_name text not null default 'JeoHelios',
  announcement_text text not null default 'Now shipping across Nigeria and Ghana via GIG Logistics.',
  show_announcement boolean not null default true,
  ngn_to_ghs_rate numeric(12, 6) not null default 0.0098 check (ngn_to_ghs_rate > 0),
  free_shipping_threshold_ngn numeric(12, 2) not null default 450000 check (free_shipping_threshold_ngn >= 0),
  support_email text not null default 'support@jeohelios.com',
  whatsapp_number text not null default '+2348000000000',
  logistics_partner text not null default 'GIG Logistics',
  hero_image_url text not null default '',
  hero_eyebrow text not null default 'Classynt Energy · Formerly JeoHelios',
  hero_headline text not null default 'Quiet solar essentials built for everyday Africa.',
  hero_subtitle text not null default 'Minimalist stand fans, outdoor 4G WiFi routers, wireless speakers, and backup lamps—shipped directly to Nigeria and Ghana via GIG Logistics.',
  hero_cta_text text not null default 'Shop the collection',
  story_image_url text not null default '',
  story_eyebrow text not null default 'Our transition from JeoHelios',
  story_headline text not null default 'Thoughtful off-grid hardware, delivered with care.',
  story_body text not null default 'What started as JeoHelios continues as Classynt Energy—bringing directly sourced solar fans, outdoor 4G routers, wireless audio, and backup lighting to modern homes and workspaces across West Africa.',
  footer_tagline text not null default 'Quiet, dependable solar fans, outdoor 4G routers, speakers, and lighting designed for everyday life across Africa.',
  accent_color text not null default '#b87314',
  updated_at timestamptz not null default now()
);

-- Safe migration columns for existing Supabase databases
alter table public.store_settings add column if not exists show_announcement boolean not null default true;
alter table public.store_settings add column if not exists hero_image_url text not null default '';
alter table public.store_settings add column if not exists hero_eyebrow text not null default 'Classynt Energy · Formerly JeoHelios';
alter table public.store_settings add column if not exists hero_headline text not null default 'Quiet solar essentials built for everyday Africa.';
alter table public.store_settings add column if not exists hero_subtitle text not null default 'Minimalist stand fans, outdoor 4G WiFi routers, wireless speakers, and backup lamps—shipped directly to Nigeria and Ghana via GIG Logistics.';
alter table public.store_settings add column if not exists hero_cta_text text not null default 'Shop the collection';
alter table public.store_settings add column if not exists story_image_url text not null default '';
alter table public.store_settings add column if not exists story_eyebrow text not null default 'Our transition from JeoHelios';
alter table public.store_settings add column if not exists story_headline text not null default 'Thoughtful off-grid hardware, delivered with care.';
alter table public.store_settings add column if not exists story_body text not null default 'What started as JeoHelios continues as Classynt Energy—bringing directly sourced solar fans, outdoor 4G routers, wireless audio, and backup lighting to modern homes and workspaces across West Africa.';
alter table public.store_settings add column if not exists footer_tagline text not null default 'Quiet, dependable solar fans, outdoor 4G routers, speakers, and lighting designed for everyday life across Africa.';
alter table public.store_settings add column if not exists accent_color text not null default '#b87314';

-- 3. Shipping Countries (expandable across Africa from the Admin Dashboard)
create table if not exists public.shipping_countries (
  iso_code text primary key check (char_length(iso_code) = 2),
  name text not null,
  currency_code text not null check (currency_code in ('NGN', 'GHS')),
  regions jsonb not null default '[]'::jsonb,
  base_fee_ngn numeric(12, 2) not null default 0 check (base_fee_ngn >= 0),
  estimated_days text not null default '2–5 business days',
  carrier_name text not null default 'GIG Logistics',
  active boolean not null default true,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Products Catalog
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sku text not null unique,
  title text not null,
  short_tagline text not null default '',
  category text not null check (category in ('solar_fans', 'routers', 'speakers', 'lighting')),
  description text not null,
  specs jsonb not null default '[]'::jsonb,
  price_ngn numeric(12, 2) not null check (price_ngn >= 0),
  compare_at_price_ngn numeric(12, 2) check (compare_at_price_ngn is null or compare_at_price_ngn >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  image_url text not null default '',
  gallery_urls jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category_active on public.products (category, active);
create index if not exists idx_products_featured on public.products (featured) where active = true;

-- 5. Orders & Order Items
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  country_code text not null references public.shipping_countries(iso_code),
  state_region text not null,
  delivery_address text not null,
  currency_paid text not null check (currency_paid in ('NGN', 'GHS')),
  exchange_rate_used numeric(12, 6) not null default 1,
  subtotal_ngn numeric(12, 2) not null check (subtotal_ngn >= 0),
  shipping_fee_ngn numeric(12, 2) not null default 0 check (shipping_fee_ngn >= 0),
  total_ngn numeric(12, 2) not null check (total_ngn >= 0),
  total_charged numeric(12, 2) not null check (total_charged >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  fulfillment_status text not null default 'awaiting_payment'
    check (fulfillment_status in ('awaiting_payment', 'processing', 'dispatched', 'delivered', 'cancelled')),
  flw_tx_ref text unique,
  flw_transaction_id text,
  carrier_name text not null default 'GIG Logistics',
  tracking_number text,
  staff_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_ref_email on public.orders (upper(order_ref), lower(customer_email));
create index if not exists idx_orders_status_created on public.orders (fulfillment_status, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  product_sku text not null,
  image_url text not null default '',
  unit_price_ngn numeric(12, 2) not null check (unit_price_ngn >= 0),
  quantity integer not null check (quantity > 0),
  line_total_ngn numeric(12, 2) not null check (line_total_ngn >= 0)
);

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_staff_updated_at on public.staff_profiles;
create trigger trg_staff_updated_at before update on public.staff_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_settings_updated_at on public.store_settings;
create trigger trg_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_countries_updated_at on public.shipping_countries;
create trigger trg_countries_updated_at before update on public.shipping_countries
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Safe Public Order Tracking RPC (prevents exposing other customers' orders)
create or replace function public.lookup_order(p_order_ref text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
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

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_title', product_title,
    'quantity', quantity,
    'unit_price_ngn', unit_price_ngn,
    'line_total_ngn', line_total_ngn,
    'image_url', image_url
  )), '[]'::jsonb)
  into v_items
  from public.order_items
  where order_id = v_order.id;

  return jsonb_build_object(
    'order_ref', v_order.order_ref,
    'country_code', v_order.country_code,
    'state_region', v_order.state_region,
    'currency_paid', v_order.currency_paid,
    'subtotal_ngn', v_order.subtotal_ngn,
    'shipping_fee_ngn', v_order.shipping_fee_ngn,
    'total_ngn', v_order.total_ngn,
    'total_charged', v_order.total_charged,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'carrier_name', v_order.carrier_name,
    'tracking_number', v_order.tracking_number,
    'created_at', v_order.created_at,
    'items', v_items
  );
end;
$$;

grant execute on function public.lookup_order(text, text) to anon, authenticated;

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================

alter table public.staff_profiles enable row level security;
alter table public.store_settings enable row level security;
alter table public.shipping_countries enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Staff profiles: users read their own row directly; admins manage writes
drop policy if exists "staff_read_own_profile" on public.staff_profiles;
create policy "staff_read_own_profile" on public.staff_profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists "admin_manage_staff" on public.staff_profiles;
drop policy if exists "admin_insert_staff" on public.staff_profiles;
create policy "admin_insert_staff" on public.staff_profiles
  for insert to authenticated
  with check (public.is_active_admin());

drop policy if exists "admin_update_staff" on public.staff_profiles;
create policy "admin_update_staff" on public.staff_profiles
  for update to authenticated
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "admin_delete_staff" on public.staff_profiles;
create policy "admin_delete_staff" on public.staff_profiles
  for delete to authenticated
  using (public.is_active_admin());

grant usage on schema public to anon, authenticated;
grant select on public.staff_profiles to authenticated;
grant select on public.store_settings, public.shipping_countries, public.products to anon, authenticated;
grant select, insert, update, delete on public.products, public.shipping_countries, public.orders, public.order_items, public.staff_profiles to authenticated;
grant update on public.store_settings to authenticated;

-- Store settings: public read, staff update
drop policy if exists "public_read_store_settings" on public.store_settings;
create policy "public_read_store_settings" on public.store_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "staff_update_store_settings" on public.store_settings;
create policy "staff_update_store_settings" on public.store_settings
  for update to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

-- Shipping countries: public reads active countries, staff manages all
drop policy if exists "public_read_active_countries" on public.shipping_countries;
create policy "public_read_active_countries" on public.shipping_countries
  for select to anon, authenticated
  using (active = true or public.is_active_staff());

drop policy if exists "staff_manage_countries" on public.shipping_countries;
create policy "staff_manage_countries" on public.shipping_countries
  for all to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

-- Products: public reads active products, staff manages all
drop policy if exists "public_read_active_products" on public.products;
create policy "public_read_active_products" on public.products
  for select to anon, authenticated
  using (active = true or public.is_active_staff());

drop policy if exists "staff_manage_products" on public.products;
create policy "staff_manage_products" on public.products
  for all to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

-- Orders: staff reads/updates; inserts happen strictly via Edge Function (service role)
drop policy if exists "staff_read_orders" on public.orders;
create policy "staff_read_orders" on public.orders
  for select to authenticated
  using (public.is_active_staff());

drop policy if exists "staff_update_orders" on public.orders;
create policy "staff_update_orders" on public.orders
  for update to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

drop policy if exists "staff_read_order_items" on public.order_items;
create policy "staff_read_order_items" on public.order_items
  for select to authenticated
  using (public.is_active_staff());

-- ============================================================================
-- Storage Bucket for Product Images (run once)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "public_view_product_images" on storage.objects;
create policy "public_view_product_images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "staff_upload_product_images" on storage.objects;
create policy "staff_upload_product_images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_active_staff());

drop policy if exists "staff_update_product_images" on storage.objects;
create policy "staff_update_product_images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_active_staff());

drop policy if exists "staff_delete_product_images" on storage.objects;
create policy "staff_delete_product_images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_active_staff());

-- ============================================================================
-- Initial Seed Data (Classynt Energy / formerly JeoHelios)
-- ============================================================================

insert into public.store_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.shipping_countries (iso_code, name, currency_code, regions, base_fee_ngn, estimated_days, carrier_name, active, sort_order)
values
  (
    'NG',
    'Nigeria',
    'NGN',
    '["Lagos","Abuja (FCT)","Rivers","Oyo","Ogun","Kano","Enugu","Delta","Anambra","Kaduna","Edo","Akwa Ibom","Kwara","Ondo","Osun"]'::jsonb,
    6500,
    '2–4 business days',
    'GIG Logistics',
    true,
    1
  ),
  (
    'GH',
    'Ghana',
    'GHS',
    '["Greater Accra","Ashanti","Western","Eastern","Central","Northern","Volta","Bono","Upper East","Upper West"]'::jsonb,
    24000,
    '4–7 business days',
    'GIG Logistics',
    true,
    2
  )
on conflict (iso_code) do nothing;

insert into public.products (slug, sku, title, short_tagline, category, description, specs, price_ngn, compare_at_price_ngn, stock_quantity, featured, active, image_url)
values
  (
    'solarbreeze-18-stand-fan',
    'CE-FAN-18',
    'SolarBreeze 18″ Stand Fan',
    'Brushless pedestal fan with monocrystalline solar panel & LED bulbs.',
    'solar_fans',
    'Engineered for silent, all-night cooling through power outages. Pairs a high-efficiency brushless motor and deep-cycle lithium battery with a weatherproof 20W solar panel and dual auxiliary LED bulbs.',
    '[{"label":"Blade Size","value":"18 inch, 5-blade"},{"label":"Battery Runtime","value":"Up to 18 hours"},{"label":"Solar Input","value":"20W Monocrystalline panel"},{"label":"Charging","value":"Solar + AC dual charge"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    239999,
    478000,
    28,
    true,
    true,
    ''
  ),
  (
    'solarbreeze-12-table-fan',
    'CE-FAN-12',
    'SolarBreeze 12″ Table Fan',
    'Compact rechargeable desk and bedside airflow with integrated solar top.',
    'solar_fans',
    'Sized for home offices, dorms, and calm bedroom nights. The compact steel cage tilts smoothly and includes USB phone charging straight from the built-in battery bank.',
    '[{"label":"Blade Size","value":"12 inch compact"},{"label":"Battery Runtime","value":"Up to 14 hours"},{"label":"USB Output","value":"5V / 2A device charging"},{"label":"Noise Floor","value":"34 dB quiet mode"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    179999,
    199999,
    19,
    false,
    true,
    ''
  ),
  (
    'solarlink-30w-outdoor-router',
    'CE-RTR-30W',
    'SolarLink 30W Outdoor 4G Router',
    'Long-range IP66 weatherproof solar WiFi station for homes & sites.',
    'routers',
    'Built to stay online continuously without grid electricity. Ideal for compounds, farms, remote offices, and CCTV setups across Nigeria and Ghana using any 4G SIM card.',
    '[{"label":"Solar Panel","value":"30W high-yield array"},{"label":"Weather Rating","value":"IP66 sealed enclosure"},{"label":"SIM Support","value":"Dual-band 4G LTE unlocked"},{"label":"Coverage","value":"Up to 120m open range"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    549999,
    null,
    11,
    true,
    true,
    ''
  ),
  (
    'solarlink-60m-outdoor-router',
    'CE-RTR-60M',
    'SolarLink 60M Outdoor 4G Router',
    'Balanced range outdoor solar router with internal lithium reserve.',
    'routers',
    'Drop-in solar internet for residences, shops, and security gates. Delivers stable 4G WiFi through overcast days thanks to its oversized reserve pack and automatic wake scheduling.',
    '[{"label":"Coverage","value":"Up to 60m open range"},{"label":"Battery Reserve","value":"4-day rainy autonomy"},{"label":"Mounting","value":"Pole & wall bracket included"},{"label":"Connected Devices","value":"Up to 24 clients"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    193900,
    225000,
    24,
    false,
    true,
    ''
  ),
  (
    'solarlink-ep-sr300-wifi6',
    'CE-RTR-SR300',
    'SolarLink EP-SR300 WiFi 6 Router',
    'Next-gen solar 4G WiFi 6 throughput in a clean weather-sealed shell.',
    'routers',
    'Fast, low-latency connectivity powered directly by sunlight. Combines WiFi 6 multi-device efficiency with plug-and-play solar charging for modern remote workspaces.',
    '[{"label":"Wireless Standard","value":"WiFi 6 (802.11ax) + 4G"},{"label":"Weather Rating","value":"IP65 outdoor shell"},{"label":"Power Supply","value":"Integrated tilt solar panel"},{"label":"Peak Devices","value":"Up to 32 simultaneous"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    173000,
    null,
    31,
    true,
    true,
    ''
  ),
  (
    'solarbeat-fs132-speaker',
    'CE-SPK-FS132',
    'SolarBeat FS-132 Speaker',
    'Acoustic fabric wireless speaker topped with a recessed solar strip.',
    'speakers',
    'Warm, room-filling sound built to travel effortlessly from patio mornings to weekend trips. Top up directly from sunlight or USB-C whenever you need extra listening hours.',
    '[{"label":"Playback Time","value":"Up to 20 hours"},{"label":"Charging","value":"Solar panel + USB-C"},{"label":"Connectivity","value":"Bluetooth 5.3 + Aux"},{"label":"Build","value":"Woven fabric & aluminum"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    69999,
    84000,
    42,
    true,
    true,
    ''
  ),
  (
    'solarbeat-360-camping-speaker',
    'CE-SPK-360',
    'SolarBeat 360° Camping Speaker',
    'Pocketable omnidirectional sound with trickle solar charging.',
    'speakers',
    'Compact, water-resistant, and balanced across 360 degrees. Clip it to a backpack or rest it on a terrace table for effortless ambient audio day and night.',
    '[{"label":"Playback Time","value":"Up to 14 hours"},{"label":"Water Resistance","value":"IPX5 splash-resistant"},{"label":"Charging","value":"Integrated solar top + USB-C"},{"label":"Weight","value":"420g portable body"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    34999,
    null,
    55,
    false,
    true,
    ''
  ),
  (
    'lumicamp-power-bank-lamp',
    'CE-LMP-LC01',
    'LumiCamp Power Bank Lamp',
    'Warm frosted lantern with knurled dimmer & emergency phone charging.',
    'lighting',
    'Calm, glare-free illumination for evenings indoors or outdoors. Features stepless brass dimming, a folding steel carry handle, built-in solar cell, and USB backup charging for phones.',
    '[{"label":"Color Temperature","value":"2700K warm to 4500K neutral"},{"label":"Battery Runtime","value":"Up to 40 hours (low)"},{"label":"Power Bank","value":"10,000 mAh USB output"},{"label":"Charging","value":"Solar + USB-C fast charge"},{"label":"Warranty","value":"12 months"}]'::jsonb,
    32924,
    null,
    64,
    true,
    true,
    ''
  )
on conflict (sku) do nothing;

-- After creating your first staff user in Supabase Auth -> Users, grant admin access:
-- insert into public.staff_profiles (id, email, full_name, role)
-- values ('<AUTH_USER_UUID>', 'you@classyntenergy.com', 'Owner Name', 'admin');
