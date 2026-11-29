"use client";

import { useEffect, useMemo, useRef } from "react";
import { fmtDuration, fmtTime, localMinutes, zonedToUtc, dayOfWeek } from "@/lib/time";
import { IconLock } from "../icons";

export type Tone = "fixed" | "skipped" | "task" | "done" | "sudden" | "moved" | "ghost" | "risk" | "proposed" | "proposed-sudden";

export interface GridItem {
  key: string;
  title: string;
  start: number;
  end: number;
  tone: Tone;
  locked?: boolean;
  /** Teks kecil tambahan, mis. "sebelumnya" atau "Mendadak". */
  tag?: string;
  blockId?: string;
  fixed?: boolean;
  /** Jadwal tetap: id dan tanggal lokal kemunculan (untuk libur sekali). */
  fixedId?: string;
  date?: string;
  /** Warna kategori (titik di depan judul). */
  color?: string;
  category?: string;
}

const HOUR_PX = 48;
const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const TONE: Record<Tone, string> = {
  fixed: "border-l-2 border-slate-soft/60 bg-surface text-ink hover:bg-surface-hover",
  skipped: "border border-dashed border-hairline bg-transparent text-faint hover:border-faint",
  task: "border-l-2 border-blue bg-blue-wash text-ink hover:bg-blue-tint",
  done: "border-l-2 border-hairline bg-hairline-soft/70 text-faint line-through",
  sudden: "border-l-2 border-red bg-red-tint/80 text-ink hover:bg-red-tint",
  moved: "border-l-2 border-amber-line bg-amber-tint/85 text-ink hover:bg-amber-tint",
  ghost: "border border-dashed border-amber-line bg-paper/70 text-amber-ink",
  risk: "border border-dashed border-red bg-paper/80 text-red-deep",
  proposed: "border border-dashed border-blue bg-blue-wash/80 text-blue-deep",
  "proposed-sudden": "border-l-2 border-red bg-red-tint text-ink ring-1 ring-inset ring-red/60",
};

const TIME_TONE: Record<Tone, string> = {
  fixed: "text-slate-soft",
  skipped: "text-faint",
  task: "text-blue-deep",
  done: "text-faint",
  sudden: "text-red-deep",
  moved: "text-amber-ink",
  ghost: "text-amber-ink/80",
  risk: "text-red-deep",
  proposed: "text-blue-deep",
  "proposed-sudden": "text-red-deep",
};

