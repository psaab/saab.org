// MathDrills (saab/mathdrills/*.cgi): faithful ports, one module per drill
// family under lib/tests/drills/. fruit-addition lives elsewhere.
import type { TestDef } from "./types";
import { FACTOR_TEST } from "./drills/factor";
import { SDV_TEST } from "./drills/sdv";
import { PERCENT_TEST } from "./drills/percent";
import { WORK_TEST } from "./drills/work";
import { ROOTS_TEST } from "./drills/roots";
import { LINEQ_TEST } from "./drills/lineq";
import { PRIMEF_TEST, LCMGCD_TEST, BASE_TEST, FRACTION_TEST, PROBABILITY_TEST } from "./drills/numbers";

export const DRILL_TESTS: TestDef[] = [
  FACTOR_TEST, SDV_TEST, PERCENT_TEST, PRIMEF_TEST, LCMGCD_TEST, WORK_TEST,
  ROOTS_TEST, LINEQ_TEST, FRACTION_TEST, PROBABILITY_TEST, BASE_TEST,
];
