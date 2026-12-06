// Headless-Chrome sweep: open each test, start it, answer one problem, check.
// Prints one JSON line per test and saves <id>-q.png / <id>-a.png screenshots.
//   node scripts/browser-sweep.mjs http://172.18.0.1:3100 calculus,dmv,factor /tmp/shots
// Needs Chrome with CDP on 127.0.0.1:9222 (see AGENTS.md) and Node >= 22.
const [base, idsArg, out] = process.argv.slice(2);
import { writeFileSync } from "node:fs";
const tab = await (await fetch("http://127.0.0.1:9222/json/new?about:blank", { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pending = new Map(); const logs = [];
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + m.params.exceptionDetails.exception?.description?.slice(0, 200));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200));
  if (m.method === "Network.responseReceived" && m.params.response.status >= 400) logs.push(`HTTP ${m.params.response.status} ${m.params.response.url}`);
  if (m.method === "Network.loadingFailed" && !m.params.canceled) logs.push(`NET ${m.params.errorText}`);
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") logs.push("LOG " + m.params.entry.text.slice(0, 200) + " " + (m.params.entry.url || ""));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable"); await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
const shot = async (name) => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, "base64")); };
const results = [];
for (const tid of idsArg.split(",")) {
  logs.length = 0;
  await send("Page.navigate", { url: `${base}/test/${tid}` });
  await sleep(1800);
  const started = await ev(`(() => { const b=[...document.querySelectorAll("button")].find(b=>b.textContent==="Start test"); if(!b) return false; b.click(); return true; })()`);
  await sleep(1000);
  // Wait for MathJax to typeset everything (reports how long it took).
  const mathWait = async () => ev(`new Promise((res) => { const t0 = performance.now(); const f = () => { const p = document.querySelectorAll(".mj:not([data-done])").length; if (!p || performance.now() - t0 > 10000) res(Math.round(performance.now() - t0)); else setTimeout(f, 100); }; f(); })`);
  const qMathMs = await mathWait();
  const info = await ev(`(() => ({ prompt: document.querySelector(".prompt")?.innerText?.slice(0,160), choices: document.querySelectorAll(".choice").length, boardRows: document.querySelectorAll(".boardRow").length,
    mathErr: document.querySelectorAll(".mj-error, [data-mjx-error], .mj:not([data-done])").length, math: document.querySelectorAll("mjx-container").length, imgs: [...document.querySelectorAll(".prompt img, .choice img, .qimg, .board img")].map(i=>i.complete && i.naturalWidth>0), alert: document.querySelector("[role=alert]")?.innerText,
    input: !!document.querySelector(".answerRow input, .fields input, table input") }))()`);
  await shot(tid + "-q");
  // answer: pair every board tile (click a left tile, then the first tray tile), pick first choice, or type 1; then check
  for (let i = 0; i < 12 && await ev(`!!document.querySelector(".tray .ptile")`); i++) {
    await ev(`document.querySelector(".boardRow > button.ptile:not(.paired)")?.click()`); await sleep(80);
    await ev(`document.querySelector(".tray .ptile")?.click()`); await sleep(80);
  }
  await ev(`(() => { const c=document.querySelector(".choice"); if(c){c.click();} else { const inp=document.querySelector(".answerRow input, .fields input"); if(inp){ const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set; document.querySelectorAll(".answerRow input, .fields input").forEach(i=>{set.call(i,"1"); i.dispatchEvent(new Event("input",{bubbles:true}));}); } } })()`);
  await sleep(300);
  await ev(`(() => { const b=[...document.querySelectorAll("button")].find(b=>b.textContent==="Check answer"); b && b.click(); })()`);
  await sleep(700);
  const fb = await ev(`document.querySelector(".feedback, [role=status]")?.innerText?.slice(0,200)`);
  const aMathMs = await mathWait();
  const solErr = await ev(`document.querySelectorAll(".mj-error, [data-mjx-error], .mj:not([data-done])").length`);
  await shot(tid + "-a");
  results.push({ tid, started, qMathMs, aMathMs, ...info, feedback: fb, solMathErr: solErr, logs: [...logs] });
  console.log(JSON.stringify(results.at(-1)));
}
await fetch(`http://127.0.0.1:9222/json/close/${tab.id}`);
process.exit(0);
