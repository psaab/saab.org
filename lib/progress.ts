// Local-only progress (no accounts, nothing leaves the browser).
// correct may be fractional (partial credit: puzzle boards, the factor drill).
export interface Result { suite: string; title: string; total: number; correct: number; when: number; seed: number; kind?: string; o?: string; n?: number } // o/n: options + count, to retake the same test
const KEY = "saab-progress-v1";
export function loadResults(): Result[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
export function saveResult(r: Result): boolean {
  try { localStorage.setItem(KEY, JSON.stringify([r, ...loadResults()].slice(0, 200))); return true; }
  catch { return false; } // storage full/blocked — caller shows a visible warning
}
export function clearResults() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }
