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
    <h1>Learn math with free tests and drills</h1>
    <p className="lede">Practice makes it stick. Work through unlimited fresh problems — algebra, geometry, calculus, fractions, SAT and TOEFL vocabulary, actuarial exams, MATHCOUNTS and the California DMV test — every one with hints and a worked solution. Pick a test, choose how many problems, start.</p>
    <div className="searchRow">
      <input type="search" placeholder="Search tests — try “fraction”, “calculus”, “vocabulary”…" aria-label="Search tests" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
    <div className="chips" role="group" aria-label="Filter by category">
      {cats.map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
    </div>
    <p className="count">{shown.length} test{shown.length === 1 ? "" : "s"}{cat !== "All" ? ` in ${cat}` : ""}{q ? ` matching “${q}”` : ""}</p>
    {cats.filter((c) => c !== "All").map((c) => {
      const items = shown.filter((e) => e.category === c);
      if (!items.length) return null;
      return (<section key={c}><h2>{c}</h2><div className="dir">
        {items.map((e) => <a key={e.id} href={`/test/${e.id}`}><strong>{e.title}</strong><span>{e.desc}</span></a>)}
      </div></section>);
    })}
    {shown.length === 0 && <p>No tests match. <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Clear search</button></p>}
    <section><h2>Tools &amp; worksheets</h2><div className="dir">
      <a href="/tools"><strong>Fraction Calculator &amp; Loan Amortization</strong><span>Fraction calculator and loan amortization schedule.</span></a>
      <a href="/worksheet"><strong>Printable Worksheet Generator</strong><span>Generate a worksheet, do it on paper, check the answer key.</span></a>
      <a href="/progress"><strong>Your Progress</strong><span>Scores stored only on this device.</span></a>
    </div></section>
  </main>);
}
