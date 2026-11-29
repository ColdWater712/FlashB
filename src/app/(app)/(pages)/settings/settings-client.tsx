"use client";

import { useState, useTransition } from "react";
import { IconAlert, IconCheck } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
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

const MODES: { v: Profile["ai_mode"]; label: string; hint: string }[] = [
  { v: "AUTO", label: "Otomatis: Gemini → Groq", hint: "Coba Gemini dulu, pindah ke Groq bila kuota habis." },
  { v: "GEMINI", label: "Hanya Gemini", hint: "Tidak memakai Groq sebagai cadangan." },
  { v: "OFFLINE", label: "Offline / deterministik", hint: "Hemat kuota: tanpa AI, ringkasan otomatis saja." },
];

export function SettingsClient({ profile, email, providers }: { profile: Profile; email: string; providers: { gemini: boolean; groq: boolean; any: boolean } }) {
  const [mode, setMode] = useState(profile.ai_mode);
  const [buffer, setBuffer] = useState(profile.buffer_minutes);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const [testing, setTesting] = useState(false);

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await saveSettings({ name: String(f.get("name") ?? ""), timezone: String(f.get("timezone")), buffer_minutes: buffer, ai_mode: mode });
      setToast(r.ok ? { tone: "ok", text: r.message ?? "Disimpan." } : { tone: "error", text: r.error });
    });
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      const res = await fetch("/api/ai/test", { method: "POST" });
      const data = await res.json();
      setTest({ ok: Boolean(data.ok), message: data.message ?? data.error ?? "Tidak ada jawaban." });
    } catch {
      setTest({ ok: false, message: "Tidak terhubung ke server." });
    }
    setTesting(false);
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
            <h2 id="s-profile" className="text-[15px] font-semibold">
              Profil
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama">
                <input name="name" defaultValue={profile.name} maxLength={80} className={inputClass} />
              </Field>
              <Field label="Zona waktu" hint="Semua jam ditampilkan dan dijadwalkan dalam zona ini.">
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
            <h2 id="s-schedule" className="text-[15px] font-semibold">
              Penjadwalan
            </h2>
            <fieldset>
              <legend className="text-[13px] font-medium">Jeda istirahat antar tugas</legend>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[0, 10, 15, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={buffer === m}
                    onClick={() => setBuffer(m)}
                    className={`tabular h-9 min-w-16 rounded-[var(--radius-control)] border px-3 text-[13.5px] font-medium ${
                      buffer === m ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"
                    }`}
                  >
                    {m === 0 ? "Tanpa jeda" : `${m} menit`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[12.5px] text-slate-soft">Jam bangun, jam tidur, dan jam fokus diatur di halaman Rutinitas.</p>
            </fieldset>
          </section>

          <section aria-labelledby="s-ai" className="space-y-3 border-t border-hairline pt-6">
            <h2 id="s-ai" className="text-[15px] font-semibold">
              Mesin AI
            </h2>
            <div role="radiogroup" aria-label="Mode AI" className="grid gap-2">
              {MODES.map((m) => (
                <label
                  key={m.v}
                  className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 ${mode === m.v ? "border-blue bg-blue-wash" : "border-hairline hover:bg-surface"}`}
                >
                  <input type="radio" name="ai_mode" checked={mode === m.v} onChange={() => setMode(m.v)} className="mt-1 accent-[var(--color-blue)]" />
                  <span>
                    <span className="block text-[13.5px] font-medium">{m.label}</span>
                    <span className="block text-[12.5px] text-slate-soft">{m.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-[12.5px] text-slate-soft">
              Kunci terpasang: Gemini {providers.gemini ? "ada" : "belum"} · Groq {providers.groq ? "ada" : "belum"}. Kunci diatur di file <code className="font-mono">.env.local</code> server.
              {mode === "GEMINI" && !providers.gemini && <span className="text-amber-ink"> Mode ini butuh GEMINI_API_KEY.</span>}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={runTest} loading={testing}>
                Tes koneksi AI
              </Button>
              {test && (
                <span role="status" className={`inline-flex items-center gap-1.5 text-[13px] ${test.ok ? "text-green" : "text-amber-ink"}`}>
                  {test.ok ? <IconCheck size={14} /> : <IconAlert size={14} />}
                  {test.message}
                </span>
              )}
            </div>
            <p className="text-[12px] text-slate-soft">Tes memakai mode yang tersimpan. Simpan dulu bila Anda baru mengganti mode.</p>
          </section>

          <div className="flex justify-end border-t border-hairline pt-5">
            <Button type="submit" variant="primary" loading={pending}>
              Simpan pengaturan
            </Button>
          </div>

          <PwaInstallSection />

          <section aria-labelledby="s-danger" className="rounded-[var(--radius-card)] border border-red/60 p-4">
            <h2 id="s-danger" className="text-[15px] font-semibold text-red-deep">
              Zona berbahaya
            </h2>
            <Notice tone="info">Reset menghapus semua blok tugas fleksibel 7 hari ke depan agar bisa disusun ulang dari nol. Jadwal tetap, blok terkunci, dan daftar tugas tidak dihapus.</Notice>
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
