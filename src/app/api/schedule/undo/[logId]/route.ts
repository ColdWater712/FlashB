import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/api";
import { undoLog } from "@/lib/services";

export async function POST(_request: Request, { params }: { params: Promise<{ logId: string }> }) {
  const g = await guard(null);
  if ("response" in g) return g.response;
  const { logId } = await params;
  const result = await undoLog(g.supabase, g.user.id, logId);
  if (!result.ok) return fail(409, result.error);
  return NextResponse.json({ ok: true });
}
