import type { DateKey } from "@/calendar/dates";
import { eventsOn } from "@/calendar/sorting";
import type { Messages } from "@/i18n/messages";
import type { EventService, StoredEvent } from "./event-service";
import type { FamilyMember } from "./family";
import type { Store } from "./store";
import type { Messenger } from "./telegram";

const LOCK_SECONDS = 5 * 60;
const RUN_MARKER_SECONDS = 3 * 24 * 60 * 60;

export interface DigestResult {
  sent: boolean;
  /** Personal messages and files that could not be delivered. */
  failures: number;
}

export function digestKey(date: DateKey): string {
  return `digest:${date}`;
}

export function buildDigest(date: DateKey, members: FamilyMember[], events: StoredEvent[], messages: Messages): string {
  const sections = members.map((member) => {
    const lines = events.filter((event) => event.ownerId === member.id).map((event) => describe(event, messages));
    return [`${member.name}:`, ...(lines.length > 0 ? lines : [`- ${messages.noEvents}`])].join("\n");
  });
  return [`${messages.today}, ${messages.formatDay(date)}`, ...sections].join("\n\n");
}

export class Digest {
  constructor(
    private readonly store: Store,
    private readonly events: EventService,
    private readonly messenger: Messenger,
    private readonly family: FamilyMember[],
    private readonly familyChatId: string,
    private readonly messages: Messages,
  ) {}

  /** Runs once per date. After a failure the date stays open, so that the job can be started again. */
  async send(date: DateKey): Promise<DigestResult> {
    const key = digestKey(date);
    if (!(await this.store.setIfAbsent(key, "sending", LOCK_SECONDS))) return { sent: false, failures: 0 };

    try {
      const events = eventsOn(await this.events.listAll(), date);
      const sharedEvents = events.filter((event) => !event.isPrivate);
      await this.messenger.sendText(this.familyChatId, buildDigest(date, this.family, sharedEvents, this.messages));
      await this.store.set(key, "sent", RUN_MARKER_SECONDS);
      return { sent: true, failures: await this.sendExtras(date, events, sharedEvents) };
    } catch (error) {
      if ((await this.store.get(key)) === "sending") await this.store.delete(key);
      throw error;
    }
  }

  private async sendExtras(date: DateKey, events: StoredEvent[], sharedEvents: StoredEvent[]): Promise<number> {
    const failures = await Promise.all([
      this.sendFiles(this.familyChatId, sharedEvents),
      ...this.family.map((member) => this.sendPersonal(member, date, events)),
    ]);
    return failures.reduce((total, count) => total + count, 0);
  }

  private async sendPersonal(member: FamilyMember, date: DateKey, events: StoredEvent[]): Promise<number> {
    const chatId = member.telegramChatId;
    if (!chatId) return 0;

    const ownEvents = events.filter((event) => event.ownerId === member.id);
    const failedText = await countFailure(() =>
      this.messenger.sendText(chatId, buildDigest(date, [member], ownEvents, this.messages)),
    );
    return failedText + (await this.sendFiles(chatId, ownEvents));
  }

  private async sendFiles(chatId: string, events: StoredEvent[]): Promise<number> {
    let failures = 0;
    for (const event of events) {
      for (const file of event.files) {
        failures += await countFailure(async () => {
          const bytes = await this.events.decryptFile(file);
          await this.messenger.sendFile(chatId, { name: file.name, type: file.type, bytes }, event.title);
        });
      }
    }
    return failures;
  }
}

function describe(event: StoredEvent, messages: Messages): string {
  const text = [event.time || messages.allDay, event.title, event.note].filter(Boolean).join(" · ");
  return `- ${text}`;
}

async function countFailure(action: () => Promise<void>): Promise<0 | 1> {
  try {
    await action();
    return 0;
  } catch (error) {
    console.error("Digest delivery failed:", error);
    return 1;
  }
}
