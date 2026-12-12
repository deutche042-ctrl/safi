"""Turn a word into SVG path outlines with real text shaping.

The popup shows the product name next to the mark. Drawing it as text would
need Tajawal installed (or shipped as a webfont) in an extension page, so the
letters are outlined here instead: HarfBuzz shapes the run exactly as a browser
would (Arabic joining, lam-alef ligatures, marks positioned), and fontTools
turns each positioned glyph into a path.

Usage:
    wordmark.py <font.ttf> <text> <out.json> [--direction rtl|ltr]

The JSON holds {"width": <advance in font units>, "height": "ascent-descent",
"path": "<one SVG path, y already flipped>", "unitsPerEm": N}.
Needs: uharfbuzz, fonttools.
"""

from __future__ import annotations

import argparse
import json
import sys

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.misc.transform import Transform


def shape(font_path: str, text: str, direction: str):
    with open(font_path, "rb") as f:
        face = hb.Face(f.read())
    font = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    buf.direction = direction
    if direction == "rtl":
        buf.script = "Arab"
    hb.shape(font, buf)
    return face, buf


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("font")
    parser.add_argument("text")
    parser.add_argument("out")
    parser.add_argument("--direction", default=None)
    args = parser.parse_args()

    face, buf = shape(args.font, args.text, args.direction or "ltr")
    tt = TTFont(args.font)
    glyphs = tt.getGlyphSet()
    order = tt.getGlyphOrder()
    upem = tt["head"].unitsPerEm
    ascender = tt["hhea"].ascent
    descender = tt["hhea"].descent

    parts: list[str] = []
    x = 0.0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(glyphs)
        # HarfBuzz y is up, SVG y is down: flip with a transform.
        tpen = TransformPen(pen, Transform(1, 0, 0, -1, x + pos.x_offset, pos.y_offset))
        glyphs[name].draw(tpen)
        d = pen.getCommands()
        if d:
            parts.append(d)
        x += pos.x_advance

    width = x
    payload = {
        "width": width,
        "height": ascender - descender,
        "ascent": ascender,
        "path": " ".join(parts),
        "unitsPerEm": upem,
        "direction": buf.direction,
    }
    with open(args.out, "w", encoding="utf8") as out:
        json.dump(payload, out, ensure_ascii=False)
    print(f"{args.out}: {payload['width']:.0f}x{payload['height']} units, direction {buf.direction}, {len(parts)} glyphs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
