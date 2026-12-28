// The remote editor's GitHub side (lib/github-cms.ts) against a fake GitHub: a first save makes a
// branch, commits and opens a pull request; a refused pull request keeps the work on the branch;
// a stale file is a conflict; the save rules refuse lost ids before anything is sent.
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { GitHub, describe, loadBanks, openSessions, saveBank, uploadImage, type Who } from "../lib/github-cms.js";
import type { CannedBank } from "../lib/canned.js";

const bank = JSON.parse(readFileSync("data/canned/word-problems.json", "utf8")) as CannedBank;
const b64 = (s: string) => Buffer.from(s).toString("base64");

function fakeGitHub(o: { prAllowed: boolean }) {
  const calls: string[] = [];
  let sha = "sha-1";
  const files = new Map([["main", JSON.stringify(bank)]]);
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const u = new URL(url), m = init?.method ?? "GET", body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push(`${m} ${u.pathname}`);
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
    assert.match(String((init?.headers as Record<string, string>).authorization), /^Bearer t0ken$/);
    if (u.pathname.includes("/contents/public/canned/")) {
      const path = u.pathname.split("/contents/")[1];
      if (m === "PUT") { files.set(path, body.content); return json({ commit: { html_url: "https://github.com/x/commit/p" } }, 201); }
      return files.has(path) ? json({ content: files.get(path), sha: "p" }) : json({ message: "Not Found" }, 404);
    }
    if (u.pathname.endsWith("/git/ref/heads/main")) return json({ object: { sha: "c0ffee" } });
    if (m === "POST" && u.pathname.endsWith("/git/refs")) { files.set(body.ref.replace("refs/heads/", ""), files.get("main")!); return json({ ref: body.ref }, 201); }
    if (m === "PUT" && u.pathname.endsWith("/contents/data/canned/word-problems.json")) {
      if (body.sha !== sha) return json({ message: "does not match" }, 409);
      files.set(body.branch, Buffer.from(body.content, "base64").toString()); sha = `sha-${+sha.slice(4) + 1}`;
      return json({ commit: { html_url: "https://github.com/x/commit/1" } });
    }
    if (m === "POST" && u.pathname.endsWith("/pulls")) return o.prAllowed ? json({ number: 7, html_url: "https://github.com/x/pull/7", title: body.title }, 201) : json({ message: "Resource not accessible by personal access token" }, 403);
    if (u.pathname.endsWith("/pulls")) return json([]);
    if (u.pathname.includes("/git/matching-refs/heads/cms/")) return json([...files.keys()].filter((k) => k.startsWith("cms/")).map((k) => ({ ref: `refs/heads/${k}` })));
    if (u.pathname.endsWith("/contents/data/canned")) return json([{ name: "word-problems.json", path: "data/canned/word-problems.json", sha, type: "file" }]);
    if (u.pathname.endsWith("/contents/data/canned/word-problems.json")) return json({ content: b64(files.get(u.searchParams.get("ref")!) ?? files.get("main")!), sha });
    return json({ message: "unexpected " + u.pathname }, 500);
  }) as typeof fetch;
  return { calls, setSha: (s: string) => { sha = s; } };
}

const who: Who = { login: "teacher", canPush: true, main: "main" };
const edited = () => { const b = structuredClone(bank); b.items.find((x) => x.id === "draft-example")!.solution = "Half of $18$ is $9$."; return b; };

test("web editor: first save makes a branch, commits and opens a pull request; the next commits to it", async () => {
  const f = fakeGitHub({ prAllowed: true }), gh = new GitHub("t0ken");
  const r = await saveBank(gh, who, null, { name: "word-problems", bank: edited(), sha: "sha-1", before: bank, base: bank });
  assert.ok(!("errors" in r));
  assert.equal(r.session.number, 7);
  assert.match(r.session.branch, /^cms\/teacher-\d{12}$/);
  assert.deepEqual(f.calls.map((c) => c.split(" ")[0] + " " + c.split("/").pop()), ["GET main", "POST refs", "PUT word-problems.json", "POST pulls"]);
  f.calls.length = 0;
  const r2 = await saveBank(gh, who, r.session, { name: "word-problems", bank: edited(), sha: "sha-2", before: bank, base: bank });
  assert.ok(!("errors" in r2) && r2.session.number === 7);
  assert.deepEqual(f.calls, ["PUT /repos/psaab/saab.org/contents/data/canned/word-problems.json"], "no new branch or pull request");
  const banks = await loadBanks(gh, r.session.branch, "main");
  assert.equal(banks[0].bank?.items.find((x) => x.id === "draft-example")?.solution, "Half of $18$ is $9$.", "loads the branch");
  assert.equal(banks[0].base?.items.find((x) => x.id === "draft-example")?.solution, bank.items.find((x) => x.id === "draft-example")!.solution, "base is main");
});

test("web editor: a refused pull request keeps the work on the branch; a stale file is a conflict", async () => {
  fakeGitHub({ prAllowed: false });
  const gh = new GitHub("t0ken");
  const r = await saveBank(gh, who, null, { name: "word-problems", bank: edited(), sha: "sha-1", before: bank, base: bank });
  assert.ok(!("errors" in r));
  assert.equal(r.session.number, 0);
  assert.match(r.warning!, /Pull requests: write/);
  assert.match(r.session.url, /compare\/main\.\.\.cms\/teacher-/);
  const s = await openSessions(gh, "main");
  assert.deepEqual(s.map((x) => [x.number, x.branch]), [[0, r.session.branch]], "the branch is offered to continue");
  const stale = await saveBank(gh, who, r.session, { name: "word-problems", bank: edited(), sha: "sha-1", before: bank, base: bank });
  assert.ok("errors" in stale && stale.conflict, "the file changed since it was loaded");
});

