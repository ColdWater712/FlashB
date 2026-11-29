"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string; email?: string };

const credentials = z.object({
  email: z.string().trim().email("Format email belum benar."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter."),
});

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

function translate(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email atau kata sandi salah.";
  if (/email not confirmed/i.test(message)) return "Email belum dikonfirmasi. Buka tautan konfirmasi di kotak masuk Anda.";
  if (/already registered|already exists/i.test(message)) return "Email ini sudah terdaftar. Silakan masuk.";
  if (/rate limit/i.test(message)) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  return "Tidak bisa memproses permintaan. Coba lagi sebentar lagi.";
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  if (!isSupabaseConfigured) return { error: "Supabase belum dikonfigurasi. Isi .env.local terlebih dahulu.", email };
  const parsed = credentials.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: translate(error.message), email };
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  if (!isSupabaseConfigured) return { error: "Supabase belum dikonfigurasi. Isi .env.local terlebih dahulu.", email };
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Isi nama Anda.", email };
  const parsed = credentials.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { data: { name }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: translate(error.message), email };
  if (!data.session) {
    return { notice: `Kami mengirim tautan konfirmasi ke ${parsed.data.email}. Buka tautan itu, lalu masuk.`, email };
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
