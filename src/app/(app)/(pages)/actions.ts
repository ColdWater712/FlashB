"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadProfile } from "@/lib/data";
import { getUser } from "@/lib/supabase/server";
import { DAY, parseHM } from "@/lib/time";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const HM = z.string().regex(/^\d{2}:\d{2}$/, "Format jam tidak valid.");

async function session() {
  const { supabase, user } = await getUser();
  if (!user) throw new Error("Sesi berakhir. Silakan masuk lagi.");
  return { supabase, user };
}

function done(paths: string[], message?: string): ActionResult {
  paths.forEach((p) => revalidatePath(p));
  return { ok: true, message };
}

const err = (e: unknown): ActionResult => ({ ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi." });

// ---------------------------------------------------------------- Rutinitas

const routineSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(1, "Isi nama aktivitas.").max(120),
    kind: z.enum(["weekly", "date"]),
    days: z.array(z.number().int().min(0).max(6)).default([]),
    date: z.string().optional(),
    start_time: HM,
    end_time: HM,
    /** undefined = jangan ubah kolom (mis. migrasi 0004 belum ada); null = tanpa kategori. */
    category_id: z.string().uuid().nullable().optional(),
  })
  .refine((v) => v.start_time !== v.end_time, "Jam mulai dan selesai tidak boleh sama.")
  .refine((v) => v.kind === "date" || v.days.length > 0, "Pilih minimal satu hari.")
  .refine((v) => v.kind === "weekly" || /^\d{4}-\d{2}-\d{2}$/.test(v.date ?? ""), "Pilih tanggal.");

/** Simpan jadwal tetap. Rutin mingguan multi-hari disimpan satu baris per hari. */
export async function saveRoutine(input: z.input<typeof routineSchema>): Promise<ActionResult> {
  const parsed = routineSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  try {
    const { supabase, user } = await session();
    const base = {
      user_id: user.id,
      title: v.title,
      start_time: v.start_time,
      end_time: v.end_time,
      ...(v.category_id !== undefined ? { category_id: v.category_id } : {}),
    };
    type Row = typeof base & { is_recurring: boolean; day_of_week: number | null; specific_date: string | null };
    const rows: Row[] =
      v.kind === "weekly"
        ? v.days.map((d) => ({ ...base, is_recurring: true, day_of_week: d, specific_date: null }))
        : [{ ...base, is_recurring: false, day_of_week: null, specific_date: v.date! }];
    if (v.id) {
      const [first, ...rest] = rows;
      const { error } = await supabase.from("fixed_schedules").update(first).eq("id", v.id);
      if (error) throw new Error("Jadwal tetap gagal disimpan.");
      if (rest.length) await supabase.from("fixed_schedules").insert(rest);
    } else {
      const { error } = await supabase.from("fixed_schedules").insert(rows);
      if (error) throw new Error("Jadwal tetap gagal disimpan.");
    }
    return done(["/routines", "/dashboard"], "Jadwal tetap disimpan.");
  } catch (e) {
    return err(e);
  }
}

export async function toggleRoutine(id: string, active: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    await supabase.from("fixed_schedules").update({ is_active: active }).eq("id", id);
    return done(["/routines", "/dashboard"]);
  } catch (e) {
    return err(e);
  }
}

export async function deleteRoutine(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    await supabase.from("fixed_schedules").delete().eq("id", id);
    return done(["/routines", "/dashboard"], "Jadwal tetap dihapus.");
  } catch (e) {
    return err(e);
  }
}

const rhythmSchema = z
  .object({ wake_time: HM, sleep_time: HM, peak_focus_period: z.enum(["MORNING", "AFTERNOON", "NIGHT"]) })
  .refine((v) => {
    let span = parseHM(v.sleep_time) - parseHM(v.wake_time);
    if (span <= 0) span += 1440;
    return span >= 8 * 60;
  }, "Jam aktif (bangun sampai tidur) minimal 8 jam.");

export async function saveRhythm(input: z.input<typeof rhythmSchema>): Promise<ActionResult> {
  const parsed = rhythmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const { supabase, user } = await session();
    await loadProfile(supabase, user.id);
    const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
    if (error) throw new Error("Pengaturan jam gagal disimpan.");
    return done(["/routines", "/dashboard"], "Jam tidur & fokus disimpan.");
  } catch (e) {
    return err(e);
  }
}

// ---------------------------------------------------------------- Tugas

