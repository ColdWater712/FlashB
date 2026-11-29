import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { fixedOccurrences } from "@/lib/engine/core";
import { supabaseUrl } from "@/lib/env";
import { isPushConfigured, sendWebPush } from "@/lib/push";
import { fmtTime } from "@/lib/time";
import type { FixedSchedule, FixedSkip, ScheduleBlock } from "@/lib/types";

interface SubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  reminder_minutes: number;
  notify_on_start: boolean;
}

interface EventItem {
  id: string;
  kind: "fixed" | "task" | "sudden";
  title: string;
  start: number;
  end: number;
}

const KIND_LABEL: Record<EventItem["kind"], string> = {
  fixed: "Jadwal tetap",
  task: "Tugas terjadwal",
  sudden: "Kegiatan mendadak",
};

/** Jendela deteksi cron: 4 menit ke belakang hingga 1 menit ke depan (aman untuk cron tiap 1–5 menit). */
const WINDOW_BACK_MS = 4 * 60_000;
const WINDOW_AHEAD_MS = 60_000;

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || !isPushConfigured()) {
    return NextResponse.json(
      { error: "Konfigurasi push server (VAPID / SUPABASE_SERVICE_ROLE_KEY) belum lengkap." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = Date.now();

  try {
    const { data: subs, error: subErr } = await admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth, reminder_minutes, notify_on_start")
      .eq("enabled", true);

    if (subErr) {
      return NextResponse.json(
        { error: "Gagal membaca langganan push.", code: subErr.code, detail: subErr.message },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }

  const byUser = new Map<string, SubRow[]>();
  for (const s of (subs ?? []) as SubRow[]) {
    const list = byUser.get(s.user_id) ?? [];
    list.push(s);
    byUser.set(s.user_id, list);
  }

  let sentCount = 0;
  let checkedUsers = 0;
  const staleIds: string[] = [];

  const fromMs = now - 10 * 60_000;
  const toMs = now + 130 * 60_000;
  const fromIso = new Date(fromMs).toISOString();
  const toIso = new Date(toMs).toISOString();

  for (const [userId, userSubs] of byUser) {
    checkedUsers++;
    const [{ data: prof }, { data: fixedRows }, { data: skipRows }, { data: suddenRows }, { data: blockRows }] = await Promise.all([
      admin.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
      admin.from("fixed_schedules").select("*").eq("user_id", userId).eq("is_active", true),
      admin.from("fixed_schedule_exceptions").select("*").eq("user_id", userId),
      admin.from("sudden_events").select("*").eq("user_id", userId).gte("end_time", fromIso).lte("start_time", toIso),
      admin
        .from("schedule_blocks")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "SCHEDULED")
        .gte("start_time", fromIso)
        .lte("start_time", toIso),
    ]);

    const tz = prof?.timezone ?? "Asia/Jakarta";
    const fixed = fixedOccurrences(
      (fixedRows ?? []) as FixedSchedule[],
      (suddenRows ?? []) as { start_time: string; end_time: string; override_fixed: boolean }[],
      fromMs,
      toMs,
      tz,
      (skipRows ?? []) as FixedSkip[],
    );

    const events: EventItem[] = [
      ...fixed.map((f) => ({ id: f.fixedId, kind: "fixed" as const, title: f.title, start: f.start, end: f.end })),
      ...((blockRows ?? []) as ScheduleBlock[])
        .filter((b) => b.block_type === "TASK" || b.block_type === "SUDDEN")
        .map((b) => ({
          id: b.id,
          kind: b.block_type === "SUDDEN" ? ("sudden" as const) : ("task" as const),
          title: b.title,
          start: Date.parse(b.start_time),
          end: Date.parse(b.end_time),
        })),
    ];

    // Preferensi diambil dari langganan pertama (atau maksimal per user).
    const maxReminder = Math.max(0, ...userSubs.map((s) => s.reminder_minutes));
    const wantsStart = userSubs.some((s) => s.notify_on_start);

    for (const ev of events) {
      const timeRange = `${fmtTime(ev.start, tz)}–${fmtTime(ev.end, tz)}`;

      // 1) Pengingat sebelum jadwal dimulai
      if (maxReminder > 0) {
        const triggerAt = ev.start - maxReminder * 60_000;
        if (triggerAt >= now - WINDOW_BACK_MS && triggerAt <= now + WINDOW_AHEAD_MS) {
          const eventKey = `rem:${ev.kind}:${ev.id}:${ev.start}:${maxReminder}`;
          const { error: dupErr } = await admin.from("notification_deliveries").insert({ user_id: userId, event_key: eventKey });
          if (!dupErr) {
            const targetSubs = userSubs.filter((s) => s.reminder_minutes === maxReminder);
            for (const sub of targetSubs) {
              const res = await sendWebPush(sub, {
                title: `Sebentar lagi (${maxReminder} mnt): ${ev.title}`,
                body: `${timeRange} · ${KIND_LABEL[ev.kind]}`,
                url: "/dashboard",
                tag: eventKey,
              });
              if (res.ok) sentCount++;
              else if (res.gone) staleIds.push(sub.id);
            }
          }
        }
      }

      // 2) Tepat saat jadwal dimulai
      if (wantsStart && ev.start >= now - WINDOW_BACK_MS && ev.start <= now + WINDOW_AHEAD_MS) {
        const eventKey = `start:${ev.kind}:${ev.id}:${ev.start}`;
        const { error: dupErr } = await admin.from("notification_deliveries").insert({ user_id: userId, event_key: eventKey });
        if (!dupErr) {
          const targetSubs = userSubs.filter((s) => s.notify_on_start);
          for (const sub of targetSubs) {
            const res = await sendWebPush(sub, {
              title: `Waktunya: ${ev.title}`,
              body: `Dimulai sekarang (${timeRange}) · ${KIND_LABEL[ev.kind]}`,
              url: "/dashboard",
              tag: eventKey,
            });
            if (res.ok) sentCount++;
            else if (res.gone) staleIds.push(sub.id);
          }
        }
      }
    }
  }

  if (staleIds.length) {
    await admin.from("push_subscriptions").delete().in("id", staleIds);
  }

  return NextResponse.json(
    { ok: true, checkedUsers, sent: sentCount, cleaned: staleIds.length, ts: new Date(now).toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
  } catch (e: unknown) {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses notifikasi.", detail: e instanceof Error ? e.message : String(e) },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
