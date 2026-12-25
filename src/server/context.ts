import { getCache } from "@vercel/functions";
import { addDays, type DateKey, hourIn, todayIn } from "@/calendar/dates";
import { CalendarError } from "@/calendar/errors";
import { Auth } from "./auth";
import { type Config, readConfig } from "./config";
import { readDemoVisitor, readSessionToken } from "./cookies";
import { seedDemo } from "./demo";
import { DemoVisits } from "./demo-visits";
import { digestKey } from "./digest";
import { EventService } from "./event-service";
import type { FamilyMember } from "./family";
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
const shared = globalThis as typeof globalThis & {
  familyOrbitStorage?: Storage;
  familyOrbitDemo?: DemoVisits;
};

/** Only signing in names a `newDemoVisitor`, everything else needs a visit that has already begun. */
export async function createContext(request: Request, newDemoVisitor?: string): Promise<Context> {
  const config = readConfig();
  const today = todayIn(config.timeZone);
  const storage = config.isDemo ? await demoStorage(config, request, newDemoVisitor) : sharedStorage();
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
  const context = await createContext(request);
  const account = await context.auth.findAccount(readSessionToken(request));
  if (!account) throw new CalendarError("loginRequired");
  return { ...context, account };
}

function sharedStorage(): Storage {
  shared.familyOrbitStorage ??= openStorage();
  return shared.familyOrbitStorage;
}

async function demoStorage(config: Config, request: Request, newVisitor?: string): Promise<Storage> {
  shared.familyOrbitDemo ??= new DemoVisits(getCache({ namespace: "family-orbit-demo" }), (storage) =>
    seedDemo(storage, config.family, todayIn(config.timeZone)),
  );
  if (newVisitor) return shared.familyOrbitDemo.enter(newVisitor);

  const storage = await shared.familyOrbitDemo.find(readDemoVisitor(request) ?? "");
  if (!storage) throw new CalendarError("loginRequired");
  return storage;
}

/** Nobody would notice changes made after the digest, so today closes at a fixed hour or as soon as it is sent. */
async function findFirstWritableDate(config: Config, { store }: Storage, today: DateKey): Promise<DateKey> {
  if (!config.telegram) return today;
  const isClosed = hourIn(config.timeZone) >= config.closingHour || (await store.get(digestKey(today))) !== null;
  return isClosed ? addDays(today, 1) : today;
}
