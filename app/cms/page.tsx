"use client";
// The remote editor: the local admin's canned-problem editor (components/admin/CannedBanks), with
// GitHub as the backend (lib/github-cms.ts). Sign in with a fine-grained token limited to the
// repository; every save is a commit on a cms/… branch with a pull request, which CI checks and
// the owner merges and deploys. The token stays in this browser (this tab, unless "remember").
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import CannedBanks, { type Backend } from "@/components/admin/CannedBanks";
import { GitHub, REPO, imageFromBranch, loadBanks, openSessions, saveBank, uploadImage, whoAmI, type Session, type Who } from "@/lib/github-cms";
import type { CannedBank } from "@/lib/canned";

const KEY = "saab-cms-token";
const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

export default function Cms() {
  const [token, setToken] = useState(""), [remember, setRemember] = useState(false);
  const [gh, setGh] = useState<GitHub | null>(null), [who, setWho] = useState<Who | null>(null);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined); // undefined: not chosen yet; null: new edits from main
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [run, setRun] = useState(0);
  const sessionRef = useRef<Session | null>(null);

  const signIn = async (t: string, keep: boolean) => {
    setErr(""); setBusy(true);
    try {
      const g = new GitHub(t.trim()), w = await whoAmI(g);
      if (!w.canPush) throw new Error(`Signed in as ${w.login}, but that account can't write to ${REPO}.`);
      (keep ? localStorage : sessionStorage).setItem(KEY, t.trim());
      setGh(g); setWho(w); setToken("");
      setSessions(await openSessions(g, w.main));
    } catch (e) { setErr((e as Error).message); sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); }
    setBusy(false);
  };
  useEffect(() => {
    const t = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    if (t) signIn(t, !!localStorage.getItem(KEY));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const signOut = () => { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); setGh(null); setWho(null); setSessions(null); setSession(undefined); };
  const choose = (s: Session | null) => { sessionRef.current = s; setSession(s); setRun((n) => n + 1); };

  const backend: Backend | null = gh && who && session !== undefined ? {
    load: () => loadBanks(gh, sessionRef.current?.branch ?? who.main, who.main),
    async save(b, bank) {
      const r = await saveBank(gh, who, sessionRef.current, { name: b.name, bank, sha: (b.version as string | null) ?? null, before: b.bank, base: (b.base === undefined ? b.bank : b.base) as CannedBank | null });
      if ("errors" in r) return r;
      const opened = !sessionRef.current?.number && r.session.number > 0;
      sessionRef.current = r.session; setSession(r.session);
      if (r.warning) return { ok: `Committed ${b.name}.json to ${r.session.branch}. ${r.warning}` };
      return { ok: `${opened ? `Opened pull request #${r.session.number} and committed` : "Committed"} ${b.name}.json to ${r.session.branch}. CI is checking it.` };
    },
    pictures: {
      async upload(bank, name, bytes) {
        const r = await uploadImage(gh, who, sessionRef.current, { bank, name, bytes });
        if ("errors" in r) return r;
        const opened = !sessionRef.current?.number && r.session.number > 0;
        sessionRef.current = r.session; setSession(r.session);
        return { path: r.path, note: `Committed public${r.path} to ${r.session.branch}${opened ? ` and opened pull request #${r.session.number}` : ""}.${r.warning ? ` ${r.warning}` : ""} Commit the bank too, so the problem uses it.` };
      },
      // Not deployed yet (new on the branch): read it from GitHub.
      async resolve(path) {
        const there = await fetch(path, { method: "HEAD" }).then((r) => r.ok && (r.headers.get("content-type") ?? "").startsWith("image/")).catch(() => false);
        return there ? null : imageFromBranch(gh, sessionRef.current?.branch ?? who.main, path);
      },
    },
    saveLabel: (name) => (sessionRef.current?.number ? `Commit ${name}.json` : `Commit ${name}.json and open a pull request`),
    reloadLabel: "Load the version on GitHub (drops your changes)",
    intro: null,
  } : null;

  return (
    <main className="wrap adminWrap">
      <p className="crumb"><Link href="/">← saab.org</Link></p>
      <h1>Problem editor</h1>
      {!who ? (
        <section className="card">
          <p style={{ marginTop: 0 }}>Edit the hand-written (canned) problems of saab.org from any browser. Your changes become a <strong>pull request</strong> on <code>{REPO}</code>: nothing reaches the site until the owner merges and deploys it.</p>
          <p className="small">Sign in with a GitHub <a href={TOKEN_URL} target="_blank" rel="noreferrer">fine-grained personal access token</a>: repository access <strong>only {REPO}</strong>; permissions <strong>Contents</strong> and <strong>Pull requests</strong>, read and write; a short expiry. The token stays in this browser and is sent only to GitHub.</p>
          <form className="row" onSubmit={(e) => { e.preventDefault(); signIn(token, remember); }}>
            <label>Token <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" style={{ width: "24rem" }} /></label>
            <label className="small"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> remember on this device</label>
            <button className="primary" disabled={!token.trim() || busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
          {err && <p role="alert" className="warn">{err}</p>}
        </section>
      ) : (
        <>
          <div className="adminBar" style={{ borderRadius: 10, margin: ".5rem 0 1rem" }}>
            <span>Signed in as <strong>{who.login}</strong></span>
            {session?.number ? <span>Editing pull request <a href={session.url} target="_blank" rel="noreferrer">#{session.number}</a> (<code>{session.branch}</code>)</span>
              : session ? <span>Editing branch <code>{session.branch}</code>: <a href={session.url} target="_blank" rel="noreferrer">open its pull request on GitHub</a></span>
              : session === null ? <span>New edits from <code>{who.main}</code>: the first commit opens a pull request</span> : null}
            {session !== undefined && <button type="button" onClick={() => { if (window.confirm("Leave this editing session? Unsaved changes are lost.")) { setSession(undefined); openSessions(gh!, who.main).then(setSessions); } }}>Switch</button>}
            <button type="button" onClick={signOut}>Sign out</button>
          </div>
          {session === undefined ? (
            <section className="card">
              <h2 style={{ marginTop: 0 }}>What do you want to work on?</h2>
              <p><button type="button" className="primary" onClick={() => choose(null)}>Start new edits</button> <span className="muted small">from the problems on <code>{who.main}</code>; your first commit opens a pull request</span></p>
              {sessions === null ? <p className="muted">Looking for open pull requests…</p> : sessions.length > 0 && <>
                <p>Or continue work from this editor:</p>
                <ul>{sessions.map((s) => <li key={s.branch}><button type="button" className="link" onClick={() => choose(s)}>{s.number ? `#${s.number} ` : ""}{s.title}</button> <span className="muted small">{s.author} · <code>{s.branch}</code> · <a href={s.url} target="_blank" rel="noreferrer">on GitHub</a></span></li>)}</ul>
              </>}
              <p className="muted small">Pictures (SVG or PNG, up to 200 KB) are uploaded with the Picture field of a problem and committed to the same pull request. A new kind or test for a new skill needs a code change (<code>lib/tests/canned.ts</code>).</p>
            </section>
          ) : backend && <CannedBanks key={run} backend={backend} />}
        </>
      )}
    </main>
  );
}
