"use client";
import { useMemo, useState } from "react";
import { CATALOG } from "@/lib/catalog";

export default function Home() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All");
  const cats = ["All", ...new Set(CATALOG.map((c) => c.category))];
  const shown = useMemo(() => CATALOG.filter((e) =>
    (cat === "All" || e.category === cat) &&
    (e.title + " " + e.desc).toLowerCase().includes(q.toLowerCase())), [q, cat]);
  return (<main className="wrap">
    <div className="masthead">
      <h1>Learn math with free tests and drills</h1>
      <p className="lede">Practice makes it stick. Work through unlimited fresh problems — algebra, geometry, calculus, fractions, SAT and TOEFL vocabulary, actuarial exams, MATHCOUNTS and the California DMV test — every one with hints and a worked solution. Pick a test, choose how many problems, start.</p>
      <div className="stats">
        <div><strong>{CATALOG.length}</strong><span>tests &amp; drills</span></div>
        <div><strong>10,000+</strong><span>words &amp; questions banked</span></div>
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
          return (<section key={c}><h2>{c}</h2><div className="dir">
            {items.map((e) => <a key={e.id} href={`/test/${e.id}`}><strong>{e.title}</strong><p>{e.desc}</p><span className="tag">{e.category}</span></a>)}
          </div></section>);
        })}
        {shown.length === 0 && <p>No tests match. <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Clear search</button></p>}
        <section><h2>Tools &amp; worksheets</h2><div className="dir">
          <a href="/tools"><strong>Fraction Calculator &amp; Loan Amortization</strong><p>Fraction calculator and loan amortization schedule.</p><span className="tag">Tools</span></a>
          <a href="/worksheet"><strong>Printable Worksheet Generator</strong><p>Generate a worksheet, do it on paper, check the answer key.</p><span className="tag">Tools</span></a>
          <a href="/progress"><strong>Your Progress</strong><p>Scores stored only on this device.</p><span className="tag">Tools</span></a>
        </div></section>
      </div>
    </div>
  </main>);
}
