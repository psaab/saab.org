"use client";
// The pieces of the playful look of the Elementary tests (lib/kid.ts, docs/KID.md): the things
// a quest collects, the buddy and its speech bubble, the trail of a run, the finish screen and
// the sticker book. All drawings are plain SVG, so they look the same on every device.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "@/components/Link";
import { useT } from "@/lib/lang";
import { Pet, Stars } from "@/components/play/Pet";
import { TIER_NAME, questsOfLevel, award, factOf, finishLine, loadKid, questOf, saveKid, tierOf, type Item, type KidStore, type Quest, type Tier } from "@/lib/kid";

const INK = "#3b2f2f";
const TIER_RING = ["#c9ced8", "#c98a4b", "#b4bcc8", "#f2b705"];

/** One collectable, drawn in a 24-unit box. `off` draws its empty place. */
export function ItemIcon({ item, size = 26, off = false, half = false }: { item: Item; size?: number; off?: boolean; half?: boolean }) {
  const o = "#00000022";
  const body: Record<Item, ReactNode> = {
    apple: <><path d="M12 7.5c-3.2-2.2-8-.3-8 4.8 0 4.4 3.2 8.2 5.6 8.2 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c2.4 0 5.6-3.8 5.6-8.2 0-5.1-4.8-7-8-4.8z" fill="#e5383b" stroke={o} /><path d="M12 7.5c0-2 .8-3.6 2.4-4.6" fill="none" stroke="#6b4423" strokeWidth="1.6" strokeLinecap="round" /><path d="M13 5.6c1.6-1.6 3.6-1.8 5-1.2-.6 1.8-2.6 2.8-5 1.200z" fill="#52b788" /></>,
    flower: <>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="12" cy="6" rx="3.4" ry="4.6" fill="#ff8fab" stroke={o} transform={`rotate(${a} 12 12)`} />)}<circle cx="12" cy="12" r="3.2" fill="#ffd166" stroke={o} /></>,
    brick: <><rect x="2.5" y="6" width="19" height="12" rx="2" fill="#e07a5f" stroke={o} /><path d="M2.5 12h19M9 6v6M15 12v6" stroke="#fff" strokeWidth="1.3" opacity=".75" /></>,
    star: <path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z" fill="#f2b705" stroke={o} strokeLinejoin="round" />,
    bolt: <path d="M13.5 2 5 13.5h5.2L9 22l9-12h-5.4z" fill="#ffca3a" stroke={o} strokeLinejoin="round" />,
    coin: <><circle cx="12" cy="12" r="9.2" fill="#f2b705" stroke={o} /><circle cx="12" cy="12" r="6.2" fill="none" stroke="#fff" strokeWidth="1.4" opacity=".8" /><text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="800" fill="#9a6b00" fontFamily="system-ui,sans-serif">1</text></>,
    gem: <><path d="M6.5 4h11l4 5.5L12 21 2.500 9.500z" fill="#4cc9f0" stroke={o} strokeLinejoin="round" /><path d="M2.500 9.500h19M9 9.500 6.500 4M15 9.500 17.500 4M9 9.500 12 21 15 9.500" fill="none" stroke="#fff" strokeWidth="1.100" opacity=".8" /></>,
    gear: <>{[0, 45, 90, 135].map((a) => <rect key={a} x="10" y="1.800" width="4" height="20.400" rx="1.200" fill="#8d99ae" stroke={o} transform={`rotate(${a} 12 12)`} />)}<circle cx="12" cy="12" r="6.800" fill="#8d99ae" /><circle cx="12" cy="12" r="3" fill="#fff" stroke={o} /></>,
    pizza: <><path d="M12 22 3 5.500c5.500-3.300 12.500-3.300 18 0z" fill="#ffd166" stroke={o} strokeLinejoin="round" /><path d="M3 5.500c5.500-3.300 12.500-3.300 18 0" fill="none" stroke="#d98324" strokeWidth="2.600" strokeLinecap="round" /><circle cx="10" cy="9.500" r="1.900" fill="#e5383b" /><circle cx="14.500" cy="11.500" r="1.700" fill="#e5383b" /><circle cx="12" cy="15.500" r="1.500" fill="#e5383b" /></>,
    cookie: <><circle cx="12" cy="12" r="9.200" fill="#d9a066" stroke={o} />{[[8.500, 8.500], [14.500, 8], [11, 12.500], [15.500, 13.500], [9, 16], [13.500, 17]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.350" fill="#6b4423" />)}</>,
    bell: <><path d="M12 3.200c-3.900 0-6 3-6 6.800 0 3.600-1.300 5-2.500 6.200h17C19.300 15 18 13.600 18 10c0-3.800-2.100-6.800-6-6.800z" fill="#f2b705" stroke={o} strokeLinejoin="round" /><circle cx="12" cy="18.800" r="2.200" fill="#b8860b" /><circle cx="12" cy="2.800" r="1.300" fill="#b8860b" /></>,
    leaf: <><path d="M20.500 3.500C10 3 4 8.500 4 15.500c0 1.500.300 2.800.800 3.900C15 20 21 13.500 20.500 3.500z" fill="#52b788" stroke={o} strokeLinejoin="round" /><path d="M4.500 20.500C8 14 12.500 10 17 7.500" fill="none" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" opacity=".8" /></>,
    ticket: <><path d="M2.500 7h19v3.200a1.800 1.800 0 0 0 0 3.600V17h-19v-3.200a1.800 1.800 0 0 0 0-3.600z" fill="#ff8fab" stroke={o} strokeLinejoin="round" /><path d="M15 7.500v9" stroke="#fff" strokeWidth="1.300" strokeDasharray="1.600 1.600" /><path d="M6 10.500h6M6 13.500h4" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" /></>,
    ruler: <><rect x="1.800" y="8" width="20.400" height="8" rx="1.500" fill="#ffd166" stroke={o} /><path d="M5 8v3.500M8 8v2.200M11 8v3.500M14 8v2.200M17 8v3.500M20 8v2.200" stroke={INK} strokeWidth="1.100" opacity=".7" /></>,
    kite: <><path d="M12 2 19.500 10 12 19 4.500 10z" fill="#4cc9f0" stroke={o} strokeLinejoin="round" /><path d="M12 2v17M4.500 10h15" stroke="#fff" strokeWidth="1.100" opacity=".85" /><path d="M12 19c-1.500 1 1.500 2-0 3.200" fill="none" stroke="#e5383b" strokeWidth="1.300" strokeLinecap="round" /></>,
    book: <><path d="M3 5.500C6 4.300 9.500 4.500 12 6.200c2.500-1.700 6-1.900 9-.700V19c-3-1.200-6.500-1-9 .700C9.500 18 6 17.800 3 19z" fill="#9b5de5" stroke={o} strokeLinejoin="round" /><path d="M12 6.200v13.500" stroke="#fff" strokeWidth="1.200" /><path d="M5.500 9c1.500-.400 3-.300 4.200.300M5.500 12c1.500-.400 3-.300 4.200.300M14.300 9.300c1.200-.600 2.700-.700 4.200-.300M14.300 12.300c1.200-.600 2.700-.700 4.200-.300" stroke="#fff" strokeWidth="1" opacity=".8" fill="none" strokeLinecap="round" /></>,
  };
  return (
    <svg className={`kdItem${off ? " off" : ""}${half ? " half" : ""}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{body[item]}</svg>
  );
}

const petOf = (q: Quest) => ({ k: "", when: 0, name: q.buddy, kind: q.kind, hue: q.hue });
export const kidStyle = (q: Quest) => ({ "--kd-h": q.hue } as CSSProperties);

/** The quest of a test page: none on the first render (so the static page and the browser agree), then by the device's switch. */
export function useKid(id: string, wanted = true): { quest: Quest | undefined; setOff: (off: boolean) => void; available: boolean } {
  const q = wanted ? questOf(id) : undefined;
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(!!q && !loadKid().off); }, [q]);
  const setOff = (off: boolean) => { const s = loadKid(); saveKid({ ...s, off: off || undefined }); setOn(!!q && !off); };
  return { quest: on ? q : undefined, setOff, available: !!q };
}

/** The buddy with what it says. `mood` only changes how it moves. */
export function Buddy({ quest, say, mood = "idle", size = 84 }: { quest: Quest; say?: string; mood?: "idle" | "happy" | "kind"; size?: number }) {
  const { t } = useT();
  return (
    <div className={`kdBuddy ${mood}`}>
      <span className="kdBuddyPet"><Pet pet={petOf(quest)} size={size} title={t(quest.buddy)} /></span>
      {say && <p className="kdBubble" aria-live="polite"><strong className="kdName">{t(quest.buddy)}</strong> {say.split("\n").map((x) => t(x)).join(" ")}</p>}
    </div>
  );
}

/** The first screen's header: where the quest is, the buddy's story, and the sticker won so far. */
export function KidHero({ quest, goal, children }: { quest: Quest; goal?: ReactNode; children?: ReactNode }) {
  const { t } = useT();
  const [tier, setTier] = useState<Tier>(0);
  useEffect(() => { setTier(loadKid().stickers[quest.id]?.tier ?? 0); }, [quest.id]);
  return (
    <section className="kdHero" style={kidStyle(quest)}>
      <div className="kdHeroTop">
        <p className="kdPlace"><ItemIcon item={quest.item} size={22} /> {t(quest.name)}</p>
        <StickerBadge quest={quest} tier={tier} size={54} />
      </div>
      <Buddy quest={quest} say={quest.story} size={96} />
      <p className="kdSecret"><strong>{t(`${quest.buddy}’s secret`)}</strong> {t(quest.secret)}</p>
      {goal && <p className="kdGoal">{goal}</p>}
      {children}
    </section>
  );
}

/** The trail above a problem: one place for every problem, filled with what was collected. */
export function KidTrail({ quest, scores, total, open }: { quest: Quest; scores: number[]; total: number | null; open: boolean }) {
  const { t } = useT();
  const got = scores.filter((s) => s >= 1).length;
  if (total === null || total > 20) return (
    <div className="kdTrail count" role="img" aria-label={t("{n} collected", { n: got })}>
      <ItemIcon item={quest.item} size={30} /><strong key={got} className="kdCount">× {got}</strong>
    </div>
  );
  return (
    <ol className={`kdTrail${total > 12 ? " long" : ""}`} aria-label={t("{n} of {total} collected", { n: got, total })}>
      {Array.from({ length: total }, (_, i) => {
        const s = scores[i];
        return (
          <li key={i} className={s === undefined ? (i === scores.length && open ? "now" : "") : s >= 1 ? "got" : s > 0 ? "part" : "miss"}>
            <ItemIcon item={quest.item} size={total > 12 ? 18 : 26} off={s === undefined || s <= 0} half={s !== undefined && s > 0 && s < 1} />
          </li>
        );
      })}
    </ol>
  );
}

const BITS = ["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#9b5de5", "#ff8fab"];
/** A burst of paper bits. Purely decoration: hidden from readers and from reduced-motion devices. */
export function Confetti({ n = 26, k = 0 }: { n?: number; k?: number }) {
  return (
    <span className="kdConfetti" aria-hidden="true" key={k}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i * 137.5 + k * 53) % 360, d = 60 + ((i * 47 + k * 11) % 90);
        return <i key={i} style={{ "--dx": `${Math.round(Math.cos((a * Math.PI) / 180) * d)}px`, "--dy": `${Math.round(Math.sin((a * Math.PI) / 180) * d - 40)}px`, "--r": `${(i * 83) % 360}deg`, background: BITS[i % BITS.length], animationDelay: `${(i % 6) * 18}ms` } as CSSProperties} />;
      })}
    </span>
  );
}

/** A sticker: the quest's collectable on a badge whose ring is its tier (grey: not won yet). */
export function StickerBadge({ quest, tier, size = 64, label = true }: { quest: Quest; tier: Tier; size?: number; label?: boolean }) {
  const { t } = useT();
  const name = `${t(quest.name)}: ${tier ? t(`${TIER_NAME[tier]} sticker`) : t("no sticker yet")}`;
  return (
    <span className={`kdSticker t${tier}`} role="img" aria-label={label ? name : undefined} aria-hidden={label ? undefined : true} title={name} style={{ width: size, height: size, ...kidStyle(quest) }}>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <circle cx="32" cy="32" r="29" fill={tier ? `hsl(${quest.hue} 85% 93%)` : "var(--surface2)"} stroke={TIER_RING[tier]} strokeWidth="5" strokeDasharray={tier ? undefined : "4 5"} />
        {tier > 0 && <circle cx="32" cy="32" r="24" fill="none" stroke="#fff" strokeWidth="2" opacity=".9" />}
      </svg>
      <span className="kdStickerItem"><ItemIcon item={quest.item} size={Math.round(size * 0.5)} off={!tier} /></span>
    </span>
  );
}

/** The top of the finish screen: stars, what was collected, the sticker, and the buddy's word. Saves the sticker once. */
export function KidFinish({ quest, right, answered, counts, children, tier: fixed }: { quest: Quest; right: number; answered: number; counts: boolean; children?: ReactNode; tier?: Tier }) {
  const { t } = useT();
  const tier: Tier = counts ? fixed ?? tierOf(right, answered) : 0;
  const whole = Math.floor(right + 1e-9);
  const [won, setWon] = useState<null | { better: boolean; first: boolean; have: Tier; runs: number }>(null);
  useEffect(() => {
    const s = loadKid(), r = award(s, quest.id, tier, Date.now());
    if (tier) saveKid(r.store);
    setWon({ better: r.better, first: r.first, have: r.store.stickers[quest.id]?.tier ?? 0, runs: r.store.stickers[quest.id]?.runs ?? 0 });
    // once for this finish screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="kdFinish" style={kidStyle(quest)} data-tier={tier}>
      {tier >= 2 && <Confetti n={tier === 3 ? 44 : 26} />}
      <p className="kdPlace"><ItemIcon item={quest.item} size={22} /> {t(quest.name)}</p>
      <div className="kdFinishStars"><Stars n={tier} size={46} label={t("{n} of 3 stars", { n: tier })} /></div>
      <h2 className="kdFinishLine">{counts ? finishLine(tier, whole, quest).split("\n").map((x) => t(x)).join(" ") : t("Nice practice!")}</h2>
      <div className="kdFinishRow">
        <Buddy quest={quest} mood={tier >= 2 ? "happy" : "kind"} size={92}
          say={!counts ? ("That one was just for practice. Play a whole quest to win a sticker!")
            : tier === 3 ? "You’re a star! I knew you could do it."
            : tier === 2 ? "So close to gold! Want another go?"
            : "You finished the quest! Play again and we’ll win silver."} />
        {tier > 0 && (
          <div className="kdPrize">
            <StickerBadge quest={quest} tier={tier} size={96} />
            <p>{won?.first ? t("New sticker!") : won?.better ? t("Sticker upgraded!") : won && won.have > tier ? t(`You already have ${TIER_NAME[won.have].toLowerCase()}!`) : t(`${TIER_NAME[tier]} sticker`)}</p>
          </div>
        )}
      </div>
      {whole > 0 && (
        <p className="kdHaul" aria-label={t("{n} collected", { n: whole })}>
          {Array.from({ length: Math.min(whole, 30) }, (_, i) => <ItemIcon key={i} item={quest.item} size={24} />)}
          {whole > 30 && <strong> +{whole - 30}</strong>}
        </p>
      )}
      {won && <p className="kdFact"><strong>{t("Did you know?")}</strong> {t(factOf(quest, won.runs))}</p>}
      {children}
    </section>
  );
}

/** The sticker book of a level on the home page: every quest of the level and the sticker won for it. */
export function StickerBook({ level }: { level: string }) {
  const { t } = useT();
  const [store, setStore] = useState<KidStore | null>(null);
  useEffect(() => { setStore(loadKid()); }, []);
  const quests = questsOfLevel(level);
  const have = store ? quests.filter((x) => store.stickers[x.id]).length : 0, gold = store ? quests.filter((x) => store.stickers[x.id]?.tier === 3).length : 0;
  return (
    <section className="kdBook" aria-labelledby="kdBookH">
      <div className="kdBookHead">
        <h3 id="kdBookH">{t("My sticker book")}</h3>
        <p>{t("{n} of {total} stickers", { n: have, total: quests.length })}{gold ? ` · ${t("{n} gold", { n: gold })}` : ""}</p>
      </div>
      <ul className="kdBookGrid">
        {quests.map((x) => {
          const tier = store?.stickers[x.id]?.tier ?? 0;
          return (
            <li key={x.id}>
              <Link href={`/test/${x.id}`} className="kdBookSlot" aria-label={`${t(x.name)}: ${tier ? t(`${TIER_NAME[tier]} sticker`) : t("no sticker yet")}`}>
                <StickerBadge quest={x} tier={tier} size={56} label={false} />
                <span>{t(x.name.replace(/^The /, ""))}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
