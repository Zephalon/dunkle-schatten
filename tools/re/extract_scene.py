"""Render every room from the layer and resource tables in its graphics trailer.

Unlike extract_rooms.py this does not search for sprites or tile maps: the
36-byte trailer of the RDV section names them all (see tools/docs/re/DATEN.md, "Raumbilder").

    resource 0        palette (RDV1.00, 128 colours, 6 bit); colours 128..255
                      come from the shared palette (resources.py)
    resource 1..n     object sprites, numbered as in the object records
    layer             20x8 tile map (1-based ids into the layer's own tile
                      pointer table) plus its objects

Output below public/assets/extracted/ (the composed picture, all layers with
the objects in their initial state, goes to tools/_debug/rooms/ for checking):
    scene/room-NN/layer-L.png     one layer, transparent where empty
    scene/room-NN/sprite-R.png    object sprite resource R
    scene/room-NN.json            sizes of the exported sprites

Needs Unicorn for the blit modes:  .venv/bin/python tools/re/extract_scene.py
"""

from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_logic import ACTOR_SIZE, LAYER, OBJECT, TRAILER
from png import png
from resources import apply_palette, decode_image, shared_palette
from rib_codec import decompress_rib, list_rib_chunks

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "original" / "RESOURCE" / "DSROOM.DAT"
OUT = ROOT / "public" / "assets" / "extracted"
PREVIEW = ROOT / "tools" / "_debug" / "rooms"

VISIBLE = 1
SHARED_PALETTE = shared_palette()
ROOM_CHUNKS = 29


def object_fields(gfx: bytes, at: int) -> tuple[int, int, int, int, int]:
    """Flags, position, first sprite resource and frame count of an object record."""
    (_kind, _rt, flags, _anchor, x, y, _sheet, _frame, first, _b, _sx, _sy, _mode, _oid, _delay, frames,
     _timer) = OBJECT.unpack_from(gfx, at)
    return flags, x, y, first, frames


class Canvas:
    """Indexed image with a coverage mask (uncovered pixels stay transparent)."""

    def __init__(self, w: int, h: int) -> None:
        self.w, self.h = w, h
        self.pix = bytearray(w * h)
        self.hole = bytearray(b"\x01" * (w * h))

    def stamp(self, sprite: dict, x0: int, y0: int) -> None:
        for y in range(sprite["h"]):
            ty = y0 + y
            if not 0 <= ty < self.h:
                continue
            for x in range(sprite["w"]):
                tx = x0 + x
                p = sprite["pix"][y * sprite["w"] + x]
                # Blitted sprites treat colour 0 as transparent, raw rectangles are solid.
                if 0 <= tx < self.w and (p or sprite["mode"] == 0):
                    self.pix[ty * self.w + tx] = p
                    self.hole[ty * self.w + tx] = 0

    def save(self, path: Path, pal: bytes, *, rgba: bool) -> None:
        png(path, self.pix, self.w, self.h, pal, self.hole, rgba=rgba)


def render_room(index: int, gfx: bytes) -> dict:
    (w, h, tile_w, tile_h, cols, rows, n_layers, n_actors, _u10, n_resources,
     actors_at, layers_at, resources_at, _p20) = TRAILER.unpack(gfx[-TRAILER.size :])
    resources = struct.unpack_from(f"<{n_resources}I", gfx, resources_at)
    # Room colours 0..127 over the shared upper half (figures use 128..159).
    pal = bytearray(SHARED_PALETTE)
    apply_palette(pal, gfx, resources[0])
    pal = bytes(pal)
    name = f"room-{index:02d}"
    scene_dir = OUT / "scene" / name
    full = Canvas(w, h)
    report = {"room": index, "layers": n_layers, "badTiles": 0, "sprites": {}}

    def export_sprite(res: int) -> dict | None:
        """Writes resource `res` once. Returns the decoded sprite the first time."""
        if res in report["sprites"] or not 0 < res < n_resources:
            return None
        sprite = decode_image(gfx, resources[res])
        if sprite is None:
            return None
        canvas = Canvas(sprite["w"], sprite["h"])
        canvas.stamp(sprite, 0, 0)
        canvas.save(scene_dir / f"sprite-{res}.png", pal, rgba=True)
        report["sprites"][res] = {"w": sprite["w"], "h": sprite["h"]}
        return sprite

    for li in range(n_layers):
        _u0, n_objects, tilemap_at, tiles_at, objects_at, _list = LAYER.unpack_from(gfx, layers_at + li * LAYER.size)
        layer = Canvas(w, h)
        tile_cache: dict[int, dict | None] = {}
        # A layer without a tile map only carries objects.
        tilemap = gfx[tilemap_at : tilemap_at + cols * rows] if tilemap_at else b""
        for cell, tile_id in enumerate(tilemap):
            if tile_id == 0:
                continue
            if tile_id not in tile_cache:
                tile_cache[tile_id] = decode_image(gfx, struct.unpack_from("<I", gfx, tiles_at + 4 * (tile_id - 1))[0])
            tile = tile_cache[tile_id]
            if tile is None:
                report["badTiles"] += 1
                continue
            for canvas in (layer, full):
                canvas.stamp(tile, (cell % cols) * tile_w, (cell // cols) * tile_h)
        layer.save(scene_dir / f"layer-{li}.png", pal, rgba=True)

        for oi in range(n_objects):
            flags, x, y, first, frames = object_fields(gfx, objects_at + oi * OBJECT.size)
            for res in range(first, first + max(frames, 1)):
                sprite = export_sprite(res)
                # The composed picture shows objects that start out visible, first frame.
                if sprite and res == first and flags & VISIBLE:
                    full.stamp(sprite, x, y)

    # Walking figures: their walk frames and the standing frame behind them.
    for ai in range(n_actors):
        *_, first, frames = object_fields(gfx, actors_at + ai * ACTOR_SIZE)
        for res in range(first, first + frames + 1):
            export_sprite(res)

    # The composed picture is only for looking at: it shows whether layers and objects fit together.
    PREVIEW.mkdir(parents=True, exist_ok=True)
    full.save(PREVIEW / f"{name}.png", pal, rgba=False)
    report["holes"] = sum(full.hole)
    (OUT / "scene" / f"{name}.json").write_text(json.dumps(report["sprites"], indent=1))
    return report


def main() -> None:
    ds = SRC.read_bytes()
    for index, ch in enumerate(list_rib_chunks(ds)[:ROOM_CHUNKS]):
        room = decompress_rib(ds[ch["rib"] : ch["end"]])
        head = struct.unpack_from("<13I", room)
        gfx = room[head[5] : head[5] + head[12]]
        if not gfx.startswith(b"RDV1.00"):
            print(f"chunk {index:02d}: no graphics")
            continue
        r = render_room(index, gfx)
        print(f"chunk {index:02d}: {r['layers']} layers, {len(r['sprites'])} object sprites, "
              f"{r['badTiles']} undecodable tiles, {r['holes']} uncovered pixels")


if __name__ == "__main__":
    main()
