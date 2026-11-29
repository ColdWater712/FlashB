import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { BLOCK_COLUMNS, loadState } from "@/lib/data";
import { generateSchedule, planSudden, type SuddenInput } from "@/lib/engine/schedule";
import { DAY } from "@/lib/time";
import type { ChangesDiff, MoveSummary, ScheduleBlock } from "@/lib/types";

const iso = (ms: number) => new Date(ms).toISOString();

export const suddenSchema = z
  .object({
    title: z.string().trim().min(1, "Isi judul kegiatan.").max(120),
    notes: z.string().max(500).default(""),
    start_time: z.string().datetime({ offset: true }),
    end_time: z.string().datetime({ offset: true }),
    override_fixed: z.boolean().default(false),
  })
  .refine((v) => Date.parse(v.end_time) > Date.parse(v.start_time), "Jam selesai harus setelah jam mulai.")
  .refine((v) => Date.parse(v.end_time) - Date.parse(v.start_time) <= DAY, "Kegiatan mendadak maksimal 24 jam.");

export type SuddenBody = z.infer<typeof suddenSchema>;

export async function buildSuddenPlan(supabase: SupabaseClient, userId: string, body: SuddenBody) {
  const now = Date.now();
  const event: SuddenInput = {
    title: body.title,
    notes: body.notes,
    start: Date.parse(body.start_time),
    end: Date.parse(body.end_time),
    override_fixed: body.override_fixed,
  };
  const from = Math.min(now, event.start) - DAY;
  const to = Math.max(event.end, now) + 15 * DAY;
  const state = await loadState(supabase, userId, from, to);
  return { state, plan: planSudden({ now, ...state }, event) };
}

type Plan = Awaited<ReturnType<typeof buildSuddenPlan>>["plan"];

/** Terapkan rencana kegiatan mendadak dan catat log untuk Undo. */
export async function applySudden(supabase: SupabaseClient, userId: string, plan: Plan, blocks: ScheduleBlock[], summary: string) {
  const ev = plan.event;
  const { data: event, error: evErr } = await supabase
    .from("sudden_events")
    .insert({ user_id: userId, title: ev.title, notes: ev.notes, start_time: iso(ev.start), end_time: iso(ev.end), override_fixed: ev.override_fixed })
    .select("id")
    .single();
  if (evErr) throw new Error(evErr.message);

  const byId = new Map(blocks.map((b) => [b.id, b]));
  const before: ScheduleBlock[] = [];
  const created: string[] = [];
  const inserts: Record<string, unknown>[] = [
    { user_id: userId, sudden_event_id: event.id, block_type: "SUDDEN", title: ev.title, start_time: iso(ev.start), end_time: iso(ev.end), is_locked: true },
  ];

  for (const m of plan.moves) {
    const original = byId.get(m.blockId);
    if (!original) continue;
    before.push(original);
    const [first, ...rest] = m.to!;
    const { error } = await supabase.from("schedule_blocks").update({ start_time: iso(first.start), end_time: iso(first.end) }).eq("id", m.blockId);
    if (error) throw new Error(error.message);
    for (const i of rest) {
      inserts.push({ user_id: userId, task_id: m.taskId, block_type: "TASK", title: m.title, start_time: iso(i.start), end_time: iso(i.end) });
    }
  }
  for (const m of plan.atRisk) {
    const original = byId.get(m.blockId);
    if (!original) continue;
    before.push(original);
    await supabase.from("schedule_blocks").delete().eq("id", m.blockId);
    await supabase.from("tasks").update({ status: "DEADLINE_AT_RISK" }).eq("id", m.taskId);
  }

  const { data: inserted, error: insErr } = await supabase.from("schedule_blocks").insert(inserts).select("id");
  if (insErr) throw new Error(insErr.message);
  created.push(...(inserted ?? []).map((r) => r.id as string));

  const moves: MoveSummary[] = [...plan.moves, ...plan.atRisk].map((m) => ({
    title: m.title,
    from: { start: iso(m.from.start), end: iso(m.from.end) },
    to: m.to ? m.to.map((i) => ({ start: iso(i.start), end: iso(i.end) })) : null,
  }));
  const diff: ChangesDiff = { before, createdBlockIds: created, suddenEventId: event.id, moves };
  const { data: log, error: logErr } = await supabase
    .from("reschedule_logs")
    .insert({ user_id: userId, trigger_event_id: event.id, kind: "SUDDEN", ai_summary: summary, changes_diff: diff })
    .select("id")
    .single();
  if (logErr) throw new Error(logErr.message);
  return log.id as string;
}

