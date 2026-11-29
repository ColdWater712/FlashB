/**
 * Generasi jadwal (EDF + skor urgensi) dan Dynamic Rescheduling "Bump & Reflow" (DPPL §4.2).
 * Fungsi murni: menerima keadaan, mengembalikan rencana. Penyimpanan dilakukan oleh route API.
 */
import { PRIORITY_VALUE, type FixedOccurrence, type FixedSchedule, type FixedSkip, type Profile, type ScheduleBlock, type SuddenEvent, type Task } from "@/lib/types";
import { DAY, fmtDuration, localDate, MINUTE } from "@/lib/time";
import {
  awakeWindows,
  byUrgency,
  carve,
  ceilToStep,
  findFit,
  fitContext,
  fixedOccurrences,
  overlaps,
  subtract,
  toInterval,
  validate,
  type Interval,
  type ValidationIssue,
} from "./core";

export interface EngineInput {
  now: number;
  profile: Profile;
  fixed: FixedSchedule[];
  /** Libur sekali; kemunculan ini dianggap kosong. */
  skips?: Pick<FixedSkip, "fixed_schedule_id" | "date">[];
  sudden: SuddenEvent[];
  blocks: ScheduleBlock[];
  tasks: Task[];
}

export interface NewBlock {
  task_id: string;
  title: string;
  start_time: string;
  end_time: string;
}

export interface TaskWarning {
  taskId: string;
  title: string;
  kind: "DEADLINE_AT_RISK" | "OUTSIDE_RANGE";
  missingMinutes: number;
  message: string;
}

const iso = (ms: number) => new Date(ms).toISOString();
const minutesOf = (i: Interval) => (i.end - i.start) / MINUTE;

function busyFrom(blocks: ScheduleBlock[], bufferMs: number): Interval[] {
  return blocks.map((b) => {
    const i = toInterval(b);
    return { start: i.start, end: i.end + (b.block_type === "TASK" ? bufferMs : 0) };
  });
}

function loadByDate(blocks: ScheduleBlock[], tz: string) {
  const load = new Map<string, number>();
  for (const b of blocks) if (b.block_type === "TASK" && b.status === "SCHEDULED") addLoad(load, [toInterval(b)], tz);
  return load;
}

function addLoad(load: Map<string, number>, list: Interval[], tz: string) {
  for (const i of list) {
    const d = localDate(i.start, tz);
    load.set(d, (load.get(d) ?? 0) + minutesOf(i));
  }
}

// ---------------------------------------------------------------------------
// Generate (FR-03)
// ---------------------------------------------------------------------------

export interface GenerateResult {
  removed: ScheduleBlock[];
  created: NewBlock[];
  warnings: TaskWarning[];
  issues: ValidationIssue[];
}

