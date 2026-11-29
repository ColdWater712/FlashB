import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/api";
import { explainSudden } from "@/lib/explain";
import { buildSuddenPlan, suddenSchema } from "@/lib/services";

/** POST /api/events/sudden/preview — simulasi kegiatan mendadak tanpa menyimpan apa pun. */
export async function POST(request: Request) {
  const g = await guard(request, suddenSchema);
  if ("response" in g) return g.response;
  try {
    const { state, plan } = await buildSuddenPlan(g.supabase, g.user.id, g.body);
    const explanation = plan.needsOverride ? null : await explainSudden(plan, state.profile);
    return NextResponse.json({ plan, explanation });
  } catch {
    return fail(500, "Dampak kegiatan mendadak gagal dihitung. Coba lagi.");
  }
}
