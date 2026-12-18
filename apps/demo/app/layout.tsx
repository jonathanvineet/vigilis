import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VIGILIS",
  description: "User-signed outcome guarantees on Stellar.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
