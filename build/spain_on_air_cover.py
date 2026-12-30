"""Draw the cover of Spain on Air.

    pip install fonttools brotli
    python3 build/spain_on_air_cover.py

Reads data/spain/spain-on-air.json and writes images/02-spain-on-air-cover.svg:
"patria" once per decade on a red field, each as tall as the number of times it
was said in that decade's speeches. Together they make a Christmas tree: the
words are green, a string of lights winds around them, a star stands on the
tallest. The lights twinkle, unless the reader asks for less motion. The left stays empty for the card's words;
the right is empty because no speech has said it since 2007.
The word is drawn as an outline, because an image cannot load the site's font.
"""
from collections import Counter
from io import BytesIO
from pathlib import Path
import json
import math

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
RED, YELLOW, CREAM, DARK, GREEN = "#8A1020", "#F6BE00", "#FFF8E6", "#2B050B", "#2FA35B"
W, H = 1600, 552                      # the lying card's 2.9 : 1
LEFT, BASE, TOP, GAP = 680, 418, 80, 10   # first decade, foot and top of the words, space between them

data = json.loads((ROOT / "data/spain/spain-on-air.json").read_text(encoding="utf-8"))
years = [s["year"] for s in data["speeches"]]
flat = data["uses"]["patria"]
said = Counter()
for i in range(0, len(flat), 2):
    said[years[flat[i]] // 10 * 10] += flat[i + 1]
assert sum(said.values()) == 271 and max(years) == 2026

FONT = (ROOT / "assets/fonts/anybody-latin.woff2").read_bytes()


def word(width):
    """The word's outline and bounds at one width of the variable font."""
    font = instantiateVariableFont(TTFont(BytesIO(FONT)), {"wght": 900, "wdth": width})
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()

    def draw(pen):
        x = 0
        for ch in "patria":
            glyphs[cmap[ord(ch)]].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
            x += glyphs[cmap[ord(ch)]].width
    bounds, path = BoundsPen(glyphs), SVGPathPen(glyphs, ntos=lambda v: f"{v:.0f}")
    draw(bounds)
    draw(path)
    return path.getCommands(), bounds.bounds


step = (W - LEFT) / 10
words, corners = [], []
for decade, n in sorted(said.items()):
    tall, thick = (BASE - TOP) * n / max(said.values()), step - GAP
    d, (x0, y0, x1, y1) = word(max(50, min(150, round(50 + (tall / thick - 1.6) * 28))))
    sx, sy = tall / (x1 - x0), thick / (y1 - y0)
    left = LEFT + (decade - 1930) / 10 * step
    words.append(f'<path transform="translate({left - y0 * sy:.1f} {BASE + x0 * sx:.1f}) rotate(-90) scale({sx:.4f} {sy:.4f})" d="{d}"/>')
    corners.append((left, left + thick, BASE - tall))

# The string winds down the tree. The outline of the words gives its width at
# every height; the half of each turn that faces us crosses in front of the
# words, the other half is drawn behind them and dimmer.
peak = min(range(len(corners)), key=lambda i: corners[i][2])
star_x, star_y = sum(corners[peak][:2]) / 2, corners[peak][2] - 36
TURNS, FIRST_Y, LAST_Y = 4, corners[peak][2] + 12, BASE - 22


def edge(y, side):
    """Where the tree's outline is at height y: side -1 is left, 1 is right."""
    hooks = [(star_x + side * 16, corners[peak][2] - 14)]
    for a, b, top in (corners[peak::-1] if side < 0 else corners[peak:]):
        hooks.append(((a if side < 0 else b) + side * 10, top - (0 if top == corners[peak][2] else 8)))
    hooks.append((hooks[-1][0] + side * 26, BASE + 30))
    for (ax, ay), (bx, by) in zip(hooks, hooks[1:]):
        if y <= by:
            return ax + (bx - ax) * max(0, y - ay) / (by - ay)
    return hooks[-1][0]


line = []
for k in range(TURNS * 240 + 1):
    turn = 2 * math.pi * k / 240 - math.pi / 2
    y = FIRST_Y + (LAST_Y - FIRST_Y) * k / (TURNS * 240)
    lo, hi = edge(y, -1), edge(y, 1)
    line.append(((lo + hi) / 2 + (hi - lo) / 2 * math.sin(turn),
                 y + min(26, (hi - lo) * 0.13) * math.cos(turn), math.cos(turn) >= 0))
gap, gone, n = 27, 27, 0
wires, lights = {True: "", False: ""}, {True: "", False: ""}
for p, q in zip(line, line[1:]):
    wires[p[2]] += f"M{p[0]:.1f} {p[1]:.1f}L{q[0]:.1f} {q[1]:.1f}"
    gone += math.dist(p[:2], q[:2])
    if gone >= gap:
        gone, n = 0, n + 1
        lights[p[2]] += (f'<g class="b{n % 3}"><circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="16" fill="url(#g)"/>'
                         f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{4.8 if p[2] else 3.2}" fill="{(CREAM, YELLOW)[n % 2]}"/></g>')
points = " ".join(f"{star_x + r * math.sin(math.pi * i / 5):.1f},{star_y - r * math.cos(math.pi * i / 5):.1f}"
                  for i in range(10) for r in [(27, 11.5)[i % 2]])
star = f'<circle cx="{star_x:.1f}" cy="{star_y:.1f}" r="54" fill="url(#g)"/><polygon points="{points}" fill="{YELLOW}"/>'
STYLE = ("@media (prefers-reduced-motion: no-preference){g[class]{animation:t 4.2s ease-in-out infinite}"
         "g.b1{animation-delay:-1.4s}g.b2{animation-delay:-2.8s}@keyframes t{0%,60%,100%{opacity:1}80%{opacity:.45}}}")
(ROOT / "images/02-spain-on-air-cover.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><style>{STYLE}</style>'
    f'<radialGradient id="g"><stop offset="0" stop-color="#FFD257" stop-opacity=".6"/><stop offset="1" stop-color="#FFD257" stop-opacity="0"/></radialGradient>'
    f'<rect width="{W}" height="{H}" fill="{RED}"/>'
    f'<g opacity=".45"><path d="{wires[False]}" stroke="{DARK}" stroke-width="2"/>{lights[False]}</g><g fill="{GREEN}">{"".join(words)}</g>'
    f'<path d="{wires[True]}" stroke="{DARK}" stroke-width="2.4" stroke-linecap="round"/>{lights[True]}{star}</svg>\n', encoding="utf-8")
