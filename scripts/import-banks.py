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
MathJax. Output: data/banks/<bank>.json (committed, lazily loaded per test)
and any pictures under public/banks/<bank>/.
"""
import glob, hashlib, html, json, os, re, shutil, subprocess, sys
from html.parser import HTMLParser
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plainmath import mathify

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
    tex = re.sub(r"(?<![-<])->", r"\\to ", tex)  # "\lim_{x->\infty}": the arrow, 1,759 times
    tex = re.sub(r"(?<!\\)\\[()\[\]]", " ", tex)  # stray nested delimiters (unbalanced in the original); not "\\[2pt]"
    tex = re.sub(r"\\(text|mbox|textrm|textbf)\s+([A-Za-z]+)", r"\\\1{\2}", tex)  # "\text Number": the word was meant
    tex = re.sub(r"(?<!\\)\$", r"\\$", tex)  # currency inside math
    tex = re.sub(r"\\color\{\s*(\w+)\s*\}", r"\\color{\1}", tex)  # "\color{ blue}"
    tex = re.sub(r"\\(begin|end)\s*\{\s*([a-zA-Z]+\*?)\s*\}", r"\\\1{\2}", tex)  # "\begin {align*}"
    tex = re.sub(r"\\begin\{array\}(?!\s*\{)", r"\\begin{array}{llllllllll}", tex)  # MathJax allowed a missing column spec
    # "\begin{eqnarray*} ... \end{eqnarray}" (MathJax 2 didn't check): without
    # equation numbers the starred forms are the same, so drop the stars.
    tex = re.sub(r"\\(begin|end)\{(eqnarray|align)\*\}", r"\\\1{\2}", tex)
    # Typos MathJax 2 drew in red and moved on: \theat, \time, f^' (= f').
    tex = re.sub(r"\\theat(?![a-zA-Z])", r"\\theta", tex)
    tex = re.sub(r"\\time(?![a-zA-Z])", r"\\times", tex)
    tex = re.sub(r"(?<!\\)\^\s*'", "'", tex)
    tex = re.sub(r"(?<=\d)\s*(?<!\\)%", r"\\%", tex)  # "6.00%" in a table is a percent, not a TeX comment
    # A table whose last row has no "\\" before the closing \hline.
    tex = re.sub(r"\\hline(?=\s*\\end\{array\})",
                 lambda m: m.group(0) if re.search(r"(\\\\|\\hline)\s*$", tex[:m.start()]) else r"\\ \hline", tex)
    # eqnarray / align must be the whole formula in MathJax. When they are
    # nested or there are several, use the equivalent nestable layouts.
    if not re.fullmatch(r"\s*\\begin\{(eqnarray|align)\}(?:(?!\\begin\{\1\})[\s\S])*\\end\{\1\}\s*", tex):
        tex = re.sub(r"\\begin\{eqnarray\}([\s\S]*?)\\end\{eqnarray\}", r"\\begin{array}{rcl}\1\\end{array}", tex)
        tex = re.sub(r"\\begin\{align\}([\s\S]*?)\\end\{align\}", r"\\begin{aligned}\1\\end{aligned}", tex)
    tex = unbox_text(tex)
    # "N elson-\stackrel{\circ}{\text{A}}alen": the author's way to get "Nelson–Åalen" in math
    tex = re.sub(r"N\s*elson\s*-\s*\\stackrel\{\\circ\}\{\\text\{A\}\}\s*alen", "\\text{Nelson–Åalen}", tex)
    tex = tidy_words(tex)
    return tex

def unbox_text(tex):
    """\\text{ \\boxed{..} \\boxed{..} }, \\text{2\\times3^2}: \\boxed, \\times, ^ ... are
    math-only, so MathJax rejects them inside \\text (MathJax 2 let them through).
    The \\text group becomes a math group."""
    out, i = [], 0
    while True:
        j = tex.find("\\text{", i)
        if j < 0: out.append(tex[i:]); return "".join(out)
        depth, k = 0, j + 5
        while k < len(tex):
            depth += {"{": 1, "}": -1}.get(tex[k], 0) if tex[k-1] != "\\" else 0
            if depth == 0: break
            k += 1
        body = tex[j+6:k]
        if re.search(r"\\(boxed|times|div|cdot|frac|sqrt)(?![a-zA-Z])|(?<!\\)\^", body):  # math-only
            out.append(tex[i:j] + "{" + unbox_text(body) + "}")
        else: out.append(tex[i:k+1])
        i = k + 1

# ---- words inside math ------------------------------------------------------
# The templates write function names as letters ("sin x", "Var(X)") and put
# English straight into math mode ("x = 3 and y = 4", "Area = ..."); MathJax
# draws both as run-together italics. Function names become operators and
# runs of English words become \text{...}. Everything else (AB, dx, abc, PV)
# is left alone: variables, labels and products.
FUNCS = {"sin", "cos", "tan", "sec", "csc", "cot", "sinh", "cosh", "tanh", "coth", "arcsin", "arccos",
         "arctan", "ln", "log", "exp", "lim", "max", "min", "det", "gcd", "arg", "sup", "inf", "Pr"}
OPNAMES = {"Var", "Cov", "Corr", "Max", "Min", "Div", "Curl", "SD", "lcm", "VaR", "Prob"}  # not "Sd": S·d in the option models
# Short words that are English whatever the context; other short ones ("at",
# "in", "as" ... also read as products a*t) only inside a run of words.
SURE_SHORT = {"of", "if", "or", "is", "the", "and", "for", "but", "not", "are", "was", "has", "had", "its", "per",
              "all", "any", "one", "two", "six", "ten", "new", "put", "let", "use", "why", "how", "see", "can",
              "may", "our", "out", "own", "way", "who", "now", "yes", "end", "get", "set", "say", "off", "pay",
              "buy", "sum", "cost", "unit", "year", "rate", "then", "with", "when", "from", "that", "this",
              "cm", "mm", "km", "kg", "ft", "lb", "lbs", "hr", "hrs", "mph"}
RUN_SHORT = {"at", "in", "as", "an", "be", "by", "to", "on", "so", "no", "we", "it", "do", "up", "us", "my", "he"}
GREEK = {"alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "iota", "kappa", "lambda", "mu", "nu",
         "xi", "pi", "rho", "sigma", "tau", "upsilon", "phi", "chi", "psi", "omega"}
_DICT = None
def english(w):
    """A word (not a variable) in the original's own dictionary, Webster 1913."""
    global _DICT
    if _DICT is None:
        _DICT = set()
        with open(os.path.join(SAAB, "ALLWORDSNEW"), encoding="latin-1") as f:
            for line in f:
                k = line.split("\t", 1)[0].strip()
                if k.isalpha(): _DICT.add(k.lower())
    lw = w.lower()
    if lw in SURE_SHORT: return True
    if len(w) < 4 or lw in GREEK: return False
    if not (w.islower() or (w[0].isupper() and w[1:].islower())): return False  # ABCD, PayOff
    return lw in _DICT or (lw.endswith("s") and len(lw) > 4 and lw[:-1] in _DICT)  # plurals: "pies"
