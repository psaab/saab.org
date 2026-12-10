import { defineApp } from "convex/server";
import staticHosting from "@convex-dev/static-hosting/convex.config";

// The site is a static export (npm run build:static) stored by the static-hosting component.
// The component's own HTTP routes are not mounted: convex/http.ts serves the files, because it
// has to add the security headers and the per-request script nonce.
// One upload holds at most 1,800 files, so the imported problems' pictures (/banks, about 1,500
// files) have an instance of their own: build:static moves them to out-banks/.
const app = defineApp();
app.use(staticHosting);
app.use(staticHosting, { name: "bankPictures" });

export default app;
