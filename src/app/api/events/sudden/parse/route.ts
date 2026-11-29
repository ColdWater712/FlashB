import { NextResponse } from "next/server";
import { z } from "zod";
import { askAi } from "@/lib/ai";
import { fail, guard } from "@/lib/api";
import { loadProfile } from "@/lib/data";
import { addDays, fmtDayLong, fmtTime, localDate } from "@/lib/time";

const schema = z.object({ text: z.string().trim().min(3, "Tulis kegiatannya dulu.").max(300) });
const result = z.object({
  title: z.string().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});

/** POST /api/events/sudden/parse — ubah teks bebas menjadi judul, tanggal, jam (FR-04, "Ketik Bebas"). */
export async function POST(request: Request) {
  const g = await guard(request, schema);
  if ("response" in g) return g.response;
  const profile = await loadProfile(g.supabase, g.user.id);
  const now = Date.now();
  const today = localDate(now, profile.timezone);
  // Kalender 8 hari ke depan agar model tidak perlu menghitung hari sendiri.
  const calendar = Array.from({ length: 8 }, (_, i) => {
    const d = addDays(today, i);
    return `${fmtDayLong(d)} = ${d}`;
  }).join("; ");
  const ai = await askAi(
    `Ekstrak kegiatan dari teks berikut menjadi JSON {"title": string, "date": "YYYY-MM-DD", "start": "HH:MM", "end": "HH:MM"}. ` +
      `Hari ini ${fmtDayLong(today)} (${today}), jam ${fmtTime(now, profile.timezone)}, zona ${profile.timezone}. ` +
      `Kalender: ${calendar}. Nama hari ("Selasa", "besok", "lusa") harus dipetakan memakai kalender ini; nama hari merujuk ke kemunculan berikutnya (hari ini termasuk). ` +
      `Jika jam selesai tidak disebut, anggap 1 jam.` +
      `Judul singkat dalam bahasa Indonesia, tanpa kata "mendadak". Balas JSON saja.\nTeks: ${JSON.stringify(g.body.text)}`,
    profile.ai_mode,
    true,
  );
  if (!ai) {
    return fail(503, profile.ai_mode === "OFFLINE" ? "Mode AI sedang offline. Gunakan Form cepat." : "AI sedang tidak tersedia. Gunakan Form cepat.");
  }
  let raw: unknown = null;
  try {
    raw = JSON.parse(ai.text.replace(/^```(?:json)?|```$/g, "").trim());
  } catch {
    raw = null;
  }
  const parsed = result.safeParse(raw);
  if (!parsed.success) return fail(422, "AI belum bisa memahami teks itu. Coba tulis hari dan jamnya, atau pakai Form cepat.");
  return NextResponse.json({ ...parsed.data, provider: ai.provider });
}
