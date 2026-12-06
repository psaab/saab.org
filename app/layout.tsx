import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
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
  const theme = (await cookies()).get("saab-theme")?.value === "dark" ? "dark" : "light";
  return (<html lang="en" data-theme={theme} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body>
    <header className="site"><Link href="/" className="brand">saab.org <span>Online Tests</span></Link>
      <nav><Link href="/">Tests</Link><Link href="/tools">Tools</Link><Link href="/worksheet">Worksheet</Link><Link href="/progress">Progress</Link><ThemeToggle initial={theme} /></nav></header>
    {children}
    <footer className="site">Learn math with free tests, drills and worked solutions — for students, teachers and self-learners. No account, no tracking.</footer>
  </body></html>);
}
