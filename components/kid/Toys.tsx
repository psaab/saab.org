"use client";
// The toys of the quests (lib/kid.ts `toy`, docs/KID.md): one small thing to play
// with on the first screen, so the idea of the test can be seen and changed by hand before any
// problem asks about it. Each toy shows a picture, a few big controls, and a sentence that says
// in numbers what the picture shows. Nothing here is scored or saved.
import { useState, type ReactNode } from "react";
import type { Toy } from "@/lib/kid";
import { useT } from "@/lib/lang";

const INK = "#3b2f2f", RED = "#e5383b", BLUE = "#4c8df6", GOLD = "#f2b705", GREEN = "#52b788";
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A labelled − / + pair: big enough for a thumb, and it says its value. */
function Step({ label, value, set, min, max, by = 1, show }: { label: string; value: number; set: (v: number) => void; min: number; max: number; by?: number; show?: string }) {
  return (
    <div className="kdStep" role="group" aria-label={label}>
      <span className="kdStepLabel">{label}</span>
      <button type="button" aria-label={`${label} −`} disabled={value <= min} onClick={() => set(clamp(value - by, min, max))}>−</button>
      <output>{show ?? value}</output>
      <button type="button" data-more="" aria-label={`${label} +`} disabled={value >= max} onClick={() => set(clamp(value + by, min, max))}>+</button>
    </div>
  );
}
const Frame = ({ title, dare, pic, controls, read, wide }: { title: string; dare: string; pic: ReactNode; controls: ReactNode; read: ReactNode; wide?: boolean }) => (
  <section className={`kdToy${wide ? " wide" : ""}`} aria-label={title}>
    <h3>{title}</h3>
    <p className="kdDare">{dare}</p>
    <div className="kdToyBody">
      <div className="kdToyPic">{pic}</div>
      <div className="kdToySide">
        <div className="kdToyControls">{controls}</div>
        <p className="kdToyRead" aria-live="polite">{read}</p>
      </div>
    </div>
  </section>
);
const dots = (n: number, cols: number, x0: number, y0: number, fill: string, r = 9, gap = 24) =>
  Array.from({ length: n }, (_, i) => <circle key={`${fill}${i}`} cx={x0 + (i % cols) * gap} cy={y0 + Math.floor(i / cols) * gap} r={r} fill={fill} stroke="#00000022" />);

function Counters() {
  const { t } = useT();
  const [a, setA] = useState(4), [b, setB] = useState(3);
  return <Frame wide title={t("The counting table")} dare={t("Can you make 10 in three different ways?")}
    pic={<svg viewBox="0 0 260 130" role="img" aria-label={`${a} + ${b}`}>{dots(a, 10, 22, 30, RED)}{dots(b, 10, 22, 90, BLUE)}</svg>}
    controls={<><Step label={t("Red")} value={a} set={setA} min={0} max={10} /><Step label={t("Blue")} value={b} set={setB} min={0} max={10} /></>}
    read={<><b dir="ltr">{a} + {b} = {a + b}</b>. {t("Swap them and it is still {sum}: {swapped}.", { sum: a + b, swapped: `${b} + ${a} = ${a + b}` })}</>} />;
}

function ArrayToy() {
  const { t } = useT();
  const [r, setR] = useState(3), [c, setC] = useState(4), u = 22;
  return <Frame title={t("The square builder")} dare={t("Can you build 24 squares in more than one way?")}
    pic={<svg viewBox="0 0 250 250" role="img" aria-label={`${r} × ${c}`}>
      {Array.from({ length: r * c }, (_, i) => <rect key={i} x={14 + (i % c) * u} y={14 + Math.floor(i / c) * u} width={u - 2} height={u - 2} rx="4" fill={Math.floor(i / c) % 2 ? "#8ecae6" : "#ffd166"} stroke="#00000022" />)}
    </svg>}
    controls={<><Step label={t("Rows")} value={r} set={setR} min={1} max={10} /><Step label={t("In each row")} value={c} set={setC} min={1} max={10} /></>}
    read={<><b>{t("{r} rows of {c}: {product}", { r, c, product: `${r} × ${c} = ${r * c}` })}</b>. {t("That is {sum}.", { sum: `${Array.from({ length: Math.min(r, 5) }, () => c).join(" + ")}${r > 5 ? " + …" : ""}` })} {t("Area: {a} squares. Perimeter: {p} steps around the edge.", { a: r * c, p: 2 * (r + c) })}</>} />;
}

