// The playful look of the Grade 3 and Elementary tests (docs/KID.md). Every test of those levels is
// a small quest: a place with a buddy, something to collect (one for each right answer) and a
// sticker to win for the sticker book. Nothing here changes the problems, the grading or the
// levels: it is a layer of presentation over the ordinary test page, switched by KID_TESTS in
// lib/features.ts and by "Plain look" on a device.
import { KID_TESTS } from "./features";
import { LEVELS } from "./levels";

export const ITEMS = ["apple", "flower", "brick", "star", "bolt", "coin", "gem", "gear", "pizza", "cookie", "bell", "leaf", "ticket", "ruler", "kite", "book"] as const;
export type Item = (typeof ITEMS)[number];

export interface Quest {
  id: string;
  /** The place the test is set in. */
  name: string;
  /** One line said by the buddy on the first screen. */
  story: string;
  /** What a right answer collects (singular, plural). */
  item: Item; one: string; many: string;
  /** The buddy: a name, a kind of animal (components/play/Pet.tsx) and the page's colour. */
  buddy: string; kind: number; hue: number;
  /** The idea the quest teaches, in a child's words: shown before the first problem and again after a miss. */
  secret: string;
  /** True things worth knowing about the topic: one is shown at the finish. */
  facts: string[];
  /** The toy on the first screen: the idea to play with before answering anything (components/kid/Toys.tsx). */
  toy: Toy;
}
export const TOYS = ["counters", "array", "place", "share", "factors", "pie", "clock", "ruler", "polygon", "coins", "jug", "stick", "graph"] as const;
export type Toy = (typeof TOYS)[number];

