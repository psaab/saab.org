"""Math the originals typed as text ("Pi R^2/2", "2 * sqrt(3)", "x<sup>2</sup>", "∫ sin(<i>x</i>) d<i>x</i>")
-> LaTeX in \\( \\). Used by import-banks.py on sanitized HTML, outside the formulas it already has.

mathify(html, mode):
  "full"    every expression (MATHCOUNTS): powers, roots, pi, products, fractions, equations
  "symbols" only runs with a real symbol (powers, roots, Greek, ±), for prose full of plain numbers (actuarial)
  "moe"     as full, plus lone variables and whole-text numbers (maths online's tiles and choices)
Words, dates and ranges ("100-th", "30-60-90", "5-10") are left alone. A bracket that is never closed
in the original stays as it was typed.
"""
import re

GREEK = {"alpha", "beta", "gamma", "delta", "theta", "lambda", "sigma", "mu", "phi", "rho"}
FUNCS = {"sin", "cos", "tan", "ln", "log", "sgn"}
OPS = {"*": r"\times", "×": r"\times", "÷": r"\div", "·": r"\cdot", "+": "+", "-": "-", "−": "-", "–": "-", "±": r"\pm", "+/-": r"\pm",
       "∩": r"\cap", "∪": r"\cup", "\\": r"\setminus", ":": ":"}
RELS = {"=": "=", "&lt;": "&lt;", "&gt;": "&gt;", "&lt;=": r"\le", "&gt;=": r"\ge", "≤": r"\le", "≥": r"\ge", "≠": r"\ne",
        "→": r"\to", "∈": r"\in", "∉": r"\notin"}
CLOSE = {"(": ")", "[": "]", "{": "}"}
PAIRS2 = {"xy", "mn", "ab", "bc", "ac"}  # two lowercase letters that are a product, not a word

TOK = re.compile(r"""
  (?P<frac><span\ class="frac"><span>(?P<fn>(?:(?!</?span)[\s\S])*)</span><span>(?P<fd>(?:(?!</?span)[\s\S])*)</span></span>)
 |(?P<int>∫(?:<b>)?<sub><sub><big>(?P<lo>[^<]*)</big></sub></sub><sup><sup><big>(?P<hi>[^<]*)</big></sup></sup>)
 |(?P<ord><sup>\s*(?:th|st|nd|rd)\s*</sup>)
 |(?P<unit>\b(?:cm|km|ft|in)\s*<sup>\s*[23]\s*</sup>)
 |(?P<sup><sup>(?P<supc>(?:(?!</?su[pb]>)[\s\S])*)</sup>)
 |(?P<sub><sub>(?P<subc>(?:(?!</?su[pb]>)[\s\S])*)</sub>)
 |(?P<dvar>(?<![A-Za-z])d<i>(?P<dv>[a-z])</i>)
 |(?P<ivar><i>\s*(?P<iv>[A-Za-z](?:\s[a-z])?)\s*</i>(?P<iprime>\s?'(?=\())?)
 |(?P<big></?big>)
 |(?P<tag><[^>]*>|⟪\d+⟫)
 |(?P<root>_{2,}<br>√\s*(?P<rootn>\d+))
 |(?P<accent>[A-Za-z]*[À-ÖØ-öø-ɏ][A-Za-zÀ-ÖØ-öø-ɏ]*|[\u0620-\u065f\u066e-\u06d3]+)
 |(?P<item>\((?:i|ii|iii|iv|v|vi|vii|viii)\))
 |(?P<sp>\s+|\\,)
 |(?P<cmd>\\(?:hat\s*[A-Za-z]|(?:mu|sigma|lambda|Lambda|delta|alpha|beta|theta|gamma|phi|rho)(?![A-Za-z])))
 |(?P<tree>\b[CPSF]\s?[ud]\b(?=\s*(?:<sup>|=|[ud]\b)))
 |(?P<le>\\[lg]eq?(?![A-Za-z]))
 |(?P<obr>\\\{)|(?P<cbr>\\\})
 |(?P<uvar>(?<![\w/.$])[A-Za-z]_[A-Za-z0-9](?![\w]))
 |(?P<num>(?:\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+\.\d+|(?<![\w.])\.\d+|\d+)%?)
 |(?P<dots>\.{3,}|…)
 |(?P<rel>&lt;=|&gt;=|&lt;|&gt;|[=≤≥≠→∈∉])
 |(?P<pow>\*\*|\^)
 |(?P<op>\+/-|[*×÷·+−–±∩∪\\-]|(?<=\d):(?=\d))
 |(?P<div>/)
 |(?P<bang>!)
 |(?P<open>[(\[{])|(?P<close>[)\]}])
 |(?P<bar>\|)
 |(?P<comma>,)
 |(?P<sym>[πλθ])
 |(?P<ent>&\w+;)
 |(?P<alpha>[A-Za-z]+)
 |(?P<other>[\s\S])""", re.X)

