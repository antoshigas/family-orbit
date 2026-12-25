import { isLocale, type Locale } from "@/i18n/locales";
import { type FamilyMember, parseFamily } from "./family";

const DEFAULT_TIME_ZONE = "Europe/Berlin";
const DEFAULT_CLOSING_HOUR = 6;

const DEMO_FAMILY: FamilyMember[] = [
  { id: "emma", name: "Emma", color: "#ff7ab6", telegramChatId: null },
  { id: "noah", name: "Noah", color: "#65f3d0", telegramChatId: null },
  { id: "mia", name: "Mia", color: "#a88cff", telegramChatId: null },
  { id: "leo", name: "Leo", color: "#ffcf6d", telegramChatId: null },
];

export interface TelegramConfig {
  token: string;
  familyChatId: string;
}

export interface Config {
  isDemo: boolean;
  family: FamilyMember[];
  timeZone: string;
  /** From this hour on, today can no longer be changed if there is a digest. */
  closingHour: number;
  digestLocale: Locale;
  telegram: TelegramConfig | null;
  cronSecret: string | null;
}

export function readConfig(env: Record<string, string | undefined> = process.env): Config {
  const isDemo = env.DEMO_MODE === "1";
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: familyChatId } = env;

  return {
    isDemo,
    family: isDemo ? DEMO_FAMILY : parseFamily(env.FAMILY_MEMBERS),
    timeZone: parseTimeZone(env.TIME_ZONE),
    closingHour: parseHour(env.CLOSE_TODAY_AT_HOUR),
    digestLocale: isLocale(env.DIGEST_LOCALE) ? env.DIGEST_LOCALE : "en",
    telegram: !isDemo && token && familyChatId ? { token, familyChatId } : null,
    cronSecret: env.CRON_SECRET || null,
  };
}

function parseTimeZone(value = ""): string {
  if (!value) return DEFAULT_TIME_ZONE;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    throw new Error(`TIME_ZONE "${value}" is unknown. Use a name such as Europe/Berlin.`);
  }
}

function parseHour(value: string | undefined): number {
  if (!value) return DEFAULT_CLOSING_HOUR;
  const hour = Number(value);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error("CLOSE_TODAY_AT_HOUR must be a whole number from 0 to 23");
  return hour;
}
