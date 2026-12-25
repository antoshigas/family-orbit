import { randomUUID } from "node:crypto";
import type { DateKey } from "@/calendar/dates";
import { CalendarError } from "@/calendar/errors";
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE, MAX_FILES_PER_EVENT } from "@/calendar/limits";
import { occursOn } from "@/calendar/recurrence";
import type { CalendarEvent, EventDetails, FieldChange, FileInfo, HistoryEntry, Member } from "@/calendar/types";
import { type EncryptionInfo, type FileStorage, decrypt, encrypt } from "./file-storage";
import { uniqueFileName } from "./file-names";
import type { Store } from "./store";

const ACTIVE = "events";
const DELETED = "deleted-events";
const TRACKED_FIELDS = ["date", "time", "ownerId", "title", "note", "isPrivate", "repeat"] as const;

export interface StoredFile extends FileInfo {
  location: string;
  encryption: EncryptionInfo;
}

export type StoredEvent = CalendarEvent<StoredFile>;

export interface Upload {
  name: string;
  type: string;
  bytes: Buffer;
}

interface LoadedEvent {
  event: StoredEvent;
  /** The stored text, needed to notice changes made by others in the meantime. */
  raw: string;
}

export class EventService {
  constructor(
    private readonly store: Store,
    private readonly files: FileStorage,
    private readonly firstWritableDate: DateKey,
  ) {}

  async listAll(): Promise<StoredEvent[]> {
    return (await this.store.readAll(ACTIVE)).map(parseEvent);
  }

  async list(account: Member): Promise<StoredEvent[]> {
    return (await this.listAll()).filter((event) => canSee(event, account));
  }

  async listDeleted(account: Member): Promise<StoredEvent[]> {
    return (await this.store.readAll(DELETED)).map(parseEvent).filter((event) => canSee(event, account));
  }

  async create(details: EventDetails, account: Member): Promise<StoredEvent> {
    this.assertWritable(details.date);
    const event: StoredEvent = {
      ...details,
      id: randomUUID(),
      version: 1,
      createdBy: account.id,
      skippedDates: [],
      files: [],
      removedFiles: [],
      history: [historyEntry("created", account)],
      deletedAt: null,
    };
    await this.store.write(ACTIVE, event.id, JSON.stringify(event));
    return event;
  }

  async update(id: string, version: number, details: EventDetails, account: Member): Promise<StoredEvent> {
    const { event, raw } = await this.load(id, account);
    if (event.version !== version) throw new CalendarError("changedByOthers");
    this.assertEditable(event);
    this.assertNewDateAllowed(event, details);
    if (details.isPrivate && event.createdBy !== account.id) throw new CalendarError("invalidInput");

    const changes = findChanges(event, details);
    if (changes.length === 0) return event;

    const becomesPublic = event.isPrivate && !details.isPrivate;
    return this.save(raw, {
      ...event,
      ...details,
      skippedDates: details.repeat ? event.skippedDates : [],
      // The private past must not become visible together with the event.
      removedFiles: becomesPublic ? [] : event.removedFiles,
      history: becomesPublic
        ? [historyEntry("updated", account)]
        : [...event.history, historyEntry("updated", account, { changes })],
    });
  }

  async delete(id: string, account: Member): Promise<void> {
    const { event, raw } = await this.load(id, account);
    this.assertEditable(event);

    const deleted: StoredEvent = {
      ...event,
      version: event.version + 1,
      deletedAt: new Date().toISOString(),
      history: [...event.history, historyEntry("deleted", account)],
    };
    if (!(await this.store.move(ACTIVE, DELETED, id, raw, JSON.stringify(deleted)))) {
      throw new CalendarError("changedByOthers");
    }
  }

  async skipOccurrence(id: string, date: DateKey, account: Member): Promise<StoredEvent> {
    const { event, raw } = await this.load(id, account);
    if (!event.repeat || !occursOn(event, date)) throw new CalendarError("notFound");
    this.assertWritable(date);

    return this.save(raw, {
      ...event,
      skippedDates: [...event.skippedDates, date].sort(),
      history: [...event.history, historyEntry("occurrenceSkipped", account, { subject: date })],
    });
  }

