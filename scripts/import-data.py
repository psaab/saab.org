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
# Parts to import: vocab, dmv, dict (default all), e.g. `python3 scripts/import-data.py dmv`.
PARTS = sys.argv[1:] or ["vocab", "dmv", "dict"]
SRC, OUT = os.path.join(ROOT, "saab"), os.path.join(ROOT, "data")
PUB = os.path.join(ROOT, "public", "dmv")
os.makedirs(OUT, exist_ok=True)
os.makedirs(PUB, exist_ok=True)

ENCODING = {"satshuffled": "cp1252", "tofelshuffled": "cp1252"}

# Corrections to the lists (typos, wrong words, missing accents and genders, wrong translations),
# keyed by the row as imported (after accents are restored): scripts/vocab-fixes.json, per list
# [{word, def, new_word?, new_def?}]. A corrected row that repeats an earlier one is dropped (the
# later copy). data/vocab-why-*.json follows the imported rows, one per row: keep it in step.
VOCAB_FIXES = json.load(open(os.path.join(os.path.dirname(__file__), "vocab-fixes.json"), encoding="utf-8"))

def words(name, restore=None):
    rows, raw, seen, changed = [], set(), set(), 0
    fixes = {(f["word"], f["def"]): f for f in VOCAB_FIXES.get(name, [])}
    with open(os.path.join(SRC, "words", name + ".all"), encoding=ENCODING.get(name, "utf-8"), errors="strict") as f:
        for line in f:
            if "\t" not in line: continue
            w, d = line.rstrip("\r\n").split("\t", 1)
            w, d = w.strip(), d.strip()
            if not (w and d) or (w, d) in raw: continue  # drop blanks and exact duplicate lines
            raw.add((w, d))
            if restore:
                d2 = restore(d, w); changed += d2 != d; d = d2
            fix = fixes.pop((w, d), None)
            if fix: w, d = fix.get("new_word", w), fix.get("new_def", d)
            if (w, d) in seen: continue  # drop exact duplicate rows (some only after accents and corrections)
            seen.add((w, d))
            rows.append([w, d])
    if fixes: sys.exit(f"vocab-{name}: corrections that matched no row: {list(fixes)[:5]}")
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
if "vocab" in PARTS:
    for n in ["satshuffled", "tofelshuffled", "french", "spanish", "german"]:
        words(n, accent_restorer(n) if n in LANGS else None)

