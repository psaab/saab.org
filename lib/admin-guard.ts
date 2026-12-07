// The local admin API's guard (app/api/admin/**/route.dev.ts, dev-only): only under `next dev`,
// only from this machine (the Host header, which also stops DNS rebinding), and writes only from
// the admin pages themselves (same Origin, JSON body: no cross-site form posts).
export function localOnly(req: Request): Response | null {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const hostport = req.headers.get("host") ?? "", host = hostport.replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && process.env.ADMIN_ALLOW_HOST !== host) return new Response("Local only", { status: 403 });
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    let same = false;
    try { same = !!origin && new URL(origin).host === hostport; } catch { same = false; }
    if (!same || !req.headers.get("content-type")?.startsWith("application/json")) return new Response("Forbidden", { status: 403 });
  }
  return null;
}
