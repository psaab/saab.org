// The "For Annabelle" one-topic drills (saab/*.cgi, 2021–23), each its own
// test. Generators are ported in time.ts, fractions.ts and division.ts;
// drills that served templates from the elementary bank are in banked.ts.
// (Mixed daily practice and the forab batch engine are the Elementary suite.)
import type { TestDef } from "../types";
import { ADD_SUB_TIME_TEST, CONVERT_TIME_TEST, READ_CLOCK_TEST } from "./time";
import { EQUIVALENT_FRACTIONS_TEST, COMPARE_FRACTIONS_TEST, PICTURE_FRACTIONS_TEST, MIXED_FRACTIONS_TEST } from "./fractions";
import { LONG_DIVISION_TEST } from "./division";
import { BANKED_TESTS } from "./banked";

export const ELEMENTARY_DRILLS: TestDef[] = [
  ADD_SUB_TIME_TEST, CONVERT_TIME_TEST, READ_CLOCK_TEST,
  EQUIVALENT_FRACTIONS_TEST, COMPARE_FRACTIONS_TEST, PICTURE_FRACTIONS_TEST, MIXED_FRACTIONS_TEST,
  LONG_DIVISION_TEST, ...BANKED_TESTS,
];
