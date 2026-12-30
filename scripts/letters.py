"""
Cuts the floating letters for the room (components/room) out of the site's
title face, as plain outlines Three.js can extrude.

    pip install fonttools
    python3 scripts/letters.py

Only needed when a word changes. Writes components/room/letters.json:
{ letter: { w: advance, shapes: [{ outline: [[x, y]...], holes: [[[x, y]...]] }] } },
one unit to the cap height.
"""
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

WORDS = "WORK LAB ABOUT"
STEPS = 5

font = instantiateVariableFont(TTFont("fonts/BricolageGrotesque-Variable.ttf"), {"opsz": 96, "wght": 800, "wdth": 100}, overlap=3)
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
cap = font["OS/2"].sCapHeight


def contours(name):
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, now = [], []
    for op, pts in pen.value:
        if op == "moveTo":
            now = [pts[0]]
        elif op == "lineTo":
            now.append(pts[0])
        elif op == "qCurveTo":
            pts = list(pts)
            # Between two off-curve points there is a point on the curve halfway.
            while pts:
                c = pts.pop(0)
                end = pts.pop(0) if len(pts) == 1 else ((c[0] + pts[0][0]) / 2, (c[1] + pts[0][1]) / 2)
                a = now[-1]
                for i in range(1, STEPS + 1):
                    t = i / STEPS
                    now.append(tuple((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * end[k] for k in (0, 1)))
        elif op == "closePath":
            if now[0] == now[-1]:
                now.pop()
            out.append(now)
    return out


def area(p):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def inside(pt, poly):
    x, y, hit = pt[0], pt[1], False
    for a, b in zip(poly, poly[1:] + poly[:1]):
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            hit = not hit
    return hit


fit = lambda p: [[round(x / cap, 3), round(y / cap, 3)] for x, y in p]
out = {}
for ch in sorted(set(WORDS.replace(" ", ""))):
    name = cmap[ord(ch)]
    cs = contours(name)
    solid = [c for c in cs if area(c) < 0]  # TrueType: outsides run clockwise
    out[ch] = {
        "w": round(font["hmtx"][name][0] / cap, 3),
        "shapes": [{"outline": fit(o), "holes": [fit(h) for h in cs if area(h) > 0 and inside(h[0], o)]} for o in solid],
    }
json.dump(out, open("components/room/letters.json", "w"), separators=(",", ":"))
print({k: (v["w"], [(len(s["outline"]), len(s["holes"])) for s in v["shapes"]]) for k, v in out.items()})
