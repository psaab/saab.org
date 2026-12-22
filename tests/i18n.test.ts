// Other languages (lib/i18n.ts, docs/I18N.md): the phrase-book lookup,
// numbers in words, and that the three phrase books hold a well-formed line for every sentence
// the site can show.
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import "./helpers.js";
import { LANGS, bookOf, isTranslatedPath, pageLang, testOfPath, keepSums, keysOf, langCookie, phrase, pieces, slotsOf, termSet, translate, westernDigits, type Dict } from "../lib/i18n.js";
import { grade, said } from "../lib/grade.js";
import { parseEnglishNumber, spellNumber } from "../lib/numwords.js";
import { BOOK_NAMES, catalog } from "../scripts/i18n-extract.js";

test("i18n: a sentence's key has a slot for every number and formula", () => {
  assert.deepEqual(keysOf("The minute hand is at $35$ and the hour hand is between $4$ and $5$."), ["The minute hand is at ⟦1⟧ and the hour hand is between ⟦2⟧ and ⟦3⟧."]);
  // The same key whatever the numbers, and whether a number is a formula or plain text.
  assert.deepEqual(keysOf("Find the number of minutes in $3 \\text{ h } 3 \\text{ min}$."), keysOf("Find the number of minutes in $5 \\text{ h } 30 \\text{ min}$."));
  assert.deepEqual(keysOf("There are 12 apples."), keysOf("There are $7$ apples."));
  // Words inside an inline formula are taken out of it, so a translation can move them.
  assert.deepEqual(keysOf("$25 \\text{ minutes past } 3$"), ["⟦1⟧ minutes past ⟦2⟧"]);
  // Lines and blocks of imported HTML are units of their own; a bare formula is not a unit.
  assert.deepEqual(keysOf("What is the sum?<br>\\( 3 + 4 \\)<div>Do not put a comma in your answer</div>", true), ["What is the sum?", "Do not put a comma in your answer"]);
  assert.deepEqual(keysOf("Find:\n$$3 + 4$$"), ["Find:"]);
  assert.deepEqual(keysOf("Divide $$314 \\div 60$$ to see the answer."), ["Divide ⟦1⟧ to see the answer."]);
  // A list of letters a test drew is a slot; a number in words is spelled by rule, not looked up.
  assert.deepEqual(keysOf("The letters that have perpendicular segments are T, L, E."), ["The letters that have perpendicular segments are ⟦1⟧."]);
  assert.deepEqual(keysOf("one hundred forty two thousand three hundred nine"), []);
  // Words in a displayed formula stay there and are looked up where they stand.
  assert.deepEqual([...new Set(keysOf("$$3 \\text{ h } + 4 \\text{ h } = 7 \\text{ h}$$"))], ["h"]);
  assert.equal(pieces("$3 + 4$").every((p) => typeof p === "string"), true);
});

