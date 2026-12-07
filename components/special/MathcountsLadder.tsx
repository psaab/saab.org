"use client";
// A MATHCOUNTS-style ladder (P2-2) from the learner's own topic levels. The rung names follow
// the competition (School → Chapter → State → National), but the thresholds are saab.org's,
// not official MATHCOUNTS criteria. "Practice next" picks the weakest topic.
import { useEffect, useState } from "react";
import { LEVELS, loadLearning, type Skill } from "@/lib/learning";

const TOPICS = ["Probability", "Geometry", "Algebra", "Counting"];
const RUNGS: { name: string; rule: string; ok: (lv: number[]) => boolean }[] = [
  { name: "School", rule: "2 topics at Familiar or better", ok: (lv) => lv.filter((l) => l >= 2).length >= 2 },
  { name: "Chapter", rule: "all 4 topics at Familiar or better", ok: (lv) => lv.every((l) => l >= 2) },
  { name: "State", rule: "all 4 topics Proficient", ok: (lv) => lv.every((l) => l >= 3) },
  { name: "National", rule: "all 4 topics Mastered", ok: (lv) => lv.every((l) => l >= 4) },
];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export default function MathcountsLadder() {
  const [skills, setSkills] = useState<Skill[] | null>(null);
  useEffect(() => { setSkills(loadLearning().skills.filter((s) => s.t === "mathcounts")); }, []);
  if (!skills) return null;
  const lv: number[] = TOPICS.map((t) => skills.find((s) => s.label === t)?.level ?? 0);
  const reached = RUNGS.filter((r) => r.ok(lv)).length;
  const weakest = TOPICS[lv.indexOf(Math.min(...lv))];
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Your ladder</h3>
      <ol className="ladder">
        {RUNGS.map((r, i) => (
          <li key={r.name} className={i < reached ? "reached" : i === reached ? "next" : undefined}>
            <strong>{i < reached ? "✓ " : ""}{r.name}</strong><span className="muted small">{r.rule}</span>
          </li>
        ))}
      </ol>
      <p className="muted small" style={{ margin: ".6rem 0" }}>
        {TOPICS.map((t, i) => `${t}: ${LEVELS[lv[i] as 0]}`).join(" · ")}. The rung names follow the competition; the rules are this site&apos;s, from your topic levels.
      </p>
      {reached < RUNGS.length && <a className="btn primary" href={`/test/mathcounts?topic=${slug(weakest)}`}>Practice next: {weakest}</a>}
    </div>
  );
}
