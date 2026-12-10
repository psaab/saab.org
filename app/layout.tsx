import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import NavLinks from "@/components/NavLinks";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

// First visit only: honor OS preference and persist it to the cookie the
// server renders from, so the theme is correct on every load with no flash.
const themeScript = `try{if(!document.cookie.includes('saab-theme=')){var t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.cookie='saab-theme='+t+';path=/;max-age=31536000;SameSite=Lax';}}catch(e){}`;

export const metadata: Metadata = {
  title: "Saab.org — Learn Math: Free Math Tests, Drills & Practice Problems",
  description: "Learn math with free tests and practice problems: algebra, geometry, calculus, fractions, vocabulary, actuarial and MATHCOUNTS drills. Unlimited generated problems with hints and worked solutions. No account needed.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // A static export (Convex hosting) has no request here: convex/http.ts sets data-theme from the
  // cookie and puts the CSP nonce on every script as it serves the page.
  const exported = process.env.STATIC_EXPORT === "1";
  const theme = !exported && (await cookies()).get("saab-theme")?.value === "dark" ? "dark" : "light";
  const nonce = exported ? undefined : (await headers()).get("x-nonce") ?? undefined; // middleware.ts: the page's CSP nonce
  return (
    <html lang="en" data-theme={theme} suppressHydrationWarning>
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
              <ThemeToggle initial={theme} />
            </div>
          </div>
        </header>
        {children}
        <footer className="site">
          <div className="footerInner">
            <span>Free math tests, drills &amp; worked solutions — no account, no tracking.</span>
            <div className="footerLinks">
              <Link href="/">Tests</Link>
              <Link href="/tools">Tools</Link>
              <Link href="/worksheet">Worksheet</Link>
              <Link href="/progress">Progress</Link>
              <Link href="/about">About</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