export function generateSchedule(input: EngineInput, rangeStart: number, rangeEnd: number): GenerateResult {
  const { profile, tasks } = input;
  const tz = profile.timezone;
  const bufferMs = profile.buffer_minutes * MINUTE;
  const now = ceilToStep(input.now);
  const from = Math.max(now, rangeStart);

  const replaceable = (b: ScheduleBlock) =>
    b.block_type === "TASK" && !b.is_locked && b.status === "SCHEDULED" && Date.parse(b.start_time) >= now;
  const removed = input.blocks.filter((b) => replaceable(b) && Date.parse(b.start_time) < rangeEnd);
  const removedIds = new Set(removed.map((b) => b.id));
  const kept = input.blocks.filter((b) => !removedIds.has(b.id));

  const fixed = fixedOccurrences(input.fixed, input.sudden, from, rangeEnd, tz, input.skips);
  let free = subtract(awakeWindows(profile, from, rangeEnd), [
    ...fixed,
    ...input.sudden.map(toInterval),
    ...busyFrom(kept, bufferMs),
  ]);

  const alreadyPlanned = new Map<string, number>();
  for (const b of kept) {
    if (b.task_id && b.status === "SCHEDULED" && Date.parse(b.end_time) > now) {
      alreadyPlanned.set(b.task_id, (alreadyPlanned.get(b.task_id) ?? 0) + minutesOf(toInterval(b)));
    }
  }

  const queue = tasks
    .filter((t) => t.status !== "DONE")
    .map((task) => ({ task, minutes: task.remaining_minutes - (alreadyPlanned.get(task.id) ?? 0) }))
    .filter((x) => x.minutes > 0)
    .sort(byUrgency(input.now));

  const dayLoad = loadByDate(kept, tz);
  const created: NewBlock[] = [];
  const warnings: TaskWarning[] = [];
  for (const { task, minutes } of queue) {
    const deadline = Date.parse(task.deadline);
    const ctx = fitContext(profile, input.now, task, dayLoad);
    const fit = findFit(free, minutes, Math.min(deadline, rangeEnd), task.is_splittable, task.min_chunk_minutes, bufferMs, ctx);
    if (fit) {
      addLoad(dayLoad, fit, tz);
      fit.forEach((i, n) =>
        created.push({
          task_id: task.id,
          title: fit.length > 1 ? `${task.title} (${n + 1}/${fit.length})` : task.title,
          start_time: iso(i.start),
          end_time: iso(i.end),
        }),
      );
      free = carve(free, fit, bufferMs);
    } else if (deadline > rangeEnd) {
      warnings.push({
        taskId: task.id,
        title: task.title,
        kind: "OUTSIDE_RANGE",
        missingMinutes: minutes,
        message: `"${task.title}" belum muat di rentang ini; deadline-nya masih setelah rentang, jadi bisa dijadwalkan nanti.`,
      });
    } else {
      warnings.push({
        taskId: task.id,
        title: task.title,
        kind: "DEADLINE_AT_RISK",
        missingMinutes: minutes,
        message: `Tidak ada slot kosong ${fmtDuration(minutes)} untuk "${task.title}" sebelum deadline.`,
      });
    }
  }

  const finalBlocks = [
    ...kept.filter((b) => b.status === "SCHEDULED" && Date.parse(b.end_time) > from),
    ...created.map((c) => ({ ...c, status: "SCHEDULED" as const })),
  ];
  return { removed, created, warnings, issues: validate(fixed, finalBlocks, tasks) };
}

// ---------------------------------------------------------------------------
// Kegiatan mendadak: Bump & Reflow (FR-04 – FR-06)
// ---------------------------------------------------------------------------

export interface SuddenInput {
  title: string;
  notes: string;
  start: number;
  end: number;
  override_fixed: boolean;
}

export type MoveReason = "DIRECT" | "PREEMPT" | "BUMPED" | "AT_RISK";

export interface Move {
  blockId: string;
  taskId: string;
  title: string;
  priority: Task["priority"];
  deadline: string;
  from: Interval;
  to: Interval[] | null;
  reason: MoveReason;
  /** PREEMPT: judul tugas prioritas rendah yang slotnya diambil. BUMPED: judul tugas yang mengambil slot ini. */
  related?: string;
}

export interface SuddenPlan {
  event: SuddenInput;
  needsOverride: boolean;
  fixedConflicts: FixedOccurrence[];
  lockedConflicts: { id: string; title: string; start: number; end: number }[];
  suddenConflicts: { id: string; title: string; start: number; end: number }[];
  moves: Move[];
  atRisk: Move[];
  suggestions: string[];
  issues: ValidationIssue[];
  allSafe: boolean;
}

interface Occupant {
  id: string;
  interval: Interval;
  padded: Interval;
}

