#!/usr/bin/env python3
"""Build problem banks by running the ORIGINAL saab.org Perl templates offline.

    python3 scripts/import-banks.py            # all banks
    python3 scripts/import-banks.py mathcounts # one bank

Requires ./saab (the git-ignored legacy tree) and /usr/bin/perl. Each
template is executed K times with fixed seeds by a harness in
scripts/legacy/ (nothing is printed to a web page, no files written, no
Mathematica). The captured question / answer / distractors / solution are
legacy HTML; they are sanitized here to a small whitelist of tags so the app
can render them directly (Problem.html), with \\( \\) and \\[ \\] math left for
KaTeX. Output: data/banks/<bank>.json (committed, lazily loaded per test)
and any pictures under public/banks/<bank>/.
"""
import html, json, os, re, shutil, subprocess, sys
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SAAB = os.path.join(ROOT, "saab")
OUT = os.path.join(ROOT, "data", "banks")
PUB = os.path.join(ROOT, "public", "banks")
SEEDS = [11, 23, 37, 41, 53, 67]  # K = 6 parameter sets per template

# ---------------------------------------------------------------- sanitizer
ALLOWED = {"br", "p", "b", "strong", "i", "em", "u", "sup", "sub", "table", "tbody", "thead", "tr", "td", "th",
           "img", "ul", "ol", "li", "div", "span", "hr", "pre", "small", "big"}
MATHML = {"math", "mi", "mn", "mo", "mrow", "msup", "msub", "msubsup", "mfrac", "msqrt", "mroot", "mtext", "mspace",
          "munder", "mover", "munderover", "mtable", "mtr", "mtd", "mstyle", "mfenced", "semantics", "mpadded", "mphantom"}
ALLOWED |= MATHML
VOID = {"br", "img", "hr"}
RENAME = {"center": "div", "font": "span", "blockquote": "div", "h1": "b", "h2": "b", "h3": "b", "h4": "b", "tt": "span", "code": "span"}
MATH = re.compile(r"(\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))")

class Clean(HTMLParser):
    def __init__(self, img):
        super().__init__(convert_charrefs=True)
        self.out, self.stack, self.img = [], [], img
    def handle_starttag(self, tag, attrs):
        tag = RENAME.get(tag, tag)
        if tag not in ALLOWED: return
        a = dict(attrs)
        if tag == "img":
            src = self.img(a.get("src") or "")
            if src: self.out.append(f'<img src="{html.escape(src)}" alt="figure">')
            return
        if tag in VOID: self.out.append(f"<{tag}>"); return
        extra = ""
        if tag == "math": extra = ' display="inline"'
        if tag == "mo" and a.get("stretchy") == "false": extra = ' stretchy="false"' 
        if tag == "span" and (a.get("color") or "").strip("'\" ").lower() in ("blue", "#0000ff", "red", "#ff0000", "green", "teal"):
            extra = ' class="hl"'
        if tag == "span" and a.get("class") == "frac": extra = ' class="frac"'
        if tag in ("td", "th"):
            for k in ("colspan", "rowspan"):
                if (a.get(k) or "").isdigit(): extra += f' {k}="{a[k]}"'
        if tag == "table" and (a.get("border") or "0") not in ("0", ""): extra = ' class="bordered"'
        self.out.append(f"<{tag}{extra}>"); self.stack.append(tag)
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        tag = RENAME.get(tag, tag)
        if tag not in VOID and tag in ALLOWED and self.stack and self.stack[-1] == tag: self.handle_endtag(tag)
    def handle_endtag(self, tag):
        tag = RENAME.get(tag, tag)
        if tag not in ALLOWED or tag in VOID or tag not in self.stack: return
        while self.stack:  # close anything left open inside it
            t = self.stack.pop(); self.out.append(f"</{t}>")
            if t == tag: break
    def handle_data(self, data):
        self.out.append(html.escape(re.sub(r"\s+", " ", data), quote=False))
    def result(self):
        while self.stack: self.out.append(f"</{self.stack.pop()}>")
        return "".join(self.out)

