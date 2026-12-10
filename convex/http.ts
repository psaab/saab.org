// Serves the site: the static export (npm run build), stored by @convex-dev/static-hosting.
// The component's own routes are not mounted (they send no security headers); serveExport
// (lib/static-serve.ts) gives pages the CSP with a fresh nonce on every script, the theme from
// the cookie, the picture sandbox and the other headers, exactly as scripts/serve-static.ts does
// locally and in CI. /banks/... is stored in its own instance (bankPictures; convex.config.ts).
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { components } from "./_generated/api";
import { serveExport } from "../lib/static-serve";

const serve = httpAction((ctx, request) =>
  serveExport(request, async (file) => {
    const store = file.startsWith("/banks/") ? components.bankPictures : components.staticHosting;
    const asset = await ctx.runQuery(store.lib.resolveAssetForHttp, { path: file, spaFallback: false });
    const url = asset?.storageUrl;
    if (!asset || !url) return null;
    return { contentType: asset.contentType, etag: asset.etag, open: () => fetch(url) };
  }),
);

const http = httpRouter();
http.route({ pathPrefix: "/", method: "GET", handler: serve });
export default http;
