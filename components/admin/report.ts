"use client";
// The content report (scripts/content-report.ts → .cache/content-report.json) for the admin pages.
import { useEffect, useState } from "react";

export interface Flag { t: string; type: string; msg: string; kind?: number; src?: number; k?: number; id?: string; bank?: string; seed?: number; opts?: number[]; i?: number; prompt?: string }
export interface KindRow { label: string; mixed: boolean; sources: number; variants: number; banks: string[] }
export interface TestRow { id: string; title: string; level?: string; group?: string; category?: string; desc?: string; kind: "suite" | "generated"; options: { label: string; choices: number }[]; counts?: number[]; timed?: number; recall?: boolean; presets?: string[]; kinds: KindRow[]; templates: number; variants: number; distinct: number; checked: number; flags: number }
export interface Report { generated: string; totals: { tests: number; catalog: number; suites: number; templates: number; variants: number; checked: number; formulas: number; flags: Record<string, number> }; tests: TestRow[]; flags: Flag[] }

let cache: Promise<Report | null> | null = null;
export function useReport(): { report: Report | null; loading: boolean } {
  const [state, setState] = useState<{ report: Report | null; loading: boolean }>({ report: null, loading: true });
  useEffect(() => {
    cache ??= fetch("/api/admin/report", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    cache.then((report) => setState({ report, loading: false }));
  }, []);
  return state;
}
export const FLAG_LABEL: Record<string, string> = { grade: "Answer doesn't grade", mathjax: "Math error", solution: "No solution", image: "Missing picture", dup: "Duplicate prompt", error: "Throws" };
export const where = (f: Flag) => f.kind !== undefined ? `kind ${f.kind} · source ${f.src}${f.id ? ` (${f.bank ?? ""}/${f.id})` : ""}${f.k !== undefined ? ` · variant ${f.k}` : ""}`
  : f.seed !== undefined ? `seed ${f.seed}${f.opts?.length ? ` · options ${f.opts.join(".")}` : ""}${f.i !== undefined ? ` · #${f.i + 1}` : ""}` : "";
export const flagHref = (f: Flag) => `/admin/t/${f.t}?${f.kind !== undefined ? `kind=${f.kind}&src=${f.src ?? 0}${f.k !== undefined ? `&k=${f.k}` : ""}` : `seed=${f.seed ?? 1}${f.opts?.length ? `&o=${f.opts.join(".")}` : ""}`}`;
