"use client";
// Content-QA flags from the content report, filterable, each linking to the problem in the browser.
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useReport, FLAG_LABEL, where, flagHref } from "@/components/admin/report";

function QA() {
  const sp = useSearchParams();
  const { report, loading } = useReport();
  const [type, setType] = useState(sp.get("type") ?? ""), [t, setT] = useState(sp.get("t") ?? "");
  const [limit, setLimit] = useState(200);
  const flags = useMemo(() => (report?.flags ?? []).filter((f) => (!type || f.type === type) && (!t || f.t === t)), [report, type, t]);
  if (loading) return <p className="muted">Loading…</p>;
  if (!report) return <div className="warnBox"><p style={{ margin: 0 }}>No content report yet: run <code>npm run content-report</code> and reload.</p></div>;
  const tests = [...new Set(report.flags.map((f) => f.t))].sort();
  return (
    <>
      <div className="row">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Kind of flag">
          <option value="">Every kind of flag ({report.flags.length})</option>
          {Object.entries(report.totals.flags).map(([k, n]) => <option key={k} value={k}>{FLAG_LABEL[k] ?? k} ({n})</option>)}
        </select>
        <select value={t} onChange={(e) => setT(e.target.value)} aria-label="Test">
          <option value="">Every test</option>
          {tests.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
      <p className="muted small">{flags.length} {flags.length === 1 ? "flag" : "flags"}. At most 300 are kept per test.</p>
      <div className="tqScroll">
        <table className="wide adminTable">
          <thead><tr><th>Flag</th><th>Test</th><th>Where</th><th>Detail</th></tr></thead>
          <tbody>{flags.slice(0, limit).map((f, i) => (
            <tr key={i}>
              <td className="bad small">{FLAG_LABEL[f.type] ?? f.type}</td>
              <td><Link href={flagHref(f)}>{f.t}</Link></td>
              <td className="small">{where(f)}</td>
              <td className="small">{f.msg}{f.prompt && <><br /><span className="muted">“{f.prompt}”</span></>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {flags.length > limit && <button onClick={() => setLimit(limit + 500)}>Show more</button>}
    </>
  );
}

export default function QAPage() {
  return <main className="wrap adminWrap"><h1>Quality checks</h1><Suspense fallback={<p className="muted">Loading…</p>}><QA /></Suspense></main>;
}
