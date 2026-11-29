import { NextResponse } from "next/server";
import { askAi } from "@/lib/ai";
import { guard } from "@/lib/api";
import { loadProfile } from "@/lib/data";

/** POST /api/ai/test — ping ringan ke penyedia AI gratis untuk cek kuota & latensi (Pengaturan → Tes koneksi AI). */
export async function POST() {
  const g = await guard(null);
  if ("response" in g) return g.response;
  const profile = await loadProfile(g.supabase, g.user.id);
  if (profile.ai_mode === "OFFLINE") return NextResponse.json({ ok: false, message: "Mode offline aktif: AI tidak dipanggil, mesin deterministik tetap bekerja." });
  const started = Date.now();
  const ai = await askAi('Balas hanya dengan JSON {"ok": true}.', profile.ai_mode, true);
  const ms = Date.now() - started;
  if (!ai) {
    return NextResponse.json({
      ok: false,
      message: "Tidak ada penyedia AI yang menjawab. Periksa GEMINI_API_KEY / GROQ_API_KEY di .env.local, atau kuota gratisnya sedang habis.",
    });
  }
  return NextResponse.json({ ok: true, provider: ai.provider, ms, message: `Terhubung ke ${ai.provider === "gemini" ? "Gemini" : "Groq"} · ${ms} ms` });
}
