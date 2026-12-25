import type { CalendarSnapshot } from "@/calendar/types";
import { createAccountContext } from "@/server/context";
import { parseEventDetails } from "@/server/event-input";
import { toPublicEvent } from "@/server/event-service";
import { toPublicMember } from "@/server/family";
import { readJson, respond } from "@/server/http";

export function GET(request: Request) {
  return respond(async () => {
    const { account, config, events, today, firstWritableDate } = await createAccountContext(request);
    const [active, deleted] = await Promise.all([events.list(account), events.listDeleted(account)]);
    const snapshot: CalendarSnapshot = {
      account: toPublicMember(account),
      members: config.family.map(toPublicMember),
      events: active.map(toPublicEvent),
      deletedEvents: deleted.map(toPublicEvent),
      today,
      firstWritableDate,
    };
    return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  });
}

export function POST(request: Request) {
  return respond(async () => {
    const { account, config, events } = await createAccountContext(request);
    const details = parseEventDetails(await readJson(request), account, config.family);
    return Response.json(toPublicEvent(await events.create(details, account)), { status: 201 });
  });
}
