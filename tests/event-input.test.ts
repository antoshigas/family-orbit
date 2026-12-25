import { describe, expect, it } from "vitest";
import { parseEventDetails } from "@/server/event-input";
import { details, emma, family, noah } from "./helpers";

const parse = (overrides: object, account = emma) => parseEventDetails({ ...details(), ...overrides }, account, family);

describe("parseEventDetails", () => {
  it("trims texts and drops unknown fields", () => {
    expect(parse({ title: "  Dentist ", history: ["forged"] })).toEqual(details());
  });

  it("lets people mark only their own events as private", () => {
    expect(parse({ isPrivate: true }).isPrivate).toBe(true);
    expect(parse({ isPrivate: true }, noah).isPrivate).toBe(false);
  });

  it.each([
    [{ title: "   " }, "titleMissing"],
    [{ title: "x".repeat(121) }, "invalidInput"],
    [{ note: 5 }, "invalidInput"],
    [{ date: "2027-02-30" }, "invalidInput"],
    [{ time: "24:00" }, "invalidInput"],
    [{ ownerId: "stranger" }, "invalidInput"],
    [{ repeat: { unit: "hour", interval: 1, until: null } }, "invalidInput"],
    [{ repeat: { unit: "day", interval: 0, until: null } }, "invalidInput"],
    [{ repeat: { unit: "day", interval: 1.5, until: null } }, "invalidInput"],
    [{ repeat: { unit: "day", interval: 1, until: null, cycle: { on: 5, off: 0 } } }, "invalidInput"],
    [{ repeat: { unit: "day", interval: 1, until: "2027-01-09" } }, "repeatEndsTooEarly"],
  ])("rejects %j", (overrides, code) => {
    expect(() => parse(overrides)).toThrow(code);
  });

  it.each([null, [], "text"])("rejects %j as input", (input) => {
    expect(() => parseEventDetails(input, emma, family)).toThrow("invalidInput");
  });
});
