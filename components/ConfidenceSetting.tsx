"use client";
// The review-only confidence experiment (lib/confidence.ts): an off switch and the local measure.
import { useEffect, useState } from "react";
import { GROUP_LABEL, clearConf, loadConf, loadConfidenceOn, metric, saveConfidenceOn } from "@/lib/confidence";

export default function ConfidenceSetting() {
  const [on, setOn] = useState(false);
  const [rows, setRows] = useState<ReturnType<typeof metric>>([]);
  useEffect(() => { setOn(loadConfidenceOn()); setRows(metric(loadConf())); }, []);
  return (
    <details className="card confSetting">
      <summary><strong>Experiment:</strong> ask how sure I am {on ? <span className="badge">on</span> : <span className="muted small">(off)</span>}</summary>
      <label className="toggleRow" style={{ marginTop: ".6rem" }}>
        <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); saveConfidenceOn(e.target.checked); }} />
        In reviews, ask “Sure or guessing?” and, after a miss, why
      </label>
      <p className="muted small">
        A trial, not an established method: a miss you were sure of comes first in your next review, and a miss you call a slip
        goes one step back on the review ladder instead of to the start. Your levels never depend on these answers.
        Whether it helps is measured below, from this browser only: how often the next review of the same problem was right.
      </p>
      {rows.length > 0 ? (
        <table className="wide"><thead><tr><th>Misses</th><th>Next time right</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.group}><td>{GROUP_LABEL[r.group]}</td><td>{r.right} of {r.n} ({Math.round((r.right / r.n) * 100)}%)</td></tr>)}</tbody>
        </table>
      ) : <p className="muted small">No results yet: they appear once a tagged problem has come back in a review.</p>}
      {rows.length > 0 && <button type="button" className="link small" onClick={() => { clearConf(); setRows([]); }}>Reset the measure</button>}
    </details>
  );
}
