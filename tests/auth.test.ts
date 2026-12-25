import { beforeEach, describe, expect, it } from "vitest";
import { Auth } from "@/server/auth";
import { MemoryStore } from "@/server/memory-store";
import { emma, family } from "./helpers";

const PASSWORD = "correct horse";
let auth: Auth;

beforeEach(async () => {
  auth = new Auth(new MemoryStore(), family);
  await auth.setPassword("emma", PASSWORD);
});

describe("Auth", () => {
  it("signs people in by id or name until they sign out", async () => {
    await expect(auth.logIn("emma", PASSWORD, "home")).resolves.toBeTruthy();
    const token = await auth.logIn(" Emma ", PASSWORD, "home");
    expect(await auth.findAccount(token)).toEqual(emma);

    await auth.logOut(token);
    expect(await auth.findAccount(token)).toBeNull();
  });

  it("gives the same answer for a wrong password, an unknown person and a person without a password", async () => {
    await expect(auth.logIn("emma", "wrong", "home")).rejects.toThrow("wrongCredentials");
    await expect(auth.logIn("stranger", PASSWORD, "home")).rejects.toThrow("wrongCredentials");
    await expect(auth.logIn("noah", "", "home")).rejects.toThrow("wrongCredentials");
  });

  it("does not accept invented sessions", async () => {
    expect(await auth.findAccount("invented")).toBeNull();
    expect(await auth.findAccount(null)).toBeNull();
  });

  it("blocks an address after five wrong passwords, but not the rest of the family", async () => {
    const guesses = Array.from({ length: 5 }, () => auth.logIn("emma", "wrong", "attacker"));
    await Promise.allSettled(guesses);

    await expect(auth.logIn("emma", PASSWORD, "attacker")).rejects.toThrow("tooManyAttempts");
    await expect(auth.logIn("emma", PASSWORD, "home")).resolves.toBeTruthy();
  });

  it("does not reveal by blocking who belongs to the family", async () => {
    for (let count = 0; count < 5; count += 1) await auth.logIn(`guess-${count}`, "wrong", "attacker").catch(() => {});
    await expect(auth.logIn("emma", "wrong", "attacker")).rejects.toThrow("wrongCredentials");
    await expect(auth.logIn("stranger", "wrong", "attacker")).rejects.toThrow("wrongCredentials");
  });

  it("ends all sessions when the password changes", async () => {
    const token = await auth.logIn("emma", PASSWORD, "home");
    await auth.setPassword("emma", "a new password");
    expect(await auth.findAccount(token)).toBeNull();
  });

  it("blocks an account when many addresses guess", async () => {
    const guesses = Array.from({ length: 50 }, (_, index) => auth.logIn("emma", "wrong", `address-${index}`));
    await Promise.allSettled(guesses);
    await expect(auth.logIn("emma", PASSWORD, "home")).rejects.toThrow("tooManyAttempts");
  });
});
