import { describe, expect, it } from "vitest";
import { preferredLocale } from "@/i18n/locales";
import { messagesFor } from "@/i18n/messages";

const repeat = { unit: "day", interval: 1, until: null, cycle: null } as const;

describe("messages", () => {
  it("describes repetitions with the right plural", () => {
    const russian = messagesFor("ru");
    expect(russian.formatRepeat({ ...repeat, interval: 3 })).toBe("Раз в 3 дня");
    expect(russian.formatRepeat({ ...repeat, interval: 5 })).toBe("Раз в 5 дней");
    expect(messagesFor("de").formatRepeat({ ...repeat, unit: "week", interval: 2 })).toBe("Alle 2 Wochen");
    expect(messagesFor("en").formatRepeat({ ...repeat, cycle: { on: 5, off: 2 } })).toBe("5 days on, 2 off");
  });

  it("mentions the last day", () => {
    expect(messagesFor("en").formatRepeat({ ...repeat, until: "2027-03-01" })).toBe("Every day until 01/03/2027");
  });

  it("starts the week on Monday", () => {
    expect(messagesFor("de").weekdays).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
  });
});

describe("preferredLocale", () => {
  it.each([
    ["de-DE,de;q=0.9,en;q=0.8", "de"],
    ["fr-FR,ru;q=0.5", "ru"],
    ["fr", "en"],
    [null, "en"],
  ])("chooses for %s the language %s", (header, locale) => {
    expect(preferredLocale(header)).toBe(locale);
  });
});