const L = (toy: Toy, secret: string, ...facts: string[]) => ({ toy, secret, facts });
// What each quest teaches. Every line here is a statement of mathematics: keep it true.
const LEARN: Record<string, { toy: Toy; secret: string; facts: string[] }> = {
  "fruit-addition": L("counters", "Adding means putting groups together. Count the first group, then keep counting on through the second.",
    "Adding in any order gives the same total: 2 + 5 = 5 + 2.", "Zero is the only number you can add without changing anything."),
  "addition-table": L("counters", "You can swap the numbers: 3 + 5 is the same as 5 + 3. So you only need to learn half the table!",
    "Any number plus itself is always even.", "An odd number plus an odd number is always even. Try it!"),
  "multiplication-table": L("array", "Multiplying is adding the same number again and again: 4 × 3 is 3 + 3 + 3 + 3. And 4 × 3 is the same as 3 × 4.",
    "Any number times 0 is 0. Even a million times 0 is 0.", "From 9 × 1 to 9 × 10, the digits of the answer always add up to 9: 18, 27, 36, 45…"),
  "arithmattack": L("array", "Stuck on a take-away? Count up from the small number to the big one. For a times sum, think of rows.",
    "Adding 9 is the same as adding 10 and taking away 1.", "To double a number, add it to itself. Double 25 is 50."),
  "arithmattack-original": L("counters", "Make ten first: 8 + 5 is 8 + 2 + 3, and that is 10 + 3 = 13.",
    "Subtraction undoes addition: if 7 + 5 = 12, then 12 − 5 = 7.", "A minute has 60 seconds: enough time for a lot of sums!"),
  "place-value": L("place", "Where a digit sits tells you what it is worth. In 352 the 3 means 300, the 5 means 50 and the 2 means 2.",
    "Just ten digits, 0 to 9, are enough to write every number there is.", "A googol is a 1 followed by 100 zeros."),
  "long-division": L("share", "Dividing is sharing equally. What can’t be shared is the remainder, and it is always smaller than the number you divide by.",
    "Division undoes multiplication: 42 ÷ 6 = 7 because 6 × 7 = 42.", "You can never divide by zero. There is no answer!"),
  "multiples-factors": L("factors", "Multiples are what you get when you count by a number: 3, 6, 9, 12… Factors are the numbers that divide it exactly: the factors of 12 are 1, 2, 3, 4, 6 and 12.",
    "1 is a factor of every number.", "Every number is a multiple of itself."),
  "primes": L("factors", "A prime number has exactly two factors: 1 and itself. 7 is prime. 9 is not, because 3 × 3 = 9.",
    "2 is the only even prime number.", "There is no biggest prime number: they go on for ever."),
  "fractions-of-a-picture": L("pie", "The bottom number says how many equal parts there are. The top number says how many of them you are counting.",
    "Half of a half is a quarter.", "The word “fraction” comes from a Latin word that means “broken”."),
  "equivalent-fractions": L("pie", "Multiply the top and the bottom by the same number and the fraction stays the same size: 1/2 = 2/4 = 3/6.",
    "1/2, 2/4, 50/100 and 500/1000 are all the same amount.", "Every fraction has endless twins: keep multiplying the top and the bottom by the same number."),
  "compare-fractions": L("pie", "To compare fractions, give them the same bottom number. Then the bigger top number wins.",
    "With the same top number, the bigger bottom number is the smaller piece: 1/8 is less than 1/4.", "A fraction with the same top and bottom is exactly 1."),
  "mixed-whole-fractions": L("pie", "A mixed number is wholes plus a part: 2 1/4 is two whole pies and one quarter more. That makes 9 quarters.",
    "A fraction whose top is bigger than its bottom is more than 1 whole.", "4/4 of a pizza is the whole pizza."),
  "fraction-attack": L("pie", "To add or take away fractions, first give them the same bottom number. To multiply, multiply the tops and multiply the bottoms.",
    "Multiplying by 1/2 is the same as halving.", "Dividing by 1/2 doubles a number: there are 6 halves in 3."),
  "reading-a-clock": L("clock", "The short hand points to the hour. The long hand shows the minutes: each number it passes is 5 more minutes.",
    "A day has 24 hours, so the hour hand goes all the way round twice.", "A quarter of an hour is 15 minutes, and half an hour is 30."),
  "converting-time": L("clock", "One hour is 60 minutes. So 2 hours 15 minutes is 60 + 60 + 15 = 135 minutes.",
    "A day has 1,440 minutes.", "A week has 168 hours."),
  "add-subtract-time": L("clock", "Add the hours and the minutes separately. If the minutes reach 60 or more, trade 60 minutes for 1 hour.",
    "Time counts in 60s, not 100s: an idea thousands of years old, from ancient Babylon.", "Three quarters of an hour is 45 minutes."),
  "time-number-line": L("clock", "Hop to the next full hour first, then hop the whole hours, then the minutes that are left. Add up your hops.",
    "A.M. is before noon and P.M. is after noon.", "Noon is 12:00 in the middle of the day. Midnight is 12:00 at night."),
  "measurement": L("ruler", "Each inch on a ruler is cut into equal parts: halves, quarters and eighths. And 1 kilogram is 1,000 grams, 1 kilometer is 1,000 meters.",
    "A foot is 12 inches.", "A liter of water weighs about 1 kilogram."),
  "area-perimeter": L("array", "Area is how many squares fit inside. Perimeter is how far it is to walk all the way around the edge.",
    "Two shapes can have the same area but different perimeters.", "A square with sides of 4 has area 16 and perimeter 16."),
  "shapes": L("polygon", "Count the sides to name a shape: 3 is a triangle, 4 a quadrilateral, 5 a pentagon, 6 a hexagon, 8 an octagon.",
    "A stop sign is an octagon: it has 8 sides.", "The cells of a honeycomb are hexagons."),
  "parallel-perpendicular": L("polygon", "Parallel lines never meet, like train tracks. Perpendicular lines meet at a square corner, called a right angle.",
    "A square has 4 right angles and two pairs of parallel sides.", "A regular hexagon has three pairs of parallel sides."),
  "word-problems": L("share", "Read the story twice. Ask: what do I know, and what do I need to find? Then choose the sums.",
    "Checking an answer with the opposite sum is a mathematician’s trick.", "Mathematicians draw pictures of their problems all the time."),
  "elementary": L("array", "When a problem looks hard, draw a picture of it. Most problems get easier once you can see them.",
    "The equals sign = was invented in 1557 by Robert Recorde.", "Math is used to build bridges, bake cakes and fly rockets."),
  // ---- Grade 3 ----
  "grade3-2020a-1": L("place", "Each place is worth ten times the place to its right: 10 ones make a ten, 10 tens make a hundred, and 10 hundreds make a thousand.",
    "To round to the nearest ten, look at the ones digit: 5 or more rounds up.", "10,000 is the same as 100 hundreds."),
  "grade3-2020a-2": L("place", "Add the ones first, then the tens, then the hundreds. When a column makes 10 or more, carry 1 to the next column.",
    "To add 99, add 100 and take away 1.", "Adding in any order gives the same sum: 250 + 480 = 480 + 250."),
  "grade3-2020a-3": L("counters", "Subtract the ones first. If the top digit is too small, trade 1 ten for 10 ones, and then subtract.",
    "You can check a subtraction by adding: if 500 − 180 = 320, then 320 + 180 = 500.", "To subtract 99, subtract 100 and add 1 back."),
  "grade3-2020a-4": L("array", "Know one fact and you know its family: 7 × 8 = 56, so 8 × 7 = 56 and 56 ÷ 8 = 7.",
    "From 11 × 1 to 11 × 9, just write the digit twice: 11 × 7 = 77.", "12 × 12 = 144, and 144 things are called a gross."),
  "grade3-2020a-5": L("array", "Break the big number apart: 23 × 4 is 20 × 4 plus 3 × 4. That is 80 + 12 = 92.",
    "Multiplying a whole number by 10 puts a zero on the end: 37 × 10 = 370.", "Doubling twice is the same as multiplying by 4."),
  "grade3-a8": L("share", "Dividing is making equal groups. What is left over is the remainder, and it is always smaller than the number you divide by.",
    "Even numbers end in 0, 2, 4, 6 or 8. They can be shared between 2 with nothing left over.", "Check a division by multiplying: 17 ÷ 5 is 3 remainder 2, because 5 × 3 + 2 = 17."),
  "grade3-2020a-6": L("counters", "Draw a bar for each amount. If you know the parts, add them to find the whole. If you know the whole and one part, subtract.",
    "“Altogether” usually means add. “How many more” usually means subtract.", "A problem with two steps is just two small problems, one after the other."),
  "grade3-ch7": L("pie", "A fraction counts equal parts. In 3/4 the whole is cut into 4 equal parts, and you have 3 of them.",
    "The bigger the bottom number, the smaller each part: 1/8 is smaller than 1/4.", "2/4 and 1/2 are the same amount."),
  "grade3-money": L("coins", "Count the dollars and the cents separately. 100 cents make 1 dollar.",
    "To make change, count up from the price to the money that was paid.", "Four quarters make a dollar. So do ten dimes."),
  "grade3-ch10": L("clock", "The short hand shows the hour. The long hand shows the minutes: each number it passes is 5 minutes more. One hour is 60 minutes.",
    "The hour hand goes around the clock twice every day.", "A quarter of an hour is 15 minutes, and half an hour is 30 minutes."),
  "grade3-time-temp": L("clock", "Add hours to hours and minutes to minutes. When the minutes reach 60, trade 60 minutes for 1 hour.",
    "Water freezes at 0°C, which is 32°F.", "Water boils at 100°C, which is 212°F."),
  "grade3-ch8": L("jug", "1 kilogram is 1,000 grams, and 1 liter is 1,000 milliliters. “Kilo” means a thousand.",
    "A liter of water has a mass of about 1 kilogram.", "A paper clip has a mass of about 1 gram."),
  "grade3-length": L("stick", "100 centimeters make 1 meter, and 1,000 meters make 1 kilometer. So 250 cm is 2 m 50 cm.",
    "A door is about 2 meters tall.", "You can walk 1 kilometer in about 12 minutes."),
  "grade3-customary": L("ruler", "12 inches make 1 foot, and 3 feet make 1 yard. 16 ounces make 1 pound. 4 quarts make 1 gallon.",
    "A mile is 5,280 feet.", "2 cups make a pint, and 2 pints make a quart."),
  "grade3-ch9": L("array", "Perimeter is the distance around a shape: add all the sides. Area is the space inside: count the squares, or multiply the rows by the columns.",
    "Shapes with the same area can have different perimeters.", "A square with sides 1 centimeter long has an area of 1 square centimeter."),
  "grade3-ch11": L("graph", "Read the title and the key first. In a picture graph one picture can stand for more than one thing: if a star means 2, then 3 stars mean 6.",
    "In a bar graph, the tallest bar shows the most.", "On a line plot, each X stands for one answer."),
  "grade3-ch12": L("polygon", "A right angle is a square corner. Parallel lines never meet. Perpendicular lines meet at a right angle.",
    "A quadrilateral is any shape with 4 straight sides.", "A square is a special rectangle: all 4 of its sides are equal."),
  "grade3-shapes": L("polygon", "Congruent shapes have the same shape and the same size: one fits exactly on top of the other. A line of symmetry folds a shape onto itself.",
    "A square has 4 lines of symmetry.", "A circle has more lines of symmetry than anyone could ever count."),
};


