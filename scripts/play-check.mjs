// Headless-Chrome check of the Grade 3 daily practice (/play, docs/PLAY.md): it plays real
// sessions and the starting quiz, and checks what was saved against the same logic run in Node.
//
// Usage (after `npm run build`, with `npm run serve:static` running, and `npm test` or
// `npx tsc -p tsconfig.test.json` done so .test-build exists):
//   node scripts/play-check.mjs http://172.18.0.1:3100 <outdir>
//
// How it knows the right answers: Math.random is pinned in the page, so the session's seed is
// known, and Node builds the same problems with lib/play.ts and lib/play-gen.ts.
// QUICK=1 skips the every-lesson pass; SWEEP=1 runs only that; TRACK=<id> limits it to one track;
// SHOTS=1 saves the first question of every lesson.
// Needs Chrome with CDP on 127.0.0.1:9222 (CDP=host:port to change it) and Node >= 22.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const [base, out] = process.argv.slice(2);
if (!base || !out) { console.error("Usage: node scripts/play-check.mjs <baseUrl> <outdir>"); process.exit(2); }
mkdirSync(out, { recursive: true });
const root = join(dirname(new URL(import.meta.url).pathname), ".."), require = createRequire(import.meta.url);
require(join(root, ".test-build/tests/helpers.js"));
const { registerBank } = require(join(root, ".test-build/lib/legacy.js"));
for (const f of readdirSync(join(root, "data/banks/elementary")))
  registerBank(`elementary/${f.replace(/\.json$/, "")}`, async () => ({ default: JSON.parse(readFileSync(join(root, "data/banks/elementary", f), "utf8")) }), true);
const { TESTS } = require(join(root, ".test-build/lib/registry.js"));
const L = require(join(root, ".test-build/lib/learning.js"));
const P = require(join(root, ".test-build/lib/play.js"));
const G = require(join(root, ".test-build/lib/play-gen.js"));
const { rightInput } = require(join(root, ".test-build/lib/rightinput.js"));
const G3 = P.trackOf("grade3"), EL = P.trackOf("elementary");

