import { SUITES } from "@/lib/generators";
import { VOCAB_LISTS, DMV_COUNT } from "@/lib/banks";

const extra = [
  { id: "dmv", title: "California Written Driving Test", category: "Suites", desc: `${DMV_COUNT} real questions collected for the California written test.` },
  ...Object.entries(VOCAB_LISTS).map(([id, v]) => ({ id, title: v.title, category: "Vocabulary", desc: `${v.rows.length.toLocaleString()} words — multiple-choice definitions.` })),
  { id: "custom-vocab", title: "Practice Your Own Vocabulary List", category: "Vocabulary", desc: "Upload a word list in your browser (never sent to a server) and get a test generated." },
  { id: "addition-table", title: "Addition Table for Youngsters", category: "Youngsters", desc: "Interactive addition table quiz." },
  { id: "multiplication-table", title: "Multiplication Table for Youngsters", category: "Youngsters", desc: "Interactive multiplication table quiz." },
];
export default function Home() {
  const all = [...Object.entries(SUITES).map(([id, s]) => ({ id, title: s.title, category: s.category, desc: s.desc })), ...extra];
  const cats = [...new Set(all.map((a) => a.category))];
  return (<main className="wrap">
    <h1>The Online Test Page — 100% free</h1>
    <p>Modern replacement for the original saab.org Perl tests: same problem quality, generated fresh in your browser. No account, no sign-up — pick a test, choose how many problems, and start. Missed problems can be redone, and every result is saved only on this device (<a href="/progress">Progress</a>).</p>
    {cats.map((c) => (<section key={c}><h2>{c}</h2><div className="grid">
      {all.filter((a) => a.category === c).map((a) => (<a key={a.id} className="tile" href={`/test/${a.id}`}><strong>{a.title}</strong><span>{a.desc}</span></a>))}
    </div></section>))}
    <section><h2>Tools &amp; worksheets</h2><div className="grid">
      <a className="tile" href="/tools"><strong>Fraction Calculator &amp; Loan Amortization</strong><span>Everyday calculators from the original site.</span></a>
      <a className="tile" href="/worksheet"><strong>Printable Worksheet Generator</strong><span>Generate a worksheet, do it on paper, check the answer key.</span></a>
    </div></section>
  </main>);
}
