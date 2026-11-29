"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IconAlert, IconCheck } from "./icons";
import { Button, Notice } from "./ui";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

const emptySub = () => () => {};
const getSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const getIosNonStandalone = () => {
  if (typeof window === "undefined") return false;
  const isIos = /iPad|iPhone|iPod/.test(window.navigator.userAgent);
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const standalone = window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
  return isIos && !standalone;
};

const REMINDER_OPTIONS = [
  { v: 0, label: "Tanpa" },
  { v: 5, label: "5 menit" },
  { v: 10, label: "10 menit" },
  { v: 15, label: "15 menit" },
  { v: 30, label: "30 menit" },
];

export function PushNotificationSection({
  vapidPublicKey,
  configured,
  initialReminder,
  initialOnStart,
  onToast,
}: {
  vapidPublicKey: string;
  configured: boolean;
  initialReminder: number;
  initialOnStart: boolean;
  onToast: (t: { tone: "ok" | "error"; text: string }) => void;
}) {
  const supported = useSyncExternalStore(emptySub, getSupported, () => false);
  const iosNeedsInstall = useSyncExternalStore(emptySub, getIosNonStandalone, () => false);

  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [checked, setChecked] = useState(false);
  const [reminder, setReminder] = useState(initialReminder);
  const [onStart, setOnStart] = useState(initialOnStart);
  const [busy, setBusy] = useState<"" | "enable" | "disable" | "save" | "test">("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!supported) return;
    let active = true;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((existing) => {
        if (!active) return;
        setSub(existing);
        setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, [supported]);

  async function enable() {
    if (!configured || !vapidPublicKey) {
      return setStatus({ ok: false, text: "Kunci VAPID belum diisi di server." });
    }
    setBusy("enable");
    setStatus(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus({ ok: false, text: "Izin notifikasi ditolak. Aktifkan izin notifikasi untuk FlashB di pengaturan browser/HP." });
        setBusy("");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));
      const json = subscription.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
          reminder_minutes: reminder,
          notify_on_start: onStart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, text: data.error ?? "Gagal mengaktifkan notifikasi." });
      } else {
        setSub(subscription);
        onToast({ tone: "ok", text: "Notifikasi aktif di perangkat ini." });
      }
    } catch {
      setStatus({ ok: false, text: "Gagal mendaftarkan notifikasi di perangkat ini." });
    }
    setBusy("");
  }

  async function disable() {
    if (!sub) return;
    setBusy("disable");
    setStatus(null);
    try {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      setSub(null);
      onToast({ tone: "ok", text: "Notifikasi dimatikan di perangkat ini." });
    } catch {
      setStatus({ ok: false, text: "Gagal mematikan notifikasi." });
    }
    setBusy("");
  }

  async function updatePrefs(nextReminder: number, nextOnStart: boolean) {
    setReminder(nextReminder);
    setOnStart(nextOnStart);
    if (!sub) return;
    setBusy("save");
    try {
      const res = await fetch("/api/push/subscribe", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint, reminder_minutes: nextReminder, notify_on_start: nextOnStart }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        onToast({ tone: "error", text: data.error ?? "Gagal menyimpan preferensi notifikasi." });
      }
    } finally {
      setBusy("");
    }
  }

  async function sendTest() {
    setBusy("test");
    setStatus(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      setStatus({ ok: res.ok, text: data.message ?? data.error ?? "Selesai." });
    } catch {
      setStatus({ ok: false, text: "Tidak terhubung ke server." });
    }
    setBusy("");
  }

  return (
    <section aria-labelledby="s-notif" className="space-y-4 border-t border-hairline pt-6">
      <div>
        <h2 id="s-notif" className="text-[15px] font-medium text-ink">
          Notifikasi &amp; pengingat HP
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-slate-soft">
          Pop-up pengingat sebelum jadwal dimulai dan saat waktunya menjalankan jadwal (jadwal tetap, tugas, maupun kegiatan mendadak).
        </p>
      </div>

      {!configured ? (
        <Notice tone="info">
          Notifikasi push belum aktif di server. Tambahkan <code className="font-mono">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>,{" "}
          <code className="font-mono">VAPID_PRIVATE_KEY</code>, <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, dan{" "}
          <code className="font-mono">CRON_SECRET</code> di variabel lingkungan Vercel.
        </Notice>
      ) : iosNeedsInstall ? (
        <Notice tone="info">
          Di iPhone/iPad, pasang FlashB ke <b className="font-medium text-ink">Layar Utama</b> terlebih dahulu (Bagikan → Tambahkan ke Layar Utama), lalu buka dari ikon FlashB untuk mengaktifkan notifikasi pop-up.
        </Notice>
      ) : !supported ? (
        <Notice tone="info">Browser ini belum mendukung Web Push Notification. Buka FlashB lewat Chrome/Edge di Android atau Safari iOS 16.4+.</Notice>
      ) : (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-[13px] font-medium text-ink">Pengingat sebelum jadwal mulai</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {REMINDER_OPTIONS.map((o) => (
                <button
                  key={o.v}
                  type="button"
                  aria-pressed={reminder === o.v}
                  disabled={busy === "save"}
                  onClick={() => updatePrefs(o.v, onStart)}
                  className={`tabular h-9 min-w-16 rounded-[var(--radius-control)] border px-3 text-[13px] font-medium transition-colors ${
                    reminder === o.v ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="flex items-start gap-2.5 text-[13px] leading-5 text-ink">
            <input
              type="checkbox"
              checked={onStart}
              disabled={busy === "save"}
              onChange={(e) => updatePrefs(reminder, e.target.checked)}
              className="mt-0.5 size-4 accent-[var(--color-blue)]"
            />
            <span>
              <span className="font-medium">Beri tahu tepat saat jadwal dimulai</span>
              <span className="block text-[12px] leading-4 text-slate-soft">Contoh: &ldquo;Waktunya: Kuliah RPL (08:00–10:00)&rdquo;</span>
            </span>
          </label>

          {!checked ? (
            <p className="text-[13px] text-slate-soft">Memeriksa status notifikasi perangkat…</p>
          ) : sub ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={sendTest} loading={busy === "test"}>
                Kirim tes notifikasi
              </Button>
              <Button type="button" variant="ghost" onClick={disable} loading={busy === "disable"}>
                Matikan di perangkat ini
              </Button>
            </div>
          ) : (
            <Button type="button" variant="primary" onClick={enable} loading={busy === "enable"}>
              Aktifkan notifikasi di perangkat ini
            </Button>
          )}

          {status && (
            <p role="status" className={`inline-flex items-center gap-1.5 text-[13px] ${status.ok ? "text-green" : "text-amber-ink"}`}>
              {status.ok ? <IconCheck size={14} /> : <IconAlert size={14} />}
              {status.text}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
