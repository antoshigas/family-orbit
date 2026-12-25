import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Unbounded } from "next/font/google";
import type { ReactNode } from "react";
import { requestLocale } from "./locale";
import "./globals.css";

const display = Unbounded({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Family Orbit",
  description: "A shared family calendar with a daily Telegram digest",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#23314c" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await requestLocale()} className={`${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
