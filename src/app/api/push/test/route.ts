import { NextResponse } from "next/server";
import { isPushConfigured, sendWebPush } from "@/lib/push";
import { getUser } from "@/lib/supabase/server";

export async function POST() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });
  if (!isPushConfigured()) {
    return NextResponse.json({ error: "Kunci VAPID belum diisi di server." }, { status: 503 });
  }

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", user.id)
    .eq("enabled", true);

  if (error) return NextResponse.json({ error: "Gagal membaca langganan perangkat." }, { status: 500 });
  if (!subs?.length) return NextResponse.json({ error: "Aktifkan notifikasi di perangkat ini terlebih dahulu." }, { status: 400 });

  let sent = 0;
  const staleIds: string[] = [];

  for (const sub of subs) {
    const res = await sendWebPush(sub, {
      title: "Tes notifikasi FlashB",
      body: "Pengingat jadwal dan notifikasi saat mulai sudah aktif di perangkat ini.",
      url: "/dashboard",
      tag: "flashb-test",
    });
    if (res.ok) sent++;
    else if (res.gone) staleIds.push(sub.id);
  }

  if (staleIds.length) {
    await supabase.from("push_subscriptions").delete().in("id", staleIds);
  }

  if (sent === 0) {
    return NextResponse.json({ error: "Notifikasi gagal terkirim. Coba matikan lalu aktifkan ulang notifikasi di perangkat ini." }, { status: 502 });
  }

  return NextResponse.json({ ok: true, sent, message: `Notifikasi tes dikirim ke ${sent} perangkat.` });
}
