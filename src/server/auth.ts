import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { CalendarError } from "@/calendar/errors";
import { type FamilyMember, findMemberByLogin } from "./family";
import type { Store } from "./store";

export const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 8;

const PASSWORDS = "passwords";
const ATTEMPT_WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS_PER_CLIENT = 5;
/** Stops an attacker with many addresses, yet is high enough that a family never reaches it. */
const MAX_ATTEMPTS_PER_MEMBER = 50;
const HASH_LENGTH = 32;
const MAX_PASSWORD_LENGTH = 200;

const derive = promisify<string, Buffer, number, Buffer>(scrypt);

export class Auth {
  constructor(
    private readonly store: Store,
    private readonly family: FamilyMember[],
  ) {}

  /** Also ends all sessions of this person, because every session belongs to one password. */
  async setPassword(memberId: string, password: string): Promise<void> {
    const salt = randomBytes(16);
    const hash = await derive(password, salt, HASH_LENGTH);
    await this.store.write(PASSWORDS, memberId, `${salt.toString("base64url")}.${hash.toString("base64url")}`);
  }

  /** Returns the token of a new session. */
  async logIn(login: string, password: string, clientAddress: string): Promise<string> {
    const member = findMemberByLogin(this.family, login);
    if (password.length > MAX_PASSWORD_LENGTH) throw new CalendarError("wrongCredentials");
    // Unknown names are counted one by one as well, so that a block does not reveal who exists.
    const attemptKeys = await this.countAttempt(member?.id ?? sha256(login.trim().toLowerCase()), clientAddress);

    const record = member && (await this.store.read(PASSWORDS, member.id));
    const isCorrect = await verifyPassword(record ?? "", password);
    if (!member || !record || !isCorrect) throw new CalendarError("wrongCredentials");

    await Promise.all(attemptKeys.map((key) => this.store.delete(key)));
    const token = randomBytes(32).toString("base64url");
    await this.store.set(sessionKey(token), sessionValue(member.id, record), SESSION_SECONDS);
    return token;
  }

  async logOut(token: string): Promise<void> {
    await this.store.delete(sessionKey(token));
  }

  async findAccount(token: string | null): Promise<FamilyMember | null> {
    if (!token) return null;
    const session = await this.store.get(sessionKey(token));
    const member = this.family.find((candidate) => candidate.id === session?.split(":")[0]);
    const record = member && (await this.store.read(PASSWORDS, member.id));
    return member && record && session === sessionValue(member.id, record) ? member : null;
  }

  /** Counts before checking the password, so that parallel guesses cannot slip through. */
  private async countAttempt(person: string, clientAddress: string): Promise<string[]> {
    const memberKey = `attempts:${person}`;
    const clientKey = `${memberKey}:${sha256(clientAddress)}`;

    if ((await this.store.increment(clientKey, ATTEMPT_WINDOW_SECONDS)) > MAX_ATTEMPTS_PER_CLIENT) {
      throw new CalendarError("tooManyAttempts");
    }
    if ((await this.store.increment(memberKey, ATTEMPT_WINDOW_SECONDS)) > MAX_ATTEMPTS_PER_MEMBER) {
      throw new CalendarError("tooManyAttempts");
    }
    return [clientKey, memberKey];
  }
}

/** Does the same work without a record, so that the response time does not reveal who exists. */
async function verifyPassword(record: string, password: string): Promise<boolean> {
  const [salt = "", hash = ""] = record.split(".");
  const expected = Buffer.from(hash, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"), HASH_LENGTH);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function sessionValue(memberId: string, passwordRecord: string): string {
  return `${memberId}:${sha256(passwordRecord)}`;
}

/** Only the hash is stored, so a leaked database does not contain usable sessions. */
function sessionKey(token: string): string {
  return `session:${sha256(token)}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
