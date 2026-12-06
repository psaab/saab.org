#!/usr/bin/env python3
"""Import question banks from the legacy Perl tree (./saab) into ./data as JSON.

Run: python3 scripts/import-data.py   (requires ./saab, which is git-ignored,
     and the Debian word lists wfrench/wspanish/wngerman in /usr/share/dict or
     DICT_DIR — used to restore the accents the language lists lost)
The generated JSON is committed so clones build without the 39 GB legacy tree.
Formats (verified against the Perl sources):
  saab/words/*.all : "word <TAB> definition" per line
                     (sat/tofel lists are cp1252, the language lists ASCII)
  saab/TheTest     : "question xxx correct xxx wrong xxx wrong" per line
                     (line 177 is two questions glued together — split here)
  DMV sign images  : <img src="myhost/caimages/N.png"> in the question text;
                     copied to public/dmv/ and stored as an "image" field.
  saab/ALLWORDSNEW : the upload page's lookup dictionary (Webster 1913),
                     written to public/dict/<letter>.json.
"""
import json, os, re, shutil, sys, unicodedata

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC, OUT = os.path.join(ROOT, "saab"), os.path.join(ROOT, "data")
PUB = os.path.join(ROOT, "public", "dmv")
os.makedirs(OUT, exist_ok=True)
os.makedirs(PUB, exist_ok=True)

ENCODING = {"satshuffled": "cp1252", "tofelshuffled": "cp1252"}

def words(name, restore=None):
    rows, seen, changed = [], set(), 0
    with open(os.path.join(SRC, "words", name + ".all"), encoding=ENCODING.get(name, "utf-8"), errors="strict") as f:
        for line in f:
            if "\t" not in line: continue
            w, d = line.rstrip("\r\n").split("\t", 1)
            w, d = w.strip(), d.strip()
            if not (w and d) or (w, d) in seen: continue  # drop blanks and exact duplicate rows
            seen.add((w, d))
            if restore:
                d2 = restore(d, w); changed += d2 != d; d = d2
            rows.append([w, d])
    with open(os.path.join(OUT, f"vocab-{name}.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False)
    print(f"vocab-{name}: {len(rows)}" + (f" ({changed} translations re-accented)" if restore else ""))

# The French/Spanish/German lists lost their accents in 2002 ("gruen",
# "pequeno", "inquietant"). They are restored with the Debian word lists
# (packages wfrench, wspanish, wngerman: /usr/share/dict/{french,spanish,ngerman},
# or DICT_DIR): a word is changed only when exactly one accented spelling
# exists and the plain spelling is not itself a word — except French "-ed"
# participles ("stranded" -> "bloqué", not "bloque").
DICT_DIR = os.environ.get("DICT_DIR", "/usr/share/dict")
WORDLIST = {"french": "french", "spanish": "spanish", "german": "ngerman"}
def strip_marks(w): return "".join(c for c in unicodedata.normalize("NFD", w) if unicodedata.category(c) != "Mn")
def ascii_form(lang, w):
    if lang == "german":
        for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("Ä", "Ae"), ("Ö", "Oe"), ("Ü", "Ue"), ("ß", "ss")): w = w.replace(a, b)
    return strip_marks(w)
def accent_restorer(lang):
    path = os.path.join(DICT_DIR, WORDLIST[lang])
    if not os.path.isfile(path):
        sys.exit(f"{path} missing: install (or `apt-get download` and extract) wfrench wspanish wngerman, or set DICT_DIR")
    known, by = set(), {}
    for w in open(path, encoding="utf-8").read().split():
        lw = w.lower(); known.add(lw)
        by.setdefault(ascii_form(lang, lw), set()).add(lw)
    def fix_word(tok, english):
        lt = tok.lower()
        cands = sorted(c for c in by.get(lt, ()) if c != lt)
        if not cands: return tok
        pick = None
        # Only for a one-word English participle translated by one word;
        # "calme"/"courbe" are the adjectives themselves.
        if lang == "french" and re.fullmatch(r"[a-z]+ed", english.lower()) and single and lt not in ("calme", "courbe"):
            part = [c for c in cands if c.endswith("é") or c.endswith("ée")]
            if len(part) == 1: pick = part[0]
        if pick is None and lt not in known and len(cands) == 1: pick = cands[0]
        if pick is None: return tok
        return pick.capitalize() if tok[:1].isupper() else pick
    def restore(text, english):
        nonlocal single
        single = re.fullmatch(r"[A-Za-z]+", text) is not None
        return re.sub(r"[A-Za-z]+", lambda m: fix_word(m.group(0), english), text)
    single = False
    return restore

LANGS = {"french", "spanish", "german"}
for n in ["satshuffled", "tofelshuffled", "french", "spanish", "german"]:
    words(n, accent_restorer(n) if n in LANGS else None)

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

# The original's lookup dictionary for uploaded word lists (fupvocab.cgi):
# saab/ALLWORDSNEW, "word <TAB> definition", 167,906 entries (Webster 1913,
# public domain), cp1252. Shipped as public/dict/<letter>.json so a lookup
# fetches only the letters it needs.
DICT = os.path.join(ROOT, "public", "dict")
os.makedirs(DICT, exist_ok=True)
chunks = {}
with open(os.path.join(SRC, "ALLWORDSNEW"), encoding="cp1252", errors="replace") as f:
    for line in f:
        if "\t" not in line: continue
        w, d = line.rstrip("\r\n").split("\t", 1)
        w, d = w.strip(), d.strip()
        if not (w and d): continue
        k = w[0].lower() if "a" <= w[0].lower() <= "z" else "other"
        chunks.setdefault(k, {}).setdefault(w.lower(), d)
for k, entries in chunks.items():
    with open(os.path.join(DICT, f"{k}.json"), "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))
print(f"dictionary: {sum(len(e) for e in chunks.values())} words in {len(chunks)} files")
