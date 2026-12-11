import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "../../branding/tokens.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "GRWU · Rehearse the room before you walk into it",
  description:
    "Voice AI rehearsal for teams. Practise presentations, customer calls and client dry runs with a live AI audience, then get a readiness score.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        {children}
      </body>
    </html>
  );
}
