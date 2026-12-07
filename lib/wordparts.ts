// A memory aid for vocabulary (P2-4 "mnemonic where the bank supports it" — the banks have none):
// Latin/Greek word parts found by spelling in an English word. Only long, distinctive parts are
// used, matched where they can be parts (prefixes at the start, roots inside), and a word must
// keep enough letters for the rest. Shown as "a memory aid, not always the word's history".
const PREFIX: [string, string][] = [
  ["ante", "before"], ["anti", "against"], ["bene", "well, good"], ["circum", "around"],
  ["contra", "against"], ["counter", "against"], ["extra", "beyond"], ["hyper", "over, beyond"], ["hypo", "under"],
  ["inter", "between"], ["intra", "within"], ["macro", "large"], ["magni", "great"], ["male", "bad, badly"],
  ["mal", "bad, badly"], ["micro", "small"], ["mono", "one"], ["multi", "many"], ["omni", "all"], ["pseudo", "false"],
  ["retro", "backward"], ["super", "above"], ["trans", "across"], ["poly", "many"], ["auto", "self"], ["equi", "equal"],
];
const ROOT: [string, string][] = [
  ["chron", "time"], ["graph", "write"], ["phil", "love"], ["phob", "fear"], ["path", "feeling"], 
  ["spect", "look"], ["spic", "look"], ["duct", "lead"], ["scrib", "write"], ["script", "write"],
  ["vert", "turn"], ["vers", "turn"], ["voc", "voice, call"], ["vok", "call"], ["loqu", "speak"], ["locu", "speak"], ["ambul", "walk"],
  ["anim", "mind, life"], ["bell", "war"], ["cred", "believe"], ["culp", "blame"], 
  ["frag", "break"], ["fract", "break"], ["laud", "praise"], 
  ["mort", "death"], ["pend", "hang, weigh"], ["plac", "please, calm"], ["pug", "fight"],
  ["sacr", "holy"], ["sanct", "holy"], ["sequ", "follow"], ["secu", "follow"], ["somn", "sleep"], ["soph", "wise"], 
  ["theo", "god"], ["vac", "empty"], 
  ["onym", "name"], 
  ["cis", "cut"], ["morph", "shape"],
];
// Short or common letter groups that are usually not the root in English words.
const NOT = /^(temper|tempest|temple|portion|important|opportun|vision|visit|man(?!u)|gener(?!at)|gentle|leg(?!al|is)|vers(?:e)$|very|vol(?:ume|t)|vac(?:ation)$|bell(?:y|ow)|ped(?:al|dle)|pac(?:k|e))/;

// Words where a part matches by spelling but isn't the word's origin (checked against the SAT and TOEFL lists).
const FALSE_MATCH = new Set(["antiquated", "embellish", "vivacious", "malleable", "spendthrift", "culvert", "secular", "vicissitude",
  "philistine", "intransigent", "intractable", "interment", "covert", "antic", "antics", "anticipate", "superb", "transom",
  "malice"].map((w) => w));

/** Word parts in a word: [{ part, meaning }], at most 3, longest first. */
export function wordParts(word: string): { part: string; meaning: string }[] {
  const w = word.toLowerCase().trim();
  if (!/^[a-z]{6,}$/.test(w) || FALSE_MATCH.has(w)) return [];
  const out: { part: string; meaning: string; at: number }[] = [];
  for (const [p, m] of PREFIX) if (w.startsWith(p) && w.length - p.length >= 4) { out.push({ part: `${p}-`, meaning: m, at: 0 }); break; }
  const rest = out.length ? w.slice(out[0].part.length - 1) : w;
  const off = w.length - rest.length;
  for (const [r, m] of [...ROOT].sort((a, b) => b[0].length - a[0].length)) {
    if (r.length < 4 && !["voc", "vok", "pug", "vac", "cis"].includes(r)) continue;
    const i = rest.indexOf(r);
    if (i < 0 || NOT.test(rest.slice(i)) || out.some((o) => o.at <= off + i && off + i < o.at + o.part.length)) continue;
    // A short root counts only at the start (after a prefix) or as a clear syllable.
    if (r.length < 4 && i > 2) continue;
    out.push({ part: `-${r}-`, meaning: m, at: off + i });
    if (out.length >= 3) break;
  }
  return out.sort((a, b) => a.at - b.at).map(({ part, meaning }) => ({ part, meaning }));
}
