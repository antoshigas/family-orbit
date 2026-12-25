import { isDateKey } from "@/calendar/dates";
import { CalendarError } from "@/calendar/errors";
import { createAccountContext } from "@/server/context";
import { parseEventDetails } from "@/server/event-input";
import { toPublicEvent } from "@/server/event-service";
import { readJson, respond } from "@/server/http";

type RouteContext = { params: Promise<{ id: string }> };

export function PUT(request: Request, { params }: RouteContext) {
  return respond(async () => {
    const { account, config, events } = await createAccountContext(request);
    const input = await readJson(request);
    const details = parseEventDetails(input, account, config.family);
    const event = await events.update((await params).id, Number(input.version), details, account);
    return Response.json(toPublicEvent(event));
  });
}

/** With `?occurrence=2027-01-10` only that day of a repeating event is removed. */
export function DELETE(request: Request, { params }: RouteContext) {
  return respond(async () => {
    const { account, events } = await createAccountContext(request);
    const { id } = await params;
    const occurrence = new URL(request.url).searchParams.get("occurrence");

    if (occurrence === null) {
      await events.delete(id, account);
    } else {
      if (!isDateKey(occurrence)) throw new CalendarError("invalidInput");
      await events.skipOccurrence(id, occurrence, account);
    }
    return new Response(null, { status: 204 });
  });
}