function Place() {
  const { t: tr } = useT();
  const [h, setH] = useState(2), [t, setT] = useState(3), [o, setO] = useState(5);
  return <Frame wide title={tr("The block box")} dare={tr("Can you build 407? Which box stays empty?")}
    pic={<svg viewBox="0 0 300 150" role="img" aria-label={`${h * 100 + t * 10 + o}`}>
      {Array.from({ length: h }, (_, i) => <g key={`h${i}`}><rect x={6 + i * 12} y={10 + i * 5} width="54" height="54" fill="#8ecae6" stroke={INK} strokeWidth="1.2" /><path d={Array.from({ length: 4 }, (_, k) => `M${6 + i * 12 + (k + 1) * 10.8} ${10 + i * 5}v54M${6 + i * 12} ${10 + i * 5 + (k + 1) * 10.8}h54`).join("")} stroke={INK} strokeWidth=".4" opacity=".5" /></g>)}
      {Array.from({ length: t }, (_, i) => <rect key={`t${i}`} x={170 + i * 9} y="10" width="7" height="60" rx="1.5" fill="#95d5b2" stroke={INK} strokeWidth="1" />)}
      {Array.from({ length: o }, (_, i) => <rect key={`o${i}`} x={170 + (i % 5) * 12} y={96 + Math.floor(i / 5) * 12} width="9" height="9" rx="1.5" fill="#ffd166" stroke={INK} strokeWidth="1" />)}
    </svg>}
    controls={<><Step label={tr("Hundreds")} value={h} set={setH} min={0} max={9} /><Step label={tr("Tens")} value={t} set={setT} min={0} max={9} /><Step label={tr("Ones")} value={o} set={setO} min={0} max={9} /></>}
    read={<><b dir="ltr">{h * 100} + {t * 10} + {o} = {h * 100 + t * 10 + o}</b>. {tr("The digit {d} in the tens place is worth {v}.", { d: t, v: t * 10 })}</>} />;
}

function Share() {
  const { t } = useT();
  const [n, setN] = useState(17), [k, setK] = useState(5), q = Math.floor(n / k), rem = n % k;
  return <Frame wide title={t("The share-out")} dare={t("Can you find a number of coins that 3 friends, and 4 friends, can share with none left over?")}
    pic={<svg viewBox="0 0 300 170" role="img" aria-label={`${n} ÷ ${k}`}>
      {Array.from({ length: k }, (_, j) => <g key={j}><rect x={6 + j * 49} y="6" width="43" height="108" rx="8" fill="#fff6d8" stroke="#e0c070" />{dots(q, 3, 15 + j * 49, 18, GOLD, 5.2, 13)}</g>)}
      {dots(rem, 10, 16, 142, RED, 6.5, 18)}
      {rem > 0 && <text x={16 + rem * 18} y="147" fontSize="12" fontWeight="700" fill={INK} fontFamily="system-ui,sans-serif">{t("left over")}</text>}
    </svg>}
    controls={<><Step label={t("Coins")} value={n} set={setN} min={1} max={30} /><Step label={t("Friends")} value={k} set={setK} min={2} max={6} /></>}
    read={<><b>{rem ? t("{division}, remainder {r}", { division: `${n} ÷ ${k} = ${q}`, r: rem }) : `${n} ÷ ${k} = ${q}`}</b>. {t("Check: {sum}.", { sum: `${k} × ${q}${rem ? ` + ${rem}` : ""} = ${n}` })}{rem ? "" : ` ${t("Nothing left over!")}`}</>} />;
}

function Factors() {
  const { t } = useT();
  const [n, setN] = useState(12);
  const fs = Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0), prime = fs.length === 2;
  const rows = fs.filter((d) => d * d <= n).pop()!, cols = n / rows, u = Math.min(22, 240 / cols);
  return <Frame wide title={t("The number sorter")} dare={t("Which numbers can only make one long row? Those are the primes.")}
    pic={<svg viewBox="0 0 260 150" role="img" aria-label={`${n} = ${rows} × ${cols}`}>{dots(n, cols, 12 + u / 2, 14 + u / 2, prime ? RED : GREEN, u * 0.38, u)}</svg>}
    controls={<Step label={t("Number")} value={n} set={setN} min={2} max={40} />}
    read={<><b dir="ltr">{n} = {fs.filter((d) => d * d <= n).map((d) => `${d} × ${n / d}`).join(" = ")}</b>. {t("Factors: {list}.", { list: fs.join(", ") })} {prime ? t("Only two factors: {n} is prime!", { n }) : t("{n} is composite.", { n })} {t("Multiples: {list}…", { list: `${n}, ${2 * n}, ${3 * n}` })}</>} />;
}

