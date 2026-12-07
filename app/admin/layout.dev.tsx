// Local admin (dev only; never in a production build — see next.config.mjs pageExtensions).
import Link from "next/link";
import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = { title: "Admin — saab.org (local)", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin">
      <div className="adminBar">
        <strong>Local admin</strong>
        <nav><Link href="/admin">All content</Link><Link href="/admin/qa">Quality checks</Link><Link href="/admin/canned">Canned problems</Link></nav>
        <span className="muted small">Only under <code>npm run admin</code> on this machine — answers are shown.</span>
      </div>
      {children}
    </div>
  );
}
