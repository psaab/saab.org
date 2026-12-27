// The picture a link to the site shows in iMessage, WhatsApp, Slack, … (Open Graph; the tags are
// added by lib/security.ts: shareTags). One 1200×630 JPEG per test (WhatsApp is particular about pictures), public/og/<test id>.jpg, and
// home.jpg for every other page. No words in them, so one picture serves every language: the
// title and description beside it are the page's own, in its language.
//   npm run build && npm run serve:static        (the pictures use the site's fonts and MathJax)
//   node scripts/share-cards.mjs <baseUrl> [id,id…]     (CDP=host:port picks the Chrome)
// A new test needs a line in CARDS (tests/share.test.ts fails without its picture).
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [base, only] = process.argv.slice(2), C = process.env.CDP ?? "127.0.0.1:9222";
const Y = "#ffd95a", W = "#fff", F = "rgba(255,255,255,.22)";
const y = (s) => `{\\color{${Y}}${s}}`;
// ---- drawings, on a 960×400 sheet --------------------------------------------------------------
const svg = (s) => ({ svg: s });
const line = (a, b, c, d, col = W, w = 9) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
const txt = (x, y0, s, size = 90, col = W, more = "") => `<text x="${x}" y="${y0}" font-size="${size}" fill="${col}" text-anchor="middle" dominant-baseline="central" ${more}>${s}</text>`;
const poly = (pts, fill = F, col = W) => `<polygon points="${pts}" fill="${fill}" stroke="${col}" stroke-width="9" stroke-linejoin="round"/>`;
const box = (x, y0, w, h, fill = F, col = W, r = 6) => `<rect x="${x}" y="${y0}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${col}" stroke-width="9"/>`;
const circ = (x, y0, r, fill = F, col = W) => `<circle cx="${x}" cy="${y0}" r="${r}" fill="${fill}" stroke="${col}" stroke-width="9"/>`;
const path = (d, col = W, w = 9, fill = "none") => `<path d="${d}" fill="${fill}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const at = (cx, cy, r, deg) => [cx + r * Math.sin(deg * Math.PI / 180), cy - r * Math.cos(deg * Math.PI / 180)].map((v) => +v.toFixed(1));
const ngon = (cx, cy, r, n, turn = 0) => Array.from({ length: n }, (_, i) => at(cx, cy, r, turn + i * 360 / n).join()).join(" ");
const clock = (cx, h, m, r = 180) => circ(cx, 200, r) + Array.from({ length: 12 }, (_, i) => line(...at(cx, 200, r - 28, i * 30), ...at(cx, 200, r - 14, i * 30), W, 7)).join("")
  + line(cx, 200, ...at(cx, 200, r * .5, h * 30 + m / 2), W, 15) + line(cx, 200, ...at(cx, 200, r * .74, m * 6), Y, 11) + `<circle cx="${cx}" cy="200" r="12" fill="${W}"/>`;
const pie = (cx, n, k, r = 170) => Array.from({ length: n }, (_, i) => { const a = at(cx, 200, r, i * 360 / n), b = at(cx, 200, r, (i + 1) * 360 / n);
  return path(`M${cx} 200L${a}A${r} ${r} 0 0 1 ${b}Z`, W, 8, i < k ? Y : F); }).join("");
const bar = (y0, n, k, x = 130, w = 700, h = 110) => Array.from({ length: n }, (_, i) => box(x + i * w / n, y0, w / n, h, i < k ? Y : F, W, 2)).join("");
const axes = (cx = 480, cy = 210, w = 380, h = 185) => line(cx - w, cy, cx + w, cy, W, 6) + line(cx, cy - h, cx, cy + h, W, 6);
const plot = (f, a, b, sx, sy, cx = 480, cy = 210, col = Y) => { const p = []; for (let i = 0; i <= 160; i++) { const x = a + (b - a) * i / 160; p.push(`${(cx + x * sx).toFixed(1)} ${(cy - f(x) * sy).toFixed(1)}`); } return path("M" + p.join("L"), col, 12); };
const ruler = (n = 6) => box(100, 150, 760, 130) + Array.from({ length: n * 2 + 1 }, (_, i) => line(130 + i * 350 / n, 155, 130 + i * 350 / n, i % 2 ? 185 : 210, W, 7)).join("")
  + Array.from({ length: n }, (_, i) => txt(130 + (i + 1) * 700 / n, 245, i + 1, 44)).join("") + line(130, 105, 130 + 4 * 700 / n, 105, Y, 14);
const dot = (x, y0, col = Y, r = 17) => `<circle cx="${x}" cy="${y0}" r="${r}" fill="${col}"/>`;
const words = (a, b) => svg(txt(480, 110, a, 120) + txt(480, 290, b, 120, Y));
const apple = (x, y0) => `<g transform="translate(${x} ${y0}) scale(5.2)"><path d="M12 7.5c-3.2-2.2-8-.3-8 4.8 0 4.4 3.2 8.2 5.6 8.2 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c2.4 0 5.6-3.8 5.6-8.2 0-5.1-4.8-7-8-4.8z" fill="#ff6b6b" stroke="#fff" stroke-width="1.3"/><path d="M12 7c0-2 1-3.500 2.500-4" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></g>`;
const grid = (op, f) => svg([0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => { const x = 180 + c * 100, y0 = r * 100, head = !r || !c, v = !r && !c ? op : !r ? c + 1 : !c ? r + 1 : f(c + 1, r + 1), hit = r === 2 && c === 4;
  return `<rect x="${x + 4}" y="${y0 + 4}" width="92" height="92" rx="14" fill="${hit ? Y : head ? "rgba(255,255,255,.34)" : F}"/>` + txt(x + 50, y0 + 54, v, 46, hit ? "#1b2a5c" : W); })).join(""));

// ---- one per test: a formula (LaTeX) or a drawing -----------------------------------------------
const CARDS = {
  home: String.raw`\int_0^{\pi}\! \sin x\,dx = ${y("2")} \quad\; \frac{1}{2}+\frac{1}{3}=${y("\\frac{5}{6}")}`,
  // Grade 3
  "grade3-2020a-1": `4{,}725 \\;>\\; ${y("4{,}572")}`, "grade3-2020a-2": `3{,}468 + 1{,}275 = ${y("?")}`, "grade3-2020a-3": `8{,}003 - 2{,}657 = ${y("?")}`,
  "grade3-2020a-4": `7 \\times 8 = ${y("56")}`, "grade3-2020a-5": `246 \\times 3 = ${y("?")}`, "grade3-a8": `84 \\div 6 = ${y("?")}`,
  "grade3-2020a-6": svg(box(130, 70, 420, 110) + box(550, 70, 280, 110, Y) + txt(340, 128, 360, 70) + txt(690, 128, "?", 80, "#1b2a5c") + path("M130 225q0 40 40 40h270q40 0 40 35q0-35 40-35h270q40 0 40-40") + txt(480, 350, 600, 80)),
  "grade3-ch7": svg(pie(270, 4, 3) + pie(690, 8, 6)), "grade3-money": `\\$3.75 + \\$1.50 = ${y("\\$5.25")}`,
  "grade3-ch10": svg(clock(480, 3, 40)), "grade3-time-temp": svg(clock(290, 9, 15, 175) + box(650, 15, 64, 290, F, W, 32) + circ(682, 325, 58, "#ff6b6b") + line(682, 320, 682, 150, "#ff6b6b", 30) + [70, 120, 170, 220].map((v) => line(745, v, 785, v, W, 7)).join("")),
  "grade3-ch8": svg(path("M330 60h300l-35 300h-230z", W, 9, F) + path("M347 200h266l-18 160h-230z", Y, 4, Y) + [120, 200, 280].map((v) => line(480, v, 540, v, W, 8)).join("")),
  "grade3-length": svg(ruler()), "grade3-customary": `1\\ \\mathrm{ft} = ${y("12\\ \\mathrm{in}")}`,
  "grade3-ch9": svg([0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => box(165 + c * 90, 20 + r * 90, 90, 90, (r + c) % 2 ? F : Y, W, 2))).join("")),
  "grade3-ch11": svg(line(150, 370, 810, 370) + [[190, 150, F], [350, 260, Y], [510, 200, F], [670, 320, Y]].map(([x, h, f]) => box(x, 370 - h, 100, h, f)).join("")),
  "grade3-ch12": svg(line(140, 340, 560, 340) + line(140, 340, 440, 40) + path("M260 340A120 120 0 0 0 225 255", Y, 12) + poly(ngon(730, 200, 140, 5), F)),
  "grade3-shapes": svg(path("M470 60C360 -20 190 40 230 170C160 230 230 370 330 340C400 330 440 280 470 230Z", W, 9, F) + path("M490 60C600 -20 770 40 730 170C800 230 730 370 630 340C560 330 520 280 490 230Z", W, 9, Y) + `<line x1="480" y1="5" x2="480" y2="395" stroke="${W}" stroke-width="6" stroke-dasharray="16 14"/>`),
  // Elementary
  "fruit-addition": svg([90, 210, 330].map((x) => apple(x, 135)).join("") + txt(500, 200, "+", 120) + [550, 670].map((x) => apple(x, 135)).join("") + txt(875, 200, "= ?", 90, Y)),
  "addition-table": grid("+", (a, b) => a + b), "multiplication-table": grid("×", (a, b) => a * b),
  arithmattack: svg([["+", 210, F, W], ["−", 390, F, W], ["×", 570, F, W], ["÷", 750, Y, "#1b2a5c"]].map(([s, x, f, c]) => box(x - 78, 122, 156, 156, f, W, 30) + txt(x, 200, s, 120, c)).join("")),
  "arithmattack-original": svg(circ(480, 215, 165) + box(450, 0, 60, 36, W) + txt(480, 220, "60", 170, Y)),
  "place-value": `${y("3")}{,}482 = ${y("3{,}000")} + 400 + 80 + 2`, "long-division": `\\begin{array}{r} ${y("23")}\\\\[-2pt] 6\\,\\overline{\\smash{)}\\,138}\\end{array}`,
  "multiples-factors": `24 = 3\\times 8 = ${y("4\\times 6")}`,
  primes: svg([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n, i) => { const p = [2, 3, 5, 7, 11, 13].includes(n), x = 105 + (i % 6) * 150, v = 105 + Math.floor(i / 6) * 180; return circ(x, v, 62, p ? Y : F) + txt(x, v + 4, n, 62, p ? "#1b2a5c" : W); }).join("")),
  "fractions-of-a-picture": svg(pie(290, 8, 3) + txt(660, 120, 3, 130, Y) + line(580, 200, 740, 200) + txt(660, 290, 8, 130)),
  "equivalent-fractions": svg(bar(60, 3, 2) + bar(225, 6, 4)), "compare-fractions": `\\frac{3}{4} \\;${y(">")}\\; \\frac{2}{3}`,
  "mixed-whole-fractions": `2\\tfrac{3}{4} = ${y("\\frac{11}{4}")}`, "fraction-attack": `\\frac{2}{3} \\times \\frac{3}{5} = ${y("\\frac{2}{5}")}`,
  "reading-a-clock": svg(clock(480, 10, 10)), "converting-time": `2\\ \\mathrm{h} = ${y("120\\ \\mathrm{min}")}`,
  "add-subtract-time": svg(clock(230, 2, 0, 160) + txt(480, 200, "+", 130, Y) + clock(730, 3, 30, 160)),
  "time-number-line": svg(line(80, 250, 880, 250) + [0, 1, 2, 3, 4].map((i) => line(140 + i * 170, 225, 140 + i * 170, 275)).join("") + ["1:00", "1:15", "1:30", "1:45", "2:00"].map((s, i) => txt(140 + i * 170, 330, s, 48)).join("") + path("M140 205Q395 -40 650 205", Y, 12)),
  measurement: svg(ruler(5)), "area-perimeter": svg(box(230, 60, 500, 260) + txt(480, 195, "7 × 4 = ?", 84, Y) + txt(480, 365, 7, 60) + txt(185, 195, 4, 60)),
  shapes: svg(poly(ngon(170, 215, 145, 3)) + poly(ngon(480, 200, 145, 5), Y) + poly(ngon(790, 200, 145, 6))),
  "parallel-perpendicular": svg(line(110, 120, 520, 120) + line(110, 250, 520, 250) + line(560, 330, 860, 330, Y) + line(710, 330, 710, 50, Y) + path("M710 285h45v45", W, 7)),
  "word-problems": svg(box(130, 145, 233, 110) + box(363, 145, 233, 110) + box(596, 145, 233, 110, Y) + txt(247, 202, 12, 70) + txt(480, 202, 12, 70) + txt(713, 202, "?", 80, "#1b2a5c")),
  elementary: `6 \\times 7 = 42 \\quad\\; \\frac{1}{4}+\\frac{2}{4}=${y("\\frac{3}{4}")}`,
  // Middle and high school
  fraction: `\\frac{3}{4} + \\frac{1}{6} = ${y("\\frac{11}{12}")}`, percent: `15\\% \\times 80 = ${y("12")}`, primef: `360 = ${y("2^3 \\cdot 3^2 \\cdot 5")}`,
  lcmgcd: `\\gcd(12, 18) = ${y("6")}`, base: `1011_2 = ${y("11_{10}")}`, "moe-elementar": `\\sqrt{2} \\notin ${y("\\mathbb{Q}")}`,
  "moe-zahlenmengen": `\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{Q} \\subset ${y("\\mathbb{R}")}`,
  lineq: `3x + 7 = 22 \\;\\Rightarrow\\; ${y("x = 5")}`, factor: `x^2 + 5x + 6 = ${y("(x+2)(x+3)")}`, roots: `x = \\frac{-b \\pm ${y("\\sqrt{b^2-4ac}")}}{2a}`,
  "moe-herausheben": `6x^2 + 9x = ${y("3x")}\\,(2x + 3)`, "moe-binomischeFormeln": `(a+b)^2 = a^2 + ${y("2ab")} + b^2`, "moe-termumformen": `(a+b)(a-b) = ${y("a^2 - b^2")}`,
  "moe-zeinsetzen": `x = 3:\\quad 2x^2 - 1 = ${y("17")}`, "moe-substituieren": `x \\to ${y("a+1")}:\\quad x^2 \\to (${y("a+1")})^2`, "moe-polynome": `4x^{${y("5")}} - 2x^3 + x - 7`,
  "moe-kuerzen": `\\frac{x^2 - 1}{x - 1} = ${y("x + 1")}`, "moe-aequivalenz": `2x + 4 = 10 \\;${y("\\Longleftrightarrow")}\\; x = 3`, "moe-loesungsmenge": `x^2 = 9:\\quad L = ${y("\\{-3,\\,3\\}")}`,
  "moe-definitionsmenge": `\\frac{1}{x-2}:\\quad ${y("x \\ne 2")}`, sdv: `d = ${y("v")} \\cdot t`, work: `\\frac{1}{3} + \\frac{1}{6} = \\frac{1}{${y("t")}}`,
  probability: svg([[150, [[0, 0], [-1, -1], [1, 1]]], [410, [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]]], [670, [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]]].map(([x, d], i) => box(x - 70, 90, 220, 220, i === 1 ? Y : F, W, 36) + d.map(([a, b]) => dot(x + 40 + a * 58, 200 + b * 58, i === 1 ? "#1b2a5c" : W, 20)).join("")).join("")),
  "moe-duv": svg(circ(380, 200, 180) + circ(580, 200, 180) + path("M480 50.300A180 180 0 0 1 480 349.700A180 180 0 0 1 480 50.300Z", W, 9, Y)), "moe-mengendefs": `\\{\\,x \\in \\mathbb{N} : ${y("x < 5")}\\,\\}`,
  "coordinate-plot": svg([-3, -2, -1, 1, 2, 3].map((i) => line(480 + i * 100, 25, 480 + i * 100, 395, F, 4)).join("") + [-1, 1].map((i) => line(100, 210 + i * 100, 860, 210 + i * 100, F, 4)).join("") + axes() + dot(680, 110) + dot(380, 310, W) + txt(765, 65, "(2, 1)", 56, Y)),
  "moe-ablesen": svg(axes() + `<path d="M700 210V85H480" fill="none" stroke="${W}" stroke-width="6" stroke-dasharray="14 14"/>` + dot(700, 85, Y, 20) + txt(700, 262, "x", 60) + txt(435, 85, "y", 60)),
  "moe-erkennen": svg(axes() + plot((x) => x * x - 1, -1.7, 1.7, 180, 90) + plot((x) => Math.sin(x * 2), -2, 2, 180, 90, 480, 210, W)),
  "moe-grongr": svg(axes(240, 200, 200, 185) + plot((x) => x ** 3 - x, -1.4, 1.4, 120, 100, 240, 200) + axes(720, 200, 200, 185) + circ(720, 200, 115, "none")),
  "moe-eigensch": svg(axes() + plot((x) => x ** 3 - 3 * x, -2.1, 2.1, 150, 70) + dot(330, 70, W) + dot(630, 350, W)),
  "moe-arigeo": `2,\\ 4,\\ 8,\\ 16,\\ ${y("\\dots")}`, hsm: `a^2 + b^2 = ${y("c^2")}`,
  mathcounts: svg(poly("230,70 730,70 730,330 230,330") + circ(360, 200, 126, Y) + circ(600, 200, 126) + line(230, 330, 730, 70, W, 7)), "mathcounts-bank": `1 + 2 + \\cdots + 157 = ${y("?")}`,
  // College
  calculus: `\\int_a^b f'(x)\\,dx = ${y("f(b) - f(a)")}`, "moe-konvdiv": `\\lim_{n\\to\\infty} \\left(1+\\frac{1}{n}\\right)^{\\!n} = ${y("e")}`,
  "moe-stetigunstetig": svg(axes() + path("M130 300Q300 280 470 170", Y, 12) + path("M490 90Q650 60 830 110", Y, 12) + circ(480, 165, 15, "#2f3aa8", Y) + dot(480, 90)),
  "moe-defabl": `${y("f'(x)")} = \\lim_{h\\to 0} \\frac{f(x+h)-f(x)}{h}`, "moe-poldiff": `\\frac{d}{dx}\\,x^n = ${y("n\\,x^{n-1}")}`, "moe-ablerkennen": svg(axes(240, 200, 200, 185) + plot((x) => x * x - 1, -1.6, 1.6, 115, 90, 240, 200, W) + axes(720, 200, 200, 185) + plot((x) => 2 * x, -1.6, 1.6, 115, 52, 720, 200)),
  "moe-diffbar": `f(x) = ${y("|x|")}`, "moe-wdiffbar": `f(x) = ${y("|\\sin x|")}`, "moe-bestisin": `\\int_0^{\\pi} ${y("\\sin x")}\\,dx`, "moe-besticos": `\\int_0^{\\pi/2} ${y("\\cos x")}\\,dx`,
  actuarial: `E[X] = \\int_{-\\infty}^{\\infty} x\\,${y("f(x)")}\\,dx`,
  // Vocabulary, driving, your own
  "vocab-sat": words("candid", "= frank"), "vocab-toefl": words("abundant", "= plentiful"), "vocab-french": words("Hello", "Bonjour"), "vocab-spanish": words("Hello", "Hola"), "vocab-german": words("Hello", "Guten Tag"),
  "custom-vocab": svg(`<g transform="rotate(-6 380 200)">${box(210, 70, 360, 240, "rgba(255,255,255,.22)", W, 24)}</g><g transform="rotate(5 580 210)">${box(400, 90, 360, 240, Y, W, 24)}${txt(580, 215, "Aa", 150, "#1b2a5c")}</g>`),
  "custom-set": svg([0, 1, 2].map((r) => box(210, 30 + r * 120, 90, 90, r === 2 ? F : Y, W, 18) + (r === 2 ? "" : path(`M232 ${78 + r * 120}l18 20l32 -42`, "#1b2a5c", 11)) + line(350, 75 + r * 120, [740, 640, 700][r], 75 + r * 120, W, 16)).join("")),
  dmv: svg(poly(ngon(260, 200, 175, 8, 22.5), "#e5383b") + txt(260, 206, "STOP", 104) + poly("700,25 875,200 700,375 525,200", Y, "#1b2a5c") + path("M700 285V130M650 175L700 120L750 175", "#1b2a5c", 22)),
};
const KIDS = ["grade3-", "elementary", "fruit-", "addition-", "multiplication-", "arithm", "place-", "long-", "multiples-", "primes", "fractions-", "equivalent-", "compare-", "mixed-", "fraction-", "reading-", "converting-", "add-", "time-", "measurement", "area-", "shapes", "parallel-", "word-"];
const COLLEGE = ["calculus", "actuarial", "moe-konvdiv", "moe-stetig", "moe-defabl", "moe-poldiff", "moe-abler", "moe-diffbar", "moe-wdiffbar", "moe-besti"];
const has = (l, id) => l.some((p) => id.startsWith(p));
const color = (id) => has(KIDS, id) ? ["#0f8a7e", "#0b5f73"] : has(COLLEGE, id) ? ["#4a3fc0", "#2a2478"] : /^(vocab|custom|dmv)/.test(id) ? ["#a83e6c", "#6d2350"] : ["#2f62ee", "#1a3a9e"];

