"""Decode the non-graphic sections of every DSROOM chunk into JSON.

A decompressed room chunk starts with 13 u32: six section offsets, a zero and
six section sizes. Sections:

    0  walk graphs  one slot per walking figure, each with its own nodes (x, y,
                    scale, layer, hotspot id) and edges
    1  animations   "AN" directory of scripted animations (bytecode kept raw)
    2  object map   "OMP" block, 24-byte entries keyed by hotspot id. Only present
                    in the 31 small chunks without graphics: "object map" of a room
                    of the wood, which is built from the shared chunk 19 (compose_room)
    3  dialogs      directory of "II" blocks (segments + branch lists)
    4  hotspots     46-byte records: rect, id, flags, names, 5 verb replies
    5  graphics     RDV1.00 (palette, sprites, tile maps) -> extract_rooms.py.
                    Its last 36 bytes are a trailer pointing at the layers and
                    their objects (position, sprite, id, state); decoded here.

Every structural assumption is asserted while decoding; the report lists what
did not hold instead of silently guessing. Field names marked `unk*` are not
understood yet and are carried through unchanged.

Run from repo root:  python3 tools/re/extract_logic.py
"""

from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_code_tables import SHARED_CHUNK, room_exit_slots
from rib_codec import decompress_rib, list_rib_chunks

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "original" / "RESOURCE" / "DSROOM.DAT"
OUT = ROOT / "public" / "assets" / "extracted" / "logic"
REPORT = ROOT / "tools" / "_debug" / "logic-report.json"  # per chunk: counts and failed assumptions

EMPTY = b"NULLPTR"
SECTION_NAMES = ("walk", "anim", "omp", "dialogs", "hotspots", "gfx")
HOTSPOT = struct.Struct("<IIhhhhBBII5I")  # 46 bytes
NODE = struct.Struct("<hhhhhhhh")  # 16 bytes
EDGE = struct.Struct("<hhhhhhhh")  # 16 bytes
WALK_HEADER = 4  # slot count, one unused word
WALK_SLOT = 46


class Issues(list):
    """Collects failed assumptions for the report."""

    def check(self, cond: bool, msg: str) -> bool:
        if not cond:
            self.append(msg)
        return cond


def tokens(raw: bytes) -> list[dict]:
    """Split a text stream the way the game's tokenizer (f_0cfd_01be) does.

    Bytes above 0x0d are CP437 text. 0x00 ends the stream, 0x01, 0x02 and 0x03
    take one argument byte (0x02 n inserts text argument n, f_13a7_0023), CR ends a page, LF is a line break inside a page.
    Any other control byte is kept as {"ctl": n}.
    """
    out: list[dict] = []
    buf = bytearray()

    def flush() -> None:
        if buf:
            out.append({"text": buf.decode("cp437")})
            buf.clear()

    i = 0
    while i < len(raw):
        b = raw[i]
        i += 1
        if b > 0x0D or b == 0x0A:
            buf.append(b)
            continue
        flush()
        if b == 0x00:
            break
        if b in (0x01, 0x02, 0x03) and i < len(raw):
            out.append({"op": b, "arg": raw[i]})
            i += 1
        elif b == 0x0D:
            out.append({"page": True})
        else:
            out.append({"ctl": b})
    flush()
    return out


def cstr(buf: bytes, off: int) -> str | None:
    if off == 0:
        return None
    return buf[off : buf.index(b"\0", off)].decode("cp437")


def ctokens(buf: bytes, off: int) -> list[dict] | None:
    return None if off == 0 else tokens(buf[off : buf.index(b"\0", off)])


def split_directory(buf: bytes, words: int) -> list[bytes] | None:
    """`n` offsets, one zero, `n` sizes. Returns the parts or None if it does not add up."""
    vals = struct.unpack_from(f"<{words}I", buf)
    n = (words - 1) // 2
    offs, sizes = vals[:n], vals[n + 1 :]
    ends = list(offs[1:]) + [len(buf)]
    if vals[n] != 0 or any(o + s != e for o, s, e in zip(offs, sizes, ends)):
        return None
    return [buf[o : o + s] for o, s in zip(offs, sizes)]


def is_empty(sec: bytes) -> bool:
    return sec.startswith(EMPTY)


