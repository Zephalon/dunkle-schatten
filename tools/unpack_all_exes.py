#!/usr/bin/env python3
"""Unpack all Parsec PRSC EXEs under original/ into original/unpacked/."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIG = ROOT / "original"
OUT = ORIG / "unpacked"


def main() -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from unpack_parsec import unpack

    OUT.mkdir(parents=True, exist_ok=True)
    seen = set()
    exes = []
    for p in sorted(ORIG.glob("*.EXE")) + sorted(ORIG.glob("*.exe")):
        key = p.name.upper()
        if key in seen:
            continue
        seen.add(key)
        exes.append(p)
    if not exes:
        print("no EXEs in original/", file=sys.stderr)
        return 1
    for exe in exes:
        dest = OUT / f"{exe.stem}.unpacked.exe"
        print(f"unpack {exe.name} → {dest.relative_to(ROOT)}")
        try:
            unpack(exe, dest)
        except Exception as e:
            print(f"  FAIL: {e}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
