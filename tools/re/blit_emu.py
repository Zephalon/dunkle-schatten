"""Ground-truth sprite decoder: run the real XP01 T0 blit under Unicorn.

The room sprite codec is a stateful bytecode over the T0..T5 opcode tables
(`jmp cs:[bp+0x0a .. 0x5a]`), too fiddly to hand-port safely. We execute the
original machine code instead (graphics CS 0x1601, T0 entry IP 0x01DF).

Segment layout mirrors tools/_debug/emu_expand.py (proven on the expander):
EXE body at seg 0x1000 -> graphics CS = 0x1000 + 0x1601 = 0x2601.

    blit(room_bytes, stream_off, width, height) -> decoded index bytes
"""

from __future__ import annotations

import struct
from pathlib import Path

from unicorn import (
    Uc, UcError, UC_ARCH_X86, UC_MODE_16,
    UC_HOOK_CODE, UC_HOOK_INTR, UC_HOOK_MEM_UNMAPPED, UC_HOOK_INSN_INVALID,
)
from unicorn.x86_const import (
    UC_X86_REG_AX, UC_X86_REG_BX, UC_X86_REG_CX, UC_X86_REG_DX,
    UC_X86_REG_SI, UC_X86_REG_DI, UC_X86_REG_BP,
    UC_X86_REG_CS, UC_X86_REG_DS, UC_X86_REG_ES, UC_X86_REG_SS,
    UC_X86_REG_IP, UC_X86_REG_SP,
)

_ROOT = Path(__file__).resolve().parents[2]

LOAD_SEG = 0x1000
GFX_CS = LOAD_SEG + 0x1601        # 0x2601
GFX_CSB = GFX_CS * 16            # 0x26010 = where cs:[..] state lives
ROOM_SEG = 0x8000
DEST_SEG = 0xA000
STACK_SEG = 0xC000
RET_CS = 0xD000
T0_IP = 0x01DF                   # T0 blit entry


def _load_exe() -> bytes:
    data = (_ROOT / "original" / "unpacked" / "XP01.unpacked.exe").read_bytes()
    hdr = struct.unpack_from("<H", data, 8)[0] * 16
    return data[hdr:]


_EXE = _load_exe()


def blit(room: bytes, stream_off: int, width: int, height: int,
         max_insns: int = 8_000_000, entry: int = T0_IP) -> bytes:
    emu = Uc(UC_ARCH_X86, UC_MODE_16)
    emu.mem_map(0, 0x100000)
    emu.mem_write(LOAD_SEG * 16, _EXE[: 0x60000])     # ends < ROOM_SEG
    emu.mem_write(ROOM_SEG * 16, room)
    emu.mem_write(RET_CS * 16, b"\xf4")               # HLT trampoline

    # cs:[..] blit state
    def st(off, val):
        emu.mem_write(GFX_CSB + off, struct.pack("<H", val & 0xFFFF))
    st(0x112, width)    # visible width (bx)
    st(0x124, width)    # dest stride -> dx = stride-width = 0 (tight)
    st(0x114, height)   # visible height
    st(0x110, 0)
    st(0x118, width)    # src width
    st(0x11a, height)   # src height
    st(0x10e, 0)

    # T0 is a NEAR function (op0 = `ret`): push only a sentinel return IP and
    # stop when control returns there (CS stays GFX_CS).
    sentinel_ip = 0xFFF0
    sp = 0xFF00
    emu.mem_write(STACK_SEG * 16 + sp, struct.pack("<H", sentinel_ip))
    emu.reg_write(UC_X86_REG_SS, STACK_SEG)
    emu.reg_write(UC_X86_REG_SP, sp)

    emu.reg_write(UC_X86_REG_CS, GFX_CS)
    emu.reg_write(UC_X86_REG_IP, entry)
    # The stream is addressed through a normalised far pointer: graphics
    # sections are larger than 64 KB, so the offset alone does not reach all of them.
    emu.reg_write(UC_X86_REG_DS, ROOM_SEG + (stream_off >> 4))
    emu.reg_write(UC_X86_REG_ES, DEST_SEG)
    emu.reg_write(UC_X86_REG_SI, stream_off & 0xF)
    emu.reg_write(UC_X86_REG_DI, 0)
    for r in (UC_X86_REG_AX, UC_X86_REG_BX, UC_X86_REG_CX, UC_X86_REG_DX, UC_X86_REG_BP):
        emu.reg_write(r, 0)

    info = {"insns": 0, "why": None}

    def on_code(uc, address, size, _):
        info["insns"] += 1
        if (uc.reg_read(UC_X86_REG_CS) == GFX_CS
                and uc.reg_read(UC_X86_REG_IP) == 0xFFF0):
            info["why"] = "ret"
            uc.emu_stop()
        elif info["insns"] >= max_insns:
            info["why"] = "limit"
            uc.emu_stop()

    def on_intr(uc, intno, _):
        info["why"] = f"int{intno}"
        uc.emu_stop()

    def on_bad_mem(uc, access, address, size, value, _):
        info["why"] = "badmem"
        uc.emu_stop()
        return False

    def on_bad_insn(uc, _):
        info["why"] = "badinsn"
        uc.emu_stop()
        return False

    emu.hook_add(UC_HOOK_CODE, on_code)
    emu.hook_add(UC_HOOK_INTR, on_intr)
    emu.hook_add(UC_HOOK_MEM_UNMAPPED, on_bad_mem)
    emu.hook_add(UC_HOOK_INSN_INVALID, on_bad_insn)

    try:
        emu.emu_start(GFX_CS * 16 + entry, RET_CS * 16, count=max_insns)
    except UcError as e:
        info["why"] = f"uc:{e}"

    blit.last_info = info
    blit.last_di = emu.reg_read(UC_X86_REG_DI)
    blit.last_si = emu.reg_read(UC_X86_REG_SI)
    return bytes(emu.mem_read(DEST_SEG * 16, width * height))


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from rib_codec import decompress_rib, list_rib_chunks

    ds = (_ROOT / "original" / "RESOURCE" / "DSROOM.DAT").read_bytes()
    ch = list_rib_chunks(ds)
    room = decompress_rib(ds[ch[0]["rib"]: ch[0]["end"]])
    out = blit(room, 0x1BBB, 22, 15)
    nz = sum(1 for b in out if b)
    print("block1:", len(out), "fill%", round(nz / len(out) * 100),
          "uniq", len(set(out)), "info", blit.last_info, "di", blit.last_di)
    print("row0:", out[:22].hex())
