import { createContext } from "@/server/context";
import { expiredSessionCookie, readSessionToken } from "@/server/cookies";
import { respond } from "@/server/http";

export function POST(request: Request) {
  return respond(async () => {
    const { auth } = await createContext(request);
    const token = readSessionToken(request);
    if (token) await auth.logOut(token);
    return new Response(null, { status: 204, headers: { "Set-Cookie": expiredSessionCookie(request) } });
  });
}
