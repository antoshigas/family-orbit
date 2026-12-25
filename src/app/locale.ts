import { cookies, headers } from "next/headers";
import { isLocale, LOCALE_COOKIE, type Locale, preferredLocale } from "@/i18n/locales";

export async function requestLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(chosen) ? chosen : preferredLocale((await headers()).get("accept-language"));
}
