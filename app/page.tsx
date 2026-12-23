"use client";
// Home: pick a level ("What are you studying?"), then a test from a compact
// list grouped by subject (lib/levels.ts). Search looks across every level.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import { CATALOG, type Entry } from "@/lib/catalog";
import { LEVELS as STAGES, levelCount, levelOf, type Level } from "@/lib/levels";
import { loadResults, type Result } from "@/lib/progress";
import { dueItems, dueLabel, loadLearning, nextDue, LEVELS, type Skill } from "@/lib/learning";
import { PLAY } from "@/lib/features";
import { TRACKS, loadPlay } from "@/lib/play";
import { loadKid, questOf, questsOfLevel, type KidStore } from "@/lib/kid";
import { StickerBadge, StickerBook, kidStyle } from "@/components/kid/Kid";
import "./kid.css";
import { useT } from "@/lib/lang";

const BY_ID = new Map(CATALOG.map((e) => [e.id, e]));
const LEVEL_KEY = "saab-level";

/** A test's skill levels as a row of segments (one per skill practiced). */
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

export default function Home() {
  const { t } = useT();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("grade3");
  const [lastBy, setLastBy] = useState<Record<string, number>>({});
  const [skillsBy, setSkillsBy] = useState<Record<string, Skill[]>>({});
  const [recent, setRecent] = useState<Result[]>([]);
  const [review, setReview] = useState<{ due: number; queued: number; next?: number; practiced: number } | null>(null);
  const [playOn, setPlayOn] = useState(false); // the Grade 3 daily practice (/play), unless turned off on this device
  const [kid, setKid] = useState<KidStore | null>(null); // the playful look of the Elementary tests, unless turned off on this device
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const rows = loadResults();
    setPlayOn(PLAY && !loadPlay().off);
    const ks = loadKid(); setKid(ks.off ? null : ks);
    // The level shown: a /?level= link, else the one picked last in this browser, else the level
    // of the most recent test taken here (a calculus student isn't sent to Grade 3), else Grade 3.
    const want = new URLSearchParams(window.location.search).get("level")
      ?? (() => { try { return localStorage.getItem(LEVEL_KEY); } catch { return null; } })()
      ?? rows.map((r) => levelOf.get(r.suite)).find(Boolean);
    if (want && STAGES.some((l) => l.id === want)) setStage(want);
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
      setReview({ due: dueItems(ls, Date.now()).length, queued: ls.items.length, next: nextDue(ls), practiced: ls.skills.filter((s) => s.level > 0).length });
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

  // Phones show the levels as one scrolling row: keep the chosen one in view (sideways only).
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.levelTiles [aria-pressed="true"]'), row = el?.parentElement;
    if (!el || !row || row.scrollWidth <= row.clientWidth) return;
    const r = el.getBoundingClientRect(), box = row.getBoundingClientRect();
    if (r.left < box.left || r.right > box.right) row.scrollLeft += r.left - box.left - 16;
  }, [stage]);

  const pick = (id: string) => {
    setStage(id);
    try { localStorage.setItem(LEVEL_KEY, id); } catch { /* storage blocked */ }
    // Remembered in this browser; the address bar stays clean (/?level=… links still work).
  };

  const query = q.trim().toLowerCase();
  const matches = useMemo(() => (query ? new Set(CATALOG.filter((e) => `${e.title} ${e.desc}`.toLowerCase().includes(query)).map((e) => e.id)) : null), [query]);
  const current = STAGES.find((l) => l.id === stage) ?? STAGES[0];

  const row = (e: Entry) => {
    const last = lastBy[e.id], sk = skillsBy[e.id];
    const quest = kid ? questOf(e.id) : undefined;
    return (
      <li key={e.id}>
        <Link href={`/test/${e.id}`} className={`testRow${quest ? " kdRow" : ""}`} style={quest ? kidStyle(quest) : undefined}>
          {quest && <StickerBadge quest={quest} tier={kid?.stickers[e.id]?.tier ?? 0} size={52} />}
          <span className="testRowMain">
            {quest && <span className="kdRowPlace">{t(quest.name)}</span>}
            <strong>{t(e.title)}</strong>
            <span className="testRowDesc">{t(e.desc)}</span>
          </span>
          <span className="testRowMeta">
            {sk?.length ? <LevelDots skills={sk} /> : last !== undefined && <span className="scoreMark" title="Last score">{last}%</span>}
          </span>
          <span className="testRowArrow" aria-hidden="true">→</span>
        </Link>
      </li>
    );
  };
  const groups = (l: Level, only?: Set<string> | null) => l.groups.map((g) => {
    const items = g.ids.filter((id) => !only || only.has(id)).map((id) => BY_ID.get(id)!).filter(Boolean);
    if (!items.length) return null;
    return (
      <div key={g.name} className="testGroup">
        <h3>{t(g.name)}</h3>
        <ul className="testList">{items.map(row)}</ul>
      </div>
    );
  });

  return (
    <main className="wrap home">
      <section className="homeHero">
        <div>
          <h1>{t("Free math practice")}</h1>
          <p className="lede">{t("Fresh problems every time, instant feedback and a worked solution for each one. No account needed.")}</p>
        </div>
        <div className="homeSearch">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input ref={searchRef} type="search" placeholder={t("Search {n} tests", { n: CATALOG.length })} aria-label={t("Search tests")} value={q} onChange={(e) => setQ(e.target.value)} />
          {q ? <button type="button" className="homeClear" onClick={() => setQ("")} aria-label="Clear search">✕</button> : <kbd aria-hidden="true">/</kbd>}
        </div>
      </section>

      {/* The review strip always offers something to do, or isn't shown. */}
      {review && !query && (review.due > 0 || review.queued > 0 || review.practiced >= 2) && (
        <div className="reviewStrip">
          <div>
            <strong>{review.due ? (review.due === 1 ? t("One problem due for review") : t("{n} problems due for review", { n: review.due }))
              : review.next ? `${t("Next review:")} ${t(dueLabel(review.next))}` : t("Nothing due — try a mixed review")}</strong>
            <span className="muted small">
              {" "}{review.due ? t("Missed problems, back to check they stuck.")
                : review.next ? (review.queued === 1 ? t("One missed problem is waiting.") : t("{n} missed problems are waiting.", { n: review.queued }))
                : t("Problems from your topics, mixed together — harder than one topic at a time, which is what makes it stick.")}
              {review.practiced < 2 ? ` ${t("Practice 2 topics to unlock mixed review.")}` : ""}
            </span>
          </div>
          <div className="row">
            {review.due > 0 ? <Link className="btn primary" href="/review">{t("Review now")}</Link>
              : review.next ? <Link className="btn" href="/review">{t("See what's coming")}</Link> : null}
            {review.practiced >= 2 && <Link className={review.due > 0 || review.next ? "btn" : "btn primary"} href="/review?mode=mixed">{t("Mixed review")}</Link>}
          </div>
        </div>
      )}

      {recent.length > 0 && !query && (
        <div className="recentRow" aria-label="Recent tests">
          <span className="recentLabel">{t("Continue:")}</span>
          {recent.map((r, i) => {
            const pct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
            return (
              <Link key={`${r.suite}-${i}`} href={`/test/${r.suite}`} className="recentChip">
                {t(r.title)}
                {r.partial ? <em className="muted">{t("unfinished")}</em> : <em className={pct >= 80 ? "good" : pct >= 60 ? "amber" : "bad"}>{pct}%</em>}
              </Link>
            );
          })}
        </div>
      )}

      {matches ? (
        <section aria-live="polite">
          <p className="muted small">
            {matches.size} {matches.size === 1 ? "test matches" : "tests match"} “{q.trim()}” · <button className="link" onClick={() => setQ("")}>Clear search</button>
          </p>
          {STAGES.map((l) => {
            const gs = groups(l, matches);
            if (!gs.some(Boolean)) return null;
            return <div key={l.id} className="levelPanel"><h2>{l.name}</h2>{gs}</div>;
          })}
        </section>
      ) : (
        <>
          <h2 className="homeQ">{t("What are you studying?")}</h2>
          <div className="levelTiles" role="group" aria-label={t("Level")}>
            {STAGES.map((l) => (
              <button key={l.id} type="button" className="levelTile" aria-pressed={l.id === current.id} onClick={() => pick(l.id)}>
                <strong>{t(l.name)}</strong>
                <span className="levelTileBlurb">{t(l.blurb)}</span>
                <span className="levelTileCount">{t("{n} tests", { n: levelCount(l) })}</span>
              </button>
            ))}
          </div>
          <section className="levelPanel" aria-label={t(current.name)}>
            <h2>{t(current.name)}</h2>
            {playOn && TRACKS.some((t) => t.id === current.id) && (
              <div className="reviewStrip">
                <div><strong>{t("Daily practice.")}</strong><span className="muted small"> {t("One button: about ten problems picked for you, with hints, stars and a review of what was missed.")}</span></div>
                <div className="row"><Link className="btn primary" href={`/play?track=${current.id}`}>{t("Start today’s practice")}</Link></div>
              </div>
            )}
            {kid && questsOfLevel(current.id).length > 0 && questOf(questsOfLevel(current.id)[0].id) && <div id="stickers"><StickerBook level={current.id} /></div>}
            {groups(current)}
          </section>
        </>
      )}

      <section className="homeTools">
        <h2>{t("Tools")}</h2>
        <div className="toolLinks">
          <Link href="/worksheet"><strong>{t("Printable worksheets")}</strong><span>{t("Arithmetic sheets with an answer key")}</span></Link>
          <Link href="/tools"><strong>{t("Fraction calculator")}</strong><span>{t("Step-by-step fraction arithmetic")}</span></Link>
          <Link href="/tools"><strong>{t("Loan amortization")}</strong><span>{t("Monthly payment schedules")}</span></Link>
        </div>
      </section>
    </main>
  );
}