# Macros whose braced arguments are not math to rewrite: n = how many groups.
PROTECT = {"text": 1, "mbox": 1, "textrm": 1, "textbf": 1, "textit": 1, "textsf": 1, "texttt": 1, "mathrm": 1,
           "operatorname": 1, "hbox": 1, "color": 1, "textcolor": 1, "hspace": 1, "vspace": 1, "rule": 2,
           "label": 1, "tag": 1, "enclose": 1, "class": 1, "style": 1, "href": 1, "begin": 1, "end": 1,
           "mathbf": 1, "boldsymbol": 1, "bf": 0, "rm": 0, "it": 0}
PUNCT = ",.;:?!'"
def tidy_words(tex):
    out, i, n = [], 0, len(tex)
    def group(j):  # j at "{" (after spaces): index after its matching "}"
        depth = 0
        for k in range(j, n):
            if tex[k] == "{" and tex[k-1] != "\\": depth += 1
            elif tex[k] == "}" and tex[k-1] != "\\":
                depth -= 1
                if depth == 0: return k + 1
        return n
    while i < n:
        c = tex[i]
        if c == "\\":
            m = re.match(r"\\([a-zA-Z]+|[\s\S])?", tex[i:])
            name, j = m.group(1) or "", i + len(m.group(0))
            for _ in range(PROTECT.get(name, 0) + (1 if name == "begin" and re.match(r"\s*\{(array|tabular)\}", tex[j:]) else 0)):
                k = j
                while k < n and tex[k] == " ": k += 1
                if k < n and tex[k] == "{": j = group(k)
            out.append(tex[i:j]); i = j; continue
        if c.isascii() and c.isalpha():  # θ, α ... are symbols here, not words
            m = re.match(r"[a-zA-Z]+", tex[i:]); w = m.group(0); j = i + len(w)
            if w in FUNCS: out.append("\\" + w + (" " if j < n and tex[j].isalpha() else "")); i = j; continue
            if w in OPNAMES: out.append("\\operatorname{" + w + "}"); i = j; continue
            starts = english(w)
            if not starts and w.lower() in RUN_SHORT:  # "we get", "in the" ...
                m0 = re.match(r"\s+([a-zA-Z]+)(?![a-zA-Z])", tex[j:])
                starts = bool(m0 and english(m0.group(1)))
            if starts:
                # Extend over following words joined by spaces/punctuation.
                end, words = j, [w]
                while True:
                    m2 = re.match(r"([\s" + re.escape(PUNCT) + r"]+)([a-zA-Z]+)(?![a-zA-Z])", tex[end:])
                    if not m2 or not re.search(r"\s", m2.group(1)) and m2.group(1) not in ("'",): break
                    nw = m2.group(2)
                    if not (english(nw) or nw.lower() in RUN_SHORT or (nw in ("a", "A", "I") and len(words) and english(words[-1]))): break
                    words.append(nw); end += len(m2.group(0))
                m3 = re.match(r"[" + re.escape(PUNCT) + r"]+(?=\s|$|\\|\))", tex[end:])  # trailing ". " "?" ...
                if m3: end += len(m3.group(0))
                lead = " " if i > 0 and tex[i-1].isspace() and "".join(out).strip() else ""
                trail = " " if end < n and tex[end].isspace() else ""
                out.append("\\text{" + lead + tex[i:end] + trail + "}"); i = end; continue
            out.append(w); i = j; continue
        out.append(c); i += 1
    return "".join(out)

# (\\begin{eqnarray*} ... \\end{eqnarray} is common: MathJax 2 didn't check the star)
ENV = re.compile(r"\\begin\{(?:(eqnarray|align|gather)\*?|(array|aligned|cases|matrix|pmatrix|bmatrix))\}[\s\S]*?\\end\{(?:\1\*?|\2)\}")
def tabular_html(m):
    rows = [r for r in re.split(r"\\\\(?:\[[^\]]*\])?", m.group(1).replace("\\hline", "")) if r.strip()]
    cells = lambda r: re.split(r"&amp;?|&(?![a-zA-Z#])", r)
    return "<table>" + "".join("<tr>" + "".join(f"<td>{c.strip()}</td>" for c in cells(r)) + "</tr>" for r in rows) + "</table>"

def text_markup(t):
    t = re.sub(r"\{\\(bf|bfseries)\s+([^{}]*)\}", r"<b>\2</b>", t)
    t = re.sub(r"\{\\(it|em|itshape)\s+([^{}]*)\}", r"<i>\2</i>", t)
    t = re.sub(r"\\textbf\{([^{}]*)\}", r"<b>\1</b>", t)
    t = re.sub(r"\\(textit|emph)\{([^{}]*)\}", r"<i>\2</i>", t)
    return t

