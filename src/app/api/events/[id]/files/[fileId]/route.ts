import { createAccountContext } from "@/server/context";
import { toPublicEvent } from "@/server/event-service";
import { contentDisposition } from "@/server/file-names";
import { respond } from "@/server/http";

type RouteContext = { params: Promise<{ id: string; fileId: string }> };

export function GET(request: Request, { params }: RouteContext) {
  return respond(async () => {
    const { account, events } = await createAccountContext(request);
    const { id, fileId } = await params;
    const { file, bytes } = await events.readFile(id, fileId, account);

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": contentDisposition(file.name),
        "Content-Type": file.type,
      },
    });
  });
}

export function DELETE(request: Request, { params }: RouteContext) {
  return respond(async () => {
    const { account, events } = await createAccountContext(request);
    const { id, fileId } = await params;
    return Response.json(toPublicEvent(await events.removeFile(id, fileId, account)));
  });
}
