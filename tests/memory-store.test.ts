import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore, type MemoryStoreData } from "@/server/memory-store";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("MemoryStore", () => {
  it("forgets values after their time", async () => {
    const store = new MemoryStore();
    await store.set("session", "emma", 60);
    vi.advanceTimersByTime(59_000);
    expect(await store.get("session")).toBe("emma");
    vi.advanceTimersByTime(1_000);
    expect(await store.get("session")).toBeNull();
  });

  it("does not extend a counter when it grows", async () => {
    const store = new MemoryStore();
    await store.increment("attempts", 60);
    vi.advanceTimersByTime(59_000);
    expect(await store.increment("attempts", 60)).toBe(2);
    vi.advanceTimersByTime(1_000);
    expect(await store.increment("attempts", 60)).toBe(1);
  });

  it("can be restored from its data", async () => {
    let saved: MemoryStoreData | undefined;
    const store = new MemoryStore(undefined, (data) => {
      saved = structuredClone(data);
    });
    await store.write("events", "1", "Dentist");
    await store.set("session", "emma", 60);

    const restored = new MemoryStore(saved);
    expect(await restored.readAll("events")).toEqual(["Dentist"]);
    expect(await restored.get("session")).toBe("emma");
  });
});
