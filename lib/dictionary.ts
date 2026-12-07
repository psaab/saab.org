// The original's dictionary (Webster 1913, 167,190 words) as public/dict/<letter>.json,
// fetched only for the letters needed (scripts/import-data.py). One letter is ~0.5–0.8 MB,
// so it is only ever loaded on request.
const cache = new Map<string, Promise<Record<string, string>>>();
function letter(c: string): Promise<Record<string, string>> {
  if (!cache.has(c)) cache.set(c, fetch(`/dict/${c}.json`).then((r) => { if (!r.ok) throw new Error(`dictionary ${c}: HTTP ${r.status}`); return r.json(); }));
  return cache.get(c)!;
}
export async function lookUpDictionary(words: string[]): Promise<Map<string, string>> {
  const letters = [...new Set(words.map((w) => w[0]?.toLowerCase()).filter((c) => c >= "a" && c <= "z"))];
  const out = new Map<string, string>();
  await Promise.all(letters.map(async (c) => {
    const chunk = await letter(c);
    for (const w of words) if (w[0]?.toLowerCase() === c && chunk[w.toLowerCase()]) out.set(w.toLowerCase(), chunk[w.toLowerCase()]);
  }));
  return out;
}