def normalize(s):
    """MathJax-2-era markup -> what MathJax 4 + an HTML parser expect."""
    # TeX comment lines ("%$na > $nb" notes left in the templates). Inside
    # math, once newlines become spaces they would swallow the rest of the formula.
    s = re.sub(r"(?m)(^|&#32;?)[ \t]*%[^\n]*?(?=&#32|$)", r"\1", s)
    s = re.sub(r"\s*&#32;?\s*", " ", s)                      # engine's newline placeholder
    # \boxed{\color{red}{\( $answer \)}}, \text{\( $answer \)}: the answer
    # carried its own delimiters, which end the surrounding formula early.
    s = re.sub(r"(\\(?:text|color\{\s*\w+\s*\})\s*\{\s*)\\\(((?:(?!\\[()])[\s\S])*?)\\\)(\s*\})", r"\1\2\3", s)
    s = re.sub(r"&#(\d+)(?![\d;])", r"&#\1;", s)               # numeric entity without ';'
    s = re.sub(r"(?i)<applet[\s\S]*?</applet>|<input[^>]*>", "", s)
    s = re.sub(r"\\begin\{(center|description)\}|\\end\{(center|description)\}", "", s)
    s = re.sub(r"\\item\[([^\]]*)\]", r"<br><b>\1</b> ", s)
    s = re.sub(r"\\item[a-z]?\s*\{([^{}]*)\}?", r"<br>\1 ", s)  # "\item{(i)}", "\itema{(iii) ..."
    s = re.sub(r"\\vskip\s*[\d.]+\s*(?:true)?in\b", " ", s)
    # LaTeX text markup MathJax never handled (it only typesets math):
    # \begin{tabular} layout tables (pictures side by side) -> HTML tables,
    # {\bf x} / {\it x} / \textbf{x} outside math -> <b>/<i>.
    s = re.sub(r"\\begin\{tabular\}\s*\{[^{}]*\}([\s\S]*?)\\end\{tabular\}", tabular_html, s)
    s = re.sub(r"\\(begin|end)\s+\{", r"\\\1{", s)               # "\begin {eqnarray*}"
    s = fix_delims(s)
    # A bare environment (not inside \( \) / \[ \]) is already math to
    # MathJax 2, so any "\(...\)" inside it (a value like \(\frac\pi 6\)
    # substituted into a row) is nested; drop those so it is still found below.
    spans = [(m.start(), m.end()) for m in MATH.finditer(s)]
    s = ENV.sub(lambda e: e.group(0) if any(a < e.start() < b for a, b in spans)
                else re.sub(r"(?<!\\)\\[()\[\]]", " ", e.group(0)), s)
    s = reversed_delims(s)
    # bare environments (MathJax processEnvironments) -> display math
    out, i = [], 0
    for m in MATH.finditer(s):
        out.append(re.sub(ENV, lambda e: "\\[" + e.group(0) + "\\]", s[i:m.start()])); out.append(m.group(0)); i = m.end()
    out.append(re.sub(ENV, lambda e: "\\[" + e.group(0) + "\\]", s[i:]))
    s = "".join(out)
    # {\bf x} / {\it x} / \textbf{x} outside math -> <b>/<i> (a formula may sit inside)
    maths = []
    def hold(m):
        maths.append(m.group(0)); return f"\ue002{len(maths) - 1}\ue003"
    s = text_markup(MATH.sub(hold, s))
    return re.sub(r"\ue002(\d+)\ue003", lambda m: maths[int(m.group(1))], s)

def fix_delims(s):
    """Structural slips in the templates' math delimiters (MathJax 2 coped or garbled quietly)."""
    # "\end{align*}\] \end{align*}\]": the closing pair pasted twice
    s = re.sub(r"(\\end\{(align|eqnarray)\*?\}\s*\\\])(?:\s*\\end\{\2\*?\}\s*\\\])+", r"\1", s)
    # a bare \begin{eqnarray*} / {align*} never closed: close it at the end
    for m in re.finditer(r"\\begin\{(eqnarray|align)(\*?)\}", s):
        if not re.search(r"\\end\{" + m.group(1) + r"\*?\}", s[m.end():]):
            s += "\\end{" + m.group(1) + m.group(2) + "}"; break
    # "\( \)x > 31\( \)": empty formulas around what was meant as one
    s = re.sub(r"\\\(\s*\\\)((?:(?!\\[()\[\]]|<[a-zA-Z/])[\s\S]){1,200}?)\\\(\s*\\\)", r"\\(\1\\)", s)
    return s

def reversed_delims(s):
    """"Since \\)3.1\\le t \\(, then": a closing delimiter while no formula is
    open, followed shortly by the matching opener, is a formula written with the
    delimiters backwards. Swap the pair (only short spans, no markup, not a
    sentence). A closer repeated right after the same closer is dropped."""
    toks = list(re.finditer(r"(?<!\\)\\[()\[\]]", s))
    swap, drop, close, k = set(), set(), None, 0
    while k < len(toks):
        c = toks[k].group(0)[1]
        if close is None:
            if c in "([": close = ")" if c == "(" else "]"
            elif k and toks[k - 1].group(0) == toks[k].group(0) and not s[toks[k - 1].end():toks[k].start()].strip():
                drop.add(k)  # "\(y=2x\) \)": the same closer twice
            elif k + 1 < len(toks) and toks[k + 1].group(0)[1] == {")": "(", "]": "["}[c]:
                gap = s[toks[k].end():toks[k + 1].start()]
                if (len(gap) < 200 and gap.strip() and not re.search(r"<[a-zA-Z/]", gap)
                        and not re.search(r"[a-zA-Z]{2,}\s+[a-zA-Z]{2,}\s+[a-zA-Z]{2,}", gap)):  # not a sentence
                    swap |= {k, k + 1}; k += 2; continue
        elif c == close: close = None
        k += 1
    if not swap and not drop: return s
    out, i = [], 0
    for k in sorted(swap | drop):
        t = toks[k]
        out.append(s[i:t.start()] + ("" if k in drop else "\\" + {"(": ")", ")": "(", "[": "]", "]": "["}[t.group(0)[1]])); i = t.end()
    return "".join(out) + s[i:]

def bare_formula(x):
    """An answer like "324\\pi" or "2.00 \\pi" with no delimiters is one formula
    (the original showed the raw TeX): wrap it in \\( \\)."""
    x = "" if x is None else str(x)
    if not MATH.search(x) and re.search(r"\\[a-zA-Z]", x) and "<" not in x: return "\\(" + x.strip() + "\\)"
    # "\\[\\frac {625}{16}\\] \\pi", "\\(16\\) \\pi": a formula plus bare TeX, no words -> one formula
    rest = MATH.sub(" ", x)
    if re.search(r"\\[a-zA-Z]", rest) and "<" not in x and not re.search(r"(?<![\\a-zA-Z])[a-zA-Z]{2,}", rest):
        return "\\(" + re.sub(r"(?<!\\)\\[()\[\]]", " ", x).strip() + "\\)"
    return x

