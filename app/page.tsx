"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATALOG, type Entry } from "@/lib/catalog";
import { loadResults } from "@/lib/progress";

const COLLAPSED_GROUPS = new Set(["Book A (2015/2018 edition)"]);

export default function Home() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All");
  const [bestBy, setBestBy] = useState<Record<string, number>>({});
  useEffect(() => {
    const m: Record<string, number> = {};
    for (const r of loadResults()) {
      const p = r.total ? Math.round((r.correct / r.total) * 100) : 0;
      if (m[r.suite] === undefined || p > m[r.suite]) m[r.suite] = p;
    }
    setBestBy(m);
  }, []);
  const cats = ["All", ...new Set(CATALOG.map((c) => c.category))];
  const shown = useMemo(() => CATALOG.filter((e) =>
    (cat === "All" || e.category === cat) &&
    (e.title + " " + e.desc + " " + (e.group ?? "")).toLowerCase().includes(q.toLowerCase())), [q, cat]);

  const renderDir = (items: Entry[]) => (
    <div className="dir">
      {items.map((e) => {
        const best = bestBy[e.id];
        return (
          <Link key={e.id} href={`/test/${e.id}`}>
            <strong>{e.title}</strong>
            <p>{e.desc}</p>
            <span className={`tag${best !== undefined && best >= 80 ? " mastered" : ""}`}>
              {best !== undefined ? (best >= 80 ? `✓ ${best}%` : `Best ${best}%`) : e.category}
            </span>
          </Link>
        );
      })}
    </div>
  );

  return (<main className="wrap">
    <div className="masthead">
      <h1>Learn math with free tests and drills</h1>
      <p className="lede">Practice makes it stick. Thousands of original saab.org problems — from times tables and fractions through algebra, calculus, MATHCOUNTS and actuarial exams — each with fresh numbers and a worked solution. Pick a test, choose how many problems, start.</p>
      <div className="stats">
        <div><strong>{CATALOG.length}</strong><span>tests &amp; drills</span></div>
        <div><strong>6,000+</strong><span>problem templates</span></div>
        <div><strong>10,000+</strong><span>words &amp; questions</span></div>
        <div><strong>100%</strong><span>free, no account</span></div>
      </div>
    </div>
    <div className="homeGrid">
      <aside className="rail"><h3>Browse</h3>
        {cats.map((c) => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
      </aside>
      <div>
        <div className="searchRow"><input type="search" placeholder="Search tests — try “fraction”, “calculus”, “vocabulary”…" aria-label="Search tests" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <p className="count">{shown.length} test{shown.length === 1 ? "" : "s"}{cat !== "All" ? ` in ${cat}` : ""}{q ? ` matching “${q}”` : ""}</p>
        {cats.filter((c) => c !== "All").map((c) => {
          const items = shown.filter((e) => e.category === c);
          if (!items.length) return null;
          const hasGroups = items.some((e) => e.group);
          if (!hasGroups) return <section key={c}><h2>{c}</h2>{renderDir(items)}</section>;
          const groups = [...new Set(items.map((e) => e.group ?? ""))];
          return (
            <section key={c}>
              <h2>{c}</h2>
              {groups.map((g) => {
                const sub = items.filter((e) => (e.group ?? "") === g);
                if (!g) return <div key="_top" className="dirGroup">{renderDir(sub)}</div>;
                if (COLLAPSED_GROUPS.has(g) && !q) {
                  return (
                    <details key={g} className="dirFold">
                      <summary>{g} ({sub.length} chapters)</summary>
                      {renderDir(sub)}
                    </details>
                  );
                }
                return <div key={g} className="dirGroup"><h3 className="dirSub">{g}</h3>{renderDir(sub)}</div>;
              })}
            </section>
          );
        })}
        {shown.length === 0 && <p>No tests match. <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Clear search</button></p>}
        <section><h2>Tools &amp; worksheets</h2><div className="dir">
          <Link href="/tools"><strong>Fraction Calculator &amp; Loan Amortization</strong><p>Fraction calculator and loan amortization schedule.</p><span className="tag">Tools</span></Link>
          <Link href="/worksheet"><strong>Printable Worksheet Generator</strong><p>Generate a worksheet, do it on paper, check the answer key.</p><span className="tag">Tools</span></Link>
          <Link href="/progress"><strong>Your Progress</strong><p>Scores stored only on this device.</p><span className="tag">Tools</span></Link>
        </div></section>
      </div>
    </div>
  </main>);
}
