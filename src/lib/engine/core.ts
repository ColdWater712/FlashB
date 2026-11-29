/**
 * Deterministic Constraint Engine (DPPL §2.1, §4).
 * Semua aritmetika waktu ada di sini; AI tidak pernah menentukan jam.
 */
import { PRIORITY_VALUE, type FixedOccurrence, type FixedSchedule, type FixedSkip, type Profile, type ScheduleBlock, type SuddenEvent, type Task } from "@/lib/types";
import { addDays, DAY, dayOfWeek, HOUR, localDate, localMinutes, MINUTE, parseHM, zonedToUtc } from "@/lib/time";

export interface Interval {
  start: number;
  end: number;
}

export const SLOT_STEP = 15 * MINUTE;
export const MAX_CHUNK = 120 * MINUTE;

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && a.end > b.start;

export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

/** free − busy */
export function subtract(free: Interval[], busy: Interval[]): Interval[] {
  const b = mergeIntervals(busy);
  const out: Interval[] = [];
  for (const f of free) {
    let cursor = f.start;
    for (const x of b) {
      if (x.end <= cursor || x.start >= f.end) continue;
      if (x.start > cursor) out.push({ start: cursor, end: x.start });
      cursor = Math.max(cursor, x.end);
      if (cursor >= f.end) break;
    }
    if (cursor < f.end) out.push({ start: cursor, end: f.end });
  }
  return out;
}

export const ceilToStep = (ms: number) => Math.ceil(ms / SLOT_STEP) * SLOT_STEP;

/** Daftar tanggal lokal yang menyentuh rentang [start, end). */
export function datesBetween(start: number, end: number, tz: string) {
  const dates: string[] = [];
  let d = addDays(localDate(start, tz), -1); // jendela tidur bisa melewati tengah malam
  const last = localDate(end, tz);
  while (d <= last) {
    dates.push(d);
    d = addDays(d, 1);
  }
  return dates;
}

/** Jendela bangun (jam bangun → jam tidur) per hari. */
export function awakeWindows(profile: Profile, start: number, end: number): Interval[] {
  const wake = parseHM(profile.wake_time);
  let sleep = parseHM(profile.sleep_time);
  if (sleep <= wake) sleep += 1440;
  return datesBetween(start, end, profile.timezone)
    .map((date) => ({ start: zonedToUtc(date, wake, profile.timezone), end: zonedToUtc(date, sleep, profile.timezone) }))
    .map((w) => ({ start: Math.max(w.start, start), end: Math.min(w.end, end) }))
    .filter((w) => w.end > w.start);
}

/** Kunci libur sekali: "<fixedId>|<YYYY-MM-DD>". */
export const skipKey = (fixedId: string, date: string) => `${fixedId}|${date}`;

export function skipSet(skips: Pick<FixedSkip, "fixed_schedule_id" | "date">[] = []) {
  return new Set(skips.map((x) => skipKey(x.fixed_schedule_id, x.date)));
}

/** Semua kemunculan jadwal tetap pada rentang, ditandai apakah dikosongkan sekali (libur). */
function occurrencesRaw(fixed: FixedSchedule[], start: number, end: number, tz: string, skips: Set<string>) {
  const out: (FixedOccurrence & { skipped: boolean })[] = [];
  for (const date of datesBetween(start, end, tz)) {
    const dow = dayOfWeek(date);
    for (const f of fixed) {
      if (!f.is_active) continue;
      const applies = f.is_recurring ? f.day_of_week === dow : f.specific_date === date;
      if (!applies) continue;
      const s = parseHM(f.start_time);
      let e = parseHM(f.end_time);
      if (e <= s) e += 1440;
      const occ = { start: zonedToUtc(date, s, tz), end: zonedToUtc(date, e, tz) };
      if (occ.end <= start || occ.start >= end) continue;
      out.push({ fixedId: f.id, title: f.title, date, categoryId: f.category_id ?? null, ...occ, skipped: skips.has(skipKey(f.id, date)) });
    }
  }
  return out;
}

/**
 * Kemunculan jadwal tetap pada rentang. Kemunculan yang diliburkan sekali dilewati,
 * dan bagian yang ditimpa kegiatan mendadak dengan override_fixed = true dihapus.
 */
