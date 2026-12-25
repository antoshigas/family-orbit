import { addDays, type DateKey, hourIn, todayIn } from "@/calendar/dates";
import { CalendarError } from "@/calendar/errors";
import { Auth } from "./auth";
import { type Config, readConfig } from "./config";
import { seedDemo } from "./demo";
import { digestKey } from "./digest";
import { EventService } from "./event-service";
import type { FamilyMember } from "./family";
import { readSessionToken } from "./session-cookie";
import { type Storage, openStorage } from "./storage";

export interface Context {
  config: Config;
  storage: Storage;
  auth: Auth;
  events: EventService;
  today: DateKey;
  firstWritableDate: DateKey;
}

/** Next.js may load this module more than once per process, a global keeps one storage for all copies. */
const shared = globalThis as typeof globalThis & { familyOrbitStorage?: Promise<Storage> };

export async function createContext(): Promise<Context> {
  const config = readConfig();
  const today = todayIn(config.timeZone);
  const storage = await sharedStorage(config, today);
  const firstWritableDate = await findFirstWritableDate(config, storage, today);

  return {
    config,
    storage,
    auth: new Auth(storage.store, config.family),
    events: new EventService(storage.store, storage.files, firstWritableDate),
    today,
    firstWritableDate,
  };
}

export async function createAccountContext(request: Request): Promise<Context & { account: FamilyMember }> {
  const context = await createContext();
  const account = await context.auth.findAccount(readSessionToken(request));
  if (!account) throw new CalendarError("loginRequired");
  return { ...context, account };
}

function sharedStorage(config: Config, today: DateKey): Promise<Storage> {
  shared.familyOrbitStorage ??= (async () => {
    const storage = openStorage(config.isDemo);
    if (config.isDemo) await seedDemo(storage, config.family, today);
    return storage;
  })();
  return shared.familyOrbitStorage;
}

/** Nobody would notice changes made after the digest, so today closes at a fixed hour or as soon as it is sent. */
async function findFirstWritableDate(config: Config, { store }: Storage, today: DateKey): Promise<DateKey> {
  if (!config.telegram) return today;
  const isClosed = hourIn(config.timeZone) >= config.closingHour || (await store.get(digestKey(today))) !== null;
  return isClosed ? addDays(today, 1) : today;
}
