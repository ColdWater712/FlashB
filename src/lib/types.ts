export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export const PRIORITY_VALUE: Record<Priority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  CRITICAL: "Kritis",
};

export interface Profile {
  id: string;
  name: string;
  timezone: string;
  wake_time: string; // "HH:MM"
  sleep_time: string;
  peak_focus_period: "MORNING" | "AFTERNOON" | "NIGHT";
  buffer_minutes: number;
  ai_mode: "AUTO" | "GEMINI" | "OFFLINE";
}

export interface FixedSchedule {
  id: string;
  title: string;
  day_of_week: number | null; // 0 = Minggu
  start_time: string; // "HH:MM" waktu lokal
  end_time: string;
  is_recurring: boolean;
  specific_date: string | null; // "YYYY-MM-DD"
  is_active: boolean;
  /** Kategori (null = tanpa kategori; juga null bila migrasi 0004 belum dijalankan). */
  category_id?: string | null;
}

/** Kategori jadwal tetap: bawaan (Kuliah, Kerja, ...) atau buatan pengguna. */
export interface Category {
  id: string;
  name: string;
  color: string; // #rrggbb
}

/** Pilihan warna kategori. Merah, kuning, hijau, dan biru utama sengaja tidak dipakai karena punya arti status. */
export const CATEGORY_COLORS = ["#7c8cff", "#3cbfae", "#9d8cff", "#a3c95a", "#e879b9", "#4cc3e8", "#c9a27a", "#8a929d"];

/** Libur sekali: satu kemunculan jadwal tetap pada tanggal tertentu dikosongkan. */
export interface FixedSkip {
  id: string;
  fixed_schedule_id: string;
  date: string; // YYYY-MM-DD
}

export interface Task {
  id: string;
  title: string;
  description: string;
  target_duration_minutes: number;
  remaining_minutes: number;
  priority: Priority;
  deadline: string; // ISO
  is_splittable: boolean;
  min_chunk_minutes: number;
  status: "PENDING" | "SCHEDULED" | "DONE" | "DEADLINE_AT_RISK";
  /** Kategori tugas (null = tanpa kategori; juga null bila migrasi 0006 belum dijalankan). */
  category_id?: string | null;
}

export interface SuddenEvent {
  id: string;
  title: string;
  notes: string;
  start_time: string;
  end_time: string;
  override_fixed: boolean;
}

export interface ScheduleBlock {
  id: string;
  task_id: string | null;
  sudden_event_id: string | null;
  block_type: "TASK" | "SUDDEN" | "BREAK";
  title: string;
  start_time: string;
  end_time: string;
  is_locked: boolean;
  status: "SCHEDULED" | "DONE";
}

export interface RescheduleLog {
  id: string;
  kind: "SUDDEN" | "GENERATE";
  ai_summary: string;
  changes_diff: ChangesDiff;
  undone_at: string | null;
  created_at: string;
}

/** Disimpan di reschedule_logs.changes_diff — cukup untuk Undo dan untuk "Lihat perubahan". */
export interface ChangesDiff {
  before: ScheduleBlock[]; // blok yang diubah/dihapus, dalam kondisi sebelum perubahan
  createdBlockIds: string[];
  suddenEventId?: string;
  moves: MoveSummary[];
}

export interface MoveSummary {
  title: string;
  from: { start: string; end: string } | null;
  to: { start: string; end: string }[] | null;
}

/** Blok jadwal tetap yang dihitung dari fixed_schedules untuk rentang tampilan (tidak disimpan). */
export interface FixedOccurrence {
  fixedId: string;
  title: string;
  /** Tanggal lokal kemunculan (YYYY-MM-DD). */
  date: string;
  categoryId?: string | null;
  start: number;
  end: number;
}
