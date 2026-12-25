import type { DateKey } from "./dates";
import { occursOn } from "./recurrence";
import type { CalendarEvent, FileInfo } from "./types";

/** All-day events come first, then by time, then by title. */
function compareWithinDay(left: CalendarEvent, right: CalendarEvent): number {
  return left.time.localeCompare(right.time) || left.title.localeCompare(right.title);
}

export function eventsOn<File extends FileInfo>(events: CalendarEvent<File>[], date: DateKey): CalendarEvent<File>[] {
  return events.filter((event) => occursOn(event, date)).sort(compareWithinDay);
}
