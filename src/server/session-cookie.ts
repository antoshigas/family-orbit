import { SESSION_SECONDS } from "./auth";

const NAME = "family_orbit_session";

export function readSessionToken(request: Request): string | null {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${NAME}=`));
  return cookie?.slice(NAME.length + 1) || null;
}

export function sessionCookie(request: Request, token: string): string {
  return serialize(request, token, SESSION_SECONDS);
}

export function expiredSessionCookie(request: Request): string {
  return serialize(request, "", 0);
}

function serialize(request: Request, value: string, maxAge: number): string {
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol;
  const secure = protocol.startsWith("https") ? "; Secure" : "";
  return `${NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
