import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/api";
import { loadProfile } from "@/lib/data";
import { describeGenerate } from "@/lib/explain";
import { applyGenerate, buildGenerate, generateSchema } from "@/lib/services";
import { addDays, zonedToUtc } from "@/lib/time";

/** POST /api/schedule/generate — pratinjau (apply=false) atau terapkan (apply=true). */
export async function POST(request: Request) {
  const g = await guard(request, generateSchema);
  if ("response" in g) return g.response;
  try {
    const profile = await loadProfile(g.supabase, g.user.id);
    const tz = profile.timezone;
    const rangeStart = zonedToUtc(g.body.start_date, 0, tz);
    const rangeEnd = zonedToUtc(addDays(g.body.start_date, g.body.horizon_days), 0, tz);
    const { result } = await buildGenerate(g.supabase, g.user.id, rangeStart, rangeEnd);
    if (result.issues.length) return fail(500, "Validasi jadwal gagal: " + result.issues[0].message);
    const summary = describeGenerate(result);
    if (!g.body.apply) return NextResponse.json({ result, summary });
    const logId = await applyGenerate(g.supabase, g.user.id, result, summary);
    return NextResponse.json({ result, summary, reschedule_log_id: logId });
  } catch {
    return fail(500, "Jadwal gagal disusun. Coba lagi.");
  }
}
