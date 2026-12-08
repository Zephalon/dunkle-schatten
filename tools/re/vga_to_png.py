"""Turn a raw VGA dump into a PNG, e.g. a golden frame captured from DOSBox.

    .venv/bin/python tools/re/vga_to_png.py frame.raw palette.pal out.png

frame.raw    64000 bytes from A000:0000 (320x200, one palette index per pixel)
palette.pal  768 bytes DAC, R G B per colour, 6 bit (0..63) or 8 bit
"""

from __future__ import annotations

import sys
from pathlib import Path

from png import png

WIDTH, HEIGHT = 320, 200


def main() -> None:
    frame_path, palette_path, out_path = (Path(a) for a in sys.argv[1:4])
    frame, pal = frame_path.read_bytes(), palette_path.read_bytes()[:768]
    if len(frame) < WIDTH * HEIGHT or len(pal) < 768:
        sys.exit("need 64000 frame bytes and 768 palette bytes")
    if max(pal) <= 63:  # 6-bit DAC values
        pal = bytes(v << 2 for v in pal)
    png(out_path, frame, WIDTH, HEIGHT, pal)
    print(f"wrote {out_path}")


if __name__ == "__main__":
    main()
