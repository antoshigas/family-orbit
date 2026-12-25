import { describe, expect, it } from "vitest";
import { readConfig } from "@/server/config";
import { findMemberByLogin, parseFamily, toPublicMember } from "@/server/family";

const emma = { id: "emma", name: "Emma", color: "#ff7ab6" };

describe("family", () => {
  it("reads people and hides their chat from the browser", () => {
    const [member] = parseFamily(JSON.stringify([{ ...emma, telegramChatId: 123 }]));
    expect(member?.telegramChatId).toBe("123");
    expect(member && toPublicMember(member)).toEqual(emma);
  });

  it("finds people by name in any letter case", () => {
    const family = parseFamily(JSON.stringify([{ ...emma, name: "Émilie" }]));
    expect(findMemberByLogin(family, "émilie")?.id).toBe("emma");
  });

  it.each([
    [undefined, "missing"],
    ["{", "not valid JSON"],
    ["[]", "at least one person"],
    ["[null]", "id"],
    [JSON.stringify([{ ...emma, id: "Emma!" }]), "id"],
    [JSON.stringify([{ ...emma, name: " " }]), "name"],
    [JSON.stringify([{ ...emma, color: "red" }]), "color"],
    [JSON.stringify([emma, emma]), "unique"],
  ])("explains what is wrong with %s", (json, message) => {
    expect(() => parseFamily(json)).toThrow(message);
  });
});

describe("readConfig", () => {
  const env = { FAMILY_MEMBERS: JSON.stringify([emma]) };

  it("has defaults", () => {
    expect(readConfig(env)).toMatchObject({ timeZone: "Europe/Berlin", closingHour: 6, digestLocale: "en", telegram: null });
  });

  it("rejects an hour or a time zone that does not exist", () => {
    expect(() => readConfig({ ...env, CLOSE_TODAY_AT_HOUR: "24" })).toThrow("CLOSE_TODAY_AT_HOUR");
    expect(() => readConfig({ ...env, TIME_ZONE: "Europe/Atlantis" })).toThrow("TIME_ZONE");
  });

  it("never sends messages from the demo", () => {
    const config = readConfig({ DEMO_MODE: "1", TELEGRAM_BOT_TOKEN: "token", TELEGRAM_CHAT_ID: "chat" });
    expect(config.telegram).toBeNull();
    expect(config.family).toHaveLength(4);
  });
});
