"use client";

import { useMemo, useState } from "react";
import { Dashboard, type DashboardData } from "@/components/dashboard/dashboard";
import type { DashboardApi } from "@/components/dashboard/api";
import { fixedOccurrences, skippedOccurrences } from "@/lib/engine/core";
import { generateSchedule, planSudden } from "@/lib/engine/schedule";
import { addDays, localDate, nowMs, parseHM, zonedToUtc } from "@/lib/time";
import type { FixedSchedule, Profile, ScheduleBlock, Task } from "@/lib/types";

const tz = "Asia/Jakarta";
const iso = (ms: number) => new Date(ms).toISOString();

/** Data contoh — semua nama dan jadwal sintetis. */
function seed(now: number) {
  const today = localDate(now, tz);
  // Hari ke-1 = besok; semua data contoh ada di 7 hari ke depan.
  const at = (dayOffset: number, time: string) => zonedToUtc(addDays(today, dayOffset), parseHM(time), tz);
  const profile: Profile = { id: "demo", name: "Rani Pratiwi", timezone: tz, wake_time: "06:00", sleep_time: "23:00", peak_focus_period: "MORNING", buffer_minutes: 15, ai_mode: "OFFLINE" };
  const fixed: FixedSchedule[] = [
    { id: "f1", title: "Kuliah Basis Data", category_id: "c1", day_of_week: 1, start_time: "08:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "f2", title: "Kuliah RPL", category_id: "c1", day_of_week: 2, start_time: "08:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "f3", title: "Kuliah Basis Data", category_id: "c1", day_of_week: 3, start_time: "08:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "f4", title: "Kuliah Statistika", category_id: "c1", day_of_week: 4, start_time: "08:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "f5", title: "Shift kerja paruh waktu", category_id: "c2", day_of_week: 5, start_time: "12:00", end_time: "16:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "f6", title: "Olahraga", category_id: "c4", day_of_week: 0, start_time: "16:00", end_time: "17:30", is_recurring: true, specific_date: null, is_active: true },
  ];
  const t = (id: string, title: string, minutes: number, priority: Task["priority"], deadline: number, extra: Partial<Task> = {}): Task => ({
    id, title, description: "", target_duration_minutes: minutes, remaining_minutes: minutes, priority, deadline: iso(deadline), is_splittable: false, min_chunk_minutes: 30, status: "SCHEDULED", ...extra,
  });
  const tasks: Task[] = [
    t("t1", "Laporan Akhir", 120, "CRITICAL", at(3, "23:59")),
    t("t2", "Riset Jurnal", 240, "HIGH", at(6, "12:00"), { is_splittable: true, min_chunk_minutes: 60 }),
    t("t3", "Belajar UI", 120, "MEDIUM", at(5, "18:00")),
    t("t4", "Rapikan Catatan", 60, "LOW", at(7, "21:00"), { status: "PENDING" }),
    t("t5", "Coding Tugas Besar", 240, "HIGH", at(7, "23:00"), { is_splittable: true, min_chunk_minutes: 60 }),
  ];
  const b = (id: string, task: Task, s: number, e: number, extra: Partial<ScheduleBlock> = {}): ScheduleBlock => ({
    id, task_id: task.id, sudden_event_id: null, block_type: "TASK", title: task.title, start_time: iso(s), end_time: iso(e), is_locked: false, status: "SCHEDULED", ...extra,
  });
  const blocks: ScheduleBlock[] = [
    b("b1", tasks[1], at(1, "10:30"), at(1, "12:30"), { title: "Riset Jurnal (1/2)" }),
    b("b2", tasks[4], at(1, "13:30"), at(1, "15:30"), { title: "Coding Tugas Besar (1/2)" }),
    b("b3", tasks[0], at(2, "10:00"), at(2, "12:00")),
    b("b4", tasks[4], at(2, "13:30"), at(2, "15:30"), { title: "Coding Tugas Besar (2/2)", is_locked: true }),
    b("b5", tasks[1], at(3, "14:00"), at(3, "16:00"), { title: "Riset Jurnal (2/2)" }),
    b("b6", tasks[2], at(4, "13:00"), at(4, "15:00")),
  ];
  return { profile, fixed, tasks, blocks, today };
}

export function PreviewClient() {
  const [now] = useState(nowMs);
  const s = useMemo(() => seed(now), [now]);
  const [blocks, setBlocks] = useState(s.blocks);
  const [tasks, setTasks] = useState(s.tasks);
  const [skips, setSkips] = useState<{ fixed_schedule_id: string; date: string }[]>([]);
  const [range, setRange] = useState({ start: s.today, days: 7 });
  const from = zonedToUtc(range.start, 0, tz);
  const to = zonedToUtc(addDays(range.start, range.days), 0, tz);

  const engine = () => ({ now, profile: s.profile, fixed: s.fixed, skips, sudden: [], blocks, tasks });
  const api: DashboardApi = {
    async addTask(p) {
      setTasks((ts) => [...ts, { ...p, id: `t${ts.length + 1}`, remaining_minutes: p.target_duration_minutes, status: "PENDING" }]);
      return { ok: true, data: {} };
    },
    async updateTask(id, p) {
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p, remaining_minutes: p.target_duration_minutes } : t)));
      return { ok: true, data: "Tugas diperbarui (pratinjau)." };
    },
    async deleteTask(id) {
      setTasks((ts) => ts.filter((t) => t.id !== id));
      setBlocks((bs) => bs.filter((b) => b.task_id !== id));
      return { ok: true, data: "Tugas dihapus (pratinjau)." };
    },
    async previewSudden(e) {
      const plan = planSudden(engine(), { title: e.title, notes: e.notes, start: Date.parse(e.start_time), end: Date.parse(e.end_time), override_fixed: e.override_fixed });
      return { ok: true, data: { plan, explanation: null } };
    },
    async confirmSudden() {
      return { ok: false, error: "Pratinjau UI: menyimpan butuh Supabase." };
    },
    async parseSudden() {
      return { ok: false, error: "Pratinjau UI: AI tidak aktif. Gunakan Form cepat." };
    },
    async generate(start, days) {
      const result = generateSchedule(engine(), zonedToUtc(start, 0, tz), zonedToUtc(addDays(start, days), 0, tz));
      return { ok: true, data: { result, summary: "Pratinjau dihitung di browser." } };
    },
    async blockAction(id, action) {
      setBlocks((bs) =>
        action === "remove"
          ? bs.filter((x) => x.id !== id)
          : bs.map((x) => (x.id === id ? { ...x, ...(action === "done" ? { status: "DONE" as const } : { is_locked: action === "lock" }) } : x)),
      );
      return { ok: true, data: {} };
    },
    async undo() {
      return { ok: false, error: "Pratinjau UI: belum ada penyesuaian." };
    },
    async skipFixed(fixedId, date) {
      setSkips((xs) => [...xs, { fixed_schedule_id: fixedId, date }]);
      return { ok: true, data: `Nonaktif untuk ${date.slice(8, 10)}/${date.slice(5, 7)}. Minggu-minggu lainnya tetap berjalan.` };
    },
    async restoreFixed(fixedId, date) {
      setSkips((xs) => xs.filter((x) => !(x.fixed_schedule_id === fixedId && x.date === date)));
      return { ok: true, data: "Jadwal tetap pada tanggal itu aktif lagi." };
    },
  };

  const data: DashboardData = {
    user: { name: s.profile.name, email: "rani@contoh.id" },
    profile: s.profile,
    start: range.start,
    days: range.days,
    today: s.today,
    now,
    blocks,
    fixed: fixedOccurrences(s.fixed, [], from, to, tz, skips),
    skipped: skippedOccurrences(s.fixed, from, to, tz, skips),
    categories: [
      { id: "c1", name: "Kuliah", color: "#7c8cff" },
      { id: "c2", name: "Kerja", color: "#3cbfae" },
      { id: "c3", name: "Ibadah", color: "#9d8cff" },
      { id: "c4", name: "Olahraga", color: "#a3c95a" },
    ],
    sudden: [],
    tasks,
    latestLog: null,
    aiConfigured: false,
  };
  return <Dashboard data={data} api={api} onNavigate={(start, days) => setRange({ start, days })} />;
}