function Pie() {
  const { t } = useT();
  const [parts, setParts] = useState(8), [on, setOn] = useState<number[]>([0, 1, 2, 3]);
  const lit = on.filter((i) => i < parts), k = lit.length, g = gcd(k, parts) || 1;
  const slice = (i: number) => {
    const a0 = (i / parts) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / parts) * 2 * Math.PI - Math.PI / 2, R = 80;
    return `M100 100 L${(100 + R * Math.cos(a0)).toFixed(1)} ${(100 + R * Math.sin(a0)).toFixed(1)} A${R} ${R} 0 0 1 ${(100 + R * Math.cos(a1)).toFixed(1)} ${(100 + R * Math.sin(a1)).toFixed(1)} Z`;
  };
  return <Frame title={t("The pizza cutter")} dare={t("Tap the slices. Can you colour one half in three different ways?")}
    pic={<svg viewBox="0 0 200 200" role="group" aria-label={`${k}/${parts}`}>
      {Array.from({ length: parts }, (_, i) => (
        <path key={i} d={slice(i)} fill={lit.includes(i) ? RED : "#fff3d6"} stroke={INK} strokeWidth="1.6" className="kdSlice" role="button" tabIndex={0} aria-pressed={lit.includes(i)} aria-label={`${i + 1}`}
          onClick={() => setOn(lit.includes(i) ? lit.filter((x) => x !== i) : [...lit, i])}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(lit.includes(i) ? lit.filter((x) => x !== i) : [...lit, i]); } }} />
      ))}
    </svg>}
    controls={<Step label={t("Slices")} value={parts} set={setParts} min={2} max={12} />}
    read={<><b>{t("Red slices: {k} of {parts}. That is {fraction}", { k, parts, fraction: `${k}/${parts}` })}</b>.{k === 0 ? ` ${t("Tap a slice!")}` : k === parts ? ` ${t("That is the whole pizza: 1.")}` : g > 1 ? ` ${t("The same amount as {fraction}.", { fraction: `${k / g}/${parts / g}` })}` : ""}{k > 0 && k < parts ? ` ${k * 2 === parts ? t("Exactly half.") : k * 2 > parts ? t("More than half.") : t("Less than half.")}` : ""}</>} />;
}

function Clock() {
  const { t } = useT();
  const [m, setM] = useState(4 * 60 + 35); // minutes after 12:00
  const h = Math.floor(m / 60) % 12 || 12, min = m % 60, next = (h % 12) + 1;
  const hand = (deg: number, len: number, w: number, fill: string) => <line x1="100" y1="100" x2={100 + len * Math.sin((deg * Math.PI) / 180)} y2={100 - len * Math.cos((deg * Math.PI) / 180)} stroke={fill} strokeWidth={w} strokeLinecap="round" />;
  const turn = (by: number) => setM((((m + by) % 720) + 720) % 720);
  return <Frame title={t("The clock winder")} dare={t("Can you set the clock to a quarter to 8?")}
    pic={<svg viewBox="0 0 200 200" role="img" aria-label={`${h}:${String(min).padStart(2, "0")}`}>
      <circle cx="100" cy="100" r="88" fill="#fffdf5" stroke={INK} strokeWidth="5" />
      {Array.from({ length: 60 }, (_, i) => <line key={i} x1="100" y1={i % 5 ? 18 : 16} x2="100" y2={i % 5 ? 23 : 28} stroke={INK} strokeWidth={i % 5 ? 1 : 2.4} transform={`rotate(${i * 6} 100 100)`} />)}
      {Array.from({ length: 12 }, (_, i) => <text key={i} x={100 + 64 * Math.sin(((i + 1) * Math.PI) / 6)} y={106 - 64 * Math.cos(((i + 1) * Math.PI) / 6)} textAnchor="middle" fontSize="17" fontWeight="700" fill={INK} fontFamily="system-ui,sans-serif">{i + 1}</text>)}
      {hand((m / 720) * 360, 44, 6.5, INK)}{hand(min * 6, 68, 4, BLUE)}<circle cx="100" cy="100" r="5.5" fill={RED} />
    </svg>}
    controls={<div className="kdToyBtns">
      <button type="button" onClick={() => turn(-60)}>− {t("1 hour")}</button><button type="button" onClick={() => turn(60)}>+ {t("1 hour")}</button>
      <button type="button" onClick={() => turn(-5)}>− {t("5 min")}</button><button type="button" data-more="" onClick={() => turn(5)}>+ {t("5 min")}</button>
    </div>}
    read={<><b dir="ltr">{h}:{String(min).padStart(2, "0")}</b>. {min === 0 ? t("{h} o’clock.", { h }) : min === 15 ? t("A quarter past {h}.", { h }) : min === 30 ? t("Half past {h}.", { h }) : min < 30 ? t("{m} minutes past {h}.", { m: min, h }) : min === 45 ? t("A quarter to {h}.", { h: next }) : t("{m} minutes to {h}.", { m: 60 - min, h: next })} {t("The long blue hand shows {m} minutes.", { m: min })} {t("That is {total} minutes after 12 o’clock.", { total: (h % 12) * 60 + min })}</>} />;
}

