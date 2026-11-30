#!/usr/bin/env python3
"""Draw public/og.png and the GitHub social preview.

The top-right heatmap spells 26. Lit cells use the viridis palette.
Dim cells keep the grid readable as a year of activity.

The type matches the site: Barlow Condensed for the title, IBM Plex Sans and
IBM Plex Mono for the rest. Put those .ttf files in one folder and point
THE_TAB_FONTS at it (free from Google Fonts).
"""

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUTS = [ROOT / "public" / "og.png", ROOT / ".github" / "assets" / "social-preview.png"]
W, H = 1280, 640
BG = (13, 17, 23)
TEXT = (230, 237, 243)
MUTED = (139, 148, 158)
LIME = (194, 230, 107)
LINE = (48, 54, 61)

LIT = [
    (122, 209, 81),
    (34, 168, 132),
    (217, 240, 163),
    (194, 230, 107),
    (42, 120, 142),
    (65, 68, 135),
    (68, 1, 84),
]
DIM = [(22, 27, 34), (27, 33, 42), (33, 38, 45), (26, 31, 39)]
BAR = [
    (68, 1, 84),
    (65, 68, 135),
    (42, 120, 142),
    (34, 168, 132),
    (122, 209, 81),
    (194, 230, 107),
    (217, 240, 163),
]

# 5x7 digits. 1 is a lit square.
TWO = [
    "11111",
    "00001",
    "00001",
    "11111",
    "10000",
    "10000",
    "11111",
]
SIX = [
    "11111",
    "10000",
    "10000",
    "11111",
    "10001",
    "10001",
    "11111",
]

FONTS = Path(os.environ.get("THE_TAB_FONTS", ROOT / "fonts"))
DISPLAY = str(FONTS / "BarlowCondensed-Bold.ttf")
FONT = str(FONTS / "IBMPlexSans-Bold.ttf")
FONT_MED = str(FONTS / "IBMPlexSans-Medium.ttf")
FONT_REG = str(FONTS / "IBMPlexSans-Regular.ttf")
MONO = str(FONTS / "IBMPlexMono-Medium.ttf")


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def draw_grid(draw: ImageDraw.ImageDraw, origin_x: int, origin_y: int) -> None:
    cell, gap = 18, 5
    cols, rows = 17, 11
    # Digits sit inside the field with a one-cell margin, and a gap between them.
    digits = [(1, 2, TWO), (8, 2, SIX)]
    lit_at = {}
    for ox, oy, pattern in digits:
        for row, bits in enumerate(pattern):
            for col, bit in enumerate(bits):
                if bit == "1":
                    lit_at[(ox + col, oy + row)] = True
    order = 0
    for row in range(rows):
        for col in range(cols):
            x = origin_x + col * (cell + gap)
            y = origin_y + row * (cell + gap)
            if (col, row) in lit_at:
                color = LIT[order % len(LIT)]
                order += 1
            else:
                color = DIM[(col * 3 + row) % len(DIM)]
            draw.rounded_rectangle((x, y, x + cell, y + cell), radius=3, fill=color)


def main() -> None:
    image = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(image)
    draw_grid(draw, 860, 64)

    draw.text((72, 56), "YOUR 2026 TAB", font=font(MONO, 16), fill=LIME)
    title = font(DISPLAY, 112)
    draw.text((72, 78), "’26", font=title, fill=LIME)
    mark = draw.textlength("’26", font=title)
    draw.text((72 + mark, 78), " — THE TAB", font=title, fill=TEXT)

    draw.text((72, 222), "Your year with AI, itemized.", font=font(FONT_MED, 30), fill=TEXT)
    draw.text((72, 272), "FINDING VALUE IN THE VOLUME.", font=font(MONO, 20), fill=LIME)
    body = font(FONT_REG, 22)
    draw.text((72, 322), "Runs entirely in your browser.", font=body, fill=MUTED)
    draw.text((72, 354), "Your exports never leave it.", font=body, fill=MUTED)

    draw.line((72, 430, W - 72, 430), fill=LINE, width=1)
    questions = [
        ("01", "Consumption", "How much did I use?"),
        ("02", "ROI on tokens", "What did I get back?"),
        ("03", "The right model", "Right tool for the job?"),
        ("04", "Output vs. outcome", "More output, same value?"),
    ]
    label = font(FONT, 18)
    small = font(FONT_REG, 16)
    for index, (num, name, detail) in enumerate(questions):
        x = 72 + index * 290
        draw.text((x, 452), num, font=label, fill=LIME)
        draw.text((x + 36, 452), name, font=label, fill=TEXT)
        draw.text((x, 482), detail, font=small, fill=MUTED)
    draw.line((72, 530, W - 72, 530), fill=LINE, width=1)

    draw.text((72, 558), "the-tab.christianwagar.workers.dev", font=font(MONO, 16), fill=MUTED)
    end = "IN THE BROWSER"
    end_font = font(MONO, 15)
    draw.text((W - 72 - draw.textlength(end, font=end_font), 558), end, font=end_font, fill=LIME)

    bar_h = 8
    slice_w = W / len(BAR)
    for index, color in enumerate(BAR):
        draw.rectangle((index * slice_w, H - bar_h, (index + 1) * slice_w, H), fill=color)

    for path in OUTS:
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, "PNG", optimize=True)
        print(path, image.size)


if __name__ == "__main__":
    main()