class T:
    __slots__ = ("k", "s", "a", "b", "v", "m", "sp")
    def __init__(self, k, s, a, b, v=None): self.k, self.s, self.a, self.b, self.v, self.m, self.sp = k, s, a, b, v, None, False

def lex(h, mode):
    out, pos, sp = [], 0, False
    def add(k, s, a, b, v=None):
        nonlocal sp
        t = T(k, s, a, b, v); t.sp = sp; sp = False; out.append(t)
    while pos < len(h):
        m = TOK.match(h, pos); k, s, a, b = m.lastgroup, m.group(0), pos, m.end()
        k = next(g for g in ("frac", "int", "ord", "unit", "sup", "sub", "dvar", "ivar", "big", "tag", "root", "accent", "item", "sp", "cmd", "tree", "le", "obr", "cbr", "uvar", "num", "dots", "rel", "pow",
                             "op", "div", "bang", "open", "close", "bar", "comma", "sym", "ent", "alpha", "other") if m.group(g) is not None)
        pos = b
        if k == "sp": sp = True; continue
        if k == "big": continue
        if k == "frac":
            n, d = tex_of(m.group("fn"), mode), tex_of(m.group("fd"), mode)
            add("atom" if n and d else "word", s, a, b, rf"\dfrac{{{n}}}{{{d}}}"); out[-1].m = "hard"; continue
        if k == "int":
            f = lambda x: {"2π": r"2\pi", "π": r"\pi"}.get(x, x)
            add("atom", s, a, b, rf"\int_{{{f(m.group('lo'))}}}^{{{f(m.group('hi'))}}}"); out[-1].m = "hard"; continue
        if k == "root": add("atom", s, a, b, rf"\sqrt{{{m.group('rootn')}}}"); out[-1].m = "hard"; continue
        if k == "accent": add("word", s, a, b); continue  # "où", "dólares" (translations go through here too)
        if k == "item":  # "(iv) ...": a list label, but "f(i)" is not
            if mode == "symbols": add("word", s, a, b); continue
            k, s = "open", "("; pos = b = a + 1
        if k == "cmd": add("var", s, a, b, re.sub(r"\\hat\s*(\w)", r"\\hat{\1}", s)); out[-1].m = "hard"; continue
        if k == "tree":  # binomial-tree tables: "S u<sup>2</sup> d = 54.46"
            if mode != "symbols": k = "alpha"; pos = b = a + 1; s = s[0]
            else: add("var", s, a, b, s.replace(" ", "")); out[-1].m = "hard"; continue
        if k == "uvar": add("var", s, a, b, f"{s[0]}_{s[2]}"); out[-1].m = "hard"; continue
        if k == "le": add("rel", "≤" if s[1] == "l" else "≥", a, b); continue
        if k in ("obr", "cbr"): add("open" if k == "obr" else "close", s[1], a, b); continue
        if k == "unit": u = re.match(r"\w+", s).group(); add("atom", s, a, b, rf"\text{{{u}}}^{{{re.search('[23]', s).group()}}}"); out[-1].m = "hard"; continue
        if k in ("sup", "sub"):
            c = m.group(k + "c")
            if not c.strip() and k == "sup": continue
            t = {"+": "+", "-": "-"}.get(c.strip()) or tex_of(c, mode)
            if t is None: add("word", s, a, b)
            else: add(k, s, a, b, t)
            continue
        if k == "dvar": add("atom", s, a, b, rf"\,d{m.group('dv')}"); continue
        if k == "ivar":
            v = m.group("iv").replace(" ", " ")
            if mode == "moe" and v == "R": v = r"\mathbb{R}"
            add("var", s, a, b, v + ("'" if m.group("iprime") else "")); out[-1].m = "it"; continue
        if k == "num":
            # (inside { } a comma separates: "{124,125,127}")
            if "," in s and any(t.k == "open" and t.s == "{" for t in out) and h.rfind("{", 0, a) > h.rfind("}", 0, a):
                s = s.split(",")[0]; b = pos = a + len(s)
            add("num", s, a, b, s.replace(",", "{,}").replace("%", r"\%")); continue
        if k == "sym": add("var", s, a, b, {"π": r"\pi", "λ": r"\lambda", "θ": r"\theta"}[s]); out[-1].m = "hard"; continue
        if k == "alpha":
            glued = a > 0 and (h[a - 1].isalpha() or h[a - 1] in "'’")
            i = 0
            if not glued and s.lower() in ("sqrt", "sqr"): add("sqrt", s, a, b); continue
            if not glued and s in ("Pi", "PI"): add("var", s, a, b, r"\pi"); out[-1].m = "hard"; continue
            if not glued and s in GREEK and (mode != "symbols" or re.match(r"\s*=", h[b:])): add("var", s, a, b, "\\" + s); out[-1].m = "hard"; continue
            if not glued and s in FUNCS and mode != "full": add("func", s, a, b, r"\operatorname{sgn}" if s == "sgn" else "\\" + s); continue
            nd = re.match(r"\d+(?![\d.]*\d*[a-z]{2})", h[b:])
            if not glued and len(s) == 1:
                if nd and mode != "moe":  # "a1", "S2", "C10": an index
                    pos = b + nd.end(); add("var", h[a:pos], a, pos, rf"{s}_{{{nd.group()}}}")
                    if a == 0 or not h[a - 1].isdigit(): out[-1].m = "index"
                    continue
                nxt = h[b:b + 1]
                if nxt in ("'", "’") or (nxt == "." and re.match(r"\.[A-Za-z]", h[b:])): add("word", s, a, b); continue
                add("var", s, a, b, s); continue
            if not glued and re.fullmatch(r"[A-Z]{2,4}|[A-Z]n", s): add("var", s, a, b, s if s[-1] != "n" else f"{s[0]}_n"); out[-1].m = "caps"; continue
            if not glued and s in PAIRS2: add("var", s, a, b, s); continue
            w = re.match(r"[A-Za-z]+(?:[-'’][A-Za-z0-9]+)*", h[a:]).group()  # "three-digit", "base-7", "Jane's"
            pos = a + len(w); add("word", w, a, pos, w); continue
        if k == "op" and s == "+/-" and mode == "symbols": add("word", s, a, b); continue  # the calculator's key
        if k in ("ord", "tag", "ent", "other"): add("word", s, a, b); continue
        add(k, s, a, b)
    return out

