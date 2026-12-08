// Headless pre-script. The non-returning-function heuristic misfires on this
// binary and cuts function bodies after ordinary far calls, so it is disabled.
import ghidra.app.script.GhidraScript;

public class AnalysisOptions extends GhidraScript {
    @Override
    public void run() throws Exception {
        setAnalysisOption(currentProgram, "Non-Returning Functions - Discovered", "false");
    }
}
