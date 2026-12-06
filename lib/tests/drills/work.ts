// workcompletion.cgi — Work completion problems (7 templates, in rotation).
// Answers are exact: "You can give the answer as a fraction m/n."
import { ri } from "../../rng";
import type { Problem } from "../../problem";
import { def } from "../util";
import { rotating, Qr, exactCheck, qTex, qLabel, type Q, type Template } from "./common";

const FR = " You can give the answer as a fraction m/n.";
const f = (a: number | string, b: number | string) => `\\dfrac{${a}}{${b}}`;
const p = (prompt: string, ans: Q, hint: string, solution: string): Problem => ({
  prompt: prompt + FR, check: exactCheck(ans), answerLabel: qLabel(ans), unit: "hours",
  placeholder: "e.g. 24/7 or 3 3/7", hint, solution: `${solution} $= ${qTex(ans)}$ hours.`,
});

const T: Template[] = [
  (r) => { const t1 = ri(r, 2, 8), t2 = ri(r, 2, 8), a = Qr(t1 * t2, t1 + t2);
    return p(`The first painter can finish a paint job in ${t1} hours. The second painter can finish the same job in ${t2} hours. How long would it take them to finish the job if they are working together?`, a,
      `Let $x$ be the time needed for both of them to finish the job. The first painter alone can finish $${f(1, t1)}$ of the job in one hour. The second painter alone can finish $${f(1, t2)}$ of the job in one hour. Together they can finish $${f(1, t1)} + ${f(1, t2)}$ of the job in one hour. This last quantity should be equal to $${f(1, "x")}$. Write the appropriate equation and solve for $x$.`,
      `$${f(1, "x")} = ${f(1, t1)} + ${f(1, t2)} = ${f(t1 + t2, t1 * t2)}$, so $x = ${f(t1 * t2, t1 + t2)}$`); },
  (r) => { let t1 = 0, t = 0; do { t1 = ri(r, 2, 8); t = ri(r, 2, 6); } while (t1 <= t);
    const a = Qr(t * t1, t1 - t);
    return p(`Two gardeners can finish a plowing job in ${t} hours. The first gardener, working alone, can finish the same job in ${t1} hours. How long would it take the second gardener to finish the same job alone?`, a,
      `Let $x$ be the time needed for the second one to finish the job alone. You should convince yourself, after solving the previous kind of problem, that the appropriate equation is $${f(1, t)} = ${f(1, t1)} + ${f(1, "x")}$. Solve it for $x$.`,
      `$${f(1, "x")} = ${f(1, t)} - ${f(1, t1)} = ${f(t1 - t, t * t1)}$, so $x = ${f(t * t1, t1 - t)}$`); },
  (r) => { const t1 = ri(r, 2, 8), t2 = ri(r, 2, 8), t3 = ri(r, 2, 8), den = t1 * t2 + t2 * t3 + t1 * t3, a = Qr(t1 * t2 * t3, den);
    return p(`Three workers are to accomplish a job. The first worker can finish the job in ${t1} hours. The second worker can finish the job in ${t2} hours. The third worker can finish the job in ${t3} hours. How long would it take the three workers to finish the job if they work together?`, a,
      `Let $x$ be the time needed for the three workers to finish the job working together. Equate the fractions of the job that can be accomplished in one hour to get the equation $${f(1, "x")} = ${f(1, t1)} + ${f(1, t2)} + ${f(1, t3)}$. Solve it for $x$.`,
      `$${f(1, "x")} = ${f(1, t1)} + ${f(1, t2)} + ${f(1, t3)} = ${f(den, t1 * t2 * t3)}$, so $x = ${f(t1 * t2 * t3, den)}$`); },
  (r) => { let t1 = 0, t2 = 0, t = 0, den = 0; do { t1 = ri(r, 2, 8); t2 = ri(r, 2, 8); t = ri(r, 2, 5); den = t1 * t2 - t * t2 - t1 * t; } while (den <= 0 || t >= t1 || t >= t2);
    const num = t * t1 * t2, a = Qr(num, den);
    return p(`Three workers are to accomplish a job. The first worker can finish the job in ${t1} hours. The second worker can finish the job in ${t2} hours. The third worker can finish the job in $x$ hours. The three workers can finish the job in ${t} hours if they work together. Find $x$.`, a,
      `Equate the fractions of the job that can be accomplished in one hour by the three working together to get the equation $${f(1, t)} = ${f(1, t1)} + ${f(1, t2)} + ${f(1, "x")}$. Solve it for $x$.`,
      `$${f(1, "x")} = ${f(1, t)} - ${f(1, t1)} - ${f(1, t2)} = ${f(den, num)}$, so $x = ${f(num, den)}$`); },
  (r) => { let t1 = 0, t2 = 0, t = 0; do { t1 = ri(r, 2, 8); t2 = ri(r, 2, 8); t = ri(r, 2, 5); } while (t >= t1 || t >= t2);
    const a = Qr((t1 - t) * t2, t1 + t2);
    return p(`A pool has two inlet pipes. The first inlet can fill the pool in ${t1} hours, the other can fill it in ${t2} hours. The first pipe is open for ${t} hours and then the second is opened as well. How long will it take for the pool to be filled after the second pipe is opened?`, a,
      `In ${t} hours, the first pipe will fill $u = ${f(t, t1)}$ of the pool. In one hour, the two pipes together will fill $v = ${f(1, t1)} + ${f(1, t2)}$ of the pool. The answer is $${f("1 - u", "v")}$.`,
      `$u = ${f(t, t1)}$, so $1 - u = ${f(t1 - t, t1)}$ is left; $v = ${f(t1 + t2, t1 * t2)}$. Time $= ${f(t1 - t, t1)} \\div ${f(t1 + t2, t1 * t2)} = ${f((t1 - t) * t2, t1 + t2)}$`); },
  (r) => { let t1 = 0, t2 = 0; do { t1 = ri(r, 2, 6); t2 = ri(r, 2, 11); } while (t2 <= t1);
    const a = Qr(t1 * t2, t2 - t1);
    return p(`A pond has an inlet to fill it up and an outlet to drain it. The inlet can fill it in ${t1} hours and the outlet can drain it in ${t2} hours. Suppose the pond was empty and the person in charge of filling it up opened the inlet but forgot to close the outlet. How long will it take for the pond to get filled?`, a,
      `Let $x$ be the time needed for the pond to be filled. In one hour $${f(1, "x")}$ of the pond will be filled. Also in one hour $${f(1, t1)} - ${f(1, t2)}$ of the pond will be filled. Write the appropriate equation and solve for $x$.`,
      `$${f(1, "x")} = ${f(1, t1)} - ${f(1, t2)} = ${f(t2 - t1, t1 * t2)}$, so $x = ${f(t1 * t2, t2 - t1)}$`); },
  (r) => { let t1 = 0, t2 = 0, t = 0; do { t1 = ri(r, 2, 6); t = ri(r, 2, 4); t2 = ri(r, 2, 11); } while (t2 <= t1 || t >= t1);
    const num = t1 * t2 - t * t2 + t * t1, a = Qr(num, t2);
    return p(`A pond has an inlet to fill it up and an outlet to drain it. The inlet can fill it in ${t1} hours and the outlet can drain it in ${t2} hours. Suppose the pond was empty and the person in charge of filling it up opened the inlet but forgot to close the outlet. After ${t} hours, he realized that the outlet was still open. At that time, he closed the outlet. How long did it take for the pond to get filled after the outlet was closed?`, a,
      `In ${t} hours $u = ${f(t, t1)} - ${f(t, t2)}$ of the pond will be filled. So $1 - u$ of the pond will still have to be filled by the inlet. Try to convince yourself that the answer must be $${t1}(1 - u)$.`,
      `$u = ${f(t, t1)} - ${f(t, t2)} = ${f(t * (t2 - t1), t1 * t2)}$, so $1 - u = ${f(num, t1 * t2)}$. The inlet alone needs $${t1}(1 - u) = ${f(num, t2)}$`); },
];

export const WORK_TEST = def({
  id: "work",
  title: "Work Completion",
  intro: "Painters, workers, pipes and ponds. Give the exact answer; a fraction m/n is fine.",
  gen: rotating(T),
});
