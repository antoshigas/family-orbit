import { setTimeout } from "node:timers/promises";
import type { RuntimeCache } from "@vercel/functions";
import { CalendarError } from "@/calendar/errors";
import type { FileStorage } from "./file-storage";
import { MemoryStore, type MemoryStoreData } from "./memory-store";
import type { Storage } from "./storage";

export const MAX_VISITS = 5;
export const VISIT_SECONDS = 60 * 60;
/** An open calendar asks for changes every few seconds, so after this time the visitor has left. */
export const IDLE_SECONDS = 5 * 60;

const SEEN_INTERVAL_SECONDS = 60;
/** The cache accepts at most 2 MB per entry, a file needs more than that as Base64. */
const PIECE_LENGTH = 1_000_000;

/** Pause before asking again, because the cache sometimes does not find an entry that exists. */
const RETRY_MILLISECONDS = 200;

interface Visit {
  visitorId: string;
  seat: number;
  endsAt: number;
}

interface Seat {
  visitorId: string;
  seenAt: number;
}

interface Calendar {
  visit: Visit;
  data: MemoryStoreData;
}

/**
 * Lets a few people try the demo at the same time, each with a calendar of their own.
 * Everything is in a cache and disappears after an hour, so nobody can use the demo as a real calendar.
 */
export class DemoVisits {
  constructor(
    private readonly cache: RuntimeCache,
    private readonly fillCalendar: (storage: Storage) => Promise<void>,
  ) {}

  /** Continues the visit or starts a new one if there is a free seat. */
  async enter(visitorId: string): Promise<Storage> {
    const current = await this.find(visitorId);
    if (current) return current;

    const seats = await Promise.all(Array.from({ length: MAX_VISITS }, (_, seat) => this.readSeat(seat)));
    const seat = seats.findIndex((taken) => taken === null);
    if (seat === -1) throw new CalendarError("demoFull");

    const visit = { visitorId, seat, endsAt: Date.now() + VISIT_SECONDS * 1000 };
    await this.takeSeat(visit);
    return this.createCalendar(visit);
  }

  /** A visit ends after an hour, or when somebody else has taken the seat of a visitor who was away. */
  async find(visitorId: string): Promise<Storage | null> {
    const calendar = await this.readCalendar(visitorId);
    if (!calendar || calendar.visit.endsAt <= Date.now()) return null;

    const { visit, data } = calendar;
    const seat = await this.readSeat(visit.seat);
    if (seat && seat.visitorId !== visitorId) return null;
    if (!seat || Date.now() - seat.seenAt >= SEEN_INTERVAL_SECONDS * 1000) await this.takeSeat(visit);
    return this.openCalendar(visit, data);
  }

  private async createCalendar(visit: Visit): Promise<Storage> {
    let data: MemoryStoreData = { values: {}, collections: {} };
    const store = new MemoryStore(data, (changed) => {
      data = changed;
    });
    await this.fillCalendar({ store, files: new CacheFileStorage(this.cache, visit) });
    await this.saveCalendar({ visit, data });
    return this.openCalendar(visit, data);
  }

  private openCalendar(visit: Visit, data: MemoryStoreData): Storage {
    return {
      store: new MemoryStore(data, (changed) => this.saveCalendar({ visit, data: changed })),
      files: new CacheFileStorage(this.cache, visit),
    };
  }

  private async readCalendar(visitorId: string): Promise<Calendar | null> {
    if (!visitorId) return null;
    const read = () => this.cache.get(calendarKey(visitorId)) as Promise<Calendar | null>;
    const calendar = await read();
    if (calendar) return calendar;
    await setTimeout(RETRY_MILLISECONDS);
    return read();
  }

  private saveCalendar(calendar: Calendar): Promise<void> {
    const { visit } = calendar;
    return this.cache.set(calendarKey(visit.visitorId), calendar, { ttl: secondsLeft(visit) });
  }

  private readSeat(seat: number): Promise<Seat | null> {
    return this.cache.get(seatKey(seat)) as Promise<Seat | null>;
  }

  private takeSeat(visit: Visit): Promise<void> {
    const seat: Seat = { visitorId: visit.visitorId, seenAt: Date.now() };
    return this.cache.set(seatKey(visit.seat), seat, { ttl: Math.min(IDLE_SECONDS, secondsLeft(visit)) });
  }
}

class CacheFileStorage implements FileStorage {
  constructor(
    private readonly cache: RuntimeCache,
    private readonly visit: Visit,
  ) {}

  async save(id: string, bytes: Buffer) {
    const text = bytes.toString("base64");
    const count = Math.ceil(text.length / PIECE_LENGTH);
    const pieces = Array.from({ length: count }, (_, index) => text.slice(index * PIECE_LENGTH, (index + 1) * PIECE_LENGTH));
    const options = { ttl: secondsLeft(this.visit) };
    await Promise.all(pieces.map((piece, index) => this.cache.set(pieceKey(id, index), piece, options)));
    return `${id}:${count}`;
  }

  async load(location: string) {
    const [id = "", count] = location.split(":");
    const keys = Array.from({ length: Number(count) }, (_, index) => pieceKey(id, index));
    const pieces = await Promise.all(keys.map((key) => this.cache.get(key)));
    if (pieces.includes(null)) throw new Error(`File ${id} is no longer in the cache`);
    return Buffer.from(pieces.join(""), "base64");
  }
}

function secondsLeft({ endsAt }: Visit): number {
  return Math.max(1, Math.ceil((endsAt - Date.now()) / 1000));
}

function seatKey(seat: number): string {
  return `seat:${seat}`;
}

function calendarKey(visitorId: string): string {
  return `calendar:${visitorId}`;
}

function pieceKey(fileId: string, index: number): string {
  return `file:${fileId}:${index}`;
}
