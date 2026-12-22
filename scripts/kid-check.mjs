// Headless-Chrome check of the playful look of the Elementary tests (docs/KID.md): it plays
// every test of the Elementary level the way a child would, with one miss, and checks at each
// step that the quest is on screen (the place, the buddy, the trail, the finish and its sticker)
// and that the sticker lands in the sticker book. It saves screenshots of every step.
//
// Usage (after `npm test` has built .test-build, and with the site served):
//   node scripts/kid-check.mjs <baseUrl> <outdir>
//   ONLY=primes,shapes limits it to some tests; PHONE=1 uses a phone-sized screen; DARK=1 the dark theme.
//   LOCALE=fr|es|ar plays it in that language (docs/I18N.md): the same checks against the phrase
//   book, and a failure for every sentence shown that the phrase book has no line for.
//
// How it knows the right answers: the link names the problem set (?p=<seed>-<count>), and Node
// builds the same problems from the registry.
// Needs Chrome with CDP on 127.0.0.1:9222 (CDP=host:port to change it) and Node >= 22.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const [base, out] = process.argv.slice(2);
if (!base || !out) { console.error("Usage: node scripts/kid-check.mjs <baseUrl> <outdir>"); process.exit(2); }
mkdirSync(out, { recursive: true });
const root = join(dirname(new URL(import.meta.url).pathname), ".."), require = createRequire(import.meta.url);
require(join(root, ".test-build/tests/helpers.js"));
const { registerBank } = require(join(root, ".test-build/lib/legacy.js"));
for (const f of readdirSync(join(root, "data/banks/elementary")))
  registerBank(`elementary/${f.replace(/\.json$/, "")}`, async () => ({ default: JSON.parse(readFileSync(join(root, "data/banks/elementary", f), "utf8")) }), true);
const { TESTS } = require(join(root, ".test-build/lib/registry.js"));
const K = require(join(root, ".test-build/lib/kid.js"));
const { rightInput } = require(join(root, ".test-build/lib/rightinput.js"));