const taskEdit = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1, "Isi judul tugas.").max(120),
  description: z.string().max(1000).default(""),
  target_duration_minutes: z.number().int().min(5, "Durasi minimal 5 menit.").max(1440),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  deadline: z.string().datetime({ offset: true }),
  is_splittable: z.boolean(),
  min_chunk_minutes: z.number().int().min(5).max(240),
  category_id: z.string().uuid().nullable().optional(),
});

export async function updateTask(input: z.input<typeof taskEdit>): Promise<ActionResult> {
  const parsed = taskEdit.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  try {
    const { supabase } = await session();
    const { data: old } = await supabase.from("tasks").select("target_duration_minutes,remaining_minutes,deadline").eq("id", v.id).single();
    if (!old) throw new Error("Tugas tidak ditemukan.");
    // Sisa durasi ikut bergeser sebesar perubahan target.
    const remaining = Math.max(0, old.remaining_minutes + (v.target_duration_minutes - old.target_duration_minutes));
    const { id, category_id, ...rest } = v;
    const baseUpdate = { ...rest, remaining_minutes: remaining, status: remaining === 0 ? "DONE" : "PENDING" };
    let { error } = await supabase
      .from("tasks")
      .update(category_id !== undefined ? { ...baseUpdate, category_id } : baseUpdate)
      .eq("id", id);
    if (error && category_id !== undefined && (error.code === "PGRST204" || error.code === "42703" || error.message.includes("category_id"))) {
      if (category_id) {
        throw new Error("Kolom kategori tugas belum aktif di database. Jalankan migrasi 0006_task_categories.sql di Supabase SQL Editor.");
      }
      ({ error } = await supabase.from("tasks").update(baseUpdate).eq("id", id));
    }
    if (error) throw new Error(`Tugas gagal disimpan (${error.code ?? "err"}): ${error.message}`);
    const changed = old.target_duration_minutes !== v.target_duration_minutes || Date.parse(old.deadline) !== Date.parse(v.deadline);
    return done(
      ["/tasks", "/dashboard"],
      changed ? "Tugas disimpan. Durasi atau deadline berubah, jadi susun ulang jadwal di Dashboard." : "Tugas disimpan.",
    );
  } catch (e) {
    return err(e);
  }
}

export async function setTaskDone(id: string, isDone: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    if (isDone) {
      await supabase.from("tasks").update({ status: "DONE", remaining_minutes: 0 }).eq("id", id);
      // Kosongkan sisa slot yang belum dikerjakan (DPPL §6.3 C).
      await supabase.from("schedule_blocks").delete().eq("task_id", id).eq("status", "SCHEDULED").gt("start_time", new Date().toISOString());
    } else {
      const { data } = await supabase.from("tasks").select("target_duration_minutes").eq("id", id).single();
      await supabase.from("tasks").update({ status: "PENDING", remaining_minutes: data?.target_duration_minutes ?? 30 }).eq("id", id);
    }
    return done(["/tasks", "/dashboard"]);
  } catch (e) {
    return err(e);
  }
}

export async function deleteTask(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    await supabase.from("tasks").delete().eq("id", id); // blok jadwalnya ikut terhapus (on delete cascade)
    return done(["/tasks", "/dashboard"], "Tugas dan blok jadwalnya dihapus.");
  } catch (e) {
    return err(e);
  }
}

// ---------------------------------------------------------------- Pengaturan

const settingsSchema = z.object({
  name: z.string().trim().max(80),
  timezone: z.string().min(3).max(64),
  buffer_minutes: z.number().int().min(0).max(60),
  ai_mode: z.enum(["AUTO", "GEMINI", "OFFLINE"]).default("AUTO"),
});

export async function saveSettings(input: z.input<typeof settingsSchema>): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone });
  } catch {
    return { ok: false, error: "Zona waktu tidak dikenal." };
  }
  try {
    const { supabase, user } = await session();
    await loadProfile(supabase, user.id);
    const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
    if (error) throw new Error("Pengaturan gagal disimpan.");
    return done(["/settings", "/dashboard", "/routines", "/tasks", "/history"], "Pengaturan disimpan.");
  } catch (e) {
    return err(e);
  }
}

/** Danger zone: hapus blok tugas fleksibel 7 hari ke depan (jadwal tetap & daftar tugas tetap ada). */
export async function resetWeek(): Promise<ActionResult> {
  try {
    const { supabase, user } = await session();
    const profile = await loadProfile(supabase, user.id);
    const now = Date.now();
    const { data, error } = await supabase
      .from("schedule_blocks")
      .delete()
      .eq("block_type", "TASK")
      .eq("status", "SCHEDULED")
      .eq("is_locked", false)
      .gte("start_time", new Date(now).toISOString())
      .lt("start_time", new Date(now + 7 * DAY).toISOString())
      .select("id");
    if (error) throw new Error("Reset gagal.");
    await supabase.from("tasks").update({ status: "PENDING" }).neq("status", "DONE");
    return done(["/settings", "/dashboard", "/tasks"], `${data?.length ?? 0} blok tugas dihapus dari 7 hari ke depan (${profile.timezone}).`);
  } catch (e) {
    return err(e);
  }
}

