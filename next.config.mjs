/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV === "development";
// Dev only: React's dev build needs eval (never in production).
const csp = (connect) => `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src ${connect}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`;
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
  // The remote problem editor (/cms) alone may talk to GitHub's API; everything else stays 'self'.
  async headers() {
    const cms = [{ key: "Content-Security-Policy", value: csp("'self' https://api.github.com") }, { key: "Referrer-Policy", value: "no-referrer" }, ...securityHeaders.filter((h) => h.key !== "Referrer-Policy")];
    return [
      { source: "/((?!cms(?:/|$)).*)", headers: [{ key: "Content-Security-Policy", value: csp("'self'") }, ...securityHeaders] },
      { source: "/cms", headers: cms },
      { source: "/cms/:path*", headers: cms },
    ];
  },
};
