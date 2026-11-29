-- FlashB: kategori untuk jadwal tetap (bawaan + buatan pengguna).

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index on public.categories (user_id);

alter table public.categories enable row level security;

create policy "data sendiri" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.categories to authenticated;

-- Jadwal tetap boleh punya satu kategori. Menghapus kategori membuat jadwalnya "tanpa kategori".
alter table public.fixed_schedules
  add column category_id uuid references public.categories (id) on delete set null;

-- Kategori bawaan.
create or replace function public.seed_default_categories(uid uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.categories (user_id, name, color) values
    (uid, 'Kuliah', '#7c8cff'),
    (uid, 'Kerja', '#3cbfae'),
    (uid, 'Ibadah', '#9d8cff'),
    (uid, 'Olahraga', '#a3c95a'),
    (uid, 'Pribadi', '#e879b9')
  on conflict (user_id, name) do nothing;
$$;

-- Hanya dipanggil dari trigger/migrasi; jangan bisa dipanggil lewat API untuk pengguna lain.
revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- Pengguna lama mendapat kategori bawaan sekarang.
select public.seed_default_categories(id) from auth.users;

-- Pengguna baru mendapat kategori bawaan saat mendaftar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  perform public.seed_default_categories(new.id);
  return new;
end $$;

-- Pasangkan jadwal tetap yang sudah ada dengan kategori yang namanya cocok (mis. "Kuliah RPL" → Kuliah).
update public.fixed_schedules f
set category_id = c.id
from public.categories c
where f.category_id is null
  and c.user_id = f.user_id
  and (
    (c.name = 'Kuliah' and f.title ilike 'kuliah%') or
    (c.name = 'Kerja' and (f.title ilike 'kerja%' or f.title ilike 'shift%')) or
    (c.name = 'Ibadah' and (f.title ilike 'sholat%' or f.title ilike 'shalat%' or f.title ilike 'ibadah%' or f.title ilike 'misa%')) or
    (c.name = 'Olahraga' and (f.title ilike 'olahraga%' or f.title ilike 'gym%' or f.title ilike 'lari%'))
  );
