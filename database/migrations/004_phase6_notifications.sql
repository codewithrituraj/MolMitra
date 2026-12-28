-- =============================================================================
-- Molmitra — Phase 6 Migration: Notification Preferences, Push, & Telegram
-- =============================================================================

-- 1. Alert arming state (prevents repeated firing until price rises > target)
alter table public.price_alerts
    add column if not exists armed boolean not null default true;

-- 2. User Notification Preferences (per-channel opt-in / easy unsubscribe)
create table if not exists public.notification_preferences (
    user_id uuid primary key references auth.users(id) on delete cascade,
    in_app_enabled boolean not null default true,
    email_enabled boolean not null default false,
    push_enabled boolean not null default false,
    telegram_enabled boolean not null default false,
    email_address text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

drop trigger if exists trg_notification_preferences_updated_at on public.notification_preferences;
create trigger trg_notification_preferences_updated_at
    before update on public.notification_preferences
    for each row execute function public.set_updated_at();

-- 3. Web Push Subscriptions
create table if not exists public.push_subscriptions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    endpoint text not null unique,
    p256dh text not null,
    auth text not null,
    user_agent text,
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user
    on public.push_subscriptions(user_id, is_active);

-- 4. Telegram Bot Links (one-time code verification)
create table if not exists public.telegram_links (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null unique references auth.users(id) on delete cascade,
    chat_id text,
    telegram_username text,
    verification_code text,
    code_expires_at timestamptz,
    is_linked boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

drop trigger if exists trg_telegram_links_updated_at on public.telegram_links;
create trigger trg_telegram_links_updated_at
    before update on public.telegram_links
    for each row execute function public.set_updated_at();

-- 5. Notification Delivery Ledger (tracks delivery status & retries)
create table if not exists public.notification_deliveries (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    alert_id uuid references public.price_alerts(id) on delete set null,
    notification_id uuid references public.notifications(id) on delete set null,
    channel text not null check (channel in ('in_app', 'email', 'push', 'telegram')),
    status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
    attempts integer not null default 0,
    last_error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_notification_deliveries_user
    on public.notification_deliveries(user_id, created_at desc);

drop trigger if exists trg_notification_deliveries_updated_at on public.notification_deliveries;
create trigger trg_notification_deliveries_updated_at
    before update on public.notification_deliveries
    for each row execute function public.set_updated_at();

-- 6. Row-Level Security (owner-only access)
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.telegram_links enable row level security;
alter table public.notification_deliveries enable row level security;

drop policy if exists "Users can manage own notification preferences" on public.notification_preferences;
create policy "Users can manage own notification preferences"
    on public.notification_preferences for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "Users can manage own push subscriptions" on public.push_subscriptions;
create policy "Users can manage own push subscriptions"
    on public.push_subscriptions for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "Users can manage own telegram link" on public.telegram_links;
create policy "Users can manage own telegram link"
    on public.telegram_links for all to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "Users can view own notification deliveries" on public.notification_deliveries;
create policy "Users can view own notification deliveries"
    on public.notification_deliveries for select to authenticated
    using (auth.uid() = user_id);
