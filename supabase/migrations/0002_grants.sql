-- FlashB: izin tabel untuk pengguna yang sudah masuk.
-- Proyek Supabase baru tidak lagi otomatis memberi akses Data API ke tabel baru.
-- Hanya role `authenticated` yang diberi akses; RLS (0001) tetap membatasi setiap baris ke pemiliknya.
-- Role `anon` (belum masuk) sengaja tidak diberi akses.

grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.fixed_schedules,
  public.tasks,
  public.sudden_events,
  public.schedule_blocks,
  public.reschedule_logs
to authenticated;
