import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZeroTrust City",
  icons: { icon: "/beacon.svg" },
  description: "Stop a hijacked AI agent before it reaches the vault, without shutting the city down.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
