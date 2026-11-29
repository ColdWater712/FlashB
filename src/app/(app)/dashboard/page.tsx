import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/dashboard/skeleton";
import { Dashboard } from "@/components/dashboard/dashboard";
import { isAiConfigured } from "@/lib/ai";
import { loadCategories, loadLatestLog, loadState } from "@/lib/data";
import { fixedOccurrences, skippedOccurrences } from "@/lib/engine/core";
import { requestNow } from "@/lib/request-time";
import { getUser } from "@/lib/supabase/server";
import { addDays, isDateString, localDate, zonedToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

type Params = Promise<{ start?: string; view?: string; autogen?: string }>;

export default function DashboardPage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardLoader({ searchParams }: { searchParams: Params }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  // Pengguna baru diarahkan ke onboarding sekali (DPPL §6.3 G); "Lewati" juga menandai selesai.
  if (!user.user_metadata?.onboarded) redirect("/onboarding");
  const params = await searchParams;

  const { data: prof } = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
  const tz = prof?.timezone ?? "Asia/Jakarta";
  const now = await requestNow();
  const today = localDate(now, tz);
  const start = isDateString(params.start) ? params.start : today;
  const days = params.view === "1" ? 1 : 7;
  const from = zonedToUtc(start, 0, tz);
  const to = zonedToUtc(addDays(start, days), 0, tz);

  const [state, latestLog, cats] = await Promise.all([loadState(supabase, user.id, from, to), loadLatestLog(supabase), loadCategories(supabase)]);

  return (
    <Dashboard
      autoGenerate={params.autogen === "1"}
      explicitView={params.view === "1" || params.view === "7"}
      data={{
        user: { name: state.profile.name || (user.user_metadata?.name as string) || "", email: user.email ?? "" },
        profile: state.profile,
        start,
        days,
        today,
        now,
        blocks: state.blocks,
        fixed: fixedOccurrences(state.fixed, state.sudden, from, to, tz, state.skips),
        skipped: skippedOccurrences(state.fixed, from, to, tz, state.skips),
        categories: cats.categories,
        sudden: state.sudden,
        tasks: state.tasks,
        latestLog,
        aiConfigured: isAiConfigured(),
      }}
    />
  );
}
