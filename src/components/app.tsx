"use client";

import type { Locale } from "@/i18n/locales";
import { CalendarScreen } from "./calendar-screen";
import { LoginForm } from "./login-form";
import { MessagesProvider, useMessages } from "./messages-context";
import { useCalendar } from "./use-calendar";

interface AppProps {
  locale: Locale;
  demoPassword: string | null;
}

export function App({ locale, demoPassword }: AppProps) {
  return (
    <MessagesProvider locale={locale}>
      <Content demoPassword={demoPassword} />
    </MessagesProvider>
  );
}

function Content({ demoPassword }: Pick<AppProps, "demoPassword">) {
  const messages = useMessages();
  const calendar = useCalendar();

  if (calendar.snapshot) {
    return <CalendarScreen calendar={calendar} snapshot={calendar.snapshot} isDemo={demoPassword !== null} />;
  }
  if (calendar.status === "signedOut") return <LoginForm calendar={calendar} demoPassword={demoPassword} />;
  return (
    <main className="login">
      <p role="status">{calendar.status === "unavailable" ? messages.errors.unexpected : messages.loading}</p>
    </main>
  );
}