test("i18n: a translation is filled with the sentence's own numbers, and what has none stays English", () => {
  const fr: Dict = { "@lang": "fr", "⟦1⟧ minutes past ⟦2⟧": "⟦2⟧ h ⟦1⟧", "What is the time on the clock below?": "Quelle heure est-il sur l’horloge ?", h: "heures",
    "The answer is ⟦1⟧.": "La réponse est ⟦1⟧.", "{n} of {total} right": "{n} sur {total}" };
  assert.equal(translate("$25 \\text{ minutes past } 3$", fr), "$3$ h $25$");
  assert.equal(translate("What is the time on the clock below?\nThe answer is $7$.", fr), "Quelle heure est-il sur l’horloge ?\nLa réponse est $7$.");
  assert.equal(translate("$$3 \\text{ h } + 4 \\text{ h}$$", fr), "$$3 \\text{ heures } + 4 \\text{ heures}$$");
  const missed: string[] = [];
  assert.equal(translate("Nobody translated this. The answer is $7$.", fr, false, (k) => missed.push(k)), "Nobody translated this. The answer is $7$.");
  assert.deepEqual(missed, ["Nobody translated this. The answer is ⟦1⟧."]);
  assert.equal(translate("two hundred sixteen", fr), "deux cent seize");
  assert.equal(translate("\\( 5 \\) <b>The answer is 3.</b><br> x", fr, true), "\\( 5 \\) <b>The answer is 3.</b><br> x"); // tags are part of a key
  assert.equal(phrase("{n} of {total} right", fr, { n: 4, total: 5 }), "4 sur 5");
  assert.equal(phrase("{n} of {total} right", null, { n: 4, total: 5 }), "4 of 5 right");
  assert.equal(translate("anything", null), "anything");
  // Right to left: a sum keeps its order.
  const ar: Dict = { "@lang": "ar", "Check: {sum}.": "تحقق: {sum}.", "So ⟦1⟧ + ⟦2⟧ = ⟦3⟧ apples.": "إذن ⟦1⟧ + ⟦2⟧ = ⟦3⟧ تفاحات." };
  assert.equal(translate("So $3$ + $4$ = $7$ apples.", ar), "إذن \u2066$3$ + $4$ = $7$\u2069 تفاحات.");
  assert.equal(phrase("Check: {sum}.", ar, { sum: "5 × 3 + 2 = 17" }), "تحقق: \u20665 × 3 + 2 = 17\u2069.");
  assert.equal(keepSums("الساعة 3:55 ثم 1 3/4 فطيرة"), "الساعة 3:55 ثم \u20661 3/4\u2069 فطيرة");
});

test("i18n: numbers in words, cookies and digits", () => {
  assert.equal(parseEnglishNumber("one hundred forty two thousand three hundred nine"), 142309);
  assert.equal(parseEnglishNumber("seventy five thousand forty seven"), 75047);
  assert.equal(parseEnglishNumber("one of these"), null);
  const say = (n: number) => [spellNumber(n, "fr"), spellNumber(n, "es"), spellNumber(n, "ar")];
  assert.deepEqual(say(0), ["zéro", "cero", "صفر"]);
  assert.deepEqual(say(21), ["vingt et un", "veintiuno", "واحد وعشرون"]);
  assert.deepEqual(say(71), ["soixante et onze", "setenta y uno", "واحد وسبعون"]);
  assert.deepEqual(say(80), ["quatre-vingts", "ochenta", "ثمانون"]);
  assert.deepEqual(say(99), ["quatre-vingt-dix-neuf", "noventa y nueve", "تسعة وتسعون"]);
  assert.deepEqual(say(100), ["cent", "cien", "مئة"]);
  assert.deepEqual(say(200), ["deux cents", "doscientos", "مئتان"]);
  assert.deepEqual(say(216), ["deux cent seize", "doscientos dieciséis", "مئتان وستة عشر"]);
  assert.deepEqual(say(1000), ["mille", "mil", "ألف"]);
  assert.deepEqual(say(2005), ["deux mille cinq", "dos mil cinco", "ألفان وخمسة"]);
  assert.deepEqual(say(21000), ["vingt et un mille", "veintiún mil", "واحد وعشرون ألفاً"]);
  assert.deepEqual(say(80000), ["quatre-vingt mille", "ochenta mil", "ثمانون ألفاً"]);
  assert.deepEqual(say(142309), ["cent quarante-deux mille trois cent neuf", "ciento cuarenta y dos mil trescientos nueve", "مئة واثنان وأربعون ألفاً وثلاثمئة وتسعة"]);
  assert.deepEqual(say(300000), ["trois cent mille", "trescientos mil", "ثلاثمئة ألف"]);
  assert.deepEqual(say(7003), ["sept mille trois", "siete mil tres", "سبعة آلاف وثلاثة"]);
  assert.equal(spellNumber(5, "en"), null);
  assert.equal(spellNumber(1_000_000, "fr"), null);
  assert.deepEqual([langCookie("a=1; saab-lang=ar"), langCookie("saab-lang=xx"), langCookie(null), langCookie("xsaab-lang=fr")], ["ar", "en", "en", "en"]);
  assert.equal(westernDigits("٣٫٥ و ۱۲"), "3.5 و 12");
  // Every page is shown in the chosen language but the maintainer's own tools.
  assert.deepEqual(["/", "/index.html", "/test/primes", "/test/primes/", "/test/fraction.html", "/play", "/progress/log", "/worksheet"].map(isTranslatedPath), [true, true, true, true, true, true, true, true]);
  assert.deepEqual(["/admin", "/admin/t/primes", "/cms", "/cms/"].map(isTranslatedPath), [false, false, false, false]);
  assert.deepEqual([pageLang("/test/primes", "ar"), pageLang("/play", "ar"), pageLang("/cms", "ar")], ["ar", "ar", "en"]);
  // Each part of the site has its own phrase book; the Elementary tests are in "core".
  assert.deepEqual(["primes", "fraction", "grade3-money", "hsm", "mathcounts-bank", "calculus", "moe-defabl", "actuarial", "dmv"].map(bookOf), [null, "drills", "grade3", "hsm", "mathcounts", "calculus", "drills", "actuarial", "other"]);
  assert.deepEqual([testOfPath("/test/fraction"), testOfPath("/test/fraction.html"), testOfPath("/play")], ["fraction", "fraction", null]);
});