// ---- drawing them in Chrome ---------------------------------------------------------------------
const tab = await (await fetch(`http://${C}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let n = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
const cmd = (method, params = {}) => new Promise((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => { const { result: r } = await cmd("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600)); return r.result.value; };
const bad = [];
try {
  await cmd("Page.enable");
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: `${base}/test/calculus` }); // (a page that loads MathJax)
  for (let i = 0; !(await ev("!!window.MathJax?.tex2svgPromise && document.readyState === 'complete'")); i++) { if (i > 150) throw new Error("MathJax did not load"); await new Promise((r) => setTimeout(r, 100)); }
  await ev(`(async () => { await MathJax.startup.promise; const st = document.createElement("style"); st.textContent = \`
    #card{position:fixed;inset:0;z-index:99999;width:1200px;height:630px;color:#fff;overflow:hidden;font-family:var(--font-display);font-weight:700}
    #card .paper{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.07) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.07) 2px,transparent 2px);background-size:60px 60px;background-position:-2px 13px}
    #card .art{position:absolute;left:80px;top:50px;width:1040px;height:430px;display:flex;align-items:center;justify-content:center}
    #card .art>svg{width:1000px;height:417px;overflow:visible;font-family:var(--font-display);font-weight:700}
    #card .art mjx-container{display:block;margin:0;color:#fff;white-space:nowrap}
    #card .brandline{position:absolute;left:80px;bottom:46px;display:flex;align-items:center;gap:20px;font-size:44px;letter-spacing:-.01em}
    #card .brandline svg{width:62px;height:62px}\`; document.head.append(st);
    const c = document.createElement("div"); c.id = "card"; c.dir = "ltr"; document.documentElement.style.overflow = "hidden"; document.documentElement.append(c); await Promise.all([700].map((w) => document.fonts.load(w + " 40px 'Plus Jakarta Sans Variable'"))); })()`);
  mkdirSync("public/og", { recursive: true });
  let bytes = 0, count = 0;
  for (const [id, art] of Object.entries(CARDS)) {
    if (only && !only.split(",").includes(id)) continue;
    const [a, b] = color(id);
    const said = await ev(`(async () => { const c = document.getElementById("card"); c.style.background = "${a}";
      c.innerHTML = '<div class="paper"></div><div class="art"></div><div class="brandline"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#fff"/><path d="M22.500 9H9.500l7.600 7-7.600 7h13" fill="none" stroke="${b}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>saab.org</div>';
      const art = c.querySelector(".art"), d = ${JSON.stringify(art)};
      if (d.svg) { art.innerHTML = '<svg viewBox="0 0 960 400">' + d.svg + "</svg>"; return ""; }
      const m = await MathJax.tex2svgPromise(d, { display: true }); m.style.fontSize = "100px"; art.append(m); m.querySelector("mjx-assistive-mml")?.remove();
      const r = m.querySelector("svg").getBoundingClientRect(), k = Math.min(1040 / r.width, 400 / r.height, 1.5); m.style.fontSize = 100 * k + "px";
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return m.querySelector("[data-mjx-error],mjx-merror,[data-mml-node=merror]") ? "TeX error" : [...m.querySelectorAll("svg")].filter((v) => !v.parentElement.closest("svg")).length > 1 ? "broken into lines" : ""; })()`);
    if (said) bad.push(`${id}: ${said}`);
    const shot = (await cmd("Page.captureScreenshot", { format: "png" })).result.data;
    const jpg = await sharp(Buffer.from(shot, "base64")).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
    writeFileSync(`public/og/${id}.jpg`, jpg); bytes += jpg.length; count++;
  }
  console.log(`${count} pictures, ${Math.round(bytes / 1024)} KB`);
} finally { await fetch(`http://${C}/json/close/${tab.id}`); ws.close(); }
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
