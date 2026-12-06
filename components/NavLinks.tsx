"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Tests", match: (p: string) => p === "/" || p.startsWith("/test/") },
  { href: "/tools", label: "Tools", match: (p: string) => p.startsWith("/tools") },
  { href: "/worksheet", label: "Worksheet", match: (p: string) => p.startsWith("/worksheet") },
  { href: "/progress", label: "Progress", match: (p: string) => p.startsWith("/progress") },
];

export default function NavLinks() {
  const path = usePathname() || "/";
  return (
    <>
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} className={item.match(path) ? "active" : undefined}>
          {item.label}
        </Link>
      ))}
    </>
  );
}
