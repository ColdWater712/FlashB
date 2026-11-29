import type { Metadata } from "next";
import { loadProfile } from "@/lib/data";
import { getVapidPublicKey, isPushConfigured } from "@/lib/push";
import { getUser } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const [profile, subRes] = await Promise.all([
    loadProfile(supabase, user.id),
    supabase.from("push_subscriptions").select("reminder_minutes, notify_on_start").eq("user_id", user.id).limit(1).maybeSingle(),
  ]);

  return (
    <SettingsClient
      profile={profile}
      email={user.email ?? ""}
      push={{
        configured: isPushConfigured(),
        vapidPublicKey: getVapidPublicKey(),
        reminderMinutes: subRes.data?.reminder_minutes ?? 10,
        notifyOnStart: subRes.data?.notify_on_start ?? true,
      }}
    />
  );
}
