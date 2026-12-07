"use client";
// Canned banks on this machine: data/canned/*.json read fresh, and saved through
// POST /api/admin/canned (atomic; refused if the file changed on disk, if a live id or variant
// would disappear, or on errors outside drafts). The page itself is components/admin/CannedBanks.
import Link from "next/link";
import CannedBanks, { type Backend, type Loaded } from "@/components/admin/CannedBanks";

const local: Backend = {
  load: () => fetch("/api/admin/canned", { cache: "no-store" }).then((r) => r.json())
    .then((x: { banks: (Omit<Loaded, "version"> & { mtime: number | null })[] }) => x.banks.map(({ mtime, ...b }) => ({ ...b, version: mtime }))),
  async save(b, bank) {
    const r = await fetch("/api/admin/canned", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: b.name, bank, mtime: b.version ?? null }) });
    const x = await r.json().catch(() => ({ errors: [`HTTP ${r.status}`] }));
    return r.ok ? { ok: `Saved data/canned/${b.name}.json.` } : { errors: x.errors ?? [`HTTP ${r.status}`], conflict: !!x.conflict };
  },
  pictures: {
    async upload(bank, name, bytes) {
      let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
      const r = await fetch("/api/admin/canned/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bank, name, data: btoa(bin) }) });
      const x = await r.json().catch(() => ({ errors: [`HTTP ${r.status}`] }));
      return r.ok ? { path: x.path, note: `Saved public${x.path}.` } : { errors: x.errors ?? [`HTTP ${r.status}`] };
    },
  },
  saveLabel: (name) => `Save ${name}.json`,
  reloadLabel: "Load the version on disk (drops your changes)",
  intro: <>
    <p className="crumb"><Link href="/admin">← All content</Link></p>
    <h1>Canned problems</h1>
    <p className="muted">Hand-written problems in <code>data/canned/&lt;bank&gt;.json</code> (format and rules: <code>docs/CANNED.md</code>). Edit here and save, or edit the file and reload.
      Saving writes the file on this machine; nothing is committed. <code>npm test</code> then runs the same checks plus MathJax, pictures and duplicates.</p>
  </>,
};

export default function CannedAdmin() {
  return <main className="wrap adminWrap"><CannedBanks backend={local} /></main>;
}