export function planSudden(input: EngineInput, event: SuddenInput): SuddenPlan {
  const { profile, tasks } = input;
  const tz = profile.timezone;
  const bufferMs = profile.buffer_minutes * MINUTE;
  const now = ceilToStep(input.now);
  const eventInterval = { start: event.start, end: event.end };
  const horizonEnd = Math.max(event.end + DAY, now + 14 * DAY);
  const windowStart = Math.min(now, event.start);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const asSudden = { start_time: iso(event.start), end_time: iso(event.end), override_fixed: event.override_fixed };

  const fixedConflicts = fixedOccurrences(input.fixed, input.sudden, windowStart, horizonEnd, tz, input.skips).filter((f) =>
    overlaps(f, eventInterval),
  );
  const empty = { lockedConflicts: [], suddenConflicts: [], moves: [], atRisk: [], suggestions: [], issues: [] };
  if (fixedConflicts.length && !event.override_fixed) {
    return { event, needsOverride: true, fixedConflicts, ...empty, allSafe: false };
  }

  const fixed = fixedOccurrences(input.fixed, [...input.sudden, asSudden], windowStart, horizonEnd, tz, input.skips);
  const active = input.blocks.filter((b) => b.status === "SCHEDULED");
  const hit = active.filter((b) => overlaps(toInterval(b), eventInterval));
  const summary = (b: ScheduleBlock) => ({ id: b.id, title: b.title, ...toInterval(b) });
  const lockedConflicts = hit.filter((b) => b.block_type === "TASK" && b.is_locked).map(summary);
  const suddenConflicts = hit.filter((b) => b.block_type === "SUDDEN").map(summary);
  const displaced = hit.filter((b) => b.block_type === "TASK" && !b.is_locked && b.task_id && taskById.has(b.task_id));
  const displacedIds = new Set(displaced.map((b) => b.id));

  const staying = active.filter((b) => !displacedIds.has(b.id) && Date.parse(b.end_time) > windowStart);
  const occupied: Occupant[] = staying.map((b) => {
    const i = toInterval(b);
    return { id: b.id, interval: i, padded: { start: i.start, end: i.end + (b.block_type === "TASK" ? bufferMs : 0) } };
  });
  const base = [...fixed, ...input.sudden.map(toInterval), eventInterval];
  const awake = awakeWindows(profile, now, horizonEnd);
  const freeNow = (exclude?: string) =>
    subtract(awake, [...base, ...occupied.filter((o) => o.id !== exclude).map((o) => o.padded)]);

  const pool = new Map(
    staying
      .filter((b) => b.block_type === "TASK" && !b.is_locked && b.task_id && taskById.has(b.task_id) && Date.parse(b.start_time) >= now)
      .map((b) => [b.id, b]),
  );

  type Item = { block: ScheduleBlock; task: Task; from: Interval; bumpedBy?: string };
  const queue: Item[] = displaced
    .map((block) => ({ block, task: taskById.get(block.task_id!)!, from: toInterval(block) }))
    .sort((a, b) => byUrgency(input.now)({ task: a.task, minutes: minutesOf(a.from) }, { task: b.task, minutes: minutesOf(b.from) }));

  const moves: Move[] = [];
  const atRisk: Move[] = [];
  const dayLoad = loadByDate(staying, tz);
  const place = (id: string, fit: Interval[]) => {
    addLoad(dayLoad, fit, tz);
    fit.forEach((i, n) => occupied.push({ id: n ? `${id}#${n}` : id, interval: i, padded: { start: i.start, end: i.end + bufferMs } }));
  };

  for (let guard = 0; queue.length && guard < 64; guard++) {
    const item = queue.shift()!;
    const { block, task, from } = item;
    const minutes = minutesOf(from);
    const deadline = Date.parse(task.deadline);
    const base: Omit<Move, "to" | "reason"> = {
      blockId: block.id,
      taskId: task.id,
      title: block.title,
      priority: task.priority,
      deadline: task.deadline,
      from,
    };

    // Kasus A — Direct Fit
    const ctx = fitContext(profile, input.now, task, dayLoad);
    const fit = findFit(freeNow(), minutes, deadline, task.is_splittable, task.min_chunk_minutes, bufferMs, ctx);
    if (fit) {
      place(block.id, fit);
      moves.push({ ...base, to: fit, reason: item.bumpedBy ? "BUMPED" : "DIRECT", related: item.bumpedBy });
      continue;
    }

    // Kasus B — Priority Preemption / Cascading Shift
    const candidates = [...pool.values()]
      .map((b) => ({ b, t: taskById.get(b.task_id!)!, i: toInterval(b) }))
      .filter(
        ({ t, i }) =>
          PRIORITY_VALUE[t.priority] < PRIORITY_VALUE[task.priority] && Date.parse(t.deadline) > deadline && i.end <= deadline,
      )
      .sort((x, y) => PRIORITY_VALUE[x.t.priority] - PRIORITY_VALUE[y.t.priority] || Date.parse(y.t.deadline) - Date.parse(x.t.deadline));

    let preempted = false;
    for (const c of candidates) {
      const freed = findFit(freeNow(c.b.id), minutes, deadline, task.is_splittable, task.min_chunk_minutes, bufferMs, ctx);
      if (!freed) continue;
      pool.delete(c.b.id);
      occupied.splice(occupied.findIndex((o) => o.id === c.b.id), 1);
      place(block.id, freed);
      moves.push({ ...base, to: freed, reason: "PREEMPT", related: c.b.title });
      queue.push({ block: c.b, task: c.t, from: c.i, bumpedBy: block.title });
      preempted = true;
      break;
    }
    if (preempted) continue;

    // Kasus C — Infeasible
    atRisk.push({ ...base, to: null, reason: "AT_RISK", related: item.bumpedBy });
  }

  // Blok terkunci / mendadak lain yang bertabrakan sudah dilaporkan sebagai konflik, jadi tidak divalidasi ulang.
  const excluded = new Set([...moves, ...atRisk].map((m) => m.blockId));
  for (const c of [...lockedConflicts, ...suddenConflicts]) excluded.add(c.id);
  const finalBlocks = [
    ...staying.filter((b) => !excluded.has(b.id)),
    ...moves.flatMap((m) =>
      (m.to ?? []).map((i) => ({ title: m.title, task_id: m.taskId, status: "SCHEDULED" as const, start_time: iso(i.start), end_time: iso(i.end) })),
    ),
    { title: event.title, task_id: null, status: "SCHEDULED" as const, start_time: iso(event.start), end_time: iso(event.end) },
  ];
  const issues = validate(
    fixed.filter((f) => f.end > windowStart),
    finalBlocks,
    tasks,
  );

  return {
    event,
    needsOverride: false,
    fixedConflicts,
    lockedConflicts,
    suddenConflicts,
    moves,
    atRisk,
    suggestions: suggestionsFor(atRisk, taskById, freeNow(), tasks),
    issues,
    allSafe: atRisk.length === 0 && issues.length === 0,
  };
}

