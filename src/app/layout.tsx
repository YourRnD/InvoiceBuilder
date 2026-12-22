import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import "./globals.css";

const lato = localFont({
  src: [
    { path: "../../assets/fonts/Lato-Regular.woff", weight: "400" },
    { path: "../../assets/fonts/Lato-Black.woff", weight: "700" },
  ],
});

export const metadata: Metadata = { title: { default: "Invoice Builder", template: "%s · Invoice Builder" } };

// Every page reads the local database, so nothing may be rendered at build time.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={lato.className}>
      <body>
        <Nav />
        <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
      </body>
    </html>
  );
}
