# Dokumentasi FlashB

Asisten penjadwalan adaptif 1–7 hari untuk mahasiswa dan pekerja muda. FlashB menyusun tugas ke slot kosong di sekitar jadwal tetap, dan saat ada **kegiatan mendadak** menggeser tugas yang tertabrak tanpa melewati deadline. Setiap perubahan dipratinjau dulu dan bisa dibatalkan.

Dokumen ini mencakup seluruh perjalanan proyek: dari rancangan awal (DPPL), keputusan yang diambil sepanjang jalan, cara kerja setiap bagian, tech stack, cara setup, sampai apa yang belum dibangun.

> Status per 29 November 2026, commit `4436f53` di `main`.

## Daftar isi

1. [Ringkasan](#1-ringkasan)
2. [Perjalanan rancangan](#2-perjalanan-rancangan)
3. [Tech stack](#3-tech-stack)
4. [Setup dan menjalankan](#4-setup-dan-menjalankan)
5. [Arsitektur](#5-arsitektur)
6. [Model data](#6-model-data)
7. [Mesin penjadwalan](#7-mesin-penjadwalan)
8. [Lapisan AI](#8-lapisan-ai)
9. [Fitur per halaman](#9-fitur-per-halaman)
10. [Referensi API dan server action](#10-referensi-api-dan-server-action)
11. [Sistem desain](#11-sistem-desain)
12. [Pengujian dan verifikasi](#12-pengujian-dan-verifikasi)
13. [Perbedaan dari DPPL](#13-perbedaan-dari-dppl)
14. [Yang belum dibangun](#14-yang-belum-dibangun)
15. [Pemecahan masalah](#15-pemecahan-masalah)

---

## 1. Ringkasan

| | |
| --- | --- |
| **Nama** | FlashB (DPPL mengusulkan "ChronosAI"; diganti atas keputusan pemilik proyek) |
| **Pengguna** | Mahasiswa dan pekerja muda dengan rutinitas tetap (kuliah, kerja, ibadah, olahraga) plus tugas fleksibel berdurasi dan berdeadline |
| **Masalah inti** | Minggu yang sudah tersusun rusak oleh kegiatan mendadak (rapat dosen, rapat tim) |
| **Mekanisme pembeda** | Mesin deterministik menghitung semua jam; AI hanya memahami teks bebas dan menjelaskan perubahan. Setiap pergeseran dipratinjau sebelum-sesudah dan bisa di-Undo |
| **Platform** | Web & PWA (desktop dan ponsel, dapat dipasang ke layar utama), bahasa Indonesia, tema gelap |
| **Akun** | Multi-pengguna dengan login (Supabase Auth), data tiap pengguna terisolasi oleh Row Level Security |
| **Repositori** | https://github.com/ColdWater712/FlashB |

Prinsip produk (dari `PRODUCT.md`):

1. **Jangan berbohong soal waktu.** Validasi deterministik selalu menang atas saran AI; minggu yang mustahil ditampilkan sebagai mustahil.
2. **Gangguan itu normal.** Menyerap kegiatan mendadak cukup satu tombol dan satu konfirmasi.
3. **Tunjukkan perubahan sebelum terjadi.** Setiap pergeseran otomatis dipratinjau, dijelaskan, dan bisa dibatalkan.
4. **Hormati hidup tetap pengguna.** Rutinitas, jam tidur, dan blok terkunci adalah batas yang tidak dilanggar.
5. **Selalu tersedia di free tier.** Gemini → Groq → tanpa AI, tidak pernah mati total.

---

## 2. Perjalanan rancangan

### 2.1 Titik awal: DPPL

Proyek berangkat dari dokumen **Deskripsi Perancangan Perangkat Lunak** (IEEE 1016) berjudul *Sistem Asisten Pribadi Penjadwalan Adaptif Berbasis AI*. Isinya: arsitektur hybrid (mesin deterministik + LLM gratis), kebutuhan fungsional FR-01 s/d FR-07, rumus skor urgensi, algoritma *Bump & Reflow*, ERD enam tabel, spesifikasi halaman dan tombol, enam endpoint REST, dan skenario uji TC-01 s/d TC-05.

### 2.2 Konteks produk (`PRODUCT.md`)

Lewat sesi `/impeccable init`, tiga hal yang tidak dijawab DPPL diputuskan:

| Pertanyaan | Keputusan |
| --- | --- |
| Pengguna utama | Mahasiswa **dan** pekerja muda |
| Stack | **Persis seperti DPPL**: Next.js + Supabase PostgreSQL + Gemini/Groq |
| Akun | **Multi-user dengan login** (Supabase Auth) |

### 2.3 Arah visual

Dua putaran pemilihan "dunia visual" dijalankan (papan magnet, lembar disposisi, lembar jawaban komputer, papan keberangkatan, rambu bandara, dan lainnya). Pemilik proyek memilih **standar kategori**: kalender yang familiar, dikerjakan sampai setara Notion Calendar dan Google Calendar, tanpa tema tambahan. Keputusan ini tercatat sebagai komitmen merek di `PRODUCT.md` dan menjadi dasar `DESIGN.md`.

Keputusan lanjutan:

- **Tema gelap saja** (tidak ada tema terang).
- **Halaman masuk/daftar memakai video stok nyata** (Mixkit, lihat `public/media/SOURCES.md`) dengan kartu demo penjadwalan ulang yang bisa diputar ulang.

### 2.4 Urutan pembangunan

| Commit | Isi |
| --- | --- |
| `f7b1074` | Fondasi: login/daftar, proteksi rute, skema database + RLS, mesin penjadwalan, dashboard, tambah tugas, susun jadwal otomatis, kegiatan mendadak, Undo |
| `3b9eef7` | Tema gelap, halaman login dengan video, halaman Rutinitas/Tugas/Riwayat/Pengaturan, ganti model Groq |
| `92a4203` | Onboarding 3 langkah; libur sekali untuk jadwal tetap (migrasi 0003) |
| `41854a8` | Kategori jadwal tetap, bawaan dan buatan sendiri (migrasi 0004) |
| `9d5d6cd` | Timetable mingguan seret-untuk-buat/pindah/ubah durasi; perbaikan peringatan prerender Next 16 |
| `d1f375f` | Sub-halaman nonaktifkan tanggal tertentu dengan kalender yang hanya bisa memilih hari jadwal itu |
| `0728c21` | Dokumentasi lengkap proyek (`docs/DOKUMENTASI.md`) |
| `0ff2c24` | Dukungan PWA (manifest, ikon PNG, service worker, halaman `/offline`, panduan pasang di Pengaturan) dan optimasi ponsel (bottom navigation bar, safe-area, default 1 hari, bottom sheet) |
| `4436f53` | Endpoint `GET /api/health` ringan untuk ping Supabase dan workflow GitHub Actions keep-alive tiap 3 hari |

Catatan penting dari perjalanan ini:

- **Penempatan ergonomis.** Versi pertama mesin menaruh tugas di slot kosong paling awal (EDF murni), hasilnya semua tugas menumpuk malam ini sampai 23:00. Mesin lalu diberi fungsi biaya ergonomis (lihat [§7.4](#74-memilih-slot-yang-nyaman)).
- **Model Groq.** `llama-3.3-70b-versatile` sudah tidak tersedia di akun Groq pemilik, diganti `openai/gpt-oss-120b`. Pengujian pertama salah memetakan "Selasa" ke tanggal; prompt lalu diberi kalender 8 hari ke depan.
- **Izin tabel.** Proyek Supabase baru tidak otomatis memberi akses Data API ke tabel baru, sehingga perlu migrasi 0002 (grants).
- **"Libur sekali" → "Nonaktif".** Tombol libur sekali di form diganti sub-halaman khusus dengan kalender, atas permintaan pemilik proyek.
- **Akses di ponsel & 24 jam gratis.** Pemilik proyek memilih jalur **PWA** agar FlashB bisa dipasang di layar utama HP dengan satu codebase, dipadukan dengan hosting Vercel (serverless bangun < 1 detik, tanpa cold start 30–60 detik seperti Render) dan ping keep-alive tiap 3 hari agar Supabase free tier tidak di-*pause*.

---

## 3. Tech stack

| Lapisan | Teknologi | Versi | Catatan |
| --- | --- | --- | --- |
| Framework | **Next.js** (App Router, Turbopack) | 16.4.6 | Cache Components aktif: data per-permintaan harus di dalam `<Suspense>`; middleware bernama **`proxy.ts`** |
| UI | **React** | 19.3.0 | Server Components, Server Actions, `useActionState`, `useTransition` |
| Bahasa | **TypeScript** | 5.9 | `strict` |
| Gaya | **Tailwind CSS** v4 | 4.3.3 | Token di `@theme` dalam `src/app/globals.css` |
| Database | **PostgreSQL** di **Supabase** (free tier) | – | Row Level Security di semua tabel; waktu disimpan `timestamptz` (UTC) |
| Auth | **Supabase Auth** (email + kata sandi) | `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.119.2 | Sesi di cookie, disegarkan oleh `proxy.ts` |
| Validasi | **Zod** | 4.6.7 | Semua body API dan input server action |
| AI utama | **Google Gemini** (`gemini-2.5-flash`, AI Studio free tier) | – | Opsional; dipanggil via REST |
| AI cadangan | **Groq** (`openai/gpt-oss-120b`) | – | Dipakai saat ini; `reasoning_effort: "low"` |
| Uji mesin | **tsx** (via `npx`) | – | `scripts/engine-check.ts` |
| Lint | ESLint 9 + `eslint-config-next` | 16.4.6 | Termasuk aturan React Compiler (purity, set-state-in-effect) |
| Hosting (rencana) | Vercel | – | Belum di-deploy |

Tidak ada library kalender pihak ketiga; grid Dashboard dan timetable Jadwal Tetap dibuat sendiri dengan CSS grid dan positioning absolut. Ikon digambar sendiri sebagai SVG (`src/components/icons.tsx`).

---

## 4. Setup dan menjalankan

### 4.1 Prasyarat

- Node.js 20 atau lebih baru (dikembangkan dengan Node 24) dan npm.
- Akun Supabase (gratis).
- Opsional: kunci API Groq dan/atau Gemini.

### 4.2 Langkah

```powershell
git clone https://github.com/ColdWater712/FlashB.git
```

```powershell
cd FlashB
```

```powershell
npm install
```

**Supabase**

1. Buat proyek baru di https://supabase.com/dashboard.
2. Buka **SQL Editor**, jalankan file migrasi **berurutan**:

   | File | Isi |
   | --- | --- |
   | `supabase/migrations/0001_init.sql` | Enam tabel inti, indeks, RLS, trigger profil |
   | `supabase/migrations/0002_grants.sql` | Izin tabel untuk role `authenticated` |
   | `supabase/migrations/0003_fixed_exceptions.sql` | Tabel tanggal nonaktif jadwal tetap |
   | `supabase/migrations/0004_categories.sql` | Tabel kategori, kategori bawaan, kolom `category_id` |

3. **Authentication → URL Configuration**: Site URL `http://localhost:3000`, tambahkan `http://localhost:3000/auth/callback` ke Redirect URLs.
4. Opsional saat pengujian: matikan **Confirm email** (Authentication → Sign In / Providers → Email), karena email konfirmasi free tier dibatasi beberapa per jam.

**Variabel lingkungan**

Salin `.env.example` menjadi `.env.local` lalu isi:

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | Project URL Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Ya | Publishable key (`sb_publishable_…`) atau anon key lama. **Jangan** pakai `service_role`/secret key |
| `GROQ_API_KEY` | Tidak | Dari https://console.groq.com/keys |
| `GEMINI_API_KEY` | Tidak | Dari https://aistudio.google.com/apikey |
| `GROQ_MODEL` | Tidak | Default `openai/gpt-oss-120b` |
| `GEMINI_MODEL` | Tidak | Default `gemini-2.5-flash` |

`.env.local` diabaikan git. Tanpa kunci AI, aplikasi tetap berjalan dengan ringkasan otomatis.

**Menjalankan**

```powershell
npm run dev
```

Buka http://localhost:3000. Tanpa sesi Anda diarahkan ke `/login`; setelah daftar, pengguna baru dibawa ke onboarding.

### 4.3 Perintah lain

| Perintah | Fungsi |
| --- | --- |
| `npm run build` | Build produksi (juga memeriksa tipe) |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Pemeriksaan tipe |
| `npx tsx scripts/engine-check.ts` | 14 skenario uji mesin penjadwalan |

### 4.4 Pratinjau tanpa Supabase (hanya `npm run dev`)

| URL | Isi |
| --- | --- |
| `/dev-preview` | Dashboard dengan data contoh; mesin berjalan di browser (susun jadwal, kegiatan mendadak, nonaktifkan tanggal) |
| `/dev-preview/onboarding` | Wizard onboarding |
| `/dev-preview/routines` | Halaman Jadwal Tetap (timetable, kategori) |
| `/dev-preview/nonaktif` | Sub-halaman nonaktifkan tanggal |

Halaman ini mengembalikan 404 di build produksi. Penyimpanan di pratinjau sengaja gagal (tidak ada sesi) dan perubahannya dikembalikan.

### 4.5 Deploy ke Vercel (siap dilakukan)

1. Impor repositori di Vercel, isi variabel lingkungan yang sama dengan `.env.local` (wajib: `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; opsional: `GROQ_API_KEY`, `GEMINI_API_KEY`, `GROQ_MODEL`, `GEMINI_MODEL`).
2. Tambahkan domain produksi (`https://<domain>/auth/callback`) ke Redirect URLs Supabase dan ganti Site URL ke `https://<domain>`.
3. Untuk menjaga Supabase free tier tetap aktif 24/7 (mencegah auto-pause setelah 7 hari tanpa aktivitas), buka GitHub repo → **Settings → Secrets and variables → Actions → tab Variables**, lalu tambahkan variabel `APP_URL` berisi `https://<domain>`. Workflow `.github/workflows/keep-alive.yml` akan otomatis memanggil `/api/health` setiap 3 hari sekali.
4. Rute `/dev-preview` otomatis 404 di produksi.
5. Setelah live di HTTPS, buka dari HP untuk memasang PWA: di Android (Chrome/Edge) buka **Pengaturan → Pasang FlashB di perangkat ini**; di iPhone (Safari) ketuk **Bagikan → Tambahkan ke Layar Utama**.

---

## 5. Arsitektur

### 5.1 Gambaran besar

```mermaid
flowchart LR
  B["Browser"] -->|cookie sesi| P["proxy.ts<br/>segarkan sesi, arahkan ke /login"]
  P --> RSC["Server Components<br/>halaman + Suspense"]
  P --> API["Route Handlers /api/*"]
  B -->|Server Actions| SA["actions.ts"]
  RSC --> DATA["lib/data.ts<br/>loadState"]
  API --> SVC["lib/services.ts"]
  SA --> SB
  SVC --> ENG["lib/engine<br/>mesin deterministik"]
  SVC --> AI["lib/ai.ts<br/>Gemini → Groq → null"]
  DATA --> SB[("Supabase Postgres<br/>RLS")]
  SVC --> SB
```

- **Semua jam dihitung di mesin** (`src/lib/engine`), fungsi murni tanpa I/O. Mesin yang sama dipakai di server dan di pratinjau browser.
- **AI tidak pernah menentukan jam.** AI hanya memparse teks bebas dan menulis penjelasan.
- **Server selalu menghitung ulang** sebelum menyimpan; klien tidak dipercaya untuk jam.

### 5.2 Struktur folder

```
src/
  proxy.ts                      Sesi Supabase + redirect (Next 16 "proxy" = middleware)
  app/
    layout.tsx, globals.css     Root layout, viewport/PWA metadata, safe-area & token tema gelap
    manifest.ts                 Web App Manifest (/manifest.webmanifest)
    offline/page.tsx            Halaman fallback saat perangkat offline
    page.tsx                    Redirect ke /dashboard
    login/                      Masuk/daftar (actions.ts, auth-form.tsx, showcase.tsx = video + demo)
    auth/callback/route.ts      Tukar kode konfirmasi email menjadi sesi
    onboarding/                 Wizard 3 langkah (actions.ts, wizard.tsx)
    (app)/dashboard/page.tsx    Dashboard (Suspense + loader)
    (app)/(pages)/              Halaman dengan AppShell
      layout.tsx                Sidebar + cek sesi
      actions.ts                Server actions: jadwal tetap, kategori, nonaktif, tugas, pengaturan
      routines/                 Jadwal Tetap (timetable, form, kategori)
        [id]/nonaktif/          Sub-halaman nonaktifkan tanggal
      tasks/  history/  settings/
    api/                        Route handlers REST (lihat §10, termasuk /api/health)
    dev-preview/                Pratinjau dengan data contoh (dev saja)
  components/
    app-shell.tsx               Sidebar desktop, drawer & bottom navigation bar ponsel
    pwa-register.tsx            Registrasi service worker & kartu pasang PWA di Pengaturan
    ui.tsx                      Button, Field, Modal (<dialog>), Drawer, Notice, Toast
    category-picker.tsx         Pilih/buat/kelola kategori
    dashboard/                  Dashboard, grid minggu, panel kegiatan mendadak, modal tugas, klien API
  lib/
    engine/core.ts              Interval, slot kosong, jadwal tetap, urgensi, ergonomi, validasi
    engine/schedule.ts          generateSchedule, planSudden
    services.ts                 Rencanakan + terapkan + Undo (akses database)
    data.ts                     Memuat keadaan dari Supabase
    ai.ts, explain.ts           Orkestrator AI, penjelasan & ringkasan
    time.ts                     Utilitas zona waktu tanpa dependensi
    types.ts                    Tipe domain
    supabase/server.ts          Klien Supabase server
    request-time.ts             Waktu sekarang setelah connection() (aturan Next 16)
.github/workflows/              keep-alive.yml (ping /api/health tiap 3 hari)
supabase/migrations/            0001–0004
scripts/engine-check.ts         Uji skenario mesin
docs/DOKUMENTASI.md             Dokumen ini
public/
  icons/                        Ikon PWA (192, 512, maskable-512, apple-touch-icon)
  media/                        Video login + SOURCES.md
  sw.js                         Service worker PWA (network-first navigasi + fallback /offline)
```

### 5.3 Autentikasi dan proteksi rute

1. `proxy.ts` berjalan di setiap permintaan (kecuali aset statis, `/manifest.webmanifest`, dan `/sw.js`), membuat klien Supabase dari cookie, memanggil `auth.getUser()` untuk menyegarkan sesi.
2. Tanpa pengguna dan bukan rute publik (`/login`, `/auth/*`, `/offline`, `/dev-preview` saat dev) → redirect ke `/login?next=…`.
3. Pengguna yang sudah masuk membuka `/login` → redirect ke `/dashboard`.
4. Bila Supabase belum dikonfigurasi, semua rute kecuali `/login` diarahkan ke `/login`, yang menampilkan petunjuk setup.
5. Halaman tetap memeriksa ulang sesi di server (proxy hanya pemeriksaan optimistis).

Pendaftaran menyimpan `name` di `user_metadata`; trigger database membuat baris `profiles` (dan kategori bawaan). Status onboarding disimpan di `user_metadata.onboarded`.

### 5.4 Aturan Next.js 16 yang dipatuhi

- **Cache Components / Partial Prerender** aktif: akses `cookies()`, `searchParams`, dan waktu sekarang hanya di dalam `<Suspense>`; halaman memakai pola *shell statis + loader dinamis*.
- **Waktu sekarang di server** diambil lewat `requestNow()` yang memanggil `await connection()` dulu, agar tidak dievaluasi saat prerender.
- **Middleware bernama `proxy.ts`** (fungsi `proxy`).
- Parameter rute dinamis dan `searchParams` berupa `Promise`.

---

## 6. Model data

Semua tabel punya `user_id` dan kebijakan RLS `auth.uid() = user_id` (profil memakai `id`). Role `anon` tidak diberi akses.

```mermaid
erDiagram
  PROFILES ||--o{ FIXED_SCHEDULES : memiliki
  PROFILES ||--o{ TASKS : memiliki
  PROFILES ||--o{ CATEGORIES : memiliki
  CATEGORIES ||--o{ FIXED_SCHEDULES : mengelompokkan
  FIXED_SCHEDULES ||--o{ FIXED_SCHEDULE_EXCEPTIONS : "nonaktif pada"
  TASKS ||--o{ SCHEDULE_BLOCKS : dijadwalkan
  SUDDEN_EVENTS ||--o| SCHEDULE_BLOCKS : menempati
  SUDDEN_EVENTS ||--o{ RESCHEDULE_LOGS : memicu
```

| Tabel | Kolom penting | Keterangan |
| --- | --- | --- |
| `profiles` | `name`, `timezone` (default `Asia/Jakarta`), `wake_time`, `sleep_time`, `peak_focus_period` (`MORNING`/`AFTERNOON`/`NIGHT`), `buffer_minutes` (0–60), `ai_mode` (`AUTO`/`GEMINI`/`OFFLINE`) | Dibuat trigger `handle_new_user` saat daftar |
| `fixed_schedules` | `title`, `day_of_week` (0 = Minggu), `start_time`, `end_time` (`HH:MM` lokal), `is_recurring`, `specific_date`, `is_active`, `category_id` | Rutin mingguan disimpan **satu baris per hari**. `end_time ≤ start_time` berarti melewati tengah malam |
| `fixed_schedule_exceptions` | `fixed_schedule_id`, `date` (tanggal lokal), unik per pasangan | Tanggal nonaktif; minggu lain tidak terpengaruh |
| `categories` | `name` (unik per pengguna), `color` (`#rrggbb`) | Lima bawaan: Kuliah, Kerja, Ibadah, Olahraga, Pribadi |
| `tasks` | `target_duration_minutes`, `remaining_minutes`, `priority` (`LOW`…`CRITICAL`), `deadline` (`timestamptz`), `is_splittable`, `min_chunk_minutes`, `status` (`PENDING`/`SCHEDULED`/`DONE`/`DEADLINE_AT_RISK`) | |
| `sudden_events` | `title`, `notes`, `start_time`, `end_time`, `override_fixed` | Maks. 24 jam |
| `schedule_blocks` | `task_id`, `sudden_event_id`, `block_type` (`TASK`/`SUDDEN`/`BREAK`), `start_time`, `end_time`, `is_locked`, `status` (`SCHEDULED`/`DONE`) | Yang tampil di kalender. Blok jadwal tetap **tidak** disimpan di sini, dihitung dari `fixed_schedules` |
| `reschedule_logs` | `kind` (`SUDDEN`/`GENERATE`), `ai_summary`, `changes_diff` (jsonb), `undone_at` | `changes_diff` berisi `before[]` (salinan blok sebelum diubah), `createdBlockIds[]`, `suddenEventId`, `moves[]` |

Fungsi dan trigger database:

- `handle_new_user()`: buat profil dan kategori bawaan saat pendaftaran.
- `seed_default_categories(uid)`: `security definer`, hak eksekusi dicabut dari `public/anon/authenticated` agar tidak bisa dipanggil untuk pengguna lain.
- Migrasi 0004 juga memasangkan jadwal tetap lama ke kategori berdasarkan judul ("Kuliah…" → Kuliah, "Shift…" → Kerja, "Sholat…" → Ibadah, "Olahraga/Gym/Lari…" → Olahraga).

---

## 7. Mesin penjadwalan

Kode: `src/lib/engine/core.ts` dan `src/lib/engine/schedule.ts`. Semua instan dalam milidetik UTC; konversi zona waktu di `src/lib/time.ts` (berbasis `Intl`, tanpa dependensi).

### 7.1 Slot kosong

```
slot kosong = jendela bangun (jam bangun → jam tidur, per hari)
            − kemunculan jadwal tetap (kecuali tanggal nonaktif; bagian yang ditimpa kegiatan mendadak "override" dihapus)
            − kegiatan mendadak
            − blok yang sudah ada (+ jeda istirahat setelah blok tugas)
```

- Waktu sekarang dibulatkan ke atas ke kelipatan **15 menit**.
- Jeda istirahat (`buffer_minutes`, default 15) ditambahkan **setelah** setiap blok tugas.

### 7.2 Skor urgensi (DPPL §4.1)

```
U = 10·P + 50 / max(1, H) + 20 · (D / max(1, H))
```

`P` = prioritas (Rendah 1, Sedang 2, Tinggi 3, Kritis 4), `H` = sisa jam ke deadline, `D` = sisa durasi (jam). Antrean diurutkan `U` menurun, lalu deadline terdekat.

### 7.3 Susun jadwal otomatis (FR-03)

1. Blok tugas yang **bisa diganti**: tipe `TASK`, tidak terkunci, berstatus `SCHEDULED`, mulai ≥ sekarang, di dalam rentang. Blok lain (terkunci, selesai, mendadak) dipertahankan.
2. Untuk tiap tugas belum selesai: kebutuhan = `remaining_minutes` − menit yang sudah ada di blok yang dipertahankan.
3. Cari penempatan sebelum `min(deadline, akhir rentang)`:
   - Tidak bisa dipecah → satu slot utuh.
   - Bisa dipecah → beberapa potongan ≥ durasi minimal, maks. 2 jam per potongan, tanpa menyisakan potongan terakhir yang terlalu pendek.
4. Tidak muat → peringatan `DEADLINE_AT_RISK` (deadline di dalam rentang) atau `OUTSIDE_RANGE` (deadline masih setelah rentang, bisa dijadwalkan nanti).
5. Validasi akhir; hasil dipratinjau lalu diterapkan dan dicatat di log (bisa Undo).

### 7.4 Memilih slot yang nyaman

Setiap kandidat (awal slot kosong, akhir slot kosong, dan setiap kelipatan 30 menit) diberi biaya; dipilih yang termurah.

| Faktor | Biaya |
| --- | --- |
| Beban tugas fleksibel di hari itu | `+1,5` per jam |
| Total hari itu melebihi 6 jam | `+6` |
| Hari dari sekarang | `+2,5` (Kritis), `+1,5` (Tinggi), `+0,8` (Sedang), `+0,4` (Rendah) per hari, agar tugas penting lebih awal |
| Mulai dalam 1 jam setelah bangun | `+1,5` |
| Selesai dalam 1 jam sebelum tidur | `+3` |
| Di dalam jam fokus (Pagi 08–12, Siang 13–17, Malam 19–22) | `−2` (Tinggi/Kritis) atau `−0,5` |
| Selesai < 3 jam sebelum deadline | `+2` |
| Tidak tepat di :00 atau :30 | `+0,3` |

Bila penempatan ergonomis gagal untuk tugas yang bisa dipecah, mesin kembali ke penempatan paling awal (EDF) sebagai jaring pengaman.

### 7.5 Kegiatan mendadak: Bump & Reflow (FR-04 s/d FR-06)

```mermaid
flowchart TD
  E["Kegiatan mendadak E"] --> F{"Bentrok jadwal tetap?"}
  F -- "ya, belum diizinkan" --> X["needsOverride: minta konfirmasi pengguna"]
  F -- "tidak / diizinkan" --> D["Blok tugas tak terkunci yang beririsan = tergeser"]
  D --> Q["Urutkan berdasarkan urgensi"]
  Q --> A{"Kasus A: ada slot kosong sebelum deadline?"}
  A -- ya --> MA["Pindah ke slot paling nyaman"]
  A -- tidak --> B{"Kasus B: ada tugas prioritas lebih rendah, deadline lebih longgar, sebelum deadline ini?"}
  B -- ya --> MB["Ambil slotnya; tugas itu masuk antrean (BUMPED)"]
  B -- tidak --> C["Kasus C: DEADLINE_AT_RISK + saran"]
  MA & MB & C --> V["Validasi: tanpa bentrok, tanpa lewat deadline"]
```

- Horizon pencarian: `max(akhir kegiatan + 1 hari, sekarang + 14 hari)`.
- Blok **terkunci** atau sesama kegiatan mendadak yang bertabrakan tidak digeser; dilaporkan sebagai konflik.
- Pengaman: maksimal 64 iterasi antrean.
- Saran Kasus C (deterministik): izinkan dipecah, perpendek sesi ke slot terpanjang yang ada, tunda tugas prioritas Rendah, geser jam tidur/bangun 30 menit.
- **Konfirmasi menghitung ulang di server**; bila masih ada deadline terancam, pengguna harus mencentang "Tetap terapkan" (`accept_risk`), lalu tugas itu dikeluarkan dari timeline dan ditandai `DEADLINE_AT_RISK`.

### 7.6 Validasi (post-validation guardrail)

Sebelum apa pun ditampilkan atau disimpan: tidak ada dua blok (termasuk jadwal tetap) yang tumpang tindih, dan setiap blok tugas selesai ≤ deadline tugasnya. Generate yang gagal validasi ditolak dengan pesan error.

### 7.7 Undo

Hanya **penyesuaian terakhir** yang belum dibatalkan yang bisa di-Undo, agar perubahan yang lebih baru tidak tertimpa. Undo menghapus blok yang dibuat, mengembalikan salinan `before[]`, menghapus kegiatan mendadaknya, lalu mengisi `undone_at`.

### 7.8 Aksi blok

| Aksi | Efek |
| --- | --- |
| Tandai selesai | Blok `DONE`; `remaining_minutes` dikurangi durasi blok; bila 0 → tugas `DONE` dan sisa blok terjadwalnya dihapus |
| Kunci / buka kunci | `is_locked`; blok terkunci tidak pernah digeser mesin |
| Keluarkan dari timeline | Blok dihapus, tugas kembali `PENDING` |

---

## 8. Lapisan AI

Kode: `src/lib/ai.ts`, `src/lib/explain.ts`, `src/app/api/events/sudden/parse/route.ts`.

| Mode (`profiles.ai_mode`) | Urutan |
| --- | --- |
| `AUTO` (default) | Gemini → Groq → tanpa AI |
| `GEMINI` | Gemini → tanpa AI |
| `OFFLINE` | Tanpa AI |

Penyedia tanpa kunci dilewati. Timeout tiap panggilan 9 detik; error (429, timeout, jaringan) diam-diam lanjut ke penyedia berikutnya.

Tugas AI:

1. **Ketik bebas → form** (`/api/events/sudden/parse`). Prompt menyertakan hari ini, jam sekarang, zona waktu, dan **kalender 8 hari ke depan** agar nama hari ("Selasa", "besok", "lusa") dipetakan dengan benar. Keluaran JSON `{title, date, start, end}` divalidasi Zod.
2. **Penjelasan perubahan** (pratinjau kegiatan mendadak). Data ringkas dikirim; AI menulis 1–2 kalimat. Tanpa AI dipakai ringkasan deterministik.
3. **Tes koneksi** (Pengaturan) menampilkan penyedia dan latensi.

Untuk Groq dipakai `openai/gpt-oss-120b` dengan `reasoning_effort: "low"`, `include_reasoning: false`, `max_completion_tokens: 800`, dan `response_format: json_object` untuk JSON.

---

## 9. Fitur per halaman

### 9.1 Masuk / daftar (`/login`, `/login?mode=daftar`)

- Form email + kata sandi (min. 8 karakter), pesan error diterjemahkan ke bahasa Indonesia, status konfirmasi email.
- Sisi kanan: video Mixkit diputar tanpa suara dan berulang, gradien gelap, kartu demo penjadwalan ulang yang berjalan otomatis (klik untuk putar ulang), tombol jeda video. Saat `prefers-reduced-motion`, video dijeda dan demo menampilkan keadaan akhir.
- Di ponsel video menjadi banner di atas form.

### 9.2 Onboarding (`/onboarding`)

Tampil sekali untuk pengguna baru (Dashboard mengarahkan ke sini bila `onboarded` belum ada).

1. **Jam tidur & fokus**: jam bangun/tidur (aktif minimal 8 jam) dan jam fokus.
2. **Rutinitas**: saran satu klik (Kuliah, Kerja, Sholat Jumat, Olahraga, otomatis berkategori) atau buat sendiri; bisa dilewati.
3. **Tugas pertama**: 1–3 tugas; tugas > 2 jam otomatis boleh dipecah.

"Buat jadwal pertama saya!" menyimpan semuanya dan langsung menyusun 7 hari ke depan. "Lewati untuk sekarang" memakai default (06:00–23:00).

### 9.3 Dashboard (`/dashboard`)

- **Grid 1 atau 7 hari** (`?start=YYYY-MM-DD&view=1|7`), jam dari bangun sampai tidur, garis waktu sekarang, jumlah jam kosong per hari ("Sudah lewat" untuk hari lampau). Di layar ponsel (`< 640 px`), tampilan otomatis memakai mode **1 hari** secara default (tetap bisa diganti ke 7 hari), dilengkapi sub-bar navigasi hari (`<`, `Hari ini`, `>`), tombol cepat `1H`/`7H`, dan `+ Tugas`.
- **Warna blok**: jadwal tetap abu-abu (dengan titik warna kategori), tugas biru, mendadak merah, baru dipindah kuning (36 jam setelah penyesuaian), selesai dicoret, nonaktif bergaris putus-putus.
- **Daftar target** di sidebar (di ponsel dibuka lewat tombol menu), diurutkan urgensi, dengan status Terjadwal / Belum dijadwalkan / Deadline terancam.
- **+ Tambah tugas**: modal judul, durasi, prioritas, deadline, boleh dipecah + durasi minimal, catatan.
- **Susun jadwal otomatis**: panel kanan dengan daftar usulan; usulan tampil bergaris putus-putus di grid sebelum diterapkan.
- **Kegiatan mendadak** (tombol merah, selalu terlihat): Form cepat atau Ketik bebas (AI) → Analisis dampak → pratinjau: blok lama sebagai bayangan, posisi baru kuning, status deadline, penjelasan, saran bila terancam → Terapkan.
- **Klik blok**: popover (tampil sebagai **bottom sheet** di ponsel) dengan aksi blok (§7.8); untuk jadwal tetap: kategori, **Nonaktifkan tanggal ini**, dan **Pilih tanggal lain di kalender**; untuk tanggal nonaktif: **Aktifkan lagi**.
- **Strip bawah**: ringkasan penyesuaian terakhir, **Lihat perubahan**, **Undo**. Di layar ponsel, navigasi antar halaman tersedia langsung lewat **bottom navigation bar** 5 tab (`Jadwal`, `Tugas`, `Tetap`, `Riwayat`, `Akun`).

### 9.4 Jadwal Tetap (`/routines`)

- **Timetable Senin–Minggu**:
  - Seret di kolom hari untuk membuat jadwal (snap 15 menit); seret ke samping untuk beberapa hari sekaligus. Form terbuka dengan hari dan jam sudah terisi.
  - Seret blok untuk memindah hari/jam (tersimpan langsung, dikembalikan bila gagal).
  - Tarik tepi bawah untuk mengubah durasi.
  - Klik blok untuk mengubah nama, kategori, hari, jam, atau menghapus.
  - Di layar sentuh: ketuk slot kosong untuk membuat blok 1 jam.
- **Kategori**: pilih di form atau buat baru di tempat (nama + 8 pilihan warna); kelola (ubah/hapus) di panel kanan.
- **Jam tidur & fokus**: disimpan ke profil.
- **Peringatan bentrok**: blok tugas 7 hari ke depan yang kini bertabrakan dengan jadwal tetap.
- **Tanggal tertentu**: jadwal tetap sekali (mis. ujian).
- **Tanggal nonaktif yang akan datang**: daftar dengan **Aktifkan lagi**.

### 9.5 Nonaktifkan tanggal (`/routines/[id]/nonaktif`)

- **Pilihan tercepat**: tanggal berikutnya jadwal ini, **minggu ini** bila harinya belum lewat (hari ini masih bisa bila jadwal belum mulai), selain itu **minggu depan**.
- **Kalender bulanan** (mulai Senin, hingga 6 bulan): hanya hari jadwal itu yang bisa dipilih; klik untuk menonaktifkan (biru), klik lagi untuk mengaktifkan.
- Daftar tanggal nonaktif dengan tombol **Aktifkan**.
- Tanggal nonaktif kosong di Dashboard dan dipakai mesin sebagai slot kosong.

### 9.6 Tugas (`/tasks`)

Tabel dengan filter (Semua, Belum dijadwalkan, Terjadwal, Selesai) dan sortir (Urgensi, Deadline, Prioritas) lewat URL. Ubah (sisa durasi ikut bergeser sebesar perubahan target), centang selesai (sisa slot dikosongkan), hapus (blok ikut terhapus). **Jadwalkan semua** membuka Dashboard dengan pratinjau susun jadwal.

### 9.7 Riwayat (`/history`)

Daftar penyesuaian (kegiatan mendadak / penyusunan otomatis) dengan ringkasan, detail sebelum → sesudah, filter tanggal, dan **Pulihkan** untuk yang terbaru.

### 9.8 Pengaturan (`/settings`)

Nama, zona waktu (WIB/WITA/WIT dan lainnya), jeda istirahat (0/10/15/30 menit), mode AI, **Tes koneksi AI**, kartu **Aplikasi di HP & perangkat** (tombol pasang PWA satu-klik di Android/Chrome/Edge, panduan pasang iOS Safari, atau status sudah terpasang), dan zona berbahaya **Reset jadwal minggu ini** (hapus blok tugas fleksibel tak terkunci 7 hari ke depan; jadwal tetap dan daftar tugas tetap ada).

---

## 10. Referensi API dan server action

### 10.1 Route handlers

Semua memerlukan sesi kecuali `GET /api/health` dan `GET /auth/callback`; balasan error berbentuk `{ "error": "…" }` dalam bahasa Indonesia.

| Method | Endpoint | Body / query | Balasan |
| --- | --- | --- | --- |
| `GET` | `/api/health` | – | `{ ok, supabase, rest?, auth?, ms, ts }` (`200` sehat, `503` tidak terkonfigurasi/down; `Cache-Control: no-store`; aman tanpa login) |
| `GET` | `/api/schedule` | `?start=YYYY-MM-DD&days=1..7` | `blocks`, `fixed` (kemunculan), `skipped`, `tasks` |
| `POST` | `/api/tasks` | `title`, `description`, `target_duration_minutes`, `priority`, `deadline` (ISO), `is_splittable`, `min_chunk_minutes` | `task` (201) |
| `POST` | `/api/schedule/generate` | `start_date`, `horizon_days` (1–7), `apply` | `result` (`removed`, `created`, `warnings`, `issues`), `summary`, `reschedule_log_id` bila `apply` |
| `POST` | `/api/events/sudden/preview` | `title`, `notes`, `start_time`, `end_time` (ISO), `override_fixed` | `plan`, `explanation` |
| `POST` | `/api/events/sudden/confirm` | `{ event, summary?, accept_risk }` | `reschedule_log_id`; 409 bila butuh override, gagal validasi, atau deadline terancam tanpa `accept_risk` |
| `POST` | `/api/events/sudden/parse` | `{ text }` | `title`, `date`, `start`, `end`, `provider`; 503 bila AI tidak tersedia |
| `PATCH` | `/api/blocks/:id` | `{ action: "done" \| "lock" \| "unlock" \| "remove" }` | `{ ok: true }` |
| `POST` | `/api/schedule/undo/:logId` | – | `{ ok: true }`; 409 bila bukan log terakhir |
| `POST` | `/api/ai/test` | – | `ok`, `provider`, `ms`, `message` |
| `GET` | `/auth/callback` | `?code=` | Redirect ke `/dashboard` atau `/login?error=konfirmasi` |

### 10.2 Server actions

| File | Action |
| --- | --- |
| `src/app/login/actions.ts` | `signIn`, `signUp`, `signOut` |
| `src/app/onboarding/actions.ts` | `completeOnboarding`, `skipOnboarding` |
| `src/app/(app)/(pages)/actions.ts` | `saveRoutine`, `toggleRoutine`, `deleteRoutine`, `saveRhythm`, `updateTask`, `setTaskDone`, `deleteTask`, `saveSettings`, `resetWeek`, `skipOccurrence`, `restoreOccurrence`, `createCategory`, `updateCategory`, `deleteCategory` |

Semua action memvalidasi input dengan Zod, memeriksa sesi, lalu memanggil `revalidatePath` untuk halaman terkait.

---

## 11. Sistem desain

Ringkasan dari `DESIGN.md` (masih **seed**, lihat [§14](#14-yang-belum-dibangun)):

- **North star**: "The Familiar Week, Done Right": kalender standar kategori pada tingkat Notion Calendar / Google Calendar.
- **Tema**: gelap saja. Kanvas `#101318`, sidebar `#0b0d11`, panel `#181c23`, garis `#272c35`, teks `#e9ecf1`.
- **Warna dengan arti**:
  - Biru `#4a8bff`: aksi utama, hari ini, pilihan.
  - Merah `#e5484d`: **hanya** kegiatan mendadak, deadline terancam, dan aksi destruktif.
  - Kuning: blok yang baru dipindah.
  - Hijau: deadline aman / terjadwal.
  - Warna kategori sengaja tidak memakai merah, kuning, hijau, atau biru utama.
- **Aturan**: warna status selalu disertai kata atau ikon; tidak ada bayangan pada elemen diam (hanya popover, modal, drawer, toast); angka waktu memakai tabular figures.
- **Huruf**: system UI stack.
- **Media**: satu-satunya fotografi adalah video di halaman masuk.

---

## 12. Pengujian dan verifikasi

### 12.1 Skenario mesin (`scripts/engine-check.ts`)

14 pemeriksaan, semuanya lulus pada commit terakhir:

| Skenario | Yang diuji |
| --- | --- |
| TC-01 | 5 tugas, 7 hari: semua terjadwal, tanpa bentrok, sebelum deadline |
| TC-02 | Kegiatan mendadak dengan slot kosong tersedia: pindah langsung, tidak bertabrakan |
| TC-03 | Selasa & Rabu penuh: Tugas A (Tinggi) mengambil slot Tugas B (Rendah), B tergeser ke Kamis |
| TC-04 | Overbooked: ditandai `DEADLINE_AT_RISK` dengan saran, tidak diam-diam melewati deadline |
| Jadwal tetap | Bentrok meminta konfirmasi; override menimpa tanpa bentrok |
| Tanggal nonaktif | Tanggal itu kosong, minggu berikutnya tetap ada, slotnya dipakai untuk tugas |

TC-05 (fallback saat Gemini 429) ditangani oleh rantai di `askAi` tetapi belum punya uji otomatis.

### 12.2 Pemeriksaan manual yang sudah dilakukan

- Type check, ESLint, dan `next build` bersih.
- Detector desain Impeccable tidak menemukan masalah.
- Alur di halaman pratinjau: susun jadwal, kegiatan mendadak, nonaktifkan/aktifkan tanggal, timetable (buat lintas hari, pindah, ubah durasi, rollback saat gagal), onboarding, kalender nonaktif, tampilan ponsel 390 px.
- Panggilan Groq nyata untuk parsing teks bebas (tiga kalimat uji).

**Belum diverifikasi** dengan sesi pengguna nyata: penyimpanan Supabase di halaman-halaman setelah login (diuji pemilik proyek secara manual).

---

## 13. Perbedaan dari DPPL

| DPPL | Implementasi | Alasan |
| --- | --- | --- |
| Nama ChronosAI | FlashB | Keputusan pemilik |
| Tabel `USERS` | `profiles` + Supabase Auth | Auth dikelola Supabase |
| Blok `FIXED` disimpan di `schedule_blocks` | Dihitung dari `fixed_schedules` saat dibutuhkan | Tidak perlu sinkronisasi saat rutinitas berubah |
| Blok `BREAK` (istirahat) | Jeda istirahat sebagai *buffer* setelah blok tugas; tidak ada blok BREAK | Lebih sederhana; jeda tetap dijamin |
| AI memilih slot paling ergonomis | Mesin deterministik dengan fungsi biaya ergonomis; AI hanya menjelaskan | Hemat kuota, hasil konsisten, tidak bergantung AI |
| `confirm` menerima `preview_token` / `proposed_blocks` | Server menghitung ulang dari data kegiatan | Klien tidak dipercaya untuk jam |
| Drag-and-drop di kalender Dashboard | Belum; drag ada di timetable Jadwal Tetap | Prioritas pemilik |
| Toggle aktif/nonaktif jadwal tetap | Nonaktif per tanggal lewat sub-halaman kalender | Permintaan pemilik |
| Tidak ada | Kategori jadwal tetap, tanggal nonaktif, onboarding dengan kategori, video login | Permintaan pemilik |
| Tidak ada | PWA (installable di HP, `/offline`), bottom navigation bar & mode 1 hari ponsel, `GET /api/health` + keep-alive | Kebutuhan pakai di HP & operasional 24/7 free tier |

---

## 14. Yang belum dibangun

### Dari DPPL

- **"Minta opsi lain dari AI"** di pratinjau kegiatan mendadak.
- **Tombol solusi konflik** (Pecah durasi tugas, Tunda tugas prioritas rendah, Gunakan jam cadangan). Saat ini saran berupa teks plus opsi "Tetap terapkan".
- **Edit waktu blok manual** di Dashboard (popover belum punya "Edit waktu"; belum bisa seret blok tugas).
- **Blok BREAK** eksplisit di timeline.
- **Debounce / rate limit** pada tombol dan endpoint AI.
- **Uji otomatis TC-05** (fallback AI saat 429).

### Akun dan keamanan

- Lupa kata sandi / reset, ganti email, hapus akun.
- Login dengan Google atau penyedia lain.

### Produk

- Kategori untuk **tugas** (saat ini hanya jadwal tetap).
- Tugas berulang (mingguan).
- Jadwal tetap "tanggal tertentu" belum tampil di timetable (hanya di daftar).
- Onboarding tidak bisa diulang dari Pengaturan.
- Notifikasi/pengingat; sinkronisasi atau impor/ekspor Google Calendar / ICS.
- Parsing teks bebas untuk **tugas** (saat ini hanya kegiatan mendadak).
- Seret di timetable pada layar sentuh (saat ini ketuk untuk membuat blok 1 jam).
- Rollback riwayat selain penyesuaian terakhir.
- Tema terang (sengaja tidak dibuat; tema gelap adalah keputusan pemilik).

### Teknis

- **Transaksi atomik**: menerapkan/membatalkan penyesuaian berupa beberapa panggilan Supabase berurutan; kegagalan di tengah bisa menyisakan perubahan setengah jadi. Rencana: pindahkan ke fungsi Postgres (RPC) dalam satu transaksi.
- **Uji otomatis** (unit/e2e) dan **CI**; saat ini hanya skrip skenario mesin.
- **Deploy** ke Vercel, konfigurasi URL produksi Supabase, dan isi variabel `APP_URL` di GitHub untuk mengaktifkan keep-alive.
- **Template email** Supabase berbahasa Indonesia.
- **DESIGN.md final**: masih seed; perlu `/impeccable document` (scan mode) untuk mengekstrak token nyata, plus finish review desain.
- Sinkronisasi data offline penuh & Web Push notification (fondasi PWA & halaman `/offline` sudah selesai).
- Internasionalisasi (saat ini bahasa Indonesia saja).

---

## 15. Pemecahan masalah

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| Login menampilkan "Supabase belum terhubung" | `.env.local` kosong atau server belum dijalankan ulang | Isi URL + publishable key, jalankan ulang `npm run dev` |
| Error 42501 / "permission denied" saat membaca tabel | Migrasi 0002 (grants) belum dijalankan | Jalankan `0002_grants.sql` |
| "Fitur tanggal nonaktif belum siap" | Migrasi 0003 belum dijalankan | Jalankan `0003_fixed_exceptions.sql` |
| Panel kategori menampilkan "Kategori belum aktif" | Migrasi 0004 belum dijalankan | Jalankan `0004_categories.sql`, muat ulang |
| Tautan konfirmasi email "invalid or has expired" | Tautan dipakai ulang / kedaluwarsa, atau redirect URL belum terdaftar | Tambahkan `/auth/callback` ke Redirect URLs; daftar/masuk lagi; atau matikan Confirm email saat uji |
| Email konfirmasi tidak datang | Batas email free tier Supabase | Tunggu, atau matikan Confirm email saat uji |
| "AI sedang tidak tersedia" di Ketik bebas | Tidak ada kunci AI, kuota habis, atau model tidak tersedia | Cek kunci di `.env.local`, tes di Pengaturan, atur `GROQ_MODEL` ke model yang ada di akun Groq |
| Next dev overlay: "encountered runtime data / Date.now() during prerendering" | Akses data per-permintaan di luar `<Suspense>` atau waktu dibaca sebelum `connection()` | Ikuti pola di §5.4; gunakan `requestNow()` |
| `EADDRINUSE :3000` | Server dev lama masih berjalan | Hentikan proses Node lama di port 3000 |
