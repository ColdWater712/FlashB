import { NextResponse, type NextRequest } from "next/server";
import { fail, guard } from "@/lib/api";
import { loadState } from "@/lib/data";
import { fixedOccurrences, skippedOccurrences } from "@/lib/engine/core";
import { addDays, isDateString, zonedToUtc } from "@/lib/time";

/** GET /api/schedule?start=YYYY-MM-DD&days=7 */
export async function GET(request: NextRequest) {
  const g = await guard(null);
  if ("response" in g) return g.response;
  const start = request.nextUrl.searchParams.get("start");
  const days = Number(request.nextUrl.searchParams.get("days") ?? 7);
  if (!isDateString(start) || !(days >= 1 && days <= 7)) return fail(400, "Parameter start/days tidak valid.");
  const { data: prof } = await g.supabase.from("profiles").select("timezone").eq("id", g.user.id).maybeSingle();
  const tz = prof?.timezone ?? "Asia/Jakarta";
  const from = zonedToUtc(start, 0, tz);
  const to = zonedToUtc(addDays(start, days), 0, tz);
  const state = await loadState(g.supabase, g.user.id, from, to);
  return NextResponse.json({
    blocks: state.blocks,
    fixed: fixedOccurrences(state.fixed, state.sudden, from, to, tz, state.skips),
    skipped: skippedOccurrences(state.fixed, from, to, tz, state.skips),
    tasks: state.tasks,
  });
}