const CDP = process.env.CDP || "127.0.0.1:9222", SEED = 20_260_101, N = 5;
const PHONE = !!process.env.PHONE, DARK = !!process.env.DARK, LOCALE = process.env.LOCALE || "";
const I18N = require(join(root, ".test-build/lib/i18n.js"));
// (The books a quest draws on: the interface and Elementary, and Grade 3 with its glossary.)
const book = (b) => JSON.parse(readFileSync(join(root, "data/i18n", LOCALE, b + ".json"), "utf8"));
const DICT = LOCALE ? { ...book("core"), ...book("grade3"), "@lang": LOCALE } : null;
// A line of the interface as the page shows it (a buddy line is several short lines joined by a space).
const T = (s) => (DICT ? s.split("\n").map((x) => I18N.phrase(x, DICT)).join(" ") : s.replace(/\n/g, " "));
const tab = await (await fetch(`http://${CDP}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let seq = 0; const pend = new Map(), errs = [];
let where = "";
const fail = (m) => errs.push(`${where}: ${m}`);
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") fail(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") fail(`console: ${d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300)}`);
  if (d.method === "Network.responseReceived" && d.params.response.status >= 400) fail(`${d.params.response.status} ${d.params.response.url}`);
};
const cmd = (method, params = {}) => new Promise((r) => { pend.set(++seq, r); ws.send(JSON.stringify({ id: seq, method, params })); });
const ev = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) fail(`eval: ${r.result.exceptionDetails.exception?.description} in ${e.slice(0, 80)}`); return r.result.result?.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (expr, what, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (await ev(expr)) return true; await sleep(100); } fail(`timed out: ${what}`); return false; };
const check = (ok, what) => { if (!ok) fail(`FAILED: ${what}`); return ok; };
await cmd("Runtime.enable"); await cmd("Page.enable"); await cmd("Network.enable");
await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; document.cookie = 'saab-lang=${LOCALE || "en"};path=/'; document.cookie = 'saab-theme=${DARK ? "dark" : "light"};path=/';${DARK ? " new MutationObserver(() => { if (document.documentElement && document.documentElement.dataset.theme !== 'dark') document.documentElement.dataset.theme = 'dark'; }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-theme'] });" : ""}` });
const [W, H] = PHONE ? [390, 800] : [820, 1180];
await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: PHONE });
const nav = async (u) => {
  await cmd("Page.navigate", { url: base + u }); await until("document.readyState === 'complete' && !!document.querySelector('main')", `load ${u}`);
  if (LOCALE) await until(`document.documentElement.lang === '${LOCALE}' && document.documentElement.classList.contains('i18nReady')`, `the page in ${LOCALE}`);
  await sleep(400);
};
// Sentences shown since the last call that the phrase book has no line for.
const seenMiss = new Set();
const misses = async () => {
  if (!LOCALE) return;
  for (const k of (await ev("[...(window.__i18nMiss ?? [])]")) ?? []) if (!seenMiss.has(k)) { seenMiss.add(k); fail(`not in the ${LOCALE} phrase book: ${JSON.stringify(k)}`); }
};
const settled = () => until("!document.querySelector('main span.mj:not([data-done])')", "MathJax typesetting");
const shot = async (name) => {
  await settled(); await sleep(150);
  const m = await cmd("Page.getLayoutMetrics"), h = Math.min(4000, Math.ceil(m.result.cssContentSize.height));
  // (A right-to-left page comes out shifted when Chrome captures beyond the viewport: make the viewport as tall as the page instead.)
  let r;
  if (LOCALE === "ar") {
    await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: Math.max(H, h), deviceScaleFactor: 1, mobile: PHONE });
    r = await cmd("Page.captureScreenshot", { format: "png" });
    await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: PHONE });
  } else r = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: m.result.cssContentSize.width, height: h, scale: 1 } });
  writeFileSync(join(out, `${name}.png`), Buffer.from(r.result.data, "base64"));
  await misses();
  if (LOCALE) check((await ev("document.documentElement.dir")) === (LOCALE === "ar" ? "rtl" : "ltr"), `the page's direction (${name})`);
  if (m.result.cssContentSize.width > W + 1 || (await ev("document.documentElement.scrollWidth > innerWidth + 1"))) fail(`horizontal overflow: ${name} (${Math.round(m.result.cssContentSize.width)}px wide)`);
  if (await ev("!!document.querySelector('main .mj-error')")) fail(`MathJax error: ${name}`);
  if (await ev("[...document.querySelectorAll('main img')].some((im) => im.complete && !im.naturalWidth)")) fail(`broken picture: ${name}`);
};
const click = async (sel, text) => {
  const ok = await ev(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const el = ${text ? `els.find((e) => e.textContent.includes(${JSON.stringify(text)}))` : "els[0]"}; if (!el) return false; el.click(); return true; })()`);
  if (!ok) fail(`nothing to click: ${sel}${text ? ` "${text}"` : ""}`);
  await sleep(150);
  return ok;
};
const setInput = (sel, i, v) => ev(`(() => { const el = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`);
const count = (sel) => ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const kidStore = async () => K.parseKid(JSON.parse((await ev(`localStorage.getItem(${JSON.stringify(K.KID_KEY)})`)) || "null"));

/** Answer the open problem; a wrong typed answer is given twice (the first miss only asks again). */
async function give(p, right, timed) {
  const g = rightInput(p);
  if (p.board || p.plot || p.line) return fail("a kind of answer this check cannot give");
  if (p.answerIndices) for (const i of right ? g.checked : [p.choices.findIndex((_, j) => !g.checked.includes(j))]) await click(`.choices .choiceWrap:nth-child(${i + 1}) .choice`);
  else if (p.choices) await click(`.choices .choiceWrap:nth-child(${(right ? g.picked : (g.picked + 1) % p.choices.length) + 1}) .choice`);
  else if (p.fields) for (const [i, v] of g.fields.entries()) await setInput(".fields input", i, right ? v : "98765");
  else await setInput(".answerRow input", 0, right ? g.input : "98765");
  if (timed && p.choices && !p.answerIndices) return sleep(150);
  await click(".runnerActions button.primary");
  if (!right && !timed && !(await count(".feedback"))) { // the second try
    if (p.fields) for (const [i] of g.fields.entries()) await setInput(".fields input", i, "98764"); else if (!p.choices) await setInput(".answerRow input", 0, "98764");
    await click(".runnerActions button.primary");
  }
}

const onHero = async (quest, tag) => {
  await until("!!document.querySelector('.kdHero')", "the quest's first screen");
  check((await text(".kdHero .kdPlace")).includes(T(quest.name)), `the place is named (${T(quest.name)})`);
  check((await text(".kdHero .kdBubble")).includes(T(quest.buddy)) && (await text(".kdHero .kdBubble")).includes(T(quest.story)), `the buddy ${T(quest.buddy)} tells the story`);
  check((await count(".kdHero .plPet")) === 1, "the buddy is drawn");
  check((await text(".kdHero .kdSecret")).includes(T(quest.secret)), "the buddy's secret (the idea of the quest) is told");
  // The toy: its sentence changes when a control is used (and when a pizza slice is tapped).
  check((await count(".kdToy")) === 1, "there is a toy to play with");
  const said = await text(".kdToyRead");
  await click(".kdToy button[data-more]:not(:disabled)");
  if (quest.toy === "pie") await ev("document.querySelector('.kdToy .kdSlice[aria-pressed=false]').dispatchEvent(new MouseEvent('click', { bubbles: true })); true");
  const now = await text(".kdToyRead");
  check(said.length > 10 && now.length > 10 && now !== said, `the toy answers when it is played with (${said.slice(0, 30)} / ${now.slice(0, 30)})`);
  await shot(`${tag}-1-start`);
};

async function playTest(tid) {
  const def = TESTS[tid], quest = K.questOf(tid), opts = (def.options ?? []).map((g) => g.default ?? 0);
  where = tid;
  await nav(`/test/${tid}?p=${SEED.toString(36)}${def.timed ? "" : `-${N}`}`);
  await onHero(quest, tid);
  check((await text(".startBtn")).includes(T("Let’s go!")), `the start button says ${T("Let’s go!")}`);
  await click(".startBtn");
  await until(`!!document.querySelector('.examShell') || [...document.querySelectorAll('button')].some((b) => b.textContent.includes(${JSON.stringify(T("Skip to the quest"))}))`, "the run or its worked example");
  if (!(await count(".examShell"))) { await shot(`${tid}-2-example`); check((await count(".kd .kdBuddy")) === 1, "the buddy introduces the worked example"); await click("button", T("Skip to the quest")); }
  await until("!!document.querySelector('.examShell.kd')", "the playful run screen");
  // A test with a fixed length ignores the count in the link: the trail says how long the run is.
  const n = def.timed ? 4 : await count(".kdTrail li"), ps = await def.gen(SEED, def.timed ? 400 : n, opts);
  check(def.timed || n >= N, "the trail has a place for every problem");
  let got = 0;
  for (let i = 0; i < n; i++) {
    const p = ps[i], right = i !== 1;
    await settled();
    await until(`document.querySelectorAll('.kdTrail .kdItem:not(.off)').length === ${def.timed ? 1 : got} || ${!!def.timed}`, `problem ${i + 1} is open`);
    const words = p.prompt.split(/[$<]|\\[(\[]/)[0].split(/\s+/).filter((w) => /^[A-Za-z]{3,}$/.test(w)).slice(0, 3), shown = await text(".prompt");
    check(LOCALE ? !words.length || shown.trim().length > 0 : words.every((w) => shown.includes(w)), `problem ${i + 1} is the expected one (${words.join(" ")} / ${shown.slice(0, 50)})`);
    check((await text(".kdRunTop .kdBubble")).length > T(quest.buddy).length + 3, `the buddy says something on problem ${i + 1}`);
    if (i === 0) await shot(`${tid}-3-problem`);
    await give(p, right, !!def.timed);
    if (right) got++;
    if (def.timed) { await until(`(document.querySelector('.kdCount')?.textContent ?? '').includes('${got}')`, `${got} collected after answer ${i + 1}`, 3000); continue; }
    await until("!!document.querySelector('.feedback')", `problem ${i + 1} is marked`);
    check((await count(".feedback.isRight")) === (right ? 1 : 0), `problem ${i + 1} is marked ${right ? "right" : "wrong"}`);
    check((await count(".kdTrail li.got")) === got, `${got} collected after problem ${i + 1}`);
    check((await count(".kdRunTop .kdConfetti")) === (right ? 1 : 0), `confetti only for a right answer (problem ${i + 1})`);
    check((await count(".feedback .kdRemember")) === (right ? 0 : 1), `the secret comes back after a miss only (problem ${i + 1})`);
    if (i === 0) await shot(`${tid}-4-right`);
    if (i === 1) await shot(`${tid}-5-miss`);
    await click(".runnerActions button.primary");
  }
  if (def.timed) { await shot(`${tid}-4-run`); await click(".endBtn"); }
  await until("!!document.querySelector('.kdFinish')", "the finish screen");
  const tier = K.tierOf(got, n);
  check((await ev("document.querySelector('.kdFinish')?.dataset.tier")) === String(tier), `the finish shows ${K.TIER_NAME[tier]}`);
  check((await count(".kdFinish .plStars svg.on")) === tier, `${tier} stars`);
  check((await count(".kdFinish .kdHaul .kdItem")) === got, `${got} ${quest.many} shown`);
  check((await kidStore()).stickers[tid]?.tier === tier, "the sticker is saved");
  check(quest.facts.map(T).includes((await text(".kdFinish .kdFact")).replace(T("Did you know?"), "").trim()), "a fact about the topic is told at the finish");
  await shot(`${tid}-6-finish`);
}

async function playTable(tid) {
  where = tid;
  const quest = K.questOf(tid), mult = tid === "multiplication-table";
  await nav(`/test/${tid}`);
  await onHero(quest, tid);
  const cells = await count(".tq td input");
  for (let k = 0; k < cells; k++) { const a = Math.floor(k / 4), b = k % 4; await setInput(".tq td input", k, String(k === 5 ? 99 : mult ? a * b : a + b)); }
  await click("button.primary", T("Check my table"));
  check((await count(".kdBuddy.kind")) === 1 && (await count(".kdHaul .kdItem")) === cells - 1, "after one wrong box the buddy counts what is right");
  await shot(`${tid}-2-check`);
  await setInput(".tq td input", 5, String(mult ? 1 : 2));
  await click("button.primary", T("Check my corrections"));
  await until("!!document.querySelector('.kdFinish')", "the finish screen");
  check((await ev("document.querySelector('.kdFinish')?.dataset.tier")) === "2", "two checks win silver");
  check((await kidStore()).stickers[tid]?.tier === 2, "the sticker is saved");
  await shot(`${tid}-6-finish`);
}

const only = process.env.ONLY?.split(",");
// LEVEL=grade3 plays the Grade 3 quests (English only); the default is the Elementary level.
const LEVEL = process.env.LEVEL || "elementary", LEVEL_IDS = K.questsOfLevel(LEVEL).map((x) => x.id);
const ids = LEVEL_IDS.filter((t) => !only || only.includes(t));
check(LEVEL_IDS.length > 0 && K.KID_IDS.every((t) => K.questOf(t)), "every test of the level has a quest");
await nav("/"); await ev("localStorage.clear(); true");
for (const tid of ids) {
  const before = errs.length;
  if (tid.endsWith("-table")) await playTable(tid); else await playTest(tid);
  console.log(`${errs.length === before ? "ok  " : "FAIL"} ${tid}`);
}

// The sticker book on the home page, and the switch back to the plain look.
where = "home";
await nav(`/?level=${LEVEL}`);
await until("!!document.querySelector('.kdBook')", "the sticker book");
check((await count(".kdBook .kdBookSlot")) === LEVEL_IDS.length, "a place for every Elementary test");
check((await count(".kdBook .kdSticker:not(.t0)")) === ids.length, `${ids.length} stickers won`);
check((await count(".testRow.kdRow")) === LEVEL_IDS.length, "every Elementary test is listed as a quest");
await shot("home");
where = "plain look";
await nav(`/test/${ids[0]}`);
await until("!!document.querySelector('.kdHero')", "the quest's first screen");
await ev("document.querySelector('.kdGrown') && (document.querySelector('.kdGrown').open = true)");
await click("button.link", T("Use the plain look on this device"));
check((await count(".kdHero")) === 0 && (await count(".kd")) === 0, "the plain look has no quest");
await shot("plain");
await nav(`/?level=${LEVEL}`);
check((await count(".kdBook")) === 0 && (await count(".kdRow")) === 0, "the plain home page has no quests");
await nav(`/test/${ids[0]}`);
await click("button.link", T("Switch to the playful look"));
check((await count(".kdHero")) === 1, "the playful look comes back");

await fetch(`http://${CDP}/json/close/${tab.id}`).catch(() => {});
ws.close();
const unique = [...new Set(errs)];
for (const e of unique) console.log(e);
console.log(unique.length ? `${unique.length} problems` : "no problems");
process.exit(unique.length ? 1 : 0);
