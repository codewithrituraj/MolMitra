-- =============================================================================
-- Molmitra — Phase 3 Migration: Pending Listings, Admin Role, & Variant Safety
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Admin flag on profiles (only admins may edit shared catalogue)
-- -----------------------------------------------------------------------------
alter table public.profiles
    add column if not exists is_admin boolean not null default false;

-- -----------------------------------------------------------------------------
-- 2. Variant-safe uniqueness on products (never merge different variants)
-- -----------------------------------------------------------------------------
create unique index if not exists idx_products_variant_identity
    on public.products (
        coalesce(normalized_name, ''),
        coalesce(lower(brand), ''),
        coalesce(lower(model_number), ''),
        coalesce(lower(variant), '')
    );

-- -----------------------------------------------------------------------------
-- 3. Pending Listings (user URL submissions stay private until approved)
-- -----------------------------------------------------------------------------
create table if not exists public.pending_listings (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    product_url text not null,
    normalized_url text not null,
    store_name text not null,
    product_name text not null,
    brand text,
    model_number text,
    variant text,
    category text not null default 'Electronics',
    entered_price_inr numeric(12, 2) check (entered_price_inr is null or entered_price_inr >= 0),
    notes text,
    status text not null default 'pending'
        check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_pending_listings_user
    on public.pending_listings(user_id, created_at desc);

drop trigger if exists trg_pending_listings_updated_at on public.pending_listings;
create trigger trg_pending_listings_updated_at
    before update on public.pending_listings
    for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Row-Level Security on pending_listings
-- Regular users only see and manage their own pending submissions.
-- -----------------------------------------------------------------------------
alter table public.pending_listings enable row level security;

drop policy if exists "Users can view own pending listings" on public.pending_listings;
create policy "Users can view own pending listings"
    on public.pending_listings for select to authenticated
    using (auth.uid() = user_id);

drop policy if exists "Users can insert own pending listings" on public.pending_listings;
create policy "Users can insert own pending listings"
    on public.pending_listings for insert to authenticated
    with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Users can update own pending listings" on public.pending_listings;
create policy "Users can update own pending listings"
    on public.pending_listings for update to authenticated
    using (auth.uid() = user_id and status = 'pending')
    with check (auth.uid() = user_id and status = 'pending');

-- Admins may manage the shared catalogue (products, stores, store_listings)
drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products"
    on public.products for all to authenticated
    using (
        exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
    )
    with check (
        exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
    );
