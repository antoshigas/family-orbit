/** A calendar day without a time zone, for example "2027-01-10". */
export type DateKey = string;
/** A calendar month, for example "2027-01". */
export type MonthKey = string;

const DAY_MS = 86_400_000;
const CELLS_PER_MONTH_VIEW = 42;

export function toUtcDate(date: DateKey): Date {
  return new Date(`${date}T00:00:00Z`);
}

function toDateKey(date: Date): DateKey {
  return date.toISOString().slice(0, 10);
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUtcDate(value);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
}

export function addDays(date: DateKey, days: number): DateKey {
  return toDateKey(new Date(toUtcDate(date).getTime() + days * DAY_MS));
}

export function daysBetween(start: DateKey, end: DateKey): number {
  return (toUtcDate(end).getTime() - toUtcDate(start).getTime()) / DAY_MS;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthOf(date: DateKey): MonthKey {
  return date.slice(0, 7);
}

export function addMonths(month: MonthKey, months: number): MonthKey {
  const date = toUtcDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return monthOf(toDateKey(date));
}

/** Six full weeks, starting on the Monday on or before the first of the month. */
export function monthViewDays(month: MonthKey): DateKey[] {
  const first = `${month}-01`;
  const daysSinceMonday = (toUtcDate(first).getUTCDay() + 6) % 7;
  const start = addDays(first, -daysSinceMonday);
  return Array.from({ length: CELLS_PER_MONTH_VIEW }, (_, index) => addDays(start, index));
}

export function todayIn(timeZone: string, now = new Date()): DateKey {
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" }).format(now);
}

export function hourIn(timeZone: string, now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
}
