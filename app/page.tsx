"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CATALOG, type Entry } from "@/lib/catalog";
import { loadResults, type Result } from "@/lib/progress";
import { dueItems, dueLabel, loadLearning, nextDue, LEVELS, type Skill } from "@/lib/learning";

/** A test's skill levels as a row of segments (one per skill practised). */
function LevelDots({ skills }: { skills: Skill[] }) {
  const counts = [4, 3, 2, 1].map((l) => [l, skills.filter((s) => s.level === l).length] as const).filter(([, n]) => n);
  const label = counts.map(([l, n]) => `${n} ${LEVELS[l].toLowerCase()}`).join(", ");
  const shown = [...skills].sort((a, b) => b.level - a.level).slice(0, 12);
  return (
    <span className="levelDots" role="img" aria-label={`Skills: ${label}`} title={`Skills: ${label}`}>
      {shown.map((s, i) => <i key={i} className={`lvl${s.level}`} />)}
    </span>
  );
}

const CAT_META: Record<string, { tone: string; icon: string }> = {
  "Grade 3": { tone: "tone-cobalt", icon: "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" },
  "Suites": { tone: "tone-violet", icon: "M12 2 2 7l10 5 10-5-10-5ZM2 17l10 5 10-5M2 12l10 5 10-5" },
  "MathDrills": { tone: "tone-teal", icon: "M4 6h16M4 12h16M4 18h10" },
  "Timed": { tone: "tone-amber", icon: "M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z" },
  "Vocabulary": { tone: "tone-rose", icon: "M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" },
  "Elementary": { tone: "tone-emerald", icon: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" },
  "Youngsters": { tone: "tone-emerald", icon: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" },
  "maths online": { tone: "tone-violet", icon: "M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" },
};

function SectionIcon({ category }: { category: string }) {
  const meta = CAT_META[category] ?? { tone: "tone-cobalt", icon: "M12 2v20M2 12h20" };
  return (
    <span className={`catIcon ${meta.tone}`} aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d={meta.icon} />
      </svg>
    </span>
  );
}

export default function Home() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [lastBy, setLastBy] = useState<Record<string, number>>({});
  const [skillsBy, setSkillsBy] = useState<Record<string, Skill[]>>({});
  const [review, setReview] = useState<{ due: number; queued: number; next?: number; practised: number } | null>(null);
  const [recent, setRecent] = useState<Result[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const rows = loadResults();
    const m: Record<string, number> = {};
    const seen = new Set<string>();
    const rec: Result[] = [];
    for (const r of rows) {
      const p = r.total ? Math.round((r.correct / r.total) * 100) : 0;
      if (m[r.suite] === undefined) m[r.suite] = p; // newest first: the last score
      if (!seen.has(r.suite) && rec.length < 3 && r.suite !== "worksheet" && r.suite !== "review" && r.suite !== "mixed-review") {
        seen.add(r.suite);
        rec.push(r);
      }
    }
    setLastBy(m);
    setRecent(rec);
    const ls = loadLearning(), sb: Record<string, Skill[]> = {};
    for (const sk of ls.skills) (sb[sk.t] ??= []).push(sk);
    setSkillsBy(sb);
    if (ls.items.length || ls.skills.length)
      setReview({ due: dueItems(ls, Date.now()).length, queued: ls.items.length, next: nextDue(ls), practised: ls.skills.filter((s) => s.level > 0).length });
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
  const countsByCat = useMemo(() => {
    const m: Record<string, number> = { All: CATALOG.length };
    for (const e of CATALOG) m[e.category] = (m[e.category] ?? 0) + 1;
    return m;
  }, []);

  const shown = useMemo(() => CATALOG.filter((e) =>
    (cat === "All" || e.category === cat) &&
    (e.title + " " + e.desc).toLowerCase().includes(q.toLowerCase())), [q, cat]);

  const renderDir = (items: Entry[]) => (
    <div className="dir">
      {items.map((e) => {
        const last = lastBy[e.id], sk = skillsBy[e.id];
        return (
          <Link key={e.id} href={`/test/${e.id}`}>
            <div className="dirTop">
              <strong>{e.title}</strong>
              <span className="dirRight">
                {sk?.length ? <LevelDots skills={sk} /> : last !== undefined && (
                  <span className="scoreMark" title="Last score">{last}%</span>
                )}
                <span className="dirArrow" aria-hidden="true">→</span>
              </span>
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
        <div className="homeHeadText">
          <h1>Free math tests &amp; drills</h1>
          <p className="lede">
            {CATALOG.length} interactive tests with fresh numbers, instant grading, and worked solutions — from Grade 3 to calculus and competition prep.
          </p>
        </div>
        <div className="homeSearch">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={searchRef}
            type="search"
            placeholder="Search fractions, calculus, DMV…"
            aria-label="Search tests"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q ? (
            <button type="button" className="homeClear" onClick={() => setQ("")} aria-label="Clear search">
              ✕
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </div>
      </div>

      <div className="catTabs" role="group" aria-label="Test categories">
        {cats.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>
            {c}
            {c !== "All" && <span className="catTabCount">{countsByCat[c]}</span>}
          </button>
        ))}
      </div>

      {review && !q && cat === "All" && (
        <div className="reviewStrip">
          <div>
            <strong>{review.due ? `${review.due} ${review.due === 1 ? "problem" : "problems"} due for review` : "Review"}</strong>
            <span className="muted small">
              {review.due ? " Missed problems, back to check they stuck."
                : review.next ? ` ${review.queued} waiting; the next comes back ${dueLabel(review.next)}.` : " Nothing waiting."}
            </span>
          </div>
          <div className="row">
            {review.due > 0 && <Link className="btn primary" href="/review">Review now</Link>}
            {review.practised >= 2 && <Link className="btn" href="/review?mode=mixed">Mixed review</Link>}
          </div>
        </div>
      )}

      {recent.length > 0 && !q && cat === "All" && (
        <div className="recentRow" aria-label="Recent tests">
          <span className="recentLabel">Continue:</span>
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
        <p className="muted small" style={{ marginTop: "-.6rem", marginBottom: "1rem" }}>
          {shown.length} {shown.length === 1 ? "result" : "results"} for “{q}” · <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Clear</button>
        </p>
      )}

      {cats.filter((c) => c !== "All").map((c) => {
        const items = shown.filter((e) => e.category === c);
        if (!items.length) return null;
        return (
          <section key={c} className="catSection">
            <div className="catHeader">
              <div className="catHeaderLeft">
                <SectionIcon category={c} />
                <h2>{c}</h2>
              </div>
              <span className="catSub">{items.length} {items.length === 1 ? "test" : "tests"}</span>
            </div>
            {renderDir(items)}
          </section>
        );
      })}

      {shown.length === 0 && (
        <p className="muted">No tests match. <button className="link" onClick={() => { setQ(""); setCat("All"); }}>Show all tests</button></p>
      )}

      {!q && cat === "All" && (
        <section className="catSection">
          <div className="catHeader">
            <div className="catHeaderLeft">
              <span className="catIcon tone-teal" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="16" height="20" x="4" y="2" rx="2" /><line x1="8" x2="16" y1="6" y2="6" /><line x1="8" x2="16" y1="14" y2="14" /><line x1="8" x2="12" y1="18" y2="18" />
                </svg>
              </span>
              <h2>Tools &amp; worksheets</h2>
            </div>
            <span className="catSub">2 tools</span>
          </div>
          <div className="dir">
            <Link href="/tools">
              <div className="dirTop">
                <strong>Fraction Calculator &amp; Loan Amortization</strong>
                <span className="dirArrow" aria-hidden="true">→</span>
              </div>
              <p>Step-by-step fraction arithmetic and monthly loan amortization schedules.</p>
            </Link>
            <Link href="/worksheet">
              <div className="dirTop">
                <strong>Printable Worksheet Generator</strong>
                <span className="dirArrow" aria-hidden="true">→</span>
              </div>
              <p>Reproducible arithmetic sheets to solve online or print with an answer key.</p>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
