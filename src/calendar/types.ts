import type { DateKey } from "./dates";
import type { Repeat } from "./recurrence";

export interface Member {
  id: string;
  name: string;
  color: string;
}

export interface EventDetails {
  date: DateKey;
  /** "HH:MM", or an empty string for an all-day event. */
  time: string;
  ownerId: string;
  title: string;
  note: string;
  isPrivate: boolean;
  repeat: Repeat | null;
}

export interface FileInfo {
  id: string;
  name: string;
  type: string;
  size: number;
}

export type HistoryAction = "created" | "updated" | "deleted" | "occurrenceSkipped" | "fileAdded" | "fileRemoved";

export interface FieldChange {
  field: keyof EventDetails;
  before: EventDetails[keyof EventDetails];
  after: EventDetails[keyof EventDetails];
}

export interface HistoryEntry {
  action: HistoryAction;
  memberId: string;
  at: string;
  changes?: FieldChange[];
  /** The skipped date or the file name. */
  subject?: string;
}

export interface CalendarEvent<File extends FileInfo = FileInfo> extends EventDetails {
  id: string;
  version: number;
  createdBy: string;
  skippedDates: DateKey[];
  files: File[];
  removedFiles: File[];
  history: HistoryEntry[];
  deletedAt: string | null;
}

export interface CalendarSnapshot {
  account: Member;
  members: Member[];
  events: CalendarEvent[];
  deletedEvents: CalendarEvent[];
  today: DateKey;
  firstWritableDate: DateKey;
}
