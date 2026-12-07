// Dev-only: upload a picture for a canned bank into public/canned/<bank>/ (the local editor).
//   POST { bank, name, data (base64) } → { path }   (a free name: "x.svg", else "x-2.svg", …)
// checkImage refuses anything but a plain SVG or PNG of at most 200 KB. Never overwrites.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { checkImage, imageName } from "@/lib/canned";
import { localOnly } from "@/lib/admin-guard";

export async function POST(req: Request) {
  const no = localOnly(req);
  if (no) return no;
  let body: { bank?: string; name?: string; data?: string };
  try { body = await req.json(); } catch { return Response.json({ errors: ["not JSON"] }, { status: 400 }); }
  const bank = body.bank ?? "", name = imageName(body.name ?? "");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(bank)) return Response.json({ errors: ["no bank"] }, { status: 400 });
  if (!name) return Response.json({ errors: ["a picture must be .svg or .png"] }, { status: 400 });
  const bytes = new Uint8Array(Buffer.from(body.data ?? "", "base64"));
  const errors = checkImage(name, bytes);
  if (errors.length) return Response.json({ errors }, { status: 422 });
  const dir = `public/canned/${bank}`;
  await mkdir(dir, { recursive: true });
  const [stem, ext] = [name.replace(/\.(svg|png)$/, ""), name.match(/\.(svg|png)$/)![1]];
  for (let n = 1; n < 100; n++) {
    const file = `${n === 1 ? stem : `${stem}-${n}`}.${ext}`;
    const existing = await readFile(`${dir}/${file}`).catch(() => null);
    if (existing && Buffer.compare(existing, Buffer.from(bytes)) === 0) return Response.json({ path: `/canned/${bank}/${file}` }); // the same file again
    if (existing) continue;
    const tmp = `${dir}/.${file}.${process.pid}.tmp`;
    await writeFile(tmp, bytes);
    await rename(tmp, `${dir}/${file}`);
    return Response.json({ path: `/canned/${bank}/${file}` });
  }
  return Response.json({ errors: ["too many pictures with that name"] }, { status: 409 });
}
