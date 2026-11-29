import type { Metadata } from "next";
import { loadCategories, loadProfile } from "@/lib/data";
import { requestNow } from "@/lib/request-time";
import { getUser } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";
import type { Task } from "@/lib/types";
import { TasksClient } from "./tasks-client";

export const metadata: Metadata = { title: "Tugas" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ status?: string; sort?: string }> }) {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const params = await searchParams;
  const profile = await loadProfile(supabase, user.id);
  const now = await requestNow();
  const [{ data: tasks }, { data: blocks }, cats] = await Promise.all([
    supabase.from("tasks").select("*").order("deadline"),
    supabase.from("schedule_blocks").select("task_id,end_time").eq("block_type", "TASK").eq("status", "SCHEDULED").gte("end_time", new Date(now).toISOString()),
    loadCategories(supabase),
  ]);
  const scheduled = [...new Set((blocks ?? []).map((b) => b.task_id as string))];

  return (
    <TasksClient
      tasks={(tasks ?? []) as Task[]}
      scheduledIds={scheduled}
      categories={cats.categories}
      tz={profile.timezone}
      today={localDate(now, profile.timezone)}
      now={now}
      status={params.status ?? "all"}
      sort={params.sort ?? "urgency"}
    />
  );
}
