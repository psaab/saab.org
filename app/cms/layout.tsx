// The remote editor for canned problems (app/cms/page.tsx). Unlisted and not indexed; its CSP
// (next.config.mjs) is the site's plus connect-src https://api.github.com, for this path only.
import type { Metadata } from "next";
import "../admin/admin.css";

export const metadata: Metadata = { title: "Problem editor — saab.org", robots: { index: false, follow: false } };

export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin">{children}</div>;
}