test("i18n: an expression is not a sentence, and a word list's words are not translated", () => {
  assert.deepEqual(keysOf("(x - 3)(x + 2)^2"), []);
  assert.deepEqual(keysOf("<i>h</i><sup>2</sup> + 3 <i>h</i> ↔ <i>h</i> (<i>h</i> + 3)", true), []);
  assert.deepEqual(keysOf("R 3"), ["R ⟦1⟧"]);
  assert.deepEqual(keysOf("e.g. 3/4"), ["e.g. ⟦1⟧/⟦2⟧"]);
  const fr: Dict = { "@lang": "fr", "What does “⟦1⟧” mean?": "Que signifie « ⟦1⟧ » ?", "The word “fraction” is old.": "Le mot « fraction » est ancien." };
  assert.equal(translate("What does “cumbersome” mean?", fr), "Que signifie « cumbersome » ?");
  assert.equal(translate("The word “fraction” is old.", fr), "Le mot « fraction » est ancien.");
});

test("i18n: a Grade 3 line is cut into sentences, with the words it drew as named slots", () => {
  const terms = termSet(["Nora", "Omar", "Ava"], ["comic book", "kite", "stickers", "park"]);
  const keys = (s: string) => keysOf(s, false, terms);
  assert.deepEqual(keys("Nora buys a comic book for \\$3. Omar buys a kite for \\$5; how much do they spend?"),
    ["⟦n1⟧ buys a ⟦t1⟧ for \\$⟦1⟧.", "⟦n1⟧ buys a ⟦t1⟧ for \\$⟦1⟧", "how much do they spend?"]);
  assert.deepEqual(keys("Ava has two hundred six stickers."), ["⟦n1⟧ has ⟦w1⟧ ⟦t1⟧."]);
  assert.deepEqual(keys("Point K is on segment CU. The sum is 5 + 7 = 12."), ["Point ⟦1⟧ is on segment ⟦2⟧.", "The sum is ⟦1⟧."]);
  assert.deepEqual(keys("It is 8:15 a.m. Omar walks to the park."), ["It is ⟦1⟧ a.m. ⟦n1⟧ walks to the ⟦t1⟧."], "an abbreviation's dot ends nothing");

  const fr: Dict = {
    "@lang": "fr", "@n:Nora": "Nora|f", "@n:Omar": "Omar|m", "@n:Ava": "Ava|f",
    "@t:comic book": "bande dessinée|f|the=la bande dessinée|a=une bande dessinée|of=de la bande dessinée|to=à la bande dessinée",
    "@t:kite": "cerf-volant|m|the=le cerf-volant|a=un cerf-volant|of=du cerf-volant|to=au cerf-volant",
    "@t:stickers": "autocollants|m|the=les autocollants|a=des autocollants|of=des autocollants|to=aux autocollants",
    "@t:park": "parc|m|the=le parc|a=un parc|of=du parc|to=au parc",
    "⟦n1⟧ buys a ⟦t1⟧ for \\$⟦1⟧.": "⟦n1⟧ achète ⟦t1.a⟧ pour \\$⟦1⟧.",
    "⟦n1⟧ buys a ⟦t1⟧ for \\$⟦1⟧": "⟦n1⟧ achète ⟦t1.a⟧ pour \\$⟦1⟧",
    "how much do they spend?": "combien dépensent-ils ?",
    "⟦n1⟧ has ⟦w1⟧ ⟦t1⟧.": "⟦n1⟧ a ⟦w1⟧ ⟦t1⟧, et {n1:il|elle} est {n1:content|contente}.",
    "⟦n1⟧ walks to the ⟦t1⟧.": "⟦n1⟧ va ⟦t1.to⟧.",
    "The ⟦t1⟧ of ⟦n1⟧ is red.": "{t1:Le|La} ⟦t1⟧ de ⟦n1⟧ est rouge.",
    "Omar has a kite.": "Omar a son cerf-volant à lui.",
  };
  const miss: string[] = [];
  const tr = (s: string) => translate(s, fr, false, (k) => miss.push(k));
  // One sentence for every name and thing; the article and the agreement come from the glossary.
  assert.equal(tr("Nora buys a comic book for \\$3. Omar buys a kite for \\$5; how much do they spend?"),
    "Nora achète une bande dessinée pour \\$3. Omar achète un cerf-volant pour \\$5; combien dépensent-ils ?");
  // Answers that were ticked are shown joined by "; ": each is its own line, in every book.
  assert.equal(translate("It is even; It ends in 0", { "@lang": "es", "It is even": "Es par", "It ends in ⟦1⟧": "Termina en ⟦1⟧" }), "Es par; Termina en 0");
  assert.equal(tr("Ava has two hundred six stickers."), "Ava a deux cent six autocollants, et elle est contente.");
  assert.equal(tr("Omar walks to the park."), "Omar va au parc.");
  assert.equal(tr("The comic book of Nora is red."), "La bande dessinée de Nora est rouge.");
  assert.equal(tr("The kite of Ava is red."), "Le cerf-volant d’Ava est rouge.", "French elides before a vowel");
  assert.equal(tr("Omar has a kite."), "Omar a son cerf-volant à lui.", "a line of its own comes first");
  assert.deepEqual(miss, []);
  // A sentence with no line stays English and is reported by the key that would translate it.
  assert.equal(tr("Ava flies a kite. Omar walks to the park."), "Ava flies a kite. Omar va au parc.");
  assert.deepEqual(miss, ["⟦n1⟧ flies a ⟦t1⟧."]);
});

