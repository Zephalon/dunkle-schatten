"""Survey of the unpacked XP01 image: code segments, far-call targets, DS globals.

Gives the scope of the logic port: which segments are room modules (many calls
into few engine segments) and which engine entry points they use most.

    .venv/bin/python tools/re/survey.py
"""

from __future__ import annotations

import collections
import struct

from disasm import load_image, segment_of


def far_calls(img: bytes, fixups: list[int]) -> list[tuple[int, int, int]]:
    """(call site, target segment, target ip) for every relocated `lcall`."""
    out = []
    for f in fixups:
        if f >= 3 and img[f - 3] == 0x9A:
            out.append((f - 3, struct.unpack_from("<H", img, f)[0], struct.unpack_from("<H", img, f - 2)[0]))
    return out


def main() -> None:
    img, segs, fixups = load_image()
    calls = far_calls(img, fixups)
    by_seg: dict[int, collections.Counter] = collections.defaultdict(collections.Counter)
    targets: collections.Counter = collections.Counter()
    for site, tseg, tip in calls:
        by_seg[segment_of(segs, site)][tseg] += 1
        targets[(tseg, tip)] += 1
    called = {s for _, s, _ in calls}
    print("seg    size  retf  calls  top callee segments")
    for i, s in enumerate(segs[:-1]):
        nxt = segs[i + 1] if segs[i + 1] < 0xF000 else len(img) // 16
        body = img[s * 16 : nxt * 16]
        c = by_seg.get(s)
        if not c and s not in called:
            continue
        top = " ".join(f"{t:04x}×{n}" for t, n in (c or {}).most_common(4)) if c else ""
        print(f"{s:04x} {len(body):6d} {body.count(0xCB):5d} {sum((c or {}).values()):6d}  {top}")
    print("\nmost called far entry points:")
    for (s, ip), n in targets.most_common(45):
        print(f"  {s:04x}:{ip:04x} (load {s * 16 + ip:#07x})  ×{n}")
    print(f"\nfar calls: {len(calls)}, distinct targets: {len(targets)}")


if __name__ == "__main__":
    main()
