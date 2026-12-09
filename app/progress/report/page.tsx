"use client";
// A printable progress report (docs/UX_RESEARCH.md P6), from this browser's
// data, or from a shared link (#r=…, never sent to the server).
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadResults } from "@/lib/progress";
import { LEVELS, loadLearning } from "@/lib/learning";
import { decodeReport, encodeReport, makeReport, type Report } from "@/lib/report";
import { fmtScore } from "@/lib/grade";

const date = (t: number) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export default function ReportPage() {
  const [rep, setRep] = useState<Report | null>(null);
  const [shared, setShared] = useState(false);
  const [bad, setBad] = useState(false);
  const [copied, setCopied] = useState(false);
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
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy this link:", url); }
  };

  if (bad) return (
    <main className="wrap wrapNarrow">
      <h1>Progress report</h1>
      <p className="warn">This report link is damaged or incomplete. Ask for the link again.</p>
    </main>
  );
  if (!rep) return <main className="wrap wrapNarrow"><h1>Progress report</h1></main>;

  const byTest = new Map<string, Report["skills"]>();
  for (const s of rep.skills) byTest.set(s.test, [...(byTest.get(s.test) ?? []), s]);
  const counts = [4, 3, 2, 1].map((l) => [l, rep.skills.filter((s) => s.level === l).length] as const);

  return (
    <main className="wrap wrapNarrow report">
      {!shared && <Link href="/progress" className="crumb">← Progress</Link>}
      <h1>Progress report</h1>
      <p className="lede">
        {shared ? "Shared with you: made in the sender’s browser, so saab.org can’t vouch for it. " : ""}Made {date(rep.made)}
        {rep.from !== undefined && rep.to !== undefined ? ` · sessions from ${date(rep.from)} to ${date(rep.to)}` : ""}.
        {" "}From saab.org, which keeps everything in the learner's own browser: no accounts.
      </p>
      <div className="row noprint">
        <button className="primary" type="button" onClick={() => window.print()}>Print or save as PDF</button>
        {!shared && <button type="button" onClick={copyLink}>{copied ? "Link copied" : "Copy a link to this report"}</button>}
      </div>
      {!shared && <p className="muted small noprint">The link holds the report itself (after the #, which is never sent to any server). Anyone with the link can read it; it does not change as you practice.</p>}

      <div className="kpiStrip">
        <div><strong>{rep.sessions}</strong><span>Sessions</span></div>
        <div><strong>{pct(rep.solved, rep.total)}%</strong><span>Right ({fmtScore(rep.solved)} of {rep.total})</span></div>
        <div><strong>{counts[0][1]} / {rep.skills.length}</strong><span>Skills mastered</span></div>
        <div><strong>{rep.due}</strong><span>Due for review ({rep.waiting} waiting)</span></div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Skills</h2>
        {rep.skills.length ? (
          <>
            <p className="muted small">
              {counts.filter(([, n]) => n).map(([l, n]) => `${n} ${LEVELS[l].toLowerCase()}`).join(" · ")}.
              {" "}Proficient: all right in a test of that skill. Mastered: then 3 right answers in reviews, on at least 2 days. Misses move a level down.
            </p>
            {[...byTest].map(([test, ks]) => (
              <div key={test} className="skillGroup">
                <h3>{test}</h3>
                <ul className="skillList">
                  {ks.map((k) => (
                    <li key={k.skill}>
                      <span className={`lvl lvl${k.level}`}>{LEVELS[k.level]}</span>
                      <span className="skillName">{k.skill || "All of this test"}</span>
                      <span className="muted small">{fmtScore(k.right)}/{k.seen} right</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        ) : <p className="muted">No skills practiced yet.</p>}
      </div>

      {rep.recent.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Recent sessions</h2>
          <table className="wide">
            <thead><tr><th>Test</th><th>Score</th><th>Date</th></tr></thead>
            <tbody>
              {rep.recent.map((r, i) => (
                <tr key={i}>
                  <td>{r.title}{r.kind ? <span className="muted small"> · {r.kind}</span> : null}</td>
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
