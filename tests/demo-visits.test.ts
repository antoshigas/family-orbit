import { randomUUID } from "node:crypto";
import { getCache } from "@vercel/functions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoVisits, IDLE_SECONDS, MAX_VISITS, VISIT_SECONDS } from "@/server/demo-visits";

let visits: DemoVisits;

function pass(seconds: number) {
  vi.setSystemTime(Date.now() + seconds * 1000);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cache = getCache({ namespace: randomUUID() });
  visits = new DemoVisits(cache, ({ store }) => store.write("events", "example", "Dentist"));
});
afterEach(() => void vi.useRealTimers());

describe("DemoVisits", () => {
  it("gives every visitor a separate calendar with the examples", async () => {
    await (await visits.enter("first")).store.write("events", "own", "Secret");
    await visits.enter("second");

    expect(await (await visits.find("first"))?.store.readAll("events")).toEqual(["Dentist", "Secret"]);
    expect(await (await visits.find("second"))?.store.readAll("events")).toEqual(["Dentist"]);
    expect(await visits.find("stranger")).toBeNull();
  });

  it("lets the next visitor wait until a seat is free", async () => {
    for (let count = 0; count < MAX_VISITS; count += 1) await visits.enter(`visitor-${count}`);

    await expect(visits.enter("late")).rejects.toThrow("demoFull");
    await expect(visits.enter("visitor-0")).resolves.toBeTruthy();

    pass(IDLE_SECONDS + 1);
    await expect(visits.enter("late")).resolves.toBeTruthy();
    expect(await visits.find("visitor-0")).toBeNull();
    expect(await visits.find("visitor-1")).not.toBeNull();
  });

  it("ends after an hour, even if the calendar is still open", async () => {
    await visits.enter("visitor");
    for (let minute = 1; minute < VISIT_SECONDS / 60; minute += 1) {
      pass(60);
      expect(await visits.find("visitor")).not.toBeNull();
    }
    pass(60);
    expect(await visits.find("visitor")).toBeNull();
  });

  it("returns large files unchanged", async () => {
    const { files } = await visits.enter("visitor");
    const bytes = Buffer.alloc(2 * 1024 * 1024, "calendar");
    const location = await files.save("file", bytes);
    expect((await files.load(location)).equals(bytes)).toBe(true);
  });
});
