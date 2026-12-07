// How the home page organises the catalog: by LEVEL (who it is for), then by
// subject. The catalog's own categories (Suites, MathDrills, maths online, …)
// name where a test came from on the original site; visitors pick by level.
// Every catalog entry must be placed here (tests/levels.test.ts).

export interface Level { id: string; name: string; blurb: string; groups: { name: string; ids: string[] }[] }

export const LEVELS: Level[] = [
  { id: "grade3", name: "Grade 3", blurb: "A full year of third-grade math, topic by topic", groups: [
    { name: "Numbers and operations", ids: ["grade3-2020a-1", "grade3-2020a-2", "grade3-2020a-3", "grade3-2020a-4", "grade3-2020a-5", "grade3-a8", "grade3-2020a-6"] },
    { name: "Fractions", ids: ["grade3-ch7"] },
    { name: "Money, time and measurement", ids: ["grade3-money", "grade3-ch10", "grade3-time-temp", "grade3-ch8", "grade3-length", "grade3-customary"] },
    { name: "Geometry and data", ids: ["grade3-ch9", "grade3-ch11", "grade3-ch12", "grade3-shapes"] },
  ] },
  { id: "elementary", name: "Elementary", blurb: "Counting to long division: arithmetic, fractions, time, shapes", groups: [
    { name: "First steps", ids: ["fruit-addition", "addition-table", "multiplication-table"] },
    { name: "Arithmetic and numbers", ids: ["arithmattack", "arithmattack-original", "place-value", "long-division", "multiples-factors", "primes"] },
    { name: "Fractions", ids: ["fractions-of-a-picture", "equivalent-fractions", "compare-fractions", "mixed-whole-fractions", "fraction-attack"] },
    { name: "Time and measurement", ids: ["reading-a-clock", "converting-time", "add-subtract-time", "time-number-line", "measurement"] },
    { name: "Geometry", ids: ["area-perimeter", "shapes", "parallel-perpendicular"] },
    { name: "Word problems", ids: ["word-problems"] },
    { name: "Everything mixed", ids: ["elementary"] },
  ] },
  { id: "middle", name: "Middle & high school", blurb: "Pre-algebra to precalculus, plus MATHCOUNTS", groups: [
    { name: "Numbers", ids: ["fraction", "percent", "primef", "lcmgcd", "base", "moe-elementar", "moe-zahlenmengen"] },
    { name: "Algebra", ids: ["lineq", "factor", "roots", "moe-herausheben", "moe-binomischeFormeln", "moe-termumformen", "moe-zeinsetzen", "moe-substituieren", "moe-polynome", "moe-kuerzen", "moe-aequivalenz", "moe-loesungsmenge", "moe-definitionsmenge"] },
    { name: "Word problems and probability", ids: ["sdv", "work", "probability"] },
    { name: "Sets", ids: ["moe-duv", "moe-mengendefs"] },
    { name: "Functions and graphs", ids: ["coordinate-plot", "moe-ablesen", "moe-erkennen", "moe-grongr", "moe-eigensch", "moe-arigeo"] },
    { name: "Everything mixed", ids: ["hsm"] },
    { name: "Competition", ids: ["mathcounts", "mathcounts-bank"] },
  ] },
  { id: "college", name: "College & exams", blurb: "Calculus I–III and the actuarial exams", groups: [
    { name: "Calculus", ids: ["calculus", "moe-konvdiv", "moe-stetigunstetig", "moe-defabl", "moe-poldiff", "moe-ablerkennen", "moe-diffbar", "moe-wdiffbar", "moe-bestisin", "moe-besticos"] },
    { name: "Actuarial exams", ids: ["actuarial"] },
  ] },
  { id: "other", name: "Vocabulary, driving & your own", blurb: "SAT, TOEFL and language word lists; the California driving test; your own problem sets", groups: [
    { name: "Vocabulary", ids: ["vocab-sat", "vocab-toefl", "vocab-french", "vocab-spanish", "vocab-german", "custom-vocab"] },
    { name: "Driving", ids: ["dmv"] },
    { name: "Your own problems", ids: ["custom-set"] },
  ] },
];

export const levelOf = new Map(LEVELS.flatMap((l) => l.groups.flatMap((g) => g.ids.map((id) => [id, l.id] as const))));
export const levelCount = (l: Level) => l.groups.reduce((n, g) => n + g.ids.length, 0);
