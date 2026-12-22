"use client";
// The drawings of /play: pets (one per Mastered lesson), the egg a Proficient lesson shows
// until then, and stars (a level drawn differently). Plain SVG, so they look the same on every
// device and in print; colours come from the pet's hue.
import type { Pet as PetData } from "@/lib/play";
import { useT, type T } from "@/lib/lang";

export const BUDDY: PetData = { k: "", when: 0, name: "Pip", kind: 3, hue: 222 };
const KIND_NAME = ["cat", "bunny", "bear", "owl", "frog", "dragon"];
export const petKind = (p: PetData) => KIND_NAME[p.kind % KIND_NAME.length];
/** "Pip the owl" in the page's language: one whole line per kind, so a language can choose its article. */
export function petTitle(t: T["t"], p: PetData): string {
  const name = p.name;
  switch (p.kind % KIND_NAME.length) {
    case 0: return t("{name} the cat", { name });
    case 1: return t("{name} the bunny", { name });
    case 2: return t("{name} the bear", { name });
    case 3: return t("{name} the owl", { name });
    case 4: return t("{name} the frog", { name });
    default: return t("{name} the dragon", { name });
  }
}

export function Pet({ pet, size = 72, title }: { pet: PetData; size?: number; title?: string }) {
  const { t } = useT();
  const h = pet.hue, body = `hsl(${h} 68% 62%)`, belly = `hsl(${h} 75% 88%)`, dark = `hsl(${h} 45% 30%)`, blush = `hsl(${(h + 330) % 360} 85% 78%)`;
  const kind = pet.kind % KIND_NAME.length;
  const eyes = (y: number, dx = 11, r = 4.2) => (<>
    <circle cx={50 - dx} cy={y} r={r} fill={dark} /><circle cx={50 + dx} cy={y} r={r} fill={dark} />
    <circle cx={50 - dx + 1.4} cy={y - 1.4} r={r / 3} fill="#fff" /><circle cx={50 + dx + 1.4} cy={y - 1.4} r={r / 3} fill="#fff" />
  </>);
  const smile = (y: number, w = 5) => <path d={`M${50 - w} ${y} Q50 ${y + w} ${50 + w} ${y}`} fill="none" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />;
  const cheeks = (y: number, dx = 19) => (<><circle cx={50 - dx} cy={y} r="4" fill={blush} opacity=".75" /><circle cx={50 + dx} cy={y} r="4" fill={blush} opacity=".75" /></>);
  return (
    <svg className="plPet" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={title ?? petTitle(t, pet)}>
      {kind === 0 && <>
        <path d="M74 80 Q94 78 88 58" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
        <path d="M24 34 L28 10 L46 26 Z M76 34 L72 10 L54 26 Z" fill={body} />
        <path d="M29 28 L31 17 L39 25 Z M71 28 L69 17 L61 25 Z" fill={blush} />
        <ellipse cx="50" cy="58" rx="31" ry="30" fill={body} /><ellipse cx="50" cy="70" rx="17" ry="14" fill={belly} />
        {eyes(50)}{cheeks(59)}
        <path d="M47 57 L53 57 L50 60.5 Z" fill={dark} />{smile(62, 4)}
        <path d="M22 56 H34 M22 62 H34 M66 56 H78 M66 62 H78" stroke={dark} strokeWidth="1.4" strokeLinecap="round" opacity=".55" />
      </>}
      {kind === 1 && <>
        <ellipse cx="37" cy="22" rx="8" ry="21" fill={body} /><ellipse cx="63" cy="22" rx="8" ry="21" fill={body} />
        <ellipse cx="37" cy="23" rx="3.6" ry="14" fill={blush} /><ellipse cx="63" cy="23" rx="3.6" ry="14" fill={blush} />
        <ellipse cx="50" cy="62" rx="29" ry="28" fill={body} /><ellipse cx="50" cy="73" rx="15" ry="12" fill={belly} />
        {eyes(55)}{cheeks(64)}
        <ellipse cx="50" cy="61" rx="3" ry="2.2" fill={dark} />{smile(65, 4)}
        <rect x="46.5" y="67.5" width="3.2" height="5" rx="1" fill="#fff" stroke={dark} strokeWidth=".8" /><rect x="50.3" y="67.5" width="3.2" height="5" rx="1" fill="#fff" stroke={dark} strokeWidth=".8" />
      </>}
      {kind === 2 && <>
        <circle cx="26" cy="30" r="11" fill={body} /><circle cx="74" cy="30" r="11" fill={body} />
        <circle cx="26" cy="30" r="5.5" fill={belly} /><circle cx="74" cy="30" r="5.5" fill={belly} />
        <ellipse cx="50" cy="58" rx="32" ry="30" fill={body} />
        <ellipse cx="50" cy="65" rx="14" ry="11" fill={belly} />
        {eyes(50, 12)}{cheeks(60, 22)}
        <ellipse cx="50" cy="61" rx="4.4" ry="3.2" fill={dark} />{smile(66, 4)}
      </>}
      {kind === 3 && <>
        <path d="M24 30 L30 12 L42 26 Z M76 30 L70 12 L58 26 Z" fill={body} />
        <ellipse cx="50" cy="58" rx="30" ry="32" fill={body} /><ellipse cx="50" cy="70" rx="18" ry="17" fill={belly} />
        <path d="M21 56 Q12 70 24 82 Q28 68 26 56 Z M79 56 Q88 70 76 82 Q72 68 74 56 Z" fill={dark} opacity=".55" />
        <circle cx="38" cy="48" r="11" fill="#fff" /><circle cx="62" cy="48" r="11" fill="#fff" />
        <circle cx="38" cy="48" r="5" fill={dark} /><circle cx="62" cy="48" r="5" fill={dark} />
        <circle cx="39.8" cy="46.2" r="1.7" fill="#fff" /><circle cx="63.8" cy="46.2" r="1.7" fill="#fff" />
        <path d="M45.5 57 L54.5 57 L50 65 Z" fill="#f5a623" />
        <path d="M40 74 q5 4 10 0 q5 4 10 0" fill="none" stroke={dark} strokeWidth="1.5" opacity=".45" strokeLinecap="round" />
      </>}
      {kind === 4 && <>
        <circle cx="33" cy="32" r="13" fill={body} /><circle cx="67" cy="32" r="13" fill={body} />
        <circle cx="33" cy="31" r="7.5" fill="#fff" /><circle cx="67" cy="31" r="7.5" fill="#fff" />
        <circle cx="34" cy="32" r="3.8" fill={dark} /><circle cx="68" cy="32" r="3.8" fill={dark} />
        <ellipse cx="50" cy="62" rx="34" ry="26" fill={body} /><ellipse cx="50" cy="72" rx="20" ry="13" fill={belly} />
        {cheeks(60, 24)}
        <path d="M33 58 Q50 72 67 58" fill="none" stroke={dark} strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="24" cy="86" rx="10" ry="4.5" fill={body} /><ellipse cx="76" cy="86" rx="10" ry="4.5" fill={body} />
      </>}
      {kind === 5 && <>
        <path d="M72 78 Q96 80 92 58 L86 66 Z" fill={body} />
        <path d="M50 22 L56 8 L62 24 Z M36 26 L39 12 L47 23 Z M63 27 L71 15 L73 31 Z" fill={dark} opacity=".6" />
        <path d="M30 30 L33 18 L39 28 Z M70 30 L67 18 L61 28 Z" fill="#f5d76e" />
        <ellipse cx="50" cy="58" rx="30" ry="31" fill={body} /><ellipse cx="50" cy="71" rx="17" ry="15" fill={belly} />
        <path d="M38 66 H62 M36 72 H64 M39 78 H61" stroke={dark} strokeWidth="1.3" opacity=".3" strokeLinecap="round" />
        {eyes(50)}{cheeks(59)}
        <circle cx="46.5" cy="58" r="1.2" fill={dark} /><circle cx="53.5" cy="58" r="1.2" fill={dark} />{smile(62, 6)}
      </>}
    </svg>
  );
}

