const MAX_MESSAGE_LENGTH = 4096;
const MAX_CAPTION_LENGTH = 1024;

export interface Messenger {
  sendText(chatId: string, text: string): Promise<void>;
  sendFile(chatId: string, file: { name: string; type: string; bytes: Buffer }, caption: string): Promise<void>;
}

export class TelegramMessenger implements Messenger {
  constructor(private readonly token: string) {}

  async sendText(chatId: string, text: string) {
    for (const part of splitMessage(text)) {
      await this.call("sendMessage", {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: part }),
      });
    }
  }

  async sendFile(chatId: string, file: { name: string; type: string; bytes: Buffer }, caption: string) {
    const body = new FormData();
    body.append("chat_id", chatId);
    body.append("caption", caption.slice(0, MAX_CAPTION_LENGTH));
    body.append("document", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
    await this.call("sendDocument", { body });
  }

  /** The URL contains the bot token, so errors must never include it. */
  private async call(method: string, request: { headers?: HeadersInit; body: BodyInit }): Promise<void> {
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, { method: "POST", ...request });
    if (!response.ok) throw new Error(`Telegram ${method} failed with status ${response.status}`);
  }
}

/** Splits at line breaks, because Telegram rejects messages that are too long. */
export function splitMessage(text: string, maxLength = MAX_MESSAGE_LENGTH): string[] {
  const parts: string[] = [];
  let rest = text;

  while (rest.length > maxLength) {
    const lineBreak = rest.lastIndexOf("\n", maxLength);
    const end = lineBreak > 0 ? lineBreak : maxLength;
    parts.push(rest.slice(0, end));
    rest = rest.slice(end).replace(/^\n+/, "");
  }
  return rest ? [...parts, rest] : parts;
}
