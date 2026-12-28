-- =============================================================================
-- Molmitra — Phase 1 Initial Schema (Supabase PostgreSQL + Auth)
-- =============================================================================

-- Enable UUID extension if not already active
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. User Profiles (linked to auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    preferred_currency text not null default 'INR',
    theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. Products Catalog
-- -----------------------------------------------------------------------------
create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    brand text,
    category text not null,
    store_name text not null,
    canonical_url text not null unique,
    image_url text,
    current_price_inr numeric(12, 2) not null check (current_price_inr >= 0),
    is_demo_data boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products(category);
create index if not exists idx_products_store on public.products(store_name);

-- -----------------------------------------------------------------------------
-- 3. Price History
-- -----------------------------------------------------------------------------
create table if not exists public.price_history (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete cascade,
    price_inr numeric(12, 2) not null check (price_inr >= 0),
    recorded_at timestamptz not null default now(),
    is_demo_data boolean not null default false
);

create index if not exists idx_price_history_product_date
    on public.price_history(product_id, recorded_at desc);

-- -----------------------------------------------------------------------------
-- 4. Watchlists
-- -----------------------------------------------------------------------------
create table if not exists public.watchlists (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (user_id, product_id)
);

create index if not exists idx_watchlists_user on public.watchlists(user_id);

-- -----------------------------------------------------------------------------
-- 5. Price Alerts
-- -----------------------------------------------------------------------------
create table if not exists public.price_alerts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid not null references public.products(id) on delete cascade,
    target_price_inr numeric(12, 2) not null check (target_price_inr > 0),
    is_active boolean not null default true,
    last_triggered_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, product_id)
);

create index if not exists idx_price_alerts_user on public.price_alerts(user_id);

-- -----------------------------------------------------------------------------
-- 6. Notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    product_id uuid references public.products(id) on delete set null,
    title text not null,
    message text not null,
    is_read boolean not null default false,
    created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_unread
    on public.notifications(user_id, is_read, created_at desc);

-- -----------------------------------------------------------------------------
-- Updated_at trigger helper
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
    before update on public.profiles
    for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
    before update on public.products
    for each row execute function public.set_updated_at();

drop trigger if exists trg_price_alerts_updated_at on public.price_alerts;
create trigger trg_price_alerts_updated_at
    before update on public.price_alerts
    for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.price_history enable row level security;
alter table public.watchlists enable row level security;
alter table public.price_alerts enable row level security;
alter table public.notifications enable row level security;

-- Public read access for catalog & price history
create policy "Products are viewable by everyone"
    on public.products for select using (true);

create policy "Price history is viewable by everyone"
    on public.price_history for select using (true);

-- Profiles: users can view and update their own profile
create policy "Users can view own profile"
    on public.profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
    on public.profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
    on public.profiles for insert with check (auth.uid() = id);

-- Watchlists: user-scoped CRUD
create policy "Users can manage own watchlist"
    on public.watchlists for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- Price Alerts: user-scoped CRUD
create policy "Users can manage own price alerts"
    on public.price_alerts for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

-- Notifications: user-scoped select and update
create policy "Users can view own notifications"
    on public.notifications for select using (auth.uid() = user_id);

create policy "Users can update own notifications"
    on public.notifications for update using (auth.uid() = user_id);