# ---------------------------------------------------------------- runs
OPERAND = {"num", "var", "atom", "dots", "group"}
def runs(ts, mode):
    """[(i, j)] stretches of tokens that are one expression."""
    # brackets: partner index, or None when it is never closed / opened
    stack = []
    for i, t in enumerate(ts):
        if t.k == "open": stack.append(i)
        elif t.k == "close":
            for d in range(len(stack) - 1, -1, -1):
                if CLOSE[ts[stack[d]].s] == t.s: j = stack[d]; ts[i].m, ts[j].m = j, i; del stack[d:]; break
    def inbrace(i): return any(t.k == "open" and t.s == "{" and t.m is not None and j < i < t.m for j, t in enumerate(ts))
    if mode == "moe":
        for i, t in enumerate(ts):
            if t.k == "word" and t.s in ("and", "or") and inbrace(i): t.k, t.v = "atom", rf"\text{{ {t.s} }}"
    for i, t in enumerate(ts):  # the words "a", "A" and "I"
        if t.k == "var" and t.v in ("a", "A", "I") and t.m != "it":
            if t.v == "a" and ts[i + 1:i + 2] and ts[i + 1].s == "(" and i and any(x.k == "rel" for x in ts[max(0, i - 2):i]): continue  # "W = a(1 + ...)"
            n, p = ts[i + 1] if i + 1 < len(ts) else None, ts[i - 1] if i else None
            after = n is not None and (n.k in ("rel", "op", "div", "pow", "sup", "sub", "bang", "close") or (n.k == "open" and n.s == "[" and not n.sp)
                                       or (n.k == "var" and n.v not in ("a", "A") and p is not None and p.k in ("num", "op", "rel", "div")))
            before = p is not None and p.k in ("op", "rel", "div", "pow", "num", "close", "var") and (n is None or n.k in ("word", "comma") and n.s in (".", ",", ";", "<br>"))
            opening = p is not None and p.k in ("open", "comma") and n is not None and n.k in ("comma", "close")
            if not (after or before or opening): t.k = "word"
    ok = [t.k != "word" for t in ts]
    # a bracket pair with words in it is prose: neither half belongs to an expression
    for _ in range(3):
        for i, t in enumerate(ts):
            if t.k == "open" and t.m is not None and ok[i] and not all(ok[i:t.m + 1]): ok[i] = ok[t.m] = False
    out, i = [], 0
    while i < len(ts):
        if not ok[i]: i += 1; continue
        j, depth = i, 0
        while j < len(ts) and ok[j]:
            t = ts[j]
            if t.k == "open" and t.m is not None: depth += 1
            elif t.k == "close" and t.m is not None: depth -= 1
            elif depth == 0 and t.k == "comma" and not (mode == "moe" and all(ok)): break
            elif depth == 0 and j > i and t.k == "num" and ts[j - 1].k in ("num", "sup") and not (ts[j - 1].k == "sup" and ts[j - 1].v not in ("+", "-") and j + 1 < len(ts) and ts[j + 1].k in ("sup", "pow")):
                mixed = ts[j - 1].k == "num" and ts[j - 1].s.isdigit() and j + 2 < len(ts) and ts[j + 1].k == "div" and ts[j + 2].k == "num"
                if not mixed or ts[j - 1].v in ("+", "-"): break
            j += 1
        out.append((i, j)); i = j if j > i and (j >= len(ts) or ts[j].k != "comma") else j + 1
    return out

