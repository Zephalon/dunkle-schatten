// Headless post-script, run before ExportDecomp.
//
// Auto-analysis misses most of the game logic for two reasons:
//  * room handlers are only reached through function-pointer tables, and
//  * Turbo C switches (`shl bx,1; jmp cs:[bx+table]`) cannot be followed in
//    real mode because CS is unknown to the analyzer.
//
// Steps: (1) read every switch table from the bytes, mark it as data and
// disassemble its case targets, (2) create functions at prologues and at code
// that follows a return, (3) attach the case targets to their function as a
// jump-table override so the decompiler sees one function with a switch.
import ghidra.app.cmd.disassemble.DisassembleCommand;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.data.WordDataType;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionIterator;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.Listing;
import ghidra.program.model.mem.Memory;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.pcode.JumpTable;
import ghidra.program.model.symbol.RefType;
import ghidra.program.model.symbol.SourceType;

import ghidra.util.exception.InvalidInputException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

public class SeedFunctions extends GhidraScript {
    private static final byte[][] PROLOGUES = {
        {0x55, (byte) 0x8B, (byte) 0xEC}, // push bp; mov bp,sp
        {(byte) 0xC8, 0, 0, 0}, // enter n,0
    };
    private static final byte[][] PROLOGUE_MASKS = {
        {-1, -1, -1},
        {-1, 0, 0, -1},
    };
    // jmp word ptr cs:[bx + disp16]
    private static final byte[] SWITCH_JMP = {0x2E, (byte) 0xFF, (byte) 0xA7};
    private static final int MAX_CASES = 64;

    private Memory mem;
    private Listing listing;
    private LinkerSegments segs;

    @Override
    public void run() throws Exception {
        mem = currentProgram.getMemory();
        listing = currentProgram.getListing();
        segs = new LinkerSegments(currentProgram);

        Map<Address, ArrayList<Address>> switches = readSwitchTables();
        int created = seedFunctions();
        int attached = 0;
        // Two passes: recreating a function drops overrides already stored in it,
        // so all bodies are extended first and the overrides written afterwards.
        for (Map.Entry<Address, ArrayList<Address>> sw : switches.entrySet()) {
            extendBody(sw.getKey(), sw.getValue());
        }
        for (Map.Entry<Address, ArrayList<Address>> sw : switches.entrySet()) {
            if (writeOverride(sw.getKey(), sw.getValue())) attached++;
        }
        println("SeedFunctions: created " + created + " functions, switch tables " + attached + "/" + switches.size());
    }

    // ---- step 1 -------------------------------------------------------------
    private Map<Address, ArrayList<Address>> readSwitchTables() throws Exception {
        Map<Address, ArrayList<Address>> out = new LinkedHashMap<>();
        for (Address jmp : findAll(SWITCH_JMP, null)) {
            int seg = segs.segmentOf(jmp);
            int table = mem.getShort(jmp.add(3)) & 0xffff;
            ArrayList<Address> targets = new ArrayList<>();
            int limit = caseCount(jmp);
            for (int i = 0; i < limit; i++) {
                Address slot = segs.address(seg, table + 2 * i);
                if (!mem.contains(slot)) break;
                int t = mem.getShort(slot) & 0xffff;
                // Turbo C places the table behind the function, so targets lie before it.
                if (t == 0 || t >= table) break;
                targets.add(segs.address(seg, t));
            }
            if (targets.isEmpty()) continue;

            Address tblStart = segs.address(seg, table);
            listing.clearCodeUnits(tblStart, tblStart.add(2L * targets.size() - 1), false);
            for (int i = 0; i < targets.size(); i++) {
                listing.createData(tblStart.add(2L * i), WordDataType.dataType);
            }
            disasmAt(jmp);
            for (Address t : targets) disasmAt(t);
            out.put(jmp, targets);
        }
        return out;
    }

    // Byte search over all initialized blocks (mask null = exact match).
    private ArrayList<Address> findAll(byte[] pattern, byte[] mask) throws Exception {
        ArrayList<Address> hits = new ArrayList<>();
        for (MemoryBlock block : mem.getBlocks()) {
            if (!block.isInitialized()) continue;
            byte[] data = new byte[(int) block.getSize()];
            block.getBytes(block.getStart(), data);
            for (int i = 0; i + pattern.length <= data.length; i++) {
                boolean match = true;
                for (int k = 0; k < pattern.length && match; k++) {
                    match = ((data[i + k] ^ pattern[k]) & (mask == null ? -1 : mask[k])) == 0;
                }
                if (match) hits.add(block.getStart().add(i));
            }
        }
        return hits;
    }

