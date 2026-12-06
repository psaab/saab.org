import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Saab Online Tests — Free SAT, Calculus, Actuarial, MATHCOUNTS & Math Drills",
  description: "Free online tests and drills: SAT vocabulary, calculus, actuarial exams, MATHCOUNTS, DMV, and levelled math drills. No account needed.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>
    <header className="site"><a href="/" className="brand">saab.org <span>Online Tests</span></a>
      <nav><a href="/">Tests</a><a href="/tools">Tools</a><a href="/worksheet">Worksheet</a><a href="/progress">Progress</a></nav></header>
    {children}
    <footer className="site">Free online tests — modern replacement for the original Perl site by Elias Saab. Problems are generated in your browser; no account, no tracking.</footer>
  </body></html>);
}
