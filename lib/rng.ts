// Seeded RNG (mulberry32) so tests are reproducible and shareable by seed.
export type Rng = () => number;
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const ri = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)); // inclusive int
export const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export function shuffle<T>(r: Rng, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);
export function fracStr(n: number, d: number): string { // reduced, mixed if improper
  const g = gcd(n, d) || 1; n /= g; d /= g;
  if (d < 0) { n = -n; d = -d; }
  if (d === 1) return `${n}`;
  const whole = Math.trunc(n / d), rem = Math.abs(n % d);
  return whole !== 0 && rem !== 0 ? `${whole} ${rem}/${d}` : `${n}/${d}`;
}
export function parseAnswer(s: string): number | null { // "3", "3/4", "1 1/2", "2.5", "x = 5", "$12", "25%"
  // A lone comma not followed by exactly 3 digits is a decimal comma ("2,5",
  // which some phone keypads type); otherwise commas group thousands.
  s = s.trim();
  if (/^-?\d+,(\d{1,2}|\d{4,})$/.test(s)) s = s.replace(",", ".");
  s = s.replace(/,/g, "").replace(/^[a-z]\s*=\s*/i, "").replace(/^\$/, "").replace(/%$/, "").replace(/\u2212/g, "-").trim();
  if (!s) return null;
  const mixed = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) { const w = +mixed[1], n = +mixed[2], d = +mixed[3]; return d ? w + Math.sign(w || 1) * (n / d) : null; }
  const fr = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fr) return +fr[2] ? +fr[1] / +fr[2] : null;
  const v = Number(s); return Number.isFinite(v) ? v : null;
}
// k distinct indices from [0, n) (cycles through a fresh shuffle if k > n),
// so a test never repeats a question until the bank is exhausted.
export function sampleIdx(r: Rng, n: number, k: number): number[] {
  const out: number[] = [];
  while (out.length < k && n > 0) out.push(...shuffle(r, Array.from({ length: n }, (_, i) => i)).slice(0, k - out.length));
  return out;
}
// Signed term for display: coefficient c on symbol v, e.g. (3,"y") -> "+ 3y", (-1,"y") -> "- y".
export function term(c: number, v: string, first = false): string {
  const mag = Math.abs(c) === 1 && v ? "" : `${Math.abs(c)}`;
  if (first) return `${c < 0 ? "-" : ""}${mag}${v}`;
  return `${c < 0 ? "-" : "+"} ${mag}${v}`;
}
