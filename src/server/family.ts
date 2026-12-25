import type { Member } from "@/calendar/types";

export interface FamilyMember extends Member {
  telegramChatId: string | null;
}

const ID_PATTERN = /^[a-z0-9-]{1,32}$/;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const MAX_NAME_LENGTH = 40;

export function parseFamily(json: string | undefined): FamilyMember[] {
  if (!json) throw new Error("FAMILY_MEMBERS is missing. See .env.example.");

  const entries = parseJson(json);
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("FAMILY_MEMBERS must be a JSON array with at least one person");
  }

  const members = entries.map(parseMember);
  assertUnique(members.map((member) => member.id));
  assertUnique(members.map((member) => member.name.toLowerCase()));
  return members;
}

export function toPublicMember({ id, name, color }: FamilyMember): Member {
  return { id, name, color };
}

/** People may sign in with their id or their name, in any letter case. */
export function findMemberByLogin(family: FamilyMember[], login: string): FamilyMember | undefined {
  const wanted = login.trim().toLowerCase();
  return family.find((member) => member.id === wanted || member.name.toLowerCase() === wanted);
}

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    throw new Error("FAMILY_MEMBERS is not valid JSON");
  }
}

function parseMember(entry: unknown): FamilyMember {
  const { id, name, color, telegramChatId } = Object(entry) as Record<string, unknown>;

  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new Error("FAMILY_MEMBERS: every id needs 1 to 32 lowercase letters, digits or hyphens");
  }
  if (typeof name !== "string" || !name.trim() || name.length > MAX_NAME_LENGTH) {
    throw new Error(`FAMILY_MEMBERS: "${id}" needs a name of at most ${MAX_NAME_LENGTH} characters`);
  }
  if (typeof color !== "string" || !COLOR_PATTERN.test(color)) {
    throw new Error(`FAMILY_MEMBERS: "${id}" needs a color such as "#65f3d0"`);
  }

  return { id, name: name.trim(), color, telegramChatId: telegramChatId ? String(telegramChatId) : null };
}

function assertUnique(values: string[]): void {
  if (new Set(values).size !== values.length) throw new Error("FAMILY_MEMBERS: ids and names must be unique");
}
