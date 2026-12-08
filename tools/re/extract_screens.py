"""Full-screen pictures of the intro (INTROS.DAT) and the credits (EXTROS.DAT).

    .venv/bin/python tools/re/extract_screens.py

Both files are resource tables like PLAY00.DAT (offsets, a zero, sizes), but
not compressed as a whole: each picture is a RIB of its own, 320x200 raw
palette indices behind a header of width and height, and the resource behind
it is its palette (first colour, count, 6-bit RGB). Writes images/screens/.

Resource 12 of INTROS.DAT is the second logo as the intro animates it
(f_03b5_0003 of XP00): two tables. The first holds a palette and the logo cut
into columns of one pixel; the second eight masks of 320x200. A mask says for
every screen column where the logo's column is drawn and how high: from its
first set pixel down as far as set pixels go (f_03b5_04ae). Written as
logo.png and, per frame and screen column, [top, height] in screens.json.
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

from png import png
from rib_codec import RIB_MAGIC, decompress_rib

ROOT = Path(__file__).resolve().parents[2]
RESOURCE = ROOT / "original" / "RESOURCE"
OUT = ROOT / "public" / "assets" / "extracted" / "images" / "screens"
W, H = 320, 200
PICTURE_HEADER = struct.pack("<HH", W, H)


def resources(data: bytes) -> list[bytes]:
    words = struct.unpack_from("<I", data)[0] // 4
    count = (words - 1) // 2
    table = struct.unpack_from(f"<{words}I", data)
    return [data[offset : offset + size] for offset, size in zip(table[:count], table[count + 1 :])]


def palette(resource: bytes) -> bytes:
    first, count = resource[0], resource[1] or 256
    pal = bytearray(256 * 3)
    pal[first * 3 : (first + count) * 3] = bytes(min(v, 63) << 2 for v in resource[2 : 2 + count * 3])
    return bytes(pal)


LOGO_RESOURCE = 12


def logo_effect(parts: list[bytes]) -> tuple[dict, bytes, bytes]:
    """Geometry of the animated logo, its pixels (row by row) and its palette."""
    columns_table, masks_table = (resources(table) for table in resources(decompress_rib(parts[LOGO_RESOURCE])))
    columns = columns_table[1:]
    width = len(columns)
    (column_w, height), = {struct.unpack_from("<HH", c) for c in columns}
    assert column_w == 1
    pixels = bytes(columns[x][4 + y] for y in range(height) for x in range(width))
    frames = []
    for mask in masks_table:
        plain = decompress_rib(mask)
        assert plain[:4] == PICTURE_HEADER
        spans = []
        for x in range(W):
            column = plain[4 + x :: W]
            top = next((y for y, p in enumerate(column) if p), H)
            run = next((y for y, p in enumerate(column[top:]) if not p), H - top)
            spans.append([top, run])
        frames.append(spans)
    # The logo stands centred: its first column on screen column (320 - width) / 2.
    return {"file": "logo.png", "w": width, "h": height, "x": (W - width) >> 1, "frames": frames}, pixels, palette(columns_table[0])


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    logo, logo_pixels, logo_palette = logo_effect(resources((RESOURCE / "INTROS.DAT").read_bytes()))
    png(OUT / logo["file"], logo_pixels, logo["w"], logo["h"], logo_palette)
    index["logo"] = logo
    for name in ("INTROS", "EXTROS"):
        parts = resources((RESOURCE / f"{name}.DAT").read_bytes())
        for number, part in enumerate(parts):
            if not part.startswith(RIB_MAGIC):
                continue
            plain = decompress_rib(part)
            if plain[:4] != PICTURE_HEADER or len(plain) != 4 + W * H:
                continue
            file = f"{name.lower()}-{number}.png"
            # RGB of every palette entry, for effects that work on the palette (fades).
            png(OUT / file, plain[4:], W, H, palette(parts[number + 1]))
            index.setdefault(name.lower(), []).append({"resource": number, "file": file})
    (OUT / "screens.json").write_text(json.dumps(index, separators=(",", ":")))
    print("screens:", {k: [p["resource"] for p in v] for k, v in index.items() if k != "logo"}, "logo", logo["w"], "x", logo["h"], len(logo["frames"]), "frames")


if __name__ == "__main__":
    main()