def trim(ts, i, j):
    while j > i and (ts[j - 1].k in ("div", "pow", "bang", "sqrt", "func") or (ts[j - 1].k == "op" and ts[j - 1].s in "-−–:\\" and j < len(ts) and not (ts[j].k == "word" and ts[j].s.startswith("<")))
                     or (ts[j - 1].k == "open" and ts[j - 1].m is None) or (ts[j - 1].k == "dots" and j - 2 >= i and ts[j - 2].k not in ("op", "rel", "comma"))): j -= 1
    while i < j and (ts[i].k in ("pow", "sup", "sub", "bang", "comma") or (ts[i].k == "close" and ts[i].m is None) or (ts[i].k == "op" and ts[i].s in "-−–:" and i and not ts[i].sp)
                     or (ts[i].k == "dots" and i + 1 < j and ts[i + 1].k not in ("op", "rel", "comma"))): i += 1
    return i, j

def strong(ts, i, j, mode, whole):
    r = ts[i:j]
    if not any(t.k in OPERAND for t in r): return False
    if any(t.k in ("sup", "sub", "pow", "sqrt") or t.m == "hard" or t.s in ("±", "+/-", "→", "∈", "∉", "∩", "∪", "√") for t in r): return True
    if mode == "symbols": return False
    if mode == "full" and any(p.k == "var" and t.k == "open" and t.s == "[" and not t.sp and t.m is not None for p, t in zip(r, r[1:])): return True  # "h[n]"
    n = sum(t.k in ("num", "var", "atom") for t in r)
    var = any(t.k == "var" for t in r)
    if mode == "moe":
        if any(t.m == "it" for t in r) or any(t.k == "func" for t in r): return True
        if whole or any(t.k == "open" for t in r) or (r[0].k == "op" and n): return True
    if any(t.m == "index" for t in r): return True
    if len(r) == 2 and r[0].k == "var" and r[0].m != "caps" and r[1].s == "=" and mode == "full": return True  # "y= area of ..."
    if any(t.k == "op" and t.s in "*×÷·" for t in r): return True
    if any(t.k == "op" and t.s == "+" for t in r) and n >= 2: return True
    if any(t.k == "rel" for t in r) and n >= 2: return True
    if any(t.k == "op" and t.s in "-−–" for t in r) and n >= 2: return (var and not all(t.m == "caps" or t.k != "var" for t in r)) or any(t.k == "div" for t in r)
    return any(r[x].k == "div" and 0 < x < len(r) - 1 and r[x - 1].k in ("num", "var", "close") and r[x + 1].k in ("num", "var", "open") for x in range(len(r)))