// ---------------------------------------------------------------- Libur sekali

const skipSchema = z.object({ fixedId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.") });

const MISSING_TABLE = "Fitur tanggal nonaktif belum siap: jalankan supabase/migrations/0003_fixed_exceptions.sql di Supabase SQL Editor.";

/** Kosongkan satu kemunculan jadwal tetap pada tanggal tertentu saja. Minggu berikutnya tetap seperti biasa. */
export async function skipOccurrence(input: { fixedId: string; date: string }): Promise<ActionResult> {
  const parsed = skipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { fixedId, date } = parsed.data;
  try {
    const { supabase, user } = await session();
    const { data: f } = await supabase.from("fixed_schedules").select("title,day_of_week,is_recurring,specific_date").eq("id", fixedId).maybeSingle();
    if (!f) throw new Error("Jadwal tetap tidak ditemukan.");
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (f.is_recurring ? f.day_of_week !== dow : f.specific_date !== date) throw new Error(`"${f.title}" tidak berlangsung pada tanggal itu.`);
    const { error } = await supabase.from("fixed_schedule_exceptions").upsert({ user_id: user.id, fixed_schedule_id: fixedId, date }, { onConflict: "fixed_schedule_id,date" });
    if (error) throw new Error(/fixed_schedule_exceptions|schema cache|does not exist/i.test(error.message) ? MISSING_TABLE : "Gagal menonaktifkan tanggal ini.");
    return done(["/routines", "/dashboard"], `"${f.title}" nonaktif untuk ${date.slice(8, 10)}/${date.slice(5, 7)}. Minggu-minggu lainnya tetap berjalan.`);
  } catch (e) {
    return err(e);
  }
}

/** Batalkan libur sekali: jadwal tetap pada tanggal itu kembali berlaku. */
export async function restoreOccurrence(input: { fixedId: string; date: string }): Promise<ActionResult> {
  const parsed = skipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const { supabase } = await session();
    const { error } = await supabase.from("fixed_schedule_exceptions").delete().eq("fixed_schedule_id", parsed.data.fixedId).eq("date", parsed.data.date);
    if (error) throw new Error(/fixed_schedule_exceptions|schema cache|does not exist/i.test(error.message) ? MISSING_TABLE : "Gagal mengaktifkan lagi.");
    return done(["/routines", "/dashboard"], "Jadwal tetap pada tanggal itu aktif lagi.");
  } catch (e) {
    return err(e);
  }
}

// ---------------------------------------------------------------- Kategori

const categorySchema = z.object({
  name: z.string().trim().min(1, "Isi nama kategori.").max(40, "Nama kategori maksimal 40 karakter."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid."),
});

export type CategoryResult = { ok: true; category: { id: string; name: string; color: string } } | { ok: false; error: string };

const categoryError = (message: string) =>
  /duplicate|unique/i.test(message)
    ? "Kategori dengan nama itu sudah ada."
    : /categories|schema cache|does not exist/i.test(message)
      ? "Fitur kategori belum aktif: jalankan supabase/migrations/0004_categories.sql di Supabase SQL Editor."
      : "Kategori gagal disimpan.";

export async function createCategory(input: z.input<typeof categorySchema>): Promise<CategoryResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const { supabase, user } = await session();
    const { data, error } = await supabase.from("categories").insert({ ...parsed.data, user_id: user.id }).select("id,name,color").single();
    if (error) return { ok: false, error: categoryError(error.message) };
    revalidatePath("/routines");
    revalidatePath("/dashboard");
    return { ok: true, category: data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Kategori gagal disimpan." };
  }
}

export async function updateCategory(input: z.input<typeof categorySchema> & { id: string }): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const { supabase } = await session();
    const { error } = await supabase.from("categories").update(parsed.data).eq("id", input.id);
    if (error) return { ok: false, error: categoryError(error.message) };
    return done(["/routines", "/dashboard"], "Kategori disimpan.");
  } catch (e) {
    return err(e);
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await session();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return { ok: false, error: categoryError(error.message) };
    return done(["/routines", "/dashboard"], "Kategori dihapus. Jadwal tetapnya kini tanpa kategori.");
  } catch (e) {
    return err(e);
  }
}