test("i18n: a word answer may be typed in the page's language", () => {
  const p = { prompt: "Is 7 odd or even?", accept: ["odd"], solution: "" } as unknown as Parameters<typeof grade>[0];
  const ok = (input: string) => grade(p, { input });
  const before = said.in;
  try {
    said.in = null;
    assert.equal(ok("impair"), false);
    said.in = (a) => ({ odd: "impair", even: "pair" } as Record<string, string>)[a] ?? a;
    assert.equal(ok("Impair"), true);
    assert.equal(ok("odd"), true, "English still counts");
    assert.equal(ok("pair"), false);
    said.in = (a) => (a === "odd" ? "فرديّ" : a);
    assert.equal(ok("فردي"), true, "without the marks");
  } finally { said.in = before; }
});

// Each book against a fresh listing of what its part of the site can show. (A few seeds: the
// listing `npm run i18n` translates from uses more, of which these are the first.)
for (const book of BOOK_NAMES) test(`i18n: the "${book}" phrase books hold every sentence, with the same slots`, async () => {
  const keys = [...(await catalog(book === "grade3" ? 5 : 12, [book]))[book].keys()];
  if (book === "core") assert.ok(keys.length > 2500, `${keys.length} sentences`);
  const parts = (re: RegExp, s: string) => (s.match(re) ?? []).sort().join(" ");
  for (const lang of LANGS.filter((l) => l !== "en")) {
    const read = (b: string) => JSON.parse(readFileSync(`data/i18n/${lang}/${b}.json`, "utf8")) as Dict;
    const dict = read(book), core = book === "core" ? dict : read("core");
    const missing = keys.filter((k) => !(k in dict) && !(k in core));
    assert.deepEqual(missing.slice(0, 5), [], `${lang}/${book}: ${missing.length} sentences have no line (npm run i18n lists them)`);
    const named = (s: string) => [...new Set([...s.matchAll(/⟦([ntw]\d+)(?:\.(\w+))?⟧/g)].map((m) => { assert.ok(!m[2] || (m[1][0] === "t" && /^(?:the|a|of|to)$/.test(m[2])), `${lang}: the form of ${m[0]} in ${k0}`); return m[1]; }))];
    let k0 = "";
    for (const [k, v] of Object.entries(dict)) {
      k0 = k;
      assert.ok(typeof v === "string" && v.trim(), `${lang}: an empty line for ${k}`);
      if (/^@[nt]:/.test(k)) { // the glossary: word|m or f|the=…
        const [word, gender, ...forms] = v.split("|");
        assert.ok(word.trim() && /^[mf]$/.test(gender) && forms.every((f) => /^(?:the|a|of|to)=\S/.test(f)), `${lang}: the glossary line of ${k}`);
        continue;
      }
      if (/^@w:/.test(k)) { // a word list's note: the explanation, then the example kept as written
        assert.ok(!/[$\\<>{}|\n]/.test(v), `${lang}: the characters of ${k}`);
        if (lang === "ar") assert.ok(/[\u0600-\u06FF]/.test(v) && !/[٠-٩]/.test(v), `${lang}: Arabic, with Western digits: ${k}`);
        continue;
      }
      if (/^@[dc]:/.test(k)) { // a word list: a meaning, or a word asked by
        assert.ok(!/[\n|⟦]/.test(v), `${lang}: the line of ${k}`);
        assert.ok(k[1] === "c" || v !== k.slice(3) || k.split(" ").length < 3, `${lang}: left in English: ${k}`);
        if (lang === "ar") assert.ok(/[\u0600-\u06FF]/.test(v) && !/[٠-٩]/.test(v), `${lang}: Arabic, with Western digits: ${k}`);
        continue;
      }
      assert.ok(v !== k || new Set(k.replace(/<[^>]+>|⟦\w+⟧|\\[a-zA-Z]+/g, "").match(/[A-Za-z]{4,}/g) ?? []).size < 4, `${lang}: left in English: ${k}`);
      const have = named(v), want = named(k);
      assert.ok(have.every((n) => want.includes(n)) && want.every((n) => n[0] === "t" || have.includes(n)), `${lang}: the named slots of ${k}`);
      for (const m of v.matchAll(/\{([nt]\d+):[^{}|]*\|[^{}|]*\}/g)) assert.ok(want.includes(m[1]), `${lang}: the choice ${m[0]} of ${k}`);
      assert.deepEqual(slotsOf(v), slotsOf(k), `${lang}: the slots of ${k}`);
      assert.equal(parts(/\{\w+\}/g, v), parts(/\{\w+\}/g, k), `${lang}: the {names} of ${k}`);
      assert.equal(parts(/<\/?\w+[^>]*>/g, v), parts(/<\/?\w+[^>]*>/g, k), `${lang}: the tags of ${k}`);
      assert.ok(!/[٠-٩]/.test(v), `${lang}: Western digits only in ${k}`);
    }
  }
});

