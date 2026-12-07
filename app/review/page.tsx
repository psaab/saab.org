"use client";
// Review: the spaced queue of missed problems (lib/learning.ts) and mixed
// review across the skills already practiced. Everything is local to this
// browser; problems are regenerated from the tests (lib/review-gen.ts).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Runner from "@/components/Runner";
import { TESTS } from "@/lib/registry";
import { CATALOG } from "@/lib/catalog";
import { dueItems, dueLabel, loadLearning, nextDue, pickSession, skillName, SESSION_MAX, PER_SKILL, type Store } from "@/lib/learning";
import { mixedProblems, reviewProblems } from "@/lib/review-gen";

const CATEGORY = new Map(CATALOG.map((e) => [e.id, e.category]));

export default function ReviewPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [mode, setMode] = useState<"due" | "mixed">("due");
  // Loaded on arrival and on switching tabs only: reloading when a session
  // ends would swap the page out from under the results.
  useEffect(() => {
    setStore(loadLearning());
    if (new URLSearchParams(window.location.search).get("mode") === "mixed") setMode("mixed");
  }, []);

  const practiced = useMemo(() => (store?.skills ?? []).filter((s) => s.level > 0 && TESTS[s.t] && !TESTS[s.t].timed), [store]);
  const cats = useMemo(() => [...new Set(practiced.map((s) => CATEGORY.get(s.t) ?? "Other"))], [practiced]);
  if (!store) return <main className="wrap wrapNarrow"><h1>Review</h1></main>;

  const due = dueItems(store, Date.now()), next = nextDue(store);
  const switchTo = (m: "due" | "mixed") => {
    setMode(m); setStore(loadLearning());
    const url = new URL(window.location.href);
    url.search = m === "mixed" ? "?mode=mixed" : "";
    window.history.replaceState(null, "", url);
  };
  const tabs = (
    <div className="segmented reviewTabs" role="group" aria-label="Kind of review">
      <button aria-pressed={mode === "due"} onClick={() => switchTo("due")}>Due for review{due.length ? ` (${due.length})` : ""}</button>
      <button aria-pressed={mode === "mixed"} onClick={() => switchTo("mixed")}>Mixed review</button>
    </div>
  );

  if (mode === "due") {
    if (!due.length) return (
      <main className="wrap wrapNarrow">
        <Link href="/" className="crumb">← All tests</Link>
        <h1>Review</h1>
        {tabs}
        <div className="card">
          {store.items.length ? (
            <p style={{ marginTop: 0 }}>Nothing is due right now. The next {store.items.length === 1 ? "problem comes" : `of ${store.items.length} problems comes`} back {dueLabel(next!)}.</p>
          ) : (
            <p style={{ marginTop: 0 }}>No problems to review yet. Problems you miss in a test come back here the next day, then after 3, 7, 16 and 35 days, until you have got them right at every step.</p>
          )}
          {practiced.length >= 2
            ? <button className="primary" onClick={() => switchTo("mixed")}>Try a mixed review</button>
            : <Link className="btn primary" href="/">Take a test</Link>}
        </div>
      </main>
    );
    const groups = new Map<string, number>();
    for (const it of due) groups.set(skillName(it), (groups.get(skillName(it)) ?? 0) + 1);
    return (
      <Runner
        key="due" id="review" title="Review" track="review" shareable={false}
        counts={[5, 10, SESSION_MAX]}
        intro={`Problems you missed, brought back to see what stuck. The first time it's the same problem; after that, the same kind of problem with new numbers. A right answer moves it to a longer gap (1, 3, 7, 16, then 35 days); a miss brings it back tomorrow. At most ${PER_SKILL} of one skill per session, mixed together.`}
        setupExtra={<>
          {tabs}
          <div className="card dueList">
            <h3>{due.length} {due.length === 1 ? "problem" : "problems"} due</h3>
            <ul>
              {[...groups].slice(0, 8).map(([name, k]) => <li key={name}><span>{name}</span><span className="muted">{k}</span></li>)}
              {groups.size > 8 && <li className="muted">and {groups.size - 8} more skills</li>}
            </ul>
          </div>
        </>}
        gen={async (_seed, n) => reviewProblems(pickSession(dueItems(loadLearning(), Date.now()), n), TESTS)}
      />
    );
  }

  if (practiced.length < 2) return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">← All tests</Link>
      <h1>Mixed review</h1>
      {tabs}
      <div className="card">
        <p style={{ marginTop: 0 }}>A mixed review draws problems from several skills you have practiced, mixed together. That is how a skill becomes <strong>Mastered</strong>. Practice at least two skills first (two topics, or two lessons of a topic).</p>
        <Link className="btn primary" href="/">Take a test</Link>
      </div>
    </main>
  );
  const scopes = ["Everything I have practiced", ...cats];
  return (
    <Runner
      key="mixed" id="mixed-review" title="Mixed review" track="mixed" shareable={false}
      counts={[6, 10, 16]}
      options={cats.length > 1 ? [{ label: "From", choices: scopes }] : []}
      intro="Two problems from each of several skills you have practiced, mixed together: skills still to master first, then mastered ones to check they stuck. Right answers here count toward Mastered (3, on at least 2 days, once a skill is Proficient); missing all of a skill's problems moves it down a level."
      setupExtra={tabs}
      gen={async (seed, n, o) => {
        const scope = o[0] ? scopes[o[0]] : undefined;
        const skills = loadLearning().skills.filter((s) => s.level > 0 && (!scope || (CATEGORY.get(s.t) ?? "Other") === scope));
        return mixedProblems(skills, seed, n, TESTS);
      }}
    />
  );
}