const q = (id: string, name: string, story: string, item: Item, one: string, many: string, buddy: string, kind: number, hue: number): Quest =>
  ({ id, name, story, item, one, many, buddy, kind, hue, ...LEARN[id] });

// kind: 0 cat, 1 bunny, 2 bear, 3 owl, 4 frog, 5 dragon
export const QUESTS: Quest[] = [
  q("fruit-addition", "The Fruit Stand", "The fruit stand is open! Count the fruit and fill my basket.", "apple", "apple", "apples", "Bibi", 1, 8),
  q("addition-table", "The Number Garden", "Every box you fill in plants a flower. Let’s grow the whole garden!", "flower", "flower", "flowers", "Mossy", 4, 140),
  q("multiplication-table", "The Times Tower", "Every box you fill in lays a brick. How tall can we build?", "brick", "brick", "bricks", "Bruno", 2, 22),
  q("arithmattack", "Rocket Race", "The rocket needs star power. Answer fast and we blast off!", "star", "star", "stars", "Zuzu", 5, 275),
  q("arithmattack-original", "Lightning Round", "Sixty seconds of lightning. Catch as many bolts as you can!", "bolt", "bolt", "bolts", "Flash", 0, 200),
  q("place-value", "The Treasure Vault", "Ones, tens, hundreds: every digit has its place in the vault.", "coin", "coin", "coins", "Goldie", 5, 32),
  q("long-division", "The Pirate Share-Out", "Arr! Help me share the treasure fairly among the crew.", "gem", "gem", "gems", "Captain Whiskers", 0, 196),
  q("multiples-factors", "The Factor Factory", "The machines run on factors and multiples. Help me find the right gears!", "gear", "gear", "gears", "Cog", 2, 210),
  q("primes", "The Prime Detective", "Some numbers can’t be split. Let’s track down the primes!", "gem", "clue", "clues", "Inspector Hoot", 3, 280),
  q("fractions-of-a-picture", "The Pizza Party", "It’s a pizza party! Tell me what part is red and win a slice.", "pizza", "slice", "slices", "Pepper", 4, 14),
  q("equivalent-fractions", "The Twin Kites", "Two fractions that look different can fly just as high. Find the twins!", "kite", "kite", "kites", "Breezy", 1, 188),
  q("compare-fractions", "The Cookie Contest", "Which piece is bigger? Help me judge the cookie contest.", "cookie", "cookie", "cookies", "Crumbs", 2, 30),
  q("mixed-whole-fractions", "The Bakery", "Whole pies and extra pieces: count them all for the bakery.", "cookie", "treat", "treats", "Muffin", 1, 330),
  q("fraction-attack", "The Fraction Dash", "Add them, take them away, multiply and share: dash through the fractions!", "bolt", "bolt", "bolts", "Dash", 4, 100),
  q("reading-a-clock", "The Clock Tower", "The big clock needs reading. Tell me the time and ring the bell!", "bell", "bell", "bells", "Tick", 3, 250),
  q("converting-time", "The Time Machine", "Hours into minutes and back again. Fuel up the time machine!", "gear", "gear", "gears", "Professor Tock", 3, 170),
  q("add-subtract-time", "The Train Station", "All aboard! Work out the times so every train leaves on time.", "ticket", "ticket", "tickets", "Chuffy", 2, 350),
  q("time-number-line", "The Time Trail", "Hop along the time line with me. How long is each walk?", "leaf", "leaf", "leaves", "Hopper", 4, 120),
  q("measurement", "The Workshop", "Measure twice, cut once! Help me measure everything in the workshop.", "ruler", "ruler", "rulers", "Woody", 2, 28),
  q("area-perimeter", "The Garden Plots", "How much fence? How many squares? Let’s plan the garden plots.", "flower", "flower", "flowers", "Daisy", 1, 300),
  q("shapes", "The Shape Safari", "Triangles, hexagons, octagons: spot every shape on the safari!", "gem", "gem", "gems", "Rex", 5, 150),
  q("parallel-perpendicular", "The Railway Lines", "Tracks that never meet and corners that are square. Lay the lines with me!", "brick", "sleeper", "sleepers", "Rusty", 0, 16),
  q("word-problems", "Story Town", "Everyone in Story Town has a puzzle. Read carefully and help them out!", "book", "story", "stories", "Paige", 3, 232),
  q("elementary", "The Grand Tour", "A bit of everything! Travel the whole map with me.", "star", "star", "stars", "Pip", 3, 222),
  // ---- Grade 3 ----
  q("grade3-2020a-1", "Number Mountain", "We’re climbing to ten thousand! Read every signpost on the way up.", "star", "star", "stars", "Summit", 5, 205),
  q("grade3-2020a-2", "The Space Station", "The station needs supplies. Add up the crates and load the rocket!", "brick", "crate", "crates", "Orbit", 0, 262),
  q("grade3-2020a-3", "The Submarine", "Dive, dive! Take away the numbers as we go down to the treasure.", "gem", "pearl", "pearls", "Bubbles", 4, 190),
  q("grade3-2020a-4", "The Dragon’s Gate", "Sixes to twelves: my big tables guard the castle. Learn them and the gate opens!", "coin", "coin", "coins", "Ember", 5, 6),
  q("grade3-2020a-5", "The Robot Workshop", "Every robot needs the same parts. Multiply and we can build them all!", "gear", "gear", "gears", "Sprocket", 2, 216),
  q("grade3-a8", "The Picnic", "Everyone gets the same! Share the food fairly among the baskets.", "apple", "apple", "apples", "Nibbles", 1, 96),
  q("grade3-2020a-6", "The Bar Builders", "Draw a bar for what you know and the answer shows itself. Let’s build!", "brick", "block", "blocks", "Stacks", 2, 20),
  q("grade3-ch7", "The Orchard", "Half an apple, a quarter of a pie: share the harvest in equal parts.", "pizza", "piece", "pieces", "Pippin", 1, 350),
  q("grade3-money", "The Toy Shop", "The shop is open! Count the coins and give the right change.", "coin", "coin", "coins", "Penny", 0, 152),
  q("grade3-ch10", "The Cuckoo Clock", "Cuckoo! Tell me the time, and how long everything takes.", "bell", "bell", "bells", "Cuckoo", 3, 24),
  q("grade3-time-temp", "The Weather Station", "How long until the rain? How warm is it today? Help me read the instruments.", "star", "sunbeam", "sunbeams", "Sunny", 4, 182),
  q("grade3-ch8", "The Potion Kitchen", "A little of this, a lot of that: weigh and pour carefully for the perfect potion.", "gem", "crystal", "crystals", "Fizz", 5, 290),
  q("grade3-length", "The Long Jump", "Ready, steady, jump! Measure every leap in meters and centimeters.", "ruler", "ruler", "rulers", "Leap", 4, 132),
  q("grade3-customary", "The Giant’s Kitchen", "Feet, pounds and gallons: everything is big in the giant’s kitchen. Help me measure!", "cookie", "cookie", "cookies", "Biggs", 2, 336),
  q("grade3-ch9", "The Castle Builders", "How much wall around it? How many tiles inside? Let’s plan the castle.", "brick", "tile", "tiles", "Mason", 0, 242),
  q("grade3-ch11", "The Survey Squad", "We asked everyone for their favorite. Read the graphs and tell me who wins!", "ticket", "vote", "votes", "Tally", 3, 166),
  q("grade3-ch12", "The Kite Festival", "Sharp corners, square corners and sides that never meet: let’s build the best kite!", "kite", "kite", "kites", "Zephyr", 1, 270),
  q("grade3-shapes", "The Mirror Maze", "Is it the same shape? Does it fold onto itself? Find the way through the mirrors!", "gem", "gem", "gems", "Echo", 0, 312),
];
const BY_ID = new Map(QUESTS.map((x) => [x.id, x]));
export const ELEMENTARY_IDS: string[] = LEVELS.find((l) => l.id === "elementary")!.groups.flatMap((g) => g.ids);
/** The levels whose tests are quests, in the order of the home page. */
export const KID_LEVELS = ["grade3", "elementary"] as const;
const idsOf = (level: string) => LEVELS.find((l) => l.id === level)?.groups.flatMap((g) => g.ids) ?? [];
export const KID_IDS: string[] = KID_LEVELS.flatMap(idsOf);
/** The quests of a level, in its order (empty for a level that has none). */
export const questsOfLevel = (level: string): Quest[] =>
  (KID_LEVELS as readonly string[]).includes(level) ? idsOf(level).map((id) => BY_ID.get(id)).filter((x): x is Quest => !!x) : [];
