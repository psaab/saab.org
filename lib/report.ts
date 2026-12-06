// A progress report for a parent or teacher (docs/UX_RESEARCH.md P6): a
// summary of this browser's results and skill levels that can be printed or
// shared as a link. The link carries the summary in its #fragment, which
// browsers never send to the server; there are no accounts.
import type { Result } from "./progress";
import { dueItems, type Level, type Store } from "./learning";

export interface Report {
  v: 1;
  made: number;                  // when the report was made
  from?: number; to?: number;    // first and last session covered
  sessions: number; solved: number; total: number;
  due: number; waiting: number;
  skills: { test: string; skill: string; level: Level; right: number; seen: number }[];
  recent: { title: string; kind?: string; correct: number; total: number; when: number }[];
}

export function makeReport(results: Result[], store: Store, now: number): Report {
  const whens = results.map((r) => r.when);
  return {
    v: 1, made: now,
    ...(whens.length ? { from: Math.min(...whens), to: Math.max(...whens) } : {}),
    sessions: results.length,
    solved: Math.round(results.reduce((s, r) => s + r.correct, 0) * 100) / 100,
    total: results.reduce((s, r) => s + r.total, 0),
    due: dueItems(store, now).length, waiting: store.items.length,
    skills: [...store.skills].sort((a, b) => a.title.localeCompare(b.title) || a.label.localeCompare(b.label))
      .map((s) => ({ test: s.title, skill: s.label, level: s.level, right: Math.round(s.right * 100) / 100, seen: s.seen })),
    recent: results.slice(0, 15).map((r) => ({ title: r.title, ...(r.kind ? { kind: r.kind } : {}), correct: r.correct, total: r.total, when: r.when })),
  };
}

// ---------------------------------------------------------------- link encoding (base64url of UTF-8 JSON)
export function encodeReport(r: Report): string {
  const bytes = new TextEncoder().encode(JSON.stringify(r));
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
const str = (x: unknown, max = 200) => typeof x === "string" && x.length <= max;
/** A report from a link, or null. Everything is checked: the link may come from anyone. */
export function decodeReport(code: string): Report | null {
  if (code.length > 60_000) return null;
  let x: Record<string, unknown>;
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    x = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch { return null; }
  if (!x || x.v !== 1 || !num(x.made) || !num(x.sessions) || !num(x.solved) || !num(x.total) || !num(x.due) || !num(x.waiting)) return null;
  if (!Array.isArray(x.skills) || !Array.isArray(x.recent) || x.skills.length > 500 || x.recent.length > 50) return null;
  const skills = (x.skills as Record<string, unknown>[]).filter((s) => s && str(s.test) && str(s.skill) && [0, 1, 2, 3, 4].includes(s.level as number) && num(s.right) && num(s.seen));
  const recent = (x.recent as Record<string, unknown>[]).filter((r) => r && str(r.title) && (r.kind === undefined || str(r.kind)) && num(r.correct) && num(r.total) && num(r.when));
  return {
    v: 1, made: x.made as number, ...(num(x.from) && num(x.to) ? { from: x.from as number, to: x.to as number } : {}),
    sessions: x.sessions as number, solved: x.solved as number, total: x.total as number, due: x.due as number, waiting: x.waiting as number,
    skills: skills as unknown as Report["skills"], recent: recent as unknown as Report["recent"],
  };
}
