import { CalendarError, ERROR_STATUS, type ErrorCode } from "@/calendar/errors";

/** Turns errors into JSON answers. Unexpected ones are logged and never shown to the client. */
export async function respond(action: () => Promise<Response>): Promise<Response> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof CalendarError) return errorResponse(error.code);
    console.error(error);
    return errorResponse("unexpected");
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) throw new CalendarError("invalidInput");
  return body as Record<string, unknown>;
}

/** The last address was added by our own proxy. Those before it could be invented by the client. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

function errorResponse(code: ErrorCode): Response {
  return Response.json({ error: code }, { status: ERROR_STATUS[code] });
}