export const generateSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai tidak valid."),
  horizon_days: z.number().int().min(1).max(7),
  apply: z.boolean().default(false),
});

export async function buildGenerate(supabase: SupabaseClient, userId: string, rangeStart: number, rangeEnd: number) {
  const now = Date.now();
  const state = await loadState(supabase, userId, Math.min(now, rangeStart) - DAY, rangeEnd + 15 * DAY);
  return { state, result: generateSchedule({ now, ...state }, rangeStart, rangeEnd) };
}

type GenResult = Awaited<ReturnType<typeof buildGenerate>>["result"];

export async function applyGenerate(supabase: SupabaseClient, userId: string, result: GenResult, summary: string) {
  if (result.removed.length) {
    const { error } = await supabase.from("schedule_blocks").delete().in("id", result.removed.map((b) => b.id));
    if (error) throw new Error(error.message);
  }
  let created: string[] = [];
  if (result.created.length) {
    const { data, error } = await supabase
      .from("schedule_blocks")
      .insert(result.created.map((c) => ({ ...c, user_id: userId, block_type: "TASK" })))
      .select("id");
    if (error) throw new Error(error.message);
    created = (data ?? []).map((r) => r.id as string);
  }
  const scheduled = [...new Set(result.created.map((c) => c.task_id))];
  if (scheduled.length) await supabase.from("tasks").update({ status: "SCHEDULED" }).in("id", scheduled);
  const atRisk = result.warnings.filter((w) => w.kind === "DEADLINE_AT_RISK").map((w) => w.taskId);
  if (atRisk.length) await supabase.from("tasks").update({ status: "DEADLINE_AT_RISK" }).in("id", atRisk);

  const diff: ChangesDiff = {
    before: result.removed,
    createdBlockIds: created,
    moves: result.created.map((c) => ({ title: c.title, from: null, to: [{ start: c.start_time, end: c.end_time }] })),
  };
  const { data: log, error } = await supabase
    .from("reschedule_logs")
    .insert({ user_id: userId, kind: "GENERATE", ai_summary: summary, changes_diff: diff })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return log.id as string;
}

/** Undo (DPPL §5.2.6): kembalikan blok ke kondisi sebelum penyesuaian. Hanya log terbaru yang bisa dibatalkan. */
export async function undoLog(supabase: SupabaseClient, userId: string, logId: string) {
  const { data: latest } = await supabase
    .from("reschedule_logs")
    .select("id,changes_diff,trigger_event_id")
    .is("undone_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!latest || latest.id !== logId) return { ok: false as const, error: "Hanya penyesuaian terakhir yang bisa dibatalkan." };
  const diff = latest.changes_diff as ChangesDiff;

  if (diff.createdBlockIds.length) await supabase.from("schedule_blocks").delete().in("id", diff.createdBlockIds);
  if (diff.before.length) {
    const rows = diff.before.map((b) => ({
      ...Object.fromEntries(BLOCK_COLUMNS.split(",").map((k) => [k, b[k as keyof ScheduleBlock]])),
      user_id: userId,
    }));
    const { error } = await supabase.from("schedule_blocks").upsert(rows);
    if (error) return { ok: false as const, error: error.message };
  }
  if (diff.suddenEventId) await supabase.from("sudden_events").delete().eq("id", diff.suddenEventId);
  await supabase.from("reschedule_logs").update({ undone_at: new Date().toISOString() }).eq("id", logId);
  return { ok: true as const };
}
