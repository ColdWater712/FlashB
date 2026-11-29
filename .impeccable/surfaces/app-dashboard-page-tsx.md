---
version: 1
slug: "app-dashboard-page-tsx"
primary_target: "app/dashboard/page.tsx"
related_targets: ["app/login/page.tsx"]
---

# Surface: Dashboard (`/dashboard`) and the login → dashboard flow

Mode: Operate.

Scope: login and register (Supabase Auth), then the main dashboard: daily/weekly timeline (1–7 days), the target list sidebar, the AI assistant strip, Tambah Tugas, and the always-visible Kegiatan Mendadak button with its two-stage modal.

Audience and job: students and young professionals checking what to do now and this week, adding tasks, and absorbing a sudden event in one button and one confirmation.

Constraints: Indonesian copy; status colours (sudden, displaced, deadline safe/at risk) always paired with text; zero-overlap and deadline invariants are shown, never hidden.

Unresolved: final UI face (system stack for now); calendar library vs custom grid (custom CSS grid in the chosen sketch).

## Direction contract

THESIS: The category standard, executed to Notion Calendar / Google Calendar craft. It refuses any themed "world": the clarity of a familiar week grid is the product, and the sudden-event flow is where FlashB earns attention.

OWN-WORLD: White ground with a cool grey sidebar (#F6F7F9) and 1px #E3E6EA dividers; ink #1F2328; one blue primary (#2F6FEB) for selection, today and primary actions. Soft rounded event chips (6px), tinted by type: fixed grey, task blue tint, sudden red tint, displaced amber tint. Red (#E5484D) is reserved for Kegiatan Mendadak and deadline-at-risk.

STORY: The visitor signs in, lands on this week, sees at a glance what is fixed, what is planned and how full each day is, then adds a task or hits Kegiatan Mendadak. They review a before/after preview with the AI's one-line reason, apply it, and can undo.

FIRST VIEWPORT: Left sidebar 260px: brand, nav (Dashboard, Tugas, Rutinitas, Riwayat, Pengaturan), then Daftar target as compact cards. Main: 64px top bar with the date range, Hari ini / 7 hari toggle, + Tambah tugas (primary blue) and Kegiatan mendadak (red); below, the 7-day grid with day headers (today as a blue circle) and hour rows; a 64px AI strip at the bottom with Lihat perubahan and Undo.

FORM: canon (the user's standing exit, chosen over two dealt hands); not on the grounded list; seed:eb613e2f8a06451e. Signature interaction: the reschedule preview, where a displaced block shows a dashed ghost at its old time and the amber chip at its new time.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