# ---------------------------------------------------------------- TeX
class N:  # node: tex, kind, inner (a bracket's contents, for \\frac and powers), tall
    __slots__ = ("x", "k", "inner", "tall", "sp")
    def __init__(self, x, k, inner=None, tall=False, sp=False): self.x, self.k, self.inner, self.tall, self.sp = x, k, inner, tall, sp

def build(ts, i, j, mode):
    ns, x, bars = [], i, 0
    while x < j:
        t = ts[x]
        if t.k == "open" and t.m is not None and t.m < j:
            g = build(ts, x + 1, t.m, mode); body = join(g); tall = any(n.tall for n in g)
            index = t.s == "[" and not t.sp and ns and ns[-1].k == "var" and x and ts[x - 1].k == "var"
            if index: ns[-1].x += f"_{{{body}}}"; ns[-1].k = "atom"
            else:
                l, r = {"(": "()", "[": "[]", "{": ("\\{", "\\}")}[t.s]
                ns.append(N((rf"\left{l} {body} \right{r}" if tall else f"{l}{body}{r}"), "group", body if t.s != "{" and not any(n.k == "comma" for n in g) else None, tall, t.sp))
            x = t.m + 1; continue
        if t.k in ("open", "close"): ns.append(N({"{": "\\{", "}": "\\}"}.get(t.s, t.s), "lit", sp=t.sp))
        elif t.k in ("num", "var", "atom"): ns.append(N(t.v, t.k, tall="frac" in t.v, sp=t.sp))
        elif t.k == "dots": ns.append(N(r"\ldots", "dots", sp=t.sp))
        elif t.k in ("sup", "sub"): ns.append(N(t.v, t.k))
        elif t.k == "rel": ns.append(N(RELS[t.s], "rel"))
        elif t.k == "op": ns.append(N(OPS[t.s], "op"))
        elif t.k == "bar":
            odd = sum(1 for y in range(i, j) if ts[y].k == "bar") % 2
            if odd and bars == 0: ns.append(N(r"\mid", "rel")); bars = 2
            else: ns.append(N(r"\lvert" if bars % 2 == 0 else r"\rvert", "lit" if bars % 2 == 0 else "rbar")); bars += 1
        elif t.k == "comma": ns.append(N(",", "comma"))
        else: ns.append(N(t.v or t.s, t.k, sp=t.sp))
        x += 1
    # "x" between two amounts is a times sign: "2 x 5", "2^3 x 5^2", "PM x PN"
    for x in range(1, len(ns) - 1):
        if ns[x].k == "var" and ns[x].x == "x" and mode != "moe" and ns[x].sp and ns[x + 1].sp and ns[x - 1].k in ("num", "sup", "var", "group") and ns[x + 1].k in ("num", "var"):
            if ns[x + 1].k == "num" or re.fullmatch("[A-Z]{2,}", ns[x + 1].x) and re.fullmatch("[A-Z]{2,}", ns[x - 1].x): ns[x] = N(r"\times", "op")
    # roots, powers, factorials, then fractions
    out = []
    x = 0
    ATOM = ("num", "var", "atom", "group", "lit", "rbar", "dots")
    def unwrap(n): return n.inner if n.k == "group" and n.inner is not None else n.x
    while x < len(ns):
        n = ns[x]
        if n.k == "sqrt":
            if x + 1 < len(ns) and ns[x + 1].k == "group": out.append(N(rf"\sqrt{{{unwrap(ns[x + 1])}}}", "atom", tall=ns[x + 1].tall, sp=n.sp)); x += 2; continue
            out.append(N(r"\operatorname{sqrt}", "atom", sp=n.sp)); x += 1; continue
        if n.k == "pow":
            neg = x + 2 < len(ns) and ns[x + 1].x == "-"
            y = x + 2 if neg else x + 1
            if out and y < len(ns) and out[-1].k in ATOM + ("func",) and ns[y].k in ATOM and ns[y].x not in "([": 
                p = out[-1]; out[-1] = N(script(p) + f"^{{{'-' if neg else ''}{exponent(unwrap(ns[y]))}}}", "atom" if p.k != "func" else "func", tall=p.tall, sp=p.sp); x = y + 1; continue
            out.append(N(r"\hat{\ }", "lit")); x += 1; continue
        if n.k in ("sup", "sub"):
            c = "^" if n.k == "sup" else "_"
            if out and out[-1].k in ATOM + ("func",): p = out[-1]; out[-1] = N(script(p) + f"{c}{{{exponent(n.x)}}}", "atom" if p.k != "func" else "func", tall=p.tall, sp=p.sp)
            else: out.append(N(f"{{}}{c}{{{n.x}}}", "atom"))
            x += 1; continue
        if n.k == "bang" and out: p = out[-1]; out[-1] = N(p.x + "!", "atom", tall=p.tall, sp=p.sp); x += 1; continue
        out.append(n); x += 1
    ns, out, x = out, [], 0
    while x < len(ns):
        n = ns[x]
        if n.k == "div":
            up = out[-1] if out else None
            if up is not None and up.k in ("num", "var", "atom", "group", "frac") and x + 1 < len(ns) and ns[x + 1].k in ("num", "var", "atom", "group"):
                # the numerator is the whole product written before the bar: "2 Pi R^2/3" (same value either way)
                k = len(out) - 1
                while k > 0 and out[k - 1].k in ("num", "var", "atom") and out[k].k not in ("num", "frac") and not out[k].x.startswith((r"\int", r"\text", r"\,d")) and not out[k - 1].x.startswith((r"\int", r"\text")) : k -= 1
                top = out[k:]; del out[k:]
                num = unwrap(top[0]) if len(top) == 1 else join(top)
                out.append(N(rf"\frac{{{num}}}{{{unwrap(ns[x + 1])}}}", "frac", tall=True, sp=top[0].sp)); x += 2; continue
            out.append(N("/", "op")); x += 1; continue
        out.append(n); x += 1
    return out

