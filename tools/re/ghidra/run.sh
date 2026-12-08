#!/bin/sh
# Analyse an unpacked program (default XP01) with Ghidra headless and export
# decompiled C, one file per code segment, to decompiled/<name> (committed).
# The Ghidra project and log stay in tools/_debug/ghidra (gitignored).
#   sh tools/re/ghidra/run.sh [XP00]
set -e
NAME="${1:-XP01}"
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
OUT="$ROOT/tools/_debug/ghidra"
C="$ROOT/decompiled/$(echo "$NAME" | tr A-Z a-z)"
export JAVA_HOME="${JAVA_HOME:-$(brew --prefix openjdk@25)/libexec/openjdk.jdk/Contents/Home}"
mkdir -p "$OUT/proj"
rm -rf "$C"
"$(brew --prefix ghidra)/libexec/support/analyzeHeadless" "$OUT/proj" "ds-$NAME" \
  -import "$ROOT/original/unpacked/$NAME.unpacked.exe" -overwrite \
  -scriptPath "$ROOT/tools/re/ghidra" \
  -preScript AnalysisOptions.java -postScript SeedFunctions.java -postScript ExportDecomp.java "$C" >"$OUT/run.log" 2>&1
grep -E "SeedFunctions:|ExportDecomp:|SCRIPT ERROR|error:" "$OUT/run.log"
