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
      if (!seen.has(r.suite) && rec.length < 4 && r.suite !== "worksheet") {
        seen.add(r.suite);
        rec.push(r);
      }
    }
    setBestBy(m);
    setRecent(rec);
  }, []);

  // Press "/" to jump straight to search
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
  const countsByCat = useMemo(() => {
    const m: Record<string, number> = { All: CATALOG.length };
    for (const e of CATALOG) m[e.category] = (m[e.category] ?? 0) + 1;
    return m;
  }, []);

  const shown = useMemo(() => CATALOG.filter((e) =>
    (cat === "All" || e.category === cat) &&
    (e.title + " " + e.desc + " " + (e.group ?? "")).toLowerCase().includes(q.toLowerCase())), [q, cat]);

  const renderDir = (items: Entry[], featuredId?: string) => (
    <div className="dir">
      {items.map((e) => {
        const best = bestBy[e.id];
        const tagClass = best === undefined ? "" : best >= 80 ? " mastered" : " attempted";
        const tagLabel = best === undefined ? e.category : best >= 80 ? `✓ ${best}%` : `Best ${best}%`;
        return (
          <Link key={e.id} href={`/test/${e.id}`} className={e.id === featuredId ? "featuredCard" : undefined}>
            <div className="dirTop">
              <strong>{e.title}</strong>
              <span className={`tag${tagClass}`}>{tagLabel}</span>
            </div>
            <p>{e.desc}</p>
          </Link>
        );
      })}
    </div>
  );

  return (
    <main className="wrap">
      <section className="hero">
        <div className="heroInner">
          <span className="heroEyebrow">Interactive Math &amp; Test Studio</span>
          <h1>Learn math with free tests and drills</h1>
          <p className="lede">
            Thousands of original problems — from third-grade fractions and bar models through algebra, calculus, MATHCOUNTS and actuarial exams — each with fresh numbers, instant grading, and worked solutions.
          </p>
          <div className="heroSearch">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              placeholder="Search tests — fractions, calculus, vocabulary, DMV…"
              aria-label="Search tests"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q ? (
              <button type="button" className="heroClear" onClick={() => setQ("")} aria-label="Clear search">
                ✕
              </button>
            ) : (
              <kbd className="heroKbd" aria-hidden="true">/</kbd>
            )}
          </div>
          <div className="stats">
            <div><strong>{CATALOG.length}</strong><span>tests &amp; drills</span></div>
            <div><strong>6,000+</strong><span>problem templates</span></div>
            <div><strong>10,000+</strong><span>words &amp; questions</span></div>
            <div><strong>100%</strong><span>free, no account</span></div>
          </div>
        </div>
      </section>

      {recent.length > 0 && !q && cat === "All" && (
        <section className="recentStrip" aria-label="Recent tests">
          <div className="recentHead">
            <h2>Jump back in</h2>
            <Link href="/progress">View all progress →</Link>
          </div>
          <div className="recentGrid">
            {recent.map((r, i) => {
              const pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
              return (
                <Link key={`${r.suite}-${i}`} href={`/test/${r.suite}`} className="recentCard">
                  <div>
                    <strong>{r.title}</strong>
                    <small>{r.kind || `${r.total} problems`}</small>
                  </div>
                  <span className={`pill ${pct >= 80 ? "good" : pct >= 60 ? "amber" : "bad"}`}>{pct}%</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="homeGrid">
        <aside className="rail" aria-label="Test categories">
          <h3>Browse</h3>
          {cats.map((c) => (
            <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>
              <span>{c}</span>
              <span className="railCount">{countsByCat[c]}</span>
            </button>
          ))}
        </aside>

        <div>
          <div className="dirToolbar">
            <p className="count">
              Showing <strong>{shown.length}</strong> test{shown.length === 1 ? "" : "s"}
              {cat !== "All" ? ` in ${cat}` : ""}
              {q ? ` matching “${q}”` : ""}
            </p>
            {(q || cat !== "All") && (
              <button className="link small" onClick={() => { setQ(""); setCat("All"); }}>Reset filters</button>
            )}
          </div>

          {cats.filter((c) => c !== "All").map((c) => {
            const items = shown.filter((e) => e.category === c);
            if (!items.length) return null;
            const hasGroups = items.some((e) => e.group);
            if (!hasGroups) {
              return (
                <section key={c}>
                  <div className="catHeader">
                    <h2>{c}</h2>
                    <span>{items.length} {items.length === 1 ? "test" : "tests"}</span>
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
                  <span>{items.length} chapters &amp; review</span>
                </div>
                {groups.map((g) => {
                  const sub = items.filter((e) => (e.group ?? "") === g);
                  if (!g) return <div key="_top" className="dirGroup">{renderDir(sub, "grade3-review")}</div>;
                  if (COLLAPSED_GROUPS.has(g) && !q) {
                    return (
                      <details key={g} className="dirFold">
                        <summary>{g} — {sub.length} chapters</summary>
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
            <div className="card">
              <p style={{ marginTop: 0 }}>No tests match your search.</p>
              <button className="primary" onClick={() => { setQ(""); setCat("All"); }}>Show all tests</button>
            </div>
          )}

          <section>
            <div className="catHeader">
              <h2>Tools &amp; worksheets</h2>
              <span>3 utilities</span>
            </div>
            <div className="dir">
              <Link href="/tools">
                <div className="dirTop"><strong>Fraction Calculator &amp; Loan Amortization</strong><span className="tag">Tools</span></div>
                <p>Step-by-step fraction arithmetic and full monthly/yearly loan amortization schedules.</p>
              </Link>
              <Link href="/worksheet">
                <div className="dirTop"><strong>Printable Worksheet Generator</strong><span className="tag">Tools</span></div>
                <p>Generate reproducible arithmetic sheets to solve online or print with an answer key.</p>
              </Link>
              <Link href="/progress">
                <div className="dirTop"><strong>Your Progress</strong><span className="tag">Tools</span></div>
                <p>Review scores, mastery badges, and export or import your local browser history.</p>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
