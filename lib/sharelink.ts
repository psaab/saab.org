// Links to an exact problem set, kept short: one parameter
//   ?p=<seed in base 36>[.<option>.<option>…][-<count>]
// with the options left out when they are all the defaults and the count when
// it is the default, e.g. /test/fraction?p=1uneqx or ?p=1uneqx.2.0-15.
// Older links (?seed=…&o=…&n=…, and ?kind=…) still work.

export interface RunLink { seed?: number; o?: number[]; n?: number }

export function encodeRun(seed: number, o: number[], n: number | undefined, defaults: { o: number[]; n?: number }): string {
  let p = seed.toString(36);
  if (o.some((v, i) => v !== (defaults.o[i] ?? 0))) p += "." + o.join(".");
  if (n !== undefined && n !== defaults.n) p += "-" + n;
  return p;
}

const nums = (s: string) => (s ? s.split(".").map(Number) : []);
const ok = (x: number) => Number.isInteger(x) && x >= 0;

/** What a URL's query asks for (anything malformed is ignored). */
export function decodeRun(q: URLSearchParams): RunLink {
  const out: RunLink = {};
  const p = q.get("p");
  if (p) {
    const m = p.match(/^([0-9a-z]*)((?:\.\d+)*)(?:-(\d+))?$/);
    if (m) {
      const seed = m[1] ? parseInt(m[1], 36) : NaN;
      if (Number.isSafeInteger(seed) && seed > 0) out.seed = seed;
      const o = nums(m[2].slice(1));
      if (o.length && o.every(ok)) out.o = o;
      if (m[3]) out.n = Number(m[3]);
    }
    return out;
  }
  const seed = Number(q.get("seed")), n = Number(q.get("n"));
  if (Number.isSafeInteger(seed) && seed > 0) out.seed = seed;
  const o = nums(q.get("o") ?? q.get("kind") ?? "");
  if (o.length && o.every(ok)) out.o = o;
  if (Number.isInteger(n) && n > 0) out.n = n;
  return out;
}

/** The query keys this module reads, to clear from the address bar once read. */
export const RUN_KEYS = ["p", "seed", "o", "kind", "n"];
