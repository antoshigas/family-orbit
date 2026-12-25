import { type DateKey, type MonthKey, toUtcDate } from "@/calendar/dates";
import type { ErrorCode } from "@/calendar/errors";
import type { Repeat, RepeatUnit } from "@/calendar/recurrence";
import type { EventDetails, HistoryAction } from "@/calendar/types";
import { de } from "./de";
import { en } from "./en";
import type { Locale } from "./locales";
import { ru } from "./ru";

type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** The texts a translator writes. */
export interface Translation {
  tagline: string;
  login: string;
  name: string;
  password: string;
  logout: string;
  language: string;
  demoHint: string;
  demoTagline: string;
  loading: string;

  today: string;
  previousMonth: string;
  nextMonth: string;
  previousDay: string;
  nextDay: string;
  close: string;
  more: (count: number) => string;

  allDay: string;
  noEvents: string;
  private: string;
  closedDay: string;

  addEvent: string;
  editEvent: string;
  date: string;
  time: string;
  person: string;
  title: string;
  note: string;
  privateEvent: string;
  save: string;
  cancel: string;

  repeat: string;
  repeatPresets: Record<RepeatUnit | "never" | "interval" | "cycle", string>;
  every: string;
  unit: string;
  cycleOn: string;
  cycleOff: string;
  units: Record<RepeatUnit, PluralForms>;
  repeatUntil: string;
  repeatEditHint: string;
  repeatEvery: (countAndUnit: string) => string;
  repeatCycle: (on: string, off: number) => string;
  repeatUntilDate: (repeat: string, date: string) => string;

  files: string;
  filesHint: string;
  addFile: string;
  removeFile: string;
  removedFiles: string;

  delete: string;
  deleteQuestion: string;
  deleteRepeatQuestion: string;
  deleteOccurrence: string;
  deleteAll: string;

  archive: string;
  archiveEmpty: string;
  backToCalendar: string;

  history: string;
  historyActions: Record<HistoryAction, string>;
  fields: Record<keyof EventDetails, string>;
  empty: string;
  yes: string;
  no: string;
  formerMember: string;

  errors: Record<ErrorCode, string>;
}

/** The translation together with the formatting that belongs to its language. */
export interface Messages extends Translation {
  locale: Locale;
  weekdays: string[];
  formatDay(date: DateKey): string;
  formatLongDay(date: DateKey): string;
  formatShortDate(date: DateKey): string;
  formatMonth(month: MonthKey): string;
  formatTimestamp(timestamp: string): string;
  formatFileSize(bytes: number): string;
  formatRepeat(repeat: Repeat): string;
  unitName(unit: RepeatUnit, count: number): string;
}

const TRANSLATIONS: Record<Locale, Translation> = { en, de, ru };
/** British English, so that the week starts on Monday and times use 24 hours, as in the calendar. */
const FORMAT_LOCALES: Record<Locale, string> = { en: "en-GB", de: "de-DE", ru: "ru-RU" };
const A_MONDAY = Date.UTC(2024, 0, 1);

const cache = new Map<Locale, Messages>();

export function messagesFor(locale: Locale): Messages {
  const cached = cache.get(locale);
  if (cached) return cached;
  const messages = createMessages(locale);
  cache.set(locale, messages);
  return messages;
}

function createMessages(locale: Locale): Messages {
  const translation = TRANSLATIONS[locale];
  const formatLocale = FORMAT_LOCALES[locale];
  const pluralRules = new Intl.PluralRules(formatLocale);
  const dateFormat = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(formatLocale, { timeZone: "UTC", ...options });

  const day = dateFormat({ weekday: "long", day: "numeric", month: "long" });
  const longDay = dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const shortDate = dateFormat({ day: "2-digit", month: "2-digit", year: "numeric" });
  const month = dateFormat({ month: "long", year: "numeric" });
  const weekday = dateFormat({ weekday: "short" });

  const unitName = (unit: RepeatUnit, count: number) => {
    const forms = translation.units[unit];
    return forms[pluralRules.select(count)] ?? forms.other;
  };
  const formatShortDate = (date: DateKey) => shortDate.format(toUtcDate(date));

  return {
    ...translation,
    locale,
    weekdays: Array.from({ length: 7 }, (_, index) => weekday.format(new Date(A_MONDAY + index * 86_400_000))),
    unitName,
    formatShortDate,
    formatDay: (date) => day.format(toUtcDate(date)),
    formatLongDay: (date) => longDay.format(toUtcDate(date)),
    formatMonth: (key) => month.format(toUtcDate(`${key}-01`)),
    formatTimestamp: (timestamp) =>
      new Intl.DateTimeFormat(formatLocale, { dateStyle: "short", timeStyle: "short" }).format(new Date(timestamp)),
    formatFileSize: (bytes) => {
      const isSmall = bytes < 1_000_000;
      return new Intl.NumberFormat(formatLocale, {
        style: "unit",
        unit: isSmall ? "kilobyte" : "megabyte",
        maximumFractionDigits: isSmall ? 0 : 1,
      }).format(isSmall ? Math.max(1, bytes / 1000) : bytes / 1_000_000);
    },
    formatRepeat: ({ unit, interval, cycle, until }) => {
      const base = cycle
        ? translation.repeatCycle(`${cycle.on} ${unitName(unit, cycle.on)}`, cycle.off)
        : interval === 1
          ? translation.repeatPresets[unit]
          : translation.repeatEvery(`${interval} ${unitName(unit, interval)}`);
      return until ? translation.repeatUntilDate(base, formatShortDate(until)) : base;
    },
  };
}
