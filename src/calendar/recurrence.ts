import { type DateKey, daysBetween, daysInMonth } from "./dates";

export const REPEAT_UNITS = ["day", "week", "month", "year"] as const;
export type RepeatUnit = (typeof REPEAT_UNITS)[number];

/** A shift pattern: `on` occurrences happen, the next `off` are left out, and so on. */
export interface ShiftCycle {
  on: number;
  off: number;
}

export interface Repeat {
  unit: RepeatUnit;
  interval: number;
  until: DateKey | null;
  cycle: ShiftCycle | null;
}

interface Schedule {
  date: DateKey;
  repeat: Repeat | null;
  skippedDates: DateKey[];
}

export function occursOn({ date: start, repeat, skippedDates }: Schedule, date: DateKey): boolean {
  if (!repeat) return start === date;
  if (date < start || (repeat.until && date > repeat.until) || skippedDates.includes(date)) return false;

  const steps = stepsBetween(start, date, repeat.unit);
  if (steps === null || steps % repeat.interval !== 0) return false;
  if (!repeat.cycle) return true;

  const { on, off } = repeat.cycle;
  return (steps / repeat.interval) % (on + off) < on;
}

/** Whole units between two dates, or null when `date` is not on the unit's grid. */
function stepsBetween(start: DateKey, date: DateKey, unit: RepeatUnit): number | null {
  if (unit === "day") return daysBetween(start, date);
  if (unit === "week") return wholeOrNull(daysBetween(start, date) / 7);

  const [startYear, startMonth, startDay] = parts(start);
  const [year, month, day] = parts(date);
  // The 31st falls on the last day of shorter months.
  if (day !== Math.min(startDay, daysInMonth(year, month))) return null;

  const months = (year - startYear) * 12 + month - startMonth;
  return unit === "month" ? months : wholeOrNull(months / 12);
}

function wholeOrNull(value: number): number | null {
  return Number.isInteger(value) ? value : null;
}

function parts(date: DateKey): [number, number, number] {
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))];
}
