"use client";

import { useMemo, useRef, useState } from "react";
import { hm, parseHM } from "@/lib/time";
import type { Category, FixedSchedule } from "@/lib/types";

/** Urutan kolom: Senin … Minggu. */
export const WEEK = [
  { d: 1, short: "Sen", long: "Senin" },
  { d: 2, short: "Sel", long: "Selasa" },
  { d: 3, short: "Rab", long: "Rabu" },
  { d: 4, short: "Kam", long: "Kamis" },
  { d: 5, short: "Jum", long: "Jumat" },
  { d: 6, short: "Sab", long: "Sabtu" },
  { d: 0, short: "Min", long: "Minggu" },
];

const HOUR_PX = 44;
const SNAP = 15;
const LABEL_W = 52;

export interface Draft {
  days: number[];
  start: string;
  end: string;
}

type Drag =
  | { mode: "create"; col0: number; col1: number; a: number; b: number }
  | { mode: "move"; id: string; col: number; start: number; dur: number; grab: number; x0: number; y0: number; moved: boolean }
  | { mode: "resize"; id: string; col: number; start: number; end: number };

const span = (r: Pick<FixedSchedule, "start_time" | "end_time">) => {
  const s = parseHM(r.start_time);
  let e = parseHM(r.end_time);
  if (e <= s) e += 1440;
  return { s, e };
};

const label = (m: number) => (m >= 1440 ? "24:00" : hm(m));

/**
 * Timetable mingguan untuk jadwal tetap: seret di kolom hari untuk membuat jadwal,
 * seret blok untuk memindah, tarik tepi bawah untuk mengubah durasi, klik blok untuk mengubah detail.
 */
