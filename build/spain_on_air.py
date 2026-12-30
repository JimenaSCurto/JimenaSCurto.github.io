"""Spain on Air (España en antena): the page's data.

    python3 build/spain_on_air.py path/to/edition.json

Reads the frozen export of the speeches analysis (edition.json, 84 speeches
to 2025), adds the later ones kept in raw/spain-on-air/later.json, and writes

    data/spain/spain-on-air.json          each speech's details, farewell and quoted
                                          passages, and how often it uses each word

The full texts never leave this script: most of them are not ours to
republish, so both inputs stay out of the repo and the page links to the
sources. The passages are the sentences around the quotations written in
js/spain-on-air.js, and the phrases counted are the ones that file compares,
so run this again after changing a quotation there.

The cover is drawn by build/spain_on_air_cover.py, from the file this writes.
"""
from collections import Counter
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
KEEP = ["year", "speaker", "words", "source", "source_url", "transcript_url",
        "occasion", "recording", "ending", "flags", "passages"]

if len(sys.argv) != 2:
    sys.exit(__doc__)
edition = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
speeches = edition["s"]
assert len(speeches) == 84 and sum(s["words"] for s in speeches) == 195273

# Later speeches: words and farewell are measured the way the analysis did.
for s in json.loads((ROOT / "raw/spain-on-air/later.json").read_text(encoding="utf-8")):
    found = list(re.finditer(r"[^\W\d_]+", s["text"]))
    s["words"] = len(found)
    s["ending"] = s["text"][found[-60].start():].replace("\n", " ")
    speeches.append(s)
FIRST, LAST = speeches[0]["year"], speeches[-1]["year"]

# ── What the page may show of each text ───────────────────────────────
SIDE = 18                   # words kept on either side of a quotation, at most
script = (ROOT / "js/spain-on-air.js").read_text(encoding="utf-8")
quoted = {(int(y), json.loads(f'"{q}"')) for y, q in re.findall(r'\[(\d{4}), "((?:[^"\\]|\\.)*)"', script)}
phrases = sorted({w.lower() for pair in re.findall(r"\bw: (\[[^\]]+\])", script) for w in json.loads(pair) if " " in w})
BREAK = re.compile(r"(?<=[.!?…])\s+|\n+")


def passages(text, quotes):
    """The sentence around each quotation, trimmed to SIDE words each way.
    A quotation from the farewell is already shown there."""
    spans = []
    farewell = list(re.finditer(r"[^\W\d_]+", text))[-60].start()
    for q in quotes:
        i = text.index(q)
        if i >= farewell:
            continue
        j = i + len(q)
        a = max([m.end() for m in BREAK.finditer(text) if m.end() <= i], default=0)
        b = min([m.start() for m in BREAK.finditer(text) if m.start() >= j], default=len(text))
        before, after = list(re.finditer(r"\S+", text[a:i])), list(re.finditer(r"\S+", text[j:b]))
        if len(before) > SIDE:
            a += before[-SIDE].start()
        if len(after) > SIDE:
            b = j + after[SIDE - 1].end()
        spans.append([a, b])
    joined = []
    for a, b in sorted(spans):
        if joined and a <= joined[-1][1]:
            joined[-1][1] = max(b, joined[-1][1])
        else:
            joined.append([a, b])
    whole = lambda k: k == 0 or k == len(text) or BREAK.match(text, k) or BREAK.search(text, max(0, k - 3), k)
    return [("" if whole(a) else "… ") + " ".join(text[a:b].split()) + ("" if whole(b) else " …") for a, b in joined]


uses = {}                   # word or phrase -> [speech, count, speech, count, ...]
for n, s in enumerate(speeches):
    s["passages"] = passages(s["text"], [q for y, q in quoted if y == s["year"]])
    low = s["text"].lower()
    found = Counter(re.findall(r"[^\W_]+", low))
    for p in phrases:
        found[p] = len(re.findall(r"(?<![^\W_])" + r"\s+".join(map(re.escape, p.split())) + r"(?![^\W_])", low))
    for w, c in found.items():
        if c:
            uses.setdefault(w, []).extend([n, c])

out = {
    "speeches": [{k: s[k] for k in KEEP} for s in speeches],
    "readings": [[y, w, label] for y, w, _, label, _ in edition["notes"]],
    "explicit": edition["explicit"].split(),
    "phrases": phrases,
    "uses": dict(sorted(uses.items())),
}
(ROOT / "data/spain/spain-on-air.json").write_text(
    json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