function suggestionsFor(atRisk: Move[], taskById: Map<string, Task>, free: Interval[], tasks: Task[]) {
  const out: string[] = [];
  for (const m of atRisk) {
    const t = taskById.get(m.taskId)!;
    const deadline = Date.parse(t.deadline);
    const longest = Math.max(0, ...free.filter((f) => f.start < deadline).map((f) => (Math.min(f.end, deadline) - f.start) / MINUTE));
    const total = free.filter((f) => f.start < deadline).reduce((s, f) => s + (Math.min(f.end, deadline) - f.start) / MINUTE, 0);
    const need = minutesOf(m.from);
    if (!t.is_splittable && total >= need) out.push(`Izinkan "${t.title}" dipecah: total waktu kosong sebelum deadline ${fmtDuration(Math.floor(total))}.`);
    if (longest >= 15) out.push(`Kurangi sesi "${t.title}" dari ${fmtDuration(need)} menjadi ${fmtDuration(Math.floor(longest / 15) * 15)}.`);
    const low = tasks.find((x) => x.id !== t.id && x.status !== "DONE" && x.priority === "LOW");
    if (low) out.push(`Tunda tugas prioritas rendah "${low.title}" untuk memberi ruang.`);
  }
  if (atRisk.length) out.push("Geser jam tidur malam ini 30 menit lebih larut, atau majukan jam bangun.");
  return [...new Set(out)];
}
