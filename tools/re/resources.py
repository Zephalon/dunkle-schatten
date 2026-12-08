"""Resource tables of PLAY0x, PANELS and CMBMOU and the palette they add up to.

Each of these files is one RIB whose decompressed data starts with a directory
like the one of a room chunk: n u32 offsets, a zero, n u32 sizes. A resource is a palette (`u8 first index,
u8 count`, then 6-bit RGB) or an image (`u16 w, u16 h, u8 mode, 3 pad`, then
the blit stream; a raw image has only `u16 w, u16 h`).

The 256 colours of the game are assembled from these palettes (f_0590_0a1f
loads each at its own start index):

      0..127  current room   (resource 0 of the room graphics)
    128..159  figures        (PLAY00 resource 0; room figures use them too)
    160..191  panel          (PANELS resource 1)
    224..255  mouse cursor   (CMBMOU resource 0)

192..223 have no source in these files yet.
"""

from __future__ import annotations

import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blit_emu
from rib_codec import decompress_rib

RES = Path(__file__).resolve().parents[2] / "original" / "RESOURCE"
BLIT_ENTRY = {1: 0x01DF, 2: 0x0530}  # image mode -> blit routine in the graphics segment
IMAGE_HEADER = 8
#: (file, index of its palette resource)
PALETTE_SOURCES = (("PLAY00.DAT", 0), ("PANELS.DAT", 1), ("CMBMOU.DAT", 0))


def load_table(name: str) -> tuple[bytes, list[int]]:
    """Decompressed file and its resource offsets, with the end of the last one appended."""
    data = decompress_rib((RES / name).read_bytes())
    words = struct.unpack_from("<I", data)[0] // 4
    count = (words - 1) // 2
    table = struct.unpack_from(f"<{words}I", data)
    offsets, sizes = table[:count], table[count + 1 :]
    if table[count] != 0 or any(o + s != e for o, s, e in zip(offsets, sizes, [*offsets[1:], len(data)])):
        raise ValueError(f"{name}: resource directory does not add up")
    return data, [*offsets, len(data)]


def apply_palette(pal: bytearray, data: bytes, at: int) -> None:
    """Copies a palette resource into a 256-colour table (8-bit RGB)."""
    first, count = data[at], data[at + 1]
    for i in range(count * 3):
        pal[first * 3 + i] = min(data[at + 2 + i], 63) << 2


def shared_palette() -> bytearray:
    """Colours 128..255 as far as the resource files define them."""
    pal = bytearray(256 * 3)
    for name, index in PALETTE_SOURCES:
        data, offsets = load_table(name)
        apply_palette(pal, data, offsets[index])
    return pal


def recolour(data: bytes, at: int, delta: int) -> bytes:
    """Port of f_1601_128b: adds `delta` to every pixel an image stores.

    A mode-1 image stores runs of pixels and skips the rest; a stored 0 is
    not a hole. That is how the font works: f_1601_13e7 adds the text colour
    c to a glyph, which turns its stored zeros into c (black in the palette)
    and its ink 1 into c + 1. Returns the data with the image at `at` changed.
    """
    out = bytearray(data)
    w, h = struct.unpack_from("<HH", out, at)
    si = at + IMAGE_HEADER

    def run(count: int) -> None:
        nonlocal si
        for i in range(si, si + count):
            out[i] = (out[i] + delta) & 0xFF
        si += count

    if out[at + 4] == 0:
        run(w * h)
        return bytes(out)
    while True:
        op = out[si + 1]
        si += 2
        if op == 0x00:
            return bytes(out)
        if op == 0x04:  # a full row
            run(w)
        elif op in (0x06, 0x08):
            si += 1
            count = out[si]
            si += 1
            run(count)
        elif op == 0x0A:
            si += 1
            for _ in range(2):
                count = out[si]
                si += 1
                run(count)
        elif op == 0x0C:
            si += 2
            count = out[si]
            si += 1
            run(count)
        elif op == 0x0E:
            si += 1
            runs = out[si]
            si += 1
            for _ in range(runs):
                si += 1
                count = out[si]
                si += 1
                run(count)
        elif op != 0x02:
            raise ValueError(f"unknown image opcode {op:#x}")


def decode_image(data: bytes, at: int, size: int | None = None) -> dict | None:
    """One image resource as {"w", "h", "mode", "pix"}; None if it is not an image."""
    if at + 4 > len(data):
        return None
    w, h = struct.unpack_from("<HH", data, at)
    if not (0 < w <= 320 and 0 < h <= 200):
        return None
    if size == 4 + w * h:  # raw image without mode byte
        return {"w": w, "h": h, "mode": 0, "pix": data[at + 4 : at + 4 + w * h]}
    mode = data[at + 4]
    if mode == 0:
        pix = data[at + IMAGE_HEADER : at + IMAGE_HEADER + w * h]
    elif mode in BLIT_ENTRY:
        pix = blit_emu.blit(data, at + IMAGE_HEADER, w, h, entry=BLIT_ENTRY[mode])
    else:
        return None
    return {"w": w, "h": h, "mode": mode, "pix": pix} if len(pix) >= w * h else None
