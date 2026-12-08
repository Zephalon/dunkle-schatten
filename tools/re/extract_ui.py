"""Extract Karsten, the mouse cursors, the panel bar and its icons.

Reads the resource tables of PLAY00, CMBMOU and PANELS (see resources.py) and
writes one sprite sheet per file plus `images/ui.json`. A frame's `i` is its
resource number in the original file, so code can refer to cels the way the
game does (Karsten's frame = base + direction * 7 + step).

    .venv/bin/python tools/re/extract_ui.py
"""

from __future__ import annotations

import json
from pathlib import Path

from png import png
from resources import decode_image, load_table, shared_palette

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "assets" / "extracted" / "images"
COLUMNS = 8
GAP = 1
#: sheet name -> (file, resource numbers that are not sprites of the sheet)
SHEETS = {
    "player": ("PLAY00.DAT", {0}),  # 0 = palette
    "cursors": ("CMBMOU.DAT", {0}),  # 0 = palette
    "icons": ("PANELS.DAT", {0, 1}),  # 0 = panel bar, 1 = palette
}
PANEL_RESOURCE = 0


def pack(images: dict[int, dict], path: Path, pal: bytes) -> dict:
    """Grid sheet with transparent background; colour 0 of blitted cels stays transparent."""
    cell_w = max(im["w"] for im in images.values()) + GAP
    cell_h = max(im["h"] for im in images.values()) + GAP
    rows = (len(images) + COLUMNS - 1) // COLUMNS
    sheet_w, sheet_h = COLUMNS * cell_w, rows * cell_h
    pix = bytearray(sheet_w * sheet_h)
    hole = bytearray(b"\x01" * (sheet_w * sheet_h))
    frames = []
    for slot, (number, im) in enumerate(sorted(images.items())):
        ox, oy = (slot % COLUMNS) * cell_w, (slot // COLUMNS) * cell_h
        for y in range(im["h"]):
            for x in range(im["w"]):
                p = im["pix"][y * im["w"] + x]
                if p or im["mode"] == 0:
                    pix[(oy + y) * sheet_w + ox + x] = p
                    hole[(oy + y) * sheet_w + ox + x] = 0
        frames.append({"i": number, "x": ox, "y": oy, "w": im["w"], "h": im["h"]})
    png(path, pix, sheet_w, sheet_h, pal, hole, rgba=True)
    return {"file": path.name, "w": sheet_w, "h": sheet_h, "frames": frames}


def main() -> None:
    pal = bytes(shared_palette())
    ui: dict = {}
    for name, (file, skip) in SHEETS.items():
        data, offsets = load_table(file)
        images = {}
        for number in range(len(offsets) - 1):
            if number in skip:
                continue
            im = decode_image(data, offsets[number], offsets[number + 1] - offsets[number])
            if im:
                images[number] = im
        ui[name] = pack(images, OUT / f"{Path(file).stem.lower()}.png", pal)
        sizes = sorted({(im["w"], im["h"]) for im in images.values()})
        print(f"{file}: {len(images)} of {len(offsets) - 1 - len(skip)} sprites, sizes {sizes[:6]}")

    data, offsets = load_table("PANELS.DAT")
    bar = decode_image(data, offsets[PANEL_RESOURCE], offsets[PANEL_RESOURCE + 1] - offsets[PANEL_RESOURCE])
    png(OUT / "panel.png", bar["pix"], bar["w"], bar["h"], pal)
    ui["panel"] = {"file": "panel.png", "w": bar["w"], "h": bar["h"]}
    (OUT / "ui.json").write_text(json.dumps(ui, indent=1))


if __name__ == "__main__":
    main()
