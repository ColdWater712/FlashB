-- FlashB: skema awal (DPPL bab 5). Jalankan di Supabase SQL Editor atau `supabase db push`.
-- Semua waktu disimpan sebagai TIMESTAMPTZ (UTC); jadwal tetap disimpan sebagai jam lokal zona waktu pengguna.

create extension if not exists "pgcrypto";

-- PROFILES (tabel USERS di DPPL; identitas & email dikelola Supabase Auth)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  timezone text not null default 'Asia/Jakarta',
  wake_time text not null default '06:00' check (wake_time ~ '^\d{2}:\d{2}$'),
  sleep_time text not null default '23:00' check (sleep_time ~ '^\d{2}:\d{2}$'),
  peak_focus_period text not null default 'MORNING' check (peak_focus_period in ('MORNING', 'AFTERNOON', 'NIGHT')),
  buffer_minutes int not null default 15 check (buffer_minutes between 0 and 60),
  ai_mode text not null default 'AUTO' check (ai_mode in ('AUTO', 'GEMINI', 'OFFLINE')),
  created_at timestamptz not null default now()
);

create table public.fixed_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  day_of_week int check (day_of_week between 0 and 6), -- 0 = Minggu
  start_time text not null check (start_time ~ '^\d{2}:\d{2}$'),
  end_time text not null check (end_time ~ '^\d{2}:\d{2}$'),
  is_recurring boolean not null default true,
  specific_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((is_recurring and day_of_week is not null) or (not is_recurring and specific_date is not null))
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  target_duration_minutes int not null check (target_duration_minutes between 5 and 1440),
  remaining_minutes int not null check (remaining_minutes >= 0),
  priority text not null default 'MEDIUM' check (priority in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  deadline timestamptz not null,
  is_splittable boolean not null default false,
  min_chunk_minutes int not null default 30 check (min_chunk_minutes between 5 and 240),
  status text not null default 'PENDING' check (status in ('PENDING', 'SCHEDULED', 'DONE', 'DEADLINE_AT_RISK')),
  created_at timestamptz not null default now()
);

create table public.sudden_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  notes text not null default '',
  start_time timestamptz not null,
  end_time timestamptz not null,
  override_fixed boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  sudden_event_id uuid references public.sudden_events (id) on delete cascade,
  block_type text not null check (block_type in ('TASK', 'SUDDEN', 'BREAK')),
  title text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  is_locked boolean not null default false,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'DONE')),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table public.reschedule_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trigger_event_id uuid references public.sudden_events (id) on delete set null,
  kind text not null default 'SUDDEN' check (kind in ('SUDDEN', 'GENERATE')),
  ai_summary text not null default '',
  changes_diff jsonb not null default '{}'::jsonb,
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

create index on public.fixed_schedules (user_id);
create index on public.tasks (user_id, status);
create index on public.sudden_events (user_id, start_time);
create index on public.schedule_blocks (user_id, start_time);
create index on public.reschedule_logs (user_id, created_at desc);

-- Row Level Security: setiap pengguna hanya melihat datanya sendiri.
alter table public.profiles enable row level security;
alter table public.fixed_schedules enable row level security;
alter table public.tasks enable row level security;
alter table public.sudden_events enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.reschedule_logs enable row level security;

create policy "profil sendiri" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

do $$
declare t text;
begin
  foreach t in array array['fixed_schedules', 'tasks', 'sudden_events', 'schedule_blocks', 'reschedule_logs'] loop
    execute format(
      'create policy "data sendiri" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Buat profil otomatis saat pengguna mendaftar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