export function WeekTimetable({
  routines,
  categories,
  wakeMin,
  sleepMin,
  onCreate,
  onEdit,
  onChangeTime,
}: {
  routines: FixedSchedule[];
  categories: Map<string, Category>;
  wakeMin: number;
  sleepMin: number;
  onCreate: (d: Draft) => void;
  onEdit: (r: FixedSchedule) => void;
  onChangeTime: (r: FixedSchedule, day: number, start: number, end: number) => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const weekly = routines.filter((r) => r.is_recurring && r.day_of_week !== null);

  // Rentang jam: jam bangun–tidur, diperluas agar semua jadwal tetap terlihat.
  const [top, bottom] = useMemo(() => {
    let lo = wakeMin;
    let hi = sleepMin <= wakeMin ? 1440 : sleepMin;
    for (const r of weekly) {
      const { s, e } = span(r);
      lo = Math.min(lo, s);
      hi = Math.max(hi, Math.min(e, 1440));
    }
    return [Math.floor(lo / 60) * 60, Math.min(1440, Math.ceil(hi / 60) * 60)];
  }, [weekly, wakeMin, sleepMin]);
  const height = ((bottom - top) / 60) * HOUR_PX;

  function locate(e: { clientX: number; clientY: number }) {
    const rect = body.current!.getBoundingClientRect();
    const colW = (rect.width - LABEL_W) / 7;
    const col = Math.max(0, Math.min(6, Math.floor((e.clientX - rect.left - LABEL_W) / colW)));
    const raw = top + ((e.clientY - rect.top) / HOUR_PX) * 60;
    const min = Math.max(top, Math.min(bottom, Math.round(raw / SNAP) * SNAP));
    return { col, min };
  }

  function onBackgroundDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    const { col, min } = locate(e);
    if (e.pointerType === "touch") {
      // Di layar sentuh: ketuk slot untuk membuat jadwal 1 jam (seret dipakai untuk menggulir).
      const start = Math.floor(min / 60) * 60;
      onCreate({ days: [WEEK[col].d], start: hm(start), end: label(Math.min(bottom, start + 60)) });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ mode: "create", col0: col, col1: col, a: min, b: min });
  }

  function onBlockDown(e: React.PointerEvent, r: FixedSchedule, col: number, resize: boolean) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (e.pointerType === "touch" && !resize) return; // ketuk = klik → ubah detail
    body.current!.setPointerCapture(e.pointerId);
    const { s, e: end } = span(r);
    const { min } = locate(e);
    setDrag(
      resize
        ? { mode: "resize", id: r.id, col, start: s, end: Math.min(end, 1440) }
        : { mode: "move", id: r.id, col, start: s, dur: end - s, grab: min - s, x0: e.clientX, y0: e.clientY, moved: false },
    );
  }

  function onMove(e: React.PointerEvent) {
    if (!drag) return;
    const { col, min } = locate(e);
    if (drag.mode === "create") setDrag({ ...drag, col1: col, b: min });
    else if (drag.mode === "resize") setDrag({ ...drag, end: Math.max(drag.start + SNAP, min) });
    else {
      const moved = drag.moved || Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 4;
      const start = Math.max(top, Math.min(bottom - drag.dur, Math.round((min - drag.grab) / SNAP) * SNAP));
      setDrag({ ...drag, col, start, moved });
    }
  }

  function onUp() {
    const d = drag;
    setDrag(null);
    if (!d) return;
    if (d.mode === "create") {
      let s = Math.min(d.a, d.b);
      let en = Math.max(d.a, d.b);
      if (en - s < SNAP) {
        // klik tanpa seret: blok 1 jam mulai dari jam penuh terdekat
        s = Math.floor(s / 60) * 60;
        en = Math.min(bottom, s + 60);
      }
      const cols = [Math.min(d.col0, d.col1), Math.max(d.col0, d.col1)];
      onCreate({ days: WEEK.slice(cols[0], cols[1] + 1).map((w) => w.d), start: hm(s), end: label(en) });
      return;
    }
    const r = weekly.find((x) => x.id === d.id);
    if (!r) return;
    if (d.mode === "move" && !d.moved) return onEdit(r);
    if (d.mode === "move") onChangeTime(r, WEEK[d.col].d, d.start, d.start + d.dur);
    else onChangeTime(r, WEEK[d.col].d, d.start, d.end);
  }

  // Blok per kolom, dengan lajur bila tumpang tindih.
  const columns = WEEK.map((w, col) => {
    const items = weekly
      .filter((r) => r.day_of_week === w.d)
      .map((r) => {
        const { s, e } = span(r);
        if (drag && drag.mode !== "create" && drag.id === r.id) {
          if (drag.mode === "move") return { r, s: drag.start, e: drag.start + drag.dur, col: drag.col, dragging: true };
          return { r, s: drag.start, e: drag.end, col, dragging: true };
        }
        return { r, s, e: Math.min(e, 1440), col, dragging: false };
      });
    return { w, col, items };
  });
  const placed = columns.flatMap((c) => c.items);

  const laid = WEEK.map((_, col) => {
    const items = placed.filter((it) => it.col === col).sort((a, b) => a.s - b.s || b.e - a.e);
    const lanes: number[] = [];
    const withLane = items.map((it) => {
      let lane = lanes.findIndex((end) => end <= it.s);
      if (lane === -1) {
        lane = lanes.length;
        lanes.push(it.e);
      } else lanes[lane] = it.e;
      return { ...it, lane };
    });
    return withLane.map((it) => ({ ...it, lanes: Math.max(1, ...withLane.filter((o) => o.s < it.e && o.e > it.s).map((o) => o.lane + 1)) }));
  });

  const sel =
    drag?.mode === "create"
      ? { c0: Math.min(drag.col0, drag.col1), c1: Math.max(drag.col0, drag.col1), s: Math.min(drag.a, drag.b), e: Math.max(drag.a, drag.b) }
      : null;
  const y = (m: number) => ((m - top) / 60) * HOUR_PX;

  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-hairline">
      <div className="min-w-[720px]">
        <div className="grid border-b border-hairline bg-surface" style={{ gridTemplateColumns: `${LABEL_W}px repeat(7, 1fr)` }}>
          <span />
          {WEEK.map((w) => (
            <div key={w.d} className="border-l border-hairline-soft px-2 py-2 text-center text-[12px] font-medium text-slate">
              <span className="hidden sm:inline">{w.long}</span>
              <span className="sm:hidden">{w.short}</span>
            </div>
          ))}
        </div>
        <div className="max-h-[560px] overflow-y-auto">
          <div
            ref={body}
            role="application"
            aria-label="Timetable jadwal tetap. Seret di kolom hari untuk menambah jadwal."
            className={`relative select-none ${drag ? "cursor-grabbing" : "cursor-crosshair"}`}
            style={{
              height,
              backgroundImage: `repeating-linear-gradient(to bottom, var(--color-hairline-soft) 0 1px, transparent 1px ${HOUR_PX / 2}px), repeating-linear-gradient(to bottom, var(--color-hairline) 0 1px, transparent 1px ${HOUR_PX}px)`,
              touchAction: drag ? "none" : "pan-x pan-y",
            }}
            onPointerDown={onBackgroundDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag(null)}
          >
            {/* garis kolom & label jam */}
            {WEEK.map((w, col) => (
              <span
                key={w.d}
                className="pointer-events-none absolute inset-y-0 border-l border-hairline-soft"
                style={{ left: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${col} / 7)` }}
                aria-hidden="true"
              />
            ))}
            {Array.from({ length: (bottom - top) / 60 }, (_, i) => (
              <span key={i} className="tabular pointer-events-none absolute left-0 w-[44px] -translate-y-1/2 pr-1 text-right text-[11px] text-faint" style={{ top: i * HOUR_PX }}>
                {i === 0 ? "" : label(top + i * 60)}
              </span>
            ))}

            {laid.flat().map(({ r, s, e, col, lane, lanes, dragging }) => {
              const cat = r.category_id ? categories.get(r.category_id) : undefined;
              const color = cat?.color ?? "#8a929d";
              const w = `(100% - ${LABEL_W}px) / 7`;
              const h = Math.max(18, y(e) - y(s) - 2);
              return (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${r.title}, ${WEEK[col].long} ${label(s)}–${label(e)}${cat ? `, ${cat.name}` : ""}. Enter untuk mengubah.`}
                  onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), onEdit(r))}
                  onPointerDown={(ev) => onBlockDown(ev, r, col, false)}
                  onClick={(ev) => {
                    // ketukan sentuh tidak melewati onUp
                    if ((ev.nativeEvent as PointerEvent).pointerType === "touch") onEdit(r);
                  }}
                  className={`group absolute overflow-hidden rounded-[var(--radius-chip)] border-l-2 px-2 py-1 text-[12px] leading-4 text-ink transition-colors ${
                    dragging ? "z-20 shadow-[var(--shadow-pop)]" : "z-10 cursor-grab hover:bg-surface-hover"
                  } ${r.is_active ? "" : "border border-dashed border-hairline opacity-45"}`}
                  style={{
                    top: y(s) + 1,
                    height: h,
                    left: `calc(${LABEL_W}px + ${w} * ${col} + ${w} * ${lane / lanes} + 2px)`,
                    width: `calc(${w} / ${lanes} - 4px)`,
                    backgroundColor: `color-mix(in srgb, ${color} 12%, var(--color-surface))`,
                    borderLeftColor: color,
                  }}
                >
                  <span className="block truncate font-medium">{r.title}</span>
                  {h >= 30 && (
                    <span className="tabular block truncate text-[11px] leading-4 text-slate-soft">
                      {label(s)}–{label(e)}
                    </span>
                  )}
                  <span
                    onPointerDown={(ev) => onBlockDown(ev, r, col, true)}
                    className="absolute inset-x-0 bottom-0 flex h-3 cursor-ns-resize items-end justify-center pb-0.5 opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                    title="Tarik untuk mengubah durasi"
                  >
                    <span className="h-[2px] w-6 rounded-full bg-slate-soft/70" />
                  </span>
                </div>
              );
            })}

            {sel && (
              <div
                className="pointer-events-none absolute z-30 rounded-[6px] border border-dashed border-blue bg-blue-wash/80 px-1.5 py-1 text-[12px] font-medium text-blue-deep"
                style={{
                  top: y(sel.s),
                  height: Math.max(4, y(sel.e) - y(sel.s)),
                  left: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${sel.c0} / 7 + 2px)`,
                  width: `calc((100% - ${LABEL_W}px) * ${sel.c1 - sel.c0 + 1} / 7 - 4px)`,
                }}
              >
                <span className="tabular">
                  {label(sel.s)}–{label(sel.e)}
                  {sel.c1 > sel.c0 ? ` · ${sel.c1 - sel.c0 + 1} hari` : ""}
                </span>
              </div>
            )}
            {drag && drag.mode !== "create" && (
              <div className="tabular pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-[var(--radius-control)] border border-hairline bg-surface-hover px-3 py-2 text-[13px] shadow-[var(--shadow-pop)] lg:bottom-6">
                {WEEK[drag.col].long} {label(drag.start)}–{label(drag.mode === "move" ? drag.start + drag.dur : drag.end)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
