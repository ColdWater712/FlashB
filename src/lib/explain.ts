import "server-only";
import { askAi } from "@/lib/ai";
import type { GenerateResult, SuddenPlan } from "@/lib/engine/schedule";
import { fmtStamp, fmtTime } from "@/lib/time";
import type { Profile } from "@/lib/types";

/** Ringkasan deterministik — selalu tersedia, juga saat AI mati. */
export function describeSudden(plan: SuddenPlan, tz: string) {
  const ev = plan.event;
  const when = `${fmtStamp(ev.start, tz)}–${fmtTime(ev.end, tz)}`;
  if (!plan.moves.length && !plan.atRisk.length) return `"${ev.title}" (${when}) masuk ke slot kosong. Tidak ada jadwal lain yang bergeser.`;
  const parts = plan.moves.map((m) => {
    const to = m.to!.map((i) => fmtStamp(i.start, tz)).join(" dan ");
    const deadline = fmtStamp(Date.parse(m.deadline), tz);
    if (m.reason === "PREEMPT") return `"${m.title}" pindah ke ${to}, memakai slot "${m.related}" yang prioritasnya lebih rendah (deadline ${deadline} aman)`;
    if (m.reason === "BUMPED") return `"${m.title}" mengalah ke ${to}, masih sebelum deadline ${deadline}`;
    return `"${m.title}" pindah ke ${to}, masih sebelum deadline ${deadline}`;
  });
  const risk = plan.atRisk.map((m) => `"${m.title}" tidak muat sebelum deadline ${fmtStamp(Date.parse(m.deadline), tz)}`);
  return `"${ev.title}" (${when}) menggeser jadwal. ${[...parts, ...risk].join("; ")}.`;
}

export async function explainSudden(plan: SuddenPlan, profile: Profile) {
  const fallback = describeSudden(plan, profile.timezone);
  if (!plan.moves.length && !plan.atRisk.length) return { text: fallback, provider: null };
  const tz = profile.timezone;
  const compact = {
    kegiatan: { judul: plan.event.title, mulai: fmtStamp(plan.event.start, tz), selesai: fmtTime(plan.event.end, tz) },
    dipindah: plan.moves.map((m) => ({
      judul: m.title,
      prioritas: m.priority,
      dari: fmtStamp(m.from.start, tz),
      ke: m.to!.map((i) => fmtStamp(i.start, tz)),
      deadline: fmtStamp(Date.parse(m.deadline), tz),
      alasan: m.reason,
      terkait: m.related ?? null,
    })),
    berisiko: plan.atRisk.map((m) => ({ judul: m.title, deadline: fmtStamp(Date.parse(m.deadline), tz) })),
  };
  const ai = await askAi(
    `Kamu asisten jadwal FlashB. Jelaskan perubahan jadwal berikut kepada pengguna dalam 1–2 kalimat bahasa Indonesia yang singkat dan konkret. ` +
      `Sebut jam baru dan bahwa deadline masih aman (atau terancam). Jangan menambah fakta atau jam lain. ` +
      `Alasan: DIRECT = pindah ke slot kosong, PREEMPT = mengambil slot tugas prioritas lebih rendah, BUMPED = digeser oleh tugas prioritas lebih tinggi.\n` +
      JSON.stringify(compact),
    profile.ai_mode,
  );
  return ai ? { text: ai.text.slice(0, 500), provider: ai.provider } : { text: fallback, provider: null };
}

export function describeGenerate(result: GenerateResult) {
  const tasks = new Set(result.created.map((c) => c.task_id)).size;
  const risk = result.warnings.filter((w) => w.kind === "DEADLINE_AT_RISK").length;
  if (!result.created.length && !risk) return "Tidak ada tugas yang perlu dijadwalkan di rentang ini.";
  return `${tasks} tugas disusun ke ${result.created.length} blok, mendahulukan deadline terdekat dan prioritas tertinggi.${
    risk ? ` ${risk} tugas tidak muat sebelum deadline.` : " Semua deadline aman."
  }`;
}
