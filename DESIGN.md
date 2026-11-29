<!-- SEED: established with the user before implementation; re-run /impeccable document once there's code to capture the actual tokens and components. -->
---
name: FlashB
description: Asisten penjadwalan adaptif 1–7 hari dengan penanganan kegiatan mendadak.
---

# Design System: FlashB

## Overview

**Creative North Star: "The Familiar Week, Done Right"**

FlashB uses the calendar look the category already ships, executed to the polish of Notion Calendar and Google Calendar. The user picked this deliberately over two rounds of themed worlds: someone opening it between classes or after work should know where everything is at once, so familiarity is the main design decision, not a fallback. No themed world is layered on top, and no quirk is snuck in.

Density matches a real working calendar: a seven-day grid with hour rows, compact chips, and a sidebar for the targets that haven't been placed yet. The product's character comes from accuracy, not decoration. Free time is stated, deadlines are checked, and every automatic move is shown before it happens.

The one place the interface steps forward is the sudden-event flow. The red Kegiatan mendadak button is always visible, and its before/after preview is the screen worth designing hardest.

**Key Characteristics:**
- A white work area beside a cool grey sidebar, separated by hairline dividers rather than shadows.
- One blue primary, used for selection, today and primary actions.
- Event chips with soft rounded corners, tinted by kind of block.
- Red reserved for sudden events and deadlines at risk.
- Indonesian copy that names the action and the time, concretely.

## Colors

A restrained neutral system with one blue primary. The block-type tints and the red alert carry meaning, not decoration. Values come from the chosen category-standard sketch (provisional until implementation confirms them).

### Primary
- **Calendar Blue** (#2F6FEB): primary buttons (+ Tambah tugas, Terapkan jadwal baru), the today marker in the day header, selected nav item text, focus rings, and the task chip tint (#DCE7FD with #1F4FBF text).

### Secondary
- **Alert Red** (#E5484D): the Kegiatan mendadak button, sudden-event chips (tint #FDE2E3, text #B4232A), and the "deadline terancam" state. It never decorates.

### Tertiary
- **Moved Amber** (tint #FFF1C2, text #7A5A00): blocks displaced by a reschedule, in the preview and for a while after it's applied.

### Neutral
- **Ink** (#1F2328): primary text.
- **Slate** (#4B535C / #6B737C): secondary text, labels, inactive nav.
- **Mist Sidebar** (#F6F7F9): sidebar and footer strip ground.
- **Hairline** (#E3E6EA): dividers, card borders, grid lines (#F0F2F4 for hour rows).
- **Fixed Grey** (#EEF0F3): fixed-schedule chips (Jadwal Tetap).
- **Paper** (#FFFFFF): the work area.
- **Safe Green** [to be resolved during implementation]: the "semua deadline aman" indicator, always paired with its text.

### Named Rules
**The Red Means Interrupt Rule.** Red appears only for sudden events and deadlines at risk. A red element that isn't one of those is a bug.

**The Never Colour Alone Rule.** Every status colour (sudden, moved, safe, at risk) comes with a word or an icon. A chip's tint never carries its meaning by itself.

## Typography

**Body Font:** the platform's system UI stack (system-ui, -apple-system, "Segoe UI", Roboto, sans-serif), as in the chosen sketch. [A self-hosted UI face may replace it during implementation; to be resolved.]

**Character:** a workhorse UI voice. Hierarchy comes from weight and size steps, not from a display face.

### Hierarchy
- **Title** (600, about 18px): page and date-range titles ("30 Nov – 6 Des 2026").
- **Day numeral** (about 18px, weight to be resolved): the date in each day header. Today's sits in a blue circle.
- **Body** (400–500, 14px, line-height 1.4): nav, cards, the AI strip.
- **Chip** (500, 12.5px): event chip labels. Sudden chips use 600.
- **Label** (400–600, 11–12.5px): hour marks, card metadata (priority, duration, deadline), group headings.

### Named Rules
**The Tabular Time Rule.** Every time, duration and date uses tabular figures, so columns of times line up.

## Layout

The desktop app shell has a fixed left sidebar (260px) holding the brand, the main navigation and Daftar target, beside a main column. The main column stacks a top bar (about 64px) with the date range, the Hari ini / 7 hari toggle and the two primary actions, then the time grid, then an AI assistant strip (about 64px) with Lihat perubahan and Undo.

The grid has an hour-label column plus one column per day: seven in 7-hari mode, one in Hari ini mode. It snaps to whole 30-minute rows. Hour rows use the lightest hairline, and day columns stay unboxed.

Responsive behaviour on narrow screens, and exact spacing values, are [to be resolved during implementation]. Kegiatan mendadak must stay reachable at every width.

## Elevation & Depth

Flat by default. Depth comes from tonal layering (white work area, grey sidebar) and 1px hairlines, not shadows. Modals and popovers (the block detail popover, the Kegiatan mendadak modal, the task quick-add modal) are the only raised surfaces. Their shadow is [to be resolved during implementation] and must have a real offset and soft blur.

### Named Rules
**The Flat Until Summoned Rule.** Nothing at rest casts a shadow. Elevation means something was opened.

## Shapes

Soft and familiar. Event chips and nav items have gently rounded corners (6px on chips, 8px on nav items, buttons and cards in the sketch), and target cards about 10px. Today's day numeral sits in a full circle. No sharp-cornered or pill-shaped exceptions unless implementation shows they're needed.

## Do's and Don'ts

### Do:
- **Do** measure the build against Notion Calendar and Google Calendar: aligned grid, consistent spacing, clear hierarchy, polished states.
- **Do** keep Kegiatan mendadak visible at every width and on every dashboard view.
- **Do** show a displaced block twice in the reschedule preview: a dashed ghost at its old time and the amber chip at its new time.
- **Do** state each day's load and each task's deadline in plain text, with tabular figures.
- **Do** theme the browser surfaces (focus rings, selection, scrollbars) from Calendar Blue and the neutrals.

### Don't:
- **Don't** layer a themed world (boards, paper, stamps, departure boards) over the calendar. The user chose the category standard on purpose.
- **Don't** use red for anything other than sudden events and deadlines at risk.
- **Don't** let a status colour stand alone without a word or an icon.
- **Don't** add shadows to elements at rest.
