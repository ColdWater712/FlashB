-- FlashB: tabel langganan Web Push Notification & log pengiriman (anti-duplikat).

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  reminder_minutes integer not null default 10 check (reminder_minutes between 0 and 120),
  notify_on_start boolean not null default true,
  enabled boolean not null default true,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists idx_push_subscriptions_enabled on public.push_subscriptions (enabled) where enabled = true;

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_key text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, event_key)
);

create index if not exists idx_notification_deliveries_sent_at on public.notification_deliveries (sent_at);

alter table public.push_subscriptions enable row level security;
alter table public.notification_deliveries enable row level security;

create policy "push_subscriptions_own" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notification_deliveries_own" on public.notification_deliveries
  for select using (auth.uid() = user_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant select on table public.notification_deliveries to authenticated;
grant all on table public.push_subscriptions, public.notification_deliveries to service_role;
