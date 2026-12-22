// Every runnable test, by id. Content modules are separate so banks and
// generators can be worked on independently.
import type { TestDef } from "./tests/types";
import { DRILL_TESTS } from "./tests/drills";
import { TIMED_TESTS } from "./tests/timed";
import { SUITE_TESTS } from "./tests/suites";
import { BANK_TESTS } from "./tests/banks";
import { MOE_TESTS } from "./tests/moe";
import { YOUNGSTER_TESTS } from "./tests/youngsters";
import { ELEMENTARY_DRILLS } from "./tests/elementary";
import { GRADE3_TESTS } from "./tests/grade3/lazy";
import { COORDINATE_TESTS } from "./tests/coordinates";
import { CANNED_TESTS } from "./tests/canned";

/** Called with a test's id before it makes problems (lib/lang.ts loads that test's phrase book). */
export const beforeGen = new Set<(id: string) => Promise<void> | void>();
const announced = (t: TestDef): TestDef => ({
  ...t,
  gen: async (seed, n, opts) => { if (beforeGen.size) await Promise.all([...beforeGen].map((f) => f(t.id))); return t.gen(seed, n, opts); },
});

export const TESTS: Record<string, TestDef> = Object.fromEntries(
  [...DRILL_TESTS, ...TIMED_TESTS, ...SUITE_TESTS, ...BANK_TESTS, ...MOE_TESTS, ...YOUNGSTER_TESTS, ...ELEMENTARY_DRILLS, ...GRADE3_TESTS, ...COORDINATE_TESTS, ...CANNED_TESTS].map((t) => [t.id, announced(t)]),
);