def sanitize(s, img=lambda src: None):
    """Legacy HTML -> whitelisted HTML with escaped \\( \\) math."""
    s = normalize("" if s is None else str(s))
    s = re.sub(r"&(amp|lt|gt|nbsp|quot)(?![;\w])", r"&\1;", s)  # '&amp' without ';' (MathJax era)
    # The HTML is cleaned in one piece (a table or <b> may hold formulas),
    # with each formula held out as a placeholder and put back afterwards.
    maths = []
    def hold(m):
        maths.append(m.group(0)); return f"\ue000{len(maths) - 1}\ue001"
    text = MATH.sub(hold, s)
    text = re.sub(r"\\\\(?:\[\d+\w*\])?", " ", text)  # TeX line breaks left outside math show as literal "\\"
    c = Clean(img); c.feed(text); c.close()
    def put(m):
        part = maths[int(m.group(1))]
        return part[:2] + html.escape(fix_math(part[2:-2]), quote=False) + part[-2:]
    r = re.sub(r"\ue000(\d+)\ue001", put, c.result())
    r = re.sub(r"(\s*<br>\s*){3,}", "<br><br>", r)
    r = re.sub(r"^(\s|<br>)+|(\s|<br>)+$", "", r)
    return fix_typos(r).strip()

# Typos in the original templates' prose (outside formulas), fixed on import.
TYPOS = [
    (re.compile(r"\b(minutes|hours) form (?=\d|the \d)"), r"\1 from "),
    (re.compile(r"\b(less|greater|more) than a right angles\b"), r"\1 than a right angle"),
    (re.compile(r"\blength of rectangular\b"), "length of a rectangular"),
    (re.compile(r"(^|[.!?]\s+|<br>\s*)it is clear\b"), r"\1It is clear"),
    (re.compile(r"(?:(?:<br>\s*)+\.\s*)+(?=<br>|$)"), lambda m: m.group(0) if m.group(0).count(".") > 1 else ""),  # a lone "." on its own line (several are a "and so on")
]
def fix_typos(r):
    parts = re.split(r"(\\\(.*?\\\)|\\\[.*?\\\])", r, flags=re.S)  # leave formulas alone
    for i in range(0, len(parts), 2):
        for pat, rep in TYPOS: parts[i] = pat.sub(rep, parts[i])
    return "".join(parts)

ONE_WAY = re.compile(r"^(?:\s|<br>)*(?:<span[^>]*>)?(?:\s|<br>)*(here is one way of doing this problem:?|one way:?)(?:\s|<br>)*(?:</span>)?(?:\s|<br>)*", re.I)
def clean_solution(s, img):
    return ONE_WAY.sub("", sanitize(s, img)).strip()

