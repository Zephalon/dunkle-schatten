"""Sound data for the remake: samples, songs and the tables of the sound drivers.

    .venv/bin/python tools/re/extract_sound.py

Reads RESOURCE/PSMP2L.DAT (sample and song list) and RESOURCE/PSMDRV.DAT (the
drivers) and writes sound/sound.json with sound/sound.bin. Everything in the
JSON that carries `at` and `length` is a byte range of the .bin file.

PSMP2L.DAT ("PSMLST PSM 2.00"), three tables, each as (offset, count, bytes):
  samples  12 bytes each: offset, packed size, size. A sample is "SM8\\0", a
           word 0x100, the length, its period in PIT ticks, then unsigned
           8-bit PCM. The first `count` (21) are the game's sounds, the rest
           are the drums of the songs.
  FM       12 bytes each, as above: "PLX" blocks, RIB-compressed. Nine event
           lists for the nine voices of the OPL2 (driver MUS).
  songs    16 bytes each: memory needed, offset, packed size, size. A block
           is "MTCVTS PSM 2.00", its size, eight sample numbers (-1: none),
           the number of its FM block, then "MDH": the drum track played by
           the sample driver in step with the FM part.
Format details: tools/docs/re/DATEN.md, "Ton-Dateien".
"""

from __future__ import annotations

import json
import struct
from pathlib import Path

from rib_codec import decompress_payload, decompress_rib

ROOT = Path(__file__).resolve().parents[2]
RESOURCE = ROOT / "original" / "RESOURCE"
OUT = ROOT / "public" / "assets" / "extracted" / "sound"

LIST_MAGIC = b"PSMLST PSM 2.00\0"
SONG_MAGIC = b"MTCVTS PSM 2.00\0"
SAMPLE_MAGIC = b"SM8\0\0\1"
SAMPLE_HEADER = 10
SONG_SAMPLES_AT, SONG_SAMPLES, SONG_FM_AT, SONG_DRUMS_AT = 0x14, 8, 0x34, 0x38
DRUM_CHANNELS_AT, DRUM_CHANNEL_SIZE = 10, 8

# PSMDRV.DAT: six drivers. Index, and where their tables lie in the unpacked image.
DRIVER_COUNT = 6
FM_DRIVER, SAMPLE_DRIVER = 5, 1
FM_REGISTERS = (0x5C4, 0x100)  # start values of the register shadow, 0xff: not written
FM_MODULATORS, FM_CARRIERS, FM_VOICES = 0x6C4, 0x6CD, 9
FM_NOTES = (0x6D6, 0xC0)  # frequency words, addressed by the note byte as a byte offset
FADE_CURVE = (0x2212, 0x100)  # volume of the drums while the music fades


def table(data: bytes, at: int, size: int, fmt: str) -> list[tuple]:
    offset, _count, length = struct.unpack_from("<3I", data, at)
    return [struct.unpack_from(fmt, data, offset + i) for i in range(0, length, size)]


def drivers() -> list[bytes]:
    packed = decompress_rib((RESOURCE / "PSMDRV.DAT").read_bytes())
    offsets = struct.unpack_from(f"<{DRIVER_COUNT}I", packed, 0)
    sizes = struct.unpack_from(f"<{DRIVER_COUNT}I", packed, (DRIVER_COUNT + 1) * 4)
    return [decompress_rib(packed[o : o + s]) for o, s in zip(offsets, sizes)]


def main() -> None:
    data = (RESOURCE / "PSMP2L.DAT").read_bytes()
    assert data.startswith(LIST_MAGIC)
    blob = bytearray()

    def store(chunk: bytes) -> dict:
        at = len(blob)
        blob.extend(chunk)
        return {"at": at, "length": len(chunk)}

    samples = []
    for offset, packed, size in table(data, 0x10, 12, "<3I"):
        assert packed == size and data[offset : offset + 6] == SAMPLE_MAGIC
        length, period = struct.unpack_from("<HH", data, offset + 6)
        assert length == size - SAMPLE_HEADER
        samples.append({**store(data[offset + SAMPLE_HEADER : offset + size]), "period": period})

    fm_blocks = [decompress_payload(data[o : o + p], size) for o, p, size in table(data, 0x1C, 12, "<3I")]

    songs = []
    for _memory, offset, packed, size in table(data, 0x28, 16, "<4I"):
        assert packed == size and data[offset : offset + 16] == SONG_MAGIC
        block = data[offset : offset + size]
        numbers = struct.unpack_from(f"<{SONG_SAMPLES}i", block, SONG_SAMPLES_AT)
        drums = block[SONG_DRUMS_AT:]
        assert drums[:4] == b"MDH\0"
        stream_at, channel_count = struct.unpack_from("<HH", drums, 6)
        channels = []
        for c in range(channel_count):
            _, _priority, slot, *levels = struct.unpack_from("<BBH4B", drums, DRUM_CHANNELS_AT + c * DRUM_CHANNEL_SIZE)
            # A channel whose sample is missing stays silent.
            channels.append({"sample": numbers[slot] if numbers[slot] >= 0 else None, "levels": levels})
        songs.append(
            {
                "fm": store(fm_blocks[struct.unpack_from("<I", block, SONG_FM_AT)[0]]),
                "drums": {"channels": channels, "stream": store(drums[stream_at:])},
            }
        )

    all_drivers = drivers()
    fm, sample_driver = all_drivers[FM_DRIVER], all_drivers[SAMPLE_DRIVER]
    assert fm[:4] == b"MUS\0" and sample_driver[:4] == b"DMA\0"
    cut = lambda image, at, length: list(image[at : at + length])

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "sound.bin").write_bytes(blob)
    (OUT / "sound.json").write_text(
        json.dumps(
            {
                "samples": samples,
                "songs": songs,
                "fm": {
                    "registers": cut(fm, *FM_REGISTERS),
                    "modulators": cut(fm, FM_MODULATORS, FM_VOICES),
                    "carriers": cut(fm, FM_CARRIERS, FM_VOICES),
                    "notes": cut(fm, *FM_NOTES),
                },
                "fadeCurve": cut(sample_driver, *FADE_CURVE),
            },
            separators=(",", ":"),
        )
    )
    print(f"sound: {len(samples)} samples, {len(songs)} songs, {len(blob)} bytes")


if __name__ == "__main__":
    main()
