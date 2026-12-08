"""RIB container payload codec from unpacked XP01 (load 0x1E050).

The loader reads an 8-byte header (``RIB\\0`` + uncompressed size) and expands
the rest in place, backwards. This is not the PRSC packing of the EXE files
(``tools/unpack_parsec.py``).

Verified against the real function under Unicorn for DIALOG.DAT and the first
EXTROS fullscreen image.
"""

from __future__ import annotations

import struct

RIB_MAGIC = b"RIB\x00"
# Real-mode normalises a buffer at offset 0 to segment-1:offset 0x10, so the
# decoder may consume up to 16 zero bytes before index 0, then stops when SI
# wraps (0xFFFF >= DI).
_PHANTOM = 16


def u32(buf: bytes, off: int) -> int:
    return struct.unpack_from("<I", buf, off)[0]


def decompress_payload(comp: bytes, unc_size: int) -> bytes:
    """Expand compressed bytes that follow a RIB header."""
    if unc_size == len(comp):
        return bytes(comp)
    if unc_size <= 0 or unc_size > 8_000_000:
        raise ValueError(f"absurd uncompressed size {unc_size}")

    buf = bytearray(unc_size)
    ncopy = min(len(comp), unc_size)
    buf[:ncopy] = comp[:ncopy]
    si = len(comp) - 1
    di = unc_size - 1

    def rd(i: int) -> int:
        if 0 <= i < unc_size:
            return buf[i]
        return 0

    while si >= -_PHANTOM and si < di:
        cmd = rd(si)
        si -= 1
        h = cmd >> 4
        low = cmd & 0xF

        if h >= 6:
            length = h - 2
            dist = ((low << 8) | rd(si)) + 2
            si -= 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(di + dist)
                di -= 1
        elif h == 5:
            dist = ((low << 8) | rd(si)) + 2
            si -= 1
            length = rd(si) + 0x0E
            si -= 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(di + dist)
                di -= 1
        elif cmd == 0x40:
            si -= 1
            length = rd(si) | (rd(si + 1) << 8)
            si -= 2
            si += 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(si)
                di -= 1
                si -= 1
        elif cmd == 0x41:
            si -= 1
            dist = rd(si) | (rd(si + 1) << 8)
            si -= 2
            length = rd(si) | (rd(si + 1) << 8)
            si -= 2
            si += 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(di + dist)
                di -= 1
        elif cmd == 0x42:
            si -= 1
            dist = rd(si) | (rd(si + 1) << 8)
            si -= 2
            length = rd(si + 1) + 0x11
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(di + dist)
                di -= 1
        elif h == 4:
            length = low + 1
            dist = (rd(si) << 8) | rd(si - 1)
            si -= 2
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(di + dist)
                di -= 1
        elif h == 3:
            length = ((low << 8) | rd(si)) + 0x11
            si -= 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(si)
                di -= 1
                si -= 1
        elif h == 2:
            length = low + 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = rd(si)
                di -= 1
                si -= 1
        elif h == 1:
            length = ((low << 8) | rd(si)) + 0x14
            si -= 1
            val = rd(si)
            si -= 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = val
                di -= 1
        else:
            length = low + 4
            val = rd(si)
            si -= 1
            for _ in range(length):
                if di < 0:
                    break
                buf[di] = val
                di -= 1

    return bytes(buf)


def decompress_rib(blob: bytes) -> bytes:
    """Find ``RIB\\0`` in ``blob`` and return the uncompressed payload."""
    base = blob.find(RIB_MAGIC)
    if base < 0 or base + 8 > len(blob):
        raise ValueError("RIB magic not found")
    unc = u32(blob, base + 4)
    return decompress_payload(blob[base + 8 :], unc)


def list_rib_chunks(data: bytes) -> list[dict]:
    """Chunks of an offset-table container: a RIB magic within 16 bytes behind a table slot."""
    if data.startswith(RIB_MAGIC):
        return [{"slots": [0], "rib": 0, "end": len(data)}]
    if len(data) < 4:
        return []
    first = u32(data, 0)
    if not (4 <= first < len(data) and first % 4 == 0):
        return []
    count = first // 4
    found: list[tuple[int, int]] = []
    for slot in range(count):
        off = u32(data, slot * 4)
        if off <= 0 or off >= len(data):
            continue
        rel = data.find(RIB_MAGIC, off, min(len(data), off + 20))
        if 0 <= rel - off <= 16:
            found.append((rel, slot))
    found.sort()
    chunks: list[dict] = []
    for rib, slot in found:
        if chunks and chunks[-1]["rib"] == rib:
            chunks[-1]["slots"].append(slot)
            continue
        chunks.append({"slots": [slot], "rib": rib, "end": len(data)})
    for i in range(len(chunks) - 1):
        chunks[i]["end"] = chunks[i + 1]["rib"]
    return chunks


def _self_test() -> None:
    from pathlib import Path

    root = Path(__file__).resolve().parents[2]
    dialog = (root / "original/RESOURCE/DIALOG.DAT").read_bytes()
    out = decompress_rib(dialog)
    if len(out) != 7096 or not out.startswith(bytes.fromhex("1c000000460a0000")):
        raise SystemExit(f"DIALOG header mismatch {out[:8].hex()} len={len(out)}")
    if b"Nice try!" not in out:
        raise SystemExit("DIALOG missing Nice try!")

    # A full-screen picture: the first resource of EXTROS.DAT, cut at its size from the table.
    ext = (root / "original/RESOURCE/EXTROS.DAT").read_bytes()
    words = u32(ext, 0) // 4
    offset, size = u32(ext, 0), u32(ext, (words - 1) // 2 * 4 + 4)
    img = decompress_rib(ext[offset : offset + size])
    if len(img) != 64004 or img[:4] != bytes.fromhex("4001c800") or any(img[4:324]):
        raise SystemExit(f"EXTROS mismatch {img[:4].hex()} len={len(img)}")
    print(f"ok  DIALOG {len(out)}  EXTROS {len(img)}")


if __name__ == "__main__":
    _self_test()
