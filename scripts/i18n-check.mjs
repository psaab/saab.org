// Every page, and a test of every phrase book, in another language (docs/I18N.md).
//   LOCALE=fr node scripts/i18n-check.mjs <base url> <screenshot dir>       (fr, es, ar)
//   ADDRESS=1 opens each page at the language's own address (/fr/play) with no cookie, as a search
//   engine does;  ONLY=/play,/test/hsm  limits it;  PHONE=1 uses a phone-sized window;  PROBLEMS=n per test (default 4)
// Fails for every sentence shown that the phrase books have no line for (window.__i18nMiss), for a
// page that is wider than its window, for a page whose lang or dir is not the language's, and
// for a page whose address is not the language's (/fr/…).
// Needs the headless Chrome of the other checks (CDP on 127.0.0.1:9222); never run two checks at once.
import { mkdirSync, writeFileSync } from "node:fs";

const [base, out] = process.argv.slice(2);
if (!base || !out) { console.error("usage: LOCALE=fr node scripts/i18n-check.mjs <base url> <screenshot dir>"); process.exit(2); }
const lang = process.env.LOCALE ?? "fr", phone = !!process.env.PHONE, address = !!process.env.ADDRESS, perTest = +(process.env.PROBLEMS ?? 4);
const PAGES = ["/", "/?level=grade3", "/?level=middle", "/?level=college", "/?level=other", "/play", "/review", "/progress", "/progress/log", "/progress/report", "/tools", "/worksheet", "/about"];
const TESTS = ["fraction", "percent", "lineq", "factor", "probability", "coordinate-plot", "moe-termumformen", "moe-defabl", "hsm", "mathcounts", "mathcounts-bank", "calculus", "actuarial", "dmv", "vocab-sat", "vocab-toefl", "vocab-french", "vocab-german",
  "grade3-2020a-1", "grade3-ch7", "grade3-money", "grade3-ch10", "grade3-ch11", "grade3-ch12", "grade3-customary", "word-problems", "elementary"];
const only = process.env.ONLY?.split(",");
const paths = [...PAGES, ...TESTS.map((t) => `/test/${t}`)].filter((p) => !only || only.includes(p));
mkdirSync(out, { recursive: true });

const CDP = process.env.CDP ?? "127.0.0.1:9222";
const tab = await (await fetch(`http://${CDP}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let seq = 0; const pend = new Map(), errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] ?? d.params.exceptionDetails.text);
};
const cmd = (method, params = {}) => new Promise((r) => { const id = ++seq; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await cmd("Page.enable"); await cmd("Runtime.enable");
await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `${address ? "" : `document.cookie='saab-lang=${lang};path=/';`}document.cookie='saab-theme=light;path=/';window.confirm=()=>true;window.alert=()=>{};` });
const [w, h] = phone ? [390, 844] : [1024, 900];
await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: phone });

// What the page says is wrong with it right now.
const LOOK = `(() => {
  const d = document.documentElement, wide = d.scrollWidth > innerWidth + 1;
  const over = wide ? [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 3).map((e) => e.tagName + "." + e.className + ": " + (e.innerText || "").slice(0, 50)) : [];
  return { lang: d.lang, dir: d.dir, at: location.pathname, wide, over, miss: [...(window.__i18nMiss || [])] };
})()`;
// One step of a test: start it, or answer the problem on screen wrongly so its hints and solution show.
const STEP = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (e) => e && e.offsetParent !== null && !e.disabled;
  const start = [...document.querySelectorAll("button.primary")].find((b) => vis(b) && b.closest(".setup, .card, main"));
  const input = [...document.querySelectorAll("main input[type=text], main input:not([type])")].find(vis);
  const choice = [...document.querySelectorAll("main .choices button, main .choice, main label.choice")].find(vis);
  if (!input && !choice && start) { start.click(); await wait(2500); return "started"; }
  for (const b of [...document.querySelectorAll("main button")]) if (vis(b) && /hint|indice|pista|تلميح/i.test(b.textContent)) { b.click(); await wait(300); }
  if (input) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(input, "999983"); input.dispatchEvent(new Event("input", { bubbles: true })); }
  else if (choice) choice.click();
  await wait(200);
  for (let k = 0; k < 3; k++) { // check, perhaps check again, then next
    const b = [...document.querySelectorAll("main button.primary")].find(vis);
    if (!b) break;
    b.click(); await wait(700);
  }
  return "answered";
})()`;

let bad = 0;
const missed = new Map();
for (const path of paths) {
  errors.length = 0;
  if (address) await cmd("Network.clearBrowserCookies");
  await cmd("Page.navigate", { url: base + (address ? `/${lang}${path.replace(/^\/(?=$|\?)/, "")}` : path) });
  await sleep(2600);
  const steps = path.startsWith("/test/") ? perTest + 1 : 0;
  for (let k = 0; k < steps; k++) { await ev(STEP); await sleep(500); }
  const s = await ev(LOOK);
  const name = path.replace(/[/?=]+/g, "_").replace(/^_/, "") || "home";
  // (The whole page by a taller window: captured "beyond the viewport", a right-to-left page comes out shifted sideways.)
  const tall = Math.min((await ev("document.documentElement.scrollHeight")) || h, 6000);
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: Math.max(h, tall), deviceScaleFactor: 1, mobile: phone });
  const shot = await cmd("Page.captureScreenshot", { format: "png" });
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: phone });
  writeFileSync(`${out}/${name}.png`, Buffer.from(shot.result.data, "base64"));
  const probs = [];
  if (!s) probs.push("the page did not answer");
  else {
    if (s.lang !== lang || s.dir !== (lang === "ar" ? "rtl" : "ltr")) probs.push(`lang=${s.lang} dir=${s.dir}`);
    if (lang !== "en" && !new RegExp(`^/${lang}(/|$)`).test(s.at)) probs.push(`address ${s.at}`);
    if (s.wide) probs.push(`wider than the window: ${s.over.join(" | ")}`);
    const miss = s.miss;
    for (const m of miss) { if (!missed.has(m)) missed.set(m, path); }
    if (miss.length) probs.push(`${miss.length} sentences with no line`);
  }
  if (errors.length) probs.push(`script error: ${errors[0]}`);
  console.log(`${probs.length ? "FAIL" : "ok  "} ${path}${probs.length ? "  — " + probs.join("; ") : ""}`);
  bad += probs.length ? 1 : 0;
}
writeFileSync(`${out}/missing.json`, `${JSON.stringify(Object.fromEntries(missed), null, 1)}\n`);
if (missed.size) { console.log(`\n${missed.size} sentences shown with no line (first 40; all in ${out}/missing.json):`); for (const [m, p] of [...missed].slice(0, 40)) console.log(`  ${p}: ${m.slice(0, 150)}`); }
console.log(bad ? `\n${bad} of ${paths.length} pages have problems` : `\nno problems (${paths.length} pages, ${lang})`);
await fetch(`http://${CDP}/json/close/${tab.id}`).catch(() => {}); ws.close();
process.exit(bad ? 1 : 0);