test("i18n: a word list shows its meanings, and the word asked by, in the reader's language", () => {
  const d: Dict = { "@lang": "fr", "@d:former occupant of a post": "ancien titulaire d’un poste", "@d:polluted": "pollué", "@c:sensitive": "sensible", "@c:simple": "simple (fr)",
    "@d:tube in which glass, etc. makes patterns": "tube à motifs",
    "What does “⟦1⟧” mean?": "Que signifie « ⟦1⟧ » ?", "“⟦1⟧” is what “⟦2⟧” means.": "« ⟦1⟧ » est le sens de « ⟦2⟧ ».",
    "What is the German for “⟦1⟧”?": "Comment dit-on « ⟦1⟧ » en allemand ?", "What is the French for “⟦1⟧”?": "Comment dit-on « ⟦1⟧ » en français ?",
    "“⟦1⟧” is the German for “⟦2⟧”.": "« ⟦1⟧ » est le mot allemand pour « ⟦2⟧ »." };
  const missed: string[] = [], tr = (s: string, g?: string) => translate(s, d, false, (k) => missed.push(k), g);
  // An English list: the meanings, never the word (even one that is also some word's meaning).
  assert.equal(tr("former occupant of a post", "meaning"), "ancien titulaire d’un poste");
  assert.equal(tr("What does “polluted” mean?", "meaning"), "Que signifie « polluted » ?");
  assert.equal(tr("“polluted” is what “contaminated” means.", "meaning"), "« pollué » est le sens de « contaminated ».");
  assert.equal(tr("“predecessor” — former occupant of a post. From Latin prae-. Example: She praised her predecessor.", "meaning"),
    "“predecessor” — ancien titulaire d’un poste. From Latin prae-. Example: She praised her predecessor.");
  assert.equal(tr("“kaleidoscope” — tube in which glass, etc. makes patterns. A note.", "meaning"), "“kaleidoscope” — tube à motifs. A note.");
  // A language list: the English word asked by, never the answers (a French "simple" is not the meaning "simple").
  assert.equal(tr("What is the German for “sensitive”?", "de"), "Comment dit-on « sensible » en allemand ?");
  assert.equal(tr("“empfindlich” is the German for “sensitive”.", "de"), "« empfindlich » est le mot allemand pour « sensible ».");
  assert.equal(tr("polluted", "de"), "polluted");
  assert.equal(tr("“sensitive” — empfindlich. Think of English “sensitive”.", "de"), "“sensible” — empfindlich. Think of English “sensitive”.");
  // The language being learned is the reader's own: the word asked by would be the answer.
  assert.equal(tr("What is the French for “sensitive”?", "fr"), "Comment dit-on « sensitive » en français ?");
  // The note on a word has a line of its own, found by the word and its meaning.
  const n: Dict = { ...d, "@w:m:predecessor\tformer occupant of a post": "Du latin prae-. Exemple : She praised her predecessor. — Elle a salué son prédécesseur.",
    "@w:de:sensitive\tempfindlich": "Pensez à “sensitive”. Exemple : Er ist empfindlich. — Il est sensible.", "@w:fr:sensitive\tsusceptible": "Même forme au féminin." };
  assert.equal(translate("“predecessor” — former occupant of a post. From Latin prae-. Example: She praised her predecessor.", n, false, undefined, "meaning"),
    "“predecessor” — ancien titulaire d’un poste. Du latin prae-. Exemple : She praised her predecessor. — Elle a salué son prédécesseur.");
  assert.equal(translate("“sensitive” — empfindlich. Think of “sensitive”. Example: Er ist empfindlich. — He is sensitive.", n, false, undefined, "de"),
    "“sensible” — empfindlich. Pensez à “sensitive”. Exemple : Er ist empfindlich. — Il est sensible.");
  // (The reader's own language: the word asked by stays, the note is still theirs.)
  assert.equal(translate("“sensitive” — susceptible. Same form in the feminine.", n, false, undefined, "fr"), "“sensitive” — susceptible. Même forme au féminin.");
  // No list: nothing is looked up as a meaning.
  assert.equal(translate("polluted", d), "polluted");
  assert.deepEqual(missed.filter((k) => !/^polluted$/.test(k)), []);
});
