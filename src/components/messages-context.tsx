"use client";

import { createContext, type ReactNode, use } from "react";
import type { Locale } from "@/i18n/locales";
import { type Messages, messagesFor } from "@/i18n/messages";

const MessagesContext = createContext<Messages | null>(null);

export function MessagesProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <MessagesContext value={messagesFor(locale)}>{children}</MessagesContext>;
}

export function useMessages(): Messages {
  const messages = use(MessagesContext);
  if (!messages) throw new Error("useMessages needs a MessagesProvider");
  return messages;
}
