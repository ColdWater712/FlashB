import { notFound } from "next/navigation";
import { NonaktifClient } from "@/app/(app)/(pages)/routines/[id]/nonaktif/nonaktif-client";

/** Pratinjau sub-halaman nonaktifkan tanggal (hanya `npm run dev`). Menyimpan butuh sesi Supabase. */
export default function NonaktifPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex h-dvh flex-col">
      <NonaktifClient
        routine={{
          id: "00000000-0000-0000-0000-000000000001",
          title: "Kelas Komputasi Awan",
          day_of_week: 1,
          start_time: "09:30",
          end_time: "12:30",
          is_recurring: true,
          specific_date: null,
          is_active: true,
          category_id: "c1",
        }}
        category={{ id: "c1", name: "Kuliah", color: "#7c8cff" }}
        offDates={["2026-12-14"]}
        ready
        today="2026-11-29"
        nowMin={16 * 60}
      />
    </div>
  );
}
