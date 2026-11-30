#!/usr/bin/env python3
"""
Turn a stage photograph into an Off the Record portrait plate.

The plate is what the artist page and the gallery both use: the figure
mirrored so it leans into the page, drained to black and white, and
lifted off its background by an alpha matte derived from the picture's
own luminance rather than by a drawn mask. On a near-black page the
figure then reads as emerging from the dark instead of sitting in a
rectangle.

    python3 build/portrait_plate.py <source.jpg> <slug> [black_pt] [gamma]

The levels are per picture, because the two things that matter (how
dark the stage behind the artist is, and how much of the face is in
shadow) change with every photograph. Composite the result over the
page colour and look at it before shipping.

writes  images/off-the-record/<slug>.webp        (the plate, with alpha)
        images/off-the-record/<slug>-plate.webp  (square crop for the gallery)

Only use a source you have the right to publish. Every plate's licence
and author are recorded in data/off-the-record/<slug>.json, and the page
prints them.
"""

import sys
import pathlib
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

# Measured off the source, not guessed: the stage background sits at
# luminance 19-63 and the lit figure at 125-200, but a stage face is
# half in shadow, so a high black point removes the background and the
# face with it. These numbers were picked by compositing candidates
# over the page's own colour and looking: the background goes, the face
# stays, and the little that survives around the figure reads as the
# stage haze it actually is. GAMMA does the real work, lifting the
# midtones back after the crush.
BLACK_PT, WHITE_PT = 36, 230
GAMMA = 0.68          # < 1 lifts the midtones, which is where the face is
CONTRAST = 0.95
EDGE_IN = 12          # alpha reaches full this far above the black point
MAX_W = 1600          # the plate never ships larger than it is shown
FOOT_FADE = 0.16      # the figure dissolves into the foot of the page


def build(src: pathlib.Path, slug: str, black_pt=BLACK_PT, gamma=GAMMA) -> None:
    out_dir = pathlib.Path("images/off-the-record")
    out_dir.mkdir(parents=True, exist_ok=True)

    img = Image.open(src).convert("RGB")
    img = ImageOps.mirror(img)                     # lean into the page

    if img.width > MAX_W:
        h = round(img.height * MAX_W / img.width)
        img = img.resize((MAX_W, h), Image.LANCZOS)

    grey = ImageOps.grayscale(img)

    # Levels: black point onto the background, white point onto the
    # brightest cloth, then a touch of contrast.
    scale = 255.0 / (WHITE_PT - black_pt)
    grey = grey.point(lambda v: 0 if v <= black_pt
                      else min(255, int((v - black_pt) * scale)))
    grey = grey.point(lambda v: int(255 * ((v / 255) ** gamma)))
    grey = ImageEnhance.Contrast(grey).enhance(CONTRAST)

    # What survived the crush is the figure, so the matte comes straight
    # off it. Blurring first keeps the edge from stair-stepping.
    soft = grey.filter(ImageFilter.GaussianBlur(1.1))
    alpha = soft.point(lambda v: 255 if v >= EDGE_IN else int(255 * v / EDGE_IN))
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.7))

    # Let the foot of the figure fall away into the page.
    w, h = alpha.size
    fade_from = int(h * (1 - FOOT_FADE))
    px = alpha.load()
    for y in range(fade_from, h):
        k = 1 - (y - fade_from) / (h - fade_from)
        for x in range(w):
            px[x, y] = int(px[x, y] * k)

    plate = Image.merge("RGBA", (grey, grey, grey, alpha))
    plate.save(out_dir / f"{slug}.webp", "WEBP", quality=88, method=6)

    # A square crop for the gallery wall, taken high so the face is in it.
    side = min(plate.width, plate.height)
    top = int(plate.height * 0.03)
    left = (plate.width - side) // 2
    square = plate.crop((left, top, left + side, min(top + side, plate.height)))
    square = square.resize((760, 760), Image.LANCZOS)
    square.save(out_dir / f"{slug}-plate.webp", "WEBP", quality=88, method=6)

    for f in (f"{slug}.webp", f"{slug}-plate.webp"):
        q = out_dir / f
        print(f"{q}  {Image.open(q).size}  {q.stat().st_size // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) not in (3, 4, 5):
        sys.exit(__doc__)
    build(
        pathlib.Path(sys.argv[1]),
        sys.argv[2],
        int(sys.argv[3]) if len(sys.argv) > 3 else BLACK_PT,
        float(sys.argv[4]) if len(sys.argv) > 4 else GAMMA,
    )