# ---- section 4 --------------------------------------------------------------
def decode_hotspots(sec: bytes, issues: Issues) -> list[dict]:
    hdr_size, _, _, count = struct.unpack_from("<HHHH", sec)
    issues.check(hdr_size == 8, f"hotspots: header size {hdr_size}")
    strings_at = hdr_size + count * HOTSPOT.size
    out = []
    for i in range(count):
        unk0, unk1, x, y, w, h, hid, flags, name, label, *replies = HOTSPOT.unpack_from(
            sec, hdr_size + i * HOTSPOT.size
        )
        ptrs = [name, label, *replies]
        ok = all(p == 0 or (strings_at <= p < len(sec) and sec[p - 1] == 0) for p in ptrs)
        if not issues.check(ok, f"hotspots[{i}]: string pointer outside table"):
            continue
        out.append(
            {
                "id": hid,
                # flags: low nibble = class (1 door, 2 person, 3 map place, 4 openable),
                # bits 4-5 unknown, bit 7 = can be addressed
                "flags": flags,
                "class": flags & 0x0F,
                "rect": {"x": x, "y": y, "w": w, "h": h},
                "name": cstr(sec, name),
                "label": cstr(sec, label),
                "replies": [ctokens(sec, p) for p in replies],
                "unk0": unk0,
                "unk1": unk1,
            }
        )
    return out


# ---- section 0 --------------------------------------------------------------
def decode_walk(sec: bytes, issues: Issues) -> list[dict]:
    """One graph per walking figure: Karsten walks on graph 0, a side figure is
    attached to another one by f_0a9f_0ea6."""
    n_slots = struct.unpack_from("<H", sec)[0]
    return [decode_graph(sec, WALK_HEADER + i * WALK_SLOT, issues) for i in range(n_slots)]


def decode_graph(sec: bytes, slot: int, issues: Issues) -> dict:
    # Slot: node and edge count, far pointers to both tables, then the state of
    # the figure on the graph (filled in at run time).
    n_nodes, n_edges, nodes_at, _, edges_at = struct.unpack_from("<5h", sec, slot)
    issues.check(edges_at == nodes_at + n_nodes * NODE.size, "walk: edge offset != node end")
    # Node: x, y, scale (256 = full size), layer the figure stands in, id
    # (hotspot id, id + 2000 = spot behind an exit, negative = plain waypoint),
    # first edge of its circular edge list. Two more words are scratch space
    # of the path search (best edge, distance).
    nodes = []
    for i in range(n_nodes):
        x, y, scale, layer, hid, first_edge, _best, _dist = NODE.unpack_from(sec, nodes_at + i * NODE.size)
        nodes.append({"x": x, "y": y, "scale": scale, "layer": layer & 0xFF, "id": hid, "firstEdge": first_edge})
    # Edge: nodes a and b, next edge in a's and in b's list, blocked flag,
    # length, orientation (0 horizontal, else vertical: picks the walk
    # direction), layer of the figure while on the edge.
    edges = []
    for i in range(n_edges):
        off = edges_at + i * EDGE.size
        if not issues.check(off + EDGE.size <= len(sec), f"walk: edge {i} past section end"):
            break
        a, b, next_a, next_b, blocked, length, vertical, layer = EDGE.unpack_from(sec, off)
        issues.check(0 <= a < n_nodes and 0 <= b < n_nodes, f"walk: edge {i} node out of range")
        issues.check(0 <= next_a < n_edges and 0 <= next_b < n_edges, f"walk: edge {i} list link out of range")
        edges.append(
            {"a": a, "b": b, "nextA": next_a, "nextB": next_b, "blocked": blocked, "length": length,
             "vertical": vertical, "layer": layer}
        )
    return {"nodes": nodes, "edges": edges}


