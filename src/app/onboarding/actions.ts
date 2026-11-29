"use server";

import { z } from "zod";
import { loadProfile } from "@/lib/data";
import { describeGenerate } from "@/lib/explain";
import { applyGenerate, buildGenerate } from "@/lib/services";
import { getUser } from "@/lib/supabase/server";
import { addDays, localDate, parseHM, zonedToUtc } from "@/lib/time";

const HM = z.string().regex(/^\d{2}:\d{2}$/, "Format jam tidak valid.");

const schema = z.object({
  rhythm: z
    .object({ wake_time: HM, sleep_time: HM, peak_focus_period: z.enum(["MORNING", "AFTERNOON", "NIGHT"]) })
    .refine((v) => {
      let span = parseHM(v.sleep_time) - parseHM(v.wake_time);
      if (span <= 0) span += 1440;
      return span >= 8 * 60;
    }, "Jam aktif (bangun sampai tidur) minimal 8 jam."),
  routines: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Isi nama setiap rutinitas.").max(120),
        days: z.array(z.number().int().min(0).max(6)).min(1, "Pilih minimal satu hari untuk setiap rutinitas."),
        start_time: HM,
        end_time: HM,
        category: z.string().max(40).optional(),
      }),
    )
    .max(10),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Isi judul setiap tugas.").max(120),
        minutes: z.number().int().min(5, "Durasi tugas minimal 5 menit.").max(1440),
        priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
        deadline: z.string().datetime({ offset: true }),
      }),
    )
    .max(3),
});

export type OnboardingInput = z.input<typeof schema>;
export type OnboardingResult = { ok: true; summary: string } | { ok: false; error: string };

/** Simpan data onboarding, tandai selesai, lalu susun jadwal 7 hari pertama (DPPL §6.3 G). */
export async function completeOnboarding(input: OnboardingInput): Promise<OnboardingResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const { supabase, user } = await getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  if (v.tasks.some((t) => Date.parse(t.deadline) <= Date.now())) return { ok: false, error: "Deadline tugas harus di masa depan." };

  try {
    const profile = await loadProfile(supabase, user.id);
    const { error: pErr } = await supabase.from("profiles").update(v.rhythm).eq("id", user.id);
    if (pErr) throw new Error("Jam tidur & fokus gagal disimpan.");

    // Kategori bawaan (migrasi 0004). Bila belum ada, rutinitas disimpan tanpa kategori.
    const { data: cats, error: catErr } = await supabase.from("categories").select("id,name");
    const catByName = new Map((catErr ? [] : (cats ?? [])).map((c) => [String(c.name).toLowerCase(), c.id as string]));
    const routineRows = v.routines.flatMap((r) => {
      const categoryId = r.category ? catByName.get(r.category.toLowerCase()) : undefined;
      return r.days.map((d) => ({
        user_id: user.id,
        title: r.title,
        day_of_week: d,
        start_time: r.start_time,
        end_time: r.end_time,
        is_recurring: true,
        ...(categoryId ? { category_id: categoryId } : {}),
      }));
    });
    if (routineRows.length) {
      const { error } = await supabase.from("fixed_schedules").insert(routineRows);
      if (error) throw new Error("Rutinitas gagal disimpan.");
    }
    if (v.tasks.length) {
      const { error } = await supabase.from("tasks").insert(
        v.tasks.map((t) => ({
          user_id: user.id,
          title: t.title,
          target_duration_minutes: t.minutes,
          remaining_minutes: t.minutes,
          priority: t.priority,
          deadline: t.deadline,
          is_splittable: t.minutes > 120,
          min_chunk_minutes: 60,
        })),
      );
      if (error) throw new Error("Tugas gagal disimpan.");
    }

    await supabase.auth.updateUser({ data: { onboarded: true } });

    if (!v.tasks.length) return { ok: true, summary: "Rutinitas tersimpan. Tambahkan tugas kapan saja dari Dashboard." };
    const tz = profile.timezone;
    const today = localDate(Date.now(), tz);
    const { result } = await buildGenerate(supabase, user.id, zonedToUtc(today, 0, tz), zonedToUtc(addDays(today, 7), 0, tz));
    if (result.issues.length) return { ok: true, summary: "Data tersimpan. Jadwal belum disusun; tekan Susun jadwal otomatis di Dashboard." };
    const summary = describeGenerate(result);
    if (result.created.length) await applyGenerate(supabase, user.id, result, summary);
    return { ok: true, summary };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi." };
  }
}

/** "Lewati untuk sekarang": pakai pengaturan default (bangun 06:00, tidur 23:00). */
export async function skipOnboarding(): Promise<OnboardingResult> {
  const { supabase, user } = await getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  await loadProfile(supabase, user.id);
  await supabase.auth.updateUser({ data: { onboarded: true } });
  return { ok: true, summary: "" };
}
