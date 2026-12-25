import { isDateKey } from "@/calendar/dates";
import { CalendarError } from "@/calendar/errors";
import { MAX_NOTE_LENGTH, MAX_REPEAT_COUNT, MAX_TITLE_LENGTH } from "@/calendar/limits";
import { REPEAT_UNITS, type Repeat, type RepeatUnit, type ShiftCycle } from "@/calendar/recurrence";
import type { EventDetails, Member } from "@/calendar/types";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

type Fields = Record<string, unknown>;

export function parseEventDetails(input: unknown, account: Member, members: Member[]): EventDetails {
  const fields = asFields(input);
  const { date, time, ownerId } = fields;
  const title = asText(fields.title, MAX_TITLE_LENGTH);

  if (!title) throw new CalendarError("titleMissing");
  if (!isDateKey(date)) throw new CalendarError("invalidInput");
  if (typeof time !== "string" || (time !== "" && !TIME_PATTERN.test(time))) throw new CalendarError("invalidInput");
  if (typeof ownerId !== "string" || !members.some((member) => member.id === ownerId)) {
    throw new CalendarError("invalidInput");
  }

  const repeat = parseRepeat(fields.repeat);
  if (repeat?.until && repeat.until < date) throw new CalendarError("repeatEndsTooEarly");

  return {
    date,
    time,
    ownerId,
    title,
    note: asText(fields.note, MAX_NOTE_LENGTH),
    isPrivate: fields.isPrivate === true && ownerId === account.id,
    repeat,
  };
}

function parseRepeat(value: unknown): Repeat | null {
  if (value === null || value === undefined) return null;
  const { unit, interval, until, cycle } = asFields(value);

  if (!REPEAT_UNITS.includes(unit as RepeatUnit)) throw new CalendarError("invalidInput");
  if (until !== null && !isDateKey(until)) throw new CalendarError("invalidInput");

  return { unit: unit as RepeatUnit, interval: asCount(interval), until, cycle: parseCycle(cycle) };
}

function parseCycle(value: unknown): ShiftCycle | null {
  if (value === null || value === undefined) return null;
  const { on, off } = asFields(value);
  return { on: asCount(on), off: asCount(off) };
}

function asFields(value: unknown): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new CalendarError("invalidInput");
  return value as Fields;
}

function asText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") throw new CalendarError("invalidInput");
  const text = value.trim();
  if (text.length > maxLength) throw new CalendarError("invalidInput");
  return text;
}

function asCount(value: unknown): number {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > MAX_REPEAT_COUNT) {
    throw new CalendarError("invalidInput");
  }
  return Number(value);
}
