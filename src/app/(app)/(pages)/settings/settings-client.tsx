"use client";

import { useState, useTransition } from "react";
import { PageHeader } from "@/components/page-header";
import { PushNotificationSection } from "@/components/push-notification-section";
import { PwaInstallSection } from "@/components/pwa-register";
import { Button, Field, inputClass, Notice, Toast } from "@/components/ui";
import type { Profile } from "@/lib/types";
import { resetWeek, saveSettings } from "../actions";

const ZONES = [
  ["Asia/Jakarta", "WIB · Asia/Jakarta"],
  ["Asia/Makassar", "WITA · Asia/Makassar"],
  ["Asia/Jayapura", "WIT · Asia/Jayapura"],
  ["Asia/Singapore", "Asia/Singapore"],
  ["Asia/Tokyo", "Asia/Tokyo"],
  ["Europe/London", "Europe/London"],
  ["America/New_York", "America/New_York"],
];

export function SettingsClient({
  profile,
  email,
  push,
}: {
  profile: Profile;
  email: string;
  push: { configured: boolean; vapidPublicKey: string; reminderMinutes: number; notifyOnStart: boolean };
}) {
  const [buffer, setBuffer] = useState(profile.buffer_minutes);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await saveSettings({ name: String(f.get("name") ?? ""), timezone: String(f.get("timezone")), buffer_minutes: buffer });
      setToast(r.ok ? { tone: "ok", text: r.message ?? "Disimpan." } : { tone: "error", text: r.error });
    });
  }

  function reset() {
    if (!confirm("Hapus semua blok tugas fleksibel 7 hari ke depan? Jadwal tetap, blok terkunci, dan daftar tugas tetap ada. Tindakan ini tidak bisa dibatalkan.")) return;
    start(async () => {
      const r = await resetWeek();
      setToast(r.ok ? { tone: "ok", text: r.message ?? "Direset." } : { tone: "error", text: r.error });
    });
  }

  return (
    <>
      <PageHeader title="Pengaturan" description={email} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <form onSubmit={save} className="mx-auto max-w-[720px] space-y-8 px-3 py-6 sm:px-5">
          <section aria-labelledby="s-profile" className="space-y-4">
            <h2 id="s-profile" className="text-[15px] font-medium text-ink">
              Profil
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama">
                <input name="name" defaultValue={profile.name} maxLength={80} className={inputClass} />
              </Field>
              <Field label="Zona waktu" hint="Semua jam ditampilkan dan dijadwalkan dalam zona ini">
                <select name="timezone" defaultValue={profile.timezone} className={inputClass}>
                  {ZONES.some(([z]) => z === profile.timezone) ? null : <option value={profile.timezone}>{profile.timezone}</option>}
                  {ZONES.map(([z, label]) => (
                    <option key={z} value={z}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section aria-labelledby="s-schedule" className="space-y-3 border-t border-hairline pt-6">
            <h2 id="s-schedule" className="text-[15px] font-medium text-ink">
              Penjadwalan
            </h2>
            <fieldset>
              <legend className="text-[13px] font-medium">Jeda istirahat antar tugas</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[0, 10, 15, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={buffer === m}
                    onClick={() => setBuffer(m)}
                    className={`tabular h-9 min-w-16 rounded-[var(--radius-control)] border px-3 text-[13px] font-medium transition-colors ${
                      buffer === m ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"
                    }`}
                  >
                    {m === 0 ? "Tanpa jeda" : `${m} menit`}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-slate-soft">Jam bangun, jam tidur, dan jam fokus diatur di halaman Jadwal Tetap</p>
            </fieldset>
          </section>

          <div className="flex justify-end border-t border-hairline pt-5">
            <Button type="submit" variant="primary" loading={pending}>
              Simpan pengaturan
            </Button>
          </div>

          <PushNotificationSection
            vapidPublicKey={push.vapidPublicKey}
            configured={push.configured}
            initialReminder={push.reminderMinutes}
            initialOnStart={push.notifyOnStart}
            onToast={setToast}
          />

          <PwaInstallSection />

          <section aria-labelledby="s-danger" className="rounded-[var(--radius-card)] border border-red/60 p-4">
            <h2 id="s-danger" className="text-[15px] font-medium text-red-deep">
              Zona berbahaya
            </h2>
            <div className="mt-2">
              <Notice tone="info">Reset menghapus semua blok tugas fleksibel 7 hari ke depan agar bisa disusun ulang dari nol. Jadwal tetap, blok terkunci, dan daftar tugas tidak dihapus.</Notice>
            </div>
            <Button type="button" variant="danger" className="mt-3" onClick={reset} disabled={pending}>
              Reset jadwal minggu ini
            </Button>
          </section>
        </form>
      </div>
      {toast && <Toast tone={toast.tone} text={toast.text} onClose={() => setToast(null)} />}
    </>
  );
}
