import { notFound } from "next/navigation";
import { RoutinesClient } from "@/app/(app)/(pages)/routines/routines-client";

/** Pratinjau UI Jadwal Tetap dengan data contoh (hanya `npm run dev`). Menyimpan butuh sesi Supabase. */
export default function RoutinesPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  const r = (id: string, title: string, day: number, start: string, end: string, category_id: string | null) => ({
    id,
    title,
    day_of_week: day,
    start_time: start,
    end_time: end,
    is_recurring: true,
    specific_date: null,
    is_active: true,
    category_id,
  });
  return (
    <div className="flex h-dvh flex-col">
      <RoutinesClient
        routines={[
          r("a1", "Kuliah Basis Data", 1, "08:00", "10:00", "c1"),
          r("a2", "Kuliah RPL", 2, "08:00", "10:00", "c1"),
          r("a3", "Shift kerja", 5, "12:00", "16:00", "c2"),
          r("a4", "Sholat Jumat", 5, "11:30", "13:00", "c3"),
          r("a5", "Rapat BEM", 3, "16:00", "18:00", null),
        ]}
        rhythm={{ wake_time: "06:00", sleep_time: "23:00", peak_focus_period: "MORNING" }}
        conflicts={[]}
        skips={[{ id: "s1", fixed_schedule_id: "a2", date: "2026-12-01" }]}
        today="2026-11-29"
        categories={[
          { id: "c1", name: "Kuliah", color: "#7c8cff" },
          { id: "c2", name: "Kerja", color: "#3cbfae" },
          { id: "c3", name: "Ibadah", color: "#9d8cff" },
          { id: "c4", name: "Olahraga", color: "#a3c95a" },
          { id: "c5", name: "Pribadi", color: "#e879b9" },
        ]}
        categoriesReady
      />
    </div>
  );
}
