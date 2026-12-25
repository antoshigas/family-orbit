import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RedisStore } from "@/server/redis-store";

const port = process.env.TEST_REDIS_PORT;
const run = promisify(execFile);

/** Answers like the Upstash REST API, but asks a local Redis through redis-cli. */
async function fakeUpstash(_url: string, request: RequestInit): Promise<Response> {
  const command = (JSON.parse(String(request.body)) as (string | number)[]).map(String);
  const { stdout } = await run("redis-cli", ["-p", String(port), "--json", ...command]);
  return Response.json({ result: JSON.parse(stdout) });
}

describe.skipIf(!port)("RedisStore with a real Redis", () => {
  const store = new RedisStore("http://redis.test", "token", `test-${randomUUID()}:`);

  beforeAll(() => void vi.stubGlobal("fetch", fakeUpstash));
  afterAll(() => void vi.unstubAllGlobals());

  it("stores values with an expiry", async () => {
    await store.set("session", "emma", 60);
    expect(await store.get("session")).toBe("emma");
    await store.delete("session");
    expect(await store.get("session")).toBeNull();
  });

  it("claims a key only once", async () => {
    expect(await store.setIfAbsent("digest", "sent", 60)).toBe(true);
    expect(await store.setIfAbsent("digest", "sent", 60)).toBe(false);
  });

  it("counts every one of many parallel attempts", async () => {
    const counts = await Promise.all(Array.from({ length: 10 }, () => store.increment("attempts", 60)));
    expect(Math.max(...counts)).toBe(10);
  });

  it("replaces and moves records only when they are unchanged", async () => {
    await store.write("events", "1", "old");
    expect(await store.replace("events", "1", "other", "new")).toBe(false);
    expect(await store.replace("events", "1", "old", "Zahnarzt „Müller“")).toBe(true);
    expect(await store.move("events", "deleted", "1", "old", "gone")).toBe(false);
    expect(await store.move("events", "deleted", "1", "Zahnarzt „Müller“", "gone")).toBe(true);
    expect(await store.readAll("events")).toEqual([]);
    expect(await store.read("deleted", "1")).toBe("gone");
  });
});

describe("RedisStore errors", () => {
  it("reports what Redis answered", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "WRONGPASS" }, { status: 401 }));
    await expect(new RedisStore("http://redis.test", "token", "").get("key")).rejects.toThrow("Redis GET failed: WRONGPASS");
    vi.unstubAllGlobals();
  });
});
