#!/usr/bin/env python3
"""Unpack Parsec PRSC-packed DOS EXEs via Unicorn 16-bit emulation.

Port of https://github.com/mthiesen/parsec_exe_unpacker (MIT).
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path

from unicorn import Uc, UcError, UC_ARCH_X86, UC_MODE_16
from unicorn.x86_const import (
    UC_X86_REG_CS,
    UC_X86_REG_DS,
    UC_X86_REG_ES,
    UC_X86_REG_IP,
    UC_X86_REG_SP,
    UC_X86_REG_SS,
)

PAGE = 512
PARA = 16
PRSC = b"PRSC"
FOOTER = (
    b"\r\nA PARSEC Production\r\n"
    b"This is the end of the file!\r\n"
    b"Das ist das Ende der Datei!\r\n"
    b"C'est le fin du fichier!\r\n\x00"
)
MAX_INSNS = 100_000_000


def parse_header(data: bytes):
    if data[:2] != b"MZ":
        raise ValueError("not MZ")
    last_page_len = struct.unpack_from("<H", data, 2)[0]
    file_page_count = struct.unpack_from("<H", data, 4)[0]
    reloc_count = struct.unpack_from("<H", data, 6)[0]
    header_paras = struct.unpack_from("<H", data, 8)[0]
    min_alloc = struct.unpack_from("<H", data, 10)[0]
    ss = struct.unpack_from("<H", data, 14)[0]
    sp = struct.unpack_from("<H", data, 16)[0]
    ip = struct.unpack_from("<H", data, 20)[0]
    cs = struct.unpack_from("<H", data, 22)[0]
    if data[0x1C:0x20] != PRSC:
        raise ValueError("missing PRSC signature")
    if reloc_count != 0 or header_paras != 2:
        raise ValueError("unexpected Parsec header fields")
    if file_page_count == 0 or last_page_len >= PAGE:
        raise ValueError("bad page fields")
    header_size = PARA * header_paras
    if last_page_len > 0:
        load_module_len = (file_page_count - 1) * PAGE + last_page_len - header_size
    else:
        load_module_len = file_page_count * PAGE
    total_alloc_len = load_module_len + min_alloc * PARA
    return {
        "header_size": header_size,
        "load_module_len": load_module_len,
        "total_alloc_len": total_alloc_len,
        "ss": ss,
        "sp": sp,
        "cs": cs,
        "ip": ip,
    }


def emulate(executable_data: bytes, base_segment: int, info: dict) -> tuple[bytes, int, int]:
    emu = Uc(UC_ARCH_X86, UC_MODE_16)
    emu.mem_map(0, 0xA0000)
    assert base_segment >= 0x10
    psp_segment = base_segment - 0x10
    load_location = base_segment * PARA
    emu.mem_write(load_location, executable_data)

    # trampoline at 0: jmp far to entry
    trampoline = bytearray(b"\xea\x00\x00\x00\x00")
    struct.pack_into("<H", trampoline, 1, info["ip"])
    struct.pack_into("<H", trampoline, 3, (info["cs"] + base_segment) & 0xFFFF)
    emu.mem_write(0, bytes(trampoline))

    emu.reg_write(UC_X86_REG_SS, (info["ss"] + base_segment) & 0xFFFF)
    emu.reg_write(UC_X86_REG_SP, info["sp"])
    emu.reg_write(UC_X86_REG_ES, psp_segment)
    emu.reg_write(UC_X86_REG_DS, psp_segment)

    try:
        emu.emu_start(0, load_location, 0, MAX_INSNS)
    except UcError as e:
        cs = emu.reg_read(UC_X86_REG_CS)
        ip = emu.reg_read(UC_X86_REG_IP)
        raise RuntimeError(f"emulation failed at {cs:04x}:{ip:04x}: {e}") from e

    cs = emu.reg_read(UC_X86_REG_CS)
    ip = emu.reg_read(UC_X86_REG_IP)
    if cs != base_segment or ip != 0:
        raise RuntimeError(f"did not reach OEP ({cs:04x}:{ip:04x})")

    ss = emu.reg_read(UC_X86_REG_SS)
    sp = emu.reg_read(UC_X86_REG_SP)
    if ss < base_segment:
        raise RuntimeError("invalid SS after unpack")
    ss_rel = ss - base_segment

    unpacked = bytes(emu.mem_read(load_location, info["total_alloc_len"]))
    return unpacked, ss_rel, sp


def build_reloc_table(base0: int, data0: bytes, base1: int, data1: bytes):
    assert base0 < base1 and len(data0) == len(data1)
    diff = base1 - base0
    relocs = []
    for i in range(len(data0) - 1):
        a = data0[i] | (data0[i + 1] << 8)
        b = data1[i] | (data1[i + 1] << 8)
        if ((b - a) & 0xFFFF) == diff:
            relocs.append((i // PARA, i % PARA))
    return relocs


def unrelocate(base: int, data: bytes, relocs):
    out = bytearray(data)
    for seg, off in relocs:
        idx = seg * PARA + off
        val = out[idx] | (out[idx + 1] << 8)
        val = (val - base) & 0xFFFF
        out[idx] = val & 0xFF
        out[idx + 1] = val >> 8
    return bytes(out)


def write_mz(path: Path, stack_ss: int, stack_sp: int, relocs, body: bytes):
    # Minimal MZ with relocation table
    header_paras = 1 + (len(relocs) * 4 + 15) // 16  # at least room for header+relocs
    # Keep it simple: put relocs right after 0x1C area, pad to paragraph
    reloc_off = 0x1C
    header_size = max(0x20, reloc_off + len(relocs) * 4)
    header_paras = (header_size + 15) // 16
    header_size = header_paras * 16

    total = header_size + len(body)
    pages = (total + PAGE - 1) // PAGE
    last = total % PAGE

    hdr = bytearray(header_size)
    hdr[0:2] = b"MZ"
    struct.pack_into("<H", hdr, 2, last)
    struct.pack_into("<H", hdr, 4, pages)
    struct.pack_into("<H", hdr, 6, len(relocs))
    struct.pack_into("<H", hdr, 8, header_paras)
    struct.pack_into("<H", hdr, 10, 0)  # minalloc
    struct.pack_into("<H", hdr, 12, 0xFFFF)  # maxalloc
    struct.pack_into("<H", hdr, 14, stack_ss)
    struct.pack_into("<H", hdr, 16, stack_sp)
    struct.pack_into("<H", hdr, 20, 0)  # IP = 0 (OEP convention of this unpacker)
    struct.pack_into("<H", hdr, 22, 0)  # CS = 0
    struct.pack_into("<H", hdr, 24, reloc_off)
    for i, (seg, off) in enumerate(relocs):
        struct.pack_into("<HH", hdr, reloc_off + i * 4, off, seg)

    path.write_bytes(bytes(hdr) + body)


def unpack(path: Path, out: Path, base0: int = 0x10, base1: int = 0x112):
    raw = path.read_bytes()
    info = parse_header(raw)
    print(f"load_module={info['load_module_len']} total_alloc={info['total_alloc_len']}")
    print(f"entry={info['cs']:04x}:{info['ip']:04x} stack={info['ss']:04x}:{info['sp']:04x}")

    body = raw[info["header_size"] : info["header_size"] + info["load_module_len"]]
    footer = raw[info["header_size"] + info["load_module_len"] :]
    if not footer.startswith(FOOTER[:20]):
        # allow trailing junk after footer
        if FOOTER not in raw[info["header_size"] + info["load_module_len"] :]:
            print("warning: footer not found exactly; continuing")

    print(f"emulate @ {base0:#x}")
    u0, ss0, sp0 = emulate(body, base0, info)
    print(f"emulate @ {base1:#x}")
    u1, ss1, sp1 = emulate(body, base1, info)
    if (ss0, sp0) != (ss1, sp1):
        raise RuntimeError(f"inconsistent stack {ss0:04x}:{sp0:04x} vs {ss1:04x}:{sp1:04x}")

    relocs = build_reloc_table(base0, u0, base1, u1)
    print(f"relocs: {len(relocs)}")
    rest0 = unrelocate(base0, u0, relocs)
    rest1 = unrelocate(base1, u1, relocs)
    if rest0 != rest1:
        raise RuntimeError("unrelocation mismatch")

    write_mz(out, ss0, sp0, relocs, rest0)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else src.with_suffix(".unpacked.exe")
    base0 = int(sys.argv[3], 0) if len(sys.argv) > 3 else 0x10
    base1 = int(sys.argv[4], 0) if len(sys.argv) > 4 else 0x112
    unpack(src, dst, base0, base1)
