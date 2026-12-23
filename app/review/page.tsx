"use client";
// Review: the spaced queue of missed problems (lib/learning.ts) and mixed
// review across the skills already practiced. Everything is local to this
// browser; problems are regenerated from the tests (lib/review-gen.ts).
import { useEffect, useMemo, useState } from "react";
import Link from "@/components/Link";
import Runner from "@/components/Runner";
import { TESTS } from "@/lib/registry";
import { CATALOG } from "@/lib/catalog";
import ConfidenceSetting from "@/components/ConfidenceSetting";
import { didntKnow, loadConf, loadConfidenceOn, sureMisses } from "@/lib/confidence";
import { freshVersion } from "@/lib/retry";
import { itemKey, dueItems, dueLabel, loadExamDate, loadExamDay, loadLearning, nextDue, pickSession, saveExamDate, SESSION_MAX, PER_SKILL, type Item, type Store } from "@/lib/learning";
import { mixedProblems, reviewProblems } from "@/lib/review-gen";
import { useT, type T } from "@/lib/lang";

const CATEGORY = new Map(CATALOG.map((e) => [e.id, e.category]));

/** The locale for dates: the page's language, with the digits 0–9 in Arabic. */
const localeOf = (lang: T["lang"]) => (lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang);
/** skillName (lib/learning.ts) in the page's language. */
const skillT = (t: T["t"], s: { title: string; label: string }) => (s.label ? `${t(s.title)} · ${t(s.label)}` : t(s.title));
/** dueLabel (lib/learning.ts) in the page's language. */
function dueT(t: T["t"], lang: T["lang"], due: number, now = Date.now()) {
  if (lang === "en") return dueLabel(due, now);
  const days = Math.round((new Date(due).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? t("later today") : days === 1 ? t("tomorrow") : t("in {n} days ({date})", { n: days, date: new Date(due).toLocaleDateString(localeOf(lang)) });
}

/** The queue by the day items come due: [label, count, skills] for the next few days. */
function upcoming(store: Store, t: T["t"], lang: T["lang"], now = Date.now(), days = 5): [string, number, string][] {
  const by = new Map<string, { t: number; items: Item[] }>();
  for (const it of [...store.items].sort((a, b) => a.due - b.due)) {
    const k = new Date(it.due).toDateString(), g = by.get(k) ?? { t: it.due, items: [] };
    g.items.push(it); by.set(k, g);
  }
  return [...by.values()].slice(0, days).map((g) => {
    const names = [...new Set(g.items.map((it) => skillT(t, it)))];
    const label = dueT(t, lang, g.t, now);
    return [label.charAt(0).toUpperCase() + label.slice(1), g.items.length, names.length > 2 ? t("{names} and {n} more", { names: names.slice(0, 2).join(", "), n: names.length - 2 }) : names.slice(0, 2).join(", ")];
  });
}

/** An optional exam date (P2-3): the review ladder is squeezed to fit before it. */
function ExamDate({ onChange }: { onChange: () => void }) {
  const { t, tx, lang } = useT();
  const [day, setDay] = useState(""), [open, setOpen] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { setDay(loadExamDay()); }, []);
  const today = new Date(), min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const active = !!loadExamDate();
  const set = (d: string) => {
    if (!saveExamDate(d)) { setMsg(t("Could not save to browser storage.")); return; }
    setDay(d); setMsg(d ? t("Saved. Reviews now fit before that date.") : t("Cleared. Reviews follow the usual 1, 3, 7, 16, 35-day gaps.")); onChange();
  };
  if (!open && !active) return (
    <p className="muted small examDateLine">{tx("Studying for a test? {link} and reviews fit before it.", { link: <button type="button" className="link" onClick={() => setOpen(true)}>{t("Set your exam date")}</button> })}</p>
  );
  return (
    <div className="card examDate">
      <label className="examDateRow">
        <span><strong>{t("Exam date")}</strong> <span className="muted small">{t("— reviews fit before your exam date")}</span></span>
        <input type="date" value={day} min={min} onChange={(e) => { if (e.target.value) set(e.target.value); }} />
      </label>
      <p className="muted small" style={{ margin: ".35rem 0 0" }}>
        {active ? t("The gaps between reviews shrink so every missed problem comes back at least once more before {date}.", { date: new Date(loadExamDate()!).toLocaleDateString(localeOf(lang), { weekday: "short", month: "short", day: "numeric" }) })
          : day ? t("That date has passed, so the usual gaps apply.") : t("Pick the day of your test.")}{" "}
        {day && <button type="button" className="link" onClick={() => set("")}>{t("Clear the date")}</button>}
      </p>
      {msg && <p role="status" className="small ok" style={{ margin: ".35rem 0 0" }}>{msg}</p>}
    </div>
  );
}

export default function ReviewPage() {
  const { t, tx, lang } = useT();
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
  if (!store) return <main className="wrap wrapNarrow"><h1>{t("Review")}</h1></main>;

  const due = dueItems(store, Date.now()), next = nextDue(store);
  const switchTo = (m: "due" | "mixed") => {
    setMode(m); setStore(loadLearning());
    const url = new URL(window.location.href);
    url.search = m === "mixed" ? "?mode=mixed" : "";
    window.history.replaceState(null, "", url);
  };
  const tabs = (
    <div className="segmented reviewTabs" role="group" aria-label={t("Kind of review")}>
      <button aria-pressed={mode === "due"} onClick={() => switchTo("due")}>{due.length ? t("Due for review ({n})", { n: due.length }) : t("Due for review")}</button>
      <button aria-pressed={mode === "mixed"} onClick={() => switchTo("mixed")}>{t("Mixed review")}</button>
    </div>
  );

  if (mode === "due") {
    if (!due.length) return (
      <main className="wrap wrapNarrow">
        <Link href="/" className="crumb">{t("← All tests")}</Link>
        <h1>{t("Review")}</h1>
        {tabs}
        <ExamDate onChange={() => setStore(loadLearning())} />
        <div className="card">
          {store.items.length ? (<>
            <p style={{ marginTop: 0 }}>{store.items.length === 1
              ? t("Nothing is due right now. The next problem comes back {when}.", { when: dueT(t, lang, next!) })
              : t("Nothing is due right now. The next of {n} problems comes back {when}.", { n: store.items.length, when: dueT(t, lang, next!) })}</p>
            {/* What's coming, by day: a preview, not an empty queue. */}
            <div className="dueList">
              <h3>{t("Coming up")}</h3>
              <ul>
                {upcoming(store, t, lang).map(([day, n, names]) => (
                  <li key={day}><span>{day}<span className="muted small"> · {names}</span></span><span className="muted">{n}</span></li>
                ))}
              </ul>
            </div>
          </>) : (
            <p style={{ marginTop: 0 }}>{t("No problems to review yet. Problems you miss in a test come back here the next day, then after 3, 7, 16 and 35 days, until you have got them right at every step.")}</p>
          )}
          {practiced.length >= 2
            ? <button className="primary" onClick={() => switchTo("mixed")}>{t("Try a mixed review")}</button>
            : <><p className="muted small">{t("Practice 2 topics to unlock mixed review.")}</p><Link className="btn primary" href="/">{t("Take a test")}</Link></>}
        </div>
      </main>
    );
    const groups = new Map<string, number>();
    for (const it of due) groups.set(skillT(t, it), (groups.get(skillT(t, it)) ?? 0) + 1);
    return (
      <Runner
        key="due" id="review" title="Review" track="review" shareable={false}
        counts={[5, 10, SESSION_MAX]}
        intro={<>{t("Problems you missed, brought back to see what stuck. The first time it's the same problem; after that, the same kind of problem with new numbers. A right answer moves it to a longer gap (1, 3, 7, 16, then 35 days); a miss brings it back tomorrow. At most {n} of one skill per session, mixed together.", { n: PER_SKILL })}</>}
        setupExtra={<>
          {tabs}
          <ExamDate onChange={() => setStore(loadLearning())} />
          <ConfidenceSetting />
          <div className="card dueList">
            <h3>{due.length === 1 ? t("1 problem due") : t("{n} problems due", { n: due.length })}</h3>
            <ul>
              {[...groups].slice(0, 8).map(([name, k]) => <li key={name}><span>{name}</span><span className="muted">{k}</span></li>)}
              {groups.size > 8 && <li className="muted">{t("and {n} more skills", { n: groups.size - 8 })}</li>}
            </ul>
          </div>
        </>}
        gen={async (seed, n) => {
          const on = loadConfidenceOn(), recs = on ? loadConf() : [];
          const ps = await reviewProblems(pickSession(dueItems(loadLearning(), Date.now()), n, PER_SKILL, on ? sureMisses(recs) : undefined), TESTS);
          if (!on) return ps;
          // "Didn't know" last time: a worked example of the same kind comes first.
          const teach = didntKnow(recs);
          return Promise.all(ps.map(async (p, i) => {
            if (!p.ref || !teach.has(itemKey(p.ref))) return p;
            const ex = await freshVersion(p, TESTS, (seed + 104_729 * (i + 1)) % 2_147_483_647 || 1);
            return ex ? { ...p, teach: ex } : p;
          }));
        }}
      />
    );
  }

  if (practiced.length < 2) return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">{t("← All tests")}</Link>
      <h1>{t("Mixed review")}</h1>
      {tabs}
      <div className="card">
        <p style={{ marginTop: 0 }}>{tx("A mixed review draws problems from several skills you have practiced, mixed together. That is how a skill becomes {mastered}.", { mastered: <strong>{t("Mastered")}</strong> })}</p>
        <p>{practiced.length === 1
          ? tx("{unlock} (two topics, or two lessons of a topic) — you have practiced 1 so far.", { unlock: <strong>{t("Practice 2 topics to unlock it")}</strong> })
          : tx("{unlock} (two topics, or two lessons of a topic).", { unlock: <strong>{t("Practice 2 topics to unlock it")}</strong> })}</p>
        <Link className="btn primary" href="/">{t("Take a test")}</Link>
      </div>
    </main>
  );
  const scopes = ["Everything I have practiced", ...cats];
  return (
    <Runner
      key="mixed" id="mixed-review" title="Mixed review" track="mixed" shareable={false}
      counts={[6, 10, 16]}
      options={cats.length > 1 ? [{ label: "From", choices: scopes }] : []}
      intro={<>{t("Two problems from each of several skills you have practiced (you have {n}), mixed together: skills still to master first, kinds that are easy to confuse side by side. Each session can move up to {m} of them up or down a level: right answers count toward Mastered (3, on at least 2 days, once a skill is Proficient); missing all of a skill's problems moves it down one.", { n: practiced.length, m: Math.min(practiced.length, 8) })}</>}
      setupExtra={<>
        {tabs}
        <ConfidenceSetting />
        <p className="muted small mixedNote">{t("Mixed review feels harder and scores lower than practicing one topic — that's expected, and it's what makes it stick.")}</p>
      </>}
      gen={async (seed, n, o) => {
        const scope = o[0] ? scopes[o[0]] : undefined;
        const skills = loadLearning().skills.filter((s) => s.level > 0 && (!scope || (CATEGORY.get(s.t) ?? "Other") === scope));
        return mixedProblems(skills, seed, n, TESTS);
      }}
    />
  );
}
