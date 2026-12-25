import { describe, expect, it } from "vitest";
import { addDays } from "@/calendar/dates";
import { occursOn, type Repeat } from "@/calendar/recurrence";

function schedule(date: string, repeat: Partial<Repeat> | null, skippedDates: string[] = []) {
  const full = repeat && { unit: "day" as const, interval: 1, until: null, cycle: null, ...repeat };
  return { date, repeat: full, skippedDates };
}

describe("occursOn", () => {
  it("shows a single event on its day only", () => {
    expect(occursOn(schedule("2027-01-10", null), "2027-01-10")).toBe(true);
    expect(occursOn(schedule("2027-01-10", null), "2027-01-11")).toBe(false);
  });

  it("repeats every second week, also across the change to summer time", () => {
    const event = schedule("2027-03-15", { unit: "week", interval: 2 });
    expect(occursOn(event, "2027-03-22")).toBe(false);
    expect(occursOn(event, "2027-03-29")).toBe(true);
    expect(occursOn(event, "2027-03-30")).toBe(false);
  });

  it("never occurs before the start, after the end or on a skipped day", () => {
    const event = schedule("2027-01-10", { until: "2027-01-13" }, ["2027-01-12"]);
    const days = ["2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"];
    expect(days.map((day) => occursOn(event, day))).toEqual([false, true, true, false, true, false]);
  });

  it("moves the 31st to the last day of shorter months", () => {
    const event = schedule("2027-01-31", { unit: "month" });
    expect(occursOn(event, "2027-02-28")).toBe(true);
    expect(occursOn(event, "2027-03-31")).toBe(true);
    expect(occursOn(event, "2027-03-30")).toBe(false);
    expect(occursOn(event, "2027-04-30")).toBe(true);
  });

  it("keeps a birthday on a leap day in other years", () => {
    const event = schedule("2028-02-29", { unit: "year" });
    expect(occursOn(event, "2029-02-28")).toBe(true);
    expect(occursOn(event, "2032-02-28")).toBe(false);
    expect(occursOn(event, "2032-02-29")).toBe(true);
  });

  it("repeats every third month across the end of the year", () => {
    const event = schedule("2026-11-05", { unit: "month", interval: 3 });
    expect(occursOn(event, "2027-01-05")).toBe(false);
    expect(occursOn(event, "2027-02-05")).toBe(true);
  });

  it("follows a shift pattern", () => {
    const event = schedule("2027-01-01", { cycle: { on: 2, off: 1 } });
    const week = Array.from({ length: 7 }, (_, index) => occursOn(event, addDays("2027-01-01", index)));
    expect(week).toEqual([true, true, false, true, true, false, true]);
  });
});
