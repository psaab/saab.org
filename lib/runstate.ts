// A test in progress, saved after every answer so a refresh, a closed tab or
// "Exit" can be resumed (docs/UX_RESEARCH.md P0-2). Problems are not stored:
// each is a reference (lib/problem.ts ItemRef) and is regenerated on resume.
import type { ItemRef } from "./problem";
import type { Given } from "./grade";

export interface SavedAnswer { i: number; given: Given; tries: number; score: number; ok: boolean; hints?: number; solution?: boolean }
export interface SavedRun { v: 1; id: string; seed: number; o: number[]; n: number; refs: ItemRef[]; idx: number; answers: SavedAnswer[]; when: number }

const KEY = (id: string) => `saab-run-v1:${id}`;
const MAX_AGE = 14 * 86_400_000;

export function saveRun(r: SavedRun) { try { localStorage.setItem(KEY(r.id), JSON.stringify(r)); } catch { /* storage full or blocked: no resume */ } }
export function clearRun(id: string) { try { localStorage.removeItem(KEY(id)); } catch { /* storage blocked */ } }
export function loadRun(id: string, now = Date.now()): SavedRun | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY(id)) || "null") as SavedRun | null;
    if (!r || r.v !== 1 || r.id !== id || !Array.isArray(r.refs) || !Array.isArray(r.answers) || now - r.when > MAX_AGE) return null;
    if (!r.refs.length || r.idx < 0 || r.idx >= r.refs.length || r.answers.some((a) => a.i < 0 || a.i >= r.refs.length)) return null;
    return r;
  } catch { return null; }
}
