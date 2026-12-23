"use client";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { loadResults, clearResults, importResults, type Result } from "@/lib/progress";
import { fmtScore } from "@/lib/grade";
import { clearLog, importLog, loadLog } from "@/lib/problemlog";
import { clearPlay, loadPlay, mergePlay, parsePlay, savePlay } from "@/lib/play";
import { KID_KEY, loadKid, mergeKid, parseKid, saveKid } from "@/lib/kid";
import { useT } from "@/lib/lang";
import { LEVELS, clearLearning, dueItems, loadLearning, loadRewards, mergeStores, milestones, parseStore, rhythm, saveLearning, saveRewards, skillKey, streakInfo, toMastered, type Store } from "@/lib/learning";

const REVIEW_IDS = new Set(["review", "mixed-review"]);

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export default function Progress() {
  const [rows, setRows] = useState<Result[] | null>(null);
  const [learn, setLearn] = useState<Store | null>(null);
  const [rewards, setRewards] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { t, tx, lang } = useT();
  const locale = lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang;
  useEffect(() => { setRows(loadResults()); setLearn(loadLearning()); setRewards(loadRewards()); }, []);
  if (rows === null || learn === null) return <main className="wrap"><h1>{t("Progress")}</h1></main>;

  const exportJson = () => {
    // A backup: test results plus the review queue, skill levels and problem log.
    const blob = new Blob([JSON.stringify({ version: 2, results: rows, learning: learn, log: loadLog(), play: loadPlay(), kid: loadKid() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `saab-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url);
  };
  const onImport = async (f: File) => {
    if (f.size > 1024 * 1024) { setMsg({ ok: false, text: t("File too large (1 MB max).") }); return; }
    const text = await f.text();
    // Version 2 backups are {results, learning}; older ones are a list of results.
    let data: unknown = null;
    try { data = JSON.parse(text); } catch { /* importResults reports it */ }
    const backup = data && typeof data === "object" && !Array.isArray(data) ? data as { results?: unknown; learning?: unknown; log?: unknown; play?: unknown; kid?: unknown } : null;
    const res = importResults(backup ? JSON.stringify(backup.results ?? []) : text);
    if (!res.ok) { setMsg({ ok: false, text: t(res.error) }); return; }
    let extra = false;
    if (backup?.learning) {
      const merged = mergeStores(loadLearning(), parseStore(backup.learning));
      if (saveLearning(merged)) { setLearn(merged); extra = true; }
    }
    if (backup?.log) importLog(backup.log);
    if (backup?.kid) saveKid(mergeKid(loadKid(), parseKid(backup.kid))); // the sticker book of the Elementary tests
    if (backup?.play) savePlay(mergePlay(loadPlay(), parsePlay(backup.play))); // pets and the practice record of /play
    setRows(res.rows); setMsg({ ok: true, text: extra
      ? (res.added === 1 ? t("Restored 1 new run and the review queue and skill levels.") : t("Restored {n} new runs and the review queue and skill levels.", { n: res.added }))
      : (res.added === 1 ? t("Restored 1 new run.") : t("Restored {n} new runs.", { n: res.added })) });
  };

  const totalQ = rows.reduce((s, r) => s + r.total, 0), totalC = rows.reduce((s, r) => s + r.correct, 0);
  const overall = pct(totalC, totalQ);
  const by = new Map<string, { title: string; runs: number; total: number; correct: number; best: number; last: number }>();
  for (const r of rows) {
    const g = by.get(r.suite) ?? { title: r.title, runs: 0, total: 0, correct: 0, best: 0, last: 0 };
    g.runs++; g.total += r.total; g.correct += r.correct; g.best = Math.max(g.best, pct(r.correct, r.total)); g.last = Math.max(g.last, r.when);
    by.set(r.suite, g);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].last - a[1].last);
  const skills = [...learn.skills].sort((a, b) => a.title.localeCompare(b.title) || a.label.localeCompare(b.label));
  const masteredCount = skills.filter((k) => k.level === 4).length;
  const dueCount = dueItems(learn, Date.now()).length;
  const skillsByTest = new Map<string, typeof skills>();
  for (const k of skills) skillsByTest.set(k.t, [...(skillsByTest.get(k.t) ?? []), k]);
  const retakeHref = (r: Result) => REVIEW_IDS.has(r.suite) ? "/review" : r.suite === "worksheet"
    ? `/worksheet?seed=${r.seed}${r.o ? `&${r.o}` : ""}${r.n ? `&n=${r.n}` : ""}&mode=online`
    : `/test/${r.suite}?p=${r.seed.toString(36)}${r.o ? `.${r.o}` : ""}${r.n ? `-${r.n}` : ""}`; // lib/sharelink.ts format
  // Text kept with the results in English: the options of a run ("Easy · 2 digits"), a milestone's detail.
  const kindText = (kind: string) => kind.split(" · ").map((x) => t(x)).join(" · ");
  const detailText = (d: string) => { const m = /^All of (.+)\.$/.exec(d); return m ? t("All of {title}.", { title: t(m[1]) }) : t(d); };
  const reviewDays = rhythm(learn, Date.now()).days, streakDays = streakInfo(learn, Date.now()).days;

  return (
    <main className="wrap">
      <Link href="/" className="crumb">{t("← All tests")}</Link>
      <h1>{t("Progress")}</h1>
      <p className="lede">{tx("Saved only in this browser — no account, nothing uploaded. {report} to print or share · {log}: every problem you answered, with its solution.", { report: <Link href="/progress/report">{t("Progress report")}</Link>, log: <Link href="/progress/log">{t("Problem log")}</Link> })}</p>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />
      {msg && <p role="status" className={msg.ok ? "ok" : "warn"} style={{ marginTop: ".75rem" }}>{msg.text}</p>}

      {rows.length === 0 ? (
        <div className="card" style={{ marginTop: "1.25rem" }}>
          <p style={{ marginTop: 0 }}>{t("No tests taken yet. Results, skill levels and the problems you answer will show up here.")}</p>
          <div className="row">
            <Link className="btn primary" href="/">{t("Browse tests")}</Link>
          </div>
          <p className="muted small" style={{ marginBottom: 0 }}>{t("Moved here from another browser?")} <button type="button" className="link" onClick={() => fileRef.current?.click()}>{t("Restore a backup")}</button></p>
        </div>
      ) : (
        <>
          <div className="kpiStrip kpiFit" data-odd={(5 + (rewards ? 1 : 0)) % 2 ? "" : undefined} style={{ ["--n" as string]: 5 + (rewards ? 1 : 0) }}>
            <div><strong>{overall}%</strong><span>{t("Accuracy")}</span></div>
            <div><strong>{fmtScore(totalC)} / {totalQ}</strong><span>{t("Solved")}</span></div>
            <div><strong>{masteredCount} / {skills.length}</strong><span>{t("Skills mastered")}</span></div>
            <div><strong>{dueCount ? <Link href="/review">{dueCount}</Link> : 0}</strong><span>{t("Due for review")}</span></div>
            {rewards && <div><strong>{reviewDays} / 7</strong><span>{t("Review days, last 7")}</span></div>}
            <div><strong>{rows.length}</strong><span>{t("Sessions")}</span></div>
          </div>

          {skills.length > 0 && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{t("Skills")}</h2>
              <p className="muted small" style={{ marginBottom: ".3rem" }}>{t("Each topic or lesson has a level:")}</p>
              <ol className="levelRules small">
                <li><span className="lvl lvl1">{t("Attempted")}</span> <span>{t("after your first problems of it.")}</span></li>
                <li><span className="lvl lvl2">{t("Familiar")}</span> <span>{t("70% or more in a test of it with 4 or more problems.")}</span></li>
                <li><span className="lvl lvl3">{t("Proficient")}</span> <span>{t("all right in a test of it with 4 or more problems.")}</span></li>
                <li><span className="lvl lvl4">{t("Mastered")}</span> <span>{tx("then 3 right answers in {reviews} or {mixed}, on at least 2 days.", { reviews: <Link href="/review">{t("reviews")}</Link>, mixed: <Link href="/review?mode=mixed">{t("mixed reviews")}</Link> })}</span></li>
              </ol>
              <p className="muted small">{t("Reviews and mixed reviews move a skill one level at a time (up to Proficient). A weak result moves it down one level, never more.")}</p>
              {[...skillsByTest].map(([tid, ks]) => (
                <div key={tid} className="skillGroup">
                  <h3><Link href={`/test/${tid}`}>{t(ks[0].title)}</Link></h3>
                  <ul className="skillList">
                    {ks.map((k) => (
                      <li key={skillKey(k.t, k.label)}>
                        <span className={`lvl lvl${k.level}`}>{t(LEVELS[k.level])}</span>
                        <Link className="skillName" href={`/test/${k.t}${k.o ? `?o=${k.o}` : ""}`}>{k.label ? t(k.label) : t("All of this test")}</Link>
                        {k.level === 3 && <span className="muted small">{t(toMastered(k))}</span>}
                        <span className="muted small">{t("{r}/{n} right", { r: fmtScore(k.right), n: k.seen })}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="card" id="milestones">
            <h2 style={{ marginTop: 0 }}>{t("Streak and milestones")}</h2>
            <label className="toggleRow">
              <input type="checkbox" checked={rewards} onChange={(e) => { setRewards(e.target.checked); saveRewards(e.target.checked); }} />
              {t("Show a review streak and milestones")}
            </label>
            <p className="muted small">{t("Off unless you want it. It shows how many of the last 7 days had a review (a weekly rhythm — no need for every day), and a streak of days in a row; every 7 days in a row earns a freeze that covers one missed day. Only reviews count, not tests started. Milestones come from skills going up a level, never from how much you do.")}</p>
            {rewards && <p className="small">{!streakDays ? t("Reviewed {d} of the last 7 days.", { d: reviewDays }) : streakDays === 1 ? t("Reviewed {d} of the last 7 days · streak 1 day.", { d: reviewDays }) : t("Reviewed {d} of the last 7 days · streak {n} days.", { d: reviewDays, n: streakDays })}</p>}
            {rewards && (
              <ul className="milestones">
                {milestones(learn.skills).map((m) => (
                  <li key={m.id} className={m.earned ? "earned" : undefined}>
                    <span className="badge">{m.earned ? "★" : "☆"} {t(m.title)}</span>
                    <span className="muted small">{detailText(m.detail)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>{t("By test")}</h2>
            <div className="tqScroll">
              <table className="wide">
                <thead><tr><th>{t("Test")}</th><th>{t("Runs")}</th><th>{t("Correct")}</th><th>{t("Average")}</th><th>{t("Best")}</th></tr></thead>
                <tbody>
                  {groups.map(([id, g]) => {
                    const avg = pct(g.correct, g.total);
                    const color = avg >= 80 ? "var(--good)" : avg >= 60 ? "var(--amber)" : "var(--bad)";
                    return (
                      <tr key={id}>
                        <td><Link href={id === "worksheet" ? "/worksheet" : REVIEW_IDS.has(id) ? "/review" : `/test/${id}`}>{t(g.title)}</Link></td>
                        <td>{g.runs}</td>
                        <td>{fmtScore(g.correct)}/{g.total}</td>
                        <td>
                          <span className="barMini" aria-hidden="true"><div style={{ width: `${avg}%`, background: color }} /></span>
                          {avg}%
                        </td>
                        <td className={g.best >= 80 ? "ok" : undefined}>{g.best}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>{t("Recent runs")}</h2>
            <div className="tqScroll">
              <table className="wide">
                <thead><tr><th>{t("Test")}</th><th>{t("Options")}</th><th>{t("Score")}</th><th>{t("When")}</th><th>{t("Retake")}</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => {
                    const p = pct(r.correct, r.total);
                    return (
                      <tr key={i}>
                        <td>{t(r.title)}</td>
                        <td className="muted small">{r.kind ? kindText(r.kind) : ""}</td>
                        <td className={p >= 80 && !r.partial ? "ok" : undefined}>{fmtScore(r.correct)}/{r.total} ({p}%){r.partial ? <span className="muted small"> · {r.n ? t("partial: answered {a} of {n}", { a: r.total, n: r.n }) : t("partial: answered {a}", { a: r.total })}</span> : null}</td>
                        <td className="muted small">{new Date(r.when).toLocaleString(locale)}</td>
                        <td><Link href={retakeHref(r)}>{t("Retake")}</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="row">
              <button type="button" onClick={exportJson}>{t("Back up (download)")}</button>
              <button type="button" onClick={() => fileRef.current?.click()}>{t("Restore a backup")}</button>
              <button className="danger" onClick={() => { if (confirm(t("Delete all saved results, skill levels, review problems and the problem log from this browser?"))) { clearResults(); clearLearning(); clearLog(); clearPlay(); try { localStorage.removeItem(KID_KEY); } catch { /* storage blocked */ } setRows([]); setLearn(loadLearning()); setMsg(null); } }}>{t("Clear progress")}</button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
