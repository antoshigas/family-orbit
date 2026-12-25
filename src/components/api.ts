import { CalendarError, ERROR_STATUS, type ErrorCode } from "@/calendar/errors";
import type { CalendarEvent, CalendarSnapshot, EventDetails } from "@/calendar/types";

export const api = {
  logIn: (login: string, password: string) => send("/api/auth/login", "POST", { login, password }),
  logOut: () => send("/api/auth/logout", "POST"),
  loadCalendar: () => receive<CalendarSnapshot>("/api/events", "GET"),
  createEvent: (details: EventDetails) => receive<CalendarEvent>("/api/events", "POST", details),
  updateEvent: ({ id, version }: CalendarEvent, details: EventDetails) =>
    receive<CalendarEvent>(`/api/events/${id}`, "PUT", { ...details, version }),
  deleteEvent: (id: string) => send(`/api/events/${id}`, "DELETE"),
  skipOccurrence: (id: string, date: string) => send(`/api/events/${id}?occurrence=${date}`, "DELETE"),
  addFile: (eventId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return receive<CalendarEvent>(`/api/events/${eventId}/files`, "POST", form);
  },
  removeFile: (eventId: string, fileId: string) => receive<CalendarEvent>(fileUrl(eventId, fileId), "DELETE"),
};

export function fileUrl(eventId: string, fileId: string): string {
  return `/api/events/${eventId}/files/${fileId}`;
}

export function errorCodeOf(error: unknown): ErrorCode {
  return error instanceof CalendarError ? error.code : "unexpected";
}

async function receive<Result>(url: string, method: string, body?: object): Promise<Result> {
  return (await send(url, method, body)).json() as Promise<Result>;
}

async function send(url: string, method: string, body?: object): Promise<Response> {
  const isForm = body instanceof FormData;
  const response = await fetch(url, {
    method,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body && (isForm ? body : JSON.stringify(body)),
    cache: "no-store",
  });
  if (!response.ok) throw new CalendarError(await readErrorCode(response));
  return response;
}

async function readErrorCode(response: Response): Promise<ErrorCode> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error && payload.error in ERROR_STATUS ? (payload.error as ErrorCode) : "unexpected";
}
