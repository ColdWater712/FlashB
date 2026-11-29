import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadCategories, loadProfile } from "@/lib/data";
import { requestNow } from "@/lib/request-time";
import { getUser } from "@/lib/supabase/server";
import { localDate, localMinutes } from "@/lib/time";
import type { FixedSchedule } from "@/lib/types";
import { NonaktifClient } from "./nonaktif-client";

export const metadata: Metadata = { title: "Nonaktifkan tanggal" };

export default async function NonaktifPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [profile, { data: routine }, skipsRes, cats] = await Promise.all([
    loadProfile(supabase, user.id),
    supabase.from("fixed_schedules").select("*").eq("id", id).maybeSingle(),
    supabase.from("fixed_schedule_exceptions").select("date").eq("fixed_schedule_id", id).order("date"),
    loadCategories(supabase),
  ]);
  if (!routine) notFound();
  const now = await requestNow();
  const r = routine as FixedSchedule;

  return (
    <NonaktifClient
      routine={r}
      category={r.category_id ? (cats.categories.find((c) => c.id === r.category_id) ?? null) : null}
      offDates={(skipsRes.data ?? []).map((x) => String(x.date))}
      ready={!skipsRes.error}
      today={localDate(now, profile.timezone)}
      nowMin={localMinutes(now, profile.timezone)}
    />
  );
}