export function WeekGrid({
  tz,
  dates,
  today,
  now,
  dayStartMin,
  dayEndMin,
  items,
  freeByDate,
  onSelect,
}: {
  tz: string;
  dates: string[];
  today: string;
  now: number;
  dayStartMin: number;
  dayEndMin: number;
  items: GridItem[];
  freeByDate: Map<string, number>;
  onSelect?: (item: GridItem, rect: DOMRect) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const hours = Math.ceil((dayEndMin - dayStartMin) / 60);
  const height = hours * HOUR_PX;

  // Gulir ke jam sekarang (atau jam 07:00) saat pertama tampil.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = dates.includes(today) ? localMinutes(now, tz) - 60 : 7 * 60;
    el.scrollTop = Math.max(0, ((target - dayStartMin) / 60) * HOUR_PX);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const columns = useMemo(
    () =>
      dates.map((date) => {
        const top = zonedToUtc(date, dayStartMin, tz);
        const bottom = zonedToUtc(date, dayStartMin + hours * 60, tz);
        const dayItems = items
          .filter((i) => i.start < bottom && i.end > top)
          .map((i) => ({ ...i, s: Math.max(i.start, top), e: Math.min(i.end, bottom) }))
          .sort((a, b) => a.s - b.s || b.e - a.e);
        // Lajur sederhana untuk item yang tumpang tindih (mis. pratinjau: bayangan + usulan).
        const lanes: number[] = [];
        const placed = dayItems.map((it) => {
          let lane = lanes.findIndex((end) => end <= it.s);
          if (lane === -1) {
            lane = lanes.length;
            lanes.push(it.e);
          } else lanes[lane] = it.e;
          return { ...it, lane };
        });
        const laneCount = (it: (typeof placed)[number]) =>
          Math.max(1, ...placed.filter((o) => o.s < it.e && o.e > it.s).map((o) => o.lane + 1));
        return { date, top, items: placed.map((it) => ({ ...it, lanes: laneCount(it) })) };
      }),
    [dates, items, dayStartMin, hours, tz],
  );

  const nowTop = ((localMinutes(now, tz) - dayStartMin) / 60) * HOUR_PX;

  return (
    <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto" role="region" aria-label="Timeline jadwal">
      <div className="min-w-fit" style={{ ["--cols" as string]: dates.length }}>
        <div
          className="sticky top-0 z-20 grid border-b border-hairline bg-paper"
          style={{ gridTemplateColumns: `56px repeat(${dates.length}, minmax(${dates.length === 1 ? 280 : 128}px, 1fr))` }}
        >
          <span />
          {dates.map((date) => {
            const isToday = date === today;
            const free = freeByDate.get(date) ?? 0;
            const past = zonedToUtc(date, dayEndMin, tz) <= now;
            return (
              <div key={date} className="border-l border-hairline-soft px-2 py-2 text-center">
                <div className={`text-[12px] font-medium leading-4 ${isToday ? "text-blue" : "text-slate-soft"}`}>{DAY_SHORT[dayOfWeek(date)]}</div>
                <div
                  className={`tabular mx-auto mt-1 grid size-8 place-items-center rounded-full text-[16px] leading-none ${
                    isToday ? "bg-blue font-medium text-white" : "font-medium text-ink"
                  }`}
                >
                  {Number(date.slice(8, 10))}
                </div>
                <div className={`tabular mt-1 text-[12px] leading-4 ${!past && free < 30 ? "font-medium text-slate" : "text-slate-soft"}`}>
                  {past ? "Sudah lewat" : free < 30 ? "Penuh" : `${fmtDuration(Math.floor(free / 15) * 15)} kosong`}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="relative grid"
          style={{ gridTemplateColumns: `56px repeat(${dates.length}, minmax(${dates.length === 1 ? 280 : 128}px, 1fr))`, height }}
        >
          <div className="relative">
            {Array.from({ length: hours }, (_, h) => (
              <span
                key={h}
                className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-faint"
                style={{ top: h * HOUR_PX }}
              >
                {h === 0 ? "" : fmtTime(zonedToUtc(dates[0], dayStartMin + h * 60, tz), tz)}
              </span>
            ))}
          </div>
          {columns.map((col) => (
            <div
              key={col.date}
              className="relative border-l border-hairline-soft"
              style={{
                backgroundImage: `repeating-linear-gradient(to bottom, var(--color-hairline-soft) 0 1px, transparent 1px ${HOUR_PX}px)`,
              }}
            >
              {col.items.map((it) => {
                const top = ((it.s - col.top) / 3_600_000) * HOUR_PX;
                const h = Math.max(18, ((it.e - it.s) / 3_600_000) * HOUR_PX - 2);
                const width = 100 / it.lanes;
                const interactive = Boolean(onSelect) && (it.tone === "task" || it.tone === "done" || it.tone === "sudden" || it.tone === "moved" || it.tone === "fixed" || it.tone === "skipped");
                const Tag = interactive ? "button" : "div";
                return (
                  <Tag
                    key={it.key}
                    type={interactive ? "button" : undefined}
                    onClick={interactive ? (e: React.MouseEvent<HTMLElement>) => onSelect!(it, e.currentTarget.getBoundingClientRect()) : undefined}
                    className={`absolute overflow-hidden rounded-[var(--radius-chip)] px-2 py-1 text-left text-[12px] leading-4 transition-colors ${TONE[it.tone]} ${
                      interactive ? "cursor-pointer focus-visible:z-10" : ""
                    }`}
                    style={{ top: top + 1, height: h, left: `calc(${it.lane * width}% + 3px)`, width: `calc(${width}% - 6px)` }}
                    title={`${it.title} · ${fmtTime(it.start, tz)}–${fmtTime(it.end, tz)}`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      {it.locked && <IconLock size={11} className="shrink-0 text-slate-soft" />}
                      {it.color && <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: it.color }} aria-hidden="true" />}
                      <span className={`truncate ${it.tone === "skipped" ? "line-through" : ""}`}>{it.title}</span>
                    </span>
                    {h >= 34 && (
                      <span className={`tabular mt-0.5 block truncate text-[11px] leading-4 ${TIME_TONE[it.tone]}`}>
                        {fmtTime(it.start, tz)}–{fmtTime(it.end, tz)}
                        {it.tag ? ` · ${it.tag}` : ""}
                      </span>
                    )}
                  </Tag>
                );
              })}
              {col.date === today && nowTop >= 0 && nowTop <= height && (
                <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: nowTop }} aria-hidden="true">
                  <div className="absolute -left-1 -top-[4px] size-2 rounded-full bg-blue" />
                  <div className="h-[2px] bg-blue" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
