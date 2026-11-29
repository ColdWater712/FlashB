"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { IconAlert, IconCalendarOff, IconPlus, IconUndo } from "@/components/icons";
import { CategoryDot, CategoryManager, CategoryPicker } from "@/components/category-picker";
import { Button, Field, inputClass, Modal, Notice, Toast } from "@/components/ui";
import { addDays, dayOfWeek, fmtDayLong, hm, parseHM } from "@/lib/time";
import type { Category, FixedSchedule, FixedSkip, Profile } from "@/lib/types";
import { WeekTimetable, type Draft } from "./week-timetable";
import { deleteRoutine, restoreOccurrence, saveRhythm, saveRoutine, skipOccurrence, toggleRoutine, type ActionResult } from "../actions";

const DAYS = [
  { d: 1, short: "Sen", long: "Senin" },
  { d: 2, short: "Sel", long: "Selasa" },
  { d: 3, short: "Rab", long: "Rabu" },
  { d: 4, short: "Kam", long: "Kamis" },
  { d: 5, short: "Jum", long: "Jumat" },
  { d: 6, short: "Sab", long: "Sabtu" },
  { d: 0, short: "Min", long: "Minggu" },
];

const FOCUS: { v: Profile["peak_focus_period"]; label: string; hint: string }[] = [
  { v: "MORNING", label: "Pagi", hint: "08:00–12:00" },
  { v: "AFTERNOON", label: "Siang", hint: "13:00–17:00" },
  { v: "NIGHT", label: "Malam", hint: "19:00–22:00" },
];

type Rhythm = Pick<Profile, "wake_time" | "sleep_time" | "peak_focus_period">;

/** Tanggal kemunculan berikutnya (mulai hari ini) dari sebuah jadwal tetap. */
function nextDates(r: FixedSchedule, today: string, count: number) {
  if (!r.is_recurring) return r.specific_date && r.specific_date >= today ? [r.specific_date] : [];
  const out: string[] = [];
  for (let i = 0; out.length < count && i < 7 * count + 7; i++) {
    const d = addDays(today, i);
    if (dayOfWeek(d) === r.day_of_week) out.push(d);
  }
  return out;
}

