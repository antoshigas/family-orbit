import { createContext } from "@/server/context";
import { respond } from "@/server/http";
import { expiredSessionCookie, readSessionToken } from "@/server/session-cookie";

export function POST(request: Request) {
  return respond(async () => {
    const { auth } = await createContext();
    const token = readSessionToken(request);
    if (token) await auth.logOut(token);
    return new Response(null, { status: 204, headers: { "Set-Cookie": expiredSessionCookie(request) } });
  });
}
