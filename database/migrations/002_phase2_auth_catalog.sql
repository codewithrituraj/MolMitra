-- =============================================================================
-- Molmitra — Phase 2 Migration: Auth Profiles, Stores, Listings, & Strict RLS
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Profiles: ensure auth.users link + auto-create profile on sign up
-- -----------------------------------------------------------------------------
alter table public.profiles
    add column if not exists email text;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, email, display_name)
    values (
        new.id,
        new.email,
        coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. Stores (catalogue, read-only to users)
-- -----------------------------------------------------------------------------
create table if not exists public.stores (
    id uuid primary key default gen_random_uuid(),
    name text not null unique,
    domain text not null unique,
    logo_url text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

drop trigger if exists trg_stores_updated_at on public.stores;
create trigger trg_stores_updated_at
    before update on public.stores
    for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Products (evolve Phase 1 table with Phase 2 catalogue columns)
-- -----------------------------------------------------------------------------
alter table public.products
    add column if not exists name text,
    add column if not exists normalized_name text,
    add column if not exists model_number text,
    add column if not exists variant text,
    add column if not exists specifications jsonb not null default '{}'::jsonb;

update public.products
set
    name = coalesce(name, title),
    normalized_name = coalesce(normalized_name, lower(trim(coalesce(name, title))))
where name is null or normalized_name is null;

create index if not exists idx_products_normalized_name on public.products(normalized_name);
create index if not exists idx_products_model_number on public.products(model_number);

-- -----------------------------------------------------------------------------
-- 4. Store Listings (links products <-> stores)
-- -----------------------------------------------------------------------------
create table if not exists public.store_listings (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete cascade,
    store_id uuid not null references public.stores(id) on delete cascade,
    product_url text not null unique,
    seller_name text,
    availability_status text not null default 'unknown'
        check (availability_status in ('in_stock', 'out_of_stock', 'limited', 'unknown')),
    source_type text not null default 'demo'
        check (source_type in ('demo', 'official_api', 'manual')),
    last_checked_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (product_id, store_id, product_url)
);

create index if not exists idx_store_listings_product on public.store_listings(product_id);
create index if not exists idx_store_listings_store on public.store_listings(store_id);

drop trigger if exists trg_store_listings_updated_at on public.store_listings;
create trigger trg_store_listings_updated_at
    before update on public.store_listings
    for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Price History (evolve with selling_price, mrp, shipping, effective_price)
-- -----------------------------------------------------------------------------
alter table public.price_history
    add column if not exists store_listing_id uuid references public.store_listings(id) on delete cascade,
    add column if not exists selling_price numeric(12, 2),
    add column if not exists mrp numeric(12, 2),
    add column if not exists shipping_cost numeric(12, 2) not null default 0,
    add column if not exists effective_price numeric(12, 2),
    add column if not exists currency text not null default 'INR',
    add column if not exists source_status text not null default 'demo';

update public.price_history
set
    selling_price = coalesce(selling_price, price_inr),
    effective_price = coalesce(effective_price, price_inr + coalesce(shipping_cost, 0))
where selling_price is null or effective_price is null;

create index if not exists idx_price_history_listing_date
    on public.price_history(store_listing_id, recorded_at desc);

-- -----------------------------------------------------------------------------
-- 6. Watchlist (standardize table name to public.watchlist)
-- -----------------------------------------------------------------------------
do $$
begin
    if exists (
        select 1 from information_schema.tables
        where table_schema = 'public' and table_name = 'watchlists'
    ) and not exists (
        select 1 from information_schema.tables
        where table_schema = 'public' and table_name = 'watchlist'
    ) then
        alter table public.watchlists rename to watchlist;
    end if;
end $$;

create table if not exists public.watchlist (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (user_id, product_id)
);

create index if not exists idx_watchlist_user on public.watchlist(user_id);

-- -----------------------------------------------------------------------------
-- 7. Price Alerts (target_price, notification_channel, is_active, last_triggered_at)
-- -----------------------------------------------------------------------------
alter table public.price_alerts
    add column if not exists target_price numeric(12, 2),
    add column if not exists notification_channel text not null default 'in_app'
        check (notification_channel in ('in_app', 'email', 'both'));

update public.price_alerts
set target_price = coalesce(target_price, target_price_inr)
where target_price is null;

-- -----------------------------------------------------------------------------
-- 8. Row-Level Security (RLS)
-- Catalogue tables: read-only to anon & authenticated.
-- User tables: strict owner-only access (auth.uid() = user_id / id).
-- -----------------------------------------------------------------------------
alter table public.stores enable row level security;
alter table public.store_listings enable row level security;
alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.profiles enable row level security;
alter table public.watchlist enable row level security;
alter table public.price_alerts enable row level security;
alter table public.notifications enable row level security;

-- Catalogue read-only policies (no insert/update/delete for anon or authenticated)
drop policy if exists "Stores are viewable by everyone" on public.stores;
create policy "Stores are viewable by everyone"
    on public.stores for select to anon, authenticated using (true);

drop policy if exists "Store listings are viewable by everyone" on public.store_listings;
create policy "Store listings are viewable by everyone"
    on public.store_listings for select to anon, authenticated using (true);

drop policy if exists "Products are viewable by everyone" on public.products;
create policy "Products are viewable by everyone"
    on public.products for select to anon, authenticated using (true);

drop policy if exists "Price history is viewable by everyone" on public.price_history;
create policy "Price history is viewable by everyone"
    on public.price_history for select to anon, authenticated using (true);

-- Watchlist owner-only policy
drop policy if exists "Users can manage own watchlist" on public.watchlist;
create policy "Users can manage own watchlist"
    on public.watchlist for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- Notifications: allow owner select, update, and delete
drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
    on public.notifications for delete to authenticated
    using (auth.uid() = user_id);
