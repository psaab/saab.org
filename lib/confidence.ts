// An opt-in experiment for review sessions (P2-6; judgment, not evidence):
//   - "How sure are you?" (Sure / Guessing) before checking, and
//   - after a miss, one tap for why (Didn't know / Slip / Guessed).
// A confident miss is called out ("You were sure — study this solution") and comes first
// in the next review; a slip doesn't send the problem back to the start of the ladder.
// Whether any of this helps is measured locally: how often the NEXT review of the same
// problem is right, by tag. Kept only in this browser; off unless turned on.
import { itemKey } from "./learning";
import type { ItemRef } from "./problem";

export type Why = "know" | "slip" | "guess";
export const WHY_LABEL: Record<Why, string> = { know: "Didn't know", slip: "Slip", guess: "Guessed" };
export interface ConfRecord { k: string; when: number; ok: boolean; sure?: boolean; why?: Why }

const KEY = "saab-confidence-v1", PREF = "saab-confidence-on", MAX = 1000;

export function loadConfidenceOn(): boolean { try { return localStorage.getItem(PREF) === "1"; } catch { return false; } }
export function saveConfidenceOn(on: boolean) { try { if (on) localStorage.setItem(PREF, "1"); else localStorage.removeItem(PREF); } catch { /* blocked */ } }
export function loadConf(): ConfRecord[] { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } }
export function addConf(rs: ConfRecord[]) { try { localStorage.setItem(KEY, JSON.stringify([...rs, ...loadConf()].slice(0, MAX))); } catch { /* blocked */ } }
export function clearConf() { try { localStorage.removeItem(KEY); } catch { /* blocked */ } }
export const confRecord = (ref: ItemRef, ok: boolean, when: number, sure?: boolean, why?: Why): ConfRecord =>
  ({ k: itemKey(ref), when, ok, ...(sure !== undefined ? { sure } : {}), ...(why ? { why } : {}) });

/** Items whose latest answer was a confident miss: they come first in the next review. */
export function sureMisses(rs: ConfRecord[]): Set<string> {
  const latest = new Map<string, ConfRecord>();
  for (const r of rs) { const l = latest.get(r.k); if (!l || r.when > l.when) latest.set(r.k, r); }
  return new Set([...latest.values()].filter((r) => !r.ok && r.sure).map((r) => r.k));
}

export type Group = "sureMiss" | "guessMiss" | Why | "untagged";
export const GROUP_LABEL: Record<Group, string> = { sureMiss: "Misses you were sure of", guessMiss: "Misses you were guessing on", know: "“Didn't know”", slip: "“Slip”", guess: "“Guessed”", untagged: "Misses with no answer to either question" };
/** The measure: for misses in each group, how often the next answer to the same problem was right. */
export function metric(rs: ConfRecord[]): { group: Group; n: number; right: number }[] {
  const byKey = new Map<string, ConfRecord[]>();
  for (const r of rs) byKey.set(r.k, [...(byKey.get(r.k) ?? []), r]);
  const out = new Map<Group, { n: number; right: number }>();
  const add = (g: Group, ok: boolean) => { const v = out.get(g) ?? { n: 0, right: 0 }; v.n++; if (ok) v.right++; out.set(g, v); };
  for (const list of byKey.values()) {
    list.sort((a, b) => a.when - b.when);
    list.forEach((r, i) => {
      const next = list[i + 1];
      if (r.ok || !next) return;
      const groups: Group[] = [];
      if (r.sure === true) groups.push("sureMiss");
      if (r.sure === false) groups.push("guessMiss");
      if (r.why) groups.push(r.why);
      if (!groups.length) groups.push("untagged");
      for (const g of groups) add(g, next.ok);
    });
  }
  return [...out].map(([group, v]) => ({ group, ...v }));
}

/** Items whose latest answer was a miss tagged "didn't know": the next review shows a worked example first. */
export function didntKnow(rs: ConfRecord[]): Set<string> {
  const latest = new Map<string, ConfRecord>();
  for (const r of rs) { const l = latest.get(r.k); if (!l || r.when > l.when) latest.set(r.k, r); }
  return new Set([...latest.values()].filter((r) => !r.ok && r.why === "know").map((r) => r.k));
}