if "dmv" in PARTS:
    # Corrections to the original questions, checked against the current California Driver Handbook
    # (dmv.ca.gov, 2026). Keyed by the original (question, right answer). Questions are only changed,
    # never dropped, so the bank keeps its order and size (share links and review depend on both).
    DMV_FIXES = {
        # Rules that changed: SR 1 threshold now more than $1,000; three-second rule; full lane for motorcycles.
        ("You were in a collision that caused more than $750 worth of damage. You must report the collision within 10 days to:", "The DMV"):
            {"q": "You were in a collision that caused more than $1,000 worth of damage. You must report the collision within 10 days to:"},
        ("If you are involved in a traffic collision, you are required to complete and submit a written report (SR1) to the DMV:", "If there is property damage in excess of $500 or if there are any injuries."):
            {"correct": "If there is property damage of more than $1,000 or if anyone is injured or killed."},
        ("You are involved in an accident and there is more than $500 in damages. You must:", "Make a written report (SR 1) to the DMV"):
            {"q": "You are involved in a collision and there is more than $1,000 in damages. You must:"},
        ("If you are convicted by the court of a first DUI:", "Your driving privilege will be revoked for one year."):
            {"correct": "The DMV will suspend or revoke your driving privilege."},
        ("At 55 mph, under good conditions, your vehicle will travel about ____ feet in the time that it takes you to react to an object in your path and bring your vehicle to a complete stop.", "400"):
            {"q": "At 55 mph, under good conditions, the average passenger vehicle can stop within about ____ feet.", "correct": "300", "wrong": ["150", "100"]},
        ("At highway speeds, on a dry road, a safe following distance is at least:", "4 Seconds Of Following Distance From The Car Ahead Of You"):
            {"correct": "3 seconds of following distance from the car ahead of you", "wrong": ["2 seconds of following distance from the car ahead of you", "1 second of following distance from the car ahead of you"]},
        ("When traveling behind a motorcycle:", "Allow at least 4 seconds of following distance"):
            {"correct": "Allow at least 3 seconds of following distance"},
        ("The \u201cfour-second rule\u201d refers to how one should:", "Follow Another Car"):
            {"q": "The \u201cthree-second rule\u201d refers to how one should:"},
        ("After an emergency vehicle passes you with its siren on, you must:", "Avoid Driving Closer Than 500 Feet Behind The Emergency Vehicl"):
            {"correct": "Not follow closer than 300 feet behind the emergency vehicle"},
        ("Which of the following statements is true about motorcycles?", "Motorcycles may not share traffic lanes"):
            {"correct": "It is legal for motorcycles to share lanes with other vehicles (lane splitting)", "wrong": ["Motorcycles may never share a lane with another vehicle", "Motorcycles are small and can easily be seen by drivers"]},
        # The marked answer was wrong (or the key was inverted).
        ("If you miss your exit on the freeway, you should not:", "Proceed to the next exit, leave the freeway, and return to your proper exit."):
            {"correct": "Back up on the road or shoulder.", "wrong": ["Proceed to the next exit, leave the freeway, and return to your proper exit.", "Continue on the freeway and find an alternate route to your destination."]},
        ("Is it legal to drive with an open container of alcohol in your vehicle?", "No, there are no exceptions"):
            {"correct": "Yes, if the container is in the trunk", "wrong": ["No, there are no exceptions", "Yes, if the container is in the driving space of a motor home"]},
        ("You are traveling on a road with only one lane in your direction. Many cars are pulling out to pass you. You should:", "Pull onto the right shoulder of the road, but continue driving"):
            {"correct": "Use a turnout area so the other vehicles can pass you", "wrong": ["Pull onto the right shoulder of the road, but continue driving", "Maintain your speed and lane position"]},
        ("If you are driving behind a motorcycle, you must:", "Allow the motorcycle to use only half a lane"):
            {"correct": "Allow the motorcycle to use a complete lane", "wrong": ["Allow the motorcycle to use only half a lane", "Pass in the same lane where the motorcycle is driving"]},
        ("The maximum speed limit for ideal driving condition is:", "Whatever speed you feel is safe for you and your vehicle"):
            {"correct": "The posted speed for the road or freeway you are using", "wrong": ["Whatever speed you feel is safe for you and your vehicle", "The speed of other vehicles traveling in your direction"]},
        ("Merging onto a road is safest if you:", "Drive on the shoulder of the road until there is an opening"):
            {"correct": "Wait for a large enough gap in traffic to enter the road", "wrong": ["Drive on the shoulder of the road until there is an opening", "Slowly move into the nearest lane so other drivers will make room for you"]},
        ("If a vehicle using high beams comes toward you, you should:", "Flash your high beams"):
            {"correct": "Look toward the right edge of your lane until it passes", "wrong": ["Turn on your high beams", "Turn off your headlights"]},
        # Broken in the original: garbled or cut-off text, a missing or wrong picture.
        ("The traffic light is green and you want to drive straight through an intersection. If a car is already in the intersection and is making a turn, you must:enter the intersection and then stop.", "let that car complete its turn before you enter the intersection."):
            {"q": "The traffic light is green and you want to drive straight through an intersection. If a car is already in the intersection and is making a turn, you must:"},
        ("If your blood alcohol level is .04, you:", "Are 2 \u2013 7 times more likely to have a crash than a person who has not consumed an"):
            {"correct": "Are more likely to have a crash than a person who has not had any alcohol"},
        ("These pavement markings tell you that at the intersection ahead:", "Center Lane Traffic May Go Straight Or Turn Left"):
            {"q": "The center lane has a straight arrow and a left-turn arrow painted on it. At the intersection ahead:"},
        ("", "Divided highway ahead"):  # the original showed the DO NOT PASS sign (25.png)
            {"q": "This yellow sign means:", "image": "/dmv/divided-highway.svg"},
    }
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
        fix = DMV_FIXES.pop((q, parts[1]), None)
        if fix: item.update(fix)
        qs.append(item)
    if DMV_FIXES: sys.exit(f"DMV corrections that matched no question: {list(DMV_FIXES)}")
    with open(os.path.join(OUT, "dmv.json"), "w", encoding="utf-8") as f:
        json.dump(qs, f, ensure_ascii=False)
    print(f"dmv: {len(qs)} ({sum('image' in q for q in qs)} with sign images, {missing} dropped: image missing)")

if "dict" in PARTS:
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
