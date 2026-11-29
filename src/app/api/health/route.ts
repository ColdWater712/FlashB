import { NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/env";

/**
 * Health check ringan untuk monitoring & keep-alive Supabase free tier.
 * Mem-ping endpoint REST & Auth Supabase tanpa membuka data pengguna (aman tanpa login).
 */
export async function GET() {
  const started = Date.now();
  const ts = new Date(started).toISOString();

  if (!isSupabaseConfigured) {
    return NextResponse.json(
      { ok: false, supabase: "unconfigured", ms: Date.now() - started, ts },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const headers = { apikey: supabaseKey };

    const [restRes, authRes] = await Promise.all([
      fetch(`${supabaseUrl}/rest/v1/`, { method: "HEAD", headers, cache: "no-store", signal: controller.signal }),
      fetch(`${supabaseUrl}/auth/v1/health`, { method: "GET", headers, cache: "no-store", signal: controller.signal }),
    ]);
    clearTimeout(timer);

    const healthy = restRes.ok && authRes.ok;
    return NextResponse.json(
      {
        ok: healthy,
        supabase: healthy ? "up" : "degraded",
        rest: restRes.status,
        auth: authRes.status,
        ms: Date.now() - started,
        ts,
      },
      { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, supabase: "down", ms: Date.now() - started, ts },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
