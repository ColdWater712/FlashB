import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, FixedSchedule, FixedSkip, Profile, RescheduleLog, ScheduleBlock, SuddenEvent, Task } from "@/lib/types";
import { addDays, DEFAULT_TZ, localDate } from "@/lib/time";

const DEFAULT_PROFILE: Omit<Profile, "id"> = {
  name: "",
  timezone: DEFAULT_TZ,
  wake_time: "06:00",
  sleep_time: "23:00",
  peak_focus_period: "MORNING",
  buffer_minutes: 15,
  ai_mode: "AUTO",
};

export async function loadProfile(supabase: SupabaseClient, userId: string): Promise<Profile> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (data) return data as Profile;
  const profile = { id: userId, ...DEFAULT_PROFILE };
  await supabase.from("profiles").upsert(profile);
  return profile;
}

/** Seluruh keadaan yang dibutuhkan mesin untuk rentang [from, to). */
export async function loadState(supabase: SupabaseClient, userId: string, from: number, to: number) {
  const fromIso = new Date(from).toISOString();
  const toIso = new Date(to).toISOString();
  const [profile, fixed, sudden, blocks, tasks, skips] = await Promise.all([
    loadProfile(supabase, userId),
    supabase.from("fixed_schedules").select("*").order("start_time"),
    supabase.from("sudden_events").select("*").lt("start_time", toIso).gt("end_time", fromIso),
    supabase.from("schedule_blocks").select("*").lt("start_time", toIso).gt("end_time", fromIso).order("start_time"),
    supabase.from("tasks").select("*").order("deadline"),
    loadSkips(supabase, from, to),
  ]);
  const err = fixed.error ?? sudden.error ?? blocks.error ?? tasks.error;
  if (err) throw new Error(err.message);
  return {
    profile,
    fixed: (fixed.data ?? []) as FixedSchedule[],
    sudden: (sudden.data ?? []) as SuddenEvent[],
    blocks: (blocks.data ?? []) as ScheduleBlock[],
    tasks: (tasks.data ?? []) as Task[],
    skips,
  };
}

/**
 * Libur sekali pada rentang (tanggal dilonggarkan ±1 hari untuk zona waktu).
 * Bila migrasi 0003 belum dijalankan, tabelnya belum ada: kembalikan daftar kosong agar aplikasi tetap jalan.
 */
export async function loadSkips(supabase: SupabaseClient, from: number, to: number): Promise<FixedSkip[]> {
  const { data, error } = await supabase
    .from("fixed_schedule_exceptions")
    .select("id,fixed_schedule_id,date")
    .gte("date", addDays(localDate(from, "UTC"), -1))
    .lte("date", addDays(localDate(to, "UTC"), 1));
  if (error) return [];
  return (data ?? []) as FixedSkip[];
}

/**
 * Kategori milik pengguna. `ready` = false bila migrasi 0004 belum dijalankan (fitur kategori disembunyikan).
 */
export async function loadCategories(supabase: SupabaseClient): Promise<{ ready: boolean; categories: Category[] }> {
  const { data, error } = await supabase.from("categories").select("id,name,color").order("created_at");
  if (error) return { ready: false, categories: [] };
  return { ready: true, categories: (data ?? []) as Category[] };
}

export async function loadLatestLog(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("reschedule_logs")
    .select("*")
    .is("undone_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as RescheduleLog | null) ?? null;
}

export const BLOCK_COLUMNS = "id,task_id,sudden_event_id,block_type,title,start_time,end_time,is_locked,status";
