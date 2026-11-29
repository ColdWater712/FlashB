# FlashB

Asisten penjadwalan adaptif 1–7 hari (DPPL: Sistem Asisten Pribadi Penjadwalan Adaptif Berbasis AI). Mesin deterministik menghitung slot kosong, menjaga tanpa bentrok dan tanpa melewati deadline; AI gratis (Gemini → Groq) hanya memparse teks bebas dan menulis penjelasan.

Dokumentasi lengkap (perjalanan rancangan, arsitektur, model data, cara kerja mesin dan AI, fitur, API, setup, dan yang belum dibangun): **[docs/DOKUMENTASI.md](docs/DOKUMENTASI.md)**.

## Menjalankan

1. `npm install`
2. Buat proyek di [Supabase](https://supabase.com) (free tier), lalu jalankan semua file di `supabase/migrations/` secara berurutan (`0001_init.sql`, `0002_grants.sql`, `0003_fixed_exceptions.sql`, `0004_categories.sql`) di **SQL Editor**.
3. Salin `.env.example` menjadi `.env.local`, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API). Kunci `GEMINI_API_KEY` / `GROQ_API_KEY` opsional.
4. Di Supabase → Authentication → URL Configuration, tambahkan `http://localhost:3000/auth/callback` ke Redirect URLs (untuk tautan konfirmasi email).
5. `npm run dev`, buka http://localhost:3000.

Tanpa Supabase pun UI bisa dicoba di http://localhost:3000/dev-preview, /dev-preview/onboarding, /dev-preview/routines, dan /dev-preview/nonaktif (data contoh, hanya mode dev).

## Struktur

- `src/lib/engine/` — Constraint Engine: slot kosong, skor urgensi, generate (EDF + ergonomi), Bump & Reflow, validasi.
- `src/lib/ai.ts` — AI Orchestrator dengan fallback Gemini → Groq → tanpa AI.
- `src/app/api/` — REST API sesuai DPPL §7.
- `src/app/login`, `src/app/(app)/dashboard` — halaman masuk/daftar dan dashboard.
- `scripts/engine-check.ts` — skenario uji TC-01 s/d TC-04 (`npx tsx scripts/engine-check.ts`).

## Status

Sudah: login/daftar (Supabase Auth) dengan video latar dan demo interaktif, tema gelap, dashboard timeline 1/7 hari, tambah/ubah tugas, susun jadwal otomatis (pratinjau + terapkan), kegiatan mendadak (form cepat / ketik bebas via Groq, pratinjau sebelum-sesudah, deadline terancam + saran), aksi blok (selesai, kunci, keluarkan), Undo; halaman Jadwal Tetap (rutin mingguan/tanggal tertentu, jam tidur & fokus, peringatan bentrok, timetable seret-untuk-buat/pindah/ubah durasi; sub-halaman nonaktifkan tanggal (pilihan tercepat minggu ini/minggu depan + kalender yang hanya bisa memilih hari jadwal itu), juga dari popover blok di Dashboard; kategori bawaan Kuliah/Kerja/Ibadah/Olahraga/Pribadi plus kategori buatan sendiri dengan warna, tampil sebagai titik di kalender), Tugas (filter, sortir, ubah, selesai, hapus), Riwayat (detail perubahan, pulihkan, filter tanggal), Pengaturan (profil, zona waktu, jeda istirahat, mode AI, tes koneksi AI, reset minggu ini); Onboarding 3 langkah untuk pengguna baru (jam tidur & fokus, rutinitas, 1–3 tugas pertama, lalu jadwal 7 hari langsung disusun).

Belum: "Minta opsi lain dari AI"; edit jam blok manual (seret/geser).

Media: lihat `public/media/SOURCES.md` (video Mixkit, Mixkit Stock Video Free License).
