# FlashB

Asisten penjadwalan adaptif 1–7 hari (DPPL: Sistem Asisten Pribadi Penjadwalan Adaptif Berbasis AI). Mesin deterministik menghitung slot kosong, menjaga tanpa bentrok dan tanpa melewati deadline; AI gratis (Gemini → Groq) hanya memparse teks bebas dan menulis penjelasan.

## Menjalankan

1. `npm install`
2. Buat proyek di [Supabase](https://supabase.com) (free tier), lalu jalankan `supabase/migrations/0001_init.sql` di **SQL Editor**.
3. Salin `.env.example` menjadi `.env.local`, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API). Kunci `GEMINI_API_KEY` / `GROQ_API_KEY` opsional.
4. Di Supabase → Authentication → URL Configuration, tambahkan `http://localhost:3000/auth/callback` ke Redirect URLs (untuk tautan konfirmasi email).
5. `npm run dev`, buka http://localhost:3000.

Tanpa Supabase pun UI dashboard bisa dicoba di http://localhost:3000/dev-preview (data contoh, hanya mode dev).

## Struktur

- `src/lib/engine/` — Constraint Engine: slot kosong, skor urgensi, generate (EDF + ergonomi), Bump & Reflow, validasi.
- `src/lib/ai.ts` — AI Orchestrator dengan fallback Gemini → Groq → tanpa AI.
- `src/app/api/` — REST API sesuai DPPL §7.
- `src/app/login`, `src/app/(app)/dashboard` — halaman masuk/daftar dan dashboard.
- `scripts/engine-check.ts` — skenario uji TC-01 s/d TC-04 (`npx tsx scripts/engine-check.ts`).

## Status

Sudah: login/daftar (Supabase Auth), dashboard timeline 1/7 hari, tambah tugas, susun jadwal otomatis (pratinjau + terapkan), kegiatan mendadak (form cepat / ketik bebas, pratinjau sebelum-sesudah, deadline terancam + saran), aksi blok (selesai, kunci, keluarkan), Undo penyesuaian terakhir.

Belum: halaman Tugas, Rutinitas (input jadwal tetap), Riwayat, Pengaturan, Onboarding; "Minta opsi lain dari AI"; edit jam blok manual.