function Ruler() {
  const { t } = useT();
  const [e, setE] = useState(19), whole = Math.floor(e / 8), part = e % 8, g = gcd(part, 8) || 8; // eighths of an inch
  const x = (inch: number) => 18 + inch * 44;
  const inches = (v: number) => { const w = Math.floor(v / 8), p = v % 8, d = gcd(p, 8) || 8; return p ? `${w ? `${w} ` : ""}${p / d}/${8 / d}` : `${w}`; };
  const near = (step: number) => inches(Math.round(e / step) * step);
  return <Frame wide title={t("The measuring bench")} dare={t("Can you put the arrow at 2 and a quarter inches?")}
    pic={<svg viewBox="0 0 300 96" role="img" aria-label={inches(e)}>
      <rect x="6" y="38" width="288" height="50" rx="5" fill="#fff6d8" stroke={INK} strokeWidth="1.4" />
      {Array.from({ length: 49 }, (_, k) => <line key={k} x1={x(k / 8)} y1="38" x2={x(k / 8)} y2={38 + (k % 8 === 0 ? 24 : k % 4 === 0 ? 17 : k % 2 === 0 ? 12 : 7)} stroke={INK} strokeWidth={k % 8 === 0 ? 1.6 : 1} />)}
      {Array.from({ length: 7 }, (_, i) => <text key={i} x={x(i)} y="82" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK} fontFamily="system-ui,sans-serif">{i}</text>)}
      <path d={`M${x(e / 8) - 7} 14 L${x(e / 8) + 7} 14 L${x(e / 8)} 34 Z`} fill={RED} /><line x1={x(e / 8)} y1="2" x2={x(e / 8)} y2="16" stroke={RED} strokeWidth="3" />
    </svg>}
    controls={<><Step label={t("Arrow")} value={e} set={setE} min={0} max={48} show={`${whole}${part ? ` ${part}/8` : ""}`} /><Step label={t("Whole inches")} value={e} set={setE} min={0} max={48} by={8} show={String(whole)} /></>}
    read={<><b>{e > 0 && e <= 8 ? t("{x} inch", { x: inches(e) }) : t("{x} inches", { x: inches(e) })}</b>{part && g > 1 ? ` (= ${part}/8)` : ""}. {t("To the nearest quarter inch: {a}. To the nearest half inch: {b}. To the nearest inch: {c}.", { a: near(2), b: near(4), c: near(8) })}</>} />;
}