export function fixedOccurrences(
  fixed: FixedSchedule[],
  sudden: Pick<SuddenEvent, "start_time" | "end_time" | "override_fixed">[],
  start: number,
  end: number,
  tz: string,
  skips: Pick<FixedSkip, "fixed_schedule_id" | "date">[] = [],
): FixedOccurrence[] {
  const overrides = sudden.filter((s) => s.override_fixed).map(toInterval);
  const out: FixedOccurrence[] = [];
  for (const o of occurrencesRaw(fixed, start, end, tz, skipSet(skips))) {
    if (o.skipped) continue;
    for (const piece of subtract([o], overrides)) {
      out.push({ fixedId: o.fixedId, title: o.title, date: o.date, categoryId: o.categoryId, start: piece.start, end: piece.end });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Kemunculan yang diliburkan sekali (untuk ditampilkan sebagai "libur" dan bisa dikembalikan). */
export function skippedOccurrences(
  fixed: FixedSchedule[],
  start: number,
  end: number,
  tz: string,
  skips: Pick<FixedSkip, "fixed_schedule_id" | "date">[],
): FixedOccurrence[] {
  return occurrencesRaw(fixed, start, end, tz, skipSet(skips))
    .filter((o) => o.skipped)
    .map(({ fixedId, title, date, categoryId, start, end }) => ({ fixedId, title, date, categoryId, start, end }))
    .sort((a, b) => a.start - b.start);
}

export function toInterval(x: { start_time: string; end_time: string }): Interval {
  return { start: Date.parse(x.start_time), end: Date.parse(x.end_time) };
}

/** Skor urgensi U (DPPL §4.1): W_p·P + W_d / max(1, H) + W_r · D / max(1, H). */
export function urgency(task: Pick<Task, "priority" | "deadline">, remainingMinutes: number, now: number) {
  const hoursLeft = Math.max(1, (Date.parse(task.deadline) - now) / HOUR);
  const durationHours = remainingMinutes / 60;
  return 10 * PRIORITY_VALUE[task.priority] + 50 / hoursLeft + 20 * (durationHours / hoursLeft);
}

export function byUrgency<T extends { task: Task; minutes: number }>(now: number) {
  return (a: T, b: T) =>
    urgency(b.task, b.minutes, now) - urgency(a.task, a.minutes, now) || Date.parse(a.task.deadline) - Date.parse(b.task.deadline);
}

/** Konteks ergonomi: dipakai untuk memilih slot yang paling nyaman, bukan sekadar yang paling awal. */
export interface FitContext {
  now: number;
  tz: string;
  wakeMin: number;
  sleepMin: number;
  focus: Profile["peak_focus_period"];
  priority: Task["priority"];
  deadline: number;
  /** Menit kerja fleksibel yang sudah ada per tanggal lokal. */
  dayLoad: Map<string, number>;
}

const FOCUS_WINDOW: Record<Profile["peak_focus_period"], [number, number]> = {
  MORNING: [8 * 60, 12 * 60],
  AFTERNOON: [13 * 60, 17 * 60],
  NIGHT: [19 * 60, 22 * 60],
};
const EARLINESS: Record<Task["priority"], number> = { CRITICAL: 2.5, HIGH: 1.5, MEDIUM: 0.8, LOW: 0.4 };

export function fitContext(profile: Profile, now: number, task: Pick<Task, "priority" | "deadline">, dayLoad: Map<string, number>): FitContext {
  const wakeMin = parseHM(profile.wake_time);
  let sleepMin = parseHM(profile.sleep_time);
  if (sleepMin <= wakeMin) sleepMin += 1440;
  return { now, tz: profile.timezone, wakeMin, sleepMin, focus: profile.peak_focus_period, priority: task.priority, deadline: Date.parse(task.deadline), dayLoad };
}

/** Biaya sebuah slot: makin kecil makin nyaman. Heuristik deterministik (DPPL §4.2 Kasus A). */
function slotCost(start: number, len: number, ctx: FitContext) {
  const date = localDate(start, ctx.tz);
  const lm = localMinutes(start, ctx.tz);
  const endM = lm + len / MINUTE;
  const load = ctx.dayLoad.get(date) ?? 0;
  let c = (load / 60) * 1.5; // ratakan beban antar hari
  if (load + len / MINUTE > 6 * 60) c += 6; // lebih dari 6 jam kerja fleksibel sehari
  c += ((start - ctx.now) / DAY) * EARLINESS[ctx.priority]; // tugas penting lebih awal
  if (lm < ctx.wakeMin + 60) c += 1.5; // baru bangun
  if (endM > ctx.sleepMin - 60) c += 3; // mepet jam tidur
  const [fs, fe] = FOCUS_WINDOW[ctx.focus];
  if (lm >= fs && endM <= fe) c -= ctx.priority === "HIGH" || ctx.priority === "CRITICAL" ? 2 : 0.5;
  if ((ctx.deadline - (start + len)) / HOUR < 3) c += 2; // jangan mepet deadline
  if (lm % 30 !== 0) c += 0.3;
  return c;
}

function bestSlot(usable: Interval[], len: number, ctx: FitContext): Interval | null {
  let best: Interval | null = null;
  let bestCost = Infinity;
  for (const f of usable) {
    if (f.end - f.start < len) continue;
    const starts = new Set<number>([f.start, f.end - len]);
    for (let t = Math.ceil(f.start / (30 * MINUTE)) * 30 * MINUTE; t + len <= f.end; t += 30 * MINUTE) starts.add(t);
    for (const t of starts) {
      const cost = slotCost(t, len, ctx);
      if (cost < bestCost) {
        bestCost = cost;
        best = { start: t, end: t + len };
      }
    }
  }
  return best;
}

/**
 * Cari penempatan untuk `minutes` di dalam `free` sebelum `limit`.
 * Dengan `ctx`: slot paling ergonomis. Tanpa `ctx` (atau bila gagal): slot paling awal (EDF murni).
 * Tidak bisa dipecah → satu slot utuh. Bisa dipecah → beberapa potongan ≥ minChunk (≤ 2 jam).
 */
export function findFit(
  free: Interval[],
  minutes: number,
  limit: number,
  splittable: boolean,
  minChunkMinutes: number,
  bufferMs: number,
  ctx?: FitContext,
): Interval[] | null {
  const need = minutes * MINUTE;
  const usable = free.map((f) => ({ start: f.start, end: Math.min(f.end, limit) })).filter((f) => f.end > f.start);
  if (ctx) {
    if (!splittable) {
      const s = bestSlot(usable, need, ctx);
      return s ? [s] : null;
    }
    const minChunk = Math.min(need, minChunkMinutes * MINUTE);
    const load = new Map(ctx.dayLoad);
    const local = { ...ctx, dayLoad: load };
    let pool = usable;
    const out: Interval[] = [];
    let left = need;
    while (left > 0) {
      let placed: Interval | null = null;
      for (let len = Math.min(left, MAX_CHUNK); len >= Math.min(minChunk, left); len -= 15 * MINUTE) {
        if (left - len > 0 && left - len < minChunk) continue;
        placed = bestSlot(pool, len, local);
        if (placed) break;
      }
      if (!placed) break;
      out.push(placed);
      left -= placed.end - placed.start;
      pool = carve(pool, [placed], bufferMs);
      const d = localDate(placed.start, ctx.tz);
      load.set(d, (load.get(d) ?? 0) + (placed.end - placed.start) / MINUTE);
    }
    if (left <= 0) return out.sort((a, b) => a.start - b.start);
  }
  if (!splittable) {
    const slot = usable.find((f) => f.end - f.start >= need);
    return slot ? [{ start: slot.start, end: slot.start + need }] : null;
  }
  const minChunk = Math.min(need, minChunkMinutes * MINUTE);
  const out: Interval[] = [];
  let left = need;
  for (const f of usable) {
    let cursor = f.start;
    while (left > 0) {
      const room = f.end - cursor;
      let len = Math.min(room, left, MAX_CHUNK);
      // jangan sisakan potongan terakhir yang lebih pendek dari minChunk
      if (left - len > 0 && left - len < minChunk) len = left - minChunk;
      if (len < Math.min(minChunk, left)) break;
      out.push({ start: cursor, end: cursor + len });
      left -= len;
      cursor += len + bufferMs;
    }
    if (left <= 0) break;
  }
  return left <= 0 ? out : null;
}

/** Hapus potongan yang dipakai (plus buffer sesudahnya) dari daftar slot kosong. */
export function carve(free: Interval[], used: Interval[], bufferMs: number) {
  return subtract(
    free,
    used.map((u) => ({ start: u.start, end: u.end + bufferMs })),
  );
}

export interface ValidationIssue {
  kind: "OVERLAP" | "DEADLINE";
  message: string;
}

/** Post-Validation Guardrail (DPPL §4.2.4): zero-overlap & zero-missed-deadline. */
export function validate(
  fixed: FixedOccurrence[],
  blocks: Pick<ScheduleBlock, "title" | "start_time" | "end_time" | "task_id" | "status">[],
  tasks: Task[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const all = [
    ...fixed.map((f) => ({ title: f.title, start: f.start, end: f.end })),
    ...blocks.map((b) => ({ title: b.title, ...toInterval(b) })),
  ].sort((a, b) => a.start - b.start);
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length && all[j].start < all[i].end; j++) {
      issues.push({ kind: "OVERLAP", message: `"${all[i].title}" bertabrakan dengan "${all[j].title}".` });
    }
  }
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  for (const b of blocks) {
    const t = b.task_id ? taskById.get(b.task_id) : undefined;
    if (t && b.status === "SCHEDULED" && Date.parse(b.end_time) > Date.parse(t.deadline)) {
      issues.push({ kind: "DEADLINE", message: `"${b.title}" selesai setelah deadline.` });
    }
  }
  return issues;
}

/** Menit kosong per tanggal lokal (untuk header hari). */
export function freeMinutesByDate(free: Interval[], tz: string) {
  const out = new Map<string, number>();
  for (const f of free) {
    const date = localDate(f.start, tz);
    out.set(date, (out.get(date) ?? 0) + (f.end - f.start) / MINUTE);
  }
  return out;
}
