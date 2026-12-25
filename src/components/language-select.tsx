"use client";

import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES } from "@/i18n/locales";
import { useMessages } from "./messages-context";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export function LanguageSelect() {
  const router = useRouter();
  const messages = useMessages();

  function change(locale: string) {
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
    router.refresh();
  }

  return (
    <select
      className="language-select"
      aria-label={messages.language}
      value={messages.locale}
      onChange={(event) => change(event.target.value)}
    >
      {LOCALES.map((locale) => (
        <option key={locale} value={locale}>
          {LOCALE_NAMES[locale]}
        </option>
      ))}
    </select>
  );
}
