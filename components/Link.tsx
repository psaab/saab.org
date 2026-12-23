"use client";
// The site's link: next/link, with the address of the page in the language being shown
// ("/about" is "/fr/about" in French; lib/i18n.ts: langPath). Every link inside the site uses it,
// so a visitor, and a search engine reading a language's pages, stays in that language.
import NextLink from "next/link";
import type { ComponentProps } from "react";
import { langPath } from "@/lib/i18n";
import { useT } from "@/lib/lang";

export default function Link({ href, ...rest }: ComponentProps<typeof NextLink>) {
  const { lang } = useT();
  return <NextLink href={typeof href === "string" && href.startsWith("/") ? langPath(lang, href) : href} {...rest} />;
}
