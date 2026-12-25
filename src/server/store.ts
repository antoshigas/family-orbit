/** The few storage operations the calendar needs. Every single operation is atomic. */
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  delete(key: string): Promise<void>;
  /** Counts up and starts the expiry with the first count. */
  increment(key: string, ttlSeconds: number): Promise<number>;

  readAll(collection: string): Promise<string[]>;
  read(collection: string, id: string): Promise<string | null>;
  write(collection: string, id: string, value: string): Promise<void>;
  /** Writes only if the stored value is still `expected`. */
  replace(collection: string, id: string, expected: string, value: string): Promise<boolean>;
  /** Moves a record to another collection, only if the stored value is still `expected`. */
  move(from: string, to: string, id: string, expected: string, value: string): Promise<boolean>;
}
