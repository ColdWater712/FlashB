"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IconCheck, IconPlus, IconX, Logo } from "@/components/icons";
import { Button, Field, inputClass, Notice } from "@/components/ui";
import { addDays, nowMs, parseHM, zonedToUtc } from "@/lib/time";
import { PRIORITY_LABEL, type Priority, type Profile } from "@/lib/types";
import { completeOnboarding, skipOnboarding } from "./actions";

const STEPS = ["Jam tidur & fokus", "Rutinitas", "Tugas pertama"];
const DAYS = [
  { d: 1, s: "Sen" },
  { d: 2, s: "Sel" },
  { d: 3, s: "Rab" },
  { d: 4, s: "Kam" },
  { d: 5, s: "Jum" },
  { d: 6, s: "Sab" },
  { d: 0, s: "Min" },
];
const FOCUS: { v: Profile["peak_focus_period"]; label: string; hint: string }[] = [
  { v: "MORNING", label: "Pagi", hint: "08:00–12:00" },
  { v: "AFTERNOON", label: "Siang", hint: "13:00–17:00" },
  { v: "NIGHT", label: "Malam", hint: "19:00–22:00" },
];
const PRESETS: Routine[] = [
  { title: "Kuliah", days: [1, 2, 3, 4, 5], start: "08:00", end: "12:00", category: "Kuliah" },
  { title: "Kerja", days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00", category: "Kerja" },
  { title: "Sholat Jumat", days: [5], start: "11:30", end: "13:00", category: "Ibadah" },
  { title: "Olahraga", days: [6], start: "06:30", end: "07:30", category: "Olahraga" },
];

/** `category` = nama kategori bawaan; dipasangkan di server bila kategorinya ada. */
type Routine = { title: string; days: number[]; start: string; end: string; category?: string };
type TaskRow = { title: string; hours: number; minutes: number; priority: Priority; date: string; time: string };

export function OnboardingWizard({ name, tz, today }: { name: string; tz: string; today: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [wake, setWake] = useState("06:00");
  const [sleep, setSleep] = useState("23:00");
  const [focus, setFocus] = useState<Profile["peak_focus_period"]>("MORNING");
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([{ title: "", hours: 2, minutes: 0, priority: "HIGH", date: addDays(today, 3), time: "23:59" }]);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  let span = parseHM(sleep) - parseHM(wake);
  if (span <= 0) span += 1440;

  function validate(i: number): string {
    if (i === 0 && span < 8 * 60) return "Jam aktif (bangun sampai tidur) minimal 8 jam.";
    if (i === 1) {
      for (const r of routines) {
        if (!r.title.trim()) return "Isi nama setiap rutinitas, atau hapus barisnya.";
        if (!r.days.length) return `Pilih minimal satu hari untuk "${r.title}".`;
        if (r.start === r.end) return `Jam mulai dan selesai "${r.title}" tidak boleh sama.`;
      }
    }
    if (i === 2) {
      for (const t of filledTasks()) {
        if (t.hours * 60 + t.minutes < 5) return `Durasi "${t.title}" minimal 5 menit.`;
        if (zonedToUtc(t.date, parseHM(t.time), tz) <= nowMs()) return `Deadline "${t.title}" harus di masa depan.`;
      }
    }
    return "";
  }
  const filledTasks = () => tasks.filter((t) => t.title.trim());

  function next() {
    const e = validate(step);
    if (e) return setError(e);
    setError("");
    setStep((s) => s + 1);
  }

  function finish() {
    const e = validate(2);
    if (e) return setError(e);
    setError("");
    start(async () => {
      const r = await completeOnboarding({
        rhythm: { wake_time: wake, sleep_time: sleep, peak_focus_period: focus },
        routines: routines.map((r) => ({ title: r.title, days: r.days, start_time: r.start, end_time: r.end, category: r.category })),
        tasks: filledTasks().map((t) => ({
          title: t.title,
          minutes: t.hours * 60 + t.minutes,
          priority: t.priority,
          deadline: new Date(zonedToUtc(t.date, parseHM(t.time), tz)).toISOString(),
        })),
      });
      if (!r.ok) return setError(r.error);
      setDone(r.summary);
    });
  }

  function skip() {
    start(async () => {
      const r = await skipOnboarding();
      if (!r.ok) return setError(r.error);
      router.push("/dashboard");
    });
  }

  if (done !== null) {
    return (
      <Shell onSkip={null}>
        <div className="drawer-in text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-green-tint text-green">
            <IconCheck size={22} />
          </span>
          <h1 className="mt-4 text-[24px] font-semibold tracking-tight">Minggu pertama Anda siap</h1>
          <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-slate">{done}</p>
          <Button variant="primary" className="mt-6" onClick={() => router.push("/dashboard")}>
            Buka dashboard
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell onSkip={pending ? null : skip}>
      <ol className="grid grid-cols-3 gap-2" aria-label="Langkah onboarding">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}>
            <span className={`block h-1 rounded-full transition-colors ${i <= step ? "bg-blue" : "bg-hairline"}`} />
            <span className={`mt-2 block text-[12.5px] ${i === step ? "font-medium text-ink" : "text-slate-soft"}`}>{label}</span>
          </li>
        ))}
      </ol>

      <div key={step} className="drawer-in mt-8">
        {step === 0 && (
          <section aria-labelledby="h0">
            <h1 id="h0" className="text-[24px] font-semibold tracking-tight text-balance">
              {name ? `Halo, ${name.split(" ")[0]}. ` : ""}Kapan Anda bangun dan tidur?
            </h1>
            <p className="mt-2 text-[15px] text-slate">FlashB hanya menjadwalkan tugas di antara dua jam ini, dan menaruh tugas penting di jam fokus Anda.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Field label="Bangun">
                <input type="time" value={wake} onChange={(e) => setWake(e.target.value)} className={`${inputClass} tabular`} />
              </Field>
              <Field label="Tidur">
                <input type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} className={`${inputClass} tabular`} />
              </Field>
            </div>
            <p className="tabular mt-2 text-[13px] text-slate-soft">
              Jam aktif {Math.floor(span / 60)} jam{span % 60 ? ` ${span % 60} menit` : ""} per hari
            </p>
            <fieldset className="mt-6">
              <legend className="text-[13px] font-medium">Kapan Anda paling fokus?</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {FOCUS.map((f) => (
                  <button
                    key={f.v}
                    type="button"
                    aria-pressed={focus === f.v}
                    onClick={() => setFocus(f.v)}
                    className={`rounded-[var(--radius-card)] border px-3 py-3 text-left transition-colors ${
                      focus === f.v ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:bg-surface hover:text-ink"
                    }`}
                  >
                    <span className="block text-[15px] font-medium">{f.label}</span>
                    <span className="tabular block text-[12px] opacity-80">{f.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </section>
        )}

        {step === 1 && (
          <section aria-labelledby="h1">
            <h1 id="h1" className="text-[24px] font-semibold tracking-tight">Apa jadwal rutin Anda?</h1>
            <p className="mt-2 text-[15px] text-slate">Kuliah, kerja, ibadah, olahraga. FlashB tidak akan pernah menggeser jadwal tetap ini. Bisa dilengkapi nanti di Rutinitas.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => setRoutines((rs) => [...rs, { ...p, days: [...p.days] }])}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline px-3 text-[13px] text-slate hover:bg-surface hover:text-ink"
                >
                  <IconPlus size={13} /> {p.title}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRoutines((rs) => [...rs, { title: "", days: [1], start: "08:00", end: "10:00" }])}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-hairline px-3 text-[13px] text-slate hover:bg-surface hover:text-ink"
              >
                <IconPlus size={13} /> Lainnya
              </button>
            </div>
            <ul className="mt-4 space-y-3">
              {routines.length === 0 && (
                <li className="rounded-[var(--radius-card)] border border-dashed border-hairline px-4 py-6 text-center text-[13.5px] text-slate-soft">
                  Belum ada rutinitas. Pilih dari saran di atas, atau lanjut tanpa rutinitas.
                </li>
              )}
              {routines.map((r, i) => {
                const set = (patch: Partial<Routine>) => setRoutines((rs) => rs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                return (
                  <li key={i} className="rounded-[var(--radius-card)] border border-hairline bg-surface p-3">
                    {r.category && <p className="mb-2 text-[12px] text-slate-soft">Kategori: {r.category}</p>}
                    <div className="flex items-start gap-2">
                      <input
                        value={r.title}
                        onChange={(e) => set({ title: e.target.value })}
                        aria-label="Nama rutinitas"
                        placeholder="Nama rutinitas"
                        maxLength={120}
                        className={`${inputClass} mt-0`}
                        autoFocus={!r.title}
                      />
                      <button
                        type="button"
                        onClick={() => setRoutines((rs) => rs.filter((_, j) => j !== i))}
                        aria-label={`Hapus ${r.title || "rutinitas"}`}
                        className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] text-slate-soft hover:bg-surface-hover hover:text-ink"
                      >
                        <IconX size={15} />
                      </button>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {DAYS.map((d) => {
                        const on = r.days.includes(d.d);
                        return (
                          <button
                            key={d.d}
                            type="button"
                            aria-pressed={on}
                            onClick={() => set({ days: on ? r.days.filter((x) => x !== d.d) : [...r.days, d.d] })}
                            className={`h-7 min-w-10 rounded-[6px] border px-1.5 text-[12.5px] font-medium ${on ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"}`}
                          >
                            {d.s}
                          </button>
                        );
                      })}
                      <span className="ml-auto flex items-center gap-1.5">
                        <input type="time" step={300} value={r.start} onChange={(e) => set({ start: e.target.value })} aria-label="Jam mulai" className="tabular h-8 rounded-[6px] border border-hairline bg-paper px-2 text-[13px]" />
                        <span className="text-slate-soft">–</span>
                        <input type="time" step={300} value={r.end} onChange={(e) => set({ end: e.target.value })} aria-label="Jam selesai" className="tabular h-8 rounded-[6px] border border-hairline bg-paper px-2 text-[13px]" />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {step === 2 && (
          <section aria-labelledby="h2">
            <h1 id="h2" className="text-[24px] font-semibold tracking-tight">Apa yang ingin Anda selesaikan minggu ini?</h1>
            <p className="mt-2 text-[15px] text-slate">Tulis 1–3 tugas dengan durasi dan deadline. FlashB langsung menyusunnya ke slot kosong 7 hari ke depan.</p>
            <ul className="mt-5 space-y-3">
              {tasks.map((t, i) => {
                const set = (patch: Partial<TaskRow>) => setTasks((ts) => ts.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                return (
                  <li key={i} className="rounded-[var(--radius-card)] border border-hairline bg-surface p-3">
                    <div className="flex items-start gap-2">
                      <input
                        value={t.title}
                        onChange={(e) => set({ title: e.target.value })}
                        aria-label={`Judul tugas ${i + 1}`}
                        placeholder={["mis. Laporan Akhir Basis Data", "mis. Belajar untuk kuis Statistika", "mis. Revisi CV"][i]}
                        maxLength={120}
                        className={`${inputClass} mt-0`}
                      />
                      {tasks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setTasks((ts) => ts.filter((_, j) => j !== i))}
                          aria-label={`Hapus tugas ${i + 1}`}
                          className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] text-slate-soft hover:bg-surface-hover hover:text-ink"
                        >
                          <IconX size={15} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.3fr_0.9fr]">
                      <label className="text-[12px] text-slate-soft">
                        Durasi
                        <select
                          value={t.hours * 60 + t.minutes}
                          onChange={(e) => {
                            const m = Number(e.target.value);
                            set({ hours: Math.floor(m / 60), minutes: m % 60 });
                          }}
                          className="mt-1 block h-8 w-full rounded-[6px] border border-hairline bg-paper px-2 text-[13px] text-ink"
                        >
                          {[30, 60, 90, 120, 180, 240, 300, 360].map((m) => (
                            <option key={m} value={m}>
                              {m < 60 ? `${m} menit` : `${m / 60} jam`}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[12px] text-slate-soft">
                        Prioritas
                        <select value={t.priority} onChange={(e) => set({ priority: e.target.value as Priority })} className="mt-1 block h-8 w-full rounded-[6px] border border-hairline bg-paper px-2 text-[13px] text-ink">
                          {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as Priority[]).map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_LABEL[p]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[12px] text-slate-soft">
                        Deadline
                        <input type="date" min={today} value={t.date} onChange={(e) => set({ date: e.target.value })} className="tabular mt-1 block h-8 w-full rounded-[6px] border border-hairline bg-paper px-2 text-[13px] text-ink" />
                      </label>
                      <label className="text-[12px] text-slate-soft">
                        Jam
                        <input type="time" value={t.time} onChange={(e) => set({ time: e.target.value })} className="tabular mt-1 block h-8 w-full rounded-[6px] border border-hairline bg-paper px-2 text-[13px] text-ink" />
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
            {tasks.length < 3 && (
              <button
                type="button"
                onClick={() => setTasks((ts) => [...ts, { title: "", hours: 1, minutes: 0, priority: "MEDIUM", date: addDays(today, 5), time: "23:59" }])}
                className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-hairline px-3 text-[13px] text-slate hover:bg-surface hover:text-ink"
              >
                <IconPlus size={13} /> Tambah tugas lain
              </button>
            )}
            <p className="mt-3 text-[12.5px] text-slate-soft">Tugas lebih dari 2 jam otomatis boleh dipecah menjadi beberapa sesi.</p>
          </section>
        )}
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 border-t border-hairline pt-5">
        {step > 0 && (
          <Button variant="ghost" onClick={() => (setError(""), setStep((s) => s - 1))} disabled={pending}>
            Kembali
          </Button>
        )}
        <span className="ml-auto tabular text-[12.5px] text-slate-soft">
          {step + 1} / {STEPS.length}
        </span>
        {step < 2 ? (
          <Button variant="primary" onClick={next}>
            Lanjut
          </Button>
        ) : (
          <Button variant="primary" onClick={finish} loading={pending}>
            {filledTasks().length ? "Buat jadwal pertama saya!" : "Selesai tanpa tugas"}
          </Button>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, onSkip }: { children: React.ReactNode; onSkip: (() => void) | null }) {
  return (
    <main className="min-h-dvh bg-paper">
      <header className="mx-auto flex h-16 max-w-[640px] items-center justify-between px-5">
        <span className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
          <Logo /> FlashB
        </span>
        {onSkip && (
          <button onClick={onSkip} className="text-[13.5px] text-slate-soft underline-offset-4 hover:text-ink hover:underline">
            Lewati untuk sekarang
          </button>
        )}
      </header>
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-6 sm:pt-12">{children}</div>
    </main>
  );
}
