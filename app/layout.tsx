import type { Metadata, Viewport } from "next";
import { Press_Start_2P, VT323 } from "next/font/google";

import "./globals.css";

const pressStart = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-pixel",
});

const vt323 = VT323({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-term",
});

export const metadata: Metadata = {
  title: "Command Code Wrapped 2026",
  description:
    "A year in code with the Command Code coding agent — your sessions, prompts, languages, and archetype.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070b08",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${pressStart.variable} ${vt323.variable}`}>
      <body>{children}</body>
    </html>
  );
}
