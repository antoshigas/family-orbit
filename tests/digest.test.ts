import { beforeEach, describe, expect, it, vi } from "vitest";
import { messagesFor } from "@/i18n/messages";
import { Digest } from "@/server/digest";
import { EventService } from "@/server/event-service";
import { MemoryFileStorage } from "@/server/file-storage";
import { MemoryStore } from "@/server/memory-store";
import { type Messenger, splitMessage } from "@/server/telegram";
import { details, emma, family, noah } from "./helpers";

const DATE = "2027-01-10";

class FakeMessenger implements Messenger {
  texts: Record<string, string> = {};
  files: string[] = [];
  brokenChats: string[] = [];

  async sendText(chatId: string, text: string) {
    if (this.brokenChats.includes(chatId)) throw new Error("Chat not found");
    this.texts[chatId] = text;
  }

  async sendFile(chatId: string, file: { name: string }) {
    this.files.push(`${chatId}: ${file.name}`);
  }
}

let messenger: FakeMessenger;
let events: EventService;
let digest: Digest;

beforeEach(() => {
  const store = new MemoryStore();
  messenger = new FakeMessenger();
  events = new EventService(store, new MemoryFileStorage(), "2027-01-01");
  digest = new Digest(store, events, messenger, family, "family-chat", messagesFor("en"));
});

describe("Digest", () => {
  it("lists the events of the day for everybody", async () => {
    await events.create(details({ time: "09:30", note: "Bring the card" }), emma);
    await events.create(details({ title: "Holiday" }), emma);
    await events.create(details({ date: "2027-01-11", title: "Tomorrow" }), emma);

    expect(await digest.send(DATE)).toEqual({ sent: true, failures: 0 });
    expect(messenger.texts["family-chat"]).toBe(
      [
        "Today, Sunday 10 January",
        "",
        "Emma:",
        "- all day · Holiday",
        "- 09:30 · Dentist · Bring the card",
        "",
        "Noah:",
        "- Nothing planned",
      ].join("\n"),
    );
  });

  it("sends private events and their files only to their owner", async () => {
    const event = await events.create(details({ ownerId: "noah", title: "Surprise", isPrivate: true }), noah);
    await events.addFile(event.id, { name: "ring.png", type: "image/png", bytes: Buffer.from("x") }, noah);
    await digest.send(DATE);

    expect(messenger.texts["family-chat"]).not.toContain("Surprise");
    expect(messenger.texts["noah-chat"]).toContain("Surprise");
    expect(messenger.files).toEqual(["noah-chat: ring.png"]);
  });

  it("runs once a day", async () => {
    await digest.send(DATE);
    expect(await digest.send(DATE)).toEqual({ sent: false, failures: 0 });
  });

  it("tries again after the family message failed", async () => {
    messenger.brokenChats = ["family-chat"];
    await expect(digest.send(DATE)).rejects.toThrow();
    messenger.brokenChats = [];
    expect((await digest.send(DATE)).sent).toBe(true);
  });

  it("tries again after the events could not be read", async () => {
    const listAll = vi.spyOn(events, "listAll").mockRejectedValueOnce(new Error("Redis is down"));
    await expect(digest.send(DATE)).rejects.toThrow("Redis is down");
    listAll.mockRestore();
    expect((await digest.send(DATE)).sent).toBe(true);
  });

  it("still reaches the family when a personal chat is broken", async () => {
    messenger.brokenChats = ["noah-chat"];
    expect(await digest.send(DATE)).toEqual({ sent: true, failures: 1 });
  });
});

describe("splitMessage", () => {
  it("splits long texts at line breaks", () => {
    expect(splitMessage("one\ntwo\nthree", 8)).toEqual(["one\ntwo", "three"]);
  });

  it("splits a line that is too long on its own", () => {
    expect(splitMessage("abcdef", 4)).toEqual(["abcd", "ef"]);
  });
});