    // Case count from the preceding `cmp bx, imm8` (83 FB ib), else a safe cap.
    private int caseCount(Address jmp) throws Exception {
        for (int back = 3; back <= 14; back++) {
            Address c = jmp.subtract(back);
            if ((mem.getByte(c) & 0xff) == 0x83 && (mem.getByte(c.add(1)) & 0xff) == 0xFB) {
                return Math.min(MAX_CASES, (mem.getByte(c.add(2)) & 0xff) + 1);
            }
        }
        return MAX_CASES;
    }

    // ---- step 2 -------------------------------------------------------------
    private int seedFunctions() throws Exception {
        int created = 0;
        for (int round = 0; round < 6; round++) {
            int before = created;
            for (int p = 0; p < PROLOGUES.length; p++) {
                for (Address a : findAll(PROLOGUES[p], PROLOGUE_MASKS[p])) {
                    if (seed(a)) created++;
                }
            }
            for (Instruction ins : listing.getInstructions(true)) {
                String m = ins.getMnemonicString();
                if (!m.equals("RETF") && !m.equals("RET")) continue;
                Address next = ins.getMaxAddress().add(1);
                if (mem.contains(next) && startsLikeFunction(next) && seed(next)) created++;
            }
            if (created == before) break;
        }
        return created;
    }

    // Prologue-less functions (no locals, no arguments) start with a register
    // push or directly with their first statement: a far call, a load, a compare.
    private static final int[] FIRST_OPCODES = {
        0x9A, 0xA0, 0xA1, 0xB8, 0x8B, 0x8A, 0x83, 0x80, 0xC6, 0xC7, 0x33, 0x2B, 0x6A, 0x68, 0xFF, 0xC8, 0x1E, 0x06,
    };

    private boolean startsLikeFunction(Address a) throws Exception {
        int b = mem.getByte(a) & 0xff;
        if (b >= 0x50 && b <= 0x57) return true;
        for (int op : FIRST_OPCODES) if (op == b) return true;
        return false;
    }

    private boolean seed(Address a) {
        if (listing.getFunctionContaining(a) != null) return false;
        if (listing.getDefinedDataContaining(a) != null) return false;
        if (listing.getInstructionAt(a) == null) {
            if (listing.getInstructionContaining(a) != null) return false; // mid-instruction
            disasmAt(a);
            if (listing.getInstructionAt(a) == null) return false;
        }
        return createFunction(a, null) != null;
    }

    // ---- step 3 -------------------------------------------------------------
    private Function owner(Address jmp) {
        Function fn = listing.getFunctionContaining(jmp);
        if (fn != null) return fn;
        // Body was cut short before the jump: it belongs to the function starting before it.
        FunctionIterator before = listing.getFunctions(jmp, false);
        Function prev = before.hasNext() ? before.next() : null;
        return prev != null && segs.segmentOf(prev.getEntryPoint()) == segs.segmentOf(jmp) ? prev : null;
    }

    private void extendBody(Address jmp, ArrayList<Address> targets) throws Exception {
        Instruction ins = listing.getInstructionAt(jmp);
        if (ins == null) {
            // A wrong earlier disassembly overlaps the jump: redo it at the right offset.
            listing.clearCodeUnits(jmp, jmp.add(4), false);
            new DisassembleCommand(jmp, null, true).applyTo(currentProgram, monitor);
            ins = listing.getInstructionAt(jmp);
        }
        Function fn = owner(jmp);
        if (ins == null || fn == null) return;
        for (Address t : targets) {
            ins.addOperandReference(0, t, RefType.COMPUTED_JUMP, SourceType.ANALYSIS);
        }
        Address entry = fn.getEntryPoint();
        removeFunction(fn);
        createFunction(entry, null);
    }

    private boolean writeOverride(Address jmp, ArrayList<Address> targets) {
        Function fn = owner(jmp);
        try {
            if (fn == null) throw new InvalidInputException("no function");
            new JumpTable(jmp, targets, true, 0).writeOverride(fn);
            return true;
        } catch (InvalidInputException e) {
            println("  switch at " + segs.functionName(jmp) + " skipped: " + e.getMessage());
            return false;
        }
    }

    private void disasmAt(Address a) {
        if (listing.getInstructionContaining(a) == null && listing.getDefinedDataContaining(a) == null) {
            new DisassembleCommand(a, null, true).applyTo(currentProgram, monitor);
        }
    }
}
