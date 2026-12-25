export const LOCALES = ["en", "de", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "family_orbit_locale";
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", de: "Deutsch", ru: "Русский" };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** Picks the first supported language of an Accept-Language header. */
export function preferredLocale(acceptLanguage: string | null): Locale {
  const languages = (acceptLanguage ?? "").split(",").map((entry) => entry.trim().slice(0, 2).toLowerCase());
  return languages.find(isLocale) ?? "en";
}
