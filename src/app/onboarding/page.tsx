import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadProfile } from "@/lib/data";
import { requestNow } from "@/lib/request-time";
import { getUser } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Mulai" };

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" aria-busy="true" />}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  if (user.user_metadata?.onboarded) redirect("/dashboard");
  const profile = await loadProfile(supabase, user.id);
  const name = profile.name || (user.user_metadata?.name as string) || "";
  return <OnboardingWizard name={name} tz={profile.timezone} today={localDate(await requestNow(), profile.timezone)} />;
}