def fix_math(tex):
    tex = re.sub(r"(?i)<br\s*/?>|</?font[^>]*>|</?center>", " ", tex)
    tex = html.unescape(tex)
    tex = tex.replace("\u00a0", " ")
    tex = re.sub(r"\\[()\[\]]", " ", tex)  # stray nested delimiters (unbalanced in the original)
    tex = re.sub(r"(?<!\\)\$", r"\\$", tex)  # currency inside math
    tex = re.sub(r"\\color\{\s*(\w+)\s*\}", r"\\color{\1}", tex)  # "\color{ blue}"
    tex = re.sub(r"\\begin\{array\}(?!\s*\{)", r"\\begin{array}{llllllllll}", tex)  # MathJax allowed a missing column spec
    tex = eqnarray_to_aligned(tex)
    tex = re.sub(r"(\\begin\{aligned\}[\s\S]*?\\end\{aligned\})", lambda m: m.group(1).replace("\\hline", ""), tex)
    return tex

ENV = re.compile(r"\\begin\{(eqnarray\*?|array|align\*?|aligned|gather\*?|cases|matrix|pmatrix|bmatrix)\}[\s\S]*?\\end\{\1\}")
def normalize(s):
    """MathJax-2-era markup -> what KaTeX + an HTML parser expect."""
    s = re.sub(r"\s*&#32;?\s*", " ", s)                      # engine's newline placeholder
    s = re.sub(r"&#(\d+)(?![\d;])", r"&#\1;", s)               # numeric entity without ';'
    s = re.sub(r"(?i)<applet[\s\S]*?</applet>|<input[^>]*>", "", s)
    s = re.sub(r"\\begin\{(center|description)\}|\\end\{(center|description)\}", "", s)
    s = re.sub(r"\\item\[([^\]]*)\]", r"<br><b>\1</b> ", s)
    # bare environments (MathJax processEnvironments) -> display math
    out, i = [], 0
    for m in MATH.finditer(s):
        out.append(re.sub(ENV, lambda e: "\\[" + e.group(0) + "\\]", s[i:m.start()])); out.append(m.group(0)); i = m.end()
    out.append(re.sub(ENV, lambda e: "\\[" + e.group(0) + "\\]", s[i:]))
    return "".join(out)

def eqnarray_to_aligned(tex):
    """KaTeX has no eqnarray: 'A &=& B \\\\ ...' -> aligned with one '&' per row."""
    def fix(m):
        rows = re.split(r"(\\\\)", m.group(2))
        for k in range(0, len(rows), 2):
            amps = [j for j in range(len(rows[k])) if rows[k][j] == "&" and (j == 0 or rows[k][j-1] != "\\")]
            if len(amps) >= 2: rows[k] = rows[k][:amps[1]] + rows[k][amps[1]+1:]
        return "\\begin{aligned}" + "".join(rows) + "\\end{aligned}"
    tex = re.sub(r"\\begin\{eqnarray(\*?)\}([\s\S]*?)\\end\{eqnarray\*?\}", fix, tex)
    tex = re.sub(r"\\begin\{align\*?\}([\s\S]*?)\\end\{align\*?\}", r"\\begin{aligned}\1\\end{aligned}", tex)
    return tex

def sanitize(s, img=lambda src: None):
    """Legacy HTML -> whitelisted HTML with escaped \\( \\) math."""
    s = normalize("" if s is None else str(s))
    s = re.sub(r"&(amp|lt|gt|nbsp|quot)(?![;\w])", r"&\1;", s)  # '&amp' without ';' (MathJax era)
    parts = MATH.split(s)
    out = []
    for i, part in enumerate(parts):
        if i % 2:  # math
            open_, close, body = part[:2], part[-2:], part[2:-2]
            out.append(open_ + html.escape(fix_math(body), quote=False) + close)
        else:
            part = re.sub(r"\\\\(?:\[\d+\w*\])?", " ", part)  # TeX line breaks left outside math show as literal "\\"
            c = Clean(img); c.feed(part); c.close(); out.append(c.result())
    r = "".join(out)
    r = re.sub(r"(\s*<br>\s*){3,}", "<br><br>", r)
    r = re.sub(r"^(\s|<br>)+|(\s|<br>)+$", "", r)
    return r.strip()

