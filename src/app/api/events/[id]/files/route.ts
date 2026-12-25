import { CalendarError } from "@/calendar/errors";
import { MAX_FILE_SIZE } from "@/calendar/limits";
import { createAccountContext } from "@/server/context";
import { toPublicEvent } from "@/server/event-service";
import { respond } from "@/server/http";

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond(async () => {
    const { account, events } = await createAccountContext(request);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new CalendarError("invalidInput");
    if (file.size > MAX_FILE_SIZE) throw new CalendarError("fileTooLarge");

    const upload = { name: file.name, type: file.type, bytes: Buffer.from(await file.arrayBuffer()) };
    const event = await events.addFile((await params).id, upload, account);
    return Response.json(toPublicEvent(event), { status: 201 });
  });
}