def exponent(x):
    x = re.sub(r"\\frac\{([^{}\\]+)\}\{([^{}\\]+)\}", lambda m: "/".join(g if re.fullmatch(r"\w+", g) else f"({g})" for g in m.groups()), x)
    return x[1:-1] if re.fullmatch(r"\([^()]*\)", x) else x

def script(p): return p.x if not (p.k == "atom" and re.search(r"\^", p.x)) else f"{{{p.x}}}"
def join(ns):
    s = ""
    for q, n in enumerate(ns):
        p = ns[q - 1] if q else None
        if p is not None and p.k in ("num", "atom", "dots", "var", "frac") and re.match(r"\d", n.x): s += r"\,"
        elif p is not None and re.match(r"\\text\{(?:cm|km|ft|in|m)\}", n.x): s += r"\ "
        elif s and re.search(r"\\[A-Za-z]+$", s) and re.match(r"[A-Za-z]", n.x): s += " "
        elif n.k in ("op", "rel") or (p is not None and p.k in ("op", "rel", "comma")): s += " "
        s += n.x
    return s.strip()

def tex_of(h, mode):
    """A whole piece (an exponent, a numerator) as TeX, or None when it holds words."""
    h = re.sub(r"</?b>", "", h)
    ts = lex(h, mode)
    if not ts or any(t.k == "word" for t in ts): return None
    for t in ts: t.m = None if t.k in ("open", "close") else t.m
    runs(ts, mode)
    for t in ts:
        if t.k == "word" and t.s in ("a", "A", "I"): t.k = "var"
    return join(build(ts, 0, len(ts), mode))

