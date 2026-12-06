// Shared SVG helpers for the Grade 3 pictures: each picture is a data: URI
// for Problem.image (or an <img> inside an html: true choice), drawn on white
// so it reads the same in dark mode (the page shows .qimg on white).
export const INK = "#14213d", RED = "#e0301e", YELLOW = "#ffd84d", BLUE = "#2f5fd0", GREEN = "#2e9e5b", ORANGE = "#f28c28", PALE = "#f3f5f9", GRID = "#9aa5b8";
export const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
export const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A whole picture. `wide` lets it use more width (id="widepic", app/globals.css). */
export const svgDoc = (w: number, h: number, body: string, wide = false) =>
  uri(`<svg xmlns="http://www.w3.org/2000/svg"${wide ? ' id="widepic"' : ""} viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="system-ui,Helvetica,Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`);
/** Text in a picture (escaped). */
export const text = (x: number, y: number, s: string, o: { size?: number; anchor?: "start" | "middle" | "end"; fill?: string; weight?: string } = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size ?? 14}" text-anchor="${o.anchor ?? "middle"}" fill="${o.fill ?? INK}"${o.weight ? ` font-weight="${o.weight}"` : ""}>${esc(s)}</text>`;
/** A picture as a choice: use with Problem.html = true. */
export const imgChoice = (src: string, alt: string) => `<img src="${src}" alt="${esc(alt)}" class="choiceimg">`;
