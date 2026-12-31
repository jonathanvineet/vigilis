import type { Metadata } from "next";
import { Cormorant_Garamond, Geist_Mono, Jost, Oswald } from "next/font/google";
import "./globals.css";

/* Serif for headlines, geometric sans for reading, condensed caps for the
   wordmark behind the statue, mono for hashes and contract IDs. */
const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
const sans = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const condensed = Oswald({ subsets: ["latin"], variable: "--font-oswald", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "VIGILIS: your limits, enforced by the chain",
  description:
    "Sign how far your balances may move. VIGILIS re-reads them after the call and reverts everything if a limit breaks. Soroban guard on Stellar Testnet.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${condensed.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
