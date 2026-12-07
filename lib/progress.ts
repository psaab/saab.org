// Local-only progress (no accounts, nothing leaves the browser).
// correct may be fractional (partial credit: puzzle boards, the factor drill).
// o/n: options + count, to retake the same test. partial: ended with fewer than half the problems answered.
// timed: a timed drill (total = problems answered before time ran out).
export interface Result { suite: string; title: string; total: number; correct: number; when: number; seed: number; kind?: string; o?: string; n?: number; partial?: boolean; timed?: boolean }
const KEY = "saab-progress-v1";
const MAX_RESULTS = 500;
export function loadResults(): Result[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
export function saveResult(r: Result): boolean {
  try { localStorage.setItem(KEY, JSON.stringify([r, ...loadResults()].slice(0, MAX_RESULTS))); return true; }
  catch { return false; } // storage full/blocked — caller shows a visible warning
}
export function clearResults() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }

const isResult = (x: unknown): x is Result => {
  if (!x || typeof x !== "object") return false;
  const r = x as Record<string, unknown>;
  return typeof r.suite === "string" && typeof r.title === "string"
    && typeof r.total === "number" && r.total > 0 && Number.isFinite(r.total)
    && typeof r.correct === "number" && r.correct >= 0 && r.correct <= r.total
    && typeof r.when === "number" && Number.isFinite(r.when)
    && typeof r.seed === "number" && Number.isFinite(r.seed);
};
/** Merge imported JSON runs with existing local progress (deduplicated by suite+when+seed). */
export function importResults(jsonText: string): { ok: true; added: number; rows: Result[] } | { ok: false; error: string } {
  let parsed: unknown;
  try { parsed = JSON.parse(jsonText); } catch { return { ok: false, error: "File is not valid JSON." }; }
  if (!Array.isArray(parsed)) return { ok: false, error: "Expected a JSON list of saved results." };
  const valid = parsed.filter(isResult);
  if (!valid.length && parsed.length) return { ok: false, error: "No valid progress entries found in that file." };
  const existing = loadResults();
  const seen = new Set(existing.map((r) => `${r.suite}:${r.when}:${r.seed}`));
  let added = 0;
  const merged = [...existing];
  for (const r of valid) {
    const k = `${r.suite}:${r.when}:${r.seed}`;
    if (seen.has(k)) continue;
    seen.add(k);
    merged.push({ suite: r.suite, title: r.title, total: r.total, correct: r.correct, when: r.when, seed: r.seed,
      ...(typeof r.kind === "string" ? { kind: r.kind } : {}),
      ...(typeof r.o === "string" ? { o: r.o } : {}),
      ...(typeof r.n === "number" ? { n: r.n } : {}),
      ...(r.partial === true ? { partial: true } : {}),
      ...(r.timed === true ? { timed: true } : {}),
    });
    added++;
  }
  merged.sort((a, b) => b.when - a.when);
  const trimmed = merged.slice(0, MAX_RESULTS);
  try { localStorage.setItem(KEY, JSON.stringify(trimmed)); } catch { return { ok: false, error: "Browser storage is full or blocked." }; }
  return { ok: true, added, rows: trimmed };
}
