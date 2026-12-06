#!/usr/bin/env python3
"""Import question banks from the legacy Perl tree (./saab) into ./data as JSON.

Run: python3 scripts/import-data.py   (requires ./saab, which is git-ignored)
The generated JSON is committed so clones build without the 39 GB legacy tree.
Formats (verified against the Perl sources):
  saab/words/*.all : "word <TAB> definition" per line
                     (sat/tofel lists are cp1252, the language lists ASCII)
  saab/TheTest     : "question xxx correct xxx wrong xxx wrong" per line
                     (line 177 is two questions glued together — split here)
  DMV sign images  : <img src="myhost/caimages/N.png"> in the question text;
                     copied to public/dmv/ and stored as an "image" field.
"""
import json, os, re, shutil

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC, OUT = os.path.join(ROOT, "saab"), os.path.join(ROOT, "data")
PUB = os.path.join(ROOT, "public", "dmv")
os.makedirs(OUT, exist_ok=True)
os.makedirs(PUB, exist_ok=True)

ENCODING = {"satshuffled": "cp1252", "tofelshuffled": "cp1252"}

def words(name):
    rows, seen = [], set()
    with open(os.path.join(SRC, "words", name + ".all"), encoding=ENCODING.get(name, "utf-8"), errors="strict") as f:
        for line in f:
            if "\t" not in line: continue
            w, d = line.rstrip("\r\n").split("\t", 1)
            w, d = w.strip(), d.strip()
            if not (w and d) or (w, d) in seen: continue  # drop blanks and exact duplicate rows
            seen.add((w, d)); rows.append([w, d])
    with open(os.path.join(OUT, f"vocab-{name}.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False)
    print(f"vocab-{name}: {len(rows)}")

for n in ["satshuffled", "tofelshuffled", "french", "spanish", "german"]:
    words(n)

IMG = re.compile(r"""<br\s*/?>\s*<img[^>]*src=["']?myhost/caimages/([^"'\s>]+)["']?[^>]*>""", re.I)
lines = open(os.path.join(SRC, "TheTest"), encoding="utf-8", errors="strict").read().splitlines()
fixed = []
for line in lines:
    glued = "Closer behind the truck than for a passenger vehicle.What should drivers do in case of a brake failure?"
    if glued in line:  # TheTest line 177: two questions on one line
        a, b = line.split(glued)
        fixed += [a + "Closer behind the truck than for a passenger vehicle.",
                  "What should drivers do in case of a brake failure?" + b]
    else:
        fixed.append(line)

qs, missing, seen = [], 0, set()
for line in fixed:
    parts = [p.strip() for p in line.split("xxx")]
    parts = [p for p in parts if p]
    if len(parts) < 4: continue  # question + correct + >=2 wrong
    q, image = parts[0], None
    m = IMG.search(q)
    if m:
        src = os.path.join(SRC, "caimages", m.group(1))
        if not os.path.isfile(src):
            missing += 1; continue  # sign picture lost in the original — question is unanswerable
        shutil.copyfile(src, os.path.join(PUB, m.group(1)))
        image, q = "/dmv/" + m.group(1), IMG.sub("", q).strip()
    if "<" in q: q = re.sub(r"<[^>]+>", " ", q).strip()
    if (q, image) in seen: continue  # 22 questions appear twice (some with reworded answers): keep the first
    seen.add((q, image))
    item = {"q": q, "correct": parts[1], "wrong": parts[2:]}
    if image: item["image"] = image
    qs.append(item)
with open(os.path.join(OUT, "dmv.json"), "w", encoding="utf-8") as f:
    json.dump(qs, f, ensure_ascii=False)
print(f"dmv: {len(qs)} ({sum('image' in q for q in qs)} with sign images, {missing} dropped: image missing)")
