import { CalendarError } from "@/calendar/errors";
import { createContext } from "@/server/context";
import { clientAddress, readJson, respond } from "@/server/http";
import { sessionCookie } from "@/server/session-cookie";

export function POST(request: Request) {
  return respond(async () => {
    const { login, password } = await readJson(request);
    if (typeof login !== "string" || typeof password !== "string") throw new CalendarError("invalidInput");

    const { auth } = await createContext();
    const token = await auth.logIn(login, password, clientAddress(request));
    return new Response(null, { status: 204, headers: { "Set-Cookie": sessionCookie(request, token) } });
  });
}
