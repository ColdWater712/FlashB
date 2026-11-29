-- FlashB: libur sekali untuk jadwal tetap.
-- Satu baris = satu kemunculan jadwal tetap pada tanggal tertentu yang dikosongkan
-- (mis. kuliah dibatalkan minggu ini). Minggu-minggu berikutnya tetap seperti biasa.

create table public.fixed_schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  fixed_schedule_id uuid not null references public.fixed_schedules (id) on delete cascade,
  date date not null, -- tanggal lokal (zona waktu pengguna) kemunculan yang dikosongkan
  created_at timestamptz not null default now(),
  unique (fixed_schedule_id, date)
);

create index on public.fixed_schedule_exceptions (user_id, date);

alter table public.fixed_schedule_exceptions enable row level security;

create policy "data sendiri" on public.fixed_schedule_exceptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.fixed_schedule_exceptions to authenticated;
