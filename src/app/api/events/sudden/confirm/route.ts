import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, guard } from "@/lib/api";
import { describeSudden } from "@/lib/explain";
import { applySudden, buildSuddenPlan, suddenSchema } from "@/lib/services";

const confirmSchema = z.object({
  event: suddenSchema,
  summary: z.string().max(500).optional(),
  accept_risk: z.boolean().default(false),
});

/**
 * POST /api/events/sudden/confirm — hitung ulang rencana (deterministik) lalu simpan.
 * Rencana dihitung ulang di server, jadi data klien tidak pernah dipercaya untuk jam.
 */
export async function POST(request: Request) {
  const g = await guard(request, confirmSchema);
  if ("response" in g) return g.response;
  try {
    const { state, plan } = await buildSuddenPlan(g.supabase, g.user.id, g.body.event);
    if (plan.needsOverride) return fail(409, "Kegiatan ini bertabrakan dengan jadwal tetap. Izinkan menimpa jadwal tetap dulu.");
    if (plan.issues.length) return fail(409, "Validasi gagal: " + plan.issues[0].message);
    if (plan.atRisk.length && !g.body.accept_risk) return fail(409, "Ada deadline yang terancam. Pilih solusinya dulu.");
    const summary = g.body.summary?.trim() || describeSudden(plan, state.profile.timezone);
    const logId = await applySudden(g.supabase, g.user.id, plan, state.blocks, summary);
    return NextResponse.json({ ok: true, reschedule_log_id: logId });
  } catch {
    return fail(500, "Perubahan gagal disimpan. Coba lagi.");
  }
}