const NAMES: Record<number, string> = { 3: "triangle", 4: "quadrilateral", 5: "pentagon", 6: "hexagon", 7: "heptagon", 8: "octagon", 9: "nonagon", 10: "decagon" };
function Polygon() {
  const { t } = useT();
  const [n, setN] = useState(5);
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2 + (n % 2 ? 0 : Math.PI / n); return `${(100 + 82 * Math.cos(a)).toFixed(1)},${(100 + 82 * Math.sin(a)).toFixed(1)}`; }).join(" ");
  return <Frame title={t("The shape maker")} dare={t("Which shapes have sides that run side by side, like train tracks?")}
    pic={<svg viewBox="0 0 200 200" role="img" aria-label={t(NAMES[n])}><polygon points={pts} fill="#bdb2ff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></svg>}
    controls={<Step label={t("Sides")} value={n} set={setN} min={3} max={10} />}
    read={<><b>{t("{n} sides: {name}", { n, name: t(NAMES[n]) })}</b>. {t("It has {n} corners too.", { n })} {n === 4 ? t("This one is a square: 4 right angles, and 2 pairs of parallel sides.") : n === 3 ? t("All three sides are equal: an equilateral triangle.") : n % 2 === 0 ? t("All its sides are equal, so it is regular. It has {k} pairs of parallel sides.", { k: n / 2 }) : t("All its sides are equal, so it is regular. No two sides are parallel.")}</>} />;
}

