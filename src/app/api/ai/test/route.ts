import { NextResponse } from "next/server";
import { askAi } from "@/lib/ai";
import { guard } from "@/lib/api";

/** POST /api/ai/test — ping ringan ke Groq untuk cek kuota & latensi. */
export async function POST() {
  const g = await guard(null);
  if ("response" in g) return g.response;
  const started = Date.now();
  const ai = await askAi('Balas hanya dengan JSON {"ok": true}.', "AUTO", true);
  const ms = Date.now() - started;
  if (!ai) {
    return NextResponse.json({
      ok: false,
      message: "Groq tidak menjawab. Periksa GROQ_API_KEY di variabel lingkungan server, atau kuota gratisnya sedang habis.",
    });
  }
  return NextResponse.json({ ok: true, provider: ai.provider, ms, message: `Terhubung ke Groq · ${ms} ms` });
}
