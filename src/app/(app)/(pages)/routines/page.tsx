import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { loadProfile } from "@/lib/data";
import { fixedOccurrences, overlaps, toInterval } from "@/lib/engine/core";
import { getUser } from "@/lib/supabase/server";
import { DAY, fmtStamp, fmtTime, nowMs } from "@/lib/time";
import type { FixedSchedule, ScheduleBlock } from "@/lib/types";
import { RoutinesClient } from "./routines-client";

export const metadata: Metadata = { title: "Rutinitas" };

export default async function RoutinesPage() {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const profile = await loadProfile(supabase, user.id);
  const now = nowMs();
  const [{ data: fixed }, { data: blocks }, { data: sudden }] = await Promise.all([
    supabase.from("fixed_schedules").select("*").order("start_time"),
    supabase
      .from("schedule_blocks")
      .select("*")
      .eq("block_type", "TASK")
      .eq("status", "SCHEDULED")
      .gte("end_time", new Date(now).toISOString())
      .lt("start_time", new Date(now + 7 * DAY).toISOString()),
    supabase.from("sudden_events").select("start_time,end_time,override_fixed").gte("end_time", new Date(now).toISOString()),
  ]);

  // Blok tugas yang kini bertabrakan dengan jadwal tetap (mis. setelah rutinitas baru ditambahkan).
  const occ = fixedOccurrences((fixed ?? []) as FixedSchedule[], sudden ?? [], now, now + 7 * DAY, profile.timezone);
  const conflicts = ((blocks ?? []) as ScheduleBlock[])
    .map((b) => ({ b, hit: occ.find((o) => overlaps(o, toInterval(b))) }))
    .filter((x) => x.hit)
    .map(({ b, hit }) => ({
      id: b.id,
      text: `"${b.title}" (${fmtStamp(Date.parse(b.start_time), profile.timezone)}–${fmtTime(Date.parse(b.end_time), profile.timezone)}) bertabrakan dengan "${hit!.title}"`,
    }));

  return (
    <>
      <PageHeader title="Rutinitas" description="Jadwal tetap yang tidak pernah digeser otomatis, serta jam tidur dan jam fokus Anda." />
      <RoutinesClient
        routines={(fixed ?? []) as FixedSchedule[]}
        rhythm={{ wake_time: profile.wake_time, sleep_time: profile.sleep_time, peak_focus_period: profile.peak_focus_period }}
        conflicts={conflicts}
      />
    </>
  );
}