/** The level a quest's sticker book is on. */
export const levelOfQuest = (id: string): string => KID_LEVELS.find((l) => idsOf(l).includes(id)) ?? "elementary";

/** The quest of a test, or undefined when it has none (not an Elementary test, or the look is switched off for the site). */
export const questOf = (id: string): Quest | undefined => (KID_TESTS ? BY_ID.get(id) : undefined);

// ---- stickers ----
/** 0 none, 1 bronze, 2 silver, 3 gold. Finishing a quest always wins at least bronze. */
export type Tier = 0 | 1 | 2 | 3;
export const TIER_NAME = ["", "Bronze", "Silver", "Gold"];
export const tierOf = (right: number, answered: number): Tier => {
  if (!answered) return 0;
  const pct = right / answered;
  return pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : 1;
};
/** Stars shown on the finish screen: the same steps as the sticker. */
export const starsOf = tierOf;

export interface Sticker { tier: Tier; when: number; runs: number }
export interface KidStore { off?: boolean; stickers: Record<string, Sticker> }
export const KID_KEY = "saab-kid-v1";

export function parseKid(raw: unknown): KidStore {
  const out: KidStore = { stickers: {} };
  if (!raw || typeof raw !== "object") return out;
  const r = raw as { off?: unknown; stickers?: unknown };
  if (r.off === true) out.off = true;
  if (r.stickers && typeof r.stickers === "object") for (const [k, v] of Object.entries(r.stickers as Record<string, unknown>)) {
    const s = v as Partial<Sticker> | null;
    if (!BY_ID.has(k) || !s || ![1, 2, 3].includes(s.tier as number)) continue;
    out.stickers[k] = { tier: s.tier as Tier, when: Number(s.when) || 0, runs: Math.max(1, Math.floor(Number(s.runs) || 1)) };
  }
  return out;
}
export function loadKid(): KidStore {
  try { return parseKid(JSON.parse(localStorage.getItem(KID_KEY) || "null")); } catch { return { stickers: {} }; }
}
export function saveKid(s: KidStore): boolean {
  try { localStorage.setItem(KID_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
/** The store after a finished quest: the sticker only ever gets better. `better` says it did. */
export function award(s: KidStore, id: string, tier: Tier, now: number): { store: KidStore; better: boolean; first: boolean } {
  const old = s.stickers[id];
  if (!tier || !BY_ID.has(id)) return { store: s, better: false, first: false };
  const better = !old || tier > old.tier;
  return { store: { ...s, stickers: { ...s.stickers, [id]: { tier: better ? tier : old.tier, when: better ? now : old.when, runs: (old?.runs ?? 0) + 1 } } }, better, first: !old };
}
/** Two sticker books as one (restoring a backup): the better sticker of each quest, and the device's own switch. */
export function mergeKid(mine: KidStore, other: KidStore): KidStore {
  const stickers = { ...mine.stickers };
  for (const [k, v] of Object.entries(other.stickers)) {
    const m = stickers[k];
    stickers[k] = !m ? v : { tier: Math.max(m.tier, v.tier) as Tier, when: v.tier > m.tier ? v.when : m.when, runs: Math.max(m.runs, v.runs) };
  }
  return { ...(mine.off ? { off: true } : {}), stickers };
}

// ---- what the buddy says ----
const CHEERS = ["Yes! You got it!", "Wow, nice one!", "That’s right!", "You’re on fire!", "Super!", "Brilliant!", "Great thinking!", "Spot on!", "High five!", "Hooray!"];
const NUDGES = ["Good try! Let’s see how it works.", "So close! Here’s how to do it.", "Oops! Everyone slips. Look at this:", "Not this time. You’ll get the next one!", "Tricky one! Here’s the trick:"];
const HALF = ["Got it on the second go!", "You fixed it. Nice!", "Second time lucky!"];
const WAITING = ["You can do it!", "Take your time.", "I’m cheering for you!", "What do you think?", "Have a go!", "Read it carefully."];
const pick = (list: string[], k: number) => list[((k % list.length) + list.length) % list.length];

// A buddy line may be several short lines ("\n"): each is a line of the phrase book on its own
// (lib/i18n.ts), so "Yes! You got it!" is translated once and "+1 bell" once per thing collected.
// They are shown joined by a space.
/** What the buddy says while a problem is open: k is the problem's place, streak the right answers in a row. */
export function waiting(k: number, streak: number, quest: Quest, left: number | null): string {
  if (k === 0) return `Let’s go!\nOne ${quest.one} for every right answer.`;
  if (left === 1) return "Last one! You’re nearly there.";
  if (streak >= 3) return `${streak} in a row! Keep it going!`;
  return pick(WAITING, k);
}
/** What the buddy says once a problem is marked. */
export function reaction(score: number, k: number, streak: number, quest: Quest): string {
  if (score >= 1) return streak >= 3 && streak % 2 === 1 ? `${streak} in a row!\nAnother ${quest.one}!` : `${pick(CHEERS, k)}\n+1 ${quest.one}`;
  return score > 0 ? pick(HALF, k) : pick(NUDGES, k);
}
/** The fact shown at a finish: a different one each time the quest is played. */
export const factOf = (quest: Quest, runs: number) => pick(quest.facts, runs);
/** The headline of the finish screen. */
export function finishLine(tier: Tier, right: number, quest: Quest): string {
  const got = `${right} ${right === 1 ? quest.one : quest.many}`;
  return tier === 3 ? `Amazing!\n${got}\nand a gold sticker!` : tier === 2 ? `Great job!\n${got}\nand a silver sticker!` : tier === 1 ? `Quest finished!\n${got}\nand a bronze sticker.` : "Let’s try that again!";
}
