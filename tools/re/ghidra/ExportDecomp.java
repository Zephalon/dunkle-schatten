// Headless post-script: writes decompiled C of every function, one file per
// code segment, into the directory given as first script argument.
// Function names are kept as SSSS_OOOO (segment_offset) so they match the
// far-call targets printed by tools/re/disasm.py and survey.py.
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.listing.Function;
import ghidra.program.model.symbol.SourceType;

import java.io.File;
import java.io.PrintWriter;
import java.util.Map;
import java.util.TreeMap;

public class ExportDecomp extends GhidraScript {
    @Override
    public void run() throws Exception {
        File outDir = new File(getScriptArgs()[0]);
        outDir.mkdirs();
        LinkerSegments segs = new LinkerSegments(currentProgram);

        // Name first, so callers show the final names of their callees.
        for (Function f : currentProgram.getFunctionManager().getFunctions(true)) {
            if (f.getSymbol().getSource() == SourceType.DEFAULT) {
                f.setName(segs.functionName(f.getEntryPoint()), SourceType.ANALYSIS);
            }
        }
        DecompInterface decomp = new DecompInterface();
        decomp.openProgram(currentProgram);
        Map<String, PrintWriter> files = new TreeMap<>();
        int ok = 0, failed = 0;
        for (Function f : currentProgram.getFunctionManager().getFunctions(true)) {
            String seg = String.format("%04x", segs.segmentOf(f.getEntryPoint()));
            DecompileResults r = decomp.decompileFunction(f, 60, monitor);
            PrintWriter w = files.computeIfAbsent(seg, k -> open(new File(outDir, "seg_" + k + ".c")));
            if (r.decompileCompleted()) {
                w.println(r.getDecompiledFunction().getC());
                ok++;
            } else {
                w.println("// FAILED " + f.getName() + ": " + r.getErrorMessage());
                failed++;
            }
        }
        files.values().forEach(PrintWriter::close);
        println("ExportDecomp: " + ok + " functions, " + failed + " failed");
    }

    private static PrintWriter open(File f) {
        try {
            return new PrintWriter(f, "UTF-8");
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
