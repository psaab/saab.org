// Plays a whole session of the web editor (/cms) in headless Chrome against a pretend GitHub (the
// files of this checkout; nothing leaves the machine): sign in, open an imported problem from its
// "#edit=" address, correct a sentence in every version, translate it, commit. Writes the files
// that would have been committed, and screenshots, to <outdir>.
//   node scripts/cms-check.mjs <baseUrl> <outdir>        (CDP=host:port picks the Chrome)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const [base, out] = process.argv.slice(2), C = process.env.CDP ?? "127.0.0.1:9222";
mkdirSync(out, { recursive: true });
const tab = await (await fetch(`http://${C}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let n = 0; const wait = new Map(), logs = [], calls = [], files = new Map(); let pr = 0, tree = [];
const cmd = (method, params = {}) => new Promise((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const b64 = (s) => Buffer.from(s).toString("base64");
function github(req) {
  const u = new URL(req.url), p = u.pathname.replace("/repos/psaab/saab.org", ""), m = req.method, raw = /raw/.test(req.headers.accept ?? req.headers.Accept ?? ""), body = req.postData ? JSON.parse(req.postData) : {};
  calls.push(`${m} ${p}`);
  if (m === "OPTIONS") return [204, ""];
  if (p === "/user") return [200, { login: "tester" }];
  if (p === "") return [200, { default_branch: "main", permissions: { push: true } }];
  if (p === "/pulls") return m === "POST" ? [201, { number: (pr = 42), html_url: "https://github.com/x/pull/42", title: body.title }] : [200, []];
  if (p.startsWith("/git/matching-refs")) return [200, []];
  if (p.startsWith("/git/ref/heads/")) return [200, { object: { sha: "head" } }];
  if (p === "/git/refs" || m === "PATCH") return [201, {}];
  if (p === "/git/commits/head") return [200, { tree: { sha: "t0" } }];
  if (p === "/git/trees") return [201, { sha: "t1" }]; // (its files are read from the page: megabytes, too big for the debugging connection)
  if (p === "/git/commits") { files.set("message.txt", body.message); return [201, { sha: "c1", html_url: "https://github.com/x/commit/1" }]; }
  const f = /^\/contents\/(data\/.+)$/.exec(p)?.[1];
  if (/^data\/edits\//.test(f ?? "")) return [200, '{\n "texts": [],\n "hidden": []\n}\n']; // (whatever has been corrected since)
  if (f && existsSync(f)) return f.endsWith(".json") ? [200, raw ? readFileSync(f, "utf8") : { content: b64(readFileSync(f, "utf8")), sha: "s" }] : [200, readdirSync(f).map((name) => ({ name, path: `${f}/${name}`, sha: "s", type: "file" }))];
  return [404, { message: `not found: ${m} ${p}` }];
}
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") logs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") logs.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
  if (d.method === "Fetch.requestPaused") {
    const [status, x] = github(d.params.request);
    cmd("Fetch.fulfillRequest", { requestId: d.params.requestId, responseCode: status, body: b64(typeof x === "string" ? x : JSON.stringify(x)), responseHeaders: [["access-control-allow-origin", "*"], ["access-control-allow-headers", "*, authorization"], ["access-control-allow-methods", "*, PATCH, PUT"], ["content-type", "application/json; charset=utf-8"]].map(([name, value]) => ({ name, value })) });
  }
};
const ev = async (expression) => { const { result: r } = await cmd("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception ?? r.exceptionDetails).slice(0, 400)); return r.result.value; };
const sleep = (t) => new Promise((r) => setTimeout(r, t));
const until = async (what, e, tries = 150) => { for (let i = 0; i < tries; i++) { if (await ev(e)) return; await sleep(100); } await shot("stuck"); throw new Error(`waited too long: ${what}`); };
const shot = async (name) => { const h = Math.min(6000, await ev("document.documentElement.scrollHeight")); await cmd("Emulation.setDeviceMetricsOverride", { width: 1250, height: Math.max(900, h), deviceScaleFactor: 1, mobile: false }); await sleep(300); writeFileSync(join(out, `${name}.png`), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).result.data, "base64")); await cmd("Emulation.setDeviceMetricsOverride", { width: 1250, height: 900, deviceScaleFactor: 1, mobile: false }); };
const btn = (t) => `[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(t)}) && b.offsetParent && !b.disabled)`;
const press = async (t) => { await until(`button “${t}”`, `!!${btn(t)}`); await ev(`${btn(t)}.click()`); };
const type = (sel, v) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}), p = e.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(p, "value").set.call(e, ${JSON.stringify(v)}); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ""`);
const value = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).value`);
const must = (ok, what) => { if (!ok) throw new Error(what); console.log(`✓ ${what}`); };
let failed = false;
try {
  await cmd("Page.enable"); await cmd("Runtime.enable");
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: "window.confirm = () => true; { const f = window.fetch; window.fetch = (u, o) => { if (String(u).endsWith('/git/trees')) { window.__tree = o.body; o = { ...o, body: '{}' }; } return f(u, o); }; } document.cookie = 'saab-lang=en;path=/'; document.cookie = 'saab-theme=light;path=/';" });
  await cmd("Fetch.enable", { patterns: [{ urlPattern: "https://api.github.com/*" }] });
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1250, height: 900, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: `${base}/cms#edit=mathcounts/p553/2` });
  await until("sign-in", `(() => { const e = document.querySelector("input[type=password]"); return !!e && Object.keys(e).some((k) => k.startsWith("__reactProps$")); })()`); // (once React has it)
  await type("input[type=password]", "pretend-token"); await press("Sign in"); await press("Start new edits");
  await until("the problem", `!!document.querySelector("#ed-s")`);
  must(await ev(`${btn("Version 2")}.getAttribute("aria-pressed") === "true"`), "the address opens the problem at its version");
  const was = await value("#ed-s");
  // A broken formula and a duplicated choice are refused.
  await type("#ed-s", was.replace("\\frac{a}{2}", "\\frac{a}{2")); await until("the formula check", `/formula can't be read/.test(document.querySelector(".cedCard").textContent)`); must(true, "a broken formula is reported");
  await type("#ed-d0", await value("#ed-a")); await until("the choice check", `/choices are the same/.test(document.querySelector(".cedCard").textContent)`); must(!(await ev(`!!${btn("Commit the corrections")}`)), "two equal choices are reported and nothing can be committed");
  await press("Discard changes");
  await until("the original again", `document.querySelector("#ed-s").value === ${JSON.stringify(was)}`);
  await type("#ed-s", was.replace("the area of square and", "the area of the quokka square and")); await press("Same change in the other versions");
  must(/in 5 other versions/.test(await text(".cedCard [role=status]")), "the same change is made in the other 5 versions");
  await until("translations", `!!document.querySelector("section[aria-label=Translations] textarea")`);
  must(await ev(`document.querySelectorAll("section[aria-label=Translations] textarea").length === 3`), "one new sentence, to translate three times");
  await shot("editor");
  for (let i = 0; i < 3; i++) await press("Start from the translation");
  await press("Commit the corrections"); await until("the commit", `/pull request #42/.test(document.querySelector("section[aria-label=Commit]").textContent)`);
  let sent = ""; for (const size = await ev("window.__tree.length"); sent.length < size;) sent += await ev(`window.__tree.slice(${sent.length}, ${sent.length + 200000})`);
  tree = JSON.parse(sent).tree;
  must(pr === 42 && tree.length === 4, `one commit: ${tree.map((t) => t.path).join(", ")}`);
  for (const t of tree) { mkdirSync(join(out, dirname(t.path)), { recursive: true }); writeFileSync(join(out, t.path), t.content); }
  must(/\(6 versions\)/.test(files.get("message.txt")), `its message: ${files.get("message.txt").split("\n")[0]}`);
  must(!(await ev(`!!${btn("Commit the corrections")}`)), "nothing is left to commit"); await shot("committed");
  // The other half is still there, and the site now shows the link to the editor.
  await press("Hand-written problems"); await until("the hand-written banks", `!!${btn("+ New item")}`); must(true, "the hand-written editor still works");
  await cmd("Page.navigate", { url: `${base}/test/mathcounts?seed=1080&o=0,0,0&n=5` }); await sleep(500); await until("the test", `!!document.querySelector(".prompt") || !!${btn("Start")}`); await ev(`document.querySelector(".prompt") || ${btn("Start")}.click()`);
  await until("Edit this problem", `!!document.querySelector('a[href^="/cms#edit=mathcounts/p553/"]')`); must(true, "“Edit this problem” is on the site for a signed-in editor"); await shot("link");
  await ev(`localStorage.removeItem("saab-editor")`); await cmd("Page.reload"); await until("the test", `!!document.querySelector(".prompt") || !!${btn("Start")}`); await ev(`document.querySelector(".prompt") || ${btn("Start")}.click()`); await until("a prompt", `!!document.querySelector(".prompt")`);
  must(!(await ev(`!!document.querySelector('a[href^="/cms#edit"]')`)), "and for nobody else");
  must(!logs.length, `no errors in the console${logs.length ? `: ${logs.join(" | ")}` : ""}`);
} catch (e) { failed = true; console.error(`✗ ${e.message}`); if (logs.length) console.error(logs.join("\n")); console.error(calls.slice(-8).join("\n")); }
finally { await fetch(`http://${C}/json/close/${tab.id}`); ws.close(); }
process.exit(failed ? 1 : 0);
