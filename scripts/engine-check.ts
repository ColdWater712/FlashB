/**
 * Uji skenario DPPL §8.1 terhadap mesin deterministik.
 * Jalankan: npx tsx scripts/engine-check.ts
 */
import { fixedOccurrences, skippedOccurrences } from "@/lib/engine/core";
import { generateSchedule, planSudden, type EngineInput } from "@/lib/engine/schedule";
import { fmtStamp, zonedToUtc } from "@/lib/time";
import type { Profile, ScheduleBlock, Task } from "@/lib/types";

const tz = "Asia/Jakarta";
const at = (date: string, time: string) => {
  const [h, m] = time.split(":").map(Number);
  return zonedToUtc(date, h * 60 + m, tz);
};
const iso = (ms: number) => new Date(ms).toISOString();
const profile: Profile = { id: "u", name: "Uji", timezone: tz, wake_time: "06:00", sleep_time: "23:00", peak_focus_period: "MORNING", buffer_minutes: 0, ai_mode: "OFFLINE" };
const task = (id: string, title: string, minutes: number, priority: Task["priority"], deadline: number, extra: Partial<Task> = {}): Task => ({
  id, title, description: "", target_duration_minutes: minutes, remaining_minutes: minutes, priority, deadline: iso(deadline),
  is_splittable: false, min_chunk_minutes: 30, status: "PENDING", ...extra,
});
const block = (id: string, t: Task, start: number, end: number): ScheduleBlock => ({
  id, task_id: t.id, sudden_event_id: null, block_type: "TASK", title: t.title, start_time: iso(start), end_time: iso(end), is_locked: false, status: "SCHEDULED",
});
let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
  if (!ok) failed++;
};
const now = at("2026-11-30", "07:00"); // Senin pagi

// TC-01: generate 7 hari
{
  const tasks = [
    task("a", "Laporan Akhir", 180, "CRITICAL", at("2026-12-02", "23:59")),
    task("b", "Belajar UI", 120, "MEDIUM", at("2026-12-04", "18:00")),
    task("c", "Riset Jurnal", 240, "HIGH", at("2026-12-05", "12:00"), { is_splittable: true, min_chunk_minutes: 60 }),
    task("d", "Rapikan Catatan", 60, "LOW", at("2026-12-06", "21:00")),
    task("e", "Latihan Soal", 90, "HIGH", at("2026-12-01", "20:00")),
  ];
  const fixed = [1, 2, 3, 4, 5].map((dow) => ({ id: `k${dow}`, title: "Kuliah", day_of_week: dow, start_time: "08:00", end_time: "16:00", is_recurring: true, specific_date: null, is_active: true }));
  const input: EngineInput = { now, profile: { ...profile, buffer_minutes: 15 }, fixed, sudden: [], blocks: [], tasks };
  const r = generateSchedule(input, at("2026-11-30", "00:00"), at("2026-12-07", "00:00"));
  check("TC-01 semua tugas terjadwal", r.warnings.length === 0, r.warnings.map((w) => w.message).join("; "));
  check("TC-01 tanpa bentrok & deadline aman", r.issues.length === 0, r.issues.map((i) => i.message).join("; "));
  for (const c of r.created) console.log(`        ${c.title}: ${fmtStamp(Date.parse(c.start_time), tz)} – ${fmtStamp(Date.parse(c.end_time), tz)}`);
}

// TC-02: kegiatan mendadak, slot kosong tersedia
{
  const a = task("a", "Tugas A", 120, "HIGH", at("2026-12-02", "23:59"));
  const blocks = [block("ba", a, at("2026-12-01", "10:00"), at("2026-12-01", "12:00"))];
  const plan = planSudden({ now, profile, fixed: [], sudden: [], blocks, tasks: [a] }, { title: "Rapat dosen", notes: "", start: at("2026-12-01", "10:00"), end: at("2026-12-01", "12:00"), override_fixed: false });
  const m = plan.moves[0];
  check("TC-02 Tugas A dipindah langsung", plan.moves.length === 1 && m.reason === "DIRECT" && plan.allSafe, m ? `→ ${fmtStamp(m.to![0].start, tz)}` : "tidak ada");
  check("TC-02 tidak bertabrakan dengan rapat", !!m && (m.to![0].end <= at("2026-12-01", "10:00") || m.to![0].start >= at("2026-12-01", "12:00")));
}

