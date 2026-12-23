// The shop is in Nigeria, which is UTC+1 all year. Days and months always
// follow Nigerian time, wherever the parent opens the site from.
const ZONE = "Africa/Lagos";

const isoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit",
});
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true,
});
const longDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric",
});
const monthName = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, month: "long", year: "numeric" });

export const dayOf = (iso: string | Date) => isoDay.format(new Date(iso));
export const today = () => dayOf(new Date());
export const thisMonth = () => today().slice(0, 7);

export const startOfDay = (day: string) => `${day}T00:00:00+01:00`;
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function addMonths(month: string, n: number) {
  const d = new Date(`${month}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

/** p_from is included, p_to is not. */
export type Range = { p_from: string | null; p_to: string | null };
export const dayRange = (day: string): Range => ({
  p_from: startOfDay(day), p_to: startOfDay(addDays(day, 1)),
});
export const monthRange = (month: string): Range => ({
  p_from: startOfDay(`${month}-01`), p_to: startOfDay(`${addMonths(month, 1)}-01`),
});
export const lastDayOfMonth = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1);

export function isDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^20\d\d-\d\d-\d\d$/.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
export const isMonth = (v: unknown): v is string =>
  typeof v === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(v);

export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatDay = (day: string) => longDay.format(new Date(`${day}T12:00:00Z`));
export const formatMonth = (month: string) => monthName.format(new Date(`${month}-15T12:00:00Z`));
export const formatDateTime = (iso: string) => `${longDay.format(new Date(iso))}, ${formatTime(iso).replace(" ", "\u00a0")}`;

export function dayLabel(day: string) {
  const now = today();
  if (day === now) return "Today";
  if (day === addDays(now, -1)) return "Yesterday";
  return formatDay(day);
}
