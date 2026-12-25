import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BlobFileStorage, DiskFileStorage, type FileStorage, MemoryFileStorage } from "./file-storage";
import { MemoryStore, type MemoryStoreData } from "./memory-store";
import { RedisStore } from "./redis-store";
import type { Store } from "./store";

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const DEFAULT_KEY_PREFIX = "family-orbit:";

export interface Storage {
  store: Store;
  files: FileStorage;
}

export function openStorage(isDemo: boolean, env: Record<string, string | undefined> = process.env): Storage {
  if (isDemo) return { store: new MemoryStore(), files: new MemoryFileStorage() };

  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) {
    if (env.VERCEL) throw new Error("Connect an Upstash Redis database to this project first");
    return { store: openLocalStore(), files: localFiles() };
  }

  const prefix = env.STORAGE_KEY_PREFIX || DEFAULT_KEY_PREFIX;
  return {
    store: new RedisStore(url, token, prefix),
    files: env.BLOB_READ_WRITE_TOKEN || env.VERCEL ? new BlobFileStorage() : localFiles(),
  };
}

function localFiles(): FileStorage {
  return new DiskFileStorage(path.join(DATA_DIRECTORY, "files"));
}

function openLocalStore(): Store {
  const file = path.join(DATA_DIRECTORY, "store.json");
  const data = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MemoryStoreData) : undefined;

  return new MemoryStore(data, (changed) => {
    mkdirSync(DATA_DIRECTORY, { recursive: true });
    writeFileSync(file, JSON.stringify(changed, null, 2), { mode: 0o600 });
  });
}
