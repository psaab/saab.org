/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV === "development";
// Pages get their Content-Security-Policy (with a per-request script nonce) from middleware.ts.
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
  distDir: dev ? ".next-dev" : ".next",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The problem editor's GitHub token must never leave in a Referer header.
      { source: "/cms", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/cms/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      ...["canned", "banks", "dmv"].map((d) => ({ source: `/${d}/:path*`, headers: [{ key: "Content-Security-Policy", value: pictureCsp }] })),
    ];
  },
};
