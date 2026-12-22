"use client";
// The review-only confidence experiment (lib/confidence.ts): an off switch and the local measure.
import { useEffect, useState } from "react";
import { GROUP_LABEL, clearConf, loadConf, loadConfidenceOn, metric, saveConfidenceOn } from "@/lib/confidence";
import { useT } from "@/lib/lang";

export default function ConfidenceSetting() {
  const [on, setOn] = useState(false);
  const { t, tx } = useT();
  const [rows, setRows] = useState<ReturnType<typeof metric>>([]);
  useEffect(() => { setOn(loadConfidenceOn()); setRows(metric(loadConf())); }, []);
  return (
    <details className="card confSetting">
      <summary>{tx("{experiment} ask how sure I am {state}", { experiment: <strong>{t("Experiment:")}</strong>, state: on ? <span className="badge">{t("on")}</span> : <span className="muted small">{t("(off)")}</span> })}</summary>
      <label className="toggleRow" style={{ marginTop: ".6rem" }}>
        <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); saveConfidenceOn(e.target.checked); }} />
        {t("In reviews, ask “Sure or guessing?” and, after a miss, why")}
      </label>
      <p className="muted small">
        {t("A trial, not an established method: a miss you were sure of comes first in your next review, and a miss you call a slip goes one step back on the review ladder instead of to the start. Your levels never depend on these answers. Whether it helps is measured below, from this browser only: how often the next review of the same problem was right.")}
      </p>
      {rows.length > 0 ? (
        <table className="wide"><thead><tr><th>{t("Misses")}</th><th>{t("Next time right")}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.group}><td>{t(GROUP_LABEL[r.group])}</td><td>{t("{r} of {n} ({p}%)", { r: r.right, n: r.n, p: Math.round((r.right / r.n) * 100) })}</td></tr>)}</tbody>
        </table>
      ) : <p className="muted small">{t("No results yet: they appear once a tagged problem has come back in a review.")}</p>}
      {rows.length > 0 && <button type="button" className="link small" onClick={() => { clearConf(); setRows([]); }}>{t("Reset the measure")}</button>}
    </details>
  );
}
