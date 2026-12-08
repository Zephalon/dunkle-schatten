#!/usr/bin/env python3
"""Listing of the animation scripts of a room (section 1 of its chunk).

Usage: anim_disasm.py <chunk number | global> [object id]

Reads logic/room-NN.json as written by extract_logic.py. The bytecode is the
one run by the interpreter in code segment 0883 (f_0883_0642), see
tools/docs/re/PROGRAMM.md, "Objekt-Animationen". Offsets are relative to the section start.
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

LOGIC = Path(__file__).resolve().parents[2] / "public/assets/extracted/logic"

# opcode -> (name, operand layout); layouts: b byte, w word, a address, f frame, d delay
PLAIN = {
    0: ("end", ""), 1: ("leave", ""), 2: ("next", ""), 3: ("block", "a"), 4: ("call", "a"),
    5: ("switch-never", ""), 6: ("switch-always", ""), 7: ("switch-at-frame", "b"),
    10: ("switch-wait", "b"), 11: ("repeat", "ba"), 12: ("forever", "a"), 13: ("goto", "a"),
    16: ("delay", "b"), 17: ("delay-range", "bb"), 18: ("move-x", "w"), 19: ("move-y", "w"),
    20: ("set-x", "w"), 21: ("set-y", "w"), 22: ("hotspot", "wwww"), 23: ("event", "w"),
    24: ("mirror", "b"), 25: ("scale-x", "w"), 26: ("scale-y", "w"), 27: ("grow-x", "w"), 28: ("grow-y", "w"),
}
LIST_NAMES = {0x88: "frames", 0x90: "frames-and-back", 0x98: "frames-random-walk"}
# timing mode -> (bytes before the count, bytes per entry)
LIST_TIMING = {0: (0, 1), 1: (0, 1), 2: (1, 1), 3: (2, 1), 4: (0, 2), 5: (0, 3)}


def operands(sec: bytes, at: int, layout: str) -> tuple[list[str], int]:
    out = []
    for kind in layout:
        if kind == "b":
            out.append(str(sec[at]))
            at += 1
        else:
            value = struct.unpack_from("<h" if kind == "w" else "<H", sec, at)[0]
            out.append(f"@{value:04x}" if kind == "a" else str(value))
            at += 2
    return out, at


def instruction(sec: bytes, at: int) -> tuple[str, int, list[int]]:
    """Text, address of the next instruction, jump targets."""
    op = sec[at]
    mode = op & 7
    if op in PLAIN:
        name, layout = PLAIN[op]
        args, end = operands(sec, at + 1, layout)
        # The address of block, forever and repeat is where "leave" goes; it is listed only if code leads there.
        jumps = op in (4, 13)
        targets = [int(a[1:], 16) for a in args if a.startswith("@")] if jumps else []
        return f"{name} {' '.join(args)}".strip(), end, targets
    if op == 8:
        n = sec[at + 1]
        return f"switch-at-frames {list(sec[at + 2 : at + 2 + n])}", at + 2 + n, []
    if op == 9:
        n = sec[at + 1]
        rows = [struct.unpack_from("<BBH", sec, at + 2 + i * 4) for i in range(n)]
        text = ", ".join(f"frame {f} seq {'any' if s == 0xff else s} -> @{t:04x}" for f, s, t in rows)
        return f"switch-table {text}", at + 2 + n * 4, [t for _, _, t in rows if t]
    if op in (14, 15):
        n = sec[at + 1]
        targets = list(struct.unpack_from(f"<{n}H", sec, at + 2))
        name = "goto-random" if op == 14 else "call-random"
        return f"{name} {' '.join(f'@{t:04x}' for t in targets)}", at + 2 + n * 2, targets
    if op & 0xF8 == 0x80 and mode <= 5:
        extra = {0: 0, 1: 0, 2: 1, 3: 2, 4: 1, 5: 2}[mode]
        timing = list(sec[at + 2 : at + 2 + extra])
        return f"frame {sec[at + 1]} timing{mode} {timing}", at + 2 + extra, []
    if op & 0xF8 in LIST_NAMES and mode <= 5:
        before, size = LIST_TIMING[mode]
        head = list(sec[at + 1 : at + 1 + before])
        n = sec[at + 1 + before]
        body = at + 2 + before
        rows = [list(sec[body + i * size : body + (i + 1) * size]) for i in range(n)]
        return f"{LIST_NAMES[op & 0xF8]} timing{mode} {head} {rows}", body + n * size, []
    if op & 0xF8 == 0xA0 and mode <= 5:
        before = {0: 0, 1: 0, 2: 1, 3: 2, 4: 0, 5: 0}[mode]
        size = {4: 2, 5: 3}.get(mode, 1)
        head = list(sec[at + 1 : at + 1 + before])
        n = sec[at + 1 + before]
        body = at + 2 + before
        rows = [list(sec[body + i * size : body + (i + 1) * size]) for i in range(n)]
        return f"frame-random timing{mode} {head} {rows}", body + n * size, []
    return f"?? {op:#04x}", -1, []


def listing(sec: bytes, start: int) -> list[str]:
    """Follows the code from `start` through all jump targets."""
    todo, seen, lines = [start], set(), {}
    while todo:
        at = todo.pop()
        while 0 < at < len(sec) and at not in seen:
            seen.add(at)
            text, end, targets = instruction(sec, at)
            lines[at] = text
            todo.extend(targets)
            if end < 0 or sec[at] in (0, 13, 14):
                break
            at = end
    return [f"    {at:04x}  {text}" for at, text in sorted(lines.items())]


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    name = "dialog" if sys.argv[1] == "global" else f"room-{int(sys.argv[1]):02d}"
    room = json.loads((LOGIC / f"{name}.json").read_text())
    only = int(sys.argv[2]) if len(sys.argv) > 2 else None
    anim = room.get("anim")
    if not anim:
        sys.exit("room has no animation scripts")
    sec = bytes.fromhex(anim["raw"])
    for entry in anim["entries"]:
        if only is not None and entry["object"] != only:
            continue
        state = sec[entry["at"] : entry["at"] + 0x18]
        print(f"object {entry['object']} at {entry['at']:#06x}, next part {entry['link']:#06x}, "
              f"delay {state[0xe]}, delay range {state[0xc]}..{state[0xd]}")
        for number, start in enumerate(entry["sequences"]):
            print(f"  sequence {number}" + ("" if start else " (none)"))
            if start:
                print("\n".join(listing(sec, start)))


if __name__ == "__main__":
    main()