const money = (cents: number) => `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
function Coins() {
  const { t } = useT();
  const [q, setQ] = useState(2), [d, setD] = useState(1), [n, setN] = useState(1), [p, setP] = useState(2);
  const total = 25 * q + 10 * d + 5 * n + p;
  const row = (count: number, y: number, r: number, fill: string, label: string) =>
    Array.from({ length: count }, (_, i) => <g key={`${label}${i}`}><circle cx={20 + i * 24} cy={y} r={r} fill={fill} stroke="#00000033" /><text x={20 + i * 24} y={y + 3.5} fontSize="8.5" fontWeight="700" textAnchor="middle" fill={INK}>{label}</text></g>);
  return <Frame wide title={t("The piggy bank")} dare={t("Can you make exactly 1 dollar in three different ways?")}
    pic={<svg viewBox="0 0 260 150" role="img" aria-label={money(total)}>{row(q, 22, 11.5, "#d9dde3", "25¢")}{row(d, 58, 8.5, "#e9ecf1", "10¢")}{row(n, 92, 10.5, "#cfd4db", "5¢")}{row(p, 128, 9.5, "#d99a6c", "1¢")}</svg>}
    controls={<><Step label={t("Quarters")} value={q} set={setQ} min={0} max={8} /><Step label={t("Dimes")} value={d} set={setD} min={0} max={10} /><Step label={t("Nickels")} value={n} set={setN} min={0} max={10} /><Step label={t("Pennies")} value={p} set={setP} min={0} max={10} /></>}
    read={<><b dir="ltr">{money(total)}</b>. {t("That is {n} cents: {sum}.", { n: total, sum: `${25 * q} + ${10 * d} + ${5 * n} + ${p} = ${total}` })} {total === 100 ? t("Exactly 1 dollar!") : total > 100 ? t("More than 1 dollar: every 100 cents make a dollar.") : t("{n} more cents would make 1 dollar.", { n: 100 - total })}</>} />;
}

/** A measure that is counted in thousands or hundreds of a smaller one: a jug in milliliters, a stick in centimeters. */
function Measure({ kind }: { kind: "jug" | "stick" }) {
  const { t } = useT();
  const jug = kind === "jug", per = jug ? 1000 : 100, by = jug ? 250 : 25, max = 3 * per;
  const [v, setV] = useState(jug ? 1250 : 125);
  const small = jug ? "mL" : "cm", big = jug ? "L" : "m", whole = Math.floor(v / per), rest = v % per, frac = v / max;
  const split = `${v.toLocaleString("en-US")} ${small} = ${whole} ${big}${rest ? ` ${rest} ${small}` : ""}`;
  return <Frame title={jug ? t("The measuring jug") : t("The meter stick")} dare={jug ? t("Can you pour exactly 2 liters?") : t("Can you make exactly 2 meters?")}
    pic={jug
      ? <svg viewBox="0 0 200 200" role="img" aria-label={split}>
          <rect x="62" y={176 - 150 * frac} width="76" height={150 * frac} fill="#8ecae6" />
          <path d="M60 22 V176 H140 V22" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          {[1, 2, 3].map((k) => <g key={k}><line x1="140" y1={176 - 50 * k} x2="152" y2={176 - 50 * k} stroke={INK} strokeWidth="2" /><text x="158" y={180 - 50 * k} fontSize="12" fontWeight="700" fill={INK}>{k} L</text></g>)}
          {[1, 2, 3, 5, 6, 7, 9, 10, 11].map((k) => <line key={k} x1="140" y1={176 - 12.5 * k} x2="147" y2={176 - 12.5 * k} stroke={INK} strokeWidth="1" />)}
        </svg>
      : <svg viewBox="0 0 250 120" role="img" aria-label={split}>
          <rect x="10" y="40" width="230" height="26" rx="4" fill="#fff3c4" stroke={INK} strokeWidth="2" />
          <rect x="10" y="40" width={230 * frac} height="26" rx="4" fill={GOLD} stroke={INK} strokeWidth="2" />
          {[0, 1, 2, 3].map((k) => <g key={k}><line x1={10 + (230 * k) / 3} y1="66" x2={10 + (230 * k) / 3} y2="80" stroke={INK} strokeWidth="2" /><text x={10 + (230 * k) / 3} y="96" fontSize="12" fontWeight="700" textAnchor="middle" fill={INK}>{k} m</text></g>)}
          {Array.from({ length: 12 }, (_, k) => <line key={k} x1={10 + (230 * k) / 12} y1="66" x2={10 + (230 * k) / 12} y2="73" stroke={INK} strokeWidth="1" />)}
        </svg>}
    controls={<Step label={jug ? t("Pour") : t("Length")} value={v} set={setV} min={0} max={max} by={by} show={`${v.toLocaleString("en-US")} ${small}`} />}
    read={<><b dir="ltr">{split}</b>. {jug ? t("Every 1,000 milliliters make 1 liter, just as every 1,000 grams make 1 kilogram.") : t("Every 100 centimeters make 1 meter, and every 1,000 meters make 1 kilometer.")}</>} />;
}

function Graph() {
  const { t } = useT();
  const [a, setA] = useState(6), [b, setB] = useState(8), [c, setC] = useState(4);
  const bars = [{ name: t("Cats"), v: a, fill: RED }, { name: t("Dogs"), v: b, fill: BLUE }, { name: t("Fish"), v: c, fill: GREEN }];
  const most = Math.max(a, b, c), least = Math.min(a, b, c), names = (v: number) => bars.filter((x) => x.v === v).map((x) => x.name).join(", ");
  return <Frame wide title={t("The pet survey")} dare={t("Can you make the dogs win by exactly 4 votes?")}
    pic={<svg viewBox="0 0 260 170" role="img" aria-label={bars.map((x) => `${x.name} ${x.v}`).join(", ")}>
      {[0, 4, 8, 12, 16, 20].map((k) => <g key={k}><line x1="34" y1={140 - 6 * k} x2="250" y2={140 - 6 * k} stroke="#00000018" /><text x="28" y={144 - 6 * k} fontSize="10" textAnchor="end" fill={INK}>{k}</text></g>)}
      {bars.map((x, i) => <g key={i}><rect x={56 + i * 66} y={140 - 6 * x.v} width="40" height={6 * x.v} fill={x.fill} stroke="#00000022" /><text x={76 + i * 66} y="158" fontSize="12" fontWeight="700" textAnchor="middle" fill={INK}>{x.name}</text></g>)}
      <line x1="34" y1="140" x2="250" y2="140" stroke={INK} strokeWidth="2" />
    </svg>}
    controls={<><Step label={t("Cats")} value={a} set={setA} min={0} max={20} by={2} /><Step label={t("Dogs")} value={b} set={setB} min={0} max={20} by={2} /><Step label={t("Fish")} value={c} set={setC} min={0} max={20} by={2} /></>}
    read={<><b>{t("{n} votes altogether", { n: a + b + c })}</b>. {most === least ? t("Every bar is the same height: a tie.") : t("The tallest bar: {most}. The shortest bar: {least}.", { most: names(most), least: names(least) })} {b > a ? t("Dogs have {n} more votes than cats.", { n: b - a }) : a > b ? t("Cats have {n} more votes than dogs.", { n: a - b }) : t("Cats and dogs have the same number of votes.")}</>} />;
}

const Jug = () => <Measure kind="jug" />, Stick = () => <Measure kind="stick" />;
const ALL: Record<Toy, () => ReactNode> = { counters: Counters, array: ArrayToy, place: Place, share: Share, factors: Factors, pie: Pie, clock: Clock, ruler: Ruler, polygon: Polygon, coins: Coins, jug: Jug, stick: Stick, graph: Graph };
export default function ToyBox({ toy }: { toy: Toy }) {
  const T = ALL[toy];
  return <T />;
}
