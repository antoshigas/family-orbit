import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { Auth, MIN_PASSWORD_LENGTH } from "@/server/auth";
import { readConfig } from "@/server/config";
import { findMemberByLogin } from "@/server/family";
import { openStorage } from "@/server/storage";

const { family } = readConfig();
const member = findMemberByLogin(family, process.argv[2] ?? "");

if (!member) {
  console.error(`Usage: npm run set-password -- <${family.map(({ id }) => id).join(" | ")}>`);
  process.exit(1);
}

const password = await askSecretly(`New password for ${member.name}: `);
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}

await new Auth(openStorage(false).store, family).setPassword(member.id, password);
console.log("Saved.");

/** Reads a line without showing it on the screen. */
async function askSecretly(question: string): Promise<string> {
  process.stdout.write(question);
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
  const answer = await prompt.question("");
  prompt.close();
  process.stdout.write("\n");
  return answer;
}
