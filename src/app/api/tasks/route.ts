import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, guard } from "@/lib/api";

const taskSchema = z.object({
  title: z.string().trim().min(1, "Isi judul tugas.").max(120),
  description: z.string().max(1000).default(""),
  target_duration_minutes: z.number().int().min(5, "Durasi minimal 5 menit.").max(1440, "Durasi maksimal 24 jam."),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  deadline: z.string().datetime({ offset: true, message: "Deadline tidak valid." }),
  is_splittable: z.boolean().default(false),
  min_chunk_minutes: z.number().int().min(5).max(240).default(30),
  category_id: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request) {
  const g = await guard(request, taskSchema);
  if ("response" in g) return g.response;
  if (Date.parse(g.body.deadline) <= Date.now()) return fail(400, "Deadline harus di masa depan.");
  const { category_id, ...rest } = g.body;
  const row = {
    ...rest,
    user_id: g.user.id,
    remaining_minutes: g.body.target_duration_minutes,
    ...(category_id !== undefined ? { category_id } : {}),
  };
  let { data, error } = await g.supabase.from("tasks").insert(row).select("*").single();
  // Fallback bila migrasi 0006_task_categories.sql belum dijalankan di Supabase.
  if (error && category_id !== undefined && (error.code === "PGRST204" || error.code === "42703" || error.message.includes("category_id"))) {
    if (category_id) {
      return fail(500, "Kolom kategori tugas belum aktif di database. Jalankan migrasi 0006_task_categories.sql di Supabase SQL Editor.");
    }
    ({ data, error } = await g.supabase
      .from("tasks")
      .insert({ ...rest, user_id: g.user.id, remaining_minutes: g.body.target_duration_minutes })
      .select("*")
      .single());
  }
  if (error) return fail(500, `Tugas gagal disimpan (${error.code ?? "err"}): ${error.message}`);
  return NextResponse.json({ task: data }, { status: 201 });
}
