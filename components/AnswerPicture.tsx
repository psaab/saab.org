"use client";
// Interpretive feedback for a wrong typed number (P2-1, Desmos "attach
// meaning to student thinking"): where your answer sits next to the right
// one — two fraction bars for small fractions, else a number line. Nothing
// is drawn when the answer isn't a single number or the input isn't one.
import type { Problem } from "@/lib/problem";
import { useT } from "@/lib/lang";
import type { Given } from "@/lib/grade";
import { parseAnswer } from "@/lib/rng";

/** n/d with the smallest d ≤ 12 that gives v exactly, or null. */
function asFraction(v: number): [number, number] | null {
  for (let d = 1; d <= 12; d++) { const n = Math.round(v * d); if (Math.abs(n / d - v) < 1e-9) return [n, d]; }
  return null;
}
const show = (v: number, f: [number, number] | null) =>
  f && f[1] > 1 ? `${f[0] < 0 ? "−" : ""}${Math.abs(f[0])}/${f[1]}` : String(Math.round(v * 1e4) / 1e4).replace(/^-/, "−");
/** A "nice" tick step for a span. */
function niceStep(span: number) {
  const raw = span / 8, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

export default function AnswerPicture({ p, given }: { p: Problem; given: Given }) {
  const { t } = useT();
  if (p.answer === undefined || p.choices || p.fields || p.board || p.plot) return null;
  const mine = parseAnswer(given.input ?? ""), right = p.answer;
  if (mine === null || !Number.isFinite(mine) || !Number.isFinite(right) || Math.abs(mine - right) < 1e-12) return null;
  // The input's own fraction (so "6/8" stays 6/8 on its bar), else the value's.
  const typed = (given.input ?? "").trim().match(/^(-?\d+)\s*\/\s*(\d+)$/);
  const fm: [number, number] | null = typed && +typed[2] > 0 && +typed[2] <= 12 ? [+typed[1], +typed[2]] : asFraction(mine);
  const fr = asFraction(right);
  const where = mine > right ? "to the right of" : "to the left of";
  const label = `Your answer ${show(mine, fm)} is ${mine > right ? "more" : "less"} than the answer ${show(right, fr)}`;

  // Fraction bars: both between 0 and 3, denominators up to 12, at least one not whole.
  if (fm && fr && mine > 0 && right > 0 && mine <= 3 && right <= 3 && (fm[1] > 1 || fr[1] > 1)) {
    const units = Math.ceil(Math.max(mine, right) - 1e-9), W = 300, H = 22;
    const bar = (v: number, f: [number, number], tone: string, name: string, y: number) => {
      const per = W / units, parts = f[1];
      return (
        <g key={name}>
          <text x={0} y={y + 15} fontSize="12" fill="var(--ink-soft)">{name}</text>
          <g transform={`translate(70 ${y})`}>
            <rect x={0} y={0} width={(v / units) * W} height={H} fill={tone} opacity="0.85" />
            {Array.from({ length: units * parts + 1 }, (_, i) => (
              <line key={i} x1={(i * per) / parts} y1={0} x2={(i * per) / parts} y2={H} stroke="var(--ink-soft)" strokeWidth={i % parts === 0 ? 1.4 : 0.6} />
            ))}
            <rect x={0} y={0} width={W} height={H} fill="none" stroke="var(--ink-soft)" strokeWidth="1.2" />
            <text x={(v / units) * W + 4} y={H - 6} fontSize="12" fontWeight="700" fill="var(--ink)">{show(v, f)}</text>
          </g>
        </g>
      );
    };
    return (
      <div className="answerPicture">
        <svg viewBox={`0 0 ${70 + W + 40} 66`} role="img" aria-label={`${label}: shown as fraction bars, each whole divided into ${fm[1]} and ${fr[1]} parts.`}>
          {bar(mine, fm, "var(--bad)", "Yours", 4)}
          {bar(right, fr, "var(--good)", "Answer", 36)}
        </svg>
      </div>
    );
  }

  // Number line around both values.
  const lo0 = Math.min(mine, right), hi0 = Math.max(mine, right), pad = Math.max((hi0 - lo0) * 0.25, Math.abs(hi0) * 0.05, 0.5);
  const step = niceStep(hi0 - lo0 + 2 * pad), lo = Math.floor((lo0 - pad) / step) * step, hi = Math.ceil((hi0 + pad) / step) * step;
  const W = 400, X = (v: number) => 20 + ((v - lo) / (hi - lo)) * (W - 40);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t / step) * step);
  const tickLabel = (t: number) => String(Math.round(t * 1e6) / 1e6).replace(/^-/, "−");
  const close = Math.abs(X(mine) - X(right)) < 50;
  return (
    <div className="answerPicture">
      <svg viewBox={`0 0 ${W} 74`} role="img" aria-label={`${label}: your answer is ${where} the answer on the number line.`}>
        <line x1={14} y1={44} x2={W - 14} y2={44} stroke="var(--ink-soft)" strokeWidth="1.4" />
        {ticks.map((t) => <g key={t}><line x1={X(t)} y1={39} x2={X(t)} y2={49} stroke="var(--ink-soft)" /><text x={X(t)} y={64} fontSize="11" textAnchor="middle" fill="var(--muted)">{tickLabel(t)}</text></g>)}
        <circle cx={X(right)} cy={44} r="6" fill="var(--good)" />
        <text x={X(right)} y={close && right < mine ? 16 : 28} fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--good)">{t("answer {v}", { v: show(right, fr) })}</text>
        <circle cx={X(mine)} cy={44} r="6" fill="var(--bad)" />
        <text x={X(mine)} y={close && mine < right ? 16 : 28} fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--bad)">{t("yours {v}", { v: show(mine, fm) })}</text>
      </svg>
    </div>
  );
}
