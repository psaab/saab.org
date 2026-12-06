#!/usr/bin/env python3
"""Import question banks from the legacy Perl tree (./saab) into ./data as JSON.

Run: python3 scripts/import-data.py   (requires ./saab, which is git-ignored)
The generated JSON is committed so clones build without the 39 GB legacy tree.
Formats (verified against the Perl sources):
  saab/words/*.all : "word <TAB> definition" per line
  saab/TheTest     : "question xxx correct xxx wrong xxx wrong" per line (607 Qs)
"""
import json, os, sys

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC, OUT = os.path.join(ROOT, "saab"), os.path.join(ROOT, "data")
os.makedirs(OUT, exist_ok=True)

def words(name):
    rows = []
    with open(os.path.join(SRC, "words", name), encoding="utf-8", errors="replace") as f:
        for line in f:
            if "\t" not in line: continue
            w, d = line.rstrip("\n").split("\t", 1)
            w, d = w.strip(), d.strip()
            if w and d: rows.append([w, d])
    json.dump(rows, open(os.path.join(OUT, "vocab-" + name.replace(".all", "") + ".json"), "w"))
    print(f"vocab-{name}: {len(rows)}")

for n in ["satshuffled", "tofelshuffled", "french", "spanish", "german"]:
    words(f"{n}.all")

qs = []
with open(os.path.join(SRC, "TheTest"), encoding="utf-8", errors="replace") as f:
    for line in f:
        parts = [p.strip() for p in line.split("xxx")]
        parts = [p for p in parts if p]
        if len(parts) >= 4:  # question + correct + >=2 wrong
            qs.append({"q": parts[0], "correct": parts[1], "wrong": parts[2:]})
json.dump(qs, open(os.path.join(OUT, "dmv.json"), "w"))
print(f"dmv: {len(qs)}")
