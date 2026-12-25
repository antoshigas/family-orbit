import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

/** Where the encrypted bytes are kept. `save` returns the location that `load` needs later. */
export interface FileStorage {
  save(id: string, bytes: Buffer): Promise<string>;
  load(location: string): Promise<Buffer>;
}

export interface EncryptionInfo {
  key: string;
  iv: string;
  tag: string;
}

const ALGORITHM = "aes-256-gcm";

export function encrypt(bytes: Buffer): { encrypted: Buffer; encryption: EncryptionInfo } {
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);

  return {
    encrypted,
    encryption: {
      key: key.toString("base64url"),
      iv: iv.toString("base64url"),
      tag: cipher.getAuthTag().toString("base64url"),
    },
  };
}

export function decrypt(encrypted: Buffer, { key, iv, tag }: EncryptionInfo): Buffer {
  const decipher = createDecipheriv(ALGORITHM, Buffer.from(key, "base64url"), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export class MemoryFileStorage implements FileStorage {
  private readonly files = new Map<string, Buffer>();

  async save(id: string, bytes: Buffer) {
    this.files.set(id, bytes);
    return id;
  }

  async load(location: string) {
    const bytes = this.files.get(location);
    if (!bytes) throw new Error(`File ${location} is missing`);
    return bytes;
  }
}

export class DiskFileStorage implements FileStorage {
  constructor(private readonly directory: string) {}

  async save(id: string, bytes: Buffer) {
    await mkdir(this.directory, { recursive: true });
    await writeFile(path.join(this.directory, id), bytes);
    return id;
  }

  load(location: string) {
    return readFile(path.join(this.directory, location));
  }
}

/** Blob URLs are public but hard to guess, and the content is encrypted before it leaves the server. */
export class BlobFileStorage implements FileStorage {
  async save(id: string, bytes: Buffer) {
    const blob = await put(`files/${id}.bin`, bytes, {
      access: "public",
      addRandomSuffix: true,
      contentType: "application/octet-stream",
    });
    return blob.url;
  }

  async load(location: string) {
    const response = await fetch(location, { cache: "no-store" });
    if (!response.ok) throw new Error(`Blob storage answered with status ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  }
}
