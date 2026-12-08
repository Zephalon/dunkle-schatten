"""Runs the original sound drivers in an emulator and records what they do.

    .venv/bin/python tools/re/sound_reference.py

Writes tools/_debug/sound/reference.json; tools/sound_check.mjs compares the
port in src/audio/ with it (`npm run check:sound`).

The drivers of PSMDRV.DAT are position independent code blocks with a table
of entry points. Here they run in Unicorn (real mode) without the game: their
imports and the hardware are stubbed, the OPL2 port writes are logged.

  fm     every register write of the FM driver while it plays each song once
         and into its second run, and during a fade in and out
  drums  the drum hits of each song as the sample driver's callback starts them
  mix    blocks of the mixer for samples slower and faster than the output
  sounds the channels the driver picks for a row of sounds
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

from unicorn import UC_ARCH_X86, UC_HOOK_CODE, UC_HOOK_INSN, UC_MODE_16, Uc
from unicorn.x86_const import (
    UC_X86_INS_IN, UC_X86_INS_OUT, UC_X86_REG_AX, UC_X86_REG_BX, UC_X86_REG_CS, UC_X86_REG_CX, UC_X86_REG_DI,
    UC_X86_REG_DS, UC_X86_REG_ES, UC_X86_REG_IP, UC_X86_REG_SP, UC_X86_REG_SS,
)

from extract_sound import FM_DRIVER, SAMPLE_DRIVER, SAMPLE_HEADER, SONG_DRUMS_AT, SONG_SAMPLES, SONG_SAMPLES_AT, drivers, table

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tools" / "_debug" / "sound" / "reference.json"

DRIVER_SEG, STUB_SEG, SONG_SEG, STACK_SEG, SAMPLE_SEG = 0x1000, 0x2000, 0x3000, 0x9000, 0x4000
STOP = 0xFFF0  # in the stub segment: where calls return to
IMPORTS_AT = 0x18  # entry point table; the imports follow it
CALLBACK = 0x100  # stub offset of the music driver's follower

# FM driver (MUS): entry points and state.
FM = {"set_song": 0x2F9, "fade_in": 0x34A, "fade_out": 0x3E2, "play": 0x470, "stop": 0x4C9, "tick": 0xA71}
FM_PRESENT, FM_PLAYING, FM_FOLLOWER = 0x264, 0x26A, 0x27A
OPL_PORT = 0x388
FOLLOWER_STEPS = 5  # what the stubbed follower answers to "step"
EVENT = {"write": 0, "start": 1, "step": 2, "stop": 3, "volume": 4}
FM_TICK_LIMIT = 60000

# Sample driver (DMA): entry points and state.
DMA = {"play": 0x1FCF, "effects_volume": 0x1F37, "set_drums": 0x25EA, "callback": 0x2318, "mix_channel": 0x196B}
MIXING, FIRST_DRUM, TOP_CHANNEL, SOUND_LIMIT = 0x1596, 0x15C4, 0x15C2, 0x1182
CH_FRESH, CH_VOLUME, CH_HANDLER, CH_SAMPLE, CH_PHASE = 0x1606, 0x1646, 0x1686, 0x16C6, 0x17C6
HANDLER_PLAY = 0x196B
MIX_BUFFER, BLOCK = 0x1080, 128
SOUND_CHANNELS, DRUM_BASE = 6, 7
EFFECTS_VOLUME = 0x3C


class Machine:
    """A driver image at DRIVER_SEG:0 with stubbed imports."""

    def __init__(self, image: bytes, import_count: int) -> None:
        self.uc = Uc(UC_ARCH_X86, UC_MODE_16)
        self.uc.mem_map(0, 0x100000)
        self.base = DRIVER_SEG * 16
        self.uc.mem_write(self.base, image)
        entries = struct.unpack_from("<H", image, 6)[0]
        # Every import returns at once.
        self.uc.mem_write(STUB_SEG * 16, b"\xcb" * 0x200)
        for i in range(import_count):
            self.poke(IMPORTS_AT + entries * 2 + i * 4, struct.pack("<HH", i, STUB_SEG))
        self.uc.hook_add(UC_HOOK_INSN, lambda *_: 0, None, 1, 0, UC_X86_INS_IN)
        for reg in (UC_X86_REG_DS, UC_X86_REG_ES):
            self.uc.reg_write(reg, DRIVER_SEG)
        self.uc.reg_write(UC_X86_REG_SS, STACK_SEG)

    def poke(self, at: int, data: bytes) -> None:
        self.uc.mem_write(self.base + at, data)

    def peek(self, at: int, fmt: str = "<H"):
        return struct.unpack(fmt, self.uc.mem_read(self.base + at, struct.calcsize(fmt)))[0]

    def call(self, entry: int, *args: int, far: bool = True, **regs: int) -> int:
        """Calls an entry point with words on the stack and returns AX."""
        frame = struct.pack(f"<{2 + len(args)}H", STOP, STUB_SEG, *args) if far else struct.pack("<H", STOP)
        stop_seg = STUB_SEG if far else DRIVER_SEG
        sp = 0xF000 - len(frame)
        self.uc.mem_write(STACK_SEG * 16 + sp, frame)
        self.uc.reg_write(UC_X86_REG_SP, sp)
        for name, value in regs.items():
            self.uc.reg_write(globals()[f"UC_X86_REG_{name.upper()}"], value)
        self.uc.reg_write(UC_X86_REG_CS, DRIVER_SEG)
        self.uc.reg_write(UC_X86_REG_IP, entry)
        self.uc.emu_start(self.base + entry, stop_seg * 16 + STOP, count=20_000_000)
        return self.uc.reg_read(UC_X86_REG_AX)


def load_songs(data: bytes) -> list[bytes]:
    return [data[offset : offset + size] for _memory, offset, _packed, size in table(data, 0x28, 16, "<4I")]


def fm_reference(image: bytes, songs: list[bytes]) -> dict:
    m = Machine(image, import_count=7)
    events: list[list[int]] = []
    tick = [0]
    index = [0]

    def out(_uc, port, _size, value, _user):
        if port == OPL_PORT:
            index[0] = value
        elif port == OPL_PORT + 1:
            events.append([tick[0], EVENT["write"], index[0], value])

    def follower(uc, _address, _size, _user):
        function = uc.reg_read(UC_X86_REG_BX)
        kind = {0: "stop", 2: "start", 4: "step", 6: "volume"}[function]
        events.append([tick[0], EVENT[kind], uc.reg_read(UC_X86_REG_CX) if kind in ("start", "volume") else 0, 0])
        uc.reg_write(UC_X86_REG_AX, {"start": 1, "step": FOLLOWER_STEPS}.get(kind, 0))

    m.uc.hook_add(UC_HOOK_INSN, out, None, 1, 0, UC_X86_INS_OUT)
    m.uc.hook_add(UC_HOOK_CODE, follower, None, STUB_SEG * 16 + CALLBACK, STUB_SEG * 16 + CALLBACK)
    m.poke(FM_PRESENT, b"\x01\x00")
    m.poke(FM_FOLLOWER, struct.pack("<HH", CALLBACK, STUB_SEG))

    def run(ticks: int, until_starts: int = 0) -> None:
        for _ in range(ticks):
            m.call(FM["tick"])
            tick[0] += 1
            if until_starts and sum(e[1] == EVENT["start"] for e in events) >= until_starts:
                return
            if not m.peek(FM_PLAYING):
                return

    def take() -> list[list[int]]:
        taken = events.copy()
        events.clear()
        tick[0] = 0
        return taken

    def load(blob: bytes) -> None:
        m.uc.mem_write(SONG_SEG * 16, blob)
        m.call(FM["set_song"], 0, SONG_SEG)

    result = {"songs": [], "once": None, "fade": None}
    for blob in songs:
        load(blob)
        m.call(FM["play"], 0xFFFF)
        run(FM_TICK_LIMIT, until_starts=2)
        m.call(FM["stop"])
        result["songs"].append(take())
    # A song played once, to its end.
    load(songs[15])
    m.call(FM["play"], 0)
    run(FM_TICK_LIMIT)
    result["once"] = {"song": 15, "events": take()}
    # Fading in from silence, out again, and the end of the fade.
    load(songs[0])
    m.call(FM["fade_in"], 2000, 0xFFFF)
    run(600)
    m.call(FM["fade_out"], 1500)
    run(500)
    m.call(FM["fade_out"], 0)
    run(20)
    m.call(FM["stop"])
    result["fade"] = {"song": 0, "in": [2000, 600], "out": [1500, 500], "cut": 20, "events": take()}
    return result


def sample_segments(samples: list[bytes]) -> list[int]:
    """Samples lie one behind the other, each at the start of a segment."""
    segments, at = [], SAMPLE_SEG
    for sample in samples:
        segments.append(at)
        at += (len(sample) + 15) // 16
    assert at < STACK_SEG
    return segments


def sample_machine(image: bytes, samples: list[bytes]) -> Machine:
    m = Machine(image, import_count=4)
    m.segments = sample_segments(samples)
    for segment, sample in zip(m.segments, samples):
        m.uc.mem_write(segment * 16, sample)
    # As after the game's init with six sound channels, the mixer taken to be running.
    m.poke(FIRST_DRUM, struct.pack("<H", DRUM_BASE))
    m.poke(TOP_CHANNEL, struct.pack("<H", DRUM_BASE))
    m.poke(SOUND_LIMIT, struct.pack("<H", SOUND_CHANNELS * 2))
    for c in range(1, SOUND_CHANNELS + 1):
        m.poke(0x15C6 + c * 2, b"\x02")
    m.poke(MIXING, b"\xff")
    m.call(DMA["effects_volume"], EFFECTS_VOLUME)
    return m


def started(m: Machine, channels: range) -> list[list[int]]:
    """Channels (re)started since the last look: [channel, volume, sample]."""
    found = []
    for c in channels:
        if m.peek(CH_HANDLER + c * 2) == HANDLER_PLAY and m.peek(CH_PHASE + c * 2) == 0xFFFF:
            m.poke(CH_PHASE + c * 2, b"\xfe\xff")
            found.append([c, m.peek(CH_VOLUME + c * 2), m.segments.index(m.peek(CH_SAMPLE + c * 4 + 2))])
    return found


def drum_reference(m: Machine, song_blocks: list[bytes]) -> list[dict]:
    result = []
    for block in song_blocks:
        numbers = struct.unpack_from(f"<{SONG_SAMPLES}i", block, SONG_SAMPLES_AT)
        patched = bytearray(block)
        for slot, number in enumerate(numbers):
            pointer = (0, m.segments[number]) if number >= 0 else (0, 0)
            struct.pack_into("<HH", patched, SONG_SAMPLES_AT + slot * 4, *pointer)
        m.uc.mem_write(SONG_SEG * 16, bytes(patched))
        m.call(DMA["set_drums"], SONG_SAMPLES_AT, SONG_SEG, SONG_DRUMS_AT, SONG_SEG)
        steps = []
        wait = m.call(DMA["callback"], bx=2, ax=0, cx=0x100)
        for _ in range(20000):
            if not wait:
                break
            wait = m.call(DMA["callback"], bx=4, ax=0)
            steps.append([wait, [[c - DRUM_BASE, v, s] for c, v, s in started(m, range(DRUM_BASE, DRUM_BASE + 8))]])
        result.append(steps)
    return result


def mix_reference(m: Machine, sample_count: int) -> list[dict]:
    """A sample on sound channel 1, mixed block by block until it ends."""
    result = []
    for number in range(sample_count):
        m.call(DMA["play"], 0, m.segments[number], 0)
        (channel, volume, _), = started(m, range(1, SOUND_CHANNELS + 1))
        blocks = bytearray()
        while m.peek(CH_HANDLER + channel * 2) == HANDLER_PLAY:
            m.poke(MIX_BUFFER, bytes(BLOCK * 2))
            m.call(DMA["mix_channel"], far=False, bx=channel * 2, di=MIX_BUFFER)
            words = struct.unpack(f"<{BLOCK}h", m.uc.mem_read(m.base + MIX_BUFFER, BLOCK * 2))
            blocks.extend(max(0, min(255, w + 128)) for w in words)
        result.append({"sample": number, "volume": volume, "channel": channel, "bytes": blocks.hex()})
    return result


def main() -> None:
    data = (ROOT / "original" / "RESOURCE" / "PSMP2L.DAT").read_bytes()
    all_drivers = drivers()
    samples = [data[o : o + size] for o, _packed, size in table(data, 0x10, 12, "<3I")]
    assert all(len(s) - SAMPLE_HEADER < 0x8000 for s in samples)
    fm_blocks_at = table(data, 0x1C, 12, "<3I")
    from rib_codec import decompress_payload

    fm_blocks = [decompress_payload(data[o : o + p], size) for o, p, size in fm_blocks_at]
    song_blocks = load_songs(data)
    fm_songs = [fm_blocks[struct.unpack_from("<I", block, 0x34)[0]] for block in song_blocks]

    m = sample_machine(all_drivers[SAMPLE_DRIVER], samples)
    reference = {
        "followerSteps": FOLLOWER_STEPS,
        "effectsVolume": EFFECTS_VOLUME,
        "fm": fm_reference(all_drivers[FM_DRIVER], fm_songs),
        # Before anything else has used the sound channels: the mixer test plays one sample after the other.
        "mix": mix_reference(m, len(samples)),
        "drums": drum_reference(m, song_blocks),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(reference, separators=(",", ":")))
    print(f"reference: {sum(len(s) for s in reference['fm']['songs'])} FM events, "
          f"{sum(len(s) for s in reference['drums'])} drum steps, {len(reference['mix'])} samples mixed -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