test("web editor: the save rules refuse a lost live id before anything is sent", async () => {
  const f = fakeGitHub({ prAllowed: true });
  const r = await saveBank(new GitHub("t0ken"), who, null, { name: "word-problems", bank: { ...bank, items: bank.items.slice(1) }, sha: "sha-1", before: bank, base: bank });
  assert.ok("errors" in r && /permanent/.test(r.errors.join()));
  assert.deepEqual(f.calls, []);
  assert.equal(describe(bank, edited()), "change draft-example");
});

test("web editor: a picture is checked, committed to the session's branch, and never overwrites another", async () => {
  const f = fakeGitHub({ prAllowed: true }), gh = new GitHub("t0ken");
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1"/></svg>');
  const r = await uploadImage(gh, who, null, { bank: "word-problems", name: "Bags.svg", bytes: svg });
  assert.ok(!("errors" in r));
  assert.equal(r.path, "/canned/word-problems/bags.svg");
  assert.equal(r.session.number, 7, "the first upload opens the pull request");
  const same = await uploadImage(gh, who, r.session, { bank: "word-problems", name: "bags.svg", bytes: svg });
  assert.ok(!("errors" in same) && same.path === "/canned/word-problems/bags.svg", "the same file again is reused");
  const other = await uploadImage(gh, who, r.session, { bank: "word-problems", name: "bags.svg", bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><circle r="1"/></svg>') });
  assert.ok(!("errors" in other) && other.path === "/canned/word-problems/bags-2.svg", "a different file gets a free name");
  f.calls.length = 0;
  const bad = await uploadImage(gh, who, r.session, { bank: "word-problems", name: "x.svg", bytes: new TextEncoder().encode('<svg><script>alert(1)</script></svg>') });
  assert.ok("errors" in bad && /script/.test(bad.errors.join()));
  assert.deepEqual(f.calls, [], "refused before anything is sent");
});

test("web editor: corrections and their translations are one commit; a changed file is a conflict", async () => {
  const { saveEdits, describeEdits } = await import("../lib/github-edits.js");
  const { editsJson, noEdits } = await import("../lib/edits.js");
  const empty = editsJson(noEdits()), calls: string[] = [];
  let tree: { path: string; content: string }[] = [], onBranch = empty;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const u = new URL(url), m = init?.method ?? "GET", body = init?.body ? JSON.parse(String(init.body)) : undefined, p = u.pathname.replace("/repos/psaab/saab.org", "");
    calls.push(`${m} ${p}`);
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
    if (m === "GET" && p.startsWith("/git/ref/heads/")) return json({ object: { sha: "head1" } });
    if (p === "/contents/data/edits/hsm.json") { assert.equal(u.searchParams.get("ref"), "head1"); return new Response(onBranch); }
    if (p === "/contents/data/i18n/fr/hsm.json") return new Response('{\n"a": "x",\n"c": "z"\n}\n');
    if (m === "GET" && p === "/git/commits/head1") return json({ tree: { sha: "tree1" } });
    if (p === "/git/trees") { assert.equal(body.base_tree, "tree1"); tree = body.tree; return json({ sha: "tree2" }); }
    if (p === "/git/commits") { assert.deepEqual(body.parents, ["head1"]); return json({ sha: "head2", html_url: "https://github.com/x/commit/2" }); }
    if (m === "PATCH") { assert.deepEqual(body, { sha: "head2", force: false }); return json({}); }
    if (p === "/git/refs") return json({}, 201);
    if (p === "/pulls") return json({ number: 8, html_url: "u", title: "t" }, 201);
    return json({ message: `unexpected ${m} ${p}` }, 500);
  }) as typeof fetch;
  const file = { texts: [{ bank: "hsm/algebra", id: "p1", v: 0, f: "q" as const, from: "a", to: "b" }], hidden: [] };
  const commit = { files: [{ suite: "hsm", before: empty, file }], lines: [{ lang: "fr" as const, book: "hsm", add: { b: "y" } as Record<string, string> }, { lang: "es" as const, book: "hsm", add: {} as Record<string, string> }], message: "Correct" };
  const r = await saveEdits(new GitHub("t0ken"), who, null, commit);
  assert.ok(!("errors" in r) && r.session.number === 8);
  assert.deepEqual(tree.map((t) => [t.path, t.content]), [["data/edits/hsm.json", editsJson(file)], ["data/i18n/fr/hsm.json", '{\n"a": "x",\n"b": "y",\n"c": "z"\n}\n']]);
  onBranch = editsJson(file); calls.length = 0;
  const again = await saveEdits(new GitHub("t0ken"), who, r.session, commit);
  assert.ok("errors" in again && again.conflict);
  assert.ok(!calls.some((c) => !c.startsWith("GET")), "nothing is written on a conflict");
  assert.equal(describeEdits(noEdits(), { texts: [...file.texts, { ...file.texts[0], v: 1 }], hidden: [{ bank: "hsm/trig", id: "p2", why: "x" }] }), "correct hsm/algebra p1 (2 versions); hide hsm/trig p2");
});
