import type { Metadata } from "next";
import { loadProfile } from "@/lib/data";
import { getUser } from "@/lib/supabase/server";
import type { RescheduleLog } from "@/lib/types";
import { HistoryClient } from "./history-client";

export const metadata: Metadata = { title: "Riwayat" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const params = await searchParams;
  const profile = await loadProfile(supabase, user.id);
  let q = supabase.from("reschedule_logs").select("*").order("created_at", { ascending: false }).limit(100);
  if (params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)) q = q.gte("created_at", `${params.from}T00:00:00Z`);
  if (params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)) q = q.lte("created_at", `${params.to}T23:59:59Z`);
  const { data } = await q;
  return <HistoryClient logs={(data ?? []) as RescheduleLog[]} tz={profile.timezone} from={params.from ?? ""} to={params.to ?? ""} />;
}
