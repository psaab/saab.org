/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV === "development";
// `npm run build` (scripts/build-static.mjs): a static export for Convex hosting. There is no
// Next.js server then, so convex/http.ts sends the headers below and the page CSP instead.
const staticExport = process.env.STATIC_EXPORT === "1";
// Pages get their Content-Security-Policy (with a per-request script nonce) from middleware.ts.
// These headers repeat lib/security.ts (this file can't import TypeScript); tests/security.test.ts
// checks they agree.
// Pictures are also served on their own, on this origin: an SVG opened directly must never run
// anything, so they get a policy that allows no scripts at all and a sandbox.
const pictureCsp = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";
const securityHeaders = [
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
export default {
  // The local admin (app/admin/**/*.dev.tsx, app/api/admin/**/route.dev.ts) exists only under
  // `next dev`: a production build never compiles those files, so no route, no bundle, no answer key.
  pageExtensions: dev ? ["dev.tsx", "dev.ts", "tsx", "ts"] : ["tsx", "ts"],
  // A dev server keeps its own build directory, so it never clobbers a production build in .next.
  // (A language's own export goes to its own directory: scripts/build-static.mjs.)
  distDir: dev ? ".next-dev" : staticExport ? process.env.EXPORT_DIR || "out" : ".next",
  // The exports of one build, one per language, must be one site: the same build id.
  ...(process.env.BUILD_ID ? { generateBuildId: () => process.env.BUILD_ID } : {}),
  poweredByHeader: false,
  ...(staticExport ? { output: "export" } : { headers }),
};

export async function headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The problem editor's GitHub token must never leave in a Referer header.
      { source: "/cms", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/cms/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      ...["canned", "banks", "dmv"].map((d) => ({ source: `/${d}/:path*`, headers: [{ key: "Content-Security-Policy", value: pictureCsp }] })),
    ];
}