const CDP = process.env.CDP || "127.0.0.1:9222", SEED = 500_000_001; // Math.floor(0.5 * 1e9) + 1
const tab = await (await fetch(`http://${CDP}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(), errs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errs.push(`console: ${d.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  if (d.method === "Network.responseReceived" && d.params.response.status >= 400) errs.push(`${d.params.response.status} ${d.params.response.url}`);
};
const cmd = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) errs.push(`eval: ${r.result.exceptionDetails.exception?.description} in ${e.slice(0, 80)}`); return r.result.result?.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (expr, what, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await ev(expr)) return true; await sleep(100); } errs.push(`timed out: ${what}`); return false; };
await cmd("Runtime.enable"); await cmd("Page.enable"); await cmd("Network.enable");
await cmd("Page.addScriptToEvaluateOnNewDocument", { source: "Math.random = () => 0.5; window.confirm = () => true; document.cookie = 'saab-lang=en;path=/';" });
const size = (w, h) => cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
const nav = async (u) => { await cmd("Page.navigate", { url: base + u }); await until("document.readyState === 'complete' && !!document.querySelector('main')", `load ${u}`); await sleep(350); };
const settled = () => until("!document.querySelector('.play span.mj:not([data-done])')", "MathJax typesetting");
const shot = async (name) => {
  await settled();
  const m = await cmd("Page.getLayoutMetrics"), h = Math.min(5000, Math.ceil(m.result.cssContentSize.height));
  const r = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: m.result.cssContentSize.width, height: h, scale: 1 } });
  writeFileSync(join(out, `${name}.png`), Buffer.from(r.result.data, "base64"));
  if (await ev("document.documentElement.scrollWidth > innerWidth + 1")) errs.push(`horizontal overflow: ${name}`);
  if (await ev("!!document.querySelector('.play .mj-error')")) errs.push(`MathJax error: ${name}`);
  if (await ev("[...document.querySelectorAll('.play img')].some((im) => im.complete && !im.naturalWidth)")) errs.push(`broken picture: ${name}`);
};
const click = async (sel, text) => {
  const ok = await ev(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const el = ${text ? `els.find((e) => e.textContent.includes(${JSON.stringify(text)}))` : "els[0]"}; if (!el) return false; el.click(); return true; })()`);
  if (!ok) errs.push(`nothing to click: ${sel}${text ? ` "${text}"` : ""}`);
  await sleep(120);
};
const store = async () => ({ learning: L.parseStore(JSON.parse((await ev("localStorage.getItem('saab-learning-v1')")) || "{}")), play: P.parsePlay(JSON.parse((await ev("localStorage.getItem('saab-play-v1')")) || "{}")) });
const setStore = (learning, play) => ev(`localStorage.setItem('saab-learning-v1', ${JSON.stringify(JSON.stringify(learning))}); localStorage.setItem('saab-play-v1', ${JSON.stringify(JSON.stringify(play))}); true`);
const check = (ok, what) => { if (!ok) errs.push(`FAILED: ${what}`); };

/** Type with the number pad (digits and its symbol keys); other characters go straight into the box. */
async function type(text, field = 0) {
  await ev(`(() => { const el = document.querySelectorAll('.plEntry')[${field}]; el.focus(); return true; })()`);
  for (const ch of text) {
    const key = ch === " " ? "space" : ch;
    const hit = await ev(`(() => { const k = [...document.querySelectorAll('.plPad .plKey')].find((b) => b.textContent === ${JSON.stringify(key)}); if (!k) return false; k.click(); return true; })()`);
    if (!hit) await ev(`(() => { const el = document.querySelectorAll('.plEntry')[${field}]; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, el.value + ${JSON.stringify(ch)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(15);
  }
}
const clearBoxes = () => ev(`(() => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; for (const el of document.querySelectorAll('.plEntry')) { set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); } return true; })()`);
/** Give an answer the way a child would: tap a choice, or type and press the tick / Check. */
async function give(p, right) {
  const g = rightInput(p);
  if (p.answerIndices) {
    for (const i of right ? g.checked : [p.choices.findIndex((_, j) => !g.checked.includes(j))]) await click(`.plChoice:nth-child(${i + 1})`);
    return click(".plBtn.primary", "Check");
  }
  if (p.choices) {
    const wrong = await ev(`[...document.querySelectorAll('.plChoice')].findIndex((b, i) => i !== ${g.picked} && !b.disabled)`);
    return click(`.plChoice:nth-child(${(right ? g.picked : wrong) + 1})`);
  }
  if (await ev("!!document.querySelector('.plYesNo')")) return click(".plYesNo", (g.input === "y") === right ? "Yes" : "No");
  await clearBoxes();
  if (p.fields) for (const [i, v] of g.fields.entries()) await type(right ? v : "98765", i);
  else await type(right ? g.input : "98765");
  await ev(`(() => { const b = document.querySelector('.plPad .plKey.go') || [...document.querySelectorAll('.plAnswer .plBtn')].pop(); b.click(); return true; })()`);
  await sleep(120);
}
const promptShown = async (p) => {
  // The first plain words of the prompt, before any formula or markup.
  const words = p.prompt.split(/[$<]|\\[(\[]/)[0].split(/\s+/).filter((w) => /^[A-Za-z]{3,}$/.test(w)).slice(0, 3);
  const text = await ev("document.querySelector('.plPrompt')?.textContent ?? ''");
  check(words.every((w) => text.includes(w)), `the page shows the expected problem (${words.join(" ")} / ${text.slice(0, 60)})`);
};

/** Play the session on screen. script(i, q): "right" | "second" (wrong, then right) | "miss" (wrong twice). */
async function playSession(tag, script, shots = false) {
  const before = await store(), now = Date.now();
  const plan = P.planSession(P.trackOf(before.play.track), before.learning, now, { target: before.play.prefs.target, focus: before.play.prefs.focus });
  const list = await G.buildSession(plan, SEED, TESTS), answers = [];
  await click(".plToday");
  await until("!!document.querySelector('.plQ')", "the session starts");
  check((await ev("document.querySelectorAll('.plSegs i').length")) === list.length, `${tag}: ${list.length} problems planned`);
  let again = 0, first = 0;
  for (let i = 0; i < list.length; i++) {
    const q = list[i], how = script(i, q), canRetry = !q.p.answerIndices && (!q.p.choices || q.p.choices.length >= 3);
    await settled(); await promptShown(q.p);
    if (shots && i === 0) await shot(`${tag}-question`);
    let score = 1;
    if (how !== "right") {
      await give(q.p, false);
      if (canRetry) {
        check(await ev("!!document.querySelector('.plFb.hint')"), `${tag} q${i + 1}: a hint after the first miss`);
        check(!(await ev("document.querySelector('.plFb.hint').textContent.includes('The answer is')")), `${tag} q${i + 1}: the hint does not give the answer`);
        if (shots && again === 0) await shot(`${tag}-hint-${q.p.choices ? "choice" : "typed"}`);
        await give(q.p, how === "second");
        score = how === "second" ? 0.5 : 0;
      } else score = 0;
    } else await give(q.p, true);
    await until("!!document.querySelector('.plFb.good, .plFb.learn')", `${tag} q${i + 1}: feedback (${how}, ${JSON.stringify(rightInput(q.p)).slice(0, 60)})`);
    check((await ev("!!document.querySelector('.plFb.good')")) === score > 0, `${tag} q${i + 1}: graded ${score > 0 ? "right" : "wrong"}`);
    if (score === 1) first++;
    if (q.group !== "again") answers.push({ ref: q.p.ref, title: q.title, label: q.label, o: q.o, score, group: q.group });
    if (score === 0 && q.group !== "again" && again < 3) {
      again++;
      const v = await G.againProblem(q, (SEED + 104_729 * again) % 2_147_483_647 || 1, TESTS);
      if (v) list.splice(Math.min(list.length, i + 3), 0, v);
      if (shots && again === 1) await shot(`${tag}-answer-shown`);
    } else if (shots && score === 0.5) await shot(`${tag}-second-try`);
    else if (shots && i === 2) await shot(`${tag}-right`);
    if (q.group === "again") check(await ev("document.querySelector('.plTag').textContent.includes('again, new numbers')"), `${tag} q${i + 1}: marked as coming back`);
    await click(".plFb .plBtn.primary");
  }
  await until("!!document.querySelector('.plScore')", `${tag}: results`);
  const want = P.recordSession(before.learning, answers, now), got = await store();
  const levels = (s) => JSON.stringify(s.skills.map((k) => [k.label, k.level, (k.proofs ?? []).length]).sort());
  check(levels(got.learning) === levels(want.store), `${tag}: saved levels match the rules (${levels(got.learning).slice(0, 200)} vs ${levels(want.store).slice(0, 200)})`);
  check(got.learning.items.length === want.store.items.length, `${tag}: ${want.store.items.length} problems queued for review`);
  check((await ev("document.querySelector('.plScore').textContent")).startsWith(`${first} of ${list.length}`), `${tag}: the score line says ${first} of ${list.length}`);
  return { plan, list, again, changes: want.changes, got };
}

for (const [w, h, tag] of [[820, 1180, "ipad"], [390, 844, "phone"]].filter((v) => (!process.env.ONLY || v[2] === process.env.ONLY) && !process.env.SWEEP)) {
  await size(w, h);
  await nav("/play"); await ev("localStorage.clear(); document.cookie = 'saab-theme=light;path=/'; true"); await nav("/play");
  await shot(`${tag}-1-welcome`);
  await ev(`(() => { const el = document.querySelector('.plText'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, 'Mia'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await click(".plBtn", "Start from the beginning");
  await shot(`${tag}-2-home`);

  // Session 1: a miss (twice wrong), a second-try right, the rest right.
  const s1 = await playSession(`${tag}-s1`, (i) => (i === 0 ? "miss" : i === 1 ? "second" : "right"), true);
  check(s1.again === 1 && s1.list.some((q) => q.group === "again"), `${tag}: the missed problem came back`);
  await shot(`${tag}-3-results`);
  await click(".plBtn", "Home");
  await shot(`${tag}-4-home-after`);

  // The skill map: an open lesson, a locked one.
  await click(".plTile", "Skill map"); await shot(`${tag}-5-map`);
  await click(".plSk:not(.locked)"); if (tag === "ipad") await shot(`${tag}-5-map-lesson`);
  await click(".plSheet .plBtn.ghost"); await click(".plSk.locked");
  check(await ev("document.querySelector('.plSheet')?.textContent.includes('Get a star in')"), `${tag}: a locked lesson says what to do first`);
  if (tag === "ipad") await shot(`${tag}-5-map-locked`);
  await click(".plSheet .plBtn.ghost"); await click(".plTop .plIcon");

  // Grown-ups: the gate, then the page.
  await click(".plTile", "Grown-ups"); if (tag === "ipad") await shot(`${tag}-6-gate`);
  await ev(`(() => { const el = document.querySelector('.plGate'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '63'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await click(".plBtn.primary", "Open");
  check(await ev("!!document.querySelector('.plStats')"), `${tag}: the grown-ups page opens with the right answer`);
  await ev("document.querySelectorAll('.plTopicRows')[0].open = true"); await shot(`${tag}-6-grownups`);

  // The starting quiz: right until the third world, then "I don't know yet" from there on.
  await click(".plBtn", "starting quiz");
  await until("!!document.querySelector('.plQ')", "the quiz starts");
  const passed = [];
  for (let i = 0, asked = 0; i !== undefined && asked < 40;) {
    const pr = G3.probes[i], qs = await G.probeProblems(pr, SEED + i * 7919, TESTS), know = pr.world < 2;
    let ok = true;
    for (const [j, q] of qs.entries()) {
      await until(`document.querySelector('.plTag')?.textContent === ${JSON.stringify(G3.worlds[pr.world].name)} && !!document.querySelector('.plQ:not(.isDone)')`, `quiz question ${i}.${j}`);
      await settled(); await promptShown(q.p); asked++;
      if (tag === "ipad" && asked === 1) await shot(`${tag}-7-quiz`);
      if (know) await give(q.p, true); else { await click(".plBtn.ghost", "I don’t know yet"); ok = false; }
      await sleep(550);
      if (!ok) break;
    }
    if (ok) passed.push(pr.topic.t);
    i = P.nextProbe(G3, i, ok);
  }
  await until("!!document.querySelector('.plToday')", "the quiz ends on the home page");
  const placed = await store();
  check(passed.length === 3, `${tag}: the quiz passed the first two worlds (${passed.join(", ")})`);
  for (const t of passed) for (const l of P.topicOf(G3, t).lessons) if (!l.challenge) check((P.levelsOf(placed.learning).get(l.key)?.level ?? 0) >= 2, `${tag}: ${l.label} starts at Familiar`);
  check(placed.play.placed.grade3 > 1, `${tag}: the quiz is marked done`);
  await shot(`${tag}-7-quiz-done`);

  // Session 2 (the next day, by moving the saved record back a day): review, confirm, prove, new.
  const back = (s) => ({ ...s, items: s.items.map((it) => ({ ...it, due: it.due - L.DAY, last: it.last - L.DAY })), skills: s.skills.map((k) => ({ ...k, last: k.last - L.DAY })) });
  await setStore(back(placed.learning), { ...placed.play, days: {} }); await nav("/play");
  const s2 = await playSession(`${tag}-s2`, () => "right");
  check(s2.plan.review.length === 2 && s2.plan.slots.some((s) => s.kind === "grow"), `${tag}: day 2 reviews both problems not right first time, and confirms lessons (${s2.plan.review.length} review; ${s2.plan.slots.map((s) => `${s.kind} ${s.lesson.label} x${s.count}`).join(", ")})`);
  if (tag === "ipad") await shot(`${tag}-8-results-day2`);

  // A lesson two right reviews from Mastered: today's session hatches its pet.
  const l0 = G3.lessons[0], l1 = G3.lessons[1], day = L.dayKey(Date.now() - 2 * L.DAY);
  const nearly = { v: 1, items: [], skills: [
    { t: l0.t, title: l0.title, label: l0.label, o: l0.o, level: 3, seen: 8, right: 8, last: Date.now() - 2 * L.DAY, prof: 1, proofs: [day, day] },
    { t: l1.t, title: l1.title, label: l1.label, o: l1.o, level: 3, seen: 5, right: 5, last: Date.now() - L.DAY, prof: 1, proofs: [day] },
  ] };
  await setStore(nearly, { ...P.emptyPlay(), name: "Mia", placed: { grade3: 1 } }); await nav("/play");
  await playSession(`${tag}-s3`, () => "right");
  const hatched = await store();
  check(hatched.play.pets.length === 1 && hatched.play.pets[0].k === l0.key, `${tag}: mastering a lesson hatched one pet`);
  check(await ev("!!document.querySelector('.plHatch')"), `${tag}: the results show the new pet`);
  await shot(`${tag}-9-hatched`);
  await click(".plBtn", "Home"); await click(".plTile", "My pets"); await shot(`${tag}-9-pets`);

  // The Elementary track: switch to it on the home page and play a first session.
  await setStore({ v: 1, items: [], skills: [] }, { ...P.emptyPlay(), name: "Mia", placed: { grade3: 1 } }); await nav("/play");
  await click(".plTrack", "Elementary");
  check((await store()).play.track === "elementary", `${tag}: the track switch is saved`);
  await shot(`${tag}-10-elementary-home`);
  const e1 = await playSession(`${tag}-e1`, (i) => (i === 0 ? "miss" : "right"), tag === "ipad");
  check(e1.got.learning.skills.some((k) => k.t === "place-value" && k.label === ""), `${tag}: Place value is recorded as the whole test`);
  await shot(`${tag}-10-elementary-results`);
  await click(".plBtn", "Home"); await click(".plTile", "Skill map"); await shot(`${tag}-10-elementary-map`);

  // Dark mode, and the home page's link.
  if (tag === "ipad") {
    await ev("document.cookie = 'saab-theme=dark;path=/'; true"); await nav("/play"); await shot(`${tag}-dark-home`);
    await click(".plTile", "Skill map"); await shot(`${tag}-dark-map`);
    await click(".plTop .plIcon"); await click(".plToday"); await until("!!document.querySelector('.plQ')", "dark session"); await shot(`${tag}-dark-question`);
    await ev("document.cookie = 'saab-theme=light;path=/'; true");
  }
  await nav("/"); check(await ev("!!document.querySelector('a[href^=\"/play?track=\"]')"), `${tag}: the home page links to /play`);
  await click('a[href^="/play?track="]'); await until("!!document.querySelector('.plToday')", "the home page's link opens the practice");
  check(!(await ev("location.search")), `${tag}: the address is left clean`);
  await shot(`${tag}-site-home`);
}

// Every kind of typed answer the pad must handle: one problem of every lesson, answered right.
await size(820, 1180);
await nav("/play"); // on the site before its storage is written
let lessons = 0;
for (const l of process.env.QUICK ? [] : P.TRACKS.flatMap((t) => t.lessons).filter((x) => !process.env.TRACK || x.track === process.env.TRACK)) {
  await setStore({ v: 1, items: [], skills: [] }, { ...P.emptyPlay(), track: l.track, placed: { [l.track]: 1 }, prefs: { ...P.DEFAULT_PREFS, unlock: true } });
  await nav(`/play?lesson=${l.track}-${l.at}#map`); // a new address each time: the same one with a hash would not reload
  // Tiles are in lesson order (two topics can both have a "Challenge").
  await ev(`(() => { document.querySelectorAll('.plSk')[${l.at}].click(); return true; })()`);
  await sleep(120);
  await click(".plSheet .plBtn.primary");
  await until("!!document.querySelector('.plQ')", `lesson ${l.name}`);
  const list = await G.buildSession(P.lessonPlan(l), SEED, TESTS);
  for (const [i, q] of list.entries()) {
    await settled(); await promptShown(q.p);
    if (process.env.SHOTS && i === 0) await shot(`lesson-${l.track}-${String(l.at).padStart(2, "0")}`);
    await give(q.p, true);
    if (await ev("[...document.querySelectorAll('.play img')].some((im) => im.complete && !im.naturalWidth)")) errs.push(`broken picture: ${l.t} ${l.name} q${i + 1}`);
    await until("!!document.querySelector('.plFb.good')", `${l.t} ${l.name} q${i + 1} graded right (${JSON.stringify(rightInput(q.p)).slice(0, 80)})`, 3000);
    if (await ev("document.documentElement.scrollWidth > innerWidth + 1")) errs.push(`horizontal overflow: ${l.t} ${l.name} q${i + 1}`);
    await click(".plFb .plBtn.primary");
  }
  await until("!!document.querySelector('.plScore')", `${l.name}: results`);
  lessons++;
}
console.log(`${lessons} lessons played from the map`);

await fetch(`http://${CDP}/json/close/${tab.id}`).catch(() => {});
const unique = [...new Set(errs)];
console.log(unique.length ? `PROBLEMS (${unique.length}):\n${unique.join("\n")}` : "play-check: no problems");
process.exit(unique.length ? 1 : 0);
