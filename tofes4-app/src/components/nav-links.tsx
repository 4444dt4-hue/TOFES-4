"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ui";

const LINKS = [
  { href: "/", label: "לוח בקרה", match: (p: string) => p === "/" || p.startsWith("/projects") },
  { href: "/authorities", label: "רשויות", match: (p: string) => p.startsWith("/authorities") },
  { href: "/inbox", label: "קבצים שהתקבלו", match: (p: string) => p.startsWith("/inbox") },
  { href: "/settings", label: "הגדרות", match: (p: string) => p.startsWith("/settings") },
];

export function NavLinks({ inboxCount }: { inboxCount: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="ניווט ראשי" className="-mx-1 flex items-center gap-1 overflow-x-auto">
      {LINKS.map((link) => {
        const active = link.match(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active ? "bg-primary-soft text-primary-ink" : "text-muted hover:bg-gray-100 hover:text-ink",
            )}
          >
            {link.label}
            {link.href === "/inbox" && inboxCount > 0 ? (
              <span className="rounded-full bg-danger px-1.5 text-xs leading-5 text-white">{inboxCount}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
