/** Utilitas waktu berbasis zona waktu IANA, tanpa dependensi. Semua instan dalam milidetik UTC. */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const DEFAULT_TZ = "Asia/Jakarta";

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const DAY_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const partsCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string) {
  let f = partsCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsCache.set(tz, f);
  }
  return f;
}

export function zonedParts(ms: number, tz: string) {
  const p: Record<string, number> = {};
  for (const part of formatter(tz).formatToParts(new Date(ms))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return { year: p.year, month: p.month, day: p.day, hour: p.hour % 24, minute: p.minute, second: p.second };
}

/** Selisih (menit) waktu lokal terhadap UTC pada instan tertentu. */
export function tzOffsetMinutes(ms: number, tz: string) {
  const p = zonedParts(ms, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / MINUTE);
}

/** "YYYY-MM-DD" + menit sejak tengah malam lokal → instan UTC. Menit boleh ≥ 1440 (hari berikutnya). */
export function zonedToUtc(date: string, minutes: number, tz: string) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d) + minutes * MINUTE;
  const first = tzOffsetMinutes(guess, tz);
  let ms = guess - first * MINUTE;
  const second = tzOffsetMinutes(ms, tz);
  if (second !== first) ms = guess - second * MINUTE;
  return ms;
}

export function localDate(ms: number, tz: string) {
  const p = zonedParts(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function localMinutes(ms: number, tz: string) {
  const p = zonedParts(ms, tz);
  return p.hour * 60 + p.minute;
}

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function dayOfWeek(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isDateString(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

export function parseHM(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

export function hm(minutes: number) {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function fmtTime(ms: number, tz: string) {
  return hm(localMinutes(ms, tz));
}

/** "Sel 1" */
export function fmtDayShort(date: string) {
  return `${DAY_SHORT[dayOfWeek(date)]} ${Number(date.slice(8, 10))}`;
}

/** "Selasa, 1 Des" */
export function fmtDayLong(date: string) {
  return `${DAY_LONG[dayOfWeek(date)]}, ${Number(date.slice(8, 10))} ${MONTH_SHORT[Number(date.slice(5, 7)) - 1]}`;
}

/** "Sel 1 Des 10:00" */
export function fmtStamp(ms: number, tz: string) {
  const date = localDate(ms, tz);
  return `${DAY_SHORT[dayOfWeek(date)]} ${Number(date.slice(8, 10))} ${MONTH_SHORT[Number(date.slice(5, 7)) - 1]} ${fmtTime(ms, tz)}`;
}

/** "30 Nov – 6 Des 2026" */
export function fmtRange(start: string, days: number) {
  const end = addDays(start, days - 1);
  const d = (s: string) => `${Number(s.slice(8, 10))} ${MONTH_SHORT[Number(s.slice(5, 7)) - 1]}`;
  if (days === 1) return `${fmtDayLong(start)} ${start.slice(0, 4)}`;
  return `${d(start)} – ${d(end)} ${end.slice(0, 4)}`;
}

/** "2j 30m" */
export function fmtDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h && m) return `${h}j ${m}m`;
  if (h) return `${h} jam`;
  return `${m} mnt`;
}

/** Waktu sekarang (dibungkus agar pemanggilan di server component tetap eksplisit). */
export const nowMs = () => Date.now();