  async addFile(eventId: string, upload: Upload, account: Member): Promise<StoredEvent> {
    const { event, raw } = await this.load(eventId, account);
    this.assertEditable(event);
    assertUploadAllowed(upload, event);

    const id = randomUUID();
    const name = uniqueFileName(upload.name, event.files.map((file) => file.name));
    const { encrypted, encryption } = encrypt(upload.bytes);
    const location = await this.files.save(id, encrypted);
    const file: StoredFile = { id, name, type: upload.type, size: upload.bytes.length, location, encryption };

    return this.save(raw, {
      ...event,
      files: [...event.files, file],
      history: [...event.history, historyEntry("fileAdded", account, { subject: name })],
    });
  }

  /** The file leaves the event but stays readable from its history. */
  async removeFile(eventId: string, fileId: string, account: Member): Promise<StoredEvent> {
    const { event, raw } = await this.load(eventId, account);
    this.assertEditable(event);
    const file = event.files.find((candidate) => candidate.id === fileId);
    if (!file) throw new CalendarError("notFound");

    return this.save(raw, {
      ...event,
      files: event.files.filter((candidate) => candidate !== file),
      removedFiles: [...event.removedFiles, file],
      history: [...event.history, historyEntry("fileRemoved", account, { subject: file.name })],
    });
  }

  async readFile(eventId: string, fileId: string, account: Member): Promise<{ file: StoredFile; bytes: Buffer }> {
    const raw = (await this.store.read(ACTIVE, eventId)) ?? (await this.store.read(DELETED, eventId));
    const event = raw === null ? null : parseEvent(raw);
    if (!event || !canSee(event, account)) throw new CalendarError("notFound");

    const file = [...event.files, ...event.removedFiles].find((candidate) => candidate.id === fileId);
    if (!file) throw new CalendarError("notFound");
    return { file, bytes: await this.decryptFile(file) };
  }

  async decryptFile(file: StoredFile): Promise<Buffer> {
    return decrypt(await this.files.load(file.location), file.encryption);
  }

  private async load(id: string, account: Member): Promise<LoadedEvent> {
    const raw = await this.store.read(ACTIVE, id);
    if (raw === null) throw new CalendarError("notFound");
    const event = parseEvent(raw);
    if (!canSee(event, account)) throw new CalendarError("notFound");
    return { event, raw };
  }

  private async save(expected: string, event: StoredEvent): Promise<StoredEvent> {
    const saved = { ...event, version: event.version + 1 };
    if (!(await this.store.replace(ACTIVE, event.id, expected, JSON.stringify(saved)))) {
      throw new CalendarError("changedByOthers");
    }
    return saved;
  }

  /** A repeating event stays editable after its first day, a single one does not. */
  private assertEditable(event: StoredEvent): void {
    if (!event.repeat) this.assertWritable(event.date);
  }

  /** A repeating event may keep a start in the past, but it must not turn into a single event there. */
  private assertNewDateAllowed(event: StoredEvent, details: EventDetails): void {
    if (event.repeat && details.date === event.date) {
      if (!details.repeat && details.date < this.firstWritableDate) throw new CalendarError("repeatNeedsEnd");
      return;
    }
    this.assertWritable(details.date);
  }

  private assertWritable(date: DateKey): void {
    if (date < this.firstWritableDate) throw new CalendarError("dateClosed");
  }
}

/** Leaves out where files are stored and how to decrypt them. */
export function toPublicEvent(event: StoredEvent): CalendarEvent {
  return { ...event, files: event.files.map(toFileInfo), removedFiles: event.removedFiles.map(toFileInfo) };
}

function toFileInfo({ id, name, type, size }: StoredFile): FileInfo {
  return { id, name, type, size };
}

function parseEvent(raw: string): StoredEvent {
  return JSON.parse(raw) as StoredEvent;
}

function canSee(event: StoredEvent, account: Member): boolean {
  return !event.isPrivate || event.ownerId === account.id;
}

function historyEntry(
  action: HistoryEntry["action"],
  account: Member,
  details: Pick<HistoryEntry, "changes" | "subject"> = {},
): HistoryEntry {
  return { action, memberId: account.id, at: new Date().toISOString(), ...details };
}

function findChanges(before: EventDetails, after: EventDetails): FieldChange[] {
  return TRACKED_FIELDS.filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field])).map(
    (field) => ({ field, before: before[field], after: after[field] }),
  );
}

function assertUploadAllowed(upload: Upload, event: StoredEvent): void {
  if (event.files.length >= MAX_FILES_PER_EVENT) throw new CalendarError("tooManyFiles");
  if (upload.bytes.length > MAX_FILE_SIZE) throw new CalendarError("fileTooLarge");
  if (!ALLOWED_FILE_TYPES.includes(upload.type)) throw new CalendarError("fileTypeNotAllowed");
}
