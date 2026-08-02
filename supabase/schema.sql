-- Run this in the Supabase SQL editor (or via `supabase db push`)

-- ─────────────────────────────
-- Extensions
-- ─────────────────────────────
create extension if not exists "uuid-ossp";

-- ─────────────────────────────
-- Products (clocks & shoes share one table, distinguished by category)
-- ─────────────────────────────
create table if not exists products (
  id uuid primary key default uuid_generate_v4(),
  slug text unique not null,
  name text not null,
  category text not null check (category in ('clock', 'shoe')),
  description text,
  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'USD',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────
-- Variants (shoe size/color, clock band/finish, etc.)
-- ─────────────────────────────
create table if not exists product_variants (
  id uuid primary key default uuid_generate_v4(),
  product_id uuid not null references products(id) on delete cascade,
  label text not null,           -- e.g. "Size 9 / Black", "Steel Band"
  sku text unique not null,
  stock integer not null default 0 check (stock >= 0),
  price_cents_override integer,  -- null = use product.price_cents
  created_at timestamptz not null default now()
);

-- ─────────────────────────────
-- Customers (mirrors Supabase auth.users, extend as needed)
-- ─────────────────────────────
create table if not exists customers (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────
-- Orders
-- ─────────────────────────────
create table if not exists orders (
  id uuid primary key default uuid_generate_v4(),
  customer_id uuid references customers(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD',
  tilopay_transaction_id text,
  tilopay_order_number text unique,
  shipping_address jsonb,
  contact_email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─────────────────────────────
-- Order items
-- ─────────────────────────────
create table if not exists order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  variant_id uuid references product_variants(id),
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0)
);

-- ─────────────────────────────
-- Indexes
-- ─────────────────────────────
create index if not exists idx_products_category on products(category);
create index if not exists idx_variants_product on product_variants(product_id);
create index if not exists idx_orders_customer on orders(customer_id);
create index if not exists idx_orders_tilopay_order_number on orders(tilopay_order_number);
create index if not exists idx_order_items_order on order_items(order_id);

-- ─────────────────────────────
-- Row Level Security
-- ─────────────────────────────
alter table products enable row level security;
alter table product_variants enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

-- Public read access to active products/variants (storefront browsing)
create policy "Public can view active products"
  on products for select
  using (is_active = true);

create policy "Public can view variants of active products"
  on product_variants for select
  using (
    exists (
      select 1 from products
      where products.id = product_variants.product_id
      and products.is_active = true
    )
  );

-- Customers can only see/edit their own row
create policy "Customers can view own profile"
  on customers for select
  using (auth.uid() = id);

create policy "Customers can update own profile"
  on customers for update
  using (auth.uid() = id);

-- Orders: customers see only their own orders
create policy "Customers can view own orders"
  on orders for select
  using (auth.uid() = customer_id);

create policy "Customers can view own order items"
  on order_items for select
  using (
    exists (
      select 1 from orders
      where orders.id = order_items.order_id
      and orders.customer_id = auth.uid()
    )
  );

-- NOTE: inserts/updates to orders, order_items, and stock decrements are
-- performed server-side using the Supabase service role key (checkout API
-- route and Tilopay webhook handler), which bypasses RLS. Do not expose the
-- service role key to the client.

-- ─────────────────────────────
-- Seed data (sample clocks & shoes)
-- ─────────────────────────────
insert into products (slug, name, category, description, price_cents, image_url)
values
  ('classic-wall-clock', 'Classic Oak Wall Clock', 'clock', 'Solid oak frame, silent sweep movement.', 4500, null),
  ('minimalist-desk-clock', 'Minimalist Desk Clock', 'clock', 'Brushed steel, matte black face.', 3200, null),
  ('runner-street-sneaker', 'Runner Street Sneaker', 'shoe', 'Lightweight everyday trainer.', 6800, null),
  ('classic-leather-loafer', 'Classic Leather Loafer', 'shoe', 'Full-grain leather, hand-stitched sole.', 8900, null)
on conflict (slug) do nothing;
