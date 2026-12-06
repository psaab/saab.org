import type { Metadata } from "next";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";
// Runs before first paint: saved choice wins, else OS preference.
const themeScript = `try{var t=localStorage.getItem('saab-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}`;
export const metadata: Metadata = {
  title: "Saab.org — Learn Math: Free Math Tests, Drills & Practice Problems",
  description: "Learn math with free tests and practice problems: algebra, geometry, calculus, fractions, vocabulary, actuarial and MATHCOUNTS drills. Unlimited generated problems with hints and worked solutions. No account needed.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body>
    <header className="site"><a href="/" className="brand">saab.org <span>Online Tests</span></a>
      <nav><a href="/">Tests</a><a href="/tools">Tools</a><a href="/worksheet">Worksheet</a><a href="/progress">Progress</a><ThemeToggle /></nav></header>
    {children}
    <footer className="site">Learn math with free tests, drills and worked solutions — for students, teachers and self-learners. No account, no tracking.</footer>
  </body></html>);
}
