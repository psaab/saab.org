// The permanent-id rules for canned banks, against an earlier commit (CI: the pull request's
// base, or the push's previous head). Whatever made the edit (the local admin, the web editor
// at /cms, a CSV import, a hand edit), a live or retired item may not lose its id or a variant,
// or go back to draft: review queues and the problem log refer to them.
//   node .test-build/scripts/check-canned-edits.js <git ref>
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { checkEdit, type CannedBank } from "../lib/canned.js";

const ref = process.argv[2];
if (!ref) { console.error("usage: check-canned-edits <git ref>"); process.exit(2); }
const before = (f: string): CannedBank | null => {
  try { return JSON.parse(execFileSync("git", ["show", `${ref}:data/canned/${f}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { return null; }
};
const now = new Set(readdirSync("data/canned").filter((f) => f.endsWith(".json")));
const errors: string[] = [];
for (const f of now) errors.push(...checkEdit(before(f), JSON.parse(readFileSync(`data/canned/${f}`, "utf8"))));
// A whole bank file deleted: every item in it that was ever served is gone.
const was = (() => { try { return execFileSync("git", ["ls-tree", "--name-only", `${ref}:data/canned`], { encoding: "utf8" }).split("\n").filter((f) => f.endsWith(".json")); } catch { return []; } })();
for (const f of was) if (!now.has(f)) {
  const b = before(f);
  if (b?.items.some((it) => it.status !== "draft")) errors.push(`data/canned/${f} was deleted, but it has live or retired items (retire them instead)`);
}
if (errors.length) { for (const e of errors) console.error(`✗ ${e}`); process.exit(1); }
console.log(`✓ canned banks keep every permanent id and variant (against ${ref})`);
