"use client";
// A printable progress report (docs/UX_RESEARCH.md P6), from this browser's
// data, or from a shared link (#r=…, never sent to the server).
import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { loadResults } from "@/lib/progress";
import { LEVELS, loadLearning } from "@/lib/learning";
import { decodeReport, encodeReport, makeReport, type Report } from "@/lib/report";
import { fmtScore } from "@/lib/grade";
import { useT } from "@/lib/lang";

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export default function ReportPage() {
  const [rep, setRep] = useState<Report | null>(null);
  const [shared, setShared] = useState(false);
  const [bad, setBad] = useState(false);
  const [copied, setCopied] = useState(false);
  const { t, lang } = useT();
  const locale = lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang;
  const date = (when: number) => new Date(when).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
  useEffect(() => {
    const load = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("r");
      setShared(!!code); setBad(false);
      if (code) { const r = decodeReport(code); if (r) setRep(r); else { setRep(null); setBad(true); } }
      else setRep(makeReport(loadResults(), loadLearning(), Date.now()));
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  const copyLink = async () => {
    if (!rep) return;
    const url = `${window.location.origin}/progress/report#r=${encodeReport(rep)}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt(t("Copy this link:"), url); }
  };

  if (bad) return (
    <main className="wrap wrapNarrow">
      <h1>{t("Progress report")}</h1>
      <p className="warn">{t("This report link is damaged or incomplete. Ask for the link again.")}</p>
    </main>
  );
  if (!rep) return <main className="wrap wrapNarrow"><h1>{t("Progress report")}</h1></main>;

  const byTest = new Map<string, Report["skills"]>();
  for (const s of rep.skills) byTest.set(s.test, [...(byTest.get(s.test) ?? []), s]);
  const counts = [4, 3, 2, 1].map((l) => [l, rep.skills.filter((s) => s.level === l).length] as const);
  const countText = (l: number, n: number) => l === 4 ? t("{n} mastered", { n }) : l === 3 ? t("{n} proficient", { n }) : l === 2 ? t("{n} familiar", { n }) : t("{n} attempted", { n });
  const kindText = (kind: string) => kind.split(" · ").map((x) => t(x)).join(" · ");

  return (
    <main className="wrap wrapNarrow report">
      {!shared && <Link href="/progress" className="crumb">{t("← Progress")}</Link>}
      <h1>{t("Progress report")}</h1>
      <p className="lede">
        {shared ? `${t("Shared with you: made in the sender’s browser, so saab.org can’t vouch for it.")} ` : ""}
        {rep.from !== undefined && rep.to !== undefined
          ? t("Made {date} · sessions from {from} to {to}.", { date: date(rep.made), from: date(rep.from), to: date(rep.to) })
          : t("Made {date}.", { date: date(rep.made) })}
        {" "}{t("From saab.org, which keeps everything in the learner's own browser: no accounts.")}
      </p>
      <div className="row noprint">
        <button className="primary" type="button" onClick={() => window.print()}>{t("Print or save as PDF")}</button>
        {!shared && <button type="button" onClick={copyLink}>{copied ? t("Link copied") : t("Copy a link to this report")}</button>}
      </div>
      {!shared && <p className="muted small noprint">{t("The link holds the report itself (after the #, which is never sent to any server). Anyone with the link can read it; it does not change as you practice.")}</p>}

      <div className="kpiStrip">
        <div><strong>{rep.sessions}</strong><span>{t("Sessions")}</span></div>
        <div><strong>{pct(rep.solved, rep.total)}%</strong><span>{t("Right ({r} of {n})", { r: fmtScore(rep.solved), n: rep.total })}</span></div>
        <div><strong>{counts[0][1]} / {rep.skills.length}</strong><span>{t("Skills mastered")}</span></div>
        <div><strong>{rep.due}</strong><span>{t("Due for review ({n} waiting)", { n: rep.waiting })}</span></div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("Skills")}</h2>
        {rep.skills.length ? (
          <>
            <p className="muted small">
              {counts.filter(([, n]) => n).map(([l, n]) => countText(l, n)).join(" · ")}.
              {" "}{t("Proficient: all right in a test of that skill. Mastered: then 3 right answers in reviews, on at least 2 days. Misses move a level down.")}
            </p>
            {[...byTest].map(([test, ks]) => (
              <div key={test} className="skillGroup">
                <h3>{t(test)}</h3>
                <ul className="skillList">
                  {ks.map((k) => (
                    <li key={k.skill}>
                      <span className={`lvl lvl${k.level}`}>{t(LEVELS[k.level])}</span>
                      <span className="skillName">{k.skill ? t(k.skill) : t("All of this test")}</span>
                      <span className="muted small">{t("{r}/{n} right", { r: fmtScore(k.right), n: k.seen })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        ) : <p className="muted">{t("No skills practiced yet.")}</p>}
      </div>

      {rep.recent.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Recent sessions")}</h2>
          <table className="wide">
            <thead><tr><th>{t("Test")}</th><th>{t("Score")}</th><th>{t("Date")}</th></tr></thead>
            <tbody>
              {rep.recent.map((r, i) => (
                <tr key={i}>
                  <td>{t(r.title)}{r.kind ? <span className="muted small"> · {kindText(r.kind)}</span> : null}</td>
                  <td>{fmtScore(r.correct)}/{r.total} ({pct(r.correct, r.total)}%)</td>
                  <td className="muted small">{date(r.when)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
