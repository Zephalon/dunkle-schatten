"""Extract the room table and per-room handler tables from the unpacked XP01.

The game logic is compiled C, but its wiring is data: a table of 52-byte room
records (exits, special objects, entry points) and, per room, a list of
14-byte handler records (verb, phase mask, target -> function). A global
handler table holds the default behaviour of every verb.

Writes logic/rooms.json (rooms) and logic/game.json (verbs, items, global
handlers).

Functions are written as `f_SSSS_OOOO`, the names used by the Ghidra export
(`sh tools/re/ghidra/run.sh`), so a handler can be looked up directly.

    .venv/bin/python tools/re/extract_code_tables.py
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

from disasm import load_image
from extract_screens import logo_effect, resources
from resources import shared_palette

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "assets" / "extracted" / "logic" / "rooms.json"

DATA_SEG = 0x21EF  # DS of the game
ROOM_TABLE_SEG = 0x204B
ROOM_CODE_SEGS = range(0x0060, 0x04B1)
ROOM_SIZE = 52
ROOM_COUNT = 60
ROOM_TYPE_AT = -2  # word before the exits
SHARED_ROOM_TYPE = 3
SHARED_CHUNK = 19  # DSROOM slot 0x14, loaded by f_0766_010a for every type 3 room
POINTERS_AT = 26  # exits(8) + exit targets(8) + objects(10) precede the pointers
HANDLER = struct.Struct("<HHHhhHH")  # 14 bytes
GLOBAL_HANDLERS = 0x2140 * 16 + 0x50  # argument of f_13d0_000c in the init code
VERB_SENTENCES = 0x1084  # DS: far pointers to printf patterns, index = verb
VERB_COUNT = 15
ITEM_NAMES = 0x1000  # DS: far pointers, index = item id (1..22)
ITEM_CLASSES = 0x527  # DS: one byte per item id
ITEM_COUNT = 23
SPEAKER_COLOURS = 0x2139 * 16 + 9  # 3 palette indices per speaker slot (far pointer 2139:slot*3+9)
SPEAKER_SLOTS = 11
# The sentence line (f_0c3f_0312): colour bytes in the code, switched by control characters of the text
SENTENCE_COLOURS = {"set": 0xC3F0 + 0x364, "pointed": 0xC3F0 + 0x3A0, "missing": 0xC3F0 + 0x3AB}
SENTENCE_Y = 0x80
HINT_COLOUR = 0x2139 * 16 + 6  # colour record f_0cfd_1810 gives the hint text
ITEM_ICONS = 0x4C9  # DS: byte per item id + 1; icon = resource (byte + 2) of PANELS.DAT (f_0c1c_000c)
PANEL_REGIONS = 0x2115 * 16  # 17 click regions of 18 bytes (f_0c3f_0002): x, y, w, h at +8, id at +16
PANEL_REGION_COUNT = 17
VERB_BUTTONS = range(0x101, 0x114)  # region id = 0x100 + verb
SCROLL_UP, SCROLL_DOWN = 0x115, 0x116
INVENTORY_SLOTS = range(0x11E, 0x126)  # eight slots, left to right, top row first
TEXT_ARGUMENTS = 0x1689  # DS: far pointers
TEXT_ARGUMENT_COUNT = 2
PHONE_CALLERS = 0x1060  # DS: far pointers to names, ended by a null pointer (living room, f_0100_0073)
SOUND_SEG = 0x2140  # f_1458_00ad, f_1458_00f7
ROOM_SOUNDS = SOUND_SEG * 16  # word per room index 0..25: bit n = sound 12 + n is loaded in the room
ROOM_SOUND_COUNT = 26
SOUND_SAMPLES = SOUND_SEG * 16 + 0x34  # byte per sound number: its sample in PSMP2L.DAT
SOUND_COUNT = 21
ROOM_SONGS = 0x13E8  # DS: i16 per room index 0..29, -1: no music (f_1197_0035)
ROOM_SONG_COUNT = 30
POINTERS = 0x234  # DS: six pointer records of 32 bytes (f_0590_064d, f_179e_0c1b)
POINTER_COUNT = 6
POINTER = struct.Struct("<4xhhHHHHH")  # hot spot x, y, flags, first sprite, shortest delay, frames, delay range
# Options menu (f_11a0_0451, f_11a0_0002)
MENU_TITLE = 0xE60  # DS
MENU_ITEMS = 0x14A4  # DS: far pointers to the entries, ended by a null pointer
MENU_ITEM = struct.Struct("<BBHHHH")  # text colour, background, y, choice, far pointer to the choices' texts
MENU_COLOURS = 0x14C8  # DS: two 6-bit RGB values for the palette entries 0xc0 and 0xc1
MENU_TEXT_TIMINGS = 0x14CE  # DS: per text speed the four words of TEXT_TIMING
MENU_SPEEDS = 0x14E6  # DS: per walking speed the delay byte of Karsten's record (+0x14)
MENU_SPEED_COUNT = 3  # a fourth, "****", needs a start switch of the game
MENU_HIGHLIGHT = 0xFE  # text colour of the entry under the pointer
MENU_QUESTIONS = 0x1424  # DS: four records of three far strings (question, yes, no) for f_11a0_00d2
MENU_QUESTION_COUNT = 4
# Palette entries f_11a0_00d2 draws its box with: two border lines, the frame around the answer pointed at.
QUESTION_BORDER, QUESTION_MARKER = (0xFE, 0xFF), 0xEE
QUESTION_YES, QUESTION_NO = 0xF8, 0xFA
CREDITS = 0xAD6  # DS: far pointers to the lines of the credits (f_12d3_010a), ended by a null pointer
CREDIT_COLOURS = {"c": 0xE6, "n": 0xF6, "p": 0xF4}  # text colour by the first character of a line (f_12d3_02d2)
# The intro is a program of its own, XP00.EXE (f_0323_0555, f_0323_013e).
INTRO_DATA_SEG = 0x0E3A
INTRO_MENU = 0x826  # DS: far pointers to the three entries of the start menu
INTRO_PAGES = 0x95A  # DS: far pointers to pages, each a list of far pointers to lines; null ends both
INTRO_COLOURS = {"menu": 0xFE, "pointed": 0xF4, "disabled": 0xF0, "text": 0xF4}
# The list a dialog choice is shown in (f_1269_0504, f_1269_03be).
CHOICE_LIST = 0x4F8  # DS: lines, pointed option, x, y, width, line height, then three far pointers
CHOICE_COLOURS = 0x2139 * 16  # text colour of an option, at +3 of the option under the pointer
TEXT_TIMING = 0x167D  # DS: i16 minimum, per character, per 32 characters, maximum (game ticks)


def far(seg: int, off: int) -> str | None:
    return None if seg == 0 and off == 0 else f"f_{seg:04x}_{off:04x}"


def cstr(img: bytes, at: int) -> str:
    return img[at : img.index(b"\0", at)].decode("cp437")


def read_handlers(img: bytes, at: int) -> list[dict]:
    """Record: runtime link, verb, phase mask, target, second object, far fn.

    `target` > 0 is a hotspot/item id, -1 any, other negatives are ~class
    (class = low nibble of the hotspot flags). `second` uses the same coding.
    """
    out = []
    while True:
        _link, verb, phases, target, second, off, seg = HANDLER.unpack_from(img, at)
        if seg == 0:
            return out
        out.append({"verb": verb, "phases": phases, "target": target, "second": second, "fn": far(seg, off)})
        at += HANDLER.size


def far_string(img: bytes, at: int) -> str | None:
    off, seg = struct.unpack_from("<HH", img, at)
    return cstr(img, seg * 16 + off) if seg == DATA_SEG else None


def rgb(pal: bytes, index: int) -> list[int]:
    return list(pal[index * 3 : index * 3 + 3])


def read_strings(img: bytes, at: int) -> list[str]:
    """Null-terminated table of far pointers to strings."""
    out = []
    while struct.unpack_from("<I", img, at)[0]:
        out.append(far_string(img, at))
        at += 4
    return out


def read_panel(img: bytes) -> dict:
    """Click regions of the panel in screen pixels (320x200)."""
    panel: dict = {"buttons": [], "slots": [], "scroll": {}}
    for i in range(PANEL_REGION_COUNT):
        x, y, w, h, region = struct.unpack_from("<5H", img, PANEL_REGIONS + i * 18 + 8)
        rect = {"x": x, "y": y, "w": w, "h": h}
        if region in VERB_BUTTONS:
            panel["buttons"].append({"verb": region - 0x100, **rect})
        elif region in INVENTORY_SLOTS:
            panel["slots"].append({"slot": region - INVENTORY_SLOTS.start, **rect})
        elif region in (SCROLL_UP, SCROLL_DOWN):
            panel["scroll"]["up" if region == SCROLL_UP else "down"] = rect
    panel["slots"].sort(key=lambda s: s["slot"])
    assert len(panel["buttons"]) == 6 and len(panel["slots"]) == 8 and len(panel["scroll"]) == 2, "panel regions"
    return panel


def read_game(img: bytes) -> dict:
    ds = DATA_SEG * 16
    pal = shared_palette()
    return {
        # printf patterns; %c are colour switches, %s the object names
        "verbs": [far_string(img, ds + VERB_SENTENCES + 4 * i) for i in range(VERB_COUNT)],
        "items": [
            {"id": i, "name": far_string(img, ds + ITEM_NAMES + 4 * i), "class": img[ds + ITEM_CLASSES + i],
             "icon": img[ds + ITEM_ICONS + i + 1] + 2}
            for i in range(1, ITEM_COUNT)
        ],
        "handlers": read_handlers(img, GLOBAL_HANDLERS),
        "panel": read_panel(img),
        # Strings a dialog text takes in with `0x02 n` (f_13a7_0023): 0 is replaced
        # by the living room, 1 is the solution word shown at the end of the game.
        "textArguments": [far_string(img, ds + TEXT_ARGUMENTS + 4 * i) for i in range(TEXT_ARGUMENT_COUNT)],
        # Who rings up in the living room; put into the dialog text as argument 0
        "phoneCallers": read_strings(img, ds + PHONE_CALLERS),
        # Speech text colour per speaker slot (0 Karsten, 1..9 the room's figures,
        # 10 narrator). The table holds a palette index c; glyph ink is drawn
        # with c + 1 (f_1601_13e7 adds the colour to the glyph's ink value 1).
        "speakerColours": [rgb(pal, img[SPEAKER_COLOURS + 3 * slot] + 1) for slot in range(SPEAKER_SLOTS)],
        "hintColour": rgb(pal, img[HINT_COLOUR] + 1),
        # Colours of the sentence line: what is chosen, what the pointer is on, and the "???" of a missing thing.
        "sentence": {"y": SENTENCE_Y, "colours": {name: rgb(pal, img[at] + 1) for name, at in SENTENCE_COLOURS.items()}},
        # Display time of a text page in ticks (f_0cfd_0754):
        # clamp(min + perChar * n + (per32 * n >> 5), min, max)
        # Mouse pointers. `frame`: first picture, counted from the first sprite of
        # CMBMOU.DAT; x/y: where the picture lies relative to the mouse position.
        # A pointer with more than one frame moves at random (flags 0x2f): a step
        # forward or back after `delay[0]` + 0..`delay[1]`-1 fiftieths of a second.
        "pointers": [
            {"x": x, "y": y, "frame": first, "frames": frames if flags & 0x20 else 1, "delay": [shortest, span]}
            for x, y, flags, first, shortest, frames, span in (
                POINTER.unpack_from(img, ds + POINTERS + 32 * i) for i in range(POINTER_COUNT)
            )
        ],
        # Sounds 0..11 are always loaded, 12..20 only in rooms whose mask has bit n - 12.
        # The rooms of the wood use index 20 for both tables.
        "sound": {
            "samples": list(img[SOUND_SAMPLES : SOUND_SAMPLES + SOUND_COUNT]),
            "rooms": list(struct.unpack_from(f"<{ROOM_SOUND_COUNT}H", img, ROOM_SOUNDS)),
            "songs": list(struct.unpack_from(f"<{ROOM_SONG_COUNT}h", img, ds + ROOM_SONGS)),
        },
        # The options of a dialog choice stand one below the other from x/y on, wrapped
        # at `width` pixels, `lines` lines at most. `pointed` is the colour of the option
        # under the pointer: in this palette the same green as `text`.
        "choice": {
            **dict(zip(("lines", "x", "y", "width", "lineHeight"), struct.unpack_from("<H2x4H", img, ds + CHOICE_LIST))),
            "text": rgb(pal, img[CHOICE_COLOURS] + 1),
            "pointed": rgb(pal, img[CHOICE_COLOURS + 3] + 1),
        },
        "intro": read_intro(),
        "menu": read_menu(img),
        # The first character of a line says what it is: c, n, p text in one of
        # three colours, the others only space (Engine: layoutCredits).
        "credits": {
            "lines": read_strings(img, ds + CREDITS),
            "colours": {kind: rgb(pal, colour + 1) for kind, colour in CREDIT_COLOURS.items()},
        },
        "textTiming": dict(zip(("min", "perChar", "per32", "max"), struct.unpack_from("<4h", img, ds + TEXT_TIMING))),
    }


def read_intro() -> dict:
    """Texts of the start menu and of the pages shown before a new game, from XP00."""
    img = load_image("XP00")[0]
    ds = INTRO_DATA_SEG * 16
    pointers = lambda at: iter(lambda it=struct.iter_unpack("<HH", img[at : at + 256]): next(it), (0, 0))
    lines = lambda at: [cstr(img, seg * 16 + off) for off, seg in pointers(at)]
    pal = shared_palette()
    logo = logo_effect(resources((ROOT / "original" / "RESOURCE" / "INTROS.DAT").read_bytes()))[0]
    return {
        # The animated second logo (extract_screens.py): number of its frames, screen column of its left edge.
        "logo": {"frames": len(logo["frames"]), "x": logo["x"]},
        "menu": [cstr(img, seg * 16 + off) for off, seg in struct.iter_unpack("<HH", img[ds + INTRO_MENU : ds + INTRO_MENU + 12])],
        "pages": [lines(seg * 16 + off) for off, seg in pointers(ds + INTRO_PAGES)],
        "colours": {name: rgb(pal, colour + 1) for name, colour in INTRO_COLOURS.items()},
    }


def read_menu(img: bytes) -> dict:
    """The options menu: its entries with the texts of their choices, colours and what the choices set."""
    ds = DATA_SEG * 16
    pal = shared_palette()
    ink = lambda colour: rgb(pal, colour + 1)  # as for speech: glyph ink is the colour plus one
    six_bit = lambda at: [min(v, 63) << 2 for v in img[at : at + 3]]
    items = []
    for (off, seg) in struct.iter_unpack("<HH", img[ds + MENU_ITEMS : ds + MENU_ITEMS + 64]):
        if not (off or seg):
            break
        colour, background, y, choice, texts, texts_seg = MENU_ITEM.unpack_from(img, seg * 16 + off)
        choices = []
        while far_string(img, texts_seg * 16 + texts + 4 * len(choices)) is not None:
            choices.append(far_string(img, texts_seg * 16 + texts + 4 * len(choices)))
        # background: 0 the panel (palette entry 0xc0), 1 the frame around it (0xc1)
        items.append({"y": y, "colour": ink(colour), "background": background - 0xC0, "choice": choice, "choices": choices})
    timing = lambda i: dict(zip(("min", "perChar", "per32", "max"), struct.unpack_from("<4h", img, ds + MENU_TEXT_TIMINGS + 8 * i)))
    return {
        "title": cstr(img, ds + MENU_TITLE),
        "titleColour": ink(0xF4),
        "highlight": ink(MENU_HIGHLIGHT),
        "backgrounds": [six_bit(ds + MENU_COLOURS), six_bit(ds + MENU_COLOURS + 3)],
        "items": items,
        # Asked before saving, loading and quitting, and whether to save before quitting.
        "questions": [
            dict(zip(("text", "yes", "no"), (far_string(img, ds + MENU_QUESTIONS + 12 * q + 4 * part) for part in range(3))))
            for q in range(MENU_QUESTION_COUNT)
        ],
        "questionColours": {
            "border": [rgb(pal, c) for c in QUESTION_BORDER],
            "marker": rgb(pal, QUESTION_MARKER),
            "yes": ink(QUESTION_YES),
            "no": ink(QUESTION_NO),
        },
        "textTimings": [timing(i) for i in range(3)],
        "speeds": list(img[ds + MENU_SPEEDS : ds + MENU_SPEEDS + MENU_SPEED_COUNT]),
    }


def room_records(img: bytes, fix: set[int]) -> list[tuple[int, int]]:
    """(room index, image offset) of every record of the room table that has a main function.

    The table is a 52-byte grid for rooms 1..60. The first record is found by
    its pointer pair: a code far pointer into a room segment followed by a
    far pointer into the data segment (the room's name).
    """
    word = lambda at: struct.unpack_from("<H", img, at)[0]
    base = ROOM_TABLE_SEG * 16
    has_main = lambda at: at + POINTERS_AT + 2 in fix and word(at + POINTERS_AT + 2) in ROOM_CODE_SEGS
    first = min(
        f - 2 - POINTERS_AT
        for f in fix
        if base <= f < len(img) and word(f) in ROOM_CODE_SEGS and f + 4 in fix and word(f + 4) == DATA_SEG
    )
    grid = ((index, first + (index - 1) * ROOM_SIZE) for index in range(1, ROOM_COUNT + 1))
    return [(index, at) for index, at in grid if has_main(at)]


def room_exit_slots() -> dict[int, list[int]]:
    """Hotspot ids of the eight exit slots per room index (for extract_logic.py)."""
    img, _segs, fixups = load_image()
    return {index: list(img[at : at + 8]) for index, at in room_records(img, set(fixups))}


def main() -> None:
    img, _segs, fixups = load_image()
    fix = set(fixups)
    word = lambda at: struct.unpack_from("<H", img, at)[0]

    rooms = []
    for index, at in room_records(img, fix):
        exits, targets, objects = img[at : at + 8], img[at + 8 : at + 16], img[at + 16 : at + 26]
        p = struct.unpack_from("<13H", img, at + POINTERS_AT)
        handlers_seg_fixed = at + POINTERS_AT + 10 in fix
        kind = word(at + ROOM_TYPE_AT)
        rooms.append(
            {
                # 1-based: exit targets in the records use this numbering
                "index": index,
                # The loader (f_0766_010a) reads DSROOM slot `index`; slot n is RIB chunk n-1.
                "chunk": index - 1,
                # Type 3 rooms (the wood) are built from one shared chunk; their own
                # chunk only says how its objects, hotspots and waypoints are renumbered.
                "type": kind,
                "baseChunk": SHARED_CHUNK if kind == SHARED_ROOM_TYPE else None,
                # The rooms of the maze have no name.
                "name": cstr(img, DATA_SEG * 16 + p[2]) if p[3] else "",
                "exits": [{"hotspot": h, "room": r} for h, r in zip(exits, targets) if h],
                # All eight exit slots in table order; the maze addresses them by number.
                "exitSlots": [{"hotspot": h, "room": r} for h, r in zip(exits, targets)],
                "objects": [o for o in objects if o],
                "main": far(p[1], p[0]),
                "callback": far(p[7], p[6]),
                "hook": far(p[9], p[8]),
                "handlers": read_handlers(img, p[5] * 16 + p[4]) if handlers_seg_fixed else [],
                "unk": list(p[10:13]),
            }
        )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rooms, ensure_ascii=False, indent=1))
    game = read_game(img)
    OUT.with_name("game.json").write_text(json.dumps(game, ensure_ascii=False, indent=1))
    print("verbs:", [v for v in game["verbs"]])
    print("items:", [f"{i['id']}:{i['name']}/{i['class']}" for i in game["items"]])
    for r in rooms:
        ex = " ".join(f"{e['hotspot']}→{e['room']}" for e in r["exits"])
        print(f"{r['index']:2d} {r['name']:13s} handlers {len(r['handlers']):2d}  exits {ex}")
    print(f"{len(rooms)} rooms, {sum(len(r['handlers']) for r in rooms)} handlers -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
