import { SESSION_SECONDS } from "./auth";

const SESSION = "family_orbit_session";
const DEMO_VISITOR = "family_orbit_demo";

export function readSessionToken(request: Request): string | null {
  return read(request, SESSION);
}

export function readDemoVisitor(request: Request): string | null {
  return read(request, DEMO_VISITOR);
}

function read(request: Request, name: string): string | null {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1) || null;
}

export function sessionCookie(request: Request, token: string): string {
  return serialize(request, SESSION, token, SESSION_SECONDS);
}

export function expiredSessionCookie(request: Request): string {
  return serialize(request, SESSION, "", 0);
}

export function demoVisitorCookie(request: Request, visitorId: string): string {
  return serialize(request, DEMO_VISITOR, visitorId, SESSION_SECONDS);
}

function serialize(request: Request, name: string, value: string, maxAge: number): string {
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol;
  const secure = protocol.startsWith("https") ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
