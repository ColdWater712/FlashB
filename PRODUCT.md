# Product

<!-- impeccable:product-schema 1 -->

Source of truth for product scope: the DPPL `dppl_asisten_pribadi_ai.md` (v1.0, 29 Nov 2026, IEEE Std 1016). This file records the durable product facts drawn from it plus the user's confirmed answers.

## Platform

web

## Stack

Confirmed by the user: build exactly as the DPPL proposes.

- Frontend + backend: Next.js (App Router) + TypeScript + Tailwind CSS, Route Handlers as the API layer, deployable on Vercel.
- Calendar UI: FullCalendar, React Big Calendar, or a custom grid (open decision) that supports daily and weekly timelines, drag-and-drop and conflict highlighting.
- Database: PostgreSQL on Supabase (free tier), using `TIMESTAMPTZ` for every time value.
- Auth: Supabase Auth (multi-user with login, confirmed).
- AI: Google Gemini 2.5 Flash (AI Studio free tier) as primary; Groq (Llama 3.3 70B / 8B) or OpenRouter free models as fallback; a deterministic Earliest Deadline First engine when both are unavailable.
- The user must create the Supabase project and supply its keys plus the Gemini/Groq API keys.

## Users

Primary: university students (mahasiswa) and young professionals (pekerja) who live inside a fixed routine (classes, work hours, sleep, prayer, regular exercise) and also carry flexible tasks with durations, priorities and deadlines. Their recurring pain is the sudden event, such as a last-minute meeting with a lecturer or team, that breaks a week they already planned.

Each user has their own account and their own schedule. Interface language is Indonesian (inferred from the DPPL, whose labels and copy are all Indonesian; not separately confirmed).

## Product Purpose

FlashB is a personal assistant that plans the user's time from today up to 7 days ahead. The user enters fixed schedules and target tasks; the system builds a realistic timeline with breaks; when a sudden event arrives, one button inserts it, finds the displaced tasks and moves them to other free slots without breaking priorities or deadlines.

Success: every task lands before its deadline with zero overlapping blocks, sudden events get absorbed in a few clicks, and when that is impossible the user is told plainly and offered concrete options instead of having a deadline silently missed.

## Positioning

A hybrid engine. A deterministic constraint engine owns time arithmetic (free-slot discovery, zero-overlap, zero-missed-deadline), and the LLM is used only for what it is good at: parsing natural language, choosing ergonomic ordering (heavy work in focus hours), task chunking, and explaining changes. The defining mechanism is Bump & Reflow, which handles sudden events by direct fit, priority preemption (cascading shift) or an explicit infeasible warning. Every change is previewed as before vs after with an AI explanation, and can be undone. The app runs entirely on free tiers and never goes fully down, because it falls back from Gemini to Groq to local EDF.

## Operating Context

- Weekly rhythm: the user sets up the week (for example on Monday), then lives through it, marking blocks done and reacting to interruptions (for example on Tuesday).
- Core flow: routines and sleep/focus hours, then tasks, then AI-generated 1–7 day timeline, then the sudden-event button, conflict detection and reschedule, then diff review and apply, with a warning and solution options if a deadline is at risk.
- Routes: `/onboarding` (3 steps: sleep and focus hours, base routines, first 1–3 tasks), `/dashboard` (daily/weekly timeline, target sidebar, AI assistant panel, sticky Kegiatan Mendadak button), `/tasks`, `/routines`, `/history` (reschedule logs with rollback), `/settings` (AI mode, buffer time, AI connection test, reset week).
- Sudden-event modal: stage 1 input (quick form or free text parsed by AI, with an option to override fixed schedules); stage 2 before/after preview with deadline status and conflict-resolution actions.

## Capabilities and Constraints

- Functional requirements FR-01 to FR-07 from the DPPL: fixed schedules, tasks and targets, AI generation over 1–7 days, sudden-event input, dynamic rescheduling, deadline protection with infeasible warnings, preview and confirmation.
- Terminology: Jadwal Tetap (Fixed Schedule, never moved by the system), Tugas Fleksibel (Flexible Task), Kegiatan Mendadak (Sudden Event), Bump & Reflow, `DEADLINE_AT_RISK`.
- Priorities: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` (numeric values 1–4). Urgency score U = Wp·P + Wd/max(1,H_remaining) + Wr·(D_remaining/max(1,H_remaining)), with default weights Wp=10, Wd=50, Wr=20.
- Tasks may be splittable with a minimum chunk length. Blocks can be locked so reschedules never move them.
- Hard invariants, checked deterministically after every AI result: no two blocks overlap; every task's scheduled end is at or before its deadline. The system must never silently pass a deadline.
- Data model: users, fixed_schedules, tasks, sudden_events, schedule_blocks, reschedule_logs (with `changes_diff` JSONB for undo).
- API: `GET /api/schedule`, `POST /api/tasks`, `POST /api/schedule/generate`, `POST /api/events/sudden/preview`, `POST /api/events/sudden/confirm`, `POST /api/schedule/undo/:logId`.
- Free-tier engineering: structured JSON output, compact context (only the relevant 7-day range), multi-provider fallback, debounce on generate, buffer time between blocks (0/10/15/30 minutes).
- Timezone-aware (default `Asia/Jakarta`); default wake 06:00, sleep 23:00.
- Open decisions: calendar library; whether OpenRouter joins Groq as fallback.

## Brand Commitments

- Name: FlashB (chosen by the user on 29 Nov 2026, replacing the DPPL's proposed name "ChronosAI").
- The Kegiatan Mendadak button is the primary, always-visible action and is specified as high-contrast red-orange. In the diff preview the sudden block is orange/red, displaced blocks are yellow, and the deadline indicator is green (safe) or red (at risk). These are functional color semantics, not a full palette.
- Visual stance, chosen by the user (29 Nov 2026) after two direction rounds: the category standard, executed at full craft. Quality bar: Notion Calendar and Google Calendar. Future work should not smuggle an alternate "world" into the app without the user asking.
- Dark theme only (user decision, 29 Nov 2026). The login/sign-up page uses a real stock video (Mixkit, licence recorded in `public/media/SOURCES.md`).
- AI voice: short, concrete Indonesian explanations of what moved and why (for example, "Sudah dipindahkan ke Rabu 10:00, masih aman sebelum deadline Rabu 23:59").

## Evidence on Hand

- The DPPL document (`C:\Users\farre\Downloads\dppl_asisten_pribadi_ai.md`) with its diagrams, wireframe, page and button specs, and test cases TC-01 to TC-05.
- No users, testimonials, metrics, logo or brand assets exist yet. Do not fabricate them.

## Product Principles

1. Never lie about time. Deterministic validation has the final word over any AI suggestion, and an infeasible week is shown as infeasible.
2. Interruptions are normal. Absorbing a sudden event should take one button and one confirmation.
3. Show the change before it happens. Every automatic move is previewed, explained and reversible.
4. Respect the user's fixed life. Routines, sleep and locked blocks are boundaries the system works around, never through, unless the user says so.
5. Always available on free tiers. Degrade gracefully from Gemini to Groq to local EDF rather than failing.

## Accessibility & Inclusion

No product-specific requirement established beyond a sensible baseline (WCAG 2.2 AA). Status colors (sudden, displaced, deadline safe/at risk) must never be the only signal; pair them with text or icons.
