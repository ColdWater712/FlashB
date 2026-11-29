-- FlashB: tambahkan kolom category_id pada tabel tasks agar tugas bisa dikelompokkan dengan kategori yang sama.

alter table public.tasks
  add column if not exists category_id uuid references public.categories (id) on delete set null;

create index if not exists idx_tasks_category on public.tasks (user_id, category_id);
