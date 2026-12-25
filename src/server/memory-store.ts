import type { Store } from "./store";

interface ExpiringValue {
  value: string;
  expiresAt: number;
}

export interface MemoryStoreData {
  values: Record<string, ExpiringValue>;
  collections: Record<string, Record<string, string>>;
}

/** Keeps everything in the process. Used for tests and, saved elsewhere after every change, for the demo and local development. */
export class MemoryStore implements Store {
  private readonly values: Map<string, ExpiringValue>;
  private readonly collections: Map<string, Map<string, string>>;

  constructor(
    data: MemoryStoreData = { values: {}, collections: {} },
    private readonly onChange: (data: MemoryStoreData) => void | Promise<void> = () => {},
  ) {
    this.values = new Map(Object.entries(data.values));
    this.collections = new Map(
      Object.entries(data.collections).map(([name, records]) => [name, new Map(Object.entries(records))]),
    );
  }

  async get(key: string) {
    return this.current(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds: number) {
    this.values.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    await this.changed();
  }

  async setIfAbsent(key: string, value: string, ttlSeconds: number) {
    if (this.current(key)) return false;
    await this.set(key, value, ttlSeconds);
    return true;
  }

  async delete(key: string) {
    this.values.delete(key);
    await this.changed();
  }

  async increment(key: string, ttlSeconds: number) {
    const existing = this.current(key);
    const count = Number(existing?.value ?? 0) + 1;
    this.values.set(key, {
      value: String(count),
      expiresAt: existing?.expiresAt ?? Date.now() + ttlSeconds * 1000,
    });
    await this.changed();
    return count;
  }

  async readAll(collection: string) {
    return [...this.collection(collection).values()];
  }

  async read(collection: string, id: string) {
    return this.collection(collection).get(id) ?? null;
  }

  async write(collection: string, id: string, value: string) {
    this.collection(collection).set(id, value);
    await this.changed();
  }

  async replace(collection: string, id: string, expected: string, value: string) {
    if (this.collection(collection).get(id) !== expected) return false;
    this.collection(collection).set(id, value);
    await this.changed();
    return true;
  }

  async move(from: string, to: string, id: string, expected: string, value: string) {
    if (this.collection(from).get(id) !== expected) return false;
    this.collection(from).delete(id);
    this.collection(to).set(id, value);
    await this.changed();
    return true;
  }

  private current(key: string): ExpiringValue | undefined {
    const entry = this.values.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
      this.values.delete(key);
      return undefined;
    }
    return entry;
  }

  private collection(name: string): Map<string, string> {
    const existing = this.collections.get(name);
    if (existing) return existing;
    const created = new Map<string, string>();
    this.collections.set(name, created);
    return created;
  }

  private async changed(): Promise<void> {
    await this.onChange({
      values: Object.fromEntries(this.values),
      collections: Object.fromEntries([...this.collections].map(([name, records]) => [name, Object.fromEntries(records)])),
    });
  }
}
