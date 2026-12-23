"use client";
// The problem log (P2-2): every problem answered in a recorded run, by day, with a way to open
// it again — regenerated from its reference, like review problems — with the answer and solution.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";
import { cannedById } from "@/lib/canned";
import { mulberry32 } from "@/lib/rng";
import { TESTS } from "@/lib/registry";
import { rightAnswer } from "@/lib/grade";
import { loadLog, logKey, type LogEntry } from "@/lib/problemlog";
import type { Problem } from "@/lib/problem";
import { useT, type T } from "@/lib/lang";

const DAY = 86_400_000;
const localeOf = (lang: string) => (lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang);
function dayLabel(t: number, now: number, tr: T["t"], locale: string | undefined) {
  const d = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY);
  return d === 0 ? tr("Today") : d === 1 ? tr("Yesterday") : new Date(t).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric" });
}

/** Regenerate logged problems, one test run per (test, seed, options, count), cached. */
function useRegen() {
  const runs = useRef(new Map<string, Promise<Problem[] | null>>());
  return (e: LogEntry): Promise<Problem | null> => {
    const t = TESTS[e.ref.t];
    if (!t) return Promise.resolve(null);
    const k = `${e.ref.t}|${e.ref.s}|${e.ref.o}|${e.ref.n}`;
    if (!runs.current.has(k)) runs.current.set(k, Promise.resolve().then(() => t.gen(e.ref.s, e.ref.n, e.ref.o ? e.ref.o.split(".").map(Number) : [])).catch(() => null));
    return runs.current.get(k)!.then(async (ps) => {
      const p = ps?.[e.ref.i] ?? null;
      // Canned problems by their permanent id (positions shift when a bank grows).
      if (e.ref.cid && p?.cid !== e.ref.cid) return cannedById(e.ref.cid, p?.choices ? "mc" : "original", mulberry32(e.ref.s)).catch(() => null);
      return p;
    });
  };
}

function Shown({ p }: { p: Problem }) {
  const { t } = useT();
  const T = ({ text }: { text: string }) => <MathText text={text} html={p.html} gloss={p.gloss} />;
  return (
    <div className="logProblem">
      <div className="promptSmall" data-bigfrac=""><T text={p.prompt.trim()} /></div>
      {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt={t("Picture for this problem")} /></div>}
      {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
      {p.choices && <ol type="A" className="sampleChoices" data-bigfrac="">{p.choices.map((c, i) => (
        <li key={i} className={(p.answerIndices ? p.answerIndices.includes(i) : p.answerIndex === i) ? "ok" : undefined}><T text={c} /></li>
      ))}</ol>}
      {!p.board && <p className="missedPill" data-bigfrac=""><span className="ok">{t("Answer:")}</span> <T text={rightAnswer(p)} /></p>}
      <div className="solution"><T text={p.solution} /></div>
    </div>
  );
}

export default function ProblemLog() {
  const [log, setLog] = useState<LogEntry[] | null>(null);
  const [missedOnly, setMissedOnly] = useState(false);
  const [test, setTest] = useState("");
  const [open, setOpen] = useState<Record<string, Problem | null | "loading">>({});
  const regen = useRegen();
  const { t, lang } = useT();
  const locale = localeOf(lang);
  useEffect(() => { setLog(loadLog()); }, []);

  const tests = useMemo(() => [...new Map((log ?? []).map((e) => [e.ref.t, e.title])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [log]);
  if (!log) return <main className="wrap wrapNarrow"><h1>{t("Problem log")}</h1></main>;

  const now = Date.now();
  const shown = log.filter((e) => (!missedOnly || !e.ok) && (!test || e.ref.t === test));
  const days: [string, LogEntry[]][] = [];
  for (const e of shown) {
    const l = dayLabel(e.when, now, t, locale), last = days[days.length - 1];
    if (last && last[0] === l) last[1].push(e); else days.push([l, [e]]);
  }
  const toggle = async (e: LogEntry) => {
    const k = logKey(e);
    if (open[k] !== undefined) { setOpen((o) => { const n = { ...o }; delete n[k]; return n; }); return; }
    setOpen((o) => ({ ...o, [k]: "loading" }));
    const p = await regen(e);
    setOpen((o) => (o[k] === undefined ? o : { ...o, [k]: p }));
  };

  return (
    <main className="wrap wrapNarrow">
      <Link href="/progress" className="crumb">{t("← Progress")}</Link>
      <h1>{t("Problem log")}</h1>
      <p className="lede">{t("Every problem you answered in a test or review, newest first (the last 500). Open one to see it again with its solution. Kept only in this browser.")}</p>
      {log.length === 0 ? (
        <div className="card"><p style={{ marginTop: 0 }}>{t("Nothing yet. Problems show up here once you finish a test or a review.")}</p><Link className="btn primary" href="/">{t("Browse tests")}</Link></div>
      ) : (<>
        <div className="logFilters">
          <div className="segmented" role="group" aria-label={t("Which problems")}>
            <button aria-pressed={!missedOnly} onClick={() => setMissedOnly(false)}>{t("All ({n})", { n: log.length })}</button>
            <button aria-pressed={missedOnly} onClick={() => setMissedOnly(true)}>{t("Missed only ({n})", { n: log.filter((e) => !e.ok).length })}</button>
          </div>
          {tests.length > 1 && (
            <select aria-label={t("Test")} value={test} onChange={(e) => setTest(e.target.value)}>
              <option value="">{t("Every test")}</option>
              {tests.map(([tid, title]) => <option key={tid} value={tid}>{t(title)}</option>)}
            </select>
          )}
        </div>
        {!shown.length && <p className="muted">{t("No problems match.")}</p>}
        {days.map(([day, es]) => (
          <section key={day} className="logDay">
            <h2>{day}</h2>
            <ul className="logList">
              {es.map((e) => {
                const k = logKey(e), o = open[k];
                return (
                  <li key={k}>
                    <div className="logRow">
                      <span className={e.ok ? "ok" : e.score > 0 ? "" : "bad"} aria-label={e.ok ? t("right") : e.score > 0 ? t("partly right") : t("missed")}>{e.ok ? "✓" : e.score > 0 ? "½" : "✗"}</span>
                      <span className="logName">{t(e.title)}{e.label ? <span className="muted"> · {t(e.label)}</span> : null}{e.fresh ? <span className="muted small"> · {t("new numbers")}</span> : null}</span>
                      <span className="muted small">{new Date(e.when).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}</span>
                      <button type="button" className="link" aria-expanded={o !== undefined} onClick={() => toggle(e)}>{o !== undefined ? t("Hide") : t("Show")}</button>
                    </div>
                    {o === "loading" && <p className="muted small">{t("Loading…")}</p>}
                    {o === null && <p className="muted small">{t("This problem can no longer be rebuilt (the test has changed since).")}</p>}
                    {o && typeof o === "object" && <>
                      {e.fresh && <p className="muted small">{t("You answered a version of this with different numbers (a review variant); this is the original problem.")}</p>}
                      <Shown p={o} />
                      <p className="small"><Link href={`/test/${e.ref.t}${e.label ? `?topic=${encodeURIComponent(e.label)}` : ""}`}>{t("Practice this kind")}</Link></p>
                    </>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </>)}
    </main>
  );
}
