// A test the Runner can run. Each content area exports a TestDef[] from its
// own module in lib/tests/ and lib/registry.ts collects them. Catalog
// metadata for the home page lives separately in lib/catalog.ts (kept
// light); tests/registry.test.ts checks the two agree.
import type { Problem } from "../problem";
export interface OptionGroup { label: string; choices: string[]; default?: number; notes?: (string | undefined)[] }
/** What a bank-backed test is made of, for the local admin browser (app/admin, dev only). */
export interface InspectSource { size: number; id?: string; bank?: string; keepSlot?: boolean; skill?: string }
export interface Inspect {
  kinds: { label: string; mixed: boolean; note?: string; sources: () => Promise<InspectSource[]> }[];
  answers: string[];
  /** Source `src` of kind `kind`, stored variant / slot `k`, in an answer mode, numbers from `seed`. */
  sample: (kind: number, src: number, k: number, mode: string, seed: number) => Promise<Problem | null>;
}
export interface TestDef {
  id: string;
  title: string;
  intro?: string;             // one or two sentences shown on the setup card
  // Whose work the problems are, when they aren't saab.org's (data/PROVENANCE.md): shown on the
  // setup card and the results as "<before><a href>link</a><after>".
  credit?: { before: string; link: string; href: string; after?: string };
  timed?: number;             // seconds; unlimited problems until time runs out
  options?: OptionGroup[];    // setup choices (kind, level, operation…); gen gets the chosen indices
  counts?: number[];          // problem-count choices (default 5/10/15/20/30)
  // Must be deterministic in (seed, n, opts). May be async to lazy-load a bank.
  gen: (seed: number, n: number, opts: number[]) => Problem[] | Promise<Problem[]>;
  // The same template as a generated problem (Problem.slot), with new numbers;
  // null when the template has no other version. Suites provide it.
  variant?: (seed: number, opts: number[], slot: { src: number; k: number }, typed?: boolean) => Promise<Problem | null>;
  // Fact recall (vocabulary, road rules, fixed quiz items): review asks the
  // same item again rather than a variant.
  recall?: boolean;
  // Suites describe their kinds and sources for the admin browser; other tests are sampled with gen().
  inspect?: () => Promise<Inspect | null>;
  // Pass/fail audiences (P1-3): the share of right answers that passes, and where the
  // figure comes from. Results then show PASS / NOT YET instead of a bare percent.
  passMark?: { pct: number; note: string };
  // Shown beside every score of this test (e.g. "a practice score doesn't predict an exam pass").
  scoreNote?: string;
  // Named setups shown above the options (e.g. a DMV exam simulator: 36 questions, answers at the end).
  // kind: a choice of the "Kind of problems" group; minutes: an exam time limit (submits at 0).
  // Exam mode may serve its problems grouped (in the bank's order, which keeps related templates
  // together) instead of shuffled: the SOA's grouped-vs-randomised choice.
  orderChoice?: boolean;
  presets?: { label: string; desc: string; n: number; exam?: boolean; kind?: string; minutes?: number }[];
}
