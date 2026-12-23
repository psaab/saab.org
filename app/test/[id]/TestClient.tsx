"use client";
import Runner from "@/components/Runner";
import CustomVocab from "@/components/special/CustomVocab";
import CustomSet from "@/components/special/CustomSet";
import TableQuiz from "@/components/special/TableQuiz";
import MathcountsLadder from "@/components/special/MathcountsLadder";
import { TESTS } from "@/lib/registry";
import Tr from "@/components/Tr";
import type { Samples } from "@/lib/samples";

export default function TestClient({ id, samples }: { id: string; samples?: Samples | null }) {
  if (id === "custom-vocab") return <CustomVocab />;
  if (id === "custom-set") return <CustomSet />;
  if (id === "addition-table" || id === "multiplication-table") return <TableQuiz mult={id === "multiplication-table"} />;
  const t = TESTS[id];
  if (!t) return <main className="wrap"><h1><Tr>Test not found</Tr></h1></main>;
  return <Runner key={id} samples={samples ?? undefined} id={t.id} title={t.title} intro={t.intro} gen={t.gen} timed={t.timed} options={t.options} counts={t.counts} track="test" passMark={t.passMark} scoreNote={t.scoreNote} presets={t.presets} orderChoice={t.orderChoice} credit={t.credit} setupExtra={id === "mathcounts" ? <MathcountsLadder /> : undefined} />;
}
