import type { Store } from "./store";

const INCREMENT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count`;

const REPLACE_SCRIPT = `
if redis.call('HGET', KEYS[1], ARGV[1]) ~= ARGV[2] then return 0 end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
return 1`;

const MOVE_SCRIPT = `
if redis.call('HGET', KEYS[1], ARGV[1]) ~= ARGV[2] then return 0 end
redis.call('HDEL', KEYS[1], ARGV[1])
redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
return 1`;

/** Talks to Redis over the Upstash REST protocol, which works in serverless functions. */
export class RedisStore implements Store {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly prefix: string,
  ) {}

  get(key: string) {
    return this.run<string | null>("GET", this.key(key));
  }

  async set(key: string, value: string, ttlSeconds: number) {
    await this.run("SET", this.key(key), value, "EX", ttlSeconds);
  }

  async setIfAbsent(key: string, value: string, ttlSeconds: number) {
    return (await this.run("SET", this.key(key), value, "EX", ttlSeconds, "NX")) === "OK";
  }

  async delete(key: string) {
    await this.run("DEL", this.key(key));
  }

  increment(key: string, ttlSeconds: number) {
    return this.run<number>("EVAL", INCREMENT_SCRIPT, 1, this.key(key), ttlSeconds);
  }

  readAll(collection: string) {
    return this.run<string[]>("HVALS", this.key(collection));
  }

  read(collection: string, id: string) {
    return this.run<string | null>("HGET", this.key(collection), id);
  }

  async write(collection: string, id: string, value: string) {
    await this.run("HSET", this.key(collection), id, value);
  }

  async replace(collection: string, id: string, expected: string, value: string) {
    return (await this.run("EVAL", REPLACE_SCRIPT, 1, this.key(collection), id, expected, value)) === 1;
  }

  async move(from: string, to: string, id: string, expected: string, value: string) {
    return (await this.run("EVAL", MOVE_SCRIPT, 2, this.key(from), this.key(to), id, expected, value)) === 1;
  }

  private key(name: string): string {
    return `${this.prefix}${name}`;
  }

  private async run<Result = unknown>(...command: (string | number)[]): Promise<Result> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as { result?: Result; error?: string };

    if (!response.ok || payload.error) {
      throw new Error(`Redis ${command[0]} failed: ${payload.error ?? `status ${response.status}`}`);
    }
    return payload.result as Result;
  }
}
