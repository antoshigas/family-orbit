import { randomUUID } from "node:crypto";
import { CalendarError } from "@/calendar/errors";
import { createContext } from "@/server/context";
import { demoVisitorCookie, readDemoVisitor, sessionCookie } from "@/server/cookies";
import { clientAddress, readJson, respond } from "@/server/http";

export function POST(request: Request) {
  return respond(async () => {
    const { login, password } = await readJson(request);
    if (typeof login !== "string" || typeof password !== "string") throw new CalendarError("invalidInput");

    const demoVisitor = readDemoVisitor(request) ?? randomUUID();
    const { auth, config } = await createContext(request, demoVisitor);
    const token = await auth.logIn(login, password, clientAddress(request));

    const headers = new Headers({ "Set-Cookie": sessionCookie(request, token) });
    if (config.isDemo) headers.append("Set-Cookie", demoVisitorCookie(request, demoVisitor));
    return new Response(null, { status: 204, headers });
  });
}