# ---- section 3 --------------------------------------------------------------
def decode_dialogs(sec: bytes, issues: Issues) -> list[dict | None]:
    first = struct.unpack_from("<I", sec)[0]
    blocks = split_directory(sec, first // 4)
    if not issues.check(blocks is not None, "dialogs: directory does not add up"):
        return []
    out: list[dict | None] = []
    for bi, blk in enumerate(blocks):
        if is_empty(blk):
            out.append(None)
            continue
        if not issues.check(blk[:2] == b"II", f"dialogs[{bi}]: no II magic"):
            out.append(None)
            continue
        count = struct.unpack_from("<H", blk, 2)[0]
        segments = []
        for si in range(count):
            kind, unk, start, branch_at = struct.unpack_from("<HHHH", blk, 4 + si * 8)
            targets: list[int] = []
            if branch_at:
                n = struct.unpack_from("<H", blk, branch_at)[0]
                targets = list(struct.unpack_from(f"<{n}H", blk, branch_at + 2))
                issues.check(all(t < count for t in targets), f"dialogs[{bi}].{si}: branch target out of range")
            segments.append(
                {"kind": kind, "unk": unk, "next": targets,
                 "stream": tokens(blk[start : branch_at or len(blk)])}
            )
        out.append({"segments": segments})
    return out


# ---- section 1: animation scripts -------------------------------------------
ANIM_HEADER = 0x78  # player state of f_0883_0642; the sequence table follows


def decode_anim(sec: bytes, issues: Issues) -> dict | None:
    """Directory of the scripted animations. One entry per object: the run-time
    state block of the interpreter in segment 0883 (object id at +2, number of
    sequences at +4) and a table of sequence offsets. The bytecode itself is
    kept raw until the frame-list opcodes (0x80..0xa7) are read from assembler.
    """
    if not issues.check(sec[:2] == b"AN", "anim: no AN magic"):
        return None
    entries = []
    at = 4
    while at + 4 <= len(sec) and (offset := struct.unpack_from("<I", sec, at)[0]):
        at += 4
        if not issues.check(offset + ANIM_HEADER <= len(sec), f"anim: entry at {offset:#x} out of range"):
            continue
        link, oid = struct.unpack_from("<HH", sec, offset)
        count = sec[offset + 4]
        sequences = list(struct.unpack_from(f"<{count}H", sec, offset + ANIM_HEADER))
        issues.check(all(q == 0 or offset + ANIM_HEADER + 2 * count <= q < len(sec) for q in sequences),
                     f"anim: object {oid} has a sequence outside the section")
        entries.append({"object": oid, "link": link, "at": offset, "sequences": sequences})
    return {"entries": entries, "raw": sec.hex()}


# ---- section 5 trailer ------------------------------------------------------
TRAILER = struct.Struct("<6HHHHHIIII")  # 36 bytes
LAYER = struct.Struct("<HHIIII")  # 20 bytes
OBJECT = struct.Struct("<BBBBhhBBHHHHBBBBh8x")  # 32 bytes, layout as used by f_0883_012a
ACTOR_SIZE = 0x30
ANCHOR_FEET = 2  # x/y is the bottom centre of the sprite
# How f_0a9f_02cf turns the figure: 6 and 7 are mirrored for down and left, 17 never turns.
ACTOR_TYPES = (6, 7, 17)
OBJECT_TYPES = {0: "item", 1: "switch", 2: "animated", 4: "door"}


def decode_objects(gfx: bytes, issues: Issues) -> dict | None:
    """Objects are found by id through f_0bb6_052b; byte +2 bit 0 is their on/visible state."""
    if len(gfx) < TRAILER.size:
        return None
    (w, h, tile_w, tile_h, cols, rows, n_layers, n_actors, _u10, sprites,
     actors_at, layers_at, resources_at, _p20) = TRAILER.unpack(gfx[-TRAILER.size :])
    if not issues.check((w, h, tile_w, tile_h) == (cols * tile_w, rows * tile_h, 16, 16), "gfx trailer: unexpected geometry"):
        return None
    # Actors (found by f_0bb6_05b0) are figures that can walk: an object record
    # followed by 16 bytes of run-time state (layer list link, graph slot,
    # waypoint, layer, facing). They belong to no layer until they are placed.
    actors = []
    for i in range(n_actors):
        at = actors_at + i * ACTOR_SIZE
        (kind, _runtime, flags, anchor, x, y, _sheet, frame, sprite, sprite_b, scale_x, scale_y,
         mode, oid, delay, frames, _timer) = OBJECT.unpack_from(gfx, at)
        issues.check(anchor == ANCHOR_FEET and sprite == sprite_b, f"actor {oid}: unexpected record")
        issues.check(kind in ACTOR_TYPES, f"actor {oid}: type {kind}")
        actors.append({"id": oid, "type": kind, "flags": flags, "x": x, "y": y, "sprite": sprite, "frames": frames,
                       "mode": mode, "speed": delay, "raw": gfx[at : at + ACTOR_SIZE].hex()})
    layers = []
    for li in range(n_layers):
        _u0, count, tilemap_at, _u8, objects_at, _list = LAYER.unpack_from(gfx, layers_at + li * LAYER.size)
        objs = []
        for oi in range(count):
            at = objects_at + oi * OBJECT.size
            (kind, _runtime, flags, anchor, x, y, _sheet, frame, sprite, sprite_b, scale_x, scale_y,
             mode, oid, delay, frames, _timer) = OBJECT.unpack_from(gfx, at)
            issues.check(anchor == 0 and scale_x in (0, 0x100) and scale_y in (0, 0x100), f"object {oid}: anchored or scaled")
            issues.check(mode in (0, 1, 2, 3), f"object {oid}: animation mode {mode} needs a script")
            objs.append(
                {"id": oid, "type": kind, "typeName": OBJECT_TYPES.get(kind), "flags": flags, "x": x, "y": y,
                 "sprite": sprite, "spriteB": sprite_b, "frame": frame, "frames": frames, "mode": mode, "delay": delay,
                 "raw": gfx[at : at + OBJECT.size].hex()}
            )
        layers.append({"tilemapAt": tilemap_at, "objects": objs})
    # The room's own colours 0..127 (resource 0: first colour, count, then 6-bit RGB) as the
    # pictures use them, written as one string of rrggbb.
    at = struct.unpack_from("<I", gfx, resources_at)[0]
    palette = bytes(min(c, 63) << 2 for c in gfx[at + 2 : at + 2 + 3 * gfx[at + 1]]).hex()
    return {"size": [w, h], "grid": [cols, rows], "sprites": sprites, "layers": layers, "actors": actors, "palette": palette}


# ---- section 2 --------------------------------------------------------------
OMP_HEADER = 0x20
OMP_ENTRY = struct.Struct("<6h16x")  # 28 bytes; the rest is filled with pointers at run time
OMP_OFF = -1
OMP_HIDDEN = 0xFF
# Bits of the header word at +6: which parts of the shared room the entries apply to.
OMP_HOTSPOTS, OMP_ANIM, OMP_WALK = 0x01, 0x10, 0x20
# Fixed entries of a room of the wood (f_0766_010a): the four ways out of the
# shared picture, what blocks each of them, and the waypoint behind each.
OMP_WAYS = 4
OMP_BLOCKER = 4
OMP_BEHIND = 8
BEHIND_EXIT = 2000
OBJECT_ON, OBJECT_HIDDEN = 1, 2


def decode_omp(sec: bytes, issues: Issues) -> dict:
    """"Object map" of a room that is built from the shared chunk of the wood.

    Entry: id in the shared room, id in this room, state (-1 off, 0xff on but
    not drawn, else the frame to show), a byte copied to the object record,
    offset x and y. Each entry renames at most one object, hotspot, waypoint
    and animation script with that id.
    """
    issues.check(sec[:4] == b"OMP\0", "omp: signature")
    count, flags = struct.unpack_from("<HH", sec, 4)
    keys = ("key", "id", "state", "byte", "dx", "dy")
    return {"flags": flags, "entries": [dict(zip(keys, OMP_ENTRY.unpack_from(sec, OMP_HEADER + i * OMP_ENTRY.size))) for i in range(count)]}


def compose_room(base: dict, omp: dict, exits: list[int], issues: Issues) -> dict:
    """What f_0766_010a makes of the shared room `base` for one room of the wood.

    `exits` are the hotspot ids of the room's exit slots. Slots 1..4 are the
    four ways of the shared picture: a way that exists gets the slot's id and
    loses what blocks it, one that does not exist is switched off.
    """
    entries = [dict(e) for e in omp["entries"]]
    for way in range(OMP_WAYS):
        exit_id = exits[1 + way]
        entries[way]["id"] = exit_id
        if exit_id == 0:
            entries[way]["state"] = OMP_OFF
            entries[way + OMP_BEHIND].update(id=BEHIND_EXIT, state=OMP_OFF)
        else:
            entries[way + OMP_BLOCKER].update(id=0, state=OMP_OFF)
            entries[way + OMP_BEHIND]["id"] = exit_id + BEHIND_EXIT

    def take(kind: str, key: int) -> dict | None:
        """First entry with this key that has not renamed a thing of this kind yet."""
        for e in entries:
            if e["key"] == key and kind not in e.setdefault("used", set()):
                e["used"].add(kind)
                return e
        return None

    room = json.loads(json.dumps(base))
    for layer in room["scene"]["layers"]:
        for obj in reversed(layer["objects"]):
            e = take("object", obj["id"])
            if e is None:
                continue
            obj["id"] = e["id"]
            if e["state"] < 0:
                obj["flags"] = 0
            elif e["state"] == OMP_HIDDEN:
                obj["flags"] = OBJECT_ON | OBJECT_HIDDEN
            else:
                obj["flags"], obj["frame"] = OBJECT_ON, e["state"]
            obj["x"] += e["dx"]
            obj["y"] += e["dy"]
            del obj["raw"]
    if omp["flags"] & OMP_HOTSPOTS:
        kept = []
        for hotspot in room["hotspots"]:
            e = take("hotspot", hotspot["id"])
            if e is None:
                kept.append(hotspot)
            elif e["state"] >= 0:  # a switched-off hotspot loses bit 0 of its second header word
                hotspot["id"] = e["id"]
                hotspot["rect"]["x"] += e["dx"]
                hotspot["rect"]["y"] += e["dy"]
                kept.append(hotspot)
        room["hotspots"] = kept
    if omp["flags"] & OMP_WALK:
        for graph in room["walk"] or []:
            for node in graph["nodes"]:
                e = take("node", node["id"]) if node["id"] > 0 else None
                if e is not None:
                    node["id"] = e["id"]
    if omp["flags"] & OMP_ANIM and room["anim"]:
        for script in room["anim"]["entries"]:
            e = take("anim", script["object"]) if script["link"] == 0 else None
            if e is not None:
                script["object"] = e["id"]
    issues.check(all(e.get("used") for e in entries), "omp: entry matches nothing in the shared room")
    room["omp"] = omp
    return room


# ---- driver -----------------------------------------------------------------
def decode_room(room: bytes) -> tuple[dict, Issues]:
    issues = Issues()
    secs = split_directory(room, 13)
    if not issues.check(secs is not None, "section directory does not add up"):
        return {}, issues
    walk, anim, omp, dialogs, hotspots, gfx = secs
    issues.check(is_empty(omp) or omp[:3] == b"OMP", "section 2 is neither NULLPTR nor OMP")
    data = {
        "sections": {n: len(s) for n, s in zip(SECTION_NAMES, secs)},
        "walk": None if is_empty(walk) else decode_walk(walk, issues),
        "anim": None if is_empty(anim) else decode_anim(anim, issues),
        "omp": None if is_empty(omp) else decode_omp(omp, issues),
        "dialogs": [] if is_empty(dialogs) else decode_dialogs(dialogs, issues),
        "hotspots": [] if is_empty(hotspots) else decode_hotspots(hotspots, issues),
        "scene": None if is_empty(gfx) else decode_objects(gfx, issues),
    }
    return data, issues


def extract_global_dialogs() -> dict:
    """DIALOG.DAT: three sections. 0 = global dialogs (`runDialog(~n)`), 1 = item
    descriptions (`runDialog(~(item + 0x4000))`, index item-1), 2 = animation
    scripts that are there in every room (Karsten's gestures, DS:0x1ed4)."""
    raw = decompress_rib((SRC.parent / "DIALOG.DAT").read_bytes())
    issues = Issues()
    secs = split_directory(raw, 7)
    if not issues.check(secs is not None, "DIALOG.DAT: section directory does not add up"):
        return {"issues": issues}
    general, items, extra = secs
    return {
        "global": decode_dialogs(general, issues),
        "items": decode_dialogs(items, issues),
        "anim": None if is_empty(extra) else decode_anim(extra, issues),
        "issues": issues,
    }


def main() -> None:
    ds = SRC.read_bytes()
    OUT.mkdir(parents=True, exist_ok=True)
    shared = extract_global_dialogs()
    (OUT / "dialog.json").write_text(json.dumps(shared, ensure_ascii=False, indent=1))
    print(f"DIALOG.DAT: {len(shared.get('global', []))} global, {len(shared.get('items', []))} item dialogs, issues {shared['issues']}")
    report = []
    decoded = [decode_room(decompress_rib(ds[ch["rib"] : ch["end"]])) for ch in list_rib_chunks(ds)]
    # Rooms of the wood: chunk n belongs to room n + 1 and only holds the object map.
    exits = room_exit_slots()
    base = decoded[SHARED_CHUNK][0]
    for idx, (data, issues) in enumerate(decoded):
        if data.get("omp") and idx + 1 in exits:
            decoded[idx] = (compose_room(base, data["omp"], exits[idx + 1], issues), issues)
    for idx, (data, issues) in enumerate(decoded):
        used = bool(data) and any(data[k] for k in ("hotspots", "dialogs", "walk", "omp"))
        if used:
            (OUT / f"room-{idx:02d}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
        report.append(
            {
                "chunk": idx,
                "written": bool(used),
                "hotspots": len(data.get("hotspots", [])),
                "dialogs": sum(1 for d in data.get("dialogs", []) if d),
                "nodes": sum(len(g["nodes"]) for g in data.get("walk") or []),
                "objects": sum(len(l["objects"]) for l in (data.get("scene") or {}).get("layers", [])),
                "issues": issues,
            }
        )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1))
    total = {k: sum(r[k] for r in report) for k in ("hotspots", "dialogs", "nodes", "objects")}
    bad = [(r["chunk"], r["issues"]) for r in report if r["issues"]]
    print(f"rooms written: {sum(r['written'] for r in report)}  {total}")
    print(f"chunks with failed assumptions: {len(bad)}")
    for chunk, issues in bad:
        print(f"  chunk {chunk:02d}: {len(issues)} — {sorted(set(issues))[:4]}")


if __name__ == "__main__":
    main()
