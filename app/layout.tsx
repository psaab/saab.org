import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { readFileSync } from "node:fs";
import Link from "@/components/Link";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import NavLinks from "@/components/NavLinks";
import ThemeToggle from "@/components/ThemeToggle";
import LangPicker from "@/components/LangPicker";
import Tr from "@/components/Tr";
import { asLang, isRtl } from "@/lib/i18n";
import "./globals.css";

// First visit only: honor OS preference and persist it to the cookie the
// server renders from, so the theme is correct on every load with no flash.
const themeScript = `try{if(!document.cookie.includes('saab-theme=')){var t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.cookie='saab-theme='+t+';path=/;max-age=31536000;SameSite=Lax';}}catch(e){}
// Another language: the page stays hidden until its phrase book is in (lib/lang.ts), but never for long.
setTimeout(function(){document.documentElement.classList.add('i18nReady')},2500);`;

// A language's own export (scripts/build-static.mjs runs the build once more per language, with
// BUILD_LANG=fr): the pages are rendered in that language, from its core phrase book, which the
// served page then loads before anything else (lib/lang.ts: __i18nBoot).
const built = process.env.STATIC_EXPORT === "1" ? asLang(process.env.BUILD_LANG) : "en";
if (built !== "en") globalThis.__i18nBoot ??= { lang: built, dict: JSON.parse(readFileSync(`data/i18n/${built}/core.json`, "utf8")) };

export const metadata: Metadata = {
  title: "Saab.org — Learn Math: Free Math Tests, Drills & Practice Problems",
  description: "Learn math with free tests and practice problems: algebra, geometry, calculus, fractions, vocabulary, actuarial and MATHCOUNTS drills. Unlimited generated problems with hints and worked solutions. No account needed.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // A static export (Convex hosting) has no request here: convex/http.ts sets data-theme from the
  // cookie and puts the CSP nonce on every script as it serves the page.
  const exported = process.env.STATIC_EXPORT === "1";
  const theme = !exported && (await cookies()).get("saab-theme")?.value === "dark" ? "dark" : "light";
  const lang = exported ? built : asLang((await cookies()).get("saab-lang")?.value);
  const nonce = exported ? undefined : (await headers()).get("x-nonce") ?? undefined; // middleware.ts: the page's CSP nonce
  return (
    <html lang={lang} dir={isRtl(lang) ? "rtl" : undefined} data-theme={theme} className={built !== "en" ? "i18nReady" : undefined} suppressHydrationWarning>
      <head><script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <header className="site">
          <div className="siteInner">
            <Link href="/" className="brand">
              <span className="brandMark" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 5H6l7 7-7 7h12" />
                </svg>
              </span>
              <span className="brandName">saab.org</span>
            </Link>
            <nav className="siteNav" aria-label="Primary navigation">
              <NavLinks />
            </nav>
            <div className="headerRight">
              <LangPicker />
              <ThemeToggle initial={theme} />
            </div>
          </div>
        </header>
        {children}
        <footer className="site">
          <div className="footerInner">
            <span><Tr>{"Free math tests, drills & worked solutions — no account, no tracking."}</Tr></span>
            <div className="footerLinks">
              <Link href="/"><Tr>Tests</Tr></Link>
              <Link href="/tools"><Tr>Tools</Tr></Link>
              <Link href="/worksheet"><Tr>Worksheet</Tr></Link>
              <Link href="/progress"><Tr>Progress</Tr></Link>
              <Link href="/about"><Tr>About</Tr></Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
