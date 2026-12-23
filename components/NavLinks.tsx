"use client";
import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { dueItems, loadLearning } from "@/lib/learning";
import { useT } from "@/lib/lang";
import { splitLang } from "@/lib/i18n";

const ITEMS = [
  { href: "/", label: "Tests", match: (p: string) => p === "/" || p.startsWith("/test/") },
  { href: "/worksheet", label: "Worksheets", match: (p: string) => p.startsWith("/worksheet") },
  { href: "/tools", label: "Tools", match: (p: string) => p.startsWith("/tools") },
  { href: "/review", label: "Review", match: (p: string) => p.startsWith("/review") },
  { href: "/progress", label: "Progress", match: (p: string) => p.startsWith("/progress") },
];

export default function NavLinks() {
  const path = splitLang(usePathname() || "/").path;
  const [due, setDue] = useState(0);
  const { t } = useT();
  useEffect(() => {
    const count = () => setDue(dueItems(loadLearning(), Date.now()).length);
    count();
    window.addEventListener("saab-learning", count);
    return () => window.removeEventListener("saab-learning", count);
  }, [path]);
  return (
    <>
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} className={item.match(path) ? "active" : undefined}>
          {t(item.label)}
          {item.href === "/review" && due > 0 && <span className="navBadge" aria-label={`${due} due`}>{due}</span>}
        </Link>
      ))}
    </>
  );
}
