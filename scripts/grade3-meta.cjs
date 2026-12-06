// Writes lib/tests/grade3/meta.json: the Grade 3 tests' titles, intros and
// option labels, so the registry can list them without loading the
// generators (they load with import() when a test starts).
//   npm run grade3-meta      (compiles, then runs this)
// tests/grade3-meta.test.ts fails when the file is out of date.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const { GRADE3_TESTS } = require(path.join(root, ".test-build/lib/tests/grade3/index.js"));
const meta = GRADE3_TESTS.map(({ id, title, intro, counts, options }) => ({ id, title, intro, counts, options }));
fs.writeFileSync(path.join(root, "lib/tests/grade3/meta.json"), JSON.stringify(meta, null, 1) + "\n");
console.log(`grade3 meta: ${meta.length} tests`);
