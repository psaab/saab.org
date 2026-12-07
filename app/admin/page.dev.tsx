"use client";
// Everything on the site: every test by level and subject, with what it is made of and its QA flags.
import { useMemo, useState } from "react";
import Link from "next/link";
import { LEVELS } from "@/lib/levels";
import { CATALOG } from "@/lib/catalog";
import { TESTS } from "@/lib/registry";
import { useReport, FLAG_LABEL, type TestRow } from "@/components/admin/report";

const num = (n: number) => n.toLocaleString("en-US");

export default function AdminHome() {
  const { report, loading } = useReport();
  const [q, setQ] = useState("");
  const rows = useMemo(() => new Map((report?.tests ?? []).map((t) => [t.id, t])), [report]);
  const cat = new Map(CATALOG.map((c) => [c.id, c]));
  const match = (id: string) => !q || `${id} ${cat.get(id)?.title ?? ""} ${cat.get(id)?.desc ?? ""}`.toLowerCase().includes(q.toLowerCase());
  return (
    <main className="wrap adminWrap">
      <h1>All content</h1>
      {loading ? <p className="muted">Loading the content report…</p> : report ? (
        <>
          <div className="kpiStrip">
            <div><strong>{report.totals.tests}</strong><span>Tests</span></div>
            <div><strong>{num(report.totals.templates)}</strong><span>Templates &amp; generator slots</span></div>
            <div><strong>{num(report.totals.variants)}</strong><span>Stored variants</span></div>
            <div><strong>{num(report.totals.checked)}</strong><span>Problems checked</span></div>
            <div><strong>{num(report.totals.formulas)}</strong><span>Formulas parsed</span></div>
          </div>
          <p className="small">
            Quality flags:{" "}
            {Object.entries(report.totals.flags).map(([k, n]) => <Link key={k} href={`/admin/qa?type=${k}`} className={n ? "bad" : "muted"} style={{ marginRight: ".8rem" }}>{FLAG_LABEL[k] ?? k}: {n}</Link>)}
            <span className="muted"> · report from {new Date(report.generated).toLocaleString()} (refresh: <code>npm run content-report</code>)</span>
          </p>
        </>
      ) : (
        <div className="warnBox"><p style={{ margin: 0 }}>No content report yet. Run <code>npm run content-report</code> (about 1½ minutes) and reload. The browser below works without it.</p></div>
      )}
      <input type="search" placeholder={`Search ${CATALOG.length} tests`} value={q} onChange={(e) => setQ(e.target.value)} className="adminSearch" aria-label="Search tests" />
      {LEVELS.map((l) => {
        const groups = l.groups.map((g) => ({ g, ids: g.ids.filter(match) })).filter((x) => x.ids.length);
        if (!groups.length) return null;
        return (
          <section key={l.id}>
            <h2>{l.name}</h2>
            {groups.map(({ g, ids }) => (
              <div key={g.name} className="tqScroll">
                <table className="wide adminTable">
                  <caption>{g.name}</caption>
                  <thead><tr><th>Test</th><th>Made of</th><th>Kinds</th><th>Templates</th><th>Variants</th><th>Distinct in samples</th><th>Flags</th></tr></thead>
                  <tbody>{ids.map((id) => {
                    const r: TestRow | undefined = rows.get(id), def = TESTS[id];
                    return (
                      <tr key={id}>
                        <td><Link href={`/admin/t/${id}`}><strong>{cat.get(id)?.title ?? id}</strong></Link><br /><span className="muted small">{id}</span></td>
                        <td className="small">{!def ? "special page" : r?.kind === "suite" ? "template bank / suite" : "generator"}{def?.timed ? ` · timed ${def.timed}s` : ""}{def?.recall ? " · recall" : ""}</td>
                        <td>{r ? r.kinds.length || "—" : ""}</td>
                        <td>{r?.templates ? num(r.templates) : ""}</td>
                        <td>{r?.variants ? num(r.variants) : ""}</td>
                        <td>{r ? num(r.distinct) : ""}</td>
                        <td>{r ? (r.flags ? <Link className="bad" href={`/admin/qa?t=${id}`}>{r.flags}</Link> : <span className="ok">0</span>) : ""}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
            ))}
          </section>
        );
      })}
    </main>
  );
}
