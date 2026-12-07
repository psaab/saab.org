// Shared test helpers (not a test file: node --test only runs *.test.js).
import type { Problem } from "../lib/problem.js";
import { rightAnswer } from "../lib/grade.js";
import { plainText } from "../lib/legacy.js";
import { setGrade3Loader } from "../lib/tests/grade3/lazy.js";

// The registry loads the Grade 3 generators with import(), which CommonJS
// tests can't resolve without an extension: hand it require() instead.
setGrade3Loader(async () => require("../lib/tests/grade3/index.js"));

// The input that a student who knows the answer would give.
export { rightInput } from "../lib/rightinput.js";
