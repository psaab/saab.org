// Headless-Chrome sweep: open each test, start it, answer one problem, check.
// Prints one JSON line per test, saves screenshots, and exits non-zero on any error.
//
// Usage:
//   node scripts/browser-sweep.mjs <baseUrl> <ids|presets> <outdir> [--home] [--dark]
//
// Presets (combinable with commas): all, grade3, suites, drills, timed, vocab, elementary, youngsters, moe
// Example:
//   node scripts/browser-sweep.mjs http://172.18.0.1:3100 grade3,calculus /tmp/shots --home --dark
//
// Needs Chrome with CDP on 127.0.0.1:9222 (see AGENTS.md; CDP=host:port to change it) and Node >= 22.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const rawArgs = process.argv.slice(2);
const flags = new Set(rawArgs.filter((a) => a.startsWith("--")));
const pos = rawArgs.filter((a) => !a.startsWith("--"));
const [base, idsArg, out] = pos;
if (!base || !idsArg || !out) {
  console.error("Usage: node scripts/browser-sweep.mjs <baseUrl> <ids|presets> <outdir> [--home] [--dark]");
  process.exit(2);
}
mkdirSync(out, { recursive: true });

// Read catalog IDs & categories directly from lib/catalog.ts so presets stay in sync.
const root = join(dirname(new URL(import.meta.url).pathname), "..");
const catalogSrc = readFileSync(join(root, "lib", "catalog.ts"), "utf8");
const catalog = [...catalogSrc.matchAll(/\{\s*id:\s*"([^"]+)"[^}]*category:\s*"([^"]+)"/g)]
  .map((m) => ({ id: m[1], cat: m[2] }));
const PRESET_CAT = {
  grade3: "Grade 3", suites: "Suites", drills: "MathDrills", timed: "Timed",
  vocab: "Vocabulary", elementary: "Elementary", youngsters: "Youngsters", moe: "maths online",
};
const SPECIAL = new Set(["custom-vocab", "custom-set", "addition-table", "multiplication-table"]);
const TIMED = new Set(["arithmattack", "arithmattack-original"]);

const ids = [...new Set(idsArg.split(",").flatMap((tok) => {
  const t = tok.trim();
  if (!t) return [];
  if (t === "all") return catalog.map((c) => c.id);
  if (PRESET_CAT[t]) return catalog.filter((c) => c.cat === PRESET_CAT[t]).map((c) => c.id);
  return [t];
}))];

const CDP = process.env.CDP || "127.0.0.1:9222";
const tab = await (await fetch(`http://${CDP}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0; const pending = new Map(); const logs = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + m.params.exceptionDetails.exception?.description?.slice(0, 200));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200));
  if (m.method === "Network.responseReceived" && m.params.response.status >= 400) logs.push(`HTTP ${m.params.response.status} ${m.params.response.url}`);
  if (m.method === "Network.loadingFailed" && !m.params.canceled) logs.push(`NET ${m.params.errorText}`);
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") logs.push("LOG " + m.params.entry.text.slice(0, 200) + " " + (m.params.entry.url || ""));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (expr, ms = 8000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await ev(expr)) return true;
    await sleep(100);
  }
  return false;
};
const mathWait = () => ev(`new Promise((res) => { const t0 = performance.now(); const f = () => { const p = document.querySelectorAll(".mj:not([data-done])").length; if (!p || performance.now() - t0 > 10000) res(Math.round(performance.now() - t0)); else setTimeout(f, 80); }; f(); })`);

await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable"); await send("Network.enable");
// This sweep reads the English pages: a language another check left chosen in this browser must not leak in.
await send("Page.addScriptToEvaluateOnNewDocument", { source: "document.cookie = 'saab-lang=en;path=/';" });
await send("Network.setCookie", { name: "saab-lang", value: "en", url: process.argv[2] });
await send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(out, `${name}.png`), Buffer.from(r.result.data, "base64")); };

const failures = [];
const nav = async (url) => {
  logs.length = 0;
  await send("Page.navigate", { url });
  await waitFor(`document.readyState === "complete" && !!document.querySelector("main")`, 10000);
  await sleep(150);
};

// Optional home-page check
if (flags.has("--home")) {
  await nav(`${base}/`);
  // Level picker: every level's list together must reach every catalog test.
  const home = await ev(`(async () => {
    const seen = new Set(), tiles = [...document.querySelectorAll("button.levelTile")];
    for (const t of tiles) { t.click(); await new Promise((r) => setTimeout(r, 150)); document.querySelectorAll("a.testRow").forEach((a) => seen.add(a.getAttribute("href"))); }
    return { h1: document.querySelector("h1")?.innerText, levels: tiles.length, links: seen.size };
  })()`);
  await shot("home");
  const ok = home.levels >= 4 && home.links === catalog.length && logs.length === 0;
  console.log(JSON.stringify({ check: "home", ...home, logs: [...logs], ok }));
  if (!ok) failures.push("home");
}

// Optional dark-mode cookie persistence check across reload & navigation
if (flags.has("--dark")) {
  await nav(`${base}/`);
  const before = await ev(`document.documentElement.dataset.theme`);
  await ev(`document.querySelector(".themeBtn")?.click()`);
  await sleep(150);
  const toggled = await ev(`document.documentElement.dataset.theme`);
  await nav(`${base}/progress`);
  const afterNav = await ev(`({ theme: document.documentElement.dataset.theme, btn: document.querySelector(".themeBtn")?.innerText })`);
  await shot("dark-progress");
  // Restore original theme
  if (afterNav.theme !== before) { await ev(`document.querySelector(".themeBtn")?.click()`); await sleep(100); }
  const ok = toggled !== before && afterNav.theme === toggled && logs.length === 0;
  console.log(JSON.stringify({ check: "dark-mode", before, toggled, afterNav, logs: [...logs], ok }));
  if (!ok) failures.push("dark-mode");
}

for (const tid of ids) {
  await nav(`${base}/test/${tid}`);
  if (SPECIAL.has(tid)) {
    await shot(tid + "-q");
    const ok = logs.length === 0;
    console.log(JSON.stringify({ tid, special: true, logs: [...logs], ok }));
    if (!ok) failures.push(tid);
    continue;
  }
  const hasStart = await waitFor(`[...document.querySelectorAll("button")].some(b=>(b.textContent==="Start test" || b.textContent==="Let’s go!") && !b.disabled)`, 6000);
  const started = hasStart && await ev(`(() => { const b=[...document.querySelectorAll("button")].find(b=>(b.textContent==="Start test" || b.textContent==="Let’s go!")); if(!b) return false; b.click(); return true; })()`);
  // A worked example may come first (new skills on Grade 3 / elementary tests): check it renders, then skip it.
  if (started && await waitFor(`!!document.querySelector(".exampleCard") || !!document.querySelector(".runnerCard")`, 8000)
    && await ev(`!!document.querySelector(".exampleCard")`))
    await ev(`[...document.querySelectorAll("button")].find(b=>(b.textContent==="Skip to the test" || b.textContent==="Skip to the quest"))?.click()`);
  if (started) await waitFor(`!!document.querySelector(".prompt")`, 8000);
  const qMathMs = await mathWait();
  // Images over a real network may still be loading: wait (up to 8 s) before judging them broken.
  await waitFor(`[...document.querySelectorAll(".prompt img, .choice img, .qimg, .board img")].every(i => i.complete)`, 8000);
  const info = await ev(`(() => ({ prompt: document.querySelector(".prompt")?.innerText?.slice(0,160), choices: document.querySelectorAll(".choice").length, boardRows: document.querySelectorAll(".boardRow").length,
    mathErr: document.querySelectorAll(".mj-error, [data-mjx-error], .mj:not([data-done])").length, math: document.querySelectorAll("mjx-container").length,
    imgs: [...document.querySelectorAll(".prompt img, .choice img, .qimg, .board img")].map(i=>i.complete && i.naturalWidth>0),
    alert: document.querySelector("[role=alert]")?.innerText,
    input: !!document.querySelector(".answerRow input, .fields input, table input") }))()`);
  await shot(tid + "-q");

  for (let i = 0; i < 12 && await ev(`!!document.querySelector(".tray .ptile")`); i++) {
    await ev(`document.querySelector(".boardRow > button.ptile:not(.paired)")?.click()`); await sleep(60);
    await ev(`document.querySelector(".tray .ptile")?.click()`); await sleep(60);
  }
  await ev(`(() => { const c=document.querySelector(".choice"); if(c){c.click();} else { const inp=document.querySelector(".answerRow input, .fields input"); if(inp){ const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set; document.querySelectorAll(".answerRow input, .fields input").forEach(i=>{set.call(i,"1"); i.dispatchEvent(new Event("input",{bubbles:true}));}); } } })()`);
  await sleep(120);
  await ev(`(() => { const b=[...document.querySelectorAll("button")].find(b=>(b.textContent==="Check answer" || b.textContent==="Check!")); b && b.click(); })()`);
  if (!TIMED.has(tid)) await waitFor(`!!document.querySelector(".feedback, [role=status]")`, 4000); else await sleep(200);
  const fb = await ev(`document.querySelector(".feedback, [role=status]")?.innerText?.slice(0,200)`);
  const aMathMs = await mathWait();
  const solErr = await ev(`document.querySelectorAll(".mj-error, [data-mjx-error], .mj:not([data-done])").length`);
  await shot(tid + "-a");

  const brokenImg = info.imgs.some((x) => !x);
  const ok = started && !info.alert && info.mathErr === 0 && solErr === 0 && !brokenImg && logs.length === 0 && (TIMED.has(tid) || !!fb);
  const rec = { tid, started, qMathMs, aMathMs, ...info, feedback: fb, solMathErr: solErr, logs: [...logs], ok };
  console.log(JSON.stringify(rec));
  if (!ok) failures.push(tid);
}

await fetch(`http://${CDP}/json/close/${tab.id}`);
if (failures.length) {
  console.error(`FAILED (${failures.length}): ${failures.join(", ")}`);
  process.exit(1);
}
console.error(`ALL OK (${ids.length} tests${flags.has("--home") ? " + home" : ""}${flags.has("--dark") ? " + dark-mode" : ""})`);
process.exit(0);