def plain(s):
    """Text content of sanitized HTML, for comparing answers."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()

def run_harness(cmd):
    # Perl randomizes hash order per process; templates that pass lists
    # through a hash (Unique()) would differ on every import without this.
    env = {**os.environ, "PERL_HASH_SEED": "0", "PERL_PERTURB_KEYS": "0"}
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, timeout=1800, env=env)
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
        a = sanitize(bare_formula(r["answer"]))
        ds, seen = [], {plain(a)}
        for d in r["distractors"]:
            d = sanitize(bare_formula(d))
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
    write("mathcounts", typed_math(items, "full"), errors)

def typed_math(items, mode):
    """Math the originals typed as text -> LaTeX (scripts/plainmath.py). A choice list is converted when one of its
    entries has markup or a root / pi; plain ones ("3/4") stay, as the answer may be typed."""
    for it in items:
        for v in it["v"]:
            v["q"], v["s"] = mathify(v["q"], mode), mathify(v["s"], mode)
            if any(re.search(r"<su[pb]>|<math|(?i:sqrt)|\bPi\b|\^", c) for c in [v["a"], *v["d"]]): v["a"], v["d"] = mathify(v["a"], mode), [mathify(c, mode) for c in v["d"]]
    return items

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
    write("mathcounts157", typed_math(items, "full"), errors)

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
        # The English pages kept German connectives in set definitions ("x = 3 oder x = 4").
        H = lambda h: mathify(re.sub(r"(?<=\s)(oder|und)(?=\s)", lambda m: {"oder": "or", "und": "and"}[m.group(1)], sanitize(unwrap_cells(h or ""), img)), "moe")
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
                # Pair 69 writes the page's random variable letter (symb) directly:
                # "x2 (x3 - 2 x) - '+symb+'<SUP>5</SUP>". It is x here, like every other entry.
                sym = lambda s: re.sub(r'(?:<FONT FACE="Symbol">[^<]*</FONT>|<I>[A-Za-z]</I>|(?<![A-Za-z])[A-Za-wyzA-Z](?![A-Za-z]))(?=<SUP>)', "x", s)
                e["pairs"] = [{"l": xs(sym(a)), "r": xs(sym(b))} for a, b in t["random_pool"]]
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
        ("time", 33), ("placevalue", 27), ("multfact", 24), ("modelling", 25), ("Money", 7), ("graphs", 4), ("decimals", 1)]
]
ENGINE_SEEDS = 4
# Templates the engine audit found broken for every seed (empty problem,
# blank key, placeholder solution, identical choices): not shipped.
ENGINE_DROP = {"actuarial/examm/p42.cgi", "actuarial/examc/p251.cgi", "actuarial/examc/p252.cgi", "calculus/calc1/part4/p77.cgi",
               "calculus/calc3/part4/p62.cgi", "hsm/algebra/p261.cgi", "hsm/calcready/p261.cgi", "calculus/calc1/part1/p25.cgi"}

def _swap(s):
    """\\) <-> \\(, \\] <-> \\[: for passages where the author had the delimiters backwards."""
    return re.sub(r"(?<!\\)\\([()\[\]])", lambda m: "\\" + {"(": ")", ")": "(", "[": "]", "]": "["}[m.group(1)], s)
def _bare_env(m):
    """Drop \\( \\) inside an environment that is already math."""
    return re.sub(r"(?<!\\)\\[()]", " ", m.group(0))
# answers written "\\[\\frac {625}{8}\\] \\pi", "\\(16\\) \\pi", "18 \\pi" -> one inline formula
PI_ANSWER = [(r"\\[\[(]\s*(\\frac \{\d+\}\{\d+\}|\d+)\s*\\[\])](?:\s|&#32)*\\pi", r"\\(\1 \\pi\\)"),
             (r"^\s*(\d+)\s*\\pi\s*$", r"\\(\1 \\pi\\)")]
EQNA = r"\\begin\{eqnarray\*?\}[\s\S]*?\\end\{eqnarray\*?\}"
# Typos in single templates that make their math unparseable (MathJax 2 drew
# them in red, or garbled the rest of the page). (pattern, replacement) pairs,
# applied to the raw question / choices / answer / solution before sanitizing.
ENGINE_PATCH = {
    # "\left( \(10 + ...\right)" / "\left( \)10 + ..." inside an eqnarray
    "calculus/calc2/part1/p215.cgi": [(r"\\left\(\s*\\[()]", r"\\left(")],
    # f'(x)^2 = x^4/a^2 + 2x^2/a: the exponent of the second term is missing
    "calculus/calc2/part2/p141.cgi": [(r"\\frac \{2 x\^\}", r"\\frac {2 x^2}")],
    # choices 0, pi/6, pi/4, pi/2, "\frac \pi" (= pi)
    "calculus/calc2/part3/p90.cgi": [(r"\\frac \\pi\s*\\\)", r"\\pi \\)")],
    # "\left \frac{x^4} 8 \right]_1^3": the "[" is missing
    "calculus/calc3/part4/p14.cgi": [(r"\\left(\s+\\frac\{x\^4\})", r"\\left[\1")],
    # "\] D = {...} \[" (backwards); the answer "\(16\) \pi" inside the eqnarray;
    # p56's question has "\)D \( if the density at ... \)(x,y) \(" backwards too
    "calculus/calc3/part4/p35.cgi": [*PI_ANSWER, (r"\\\](\s*D=[\s\S]*?)\\\[", r"\\[\1\\]"), (EQNA, _bare_env)],
    "calculus/calc3/part4/p56.cgi": [*PI_ANSWER, (r"\\\](\s*D=[\s\S]*?)\\\[", r"\\[\1\\]"), (EQNA, _bare_env),
                                     (r"Find the mass of[\s\S]*$", lambda m: _swap(m.group(0)))],
    # two of the five choices lack "\right \} \)"
    "calculus/calc3/part5/p29.cgi": [(r"^(\s*\\\(\s*\\left \\\{(?:(?!\\right|\\\))[\s\S])*?)\s*$", r"\1 \\right \\} \\)")],
    # "\right\{ ... \left\}"
    "calculus/calc3/part5/p79.cgi": [(r"\\right\\\{([\s\S]*?)\\left\\\}", r"\\left\\{\1\\right\\}")],
    # text and math delimiters backwards after the calculator tables
    "actuarial/examfm/p84.cgi": [(r"You get[\s\S]*?coupon\.", lambda m: _swap(m.group(0)))],
    "actuarial/examfm/p102.cgi": [(r"(\\frac \{ \\bar d \}\{1\+j\})([\s\S]*)$", lambda m: m.group(1) + " \\] " + _swap(m.group(2)))],
    # "\left( 1 + (1+r)v + ... \right\\": the ")" is missing
    "actuarial/examfm/p195.cgi": [(r"\\right\\\\", r"\\right)\\\\")],
    "actuarial/examfm/p200.cgi": [(r"\\right\\\\", r"\\right)\\\\")],
    "actuarial/exammfe/p79.cgi": [(r"\\\)(\s*C=[^\\]*?)\\\(", r"\\(\1\\)")],
    "actuarial/exammfe/p278.cgi": [(r"\\\)(\\(?:sigma|phi)(?:=0)?\s*)\\\(", r"\\(\1\\)")],
    "actuarial/exammfe/p283.cgi": [(r"\\\)(\\(?:sigma|phi)(?:=0)?\s*)\\\(", r"\\(\1\\)")],
    "actuarial/exammfe/p310.cgi": [(r"\\left K", r"\\left[ K")],
    "actuarial/examm/p312.cgi": [(r"\\\{Time\s*\}t", r"\\text{Time } t")],  # "\{Time }t"
    "actuarial/examm/p318.cgi": [(r"l\\n\(W\)", r"\\ln(W)")],
    # rows "1.00 & 0.00 0.00 & 0.00" lack an "&"; "\] = (v(2)) \[ Notice ... \] \frac{..}{..} \[" backwards
    "actuarial/examm/p340.cgi": [(r"(?<=&amp)(\s+[\d.]+)\s+([\d.]+\s+&amp)", r"\1 &amp \2"),
                                 (r"\\\]\s*(?:&#32\s*)*=\s*\([^)]*\)\s*\\\[([\s\S]*)$", lambda m: "\\] " + _swap(m.group(1)))],
    "actuarial/examc/p35.cgi": [(r"\\\{is an ordinary deductible\}", r"\\text{ is an ordinary deductible}")],
    "actuarial/examc/p82.cgi": [(r"\\left U_2\^2", r"\\left[ U_2^2")],
    "actuarial/examc/p152.cgi": [(r"Since\s+\\\)[\s\S]*?\\\(\.", lambda m: _swap(m.group(0)))],
    "actuarial/examc/p153.cgi": [(r"Since\s+\\\)[\s\S]*?\\\(\.", lambda m: _swap(m.group(0)))],
    # "\( AB = 5 \time AM= 5 ]]times 6\ =\( 30 \))"
    "hsm/geometry/p142.cgi": [(r"\\time AM=\s*(\S+)\s*\]\]times\s*(\S+?)\\ =\\\(\s*(\S+)\s*\\\)\)", r"\\times AM = \1 \\times \2 = \3 \\)")],
    # a leftover long-division test line above a perimeter question
    "forab/allforabtest/geometry/p41.cgi": [(r"\\\[\s*\\longdiv\{45\}\{5\}\s*\\\]", "")],
    # "which one is composite?": the solution then calls the other (prime) choices composite
    "forab/allforabtest/multfact/p13.cgi": [(r"see why the other choices are composite", "see why it is composite and the other choices are prime")],
}

# The examc Bayesian-credibility questions (p267-p362) lost "}" before "{" and
# "\(\beta\)" became "<br/>beta" when they were written; the formulas also had
# no delimiters, so the page showed raw TeX. Rebuilt from their solutions.
GREEK_BR = (r"<br\s*/?>\s*(theta|alpha|beta|Lambda|lambda)\b", r"\\(\\\1\\)")
# The same slip in every other examc template: " alpha=2" on a line of its own -> \alpha=2 (typed_math makes it a formula).
EXAMC_BR = (r"<br\s*/?>\s*(theta|alpha|beta|Lambda|lambda|gamma|hat(?= [A-Z]))(?![A-Za-z])", r" \\\1")
EXAMC_AND = (r"\\alpha and\s+theta\b", r"\\alpha and \\theta")
EXAMC_HAT = (r"(?:<br\s*/?>\s*)?(?<![\\\w])hat beta_(\d)", r"\\(\\hat\\beta_\1\\)")
EXAMC_MEAN = (r"mean Lambda\b", r"mean \\Lambda")
def _ler(m):  # p54: "E[X^d] - \right)": the d(1-F(d)) term is missing on three lines
    s = m.group(0); d = re.search(r"F\((\d+)\) =\s*([\d.]+)", s)
    if not d: return s
    D, F = d.groups()
    s = re.sub(r"\\left\( (E\[X\\wedge \d+\]|\([\d.]+\)E\[X\]) -\s+\\right\)", lambda x: f"\\left( {x.group(1)} - {D}(1-F({D})) \\right)", s)
    s = re.sub(r"\\left\( (\([\d.]+\)\(\d+\)) -\s+\\right\)", lambda x: f"\\left( {x.group(1)} - {D}(1-{F}) \\right)", s)
    return re.sub(r"(LER= \\frac \{E\[X\\wedge \d+\]\}\{E\[X\]\}=[\d.]+)", r"\\(\1\\)", s)
def _prior_pow(m):  # p340: pi(theta) = (a+b)/b theta^(a/b): the coefficient is missing
    a, b = int(m.group(1)), int(m.group(2))
    return f"\\(\\pi(\\theta) = \\frac{{{a + b}}}{{{b}}}\\theta^{{\\frac {{{a}}}{{{b}}}}},\\ 0<\\theta <1\\)"
ENGINE_PATCH.update({
    # "A random of 7 observations": the word "sample" is missing
    "actuarial/examc/p362.cgi": [(r"A random of", r"A random sample of")],
    # "\left K e^{-rt}\right]"
    "actuarial/exammfe/p311.cgi": [(r"\\left K", r"\\left[ K")],
    # MathJax has no \multicolumn: the "Deductible" heading goes into the column headings
    "actuarial/examc/p163.cgi": [(r"\\hline\s*&amp\s*\\multicolumn\{2\}\{\|c\|\}\{Deductible\}\s*&amp\s*\\\\\s*", ""),
                                 (r"\\hline\s*&\s*\\multicolumn\{2\}\{\|c\|\}\{Deductible\}\s*&\s*\\\\\s*", ""),
                                 (r"(Range\s*(?:&amp|&))\s*(\d+)\s*(&amp|&)\s*(\d+)", r"\1 \\text{Deductible } \2 \3 \\text{Deductible } \4")],
    "actuarial/exammfe/p56.cgi": [(r"S ([ud])\^\{(\d)\}", r"S \1<sup>\2</sup>")],
    # a commented-out formula whose value ($nonex) spans lines, so the "%" line ends early
    "actuarial/examm/p158.cgi": [(r"%\s*5 A_\{\d+\} - 4 A_\{\\overset[\s\S]*?\|\}", "")],
    # "{\bf First Row ...}" headings; the rows of the v(1) matrix lack an "&"
    "actuarial/examm/p338.cgi": [(r"(?<=&amp)(\s+[\d.]+)\s+([\d.]+\s+&amp)", r"\1 &amp \2")],
    "actuarial/examfm/p205.cgi": [(r"PP\(\s*\\\)(\d+)\)", r"PP(\1)")],
    "actuarial/examc/p12.cgi": [(r"h\(x\) = \\frac a x, for x \\ge (\d+)", r"\\(h(x) = \\frac a x\\), for \\(x \\ge \1\\)")],
    "actuarial/examc/p54.cgi": [(r"^[\s\S]*$", _ler)],
    "actuarial/examc/p267.cgi": [(r"mean \\lambda\.", r"mean \\(\\lambda\\)."),
        (r"f\(\\lambda\) = \\frac\{\((\d+) \\lambda\)\^\{(\d+) e\^\{-\d+ \\lambda\}\s*\}\{(\d+) \\lambda\}",
         r"\\(f(\\lambda) = \\frac{(\1 \\lambda)^{\2} e^{-\1 \\lambda}}{\3 \\lambda}\\)")],
    "actuarial/examc/p294.cgi": [GREEK_BR, (r"The price S_t follows", r"The price \\(S_t\\) follows"),
        (r"\\ln \\left\( \\frac \{S_t\{S_0\} \\right\)\\sim\s*N \\left\[\\left\(\\alpha -\\frac\{\\sigma\^22\s*\\right\)t, \\sigma\^3t\s*\\right\]",
         r"\\(\\ln \\left( \\frac {S_t}{S_0} \\right)\\sim N \\left[\\left(\\alpha -\\frac{\\sigma^2}2 \\right)t, \\sigma^2 t \\right]\\)"),
        (r"S_0=(\d+), \\\(\\alpha\\\) = ([\d.]+) and\s*\\sigma=([\d.]+)", r"\\(S_0=\1\\), \\(\\alpha = \2\\) and \\(\\sigma=\3\\)")],
    "actuarial/examc/p333.cgi": [(r"h_0 \( x\) =\\frac \{(\d+) x\^\{(\d+)\}\\theta", r"\\(h_0(x) =\\frac {\1 x^{\2}}{\\theta}\\)")],
    "actuarial/examc/p339.cgi": [GREEK_BR,
        (r"f\(\\theta\) = (\d+)\\theta e\^\{- (\d+) \\theta,\\, \\theta >0", r"\\(f(\\theta) = \1\\theta e^{- \2 \\theta},\\, \\theta >0\\)"),
        (r"\(iii\) \\int_0\^\\infty \\theta e\^\{- k \\theta\} = \\frac 1 \{k\^2\}", r"(iii) \\(\\int_0^\\infty \\theta e^{- k \\theta}\\, d\\theta = \\frac 1 {k^2}\\)")],
    "actuarial/examc/p340.cgi": [GREEK_BR, (r"\\pi\(\\theta\) = \\frac\{ \\theta\^\{\\frac \{(\d+)\}\{(\d+)\}\},\\, 0<\\theta <1", _prior_pow)],
    "actuarial/examc/p341.cgi": [
        (r"P\\left\[ x \\mid\s+q\\right\] = \{ 3 \\choose x q\^x \(1-q\)\^\{3-x\}", r"\\(P\\left[ x \\mid q\\right] = { 3 \\choose x} q^x (1-q)^{3-x}\\)"),
        (r"\\pi\(q\) = (\d+) q\^\{(\d+),\\, 0<q <1", r"\\(\\pi(q) = \1 q^{\2},\\, 0<q <1\\)"),
        (r"distribution of q\s+has", r"distribution of \\(q\\) has")],
    "actuarial/examc/p343.cgi": [GREEK_BR, (r"\\pi\(\\theta\) = \\frac \{,\\, (\d+)<\\theta", r"\\(\\pi(\\theta) = \\frac {\1}{\\theta^2},\\, \1<\\theta\\)")],
    "actuarial/examc/p344.cgi": [(r"\\pi\(q\) = \\frac\{q\^3\{([\d.]+)\}, \\, ([\d.]+) < q < ([\d.]+)", r"\\(\\pi(q) = \\frac{q^3}{\1}, \\, \2 < q < \3\\)"),
                                 (r"is q\.", r"is \\(q\\).")],
    "actuarial/examc/p345.cgi": [GREEK_BR,
        (r"f\(\\lambda\) = \\frac \{\((\d+) \\lambda\)\^\{(\d+) e\^\{- \d+ \\lambda\}\}\{ (\d+) \\lambda\},\\, \\lambda >0",
         r"\\(f(\\lambda) = \\frac {(\1 \\lambda)^{\2} e^{- \1 \\lambda}}{ \3 \\lambda},\\, \\lambda >0\\)")],
    "actuarial/examc/p346.cgi": [(r"(?<![\\(\w])(\\frac \{\d+\}\{\d+\})(?= of the)", r"\\(\1\\)")],
    "actuarial/examc/p353.cgi": [GREEK_BR, (r"(?<![\\(\w])(\\frac 1\{\d+\})(?= of the)", r"\\(\1\\)"),
                                 (r"remaining have beta=(\d+)", r"remaining have \\(\\beta=\1\\)"),
                                 (r"\\\(\\beta\\\)=(\d+)", r"\\(\\beta=\1\\)")],
    "actuarial/examc/p332.cgi": [(r"(?<![\\(])\\frac 1 \\theta\.", r"\\(\\frac 1 \\theta\\)."),
                                 (r"<br\s*/?>\s*beta_1 and beta_2", r"\\(\\beta_1\\) and \\(\\beta_2\\)")],
    "actuarial/examc/p362.cgi": [(r"F\(x\)=1- \\left\( \\frac 1 \{1\+x \\right\)\^\{(\d+)\}", r"\\(F(x)=1- \\left( \\frac 1 {1+x} \\right)^{\1}\\)")],
})
# hsm: "(- \infty,-3)" written into table cells without delimiters
for _f in ("hsm/algebra/p191.cgi", "hsm/algebra/p195.cgi", "hsm/calcready/p191.cgi", "hsm/calcready/p195.cgi"):
    ENGINE_PATCH[_f] = [(r"(?<=>)(\s*)(\(\s*-?\s*\\infty\s*,[^<()]*\)|\([^<()\\]*,\s*\\infty\s*\))(?=\s*<)", r"\1\\(\2\\)")]

def engine_img(src):
    imgs_dst = os.path.join(PUB, "img")
    m = re.match(r"^(?:https?://(?:www\.)?saab\.org)?/*(calculusgif|actuarialgif|mugif|forabgif)/([\w.-]+\.(?:gif|png|jpe?g))$", src.strip(), re.I)
    if not m: return None
    path = os.path.join(SAAB, m.group(1), m.group(2))
    if not os.path.isfile(path): return None
    os.makedirs(os.path.join(imgs_dst, m.group(1)), exist_ok=True)
    shutil.copyfile(path, os.path.join(imgs_dst, m.group(1), m.group(2)))
    return f"/banks/img/{m.group(1)}/{m.group(2)}"

def engine_items(specs, lib, item_id=lambda f: os.path.basename(f)[:-4]):
    """Run engine templates ("dir:from-to" specs) -> (BankItems, errors)."""
    img = engine_img
    rows = run_harness(["perl", "scripts/legacy/engine-harness.pl", "--json", "--seeds", str(ENGINE_SEEDS), *lib, *specs])
    rows = [r for r in rows if "No such file" not in (r.get("error") or "")]  # gaps in the numbering
    for r in rows:
        if r.get("error") or not r.get("finish_called"): r["error"] = r.get("error") or "no FinishProblem"; continue
        if r["file"] in ENGINE_DROP: r["error"] = "dropped: broken in the original"; continue
        if ENGINE_SKIP.get(r["file"], lambda _r: False)(r): r["skip"] = True; continue
        # The elementary series (2021–23) shares a few slips of English across many templates.
        for pat, rep in (ELEMENTARY_WORDING if r["file"].startswith("forab/allforabtest/") else ()) + tuple(ENGINE_PATCH.get(r["file"], ())) + ((EXAMC_HAT, EXAMC_BR, EXAMC_AND, EXAMC_MEAN) if r["file"].startswith("actuarial/examc/") else ()):
            fix = lambda s: re.sub(pat, rep, s) if isinstance(s, str) else s
            r["prompt"], r["solution"], r["correct_value"] = fix(r.get("prompt")), fix(r.get("solution")), fix(r.get("correct_value"))
            r["choices"] = [fix(c) for c in (r.get("choices") or [])]
        ch = ["" if c is None else str(c) for c in (r.get("choices") or [])]
        cl = str(r.get("correct_letter") or "?")
        li = "abcde".find(cl) if len(cl) == 1 else -1
        # DisplayABCDE = 0 and no real choices: the original asked for a typed
        # answer, but correct_letter stayed "a" while the value sits in any slot
        # (elementary geometry p21–22). Elsewhere DisplayABCDE = 0 still has choices.
        if r.get("DisplayABCDE") == 0 and sum(1 for c in ch if c.strip()) < 2 and str(r.get("correct_value") if r.get("correct_value") is not None else "").strip():
            r["gridin"] = 1
        if r.get("gridin") or li < 0 or li >= len(ch):
            r["answer"], r["distractors"] = str(r.get("correct_value") or ""), [c for c in ch if c != r.get("correct_value")]
        else:
            r["answer"], r["distractors"] = ch[li], ch[:li] + ch[li+1:]
        r["question"] = r.get("prompt") or ""
    by, errors = item_variants([r for r in rows if not r.get("skip")], img)
    items = [{"id": item_id(f), "v": vs} for f, vs in sorted(by.items(), key=lambda kv: int(re.search(r"p(\d+)\.cgi$", kv[0]).group(1)))]
    return items, errors

# Parameter sets whose answer key is wrong in the original (the other sets of the template stay).
ENGINE_SKIP = {
    # "to the nearest half inch", answer n + 1, but the arrow is drawn at n + 5/8 + 1/16 when p = 5,
    # which is nearer n + 1/2 (found by tests/bankpics.test.ts: the redrawn ruler disagreed).
    "forab/allforabtest/measurement/p18.cgi": lambda r: any(int(m) % 8 == 5 for m in re.findall(r"ReadRulerNearestQuarter_(\d+)\.gif", r.get("prompt") or "")),
}
FORAB_LIB = ["--lib", "forab/mylibforab.cgi"]
# Wording fixed in every elementary template (question, choices, answer and solution). These
# templates are about whole numbers only, so "tenths" there always means the tens place.
BR = r"(?:\s|<br\s*/?>)*"
GAP, CLOCK = r"(?:\s|&nbsp;|<[^>]*>)*", r"[\d:]+(?:\s|&nbsp;)*[AP]\.M\."
ELEMENTARY_WORDING = (
    (r"stands\s+is\s+in", "is in"),
    (r"\btenths\b", "tens"),
    (r"Some,\s+also\s+will\s+ask:", "In other words:"),
    (r"How much time has pass\?" + BR, "How much time passes from "),
    (r"\?" + BR + r"\?", "?"),                                   # "...P.M.? ?"
    (r"(from" + GAP + CLOCK + GAP + "to" + GAP + CLOCK + r")\?(?=" + GAP + r"How long)", r"\1"),
    (r"hike," + GAP + "They" + GAP + "arrived" + GAP, "hike. They arrived at "),
    (r"(left" + GAP + "at" + GAP + CLOCK + r")\?", r"\1"),
    (r"\b1 hours\b", "1 hour"),
    (r"Find of all factors", "Find all the factors"),
    (r"in an ascending order", "in ascending order"),
    (r"(factor)\s*;", r"\1?"),
    (r"\bnineth\b", "ninth"),
    (r"Between the choices below", "Among the choices below"),
    (r"Eddie make square", "Eddie makes a square"),
    (r"(\d+ cm long)(?=" + BR + r"He\b)", r"\1."),
    (r"width of the pool", "width of the field"),
    (r"Do not put comma", "Do not put a comma"),
    (r"Do not put a commas", "Do not put a comma"),
    (r"^(\s*)find(?=\s*\\\[)", r"\1Find"),
    (r"\bKm\b", "km"),
    (GAP + r"The following time line could help you\.?", "<br>The time line below can help."),
)
def engine(only=None):
    for suite, kind, d, cap in ENGINE:
        if only and suite != only: continue
        items, errors = engine_items([f"{d}:1-{cap}"], FORAB_LIB if suite == "elementary" else [])
        os.makedirs(os.path.join(OUT, suite), exist_ok=True)
        write(f"{suite}/{kind}", items if suite == "elementary" else typed_math(items, "symbols"), errors)
    if only in (None, "elementary"): forab()

def forab():
    """forab.cgi's "Any Kind" (386) and "Test1" (282) folders are copies of the
    topic templates made by forabtoanykind / forabtotest1 (p1..pN in copy
    order); a few copies were edited afterwards. Each entry becomes a reference
    to the identical topic template, and only the edited ones are run, into
    elementary/forabextra. data/banks/elementary/forabindex.json:
    {"anykind": [["multiplication", "p3"], ["forabextra", "anykind-p41"], ...], "test1": [...]}"""
    base = os.path.join(SAAB, "forab", "allforabtest")
    key = lambda f: hashlib.md5(re.sub(rb"\s+", b"", open(f, "rb").read())).hexdigest()
    num = lambda f: int(re.search(r"p(\d+)\.cgi$", f).group(1))
    pfiles = lambda d: sorted((f for f in glob.glob(os.path.join(d, "p*.cgi")) if re.search(r"/p\d+\.cgi$", f)), key=num)
    topics = {}
    for suite, kind, d, cap in ENGINE:
        if suite != "elementary": continue
        for f in pfiles(os.path.join(SAAB, d)):
            if num(f) <= cap: topics.setdefault(key(f), (kind, f"p{num(f)}"))
    index, extra = {}, []
    for kind in ("anykind", "test1"):
        index[kind] = []
        for f in pfiles(os.path.join(base, kind)):
            ref = topics.get(key(f))
            if ref: index[kind].append(list(ref))
            else: index[kind].append(["forabextra", f"{kind}-p{num(f)}"]); extra.append(f"forab/allforabtest/{kind}:{num(f)}")
    items, errors = engine_items(extra, FORAB_LIB, item_id=lambda f: f"{f.split('/')[-2]}-{os.path.basename(f)[:-4]}")
    write("elementary/forabextra", items, errors)
    kept = {it["id"] for it in json.load(open(os.path.join(OUT, "elementary", "forabextra.json")))}
    for kind in index:  # drop references to templates that did not survive the import
        index[kind] = [r for r in index[kind] if r[0] != "forabextra" or r[1] in kept]
    with open(os.path.join(OUT, "elementary", "forabindex.json"), "w") as fh: json.dump(index, fh)
    print(f"forab: anykind {len(index['anykind'])}, test1 {len(index['test1'])} entries; {len(extra)} edited copies run")

BANKS = {"mathcounts": mathcounts, "mathcounts157": mathcounts157, "moe": moe,
         "calculus": lambda: engine("calculus"), "actuarial": lambda: engine("actuarial"), "hsm": lambda: engine("hsm"),
         "elementary": lambda: engine("elementary")}
if __name__ == "__main__":
    for name in (sys.argv[1:] or BANKS):
        BANKS[name]()
