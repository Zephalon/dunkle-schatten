// Helper shared by the scripts in this directory (not a script itself).
//
// Ghidra's MZ loader merges neighbouring code segments, so its segment values
// do not match the linker segments used by far calls. The real segment list is
// recovered from the relocation table of the EXE: every fixup points at a word
// holding a segment value.
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Program;

import java.io.File;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.util.TreeSet;

public class LinkerSegments {
    private final TreeSet<Integer> segments = new TreeSet<>();
    private final Program program;
    private final long imageBase; // linear address of load offset 0

    public LinkerSegments(Program program) throws Exception {
        this.program = program;
        this.imageBase = program.getMinAddress().getOffset();
        ByteBuffer exe = ByteBuffer.wrap(Files.readAllBytes(new File(program.getExecutablePath()).toPath()))
            .order(ByteOrder.LITTLE_ENDIAN);
        int relocs = exe.getShort(6) & 0xffff;
        int header = (exe.getShort(8) & 0xffff) * 16;
        int table = exe.getShort(24) & 0xffff;
        for (int i = 0; i < relocs; i++) {
            int off = exe.getShort(table + 4 * i) & 0xffff;
            int seg = exe.getShort(table + 4 * i + 2) & 0xffff;
            int value = exe.getShort(header + seg * 16 + off) & 0xffff;
            if (value < 0xf000) segments.add(value);
        }
        segments.add(0);
    }

    /** Offset of `a` inside the load image. */
    public long loadOffset(Address a) {
        return a.getOffset() - imageBase;
    }

    /** Linker segment containing `a`. */
    public int segmentOf(Address a) {
        return segments.floor((int) (loadOffset(a) >> 4));
    }

    /** Offset of `a` inside its linker segment. */
    public int offsetIn(Address a) {
        return (int) (loadOffset(a) - segmentOf(a) * 16L);
    }

    /** Address of `segment:offset` (linker segment). */
    public Address address(int segment, int offset) {
        return program.getMinAddress().getNewAddress(imageBase + segment * 16L + offset);
    }

    /** Name used across docs and tools: f_SSSS_OOOO. */
    public String functionName(Address entry) {
        return String.format("f_%04x_%04x", segmentOf(entry), offsetIn(entry));
    }
}