ONE_WAY = re.compile(r"^(?:\s|<br>)*(?:<span[^>]*>)?(?:\s|<br>)*(here is one way of doing this problem:?|one way:?)(?:\s|<br>)*(?:</span>)?(?:\s|<br>)*", re.I)
def clean_solution(s, img):
    return ONE_WAY.sub("", sanitize(s, img)).strip()

def plain(s):
    """Text content of sanitized HTML, for comparing answers."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()

def run_harness(cmd):
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, timeout=1800)
    if p.returncode: sys.exit(f"harness failed: {' '.join(cmd)}\n{p.stderr[-2000:].decode(errors='replace')}")
    def dec(b):  # templates are a mix of UTF-8 and Latin-1 files
        try: return b.decode("utf-8")
        except UnicodeDecodeError: return b.decode("cp1252", errors="replace")
    return [json.loads(dec(l)) for l in p.stdout.splitlines() if l.startswith(b"{")]

NUM = re.compile(r"^-?\d+(\.\d+)?$")
def num_text(h):
    t = plain(re.sub(r"\\[()]", "", h)).replace(" ", "").replace(",", "")
    return t if NUM.match(t) else None

def respace(a, ds, key):
    """AddNoise distractors (answer ± 1–6 units, often in mirrored pairs) give
    the answer away: it is almost always a middle choice. When every
    distractor is a small whole number of units from the answer (so they are
    noise, not worked-out wrong answers), draw fresh distinct offsets with the
    answer's rank uniform (deterministic per template and seed). Hand-written
    distractors (irregular distances) are kept."""
    import hashlib, random
    vals = [num_text(x) for x in [a, *ds]]
    if len(ds) < 3 or any(v is None for v in vals): return ds
    A = float(vals[0]); dist = [abs(float(v) - A) for v in vals[1:]]
    if 0 in dist: return ds
    unit = min(dist)
    if any(abs(d / unit - round(d / unit)) > 1e-6 or round(d / unit) > 6 for d in dist): return ds
    dec = max(len(v.split(".")[1]) if "." in v else 0 for v in vals)
    rnd = random.Random(int(hashlib.sha1(key.encode()).hexdigest(), 16))
    n = len(ds); k = rnd.randint(0, n)
    nonneg = all(float(v) >= 0 for v in vals)
    while nonneg and k and A - unit * k < -1e-9: k -= 1  # can't go below zero
    below = rnd.sample(range(1, 7), k) if k else []
    room = [o for o in range(1, 7) if not nonneg or A - o * unit >= -1e-9]
    below = rnd.sample(room, min(k, len(room)))
    above = rnd.sample(range(1, 7), n - len(below))
    out = [f"{A - o * unit:.{dec}f}" for o in below] + [f"{A + o * unit:.{dec}f}" for o in above]
    rnd.shuffle(out)
    return out if len(set(out + [f"{A:.{dec}f}"])) == n + 1 else ds

def item_variants(rows, img):
    """Group harness rows by template; keep valid, distinct parameter sets."""
    by, errors = {}, {}
    for r in rows:
        if r.get("error"): errors[r["file"]] = r["error"].strip().splitlines()[0][:200]; continue
        q = sanitize(r["question"], img)
        a = sanitize(r["answer"])
        ds, seen = [], {plain(a)}
        for d in r["distractors"]:
            d = sanitize(d)
            if plain(d) and plain(d) not in seen: seen.add(plain(d)); ds.append(d)
        if not q or not plain(a) or (len(ds) < 2 and not r.get("gridin")): continue  # broken parameter set
        ds = respace(a, ds[:4], r["file"] + str(r.get("seed"))) if ds else []
        v = {"q": q, "a": a, "d": ds, "s": clean_solution(r.get("solution", ""), img)}
        if r.get("gridin"): v["g"] = 1  # the original asked for a typed answer
        lst = by.setdefault(r["file"], [])
        if all(x["q"] != v["q"] or x["a"] != v["a"] for x in lst): lst.append(v)
    return by, errors

# ---------------------------------------------------------------- MATHCOUNTS
def mathcounts():
    src_img = os.path.join(SAAB, "family", "mathcounts", "mcgif")
    dst = os.path.join(PUB, "mathcounts"); os.makedirs(dst, exist_ok=True)
    def img(src):
        m = re.match(r"^MCGIF:/?mcgif/([\w.-]+)$", src.strip())
        if not m or not os.path.isfile(os.path.join(src_img, m.group(1))): return None
        shutil.copyfile(os.path.join(src_img, m.group(1)), os.path.join(dst, m.group(1)))
        return f"/banks/mathcounts/{m.group(1)}"
    rows = run_harness(["perl", "scripts/legacy/mc-harness.pl", "saab/mc.cgi", "saab/allmcp/anykind", *map(str, SEEDS)])
    by, errors = item_variants(rows, img)
    topic_of = {r["file"]: r.get("topic", "") for r in rows}
    TOPIC = {"KA": "Algebra", "KG": "Geometry", "KP": "Probability", "KC": "Counting"}
    items = []
    for f, vs in sorted(by.items(), key=lambda kv: int(re.search(r"\d+", kv[0]).group())):
        q0 = vs[0]["q"]
        rnd = re.match(r"^\((Sprint|Target|Team|Countdown)\)\s*", q0)
        for v in vs: v["q"] = re.sub(r"^\((Sprint|Target|Team|Countdown)\)\s*", "", v["q"])
        items.append({"id": f[:-4], "topic": TOPIC.get(topic_of.get(f), ""), "round": rnd.group(1) if rnd else "", "v": vs})
    write("mathcounts", items, errors)

def write(name, items, errors):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{name}.json"), "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, separators=(",", ":"))
    n = sum(len(i["v"]) for i in items)
    print(f"{name}: {len(items)} templates, {n} variants, {len(errors)} templates failed")
    for k, e in sorted(errors.items())[:20]: print(f"   {k}: {e}")
    p = subprocess.run(["node", "scripts/legacy/check-math.cjs", os.path.join(OUT, f"{name}.json")], cwd=ROOT, capture_output=True, text=True)
    print(p.stdout.rstrip() or p.stderr[-500:])

# ---------------------------------------------------------------- MATHCOUNTS 157 (one by one)
def mathcounts157():
    rows = run_harness(["perl", "scripts/legacy/mc157-harness.pl", "saab/mathdrills/mathc_table.cgi", *map(str, SEEDS)])
    by, errors = item_variants(rows, lambda src: None)
    items = [{"id": f, "v": vs} for f, vs in sorted(by.items(), key=lambda kv: int(re.search(r"\d+", kv[0]).group()))]
    write("mathcounts157", items, errors)

# ---------------------------------------------------------------- maths online
MOE = os.path.join(SAAB, "moe", "moe", "tests")
def unwrap_cells(h):
    """maths online lays items out in one-cell <TABLE>s and draws fractions
    as 'top<HR>bottom' inside a cell; turn those into inline content and
    <span class="frac">."""
    h = re.sub(r"(?i)</?font[^>]*>", "", h)  # face/size only (Symbol glyphs already mapped to Unicode)
    h = re.sub(r"(?is)<table[^>]*>\s*(?:<tr[^>]*>)?\s*<td[^>]*>([\s\S]*?)</td>\s*(?:</tr>)?\s*</table>", r"\1", h) if h.lower().count("<td") == 1 else h
    def frac(m):
        return f'<span class="frac"><span>{m.group(1)}</span><span>{m.group(2)}</span></span>'
    h = re.sub(r"(?is)<td[^>]*>([^<]*(?:<(?!/?td|hr)[^>]*>[^<]*)*?)<hr[^>]*>([\s\S]*?)</td>", lambda m: "<td>" + frac(m) + "</td>", h)
    h = re.sub(r"(?is)^([\s\S]*?)<hr[^>]*>([\s\S]*)$", frac, h) if re.search(r"(?i)<hr", h) else h
    return h

def moe():
    files = sorted(os.path.relpath(os.path.join(d, f), MOE) for d, _, fs in os.walk(MOE) for f in fs
                   if f.endswith(".html") and "/defs" not in d and f != "index.html" and not d.endswith("defs"))
    p = subprocess.run(["node", "scripts/legacy/moe-extract.js", MOE, *files], cwd=ROOT, capture_output=True, text=True, timeout=600)
    if p.returncode: sys.exit(p.stderr[-2000:])
    tests = json.loads(p.stdout)
    dst_root = os.path.join(PUB, "moe")
    out, errors = [], {}
    for t in tests:
        base = os.path.dirname(t["file"])
        def img(src, base=base):
            src = src.strip()
            path = os.path.normpath(os.path.join(MOE, base, src))
            if not path.startswith(MOE) or not os.path.isfile(path) or "defs" in src: return None
            rel = os.path.relpath(path, MOE)
            os.makedirs(os.path.dirname(os.path.join(dst_root, rel)), exist_ok=True)
            shutil.copyfile(path, os.path.join(dst_root, rel))
            return "/banks/moe/" + rel
        H = lambda h: sanitize(unwrap_cells(h or ""), img)
        title = re.sub(r"\s*-\s*(multiple choice test.*|puzzle|association of categories|interactive test)$", "", t.get("title") or "", flags=re.I).strip()
        e = {"id": "moe-" + os.path.basename(t["file"])[:-5], "title": title, "format": t["format"]}
        if t["format"] in ("mc-single", "mc-multi"):
            e["items"] = [{"q": H(q["question_html"]), "o": [{"h": H(o["html"]), "c": o["correct"]} for o in q["options"]]} for q in t["items"]]
        elif t["format"] == "categorize":
            e["cats"] = [H(c) for c in t["categories_html"]]
            e["items"] = [{"h": H(i["html"]), "c": i["category"]} for i in t["items"]]
        elif t["format"] == "match-pairs":
            e["n"] = t.get("n") or len(t["items"])
            name = os.path.basename(t["file"])
            if name == "erkennen.html":    # pool: TXT[i] is the formula drawn in images/g{i}.gif
                e["pairs"] = [{"l": H(f'<img src="images/g{i}.gif">'), "r": H(f)} for i, f in enumerate(t["random_pool"])]
            elif name == "termumformen.html":  # pool of equivalent-term pairs; the variable is randomised at run time
                xs = lambda s: H(re.sub(r"x(\d?)", lambda m: "<i>x</i>" + (f"<sup>{m.group(1)}</sup>" if m.group(1) else ""), s))
                e["pairs"] = [{"l": xs(a), "r": xs(b)} for a, b in t["random_pool"]]
            elif name == "ablerkennen.html":   # pool: images_fkt/f{i}.gif <-> images_abl/a{i}.gif
                k = sorted(int(m.group(1)) for f in os.listdir(os.path.join(MOE, base, "images_fkt")) if (m := re.match(r"f(\d+)\.gif$", f)))
                e["pairs"] = [{"l": H(f'<img src="images_fkt/f{i}.gif">'), "r": H(f'<img src="images_abl/a{i}.gif">')} for i in k
                              if os.path.isfile(os.path.join(MOE, base, "images_abl", f"a{i}.gif"))]
            else:
                e["pairs"] = [{"l": H(i["left_html"]), "r": H(i["right_html"])} for i in t["items"]]
        elif t["file"].endswith("ablesen.html"):
            e["format"] = "coords"
        else:
            errors[t["file"]] = "no items"; continue
        out.append(e)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "moe.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"moe: {len(out)} tests, {sum(len(e.get('items', e.get('pairs', []))) for e in out)} items, errors: {errors}")

# ---------------------------------------------------------------- calculus / hsm / actuarial
# (suite, kind id, directory, reachable cap) — the caps the live scripts used.
ENGINE = [
    ("calculus", "calc1part1", "calculus/calc1/part1", 68), ("calculus", "calc1part2", "calculus/calc1/part2", 62),
    ("calculus", "calc1part3", "calculus/calc1/part3", 47), ("calculus", "calc1part4", "calculus/calc1/part4", 98),
    ("calculus", "calc1part5", "calculus/calc1/part5", 48), ("calculus", "calc2part1", "calculus/calc2/part1", 220),
    ("calculus", "calc2part2", "calculus/calc2/part2", 166), ("calculus", "calc2part3", "calculus/calc2/part3", 108),
    ("calculus", "calc3part1", "calculus/calc3/part1", 63), ("calculus", "calc3part2", "calculus/calc3/part2", 50),
    ("calculus", "calc3part3", "calculus/calc3/part3", 81), ("calculus", "calc3part4", "calculus/calc3/part4", 80),
    ("calculus", "calc3part5", "calculus/calc3/part5", 84),
    ("actuarial", "examp", "actuarial/examp", 199), ("actuarial", "examfm", "actuarial/examfm", 220),
    ("actuarial", "exammfe", "actuarial/exammfe", 357), ("actuarial", "examm", "actuarial/examm", 433),
    ("actuarial", "examc", "actuarial/examc", 424),
    ("hsm", "algebra", "hsm/algebra", 629), ("hsm", "geometry", "hsm/geometry", 142),
    ("hsm", "trig", "hsm/trig", 139), ("hsm", "calcready", "hsm/calcready", 923),
] + [  # the 2021–23 elementary series (forab.cgi and the topic drills built on it)
    ("elementary", k.lower(), f"forab/allforabtest/{k}", n) for k, n in [
        ("multiplication", 74), ("division", 63), ("fractions", 51), ("geometry", 41), ("measurement", 34),
        ("time", 33), ("placevalue", 27), ("multfact", 24), ("modelling", 25), ("Money", 7), ("graphs", 4)]
]
ENGINE_SEEDS = 4
# Templates the engine audit found broken for every seed (empty problem,
# blank key, placeholder solution, identical choices): not shipped.
ENGINE_DROP = {"actuarial/examm/p42.cgi", "actuarial/examc/p251.cgi", "actuarial/examc/p252.cgi", "calculus/calc1/part4/p77.cgi",
               "calculus/calc3/part4/p62.cgi", "hsm/algebra/p261.cgi", "hsm/calcready/p261.cgi", "calculus/calc1/part1/p25.cgi"}

def engine(only=None):
    imgs_dst = os.path.join(PUB, "img")
    def img(src):
        m = re.match(r"^(?:https?://(?:www\.)?saab\.org)?/*(calculusgif|actuarialgif|mugif|forabgif)/([\w.-]+\.(?:gif|png|jpe?g))$", src.strip(), re.I)
        if not m: return None
        path = os.path.join(SAAB, m.group(1), m.group(2))
        if not os.path.isfile(path): return None
        os.makedirs(os.path.join(imgs_dst, m.group(1)), exist_ok=True)
        shutil.copyfile(path, os.path.join(imgs_dst, m.group(1), m.group(2)))
        return f"/banks/img/{m.group(1)}/{m.group(2)}"
    for suite, kind, d, cap in ENGINE:
        if only and suite != only: continue
        lib = ["--lib", "forab/mylibforab.cgi"] if suite == "elementary" else []
        rows = run_harness(["perl", "scripts/legacy/engine-harness.pl", "--json", "--seeds", str(ENGINE_SEEDS), *lib, f"{d}:1-{cap}"])
        rows = [r for r in rows if "No such file" not in (r.get("error") or "")]  # gaps in the numbering
        for r in rows:
            if r.get("error") or not r.get("finish_called"): r["error"] = r.get("error") or "no FinishProblem"; continue
            if r["file"] in ENGINE_DROP: r["error"] = "dropped: broken in the original"; continue
            ch = ["" if c is None else str(c) for c in (r.get("choices") or [])]
            cl = str(r.get("correct_letter") or "?")
            li = "abcde".find(cl) if len(cl) == 1 else -1
            if r.get("gridin") or li < 0 or li >= len(ch):
                r["answer"], r["distractors"] = str(r.get("correct_value") or ""), [c for c in ch if c != r.get("correct_value")]
            else:
                r["answer"], r["distractors"] = ch[li], ch[:li] + ch[li+1:]
            r["question"] = r.get("prompt") or ""
        by, errors = item_variants(rows, img)
        items = [{"id": os.path.basename(f)[:-4], "v": vs} for f, vs in sorted(by.items(), key=lambda kv: int(re.search(r"p(\d+)\.cgi$", kv[0]).group(1)))]
        os.makedirs(os.path.join(OUT, suite), exist_ok=True)
        write(f"{suite}/{kind}", items, errors)

BANKS = {"mathcounts": mathcounts, "mathcounts157": mathcounts157, "moe": moe,
         "calculus": lambda: engine("calculus"), "actuarial": lambda: engine("actuarial"), "hsm": lambda: engine("hsm"),
         "elementary": lambda: engine("elementary")}
if __name__ == "__main__":
    for name in (sys.argv[1:] or BANKS):
        BANKS[name]()
