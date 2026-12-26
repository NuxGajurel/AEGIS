import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import { connection } from "next/server";
import { env } from "@/lib/env";
import "./globals.css";

// One family for both scripts, so Nepali and English sit together evenly.
const anek = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  title: { default: "AEGIS: act fast when your phone is stolen", template: "%s | AEGIS" },
  description: "Keep your SIM code, account list and ID copies where a phone thief can't reach them, and act from any borrowed phone.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#101114", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection(); // the CSP nonce needs a fresh render per request
  return (
    <html lang="en" className={`${anek.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
        {env.demo && (
          <p className="no-print bg-ink px-4 pt-1.5 pb-1 text-center text-sm text-white">
            Demo. Fictional people. No office or operator is connected.
          </p>
        )}
        {children}
      </body>
    </html>
  );
}