# Brackets missing (or doubled) in the originals' typed formulas.
PLAIN_FIX = [(re.compile(a), b) for a, b in [
    (r"\(x \* \( (\S+ - \S+\(\d+ \* \d+\))\) /\(", r"(x * ( \1)) /("),                                   # p108
    (r"(x \( 1 \+ 2 \( 1 \+ 3 [^=<]*?3\^\(k-2\)\))=", r"\1)="), (r"(x \( 1 \+ 2 \([^=<]*?\)/(?:\(1-3\)|2)) =", r"\1) ="),  # p134
    (r"\((Sqrt\[[^\]]*\])(?= [a-zà-ÿ\u0600-\u06ff])", r"\1"),                                                  # p244
    (r"\(Pi/\(2 \* sqrt\(3\)\)(?=\s*=)", r"(Pi/(2 * sqrt(3)))"),                                           # p278
    (r"/\(\(2\^\(1/2\)\)\^\(\(", r"/(2^(1/2))^("), (r"/\(2\^\(\((n-1|\d+-1)\)\)", r"/2^(\1)"),                    # p378
    (r"\.\.\. r\^\(k-1\) \+r\^\(k-1\)", r"... + r^(k-1) +r^(k-1))"), (r"\*\( \(1-r\^k", r"*( 1-r^k"),            # p424
    (r"\+ r\^n\)=", r"+ r^n="), (r"\(r\^m-r\^\(n\+1\)/", r"(r^m-r^(n+1))/"),                                   # p449
    (r"(\(\d+/\d+\)\^2)\) \+(\(\d+/\d+\)\^3)", r"\1 +\2"),                                                 # p499
    (r"(?<![(\d])(\d+!\)\*)", r"(\1"), (r"(\d\*\d+/2 \+ 1\))\)", r"\1"),                                       # p513
    (r"\(1/\(2\^\(n-1\)\) \*", r"(1/(2^(n-1))) *"),                                                          # p553
    (r"(?<![\w])a b - ", "ab - "), (r"\b(\d)x\((\d+-\d+)\)", r"\1*(\2)"),                                   # p349, p451
    (r"(?<![\d+])(\d+) ?\+ ?50 ?= ?\1\. (?=In fact)", ""),  # p512: "204+50=204.", left over from p511, whose tilted squares it adds
    (r"(s\[k\]= r\*a \* \( \(1-r\^k\)/\(1-r\) \+ r\^\(k-1\)\)\s*<br>\s*)\1", r"\1"),                                # p424: a line given twice
    (r"2/3 \( ?1- ?\(1/4\)\^k\) a (?=if we)", r"2/3 * a * (1- (1/4)^k) "),                                    # p424
    (r"(and k by \d+ to) to obtain", r"\1 obtain"),  # p424
    (r"(C ?= ?Pi ?\* ?)1\^2/4", r"\1a^2/4"),  # p553: the circle's radius is a/2
    (r"\b([Ss])qaure", r"\1quare"),  # nine templates: p159, p412, p423, p509, p544, p546, p547, p553, Problem154
    (r"Sqr\[t\]", "Sqrt[3]"),                                                                               # p208
]]
MI = {"λ": r"\lambda", "Φ": r"\Phi"}
def mathml(m):
    """The few shapes of <math> in the imported templates: letters, one index, one power."""
    x = re.sub(r"<(?:mi|mn|mo)[^>]*>\s*([\s\S]*?)\s*</(?:mi|mn|mo)>", lambda t: "{" + MI.get(t.group(1), t.group(1)) + "}", m.group(1))
    x = re.sub(r"</?mrow>|\s+", "", x)
    x = re.sub(r"\{([^{}])\}|\{([^{}]+=)\}", lambda t: "{" + (t.group(1) or t.group(2)) + "}", x)
    x = re.sub(r"<msub>\{([^{}]+)\}\{([^{}]+)\}</msub>", r"\1_{\2}", x)
    x = re.sub(r"<msup>\{([^{}]+)\}((?:\{[^{}]+\})+)</msup>", lambda t: t.group(1) + "^{" + re.sub(r"[{}]", "", t.group(2)) + "}", x)
    if "<" in x: return m.group(0)
    return "\\(" + re.sub(r"(?<![_^])\{([^{}]+)\}", r"\1", x) + "\\)"

