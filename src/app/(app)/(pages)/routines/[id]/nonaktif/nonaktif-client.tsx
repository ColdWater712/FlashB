"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { CategoryDot } from "@/components/category-picker";
import { IconCalendarOff, IconChevronLeft, IconChevronRight, IconUndo } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { Button, Notice, Toast } from "@/components/ui";
import { addDays, dayOfWeek, fmtDayLong, parseHM } from "@/lib/time";
import type { Category, FixedSchedule } from "@/lib/types";
import { restoreOccurrence, skipOccurrence } from "../../../actions";

const DAY_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HEAD = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MAX_MONTHS_AHEAD = 6;

/** Senin pada minggu yang memuat tanggal ini. */
const weekStart = (date: string) => addDays(date, -((dayOfWeek(date) + 6) % 7));
const monthKey = (date: string) => date.slice(0, 7);
const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return t.toISOString().slice(0, 7);
};

export function NonaktifClient({
  routine,
  category,
  offDates,
  ready,
  today,
  nowMin,
}: {
  routine: FixedSchedule;
  category: Category | null;
  offDates: string[];
  ready: boolean;
  today: string;
  nowMin: number;
}) {
  const [off, setOff] = useState(() => new Set(offDates));
  const [month, setMonth] = useState(monthKey(today));
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const startMin = parseHM(routine.start_time);

  /** Tanggal paling awal yang masih bisa dinonaktifkan: hari ini bila jadwalnya belum mulai. */
  const firstSelectable = nowMin < startMin ? today : addDays(today, 1);
  const lastSelectable = addDays(`${addMonths(monthKey(today), MAX_MONTHS_AHEAD)}-01`, -1);

  const selectable = (date: string) => {
    if (date < firstSelectable || date > lastSelectable) return false;
    return routine.is_recurring ? dayOfWeek(date) === routine.day_of_week : date === routine.specific_date;
  };

  /** Kemunculan berikutnya: minggu ini bila harinya belum lewat, kalau sudah lewat minggu depan. */
  const next = useMemo(() => {
    if (!routine.is_recurring) return routine.specific_date && routine.specific_date >= firstSelectable ? routine.specific_date : null;
    for (let i = 0; i < 8; i++) {
      const d = addDays(firstSelectable, i);
      if (dayOfWeek(d) === routine.day_of_week) return d;
    }
    return null;
  }, [routine, firstSelectable]);
  const nextIsThisWeek = next ? weekStart(next) === weekStart(today) : false;

  function toggle(date: string) {
    if (!ready || pending) return;
    const isOff = off.has(date);
    setOff((s) => {
      const n = new Set(s);
      if (isOff) n.delete(date);
      else n.add(date);
      return n;
    });
    start(async () => {
      const r = isOff ? await restoreOccurrence({ fixedId: routine.id, date }) : await skipOccurrence({ fixedId: routine.id, date });
      if (!r.ok) {
        setOff((s) => {
          const n = new Set(s);
          if (isOff) n.add(date);
          else n.delete(date);
          return n;
        });
        setToast({ tone: "error", text: r.error });
      } else setToast({ tone: "ok", text: isOff ? `${fmtDayLong(date)} aktif lagi.` : `${fmtDayLong(date)} dinonaktifkan. Minggu lainnya tetap berjalan.` });
    });
  }

  // Sel kalender (mulai Senin) untuk bulan yang ditampilkan.
  const first = `${month}-01`;
  const gridStart = weekStart(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)).filter((d, i) => i < 35 || monthKey(d) === month);
  const canPrev = month > monthKey(today);
  const canNext = month < addMonths(monthKey(today), MAX_MONTHS_AHEAD - 1);
  const upcoming = [...off].filter((d) => d >= today).sort();
  const dayName = routine.is_recurring ? DAY_LONG[routine.day_of_week ?? 0] : null;

  return (
    <>
      <PageHeader
        title={`Nonaktifkan: ${routine.title}`}
        description={`${dayName ? `Setiap ${dayName}` : fmtDayLong(routine.specific_date ?? today)} · ${routine.start_time}–${routine.end_time}${category ? ` · ${category.name}` : ""}`}
      >
        <Link href="/routines" className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] px-3 text-[14px] text-slate hover:bg-surface-hover hover:text-ink">
          <IconChevronLeft size={16} /> Jadwal Tetap
        </Link>
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-[980px] gap-6 px-3 py-6 sm:px-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-6">
            {!ready && <Notice tone="warn">Fitur ini butuh tabel tanggal nonaktif. Jalankan supabase/migrations/0003_fixed_exceptions.sql di Supabase SQL Editor.</Notice>}

            {/* Paling cepat: minggu ini atau minggu depan */}
            {next && (
              <section aria-labelledby="next-title" className="rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
                <h2 id="next-title" className="text-[13px] font-medium text-slate-soft">
                  {nextIsThisWeek ? "Minggu ini" : "Minggu depan"}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={`text-[20px] font-semibold tracking-tight ${off.has(next) ? "text-slate-soft line-through" : ""}`}>{fmtDayLong(next)}</p>
                    <p className="tabular text-[13px] text-slate">
                      {routine.start_time}–{routine.end_time}
                      {off.has(next) ? " · nonaktif" : ""}
                    </p>
                  </div>
                  {off.has(next) ? (
                    <Button onClick={() => toggle(next)} disabled={!ready || pending}>
                      <IconUndo size={15} /> Aktifkan lagi
                    </Button>
                  ) : (
                    <Button variant="primary" onClick={() => toggle(next)} disabled={!ready || pending}>
                      <IconCalendarOff size={15} /> Nonaktifkan tanggal ini
                    </Button>
                  )}
                </div>
                {!nextIsThisWeek && routine.is_recurring && (
                  <p className="mt-2 text-[12.5px] text-slate-soft">{dayName} minggu ini sudah lewat, jadi pilihan tercepat adalah minggu depan.</p>
                )}
              </section>
            )}

            {/* Kalender: hanya hari jadwal ini yang bisa dipilih */}
            <section aria-labelledby="cal-title">
              <div className="flex items-center justify-between gap-3">
                <h2 id="cal-title" className="text-[15px] font-semibold">
                  Pilih tanggal lain
                </h2>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" aria-label="Bulan sebelumnya" disabled={!canPrev} onClick={() => setMonth((m) => addMonths(m, -1))}>
                    <IconChevronLeft />
                  </Button>
                  <span className="tabular min-w-36 text-center text-[14px] font-medium" aria-live="polite">
                    {MONTHS[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}
                  </span>
                  <Button size="sm" variant="ghost" aria-label="Bulan berikutnya" disabled={!canNext} onClick={() => setMonth((m) => addMonths(m, 1))}>
                    <IconChevronRight />
                  </Button>
                </div>
              </div>
              <p className="mt-1 text-[13px] text-slate-soft">
                {dayName ? `Hanya hari ${dayName} yang bisa dipilih.` : "Hanya tanggal jadwal ini yang bisa dipilih."} Klik untuk menonaktifkan, klik lagi untuk mengaktifkan.
              </p>

              <div className="mt-3 rounded-[var(--radius-card)] border border-hairline p-2 sm:p-3">
                <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[12px] font-medium text-slate-soft">
                  {HEAD.map((h, i) => (
                    <span key={h} className={routine.is_recurring && (i + 1) % 7 === routine.day_of_week ? "text-ink" : ""}>
                      {h}
                    </span>
                  ))}
                </div>
                <div role="group" aria-label="Kalender tanggal nonaktif" className="grid grid-cols-7 gap-1">
                  {cells.map((d) => {
                    const inMonth = monthKey(d) === month;
                    const can = selectable(d);
                    const isOff = off.has(d);
                    const isToday = d === today;
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={!inMonth || !can || !ready}
                        aria-pressed={can ? isOff : undefined}
                        aria-label={`${fmtDayLong(d)}${isOff ? ", nonaktif" : ""}${can ? "" : ", tidak bisa dipilih"}`}
                        onClick={() => toggle(d)}
                        className={`tabular relative grid h-11 place-items-center rounded-[var(--radius-control)] text-[14px] transition-colors sm:h-12 ${
                          !inMonth
                            ? "cursor-default text-faint/35"
                            : can
                              ? isOff
                                ? "bg-blue font-semibold text-white hover:bg-blue-hover"
                                : "border border-hairline font-medium text-ink hover:border-blue hover:bg-blue-wash"
                              : "cursor-not-allowed text-faint/60"
                        }`}
                      >
                        {Number(d.slice(8, 10))}
                        {inMonth && isToday && <span className="absolute bottom-1.5 size-1 rounded-full bg-blue" aria-hidden="true" />}
                        {inMonth && can && isOff && <IconCalendarOff size={10} className="absolute right-1.5 top-1.5 opacity-80" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-soft">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3 rounded-[3px] border border-hairline" aria-hidden="true" /> Bisa dipilih
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-3 rounded-[3px] bg-blue" aria-hidden="true" /> Nonaktif
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-blue" aria-hidden="true" /> Hari ini
                </span>
              </p>
            </section>
          </div>

          <aside aria-labelledby="list-title" className="h-fit rounded-[var(--radius-card)] border border-hairline bg-surface p-4 lg:sticky lg:top-6">
            <h2 id="list-title" className="flex items-center gap-2 text-[15px] font-semibold">
              {category && <CategoryDot color={category.color} size={9} />}
              Tanggal nonaktif
            </h2>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-[13px] text-slate-soft">Belum ada. Jadwal ini berjalan setiap minggu.</p>
            ) : (
              <ul className="mt-2 divide-y divide-hairline">
                {upcoming.map((d) => (
                  <li key={d} className="flex items-center gap-2 py-2 text-[13.5px]">
                    <span className="tabular min-w-0 flex-1">{fmtDayLong(d)}</span>
                    <Button size="sm" variant="ghost" onClick={() => toggle(d)} disabled={pending}>
                      <IconUndo size={13} /> Aktifkan
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 border-t border-hairline pt-3 text-[12.5px] text-slate-soft">
              Tanggal nonaktif kosong di kalender Dashboard, jadi FlashB bisa memakai jamnya untuk tugas. Minggu-minggu lainnya tetap seperti biasa.
            </p>
          </aside>
        </div>
      </div>
      {toast && <Toast tone={toast.tone} text={toast.text} onClose={() => setToast(null)} />}
    </>
  );
}
