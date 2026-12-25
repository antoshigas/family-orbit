import { createHash, timingSafeEqual } from "node:crypto";
import { messagesFor } from "@/i18n/messages";
import { createContext } from "@/server/context";
import { Digest } from "@/server/digest";
import { respond } from "@/server/http";
import { TelegramMessenger } from "@/server/telegram";

export function GET(request: Request) {
  return respond(async () => {
    const { config, events, storage, today } = await createContext(request);
    if (!config.cronSecret || !isSameText(request.headers.get("authorization") ?? "", `Bearer ${config.cronSecret}`)) {
      return new Response(null, { status: 401 });
    }
    if (!config.telegram) return Response.json({ sent: false, reason: "Telegram is not configured" });

    const digest = new Digest(
      storage.store,
      events,
      new TelegramMessenger(config.telegram.token),
      config.family,
      config.telegram.familyChatId,
      messagesFor(config.digestLocale),
    );
    return Response.json(await digest.send(today));
  });
}

function isSameText(left: string, right: string): boolean {
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(left), hash(right));
}
