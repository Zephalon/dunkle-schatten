"""Minimal PNG writer for indexed pixel buffers (no third-party dependency)."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path


def png(path, idx, w, h, pal, hole=None, *, rgba=False):
    """RGB PNG. `rgba=True` keeps `hole` pixels transparent (UI sprites).

    Room backgrounds pass `hole` without `rgba`: those cells are the unfilled
    map and must stay black, not see-through.
    """
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            i = y * w + x
            if hole is not None and hole[i]:
                raw += b"\x00\x00\x00\x00" if rgba else b"\x00\x00\x00"
                continue
            p = idx[i]
            o = p * 3
            rgb = bytes((pal[o], pal[o + 1], pal[o + 2]))
            raw += rgb + b"\xff" if rgba else rgb

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    out = b"\x89PNG\r\n\x1a\n"
    out += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6 if rgba else 2, 0, 0, 0))
    out += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    out += chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_bytes(out)
