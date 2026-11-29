import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, guard } from "@/lib/api";

const schema = z.object({ action: z.enum(["done", "lock", "unlock", "remove"]) });

/** PATCH /api/blocks/:id — aksi popover blok: Tandai selesai, Kunci slot, Keluarkan dari timeline. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard(request, schema);
  if ("response" in g) return g.response;
  const { id } = await params;
  const { supabase } = g;
  const { data: block } = await supabase.from("schedule_blocks").select("*").eq("id", id).maybeSingle();
  if (!block) return fail(404, "Blok tidak ditemukan.");

  switch (g.body.action) {
    case "lock":
    case "unlock":
      await supabase.from("schedule_blocks").update({ is_locked: g.body.action === "lock" }).eq("id", id);
      break;
    case "remove":
      if (block.block_type !== "TASK") return fail(400, "Hanya blok tugas yang bisa dikeluarkan.");
      await supabase.from("schedule_blocks").delete().eq("id", id);
      if (block.task_id) await supabase.from("tasks").update({ status: "PENDING" }).eq("id", block.task_id);
      break;
    case "done": {
      if (block.status === "DONE") break;
      await supabase.from("schedule_blocks").update({ status: "DONE" }).eq("id", id);
      if (block.task_id) {
        const { data: task } = await supabase.from("tasks").select("remaining_minutes").eq("id", block.task_id).single();
        const minutes = Math.round((Date.parse(block.end_time) - Date.parse(block.start_time)) / 60000);
        const remaining = Math.max(0, (task?.remaining_minutes ?? 0) - minutes);
        await supabase
          .from("tasks")
          .update({ remaining_minutes: remaining, ...(remaining === 0 ? { status: "DONE" } : {}) })
          .eq("id", block.task_id);
        if (remaining === 0) {
          await supabase.from("schedule_blocks").delete().eq("task_id", block.task_id).eq("status", "SCHEDULED");
        }
      }
      break;
    }
  }
  return NextResponse.json({ ok: true });
}