// TC-03: cascading priority — Selasa & Rabu penuh
{
  const a = task("a", "Tugas A", 120, "HIGH", at("2026-12-02", "23:59"));
  const b = task("b", "Tugas B", 120, "LOW", at("2026-12-04", "23:59"));
  const filler = task("f", "Kerja", 1, "CRITICAL", at("2026-12-10", "00:00"));
  const fixed = [2, 3].map((dow) => ({ id: `w${dow}`, title: "Kerja", day_of_week: dow, start_time: "06:00", end_time: "23:00", is_recurring: true, specific_date: null, is_active: true }));
  // Selasa & Rabu penuh oleh kerja kecuali slot A (Sel 10-12) dan slot B (Rab 14-16)
  fixed[0] = { ...fixed[0], start_time: "12:00" };
  const extra = [
    { id: "w2b", title: "Kerja", day_of_week: 2, start_time: "06:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "w3b", title: "Kerja", day_of_week: 3, start_time: "16:00", end_time: "23:00", is_recurring: true, specific_date: null, is_active: true },
    { id: "m1", title: "Kerja", day_of_week: 1, start_time: "06:00", end_time: "23:00", is_recurring: true, specific_date: null, is_active: true },
  ];
  fixed[1] = { ...fixed[1], end_time: "14:00" };
  const blocks = [block("ba", a, at("2026-12-01", "10:00"), at("2026-12-01", "12:00")), block("bb", b, at("2026-12-02", "14:00"), at("2026-12-02", "16:00"))];
  const plan = planSudden(
    { now: at("2026-12-01", "06:00"), profile, fixed: [...fixed, ...extra], sudden: [], blocks, tasks: [a, b, filler] },
    { title: "Rapat mendadak", notes: "", start: at("2026-12-01", "10:00"), end: at("2026-12-01", "12:00"), override_fixed: false },
  );
  const ma = plan.moves.find((m) => m.taskId === "a");
  const mb = plan.moves.find((m) => m.taskId === "b");
  check("TC-03 Tugas A mengambil slot Tugas B", ma?.reason === "PREEMPT" && ma.to![0].start === at("2026-12-02", "14:00"), ma ? `${ma.reason} → ${fmtStamp(ma.to![0].start, tz)}` : "tidak ada");
  check("TC-03 Tugas B tergeser ke Kamis/Jumat", mb?.reason === "BUMPED" && mb.to![0].start >= at("2026-12-03", "00:00"), mb?.to ? `→ ${fmtStamp(mb.to[0].start, tz)}` : "tidak ada");
  check("TC-03 tidak ada deadline terlewati", plan.allSafe, plan.issues.map((i) => i.message).join("; "));
}

// TC-04: overbooked — wajib peringatan, bukan diam-diam lewat deadline
{
  const a = task("a", "Laporan", 180, "CRITICAL", at("2026-11-30", "13:00"));
  const blocks = [block("ba", a, at("2026-11-30", "09:00"), at("2026-11-30", "12:00"))];
  const fixed = [{ id: "x", title: "Kuliah", day_of_week: 1, start_time: "12:00", end_time: "23:00", is_recurring: true, specific_date: null, is_active: true }];
  const plan = planSudden({ now, profile, fixed, sudden: [], blocks, tasks: [a] }, { title: "Darurat", notes: "", start: at("2026-11-30", "07:00"), end: at("2026-11-30", "12:00"), override_fixed: false });
  check("TC-04 ditandai DEADLINE_AT_RISK", plan.atRisk.length === 1 && !plan.allSafe && plan.moves.length === 0);
  check("TC-04 ada saran solusi", plan.suggestions.length > 0, plan.suggestions.join(" | "));
}

// Bentrok jadwal tetap butuh konfirmasi
{
  const fixed = [{ id: "k", title: "Kuliah RPL", day_of_week: 2, start_time: "08:00", end_time: "10:00", is_recurring: true, specific_date: null, is_active: true }];
  const ev = { title: "Rapat", notes: "", start: at("2026-12-01", "09:00"), end: at("2026-12-01", "11:00"), override_fixed: false };
  const p1 = planSudden({ now, profile, fixed, sudden: [], blocks: [], tasks: [] }, ev);
  const p2 = planSudden({ now, profile, fixed, sudden: [], blocks: [], tasks: [] }, { ...ev, override_fixed: true });
  check("Bentrok jadwal tetap meminta konfirmasi", p1.needsOverride && p1.fixedConflicts.length === 1);
  check("Override menimpa jadwal tetap tanpa bentrok", !p2.needsOverride && p2.issues.length === 0, p2.issues.map((i) => i.message).join("; "));
}

// Libur sekali: kemunculan pada satu tanggal kosong, minggu berikutnya tetap terisi
{
  const fixed = [{ id: "k", title: "Kuliah RPL", day_of_week: 2, start_time: "08:00", end_time: "12:00", is_recurring: true, specific_date: null, is_active: true }];
  const skips = [{ fixed_schedule_id: "k", date: "2026-12-01" }];
  const occ = fixedOccurrences(fixed, [], at("2026-11-30", "00:00"), at("2026-12-14", "00:00"), tz, skips);
  const gone = skippedOccurrences(fixed, at("2026-11-30", "00:00"), at("2026-12-14", "00:00"), tz, skips);
  check("Libur sekali: Sel 1 Des kosong", !occ.some((o) => o.date === "2026-12-01") && gone.length === 1 && gone[0].date === "2026-12-01");
  check("Libur sekali: Sel 8 Des tetap ada", occ.some((o) => o.date === "2026-12-08"));
  const a = task("a", "Tugas A", 180, "HIGH", at("2026-12-01", "12:00"));
  const busyProfile = { ...profile, wake_time: "08:00", sleep_time: "12:00" };
  const r1 = generateSchedule({ now: at("2026-12-01", "07:00"), profile: busyProfile, fixed, sudden: [], blocks: [], tasks: [a] }, at("2026-12-01", "00:00"), at("2026-12-02", "00:00"));
  const r2 = generateSchedule({ now: at("2026-12-01", "07:00"), profile: busyProfile, fixed, skips, sudden: [], blocks: [], tasks: [a] }, at("2026-12-01", "00:00"), at("2026-12-02", "00:00"));
  check("Libur sekali: slot terpakai untuk tugas", r1.created.length === 0 && r2.created.length === 1, r2.created[0] ? `→ ${fmtStamp(Date.parse(r2.created[0].start_time), tz)}` : "");
}

process.exit(failed ? 1 : 0);
