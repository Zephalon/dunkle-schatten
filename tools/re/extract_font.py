"""Extract the game's bitmap font (resource 15 of CMBMOU.DAT).

Layout: `u16 magic, u8 first char, u8 ?, u16 glyph count, u16 ?, u16 line
height`, then one 8-byte record per glyph: `u8 present, u8 cached colour,
u16 width, u16 height, u16 offset` (offset relative to the record table).
A glyph is a mode-1 image that stores two values: 1 for the ink and 0 for a
rim around it; pixels it does not store are holes. The game adds the text
colour c to the stored pixels before drawing (f_1601_13e7): the rim becomes c,
which is black for every text colour of the palette, the ink c + 1. It
advances by the glyph width plus a letter spacing. Both programs set it to -1
when they load the font (f_0590_000a of XP01, f_0072_0000 of XP00: `mov byte
es:[bx+5], 0xff`) and never change it: the rims of two neighbours share a column.

Writes images/font.png (white ink on transparent), images/font-rim.png (the
rim, black on transparent) and images/font.json (glyph rectangles keyed by
the Unicode character, CP437 decoded).

    .venv/bin/python tools/re/extract_font.py
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

from png import png
from resources import decode_image, load_table, recolour

OUT = Path(__file__).resolve().parents[2] / "public" / "assets" / "extracted" / "images"
FONT_FILE, FONT_RESOURCE = "CMBMOU.DAT", 15
HEADER = struct.Struct("<HBBHHH")
RECORD = struct.Struct("<BBHHH")
COLUMNS = 16
# Recoloured by one, a glyph decodes to 0 hole, RIM and INK.
RIM, INK = 1, 2
PALETTE = bytes([0, 0, 0, 0, 0, 0, 255, 255, 255]) + bytes(253 * 3)
# The letter spacing the programs set at start, a signed byte.
SPACING = -1


def main() -> None:
    data, offsets = load_table(FONT_FILE)
    font = data[offsets[FONT_RESOURCE] : offsets[FONT_RESOURCE + 1]]
    _magic, first, _u3, count, _u6, line_height = HEADER.unpack_from(font)
    table = HEADER.size
    glyphs = {}
    for i in range(count):
        present, _colour, w, h, off = RECORD.unpack_from(font, table + i * RECORD.size)
        image = decode_image(recolour(font, table + off, RIM), table + off) if present else None
        if image and (image["w"], image["h"]) == (w, h):
            glyphs[first + i] = image

    cell_w = max(g["w"] for g in glyphs.values())
    cell_h = max(g["h"] for g in glyphs.values())
    rows = (len(glyphs) + COLUMNS - 1) // COLUMNS
    sheet_w, sheet_h = COLUMNS * cell_w, rows * cell_h
    pix = bytearray(sheet_w * sheet_h)
    rects = {}
    for slot, (code, g) in enumerate(sorted(glyphs.items())):
        ox, oy = (slot % COLUMNS) * cell_w, (slot // COLUMNS) * cell_h
        for y in range(g["h"]):
            for x in range(g["w"]):
                pix[(oy + y) * sheet_w + ox + x] = g["pix"][y * g["w"] + x]
        rects[bytes([code]).decode("cp437")] = {"x": ox, "y": oy, "w": g["w"], "h": g["h"]}
    for file, value in (("font.png", INK), ("font-rim.png", RIM)):
        png(OUT / file, pix, sheet_w, sheet_h, PALETTE, bytes(p != value for p in pix), rgba=True)
    meta = {"file": "font.png", "rim": "font-rim.png", "w": sheet_w, "h": sheet_h, "lineHeight": line_height, "spacing": SPACING, "glyphs": rects}
    (OUT / "font.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    heights = sorted({g["h"] for g in glyphs.values()})
    print(f"font: {len(glyphs)} of {count} glyphs, line height {line_height}, glyph heights {heights}")
    print("".join(rects))


if __name__ == "__main__":
    main()