/** A lesson's egg while it is Proficient: one more crack for every right review answer (0–3). */
export function Egg({ hue = 40, cracks = 0, size = 60 }: { hue?: number; cracks?: number; size?: number }) {
  const { t } = useT();
  return (
    <svg className="plPet" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={t("An egg, {n} of 3 cracks", { n: cracks })}>
      <ellipse cx="50" cy="90" rx="24" ry="4" fill="#000" opacity=".08" />
      <path d="M50 10 C28 10 18 42 18 60 C18 79 32 90 50 90 C68 90 82 79 82 60 C82 42 72 10 50 10 Z" fill={`hsl(${hue} 80% 92%)`} stroke={`hsl(${hue} 45% 62%)`} strokeWidth="2.5" />
      <circle cx="38" cy="38" r="5" fill={`hsl(${hue} 70% 76%)`} /><circle cx="62" cy="56" r="7" fill={`hsl(${hue} 70% 76%)`} /><circle cx="40" cy="70" r="4.5" fill={`hsl(${hue} 70% 76%)`} />
      {cracks >= 1 && <path d="M30 48 L38 54 L44 47 L50 55" fill="none" stroke={`hsl(${hue} 40% 35%)`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
      {cracks >= 2 && <path d="M50 55 L57 48 L63 55 L70 49" fill="none" stroke={`hsl(${hue} 40% 35%)`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
      {cracks >= 3 && <path d="M44 47 L47 36 M57 48 L55 38" fill="none" stroke={`hsl(${hue} 40% 35%)`} strokeWidth="2.2" strokeLinecap="round" />}
    </svg>
  );
}

const STAR = "M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z";
/** 0–3 stars. The level's name is in the label, so nothing depends on seeing the colour. */
export function Stars({ n, label, size = 18 }: { n: number; label?: string; size?: number }) {
  const { t } = useT();
  return (
    <span className="plStars" role="img" aria-label={label ?? t("{n} of 3 stars", { n })}>
      {[1, 2, 3].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={i <= n ? "on" : "off"}><path d={STAR} /></svg>
      ))}
    </span>
  );
}
