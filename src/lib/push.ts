import "server-only";
import * as webpush from "web-push";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

let configured = false;

export function getVapidPublicKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
}

export function isPushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

function ensureVapid() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@flashb.app";
  if (!pub || !priv) throw new Error("Kunci VAPID belum diisi di server.");
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
}

/** Mengirim satu Web Push notification. Mengembalikan `gone: true` bila langganan sudah kedaluwarsa (404/410). */
export async function sendWebPush(sub: StoredSubscription, payload: PushPayload): Promise<{ ok: boolean; gone?: boolean; error?: string }> {
  try {
    ensureVapid();
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 900 },
    );
    return { ok: true };
  } catch (e: unknown) {
    const status = typeof e === "object" && e && "statusCode" in e ? Number((e as { statusCode?: number }).statusCode) : 0;
    if (status === 404 || status === 410) return { ok: false, gone: true, error: "Langganan perangkat sudah tidak aktif." };
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mengirim notifikasi." };
  }
}
