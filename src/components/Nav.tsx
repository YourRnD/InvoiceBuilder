"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/invoices", label: "Invoices" },
  { href: "/clients", label: "Clients" },
  { href: "/company", label: "Company" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-line bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-1 px-5 py-3">
        <span className="mr-5 font-bold">Invoice Builder</span>
        {LINKS.map(({ href, label }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm font-bold ${active ? "bg-accent text-white" : "text-muted hover:bg-panel"}`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
