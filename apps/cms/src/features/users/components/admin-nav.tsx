"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "User" },
  { href: "/audit", label: "Riwayat" },
  { href: "/security", label: "Keamanan" },
];

export function AdminNav() {
  const path = usePathname();
  const current = LINKS.find(({ href }) => href === path)?.href ?? "/";
  return (
    <nav aria-label="Menu utama" className="flex gap-1">
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          aria-current={current === href ? "page" : undefined}
          className={`rounded-lg px-3 py-2 text-sm font-medium ${
            current === href ? "bg-muted" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