export function RoutinesClient({
  routines,
  rhythm,
  conflicts,
  skips,
  today,
  categories: initialCategories,
  categoriesReady,
}: {
  routines: FixedSchedule[];
  rhythm: Rhythm;
  conflicts: { id: string; text: string }[];
  skips: FixedSkip[];
  today: string;
  categories: Category[];
  categoriesReady: boolean;
}) {
  const [categories, setCategories] = useState(initialCategories);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const [editing, setEditing] = useState<FixedSchedule | "new" | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  // Perubahan jam lewat seret ditampilkan langsung, lalu disimpan di server.
  const [moved, setMoved] = useState<Record<string, Partial<FixedSchedule>>>({});
  const view = routines.map((r) => (moved[r.id] ? { ...r, ...moved[r.id] } : r));
  const [toast, setToast] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      setToast(r.ok && !r.message ? null : r);
    });

  const byId = new Map(routines.map((r) => [r.id, r]));
  const upcomingSkips = skips
    .filter((x) => x.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((skip) => ({ skip, routine: byId.get(skip.fixed_schedule_id) }));
  function changeTime(r: FixedSchedule, day: number, startMin: number, endMin: number) {
    const patch = { day_of_week: day, start_time: hm(startMin), end_time: hm(endMin) };
    if (patch.day_of_week === r.day_of_week && patch.start_time === r.start_time && patch.end_time === r.end_time) return;
    setMoved((m) => ({ ...m, [r.id]: patch }));
    start(async () => {
      const res = await saveRoutine({ id: r.id, title: r.title, kind: "weekly", days: [day], start_time: patch.start_time, end_time: patch.end_time });
      if (!res.ok) {
        setMoved((m) => {
          const next = { ...m };
          delete next[r.id];
          return next;
        });
        setToast(res);
      } else setToast({ ok: true, message: `"${r.title}" dipindah ke ${DAYS.find((d) => d.d === day)?.long} ${patch.start_time}–${patch.end_time}.` });
    });
  }

  const dated = routines.filter((r) => !r.is_recurring).sort((a, b) => (a.specific_date ?? "").localeCompare(b.specific_date ?? ""));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid max-w-[1120px] gap-6 px-3 py-5 sm:px-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="weekly-title" className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="weekly-title" className="text-[15px] font-semibold">
              Jadwal tetap mingguan
            </h2>
            <Button
              variant="primary"
              onClick={() => {
                setDraft(null);
                setEditing("new");
              }}
            >
              <IconPlus size={15} /> Tambah jadwal tetap
            </Button>
          </div>

          {conflicts.length > 0 && (
            <Notice tone="warn">
              <span className="flex gap-2">
                <IconAlert size={16} className="mt-0.5 shrink-0" />
                <span>
                  <b className="font-semibold">{conflicts.length} blok tugas kini bertabrakan dengan jadwal tetap.</b>
                  <ul className="mt-1 list-disc pl-4">
                    {conflicts.slice(0, 5).map((c) => (
                      <li key={c.id}>{c.text}</li>
                    ))}
                  </ul>
                  <Link href="/dashboard" className="mt-1.5 inline-block font-semibold underline underline-offset-4">
                    Susun ulang di Dashboard
                  </Link>
                </span>
              </span>
            </Notice>
          )}

          <p className="text-[13px] text-slate-soft">
            Seret di kolom hari untuk menambah jadwal (seret ke samping untuk beberapa hari sekaligus). Seret blok untuk memindah, tarik tepi bawahnya untuk mengubah durasi, klik blok untuk mengubah nama, kategori, atau menonaktifkan. Di layar sentuh, ketuk slot kosong untuk menambah.
          </p>
          <WeekTimetable
            routines={view}
            categories={catById}
            wakeMin={parseHM(rhythm.wake_time)}
            sleepMin={parseHM(rhythm.sleep_time)}
            onCreate={(d) => {
              setDraft(d);
              setEditing("new");
            }}
            onEdit={(r) => setEditing(r)}
            onChangeTime={changeTime}
          />

          <h2 className="pt-2 text-[15px] font-semibold">Tanggal tertentu</h2>
          {dated.length === 0 ? (
            <p className="text-[13.5px] text-slate-soft">Belum ada. Pakai ini untuk acara tetap yang hanya sekali, mis. ujian atau wisuda.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {dated.map((r) => (
                <RoutineChip key={r.id} r={r} category={r.category_id ? catById.get(r.category_id) : undefined} onEdit={() => setEditing(r)} onToggle={(v) => run(() => toggleRoutine(r.id, v))} disabled={pending} showDate />
              ))}
            </div>
          )}
          <h2 className="pt-2 text-[15px] font-semibold">Libur sekali yang akan datang</h2>
          {upcomingSkips.length === 0 ? (
            <p className="text-[13.5px] text-slate-soft">
              Tidak ada. Bila suatu jadwal tetap kosong sekali saja (mis. kelas dibatalkan), buka jadwalnya lalu pilih tanggalnya, atau klik bloknya di Dashboard → Kosongkan sekali. Minggu-minggu berikutnya tetap seperti biasa.
            </p>
          ) : (
            <ul className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-card)] border border-hairline">
              {upcomingSkips.map(({ skip, routine }) => (
                <li key={skip.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-[13.5px]">
                  <IconCalendarOff size={15} className="shrink-0 text-slate-soft" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium line-through decoration-slate-soft">{routine?.title ?? "Jadwal tetap"}</span>
                    <span className="tabular text-slate-soft">
                      {" "}
                      · {fmtDayLong(skip.date)}
                      {routine ? ` · ${routine.start_time}–${routine.end_time}` : ""}
                    </span>
                  </span>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => restoreOccurrence({ fixedId: skip.fixed_schedule_id, date: skip.date }))}>
                    <IconUndo size={14} /> Kembalikan
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4 lg:sticky lg:top-5 lg:h-fit">
          <RhythmCard rhythm={rhythm} onSaved={setToast} />
          {categoriesReady ? (
            <CategoryManager
              categories={categories}
              onChange={(next, message) => {
                setCategories(next);
                if (message) setToast({ ok: true, message });
              }}
            />
          ) : (
            <Notice tone="info">Kategori belum aktif. Jalankan supabase/migrations/0004_categories.sql di Supabase SQL Editor, lalu muat ulang halaman ini.</Notice>
          )}
        </div>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Tambah jadwal tetap" : "Ubah jadwal tetap"}>
        {editing !== null && (
          <RoutineForm
            key={editing === "new" ? `new-${draft?.days.join("")}-${draft?.start}-${draft?.end}` : editing.id}
            routine={editing === "new" ? null : editing}
            draft={editing === "new" ? draft : null}
            onToggleActive={(r, v) => {
              setEditing(null);
              run(() => toggleRoutine(r.id, v));
            }}
            today={today}
            skips={skips}
            categories={categoriesReady ? categories : null}
            onCategoryCreated={(c) => setCategories((cs) => [...cs, c])}
            onClose={() => setEditing(null)}
            onDone={(r) => {
              setEditing(null);
              setToast(r);
            }}
          />
        )}
      </Modal>

      {toast && (toast.ok ? toast.message : toast.error) && (
        <Toast tone={toast.ok ? "ok" : "error"} text={(toast.ok ? toast.message : toast.error) ?? ""} onClose={() => setToast(null)} />
      )}
    </div>
  );
}

function RoutineChip({
  r,
  category,
  onEdit,
  onToggle,
  disabled,
  showDate,
}: {
  r: FixedSchedule;
  category?: Category;
  onEdit: () => void;
  onToggle: (v: boolean) => void;
  disabled: boolean;
  showDate?: boolean;
}) {
  return (
    <span className={`flex items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-fixed py-1.5 pl-3 pr-1.5 text-[13px] ${r.is_active ? "" : "opacity-50"}`}>
      <button onClick={onEdit} className="flex items-center gap-1.5 text-left hover:underline" title={category ? `Ubah · ${category.name}` : "Ubah"}>
        {category && <CategoryDot color={category.color} />}
        <span className="font-medium text-ink">{r.title}</span>
        <span className="tabular text-slate-soft">
          {showDate && r.specific_date ? `${r.specific_date.slice(8, 10)}/${r.specific_date.slice(5, 7)} · ` : ""}
          {r.start_time}–{r.end_time}
        </span>
      </button>
      <Switch checked={r.is_active} onChange={onToggle} disabled={disabled} label={`${r.is_active ? "Nonaktifkan" : "Aktifkan"} ${r.title}`} />
    </span>
  );
}

function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={checked ? "Aktif" : "Nonaktif sementara"}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-8 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-blue" : "bg-hairline"}`}
    >
      <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-transform ${checked ? "translate-x-3.5" : "translate-x-0.5"}`} />
    </button>
  );
}

function RoutineForm({
  routine,
  onClose,
  onDone,
  today,
  skips,
  categories,
  onCategoryCreated,
  draft,
  onToggleActive,
}: {
  draft: Draft | null;
  onToggleActive: (r: FixedSchedule, active: boolean) => void;
  routine: FixedSchedule | null;
  onClose: () => void;
  onDone: (r: ActionResult) => void;
  today: string;
  skips: FixedSkip[];
  /** null = fitur kategori belum aktif (migrasi 0004). */
  categories: Category[] | null;
  onCategoryCreated: (c: Category) => void;
}) {
  const [categoryId, setCategoryId] = useState<string | null>(routine?.category_id ?? null);
  const skipped = new Set(skips.filter((x) => x.fixed_schedule_id === routine?.id).map((x) => x.date));
  const [kind, setKind] = useState<"weekly" | "date">(routine && !routine.is_recurring ? "date" : "weekly");
  const [days, setDays] = useState<number[]>(routine?.day_of_week != null ? [routine.day_of_week] : (draft?.days ?? [1, 2, 3, 4, 5]));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await saveRoutine({
        id: routine?.id,
        title: String(f.get("title") ?? ""),
        kind,
        days,
        date: String(f.get("date") ?? ""),
        start_time: String(f.get("start") ?? ""),
        end_time: String(f.get("end") ?? ""),
        ...(categories ? { category_id: categoryId } : {}),
      });
      if (!r.ok) setError(r.error);
      else onDone(r);
    });
  }

  function remove() {
    if (!routine || !confirm(`Hapus "${routine.title}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    start(async () => onDone(await deleteRoutine(routine.id)));
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="space-y-4 px-5 py-4">
        <Field label="Nama aktivitas">
          <input name="title" defaultValue={routine?.title} autoFocus maxLength={120} className={inputClass} placeholder="mis. Kuliah Basis Data, Shift kerja, Sholat Jumat" />
        </Field>
        {categories && <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} onCreated={onCategoryCreated} />}
        <div role="radiogroup" aria-label="Jenis" className="grid grid-cols-2 rounded-[var(--radius-control)] bg-paper p-1 text-[13.5px]">
          {(
            [
              ["weekly", "Rutin mingguan"],
              ["date", "Tanggal tertentu"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-[6px] py-1.5 font-medium ${kind === k ? "bg-surface-hover text-ink" : "text-slate hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {kind === "weekly" ? (
          <fieldset>
            <legend className="text-[13px] font-medium">Hari</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DAYS.map((d) => {
                const on = days.includes(d.d);
                return (
                  <button
                    key={d.d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setDays((xs) => (on ? xs.filter((x) => x !== d.d) : [...xs, d.d]))}
                    className={`h-8 min-w-11 rounded-[var(--radius-control)] border px-2 text-[13px] font-medium transition-colors ${
                      on ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
            {routine && <p className="mt-1.5 text-[12px] text-slate-soft">Hari tambahan disimpan sebagai jadwal terpisah.</p>}
          </fieldset>
        ) : (
          <Field label="Tanggal">
            <input name="date" type="date" defaultValue={routine?.specific_date ?? ""} className={`${inputClass} tabular`} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mulai">
            <input name="start" type="time" step={300} defaultValue={routine?.start_time ?? draft?.start ?? "08:00"} className={`${inputClass} tabular`} />
          </Field>
          <Field label="Selesai">
            <input name="end" type="time" step={300} defaultValue={routine?.end_time ?? draft?.end ?? "10:00"} className={`${inputClass} tabular`} />
          </Field>
        </div>
        {routine && (
          <label className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-hairline px-3 py-2.5 text-[13.5px]">
            <span>
              <span className="font-medium">Aktif</span>
              <span className="block text-[12.5px] text-slate-soft">Nonaktifkan sementara, mis. saat libur semester, tanpa menghapus.</span>
            </span>
            <Switch checked={routine.is_active} onChange={(v) => onToggleActive(routine, v)} label={routine.is_active ? "Nonaktifkan" : "Aktifkan"} />
          </label>
        )}
        {routine && routine.is_active && nextDates(routine, today, 4).length > 0 && (
          <fieldset className="rounded-[var(--radius-control)] border border-hairline px-3 py-3">
            <legend className="px-1 text-[13px] font-medium">Kosongkan sekali</legend>
            <p className="text-[12.5px] text-slate-soft">Pilih tanggal yang libur. Hanya tanggal itu yang kosong; minggu berikutnya tetap seperti biasa.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {nextDates(routine, today, 4).map((d) => {
                const off = skipped.has(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={off}
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const r = off ? await restoreOccurrence({ fixedId: routine.id, date: d }) : await skipOccurrence({ fixedId: routine.id, date: d });
                        if (!r.ok) setError(r.error);
                        else onDone(r);
                      })
                    }
                    className={`tabular h-8 rounded-[var(--radius-control)] border px-2.5 text-[12.5px] font-medium transition-colors disabled:opacity-50 ${
                      off ? "border-dashed border-amber-line bg-amber-tint text-amber-ink line-through" : "border-hairline text-slate hover:text-ink"
                    }`}
                    title={off ? "Libur sekali. Klik untuk mengembalikan." : "Klik untuk mengosongkan tanggal ini saja."}
                  >
                    {fmtDayLong(d)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <div className="flex items-center gap-2 border-t border-hairline px-5 py-3">
        {routine && (
          <Button type="button" variant="ghost" onClick={remove} disabled={pending} className="mr-auto text-red-deep">
            Hapus
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onClose} className={routine ? "" : "ml-auto"}>
          Batal
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

function RhythmCard({ rhythm, onSaved }: { rhythm: Rhythm; onSaved: (r: ActionResult) => void }) {
  const [focus, setFocus] = useState(rhythm.peak_focus_period);
  const [wake, setWake] = useState(rhythm.wake_time);
  const [sleep, setSleep] = useState(rhythm.sleep_time);
  const [pending, start] = useTransition();
  let span = parseHM(sleep) - parseHM(wake);
  if (span <= 0) span += 1440;

  return (
    <section aria-labelledby="rhythm-title" className="h-fit rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
      <h2 id="rhythm-title" className="text-[15px] font-semibold">
        Jam tidur & fokus
      </h2>
      <p className="mt-1 text-[13px] text-slate-soft">FlashB hanya menjadwalkan di antara jam bangun dan jam tidur, dan menaruh tugas penting di jam fokus.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Bangun">
          <input type="time" value={wake} onChange={(e) => setWake(e.target.value)} className={`${inputClass} tabular`} />
        </Field>
        <Field label="Tidur">
          <input type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} className={`${inputClass} tabular`} />
        </Field>
      </div>
      <p className="tabular mt-2 text-[12.5px] text-slate-soft">
        Jam aktif {Math.floor(span / 60)} jam{span % 60 ? ` ${span % 60} menit` : ""}
      </p>
      <fieldset className="mt-4">
        <legend className="text-[13px] font-medium">Jam fokus utama</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {FOCUS.map((f) => (
            <button
              key={f.v}
              type="button"
              aria-pressed={focus === f.v}
              onClick={() => setFocus(f.v)}
              className={`rounded-[var(--radius-control)] border px-2 py-2 text-left transition-colors ${
                focus === f.v ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:text-ink"
              }`}
            >
              <span className="block text-[13.5px] font-medium">{f.label}</span>
              <span className="tabular block text-[11.5px] opacity-80">{f.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <Button
        variant="primary"
        className="mt-4 w-full"
        loading={pending}
        onClick={() => start(async () => onSaved(await saveRhythm({ wake_time: wake, sleep_time: sleep, peak_focus_period: focus })))}
      >
        Simpan & sinkronkan
      </Button>
    </section>
  );
}
