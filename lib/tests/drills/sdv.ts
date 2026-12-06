// sdv.cgi — Problems on distance, speed and time (10 templates, in rotation).
import { ri, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { def } from "../util";
import { rotating, HINT_OPTION, withHint, round, type Template } from "./common";

const TAIL = " Do not label your answer, it is already labeled for you.";
const p = (prompt: string, answer: number, unit: string, hint: string, solution: string): Problem =>
  ({ prompt: prompt + TAIL, answer, tolerance: 1e-6, unit, hint, solution });
// Original level is fixed at 5: speeds 25..49, times 2..16.
const carSpeed = (r: Rng) => ri(r, 25, 49), carTime = (r: Rng) => ri(r, 2, 16);

const T: Template[] = [
  (r) => { const s = carSpeed(r), t = carTime(r), d = s * t;
    return p(`A car is traveling from city X to city Y at a constant speed of ${s} miles per hour. The distance between these two cities is ${d} miles. How long did it take the car to go from city X to city Y?`,
      t, "hours", "To find the time you divide the distance by the speed.",
      `time = distance ÷ speed = $${d} \\div ${s} = ${t}$ hours.`); },
  (r) => { const s = carSpeed(r), t = carTime(r), d = s * t;
    return p(`A car is traveling from city X to city Y at a constant speed of ${s} miles per hour. It took the car ${t} hours to make the trip. What is the distance between these two cities?`,
      d, "miles", "To find the distance you multiply the time by the speed.",
      `distance = speed × time = $${s} \\times ${t} = ${d}$ miles.`); },
  (r) => { const s = carSpeed(r), t = carTime(r), d = s * t;
    return p(`A car is traveling from city X to city Y at a constant speed. The distance between the two cities is ${d} miles. It took the car ${t} hours to make the trip. What is the speed of the car?`,
      s, "miles per hour", "To find the speed you divide the distance by the time.",
      `speed = distance ÷ time = $${d} \\div ${t} = ${s}$ miles per hour.`); },
  (r) => { const s1 = ri(r, 8, 12), t = carTime(r), more = ri(r, 2, 4), d = t * (2 * s1 + more);
    return p(`Two cyclists start at the same time and travel in opposite directions. One travels ${more} miles per hour faster than the other. In ${t} hours, they are ${d} miles apart. What is the speed of the slower cyclist?`,
      s1, "miles per hour",
      `Let $x$ be the speed of the slower cyclist and $x + ${more}$ the speed of the faster cyclist. The sum of their speeds times ${t} should be equal to ${d}. Write the appropriate equation and solve for $x$.`,
      `$${t}(x + x + ${more}) = ${d}$, so $2x + ${more} = ${d / t}$, $2x = ${2 * s1}$ and $x = ${s1}$ miles per hour.`); },
  (r) => { const s1 = ri(r, 7, 11), t = carTime(r), s2 = s1 + ri(r, 1, 4), d = t * (s1 + s2);
    return p(`Two cyclists start at the same time from two cities X and Y and travel towards each other at speeds of ${s1} and ${s2} miles per hour respectively. The distance between the two cities is ${d} miles. At what distance from city X do they meet?`,
      t * s1, "miles",
      `Let $x$ be the distance from city X to where they meet. The distance from that point to city Y is $${d} - x$. The time it took each one of them to meet is the same. Equate the two times by dividing each distance by the corresponding speed of each cyclist. Then solve for $x$.`,
      `$\\dfrac{x}{${s1}} = \\dfrac{${d} - x}{${s2}}$, so $${s2}x = ${s1}(${d} - x)$, $${s1 + s2}x = ${s1 * d}$ and $x = ${t * s1}$ miles. (They meet after $${d} \\div ${s1 + s2} = ${t}$ hours.)`); },
  (r) => { const s1 = ri(r, 8, 12), rest = ri(r, 2, 5), s2 = ri(r, 2, 3), m = ri(r, 1, 2), total = m * (s1 + s2) + rest, d = m * s1 * s2;
    return p(`One cyclist travels from city A to city B at a constant speed of ${s1} miles per hour. She rests ${rest} hours in city B, then she goes back to city A walking at ${s2} miles per hour. It took her ${total} hours from start to finish. What is the distance between the two cities?`,
      d, "miles",
      `Let $x$ be the distance between the two cities. The time to go plus the time to come back plus the time to rest, which is ${rest}, is equal to ${total}. The time to go is $x$ divided by ${s1}. The time to come back is $x$ divided by ${s2}. Write the appropriate equation and solve for $x$.`,
      `$\\dfrac{x}{${s1}} + \\dfrac{x}{${s2}} + ${rest} = ${total}$, so $\\dfrac{${s1 + s2}x}{${s1 * s2}} = ${total - rest}$ and $x = \\dfrac{${total - rest} \\cdot ${s1 * s2}}{${s1 + s2}} = ${d}$ miles.`); },
  (r) => { const still = ri(r, 110, 149), w = ri(r, 10, 24), t = ri(r, 2, 5), d1 = (still + w) * t, d2 = (still - w) * t;
    return p(`A plane flies ${d1} miles with the wind and ${d2} miles against the wind during the same time. Suppose that the speed of the wind was ${w} miles per hour. Find the speed of the plane when the speed of the wind is zero.`,
      still, "miles per hour",
      `Let $x$ be the speed of the plane when the speed of the wind is zero. Then $x + ${w}$ and $x - ${w}$ are its speeds with and against the wind. The time traveling with the wind is ${d1} divided by $x + ${w}$ and the time traveling against the wind is ${d2} divided by $x - ${w}$. These two times are equal. Write the appropriate equation and solve for $x$.`,
      `$\\dfrac{${d1}}{x + ${w}} = \\dfrac{${d2}}{x - ${w}}$, so $${d1}(x - ${w}) = ${d2}(x + ${w})$, $${d1 - d2}x = ${(d1 + d2) * w}$ and $x = ${still}$ miles per hour.`); },
  (r) => { const s1 = ri(r, 25, 30), mult = ri(r, 2, 4), s2 = mult * s1, t2 = ri(r, 3, 6), t1 = mult * t2, diff = t1 - t2, d = t1 * s1;
    return p(`Two cars, one averaging ${s2} mph and one averaging ${s1} mph, start from city A to go to city B. The slower car arrived at city B ${diff} hours after the other car. Find the distance between city A and city B.`,
      d, "miles",
      `Let $x$ be the distance between the two cities. Then $x$ divided by ${s1} must exceed $x$ divided by ${s2} by ${diff}. Write the appropriate equation and solve for $x$.`,
      `$\\dfrac{x}{${s1}} - \\dfrac{x}{${s2}} = ${diff}$. Multiply by ${s2}: $${mult}x - x = ${diff * s2}$, so $x = ${diff * s2} \\div ${mult - 1} = ${d}$ miles.`); },
  (r) => { const s1 = 3000 * ri(r, 1, 3), s2 = s1 + 1000 * ri(r, 1, 2), t = 10 * ri(r, 2, 6), d = (s1 * s2 * t) / (60 * (s2 - s1));
    return p(`Two space rockets are launched. The first one was launched with a speed of ${s1} mph. The second one, with a speed of ${s2} mph, was launched ${t} minutes later. Find their distance from earth when they are at equal distance from earth.`,
      d, "miles",
      `Let $x$ be the distance when they are at equal distance from earth. Then $x$ divided by ${s1} must exceed $x$ divided by ${s2} by ${t} minutes. Write the appropriate equation and solve for $x$. Be careful to change ${t} minutes to a fraction of an hour.`,
      `${t} minutes $= \\frac{${t}}{60}$ hour. $\\dfrac{x}{${s1}} - \\dfrac{x}{${s2}} = \\dfrac{${t}}{60}$, so $x \\cdot \\dfrac{${s2 - s1}}{${s1} \\cdot ${s2}} = \\dfrac{${t}}{60}$ and $x = \\dfrac{${s1} \\cdot ${s2} \\cdot ${t}}{60 \\cdot ${s2 - s1}} = ${d}$ miles.`); },
  (r) => {
    let s1 = 0, s2 = 0, r1 = 0, r2 = 0, d2 = 0, x = 0;
    do { s1 = 2 * ri(r, 5, 7); const diff = ri(r, 1, 2); s2 = s1 + diff; r2 = 5 * ri(r, 1, 2); r1 = 2 * r2; d2 = Math.floor(s2 / (diff + 1));
      x = (s1 * (120 * d2 + (r2 - r1) * s2)) / (60 * (s2 - s1)); } while (x < s2);
    const ans = round(x, 1);
    return p(`Two cyclists travel from city A to city B and start at the same time. The speed of the first cyclist is ${s2} mph and the speed of the second cyclist is ${s1} mph. After ${d2} miles the first cyclist returns to city A, rests ${r2} minutes and starts going back to city B. The two cyclists arrive at city B at the same time. Knowing that the second cyclist took a ${r1} minute rest, what is the distance between city A and city B? Round your answer to the nearest tenth of a mile.`,
      ans, "miles",
      `Let $x$ be the distance between the two cities. The time taken by the first cyclist is $\\dfrac{${2 * d2}}{${s2}} + \\dfrac{${r2}}{60} + \\dfrac{x}{${s2}}$. The time taken by the second cyclist is $\\dfrac{${r1}}{60} + \\dfrac{x}{${s1}}$. They took the same time from start to finish. Write the appropriate equation and solve for $x$.`,
      `$\\dfrac{${2 * d2}}{${s2}} + \\dfrac{${r2}}{60} + \\dfrac{x}{${s2}} = \\dfrac{${r1}}{60} + \\dfrac{x}{${s1}}$, so $x\\left(\\dfrac{1}{${s1}} - \\dfrac{1}{${s2}}\\right) = \\dfrac{${2 * d2}}{${s2}} - \\dfrac{${r1 - r2}}{60}$ and $x = \\dfrac{${s1}(${120 * d2} - ${(r1 - r2) * s2})}{60 \\cdot ${s2 - s1}} \\approx ${ans}$ miles.`);
  },
];

export const SDV_TEST = def({
  id: "sdv",
  title: "Distance, Speed & Time",
  intro: "Word problems on distance, speed and time. The units are already written after the answer box.",
  options: [HINT_OPTION],
  gen: (seed, n, opts) => rotating(T)(seed, n, opts).map((q) => withHint(q, opts, 0)),
});
