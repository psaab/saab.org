// Every runnable test, by id. Content modules are separate so banks and
// generators can be worked on independently.
import type { TestDef } from "./tests/types";
import { DRILL_TESTS } from "./tests/drills";
import { TIMED_TESTS } from "./tests/timed";
import { SUITE_TESTS } from "./tests/suites";
import { BANK_TESTS } from "./tests/banks";
import { MOE_TESTS } from "./tests/moe";
import { YOUNGSTER_TESTS } from "./tests/youngsters";

export const TESTS: Record<string, TestDef> = Object.fromEntries(
  [...DRILL_TESTS, ...TIMED_TESTS, ...SUITE_TESTS, ...BANK_TESTS, ...MOE_TESTS, ...YOUNGSTER_TESTS].map((t) => [t.id, t]),
);
