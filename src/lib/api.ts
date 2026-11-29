import "server-only";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { getUser } from "@/lib/supabase/server";

export function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** Autentikasi + validasi body. Mengembalikan Response bila gagal. */
export async function guard<T>(request: Request | null, schema?: ZodType<T>) {
  if (!isSupabaseConfigured) return { response: fail(503, "Supabase belum dikonfigurasi.") } as const;
  const { supabase, user } = await getUser();
  if (!user) return { response: fail(401, "Sesi berakhir. Silakan masuk lagi.") } as const;
  let body = undefined as T;
  if (schema && request) {
    const raw = await request.json().catch(() => null);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { response: fail(400, parsed.error.issues[0]?.message ?? "Data tidak valid.") } as const;
    body = parsed.data;
  }
  return { supabase, user, body } as const;
}
