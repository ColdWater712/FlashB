import { deleteTask, restoreOccurrence, skipOccurrence, updateTask } from "@/app/(app)/(pages)/actions";
import type { GenerateResult, SuddenPlan } from "@/lib/engine/schedule";

export interface SuddenPayload {
  title: string;
  notes: string;
  start_time: string;
  end_time: string;
  override_fixed: boolean;
}

export interface TaskPayload {
  title: string;
  description: string;
  target_duration_minutes: number;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  deadline: string;
  is_splittable: boolean;
  min_chunk_minutes: number;
  category_id?: string | null;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export interface DashboardApi {
  addTask(task: TaskPayload): Promise<Result<unknown>>;
  updateTask(id: string, task: TaskPayload): Promise<Result<string>>;
  deleteTask(id: string): Promise<Result<string>>;
  previewSudden(e: SuddenPayload): Promise<Result<{ plan: SuddenPlan; explanation: { text: string; provider: string | null } | null }>>;
  confirmSudden(e: SuddenPayload, summary: string, acceptRisk: boolean): Promise<Result<{ reschedule_log_id: string }>>;
  parseSudden(text: string): Promise<Result<{ title: string; date: string; start: string; end: string; provider: string }>>;
  generate(startDate: string, days: number, apply: boolean): Promise<Result<{ result: GenerateResult; summary: string }>>;
  blockAction(id: string, action: "done" | "lock" | "unlock" | "remove"): Promise<Result<unknown>>;
  undo(logId: string): Promise<Result<unknown>>;
  /** Libur sekali: kosongkan / kembalikan satu kemunculan jadwal tetap. */
  skipFixed(fixedId: string, date: string): Promise<Result<string>>;
  restoreFixed(fixedId: string, date: string): Promise<Result<string>>;
}

async function call<T>(url: string, method: string, body?: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? "Terjadi kesalahan. Coba lagi." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Tidak terhubung ke server. Periksa koneksi internet Anda." };
  }
}

export const httpApi: DashboardApi = {
  addTask: (task) => call("/api/tasks", "POST", task),
  updateTask: async (id, task) => {
    const r = await updateTask({ id, ...task });
    return r.ok ? { ok: true, data: r.message ?? "Tugas disimpan." } : { ok: false, error: r.error };
  },
  deleteTask: async (id) => {
    const r = await deleteTask(id);
    return r.ok ? { ok: true, data: r.message ?? "Tugas dihapus." } : { ok: false, error: r.error };
  },
  previewSudden: (e) => call("/api/events/sudden/preview", "POST", e),
  confirmSudden: (e, summary, acceptRisk) => call("/api/events/sudden/confirm", "POST", { event: e, summary, accept_risk: acceptRisk }),
  parseSudden: (text) => call("/api/events/sudden/parse", "POST", { text }),
  generate: (start_date, horizon_days, apply) => call("/api/schedule/generate", "POST", { start_date, horizon_days, apply }),
  blockAction: (id, action) => call(`/api/blocks/${id}`, "PATCH", { action }),
  undo: (logId) => call(`/api/schedule/undo/${logId}`, "POST"),
  skipFixed: async (fixedId, date) => {
    const r = await skipOccurrence({ fixedId, date });
    return r.ok ? { ok: true, data: r.message ?? "" } : { ok: false, error: r.error };
  },
  restoreFixed: async (fixedId, date) => {
    const r = await restoreOccurrence({ fixedId, date });
    return r.ok ? { ok: true, data: r.message ?? "" } : { ok: false, error: r.error };
  },
};
