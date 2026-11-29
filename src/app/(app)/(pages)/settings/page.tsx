import type { Metadata } from "next";
import { isAiConfigured } from "@/lib/ai";
import { loadProfile } from "@/lib/data";
import { getUser } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const profile = await loadProfile(supabase, user.id);
  return (
    <SettingsClient
      profile={profile}
      email={user.email ?? ""}
      providers={{ gemini: Boolean(process.env.GEMINI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY), any: isAiConfigured() }}
    />
  );
}