MATH = re.compile(r"\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)")
BLOCK = re.compile(r"((?<!_)<br>|</?(?:p|div|table|tbody|thead|tr|td|th|ul|ol|li|hr|pre|b|strong|u|em|small)\b[^>]*>|<img[^>]*>|<span class=\"hl\">)")
def mathify(html, mode="full"):
    if mode == "full":
        for a, b in PLAIN_FIX: html = a.sub(b, html)
    html = re.sub(r"<math[^>]*>([\s\S]*?)</math>", mathml, html)
    held = []
    def hold(m): held.append(m.group(0)); return f"⟪{len(held) - 1}⟫"
    h = MATH.sub(hold, html)
    if mode == "moe":
        h = re.sub(r"(∫)<b>(<sub>[\s\S]*?) = </b>", r"\1\2 =", h)
        h = re.sub(r"<b>( (?:λ )?)</b>(?=∫)", r"\1", h)
        h = re.sub(r"<b>( ?λ )∫", r"\1∫", h)
        h = re.sub(r"(<span class=\"frac\"><span>) ?<b>((?:(?!</?b>)[\s\S])*)</b>", r"\1\2", h)
    out = []
    if mode == "moe": h = re.sub(r"<sup>(\d+)</sup>/<sub>(\d+)</sub>", r"\1/\2", h)
    for piece in BLOCK.split(h):
        if not piece or BLOCK.fullmatch(piece): out.append(piece or ""); continue
        ts = lex(piece, mode)
        whole = not any(t.k == "word" for t in ts)
        last = 0; s = ""
        for i, j in runs(ts, mode):
            i, j = trim(ts, i, j)
            if j <= i or not strong(ts, i, j, mode, whole): continue
            end = ts[j - 1].b
            # a lone closing </span> etc. is a word token, so a run never straddles a tag
            tex = join(build(ts, i, j, mode)); before = piece[last:ts[i].a]
            if re.search(r"[A-Za-z0-9]$", before): before += " "  # "Area= 4 * 5"
            s += before + "\\(" + tex + "\\)" + (" " if re.match(r"[A-Za-z]", piece[end:]) else ""); last = end
        out.append(s + piece[last:])
    r = "".join(out)
    if mode == "moe":
        if r.strip() == "{}": return r"\(\{\}\)"
        r = re.sub(r"</?big>", "", r)
        # one-cell tables that only laid the formula out
        for _ in range(4): r = re.sub(r"<table><td>\s*(?:</td><td>)?((?:(?!</?t[dr]|</?table)[\s\S])*)</td>(?:<td>\s*</td>)?</table>", r"\1", r)
        r = re.sub(r"<table><td>((?:(?!</?t[dr]|</?table|<img)[\s\S])*)</td><td>\s*<b>=</b></td></table>", r"\1 \(=\)", r)
        r = re.sub(r"</b><td>\s*<b>=</b></td><td></td>", r" \(=\)</b>", r)
        r = re.sub(r"\\\)\s*\\\(=\\\)", r" =\\)", r).strip()
    return re.sub(r"⟪(\d+)⟫", lambda m: held[int(m.group(1))], r)
