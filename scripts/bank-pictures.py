#!/usr/bin/env python3
"""Read the unit-square pictures of the elementary bank (public/banks/img/forabgif) and write
which squares each one is made of, to data/bankpics.json. lib/bankpics.ts redraws those
pictures as SVG from that list, in place of the original GIFs.

    python3 scripts/bank-pictures.py          # needs Pillow

Only the families listed in GRID are read: coloured unit squares on a white page, some with an
outline of the same shape drawn beside them (which is not read: it is redrawn from the squares).
The script checks every picture against the bank: where a problem asks for the area or the
perimeter of the picture, the squares found must give the problem's own answer.
"""
import glob, json, os, re, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GIFS = os.path.join(ROOT, "public", "banks", "img", "forabgif")
OUT = os.path.join(ROOT, "data", "bankpics.json")
GRID = ["Cross_shaped", "Cross_shaped_Border", "Ushaped", "Ushaped_With_Border", "Tshaped", "Tshaped_With_Border", "Stairs_Shaped_"]
FAMILY = re.compile(r"^(%s)[\dx_]*\.gif$" % "|".join(sorted(GRID, key=len, reverse=True)))

WHITE, BLACK = (255, 255, 255), (0, 0, 0)

def runs(flags):
    """Start and end of every run of True in a list."""
    out, start = [], None
    for i, f in enumerate(list(flags) + [False]):
        if f and start is None: start = i
        if not f and start is not None: out.append((start, i - 1)); start = None
    return out

def cells(path):
    """Every square is one flat colour of its own, so each colour's bounding box is a square."""
    im = Image.open(path).convert("RGB"); w, h = im.size; px = im.load()
    grey = lambda p: abs(p[0] - p[1]) < 12 and abs(p[1] - p[2]) < 12
    boxes = {}
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p == WHITE or p == BLACK: continue
            b = boxes.get(p)
            boxes[p] = (x, y, x, y, 1) if b is None else (min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y), b[4] + 1)
    side = lambda b: (b[2] - b[0] + 1, b[3] - b[1] + 1)
    sure = [b for p, b in boxes.items() if b[4] >= 60 and not grey(p)]
    if not sure: raise ValueError("no coloured squares")
    size = sorted(side(b)[0] for b in sure)[len(sure) // 2]
    step = size + 2                                   # a 2-pixel black line between squares
    # A square may happen to be grey: it counts when it is a filled square of the same size.
    # (The thin grey lines of an outline twin are neither.)
    sq = [b for b in boxes.values() if abs(side(b)[0] - size) <= 3 and abs(side(b)[1] - size) <= 3 and b[4] >= 0.8 * side(b)[0] * side(b)[1]]
    x0, y0 = min(b[0] for b in sq), min(b[1] for b in sq)
    at = {(round((b[1] - y0) / step), round((b[0] - x0) / step)) for b in sq}
    if len(at) != len(sq): raise SystemExit(f"{path}: two squares in one place")
    nrow, ncol = max(r for r, _ in at) + 1, max(c for _, c in at) + 1
    return ["".join("1" if (r, c) in at else "0" for c in range(ncol)) for r in range(nrow)]

def area(rows): return sum(r.count("1") for r in rows)
def perimeter(rows):
    on = lambda r, c: 0 <= r < len(rows) and 0 <= c < len(rows[0]) and rows[r][c] == "1"
    return sum(1 for r in range(len(rows)) for c in range(len(rows[0])) if on(r, c) for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)) if not on(r + dr, c + dc))

def main():
    pics = {}
    for f in sorted(glob.glob(os.path.join(GIFS, "*.gif"))):
        name = os.path.basename(f); m = FAMILY.match(name)
        if not m: continue
        try: rows = cells(f)
        except ValueError:  # no coloured squares
            # A picture the original failed to draw (Cross_shaped_Border4x5.gif is an error
            # message): the same shape without its outline twin has the squares.
            twin = os.path.join(GIFS, re.sub(r"_(With_)?Border", "", name))
            if not os.path.exists(twin): print(f"skipped {name}: unreadable"); continue
            rows = cells(twin); print(f"{name}: unreadable, squares taken from {os.path.basename(twin)}")
        pics[name] = {"cells": rows, **({"outline": True} if "Border" in name else {})}
    # Check against the bank: the first picture of an area / perimeter question must give its answer.
    bad = checked = 0
    for it in json.load(open(os.path.join(ROOT, "data", "banks", "elementary", "geometry.json"))):
        for v in it["v"]:
            m = re.search(r"/banks/img/forabgif/([^\"]+\.gif)", v["q"]); a = re.sub(r"<[^>]+>|\\[()]|\s", "", str(v.get("a", "")))
            if not m or m.group(1) not in pics or not a.isdigit() or "small colored squares" not in v["q"]: continue
            rows = pics[m.group(1)]["cells"]
            want = area(rows) if "area" in v["q"] else perimeter(rows) if "perimeter" in v["q"] else None
            if want is None: continue
            checked += 1
            if want != int(a): bad += 1; print(f"MISMATCH {it['id']} {m.group(1)}: picture gives {want}, the answer is {a}\n  " + "\n  ".join(rows))
    with open(OUT, "w") as fh: json.dump(pics, fh, separators=(",", ":"), sort_keys=True); fh.write("\n")
    print(f"{len(pics)} pictures read, {checked} checked against the bank's answers, {bad} mismatches")
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
