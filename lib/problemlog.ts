// A personal problem log (P2-2, the Alcumus pattern): every problem answered in a recorded
// run, newest first, so any past problem can be opened again with its solution. Like the
// review queue it stores references (test, seed, options, count, index) and the log page
// regenerates the problem; nothing leaves the browser.
import type { ItemRef } from "./problem";

export interface LogEntry { ref: ItemRef; ok: boolean; score: number; when: number; title: string; label: string; fresh?: boolean }

export const LOG_MAX = 500;
const KEY = "saab-log-v1";

export const logKey = (e: LogEntry) => `${e.ref.t}|${e.ref.s}|${e.ref.o}|${e.ref.n}|${e.ref.i}|${e.when}`;

const isNum = (x: unknown) => typeof x === "number" && Number.isFinite(x);
const isStr = (x: unknown) => typeof x === "string";
/** Entries from untrusted JSON (storage or a backup file); invalid ones are dropped. */
export function parseLog(x: unknown): LogEntry[] {
  if (!Array.isArray(x)) return [];
  return x.filter((e): e is LogEntry => {
    const o = e as Record<string, unknown>, r = o?.ref as Record<string, unknown> | undefined;
    return !!o && !!r && isStr(r.t) && isNum(r.s) && isStr(r.o) && isNum(r.n) && isNum(r.i)
      && typeof o.ok === "boolean" && isNum(o.score) && isNum(o.when) && isStr(o.title) && isStr(o.label)
      && (o.fresh === undefined || typeof o.fresh === "boolean");
  }).map((e) => ({ ref: { t: e.ref.t, s: e.ref.s, o: e.ref.o, n: e.ref.n, i: e.ref.i, ...(typeof e.ref.cid === "string" && /^[a-z0-9-]+\/[a-z0-9-]+#\d+$/.test(e.ref.cid) ? { cid: e.ref.cid } : {}) }, ok: e.ok, score: e.score, when: e.when, title: e.title, label: e.label, ...(e.fresh ? { fresh: true } : {}) }));
}
/** Two logs as one: deduplicated by problem + time, newest first, at most LOG_MAX. Pure. */
export function mergeLogs(a: LogEntry[], b: LogEntry[]): LogEntry[] {
  const seen = new Set<string>(), out: LogEntry[] = [];
  for (const e of [...a, ...b].sort((x, y) => y.when - x.when)) {
    const k = logKey(e);
    if (seen.has(k)) continue;
    seen.add(k); out.push(e);
  }
  return out.slice(0, LOG_MAX);
}

export function loadLog(): LogEntry[] {
  try { return parseLog(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { return []; }
}
function saveLog(list: LogEntry[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, LOG_MAX))); return true; } catch { return false; }
}
/** Add a finished run's problems (Runner calls this for recorded runs). */
export function appendLog(entries: LogEntry[]): boolean {
  if (!entries.length) return true;
  return saveLog(mergeLogs(entries, loadLog()));
}
/** Merge a backup's log into this browser's. */
export function importLog(x: unknown): number {
  const add = parseLog(x), before = loadLog(), merged = mergeLogs(before, add);
  return saveLog(merged) ? merged.length - before.length : 0;
}
export function clearLog() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }
