import { HOLIDAYS, OPEN_OFFSET_EST, SETTLE_DELAY } from "./config";

export const DAY = 86400;

/** UTC day index, same as the contract's `timestamp / 1 days`. */
export const dayOf = (t: number) => Math.floor(t / DAY);
export const weekday = (day: number) => (day + 4) % 7; // 0 = Sunday (day 0 was a Thursday)
export const isTradingDay = (day: number, holidays: number[] = HOLIDAYS) => {
  const wd = weekday(day);
  return wd !== 0 && wd !== 6 && !holidays.includes(day);
};

export type Offsets = { fromDay: number; offset: number }[];
const DEFAULT_OFFSETS: Offsets = [{ fromDay: 0, offset: OPEN_OFFSET_EST }];

export function openOffsetFor(day: number, offsets: Offsets = DEFAULT_OFFSETS) {
  for (let i = offsets.length - 1; i >= 0; i--) if (offsets[i].fromDay <= day) return offsets[i].offset;
  return offsets[0].offset;
}
export const openTime = (day: number, offsets?: Offsets) => day * DAY + openOffsetFor(day, offsets);
export const settleTime = (day: number, offsets?: Offsets) => openTime(day, offsets) + SETTLE_DELAY;

/** Mirror of NextOpen.targetDay: first trading day whose bell is after t. */
export function targetDay(t: number, offsets?: Offsets, holidays?: number[]) {
  let d = dayOf(t);
  for (let i = 0; i <= 14; i++, d++) if (isTradingDay(d, holidays) && openTime(d, offsets) > t) return d;
  throw new Error("no session ahead");
}

export function prevTradingDay(day: number, holidays?: number[]) {
  let d = day - 1;
  while (!isTradingDay(d, holidays)) d--;
  return d;
}

/** Monday (UTC day index) of the week containing `day`. */
export const mondayOf = (day: number) => day - ((day + 3) % 7);

export function weekNumber(day: number, week1Monday: number) {
  return Math.floor((mondayOf(day) - week1Monday) / 7) + 1;
}

export function weekDays(week: number, week1Monday: number) {
  const mon = week1Monday + (week - 1) * 7;
  return [0, 1, 2, 3, 4].map((i) => mon + i);
}

export function dayLabel(day: number) {
  return new Date(day * DAY * 1000).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** "3:30 PM" in the viewer's zone, plus the New York equivalent. */
export function fmtLocal(t: number, tz?: string) {
  return new Date(t * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
}
export const fmtNewYork = (t: number) => fmtLocal(t, "America/New_York");

export function ago(seconds: number) {
  if (seconds < 90) return "just now";
  const m = Math.round(seconds / 60);
  if (m < 90) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function countdown(seconds: number) {
  if (seconds <= 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(s).padStart(2, "0")}`;
}
