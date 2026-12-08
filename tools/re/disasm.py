"""Disassemble a range of the unpacked XP01 load image (16-bit real mode).

Addresses are load-image offsets (file offset minus MZ header). Far pointers
patched by the relocation table are annotated with their load offset.

    .venv/bin/python tools/re/disasm.py 0xb8c0 0x80 [--exe XP00]
"""

from __future__ import annotations

import struct
import sys
from pathlib import Path

from capstone import CS_ARCH_X86, CS_MODE_16, Cs

ROOT = Path(__file__).resolve().parents[2]


def load_image(name: str = "XP01") -> tuple[bytes, list[int], list[int]]:
    """Returns (image, sorted segment paragraphs, image offsets holding a relocated segment)."""
    exe = (ROOT / "original" / "unpacked" / f"{name}.unpacked.exe").read_bytes()
    n_rel, hdr_paras = struct.unpack_from("<HH", exe, 6)
    rel_at = struct.unpack_from("<H", exe, 24)[0]
    img = exe[hdr_paras * 16 :]
    fixups = sorted(
        seg * 16 + off for off, seg in struct.iter_unpack("<HH", exe[rel_at : rel_at + 4 * n_rel])
    )
    segs = sorted({struct.unpack_from("<H", img, f)[0] for f in fixups})
    return img, segs, fixups


def segment_of(segs: list[int], off: int) -> int:
    return max((s for s in segs if s * 16 <= off and s < 0xF000), default=0)


def disasm(img: bytes, segs: list[int], fixups: list[int], start: int, length: int) -> list[str]:
    seg = segment_of(segs, start)
    md = Cs(CS_ARCH_X86, CS_MODE_16)
    out = []
    for ins in md.disasm(img[start : start + length], start - seg * 16):
        at = seg * 16 + ins.address
        note = ""
        # A far call/jmp/push whose segment word is relocated: show the load offset.
        for f in fixups:
            if at < f < at + ins.size:
                target_seg = struct.unpack_from("<H", img, f)[0]
                if ins.mnemonic in ("lcall", "ljmp"):
                    target_ip = struct.unpack_from("<H", img, f - 2)[0]
                    note = f"  ; -> {target_seg:04x}:{target_ip:04x} = {target_seg * 16 + target_ip:#x}"
                else:
                    note = f"  ; seg {target_seg:04x} (load {target_seg * 16:#x})"
        out.append(f"{at:06x} {seg:04x}:{ins.address:04x}  {ins.mnemonic:6s} {ins.op_str}{note}")
    return out


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    name = sys.argv[sys.argv.index("--exe") + 1] if "--exe" in sys.argv else "XP01"
    args = [a for a in args if a != name]
    img, segs, fixups = load_image(name)
    print("\n".join(disasm(img, segs, fixups, int(args[0], 0), int(args[1], 0) if len(args) > 1 else 0x80)))


if __name__ == "__main__":
    main()
