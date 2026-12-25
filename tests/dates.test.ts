import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween, hourIn, isDateKey, monthViewDays, todayIn } from "@/calendar/dates";

describe("dates", () => {
  it.each(["2027-02-29", "2027-13-01", "2027-1-1", "", null, 20270101])("rejects %s", (value) => {
    expect(isDateKey(value)).toBe(false);
  });

  it("accepts a leap day", () => {
    expect(isDateKey("2028-02-29")).toBe(true);
  });

  it("counts days across the change to summer time", () => {
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
  });

  it("moves between months and years", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });

  it("shows six weeks that start on a Monday", () => {
    const days = monthViewDays("2027-01");
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-12-28");
    expect(days.at(-1)).toBe("2027-02-07");
  });

  it("keeps the first of the month in the first row when it is a Monday", () => {
    expect(monthViewDays("2027-02")[0]).toBe("2027-02-01");
  });

  it("uses the time zone of the family", () => {
    const lateEvening = new Date("2027-01-10T23:30:00Z");
    expect(todayIn("Europe/Berlin", lateEvening)).toBe("2027-01-11");
    expect(todayIn("America/New_York", lateEvening)).toBe("2027-01-10");
    expect(hourIn("Europe/Berlin", lateEvening)).toBe(0);
  });
});
