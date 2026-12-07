/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV === "development";
const securityHeaders = [
  // Dev only: React's dev build needs eval (never in production).
  { key: "Content-Security-Policy", value: `default-src 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
export default {
  // The local admin (app/admin/**/*.dev.tsx, app/api/admin/**/route.dev.ts) exists only under
  // `next dev`: a production build never compiles those files, so no route, no bundle, no answer key.
  pageExtensions: dev ? ["dev.tsx", "dev.ts", "tsx", "ts"] : ["tsx", "ts"],
  // A dev server keeps its own build directory, so it never clobbers a production build in .next.
  distDir: dev ? ".next-dev" : ".next",
  async headers() { return [{ source: "/(.*)", headers: securityHeaders }]; },
};
