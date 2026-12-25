import { describe, expect, it } from "vitest";
import { CalendarError } from "@/calendar/errors";
import { clientAddress, respond } from "@/server/http";

describe("clientAddress", () => {
  it("ignores addresses that the client added itself", () => {
    const headers = { "x-forwarded-for": "1.1.1.1, 203.0.113.7" };
    expect(clientAddress(new Request("http://calendar.test", { headers }))).toBe("203.0.113.7");
  });
});

describe("respond", () => {
  it("answers with the code and the status of an error", async () => {
    const response = await respond(() => Promise.reject(new CalendarError("changedByOthers")));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "changedByOthers" });
  });
});
