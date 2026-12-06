"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CATALOG, type Entry } from "@/lib/catalog";
import { loadResults, type Result } from "@/lib/progress";

const COLLAPSED_GROUPS = new Set(["Book A (2015/2018 edition)"]);

export default function Home() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [bestBy, setBestBy] = useState<Record<string, number>>({});
  const [recent, setRecent] = useState<Result[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const rows = loadResults();
    const m: Record<string, number> = {};
    const seen = new Set<string>();
    const rec: Result[] = [];
    for (const r of rows) {
      const p = r.total ? Math.round((r.correct / r.total) * 100) : 0;
      if (m[r.suite] === undefined || p > m[r.suite]) m[r.suite] = p;
      if (!seen.has(r.suite) && rec.length < 3 && r.suite !== "worksheet") {
        seen.add(r.suite);
        rec.push(r);
      }
    }
    setBestBy(m);
    setRecent(rec);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cats = useMemo(() => ["All", ...new Set(CATALOG.map((c) => c.category))], []);
  const shown = useMemo(() => CATALOG.filter((e) =>
    (cat === "All" || e.category === cat) &&
    (e.title + " " + e.desc + " " + (e.group ?? "")).toLowerCase().includes(q.toLowerCase())), [q, cat]);

  const renderDir = (items: Entry[]) => (
    <div className="dir">
      {items.map((e) => {
        const best = bestBy[e.id];
        return (
          <Link key={e.id} href={`/test/${e.id}`}>
            <div className="dirTop">
              <strong>{e.title}</strong>
              {best !== undefined && (
                <span className={`scoreMark${best >= 80 ? " mastered" : ""}`}>
                  {best >= 80 ? `✓ ${best}%` : `${best}%`}
                </span>
              )}
            </div>
            <p>{e.desc}</p>
          </Link>
        );
      })}
    </div>
  );

  return (
    <main className="wrap">
      <div className="homeHead">
        <h1>Free math tests &amp; drills</h1>
        <p className="lede">
          {CATALOG.length} tests with fresh numbers, instant grading, and worked solutions — from Grade 3 through calculus, MATHCOUNTS, vocabulary, and actuarial exams.
        </p>
        <div className="homeSearch">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={searchRef}
            type="search"
            placeholder="Search tests — fractions, calculus, DMV…"
            aria-label="Search tests"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button type="button" className="homeClear" onClick={() => setQ("")} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="catTabs" role="group" aria-label="Test categories">
        {cats.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>

      {recent.length > 0 && !q && cat === "All" && (
        <div className="recentRow" aria-label="Recent tests">
          <span className="recentLabel">Recent:</span>
          {recent.map((r, i) => {
            const pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
            return (
              <Link key={`${r.suite}-${i}`} href={`/test/${r.suite}`} className="recentChip">
                {r.title}
                <em className={pct >= 80 ? "good" : pct >= 60 ? "amber" : "bad"}>{pct}%</em>
              </Link>
            );
          })}
        </div>
      )}

      {q && (
        <p className="muted small" style={{ marginTop: "-.5rem", marginBottom: "1rem" }}>
          {shown.length} {shown.length === 1 ? "result" : "results"} for “{q}” · <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Clear</button>
        </p>
      )}

      {cats.filter((c) => c !== "All").map((c) => {
        const items = shown.filter((e) => e.category === c);
        if (!items.length) return null;
        const hasGroups = items.some((e) => e.group);
        if (!hasGroups) {
          return (
            <section key={c}>
              <div className="catHeader">
                <h2>{c}</h2>
                <span>{items.length}</span>
              </div>
              {renderDir(items)}
            </section>
          );
        }
        const groups = [...new Set(items.map((e) => e.group ?? ""))];
        return (
          <section key={c}>
            <div className="catHeader">
              <h2>{c}</h2>
              <span>{items.length}</span>
            </div>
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
              return (
                <div key={g} className="dirGroup">
                  <h3 className="dirSub">{g}</h3>
                  {renderDir(sub)}
                </div>
              );
            })}
          </section>
        );
      })}

      {shown.length === 0 && (
        <p className="muted">No tests match. <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Show all tests</button></p>
      )}

      {!q && cat === "All" && (
        <section>
          <div className="catHeader"><h2>Tools &amp; worksheets</h2></div>
          <div className="dir">
            <Link href="/tools">
              <div className="dirTop"><strong>Fraction Calculator &amp; Loan Amortization</strong></div>
              <p>Step-by-step fraction arithmetic and monthly loan amortization schedules.</p>
            </Link>
            <Link href="/worksheet">
              <div className="dirTop"><strong>Printable Worksheet Generator</strong></div>
              <p>Reproducible arithmetic sheets to solve online or print with an answer key.</p>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
