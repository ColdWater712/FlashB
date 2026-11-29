import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  reminder_minutes: z.number().int().min(0).max(120).default(10),
  notify_on_start: z.boolean().default(true),
});

const prefsSchema = z.object({
  endpoint: z.string().url().optional(),
  reminder_minutes: z.number().int().min(0).max(120),
  notify_on_start: z.boolean(),
});

const deleteSchema = z.object({
  endpoint: z.string().url(),
});

export async function POST(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data langganan notifikasi tidak valid." }, { status: 400 });

  const { endpoint, keys, reminder_minutes, notify_on_start } = parsed.data;
  const userAgent = request.headers.get("user-agent")?.slice(0, 200) ?? "";

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      reminder_minutes,
      notify_on_start,
      enabled: true,
      user_agent: userAgent,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,endpoint" },
  );

  if (error) {
    const missingTable = error.code === "42P01" || error.message.includes("push_subscriptions");
    return NextResponse.json(
      { error: missingTable ? "Tabel notifikasi belum siap. Jalankan migrasi 0005_push_notifications.sql di Supabase." : "Gagal menyimpan langganan notifikasi." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = prefsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Pengaturan pengingat tidak valid." }, { status: 400 });

  let query = supabase
    .from("push_subscriptions")
    .update({
      reminder_minutes: parsed.data.reminder_minutes,
      notify_on_start: parsed.data.notify_on_start,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  if (parsed.data.endpoint) query = query.eq("endpoint", parsed.data.endpoint);

  const { error } = await query;
  if (error) return NextResponse.json({ error: "Gagal memperbarui pengaturan pengingat." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Endpoint tidak valid." }, { status: 400 });

  const { error } = await supabase.from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", parsed.data.endpoint);
  if (error) return NextResponse.json({ error: "Gagal menonaktifkan notifikasi." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
