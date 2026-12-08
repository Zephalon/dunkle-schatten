# Werkzeuge: das Original öffnen und lesen

Wie aus den Originaldateien die Daten des Remakes und das Dekompilat entstehen, und mit
welchen Werkzeugen sich das nachvollziehen lässt. Die Formate stehen in
[DATEN.md](DATEN.md), das Verhalten des Programms in [PROGRAMM.md](PROGRAMM.md).

Python-Umgebung, Ablage der Originale und die Befehle zum Erzeugen stehen im
[README](../../../README.md#daten-und-dekompilat-erzeugen-optional), die Tests unter
[Tests](../../../README.md#tests). Alle Python-Skripte laufen mit `.venv/bin/python`.

## Überblick

```text
original/*.EXE ──unpack:exes──> original/unpacked/*.unpacked.exe ──decompile──> decompiled/
original/RESOURCE/*.DAT ──extract──> public/assets/extracted/
                         (die Extraktion liest auch Tabellen aus den entpackten EXEs)
```

| Pfad | Rolle | im Repository |
| --- | --- | --- |
| `original/` | unveränderte Spieldateien, `original/unpacked/` die entpackten EXEs | nein |
| `tools/unpack_all_exes.py`, `tools/unpack_parsec.py` | EXE-Dateien entpacken | ja |
| `tools/re/` | Skripte, die die Originale lesen ([Übersicht](#skripte-in-toolsre)) | ja |
| `decompiled/xp01/`, `decompiled/xp00/` | Ghidra-Dekompilat von Spiel und Intro, eine Datei je Segment | nein, lokal erzeugt |
| `public/assets/extracted/` | was das Spiel lädt: `images/`, `scene/`, `logic/`, `sound/` | ja |
| `tools/_debug/` | Ghidra-Projekt, DOSBox-Konfiguration, zusammengesetzte Raumbilder (`rooms/`), Bericht der Raum-Extraktion, Screenshots der Tests, Referenzdaten der Tonprüfung | nein |

Die Originale stehen in `.gitignore` und dürfen nicht weitergegeben werden. Eingecheckt ist,
was das Spiel zur Laufzeit lädt. Wer `npm run extract` laufen lässt, überschreibt diese
Dateien; `git status` zeigt danach, was sich geändert hat.

## PRSC: die EXE-Dateien entpacken

`XP00.EXE`, `XP01.EXE`, `XP02.EXE` und `PSMCFG4.EXE` sind mit PRSC gepackte MZ-Programme
(Kennung `PRSC` im MZ-Kopf bei `file+0x1C`). Der Entpacker-Stub gehört zur LZEXE-Familie
(Bitstrom-LZ77).

`npm run unpack:exes` startet `tools/unpack_all_exes.py`. Das entpackt jede EXE unter
`original/` nach `original/unpacked/<NAME>.unpacked.exe` und nutzt dafür
`tools/unpack_parsec.py`: Es lässt den Entpacker des Programms selbst unter Unicorn laufen,
baut die Relocation-Tabelle neu auf und schreibt ein MZ-Programm (Vorbild:
[mthiesen/parsec_exe_unpacker](https://github.com/mthiesen/parsec_exe_unpacker)).
Ghidra braucht es dafür nicht.

PRSC ist nicht der Codec der RIB-Container.

## RIB-Container und Codec

Fast alle Dateien unter `RESOURCE/` bestehen aus RIB-Containern:

```text
+0  "RIB\0"
+4  u32 uncompressedSize   (Größe im Speicher)
+8  gepackte Daten bis zum Ende des RIB
```

Der Kopf hat 8 Byte, alles dahinter ist gepackt. Wo die entpackten Daten mehrere Ressourcen
enthalten (`DIALOG`, `PANELS`, `PLAY00`, Raum-Chunks), beginnen sie mit einem Verzeichnis
aus u32-Wörtern: n Offsets, eine Null, n Größen ([DATEN.md](DATEN.md#ressourcen-tabellen)).
Weil der Codec von hinten und an Ort und Stelle entpackt, stehen die ersten Bytes der
entpackten Daten unverändert am Anfang der gepackten. Darum sieht man das Verzeichnis
schon in der Datei ab `+8` (bei Raum-Chunks als erstes Wort 52 = 13 × 4), und bei einem
Vollbild an `+8`/`+10` die Werte 320 und 200.

**Codec.** Der Lader liest die Datei über die DOS-Hülle bei Load-Offset `0x1E731`; der
Expander liegt bei Load-Offset `0x1E050` (`lcall 0x1E05:0`, `f_1e05_0000`). Er arbeitet
rückwärts: Lese- und Schreibzeiger beginnen am Ende der gepackten bzw. der entpackten
Daten, und er hört auf, sobald der Lesezeiger den Schreibzeiger erreicht. Ein Befehlsbyte
wird nach seinem oberen Halbbyte `h` gelesen, `low` ist das untere:

| Befehl | Wirkung |
| --- | --- |
| `h` ≥ 6 | `h − 2` Bytes aus bereits Geschriebenem kopieren, Abstand `((low << 8) \| Byte) + 2` |
| `h` = 5 | kopieren, Abstand `((low << 8) \| Byte) + 2`, Länge `Byte + 0x0E` |
| `0x40` | Literale, Länge als Wort |
| `0x41` | kopieren, Abstand und Länge als Wort |
| `0x42` | kopieren, Abstand als Wort, Länge `Byte + 0x11` |
| `h` = 4 (sonst) | kopieren, Länge `low + 1`, Abstand aus zwei Bytes |
| `h` = 3 | Literale, Länge `((low << 8) \| Byte) + 0x11` |
| `h` = 2 | Literale, Länge `low + 1` |
| `h` = 1 | ein Byte `((low << 8) \| Byte) + 0x14`-mal |
| `h` = 0 | ein Byte `low + 4`-mal |

Im Real Mode wird ein Puffer am Offset 0 auf Segment − 1, Offset 0x10 normalisiert; der
Decoder darf darum bis zu 16 Null-Bytes vor dem Anfang lesen. Die genaue Bytefolge steht in
`tools/re/rib_codec.py` (`decompress_payload`, `decompress_rib`, `list_rib_chunks`). Der
Port ist gegen die echte Funktion unter Unicorn geprüft (`DIALOG.DAT` und das erste
Vollbild aus `EXTROS`); `npm run test:rib` prüft `DIALOG.DAT` gegen bekannte Werte.

## Bilder über den Originalcode

Der Blit-Bytecode der Bilder ([DATEN.md](DATEN.md#bilder-kopf-und-modi)) ist ein
Zustandsautomat über sechs Sprungtabellen und wird nicht von Hand nachgebaut.
`tools/re/blit_emu.py` führt den echten Code des Grafik-Segments unter Unicorn aus
(Grafik-CS `0x1601`, Einstieg T0 bei IP `0x01DF`, Modus 2 bei IP `0x0530`) und liefert die
Pixel. Grafik-Sektionen sind größer als 64 KB: `blit_emu.py` normalisiert den Zeiger
(`DS += off >> 4`), bevor es ihn an den Blit gibt.

Zum Vergleich mit dem laufenden Original macht `tools/re/vga_to_png.py` aus einem VRAM-Dump
und einer DAC-Palette ein PNG:

```bash
.venv/bin/python tools/re/vga_to_png.py frame.raw palette.pal out.png
```

## Extraktion

`npm run extract` führt alle Schritte in dieser Reihenfolge aus; einzeln heißen sie wie in
der Tabelle.

| npm | Skript | Ergebnis |
| --- | --- | --- |
| `extract:ui` | `extract_ui.py`, `extract_font.py`, `extract_screens.py` | `PLAY00`, `CMBMOU`, `PANELS` als Sheets (`play00.png` 36 Bilder, `cmbmou.png` 14 Zeiger, `panels.png` 22 Icons), `panel.png` (Leiste) und `ui.json`; Schrift (`font.png` Tinte, `font-rim.png` Rand, `font.json`); Vollbilder nach `images/screens/` samt animiertem Logo |
| `extract:logic` | `extract_logic.py` | Raum-Sektionen → `logic/room-NN.json` (NN = Chunk), `DIALOG.DAT` → `logic/dialog.json`, Bericht unter `tools/_debug/logic-report.json` |
| `extract:tables` | `extract_code_tables.py` | Tabellen aus `XP01` und `XP00` → `logic/rooms.json` (Raumtabelle, Handler), `logic/game.json` (Verben, Gegenstände, globale Handler, Panel, Farben, Menü, Intro, Abspann u. a.) |
| `extract:rooms` | `extract_scene.py` | je Raum `scene/room-NN/layer-L.png` (eine Ebene, transparent), `scene/room-NN/sprite-R.png` (Objekt-Sprites) und `scene/room-NN.json`; zur Kontrolle das zusammengesetzte Bild unter `tools/_debug/rooms/` |
| `extract:sound` | `extract_sound.py` | Samples, Musik und Treibertabellen → `sound/sound.json`, `sound/sound.bin` |

In `ui.json` trägt jedes Bild als `i` seine Ressourcennummer. Die Wald-Räume baut
`extract_logic.py` beim Extrahieren aus dem gemeinsamen Chunk zusammen (`compose_room`,
[DATEN.md](DATEN.md#raumtypen-und-omp)).

## Code lesen

**Dekompilat.** `npm run decompile` (`sh tools/re/ghidra/run.sh`) lässt Ghidra headless über
das entpackte `XP01` laufen und schreibt C-Pseudocode nach `decompiled/xp01/seg_SSSS.c`, eine
Datei je Linker-Segment; die Funktionen heißen `f_SSSS_OOOO` wie die Far-Call-Ziele.
`sh tools/re/ghidra/run.sh XP00` tut dasselbe für das Intro (`decompiled/xp00/`). Beides
braucht Ghidra (`brew install ghidra`) und bleibt lokal. Zehn Funktionen dekompiliert Ghidra
nicht; sie stehen als `// FAILED` in der Ausgabe (in Raum-Segmenten `f_0333_015c` und
`f_0485_01c6`, außerdem das Optionsmenü `f_11a0_0451`). Die Skripte in `tools/re/ghidra/`:

- `AnalysisOptions.java` schaltet die Non-Returning-Heuristik ab, die sonst Funktionen abschneidet.
- `SeedFunctions.java` legt Funktionen an, die nur über Zeigertabellen erreicht werden, und
  löst Turbo-C-Switches (`jmp cs:[bx+table]`) als Jump-Table-Override auf.
- `LinkerSegments.java` liefert die echten Segmente aus der Relocation-Tabelle. Ghidras
  eigene Segmentwerte stimmen nicht, weil der MZ-Loader Segmente zusammenlegt.
- `ExportDecomp.java` benennt und exportiert.

**Disassembler.** `.venv/bin/python tools/re/disasm.py <load-offset> <länge>` listet
Maschinencode mit aufgelösten Far-Zielen (`--exe XP00` für das Intro); der Load-Offset ist
`Segment × 16 + Offset`. `tools/re/survey.py` gibt eine Übersicht der Segmente von `XP01`
mit ihren Aufrufzielen und Raum-Modulen. Sprungtabellen liest man mit `struct.unpack_from`
aus dem Load-Image (`disasm.load_image()`).

**Animations-Skripte.** `.venv/bin/python tools/re/anim_disasm.py <chunk|global> [objekt-id]`
listet die Skripte eines Raums oder Karstens Gesten (`global`) mit den Befehlsnamen aus
[PROGRAMM.md](PROGRAMM.md#objekt-animationen).

**Lesehilfen für das Dekompilat:**

- Ghidra zeigt Switch-Fälle nach Adresse, nicht nach Index. Die Reihenfolge steht in der
  Sprungtabelle hinter der Funktion (`disasm.py`).
- Adressen der Form `uRam000337xx` sind DS-Variablen: Offset = Wert − 0x31ef0.
- Fehlt in `seg_SSSS.c` eine Funktion, liest man sie mit `disasm.py` nach.
- Zeichenketten des Programms: `strings original/unpacked/XP01.unpacked.exe`.

## Ton gegen die Originaltreiber prüfen

`npm run check:sound` lässt erst `tools/re/sound_reference.py` laufen: Es führt die
Originaltreiber aus `PSMDRV.DAT` in Unicorn aus (Importe und Hardware als Attrappen) und
schreibt Referenzdaten nach `tools/_debug/`. Danach vergleicht `tools/sound_check.mjs` den
Port in `src/audio/` damit: alle Registerzugriffe des FM-Treibers für jedes Stück bis in den
zweiten Durchlauf, ein einmal gespieltes Stück bis zum Ende, Ein- und Ausblenden, alle
Schläge jeder Schlagzeugspur und den Mischer Byte für Byte für alle 60 Samples.

## DOSBox

Zum Vergleich mit dem laufenden Original (DOSBox 0.74-3-3):

- Konfiguration: `tools/_debug/dosbox/dosbox.conf` (nicht versioniert); sie mountet
  `original/` als `C:` und startet `XP00.EXE`.
- Start unter macOS über LaunchServices:

  ```bash
  open -a DOSBox --args -conf tools/_debug/dosbox/dosbox.conf
  ```

- `PSMCFG4.DAT` muss existieren (`DS1.BAT` oder Direktstart). Eine Attrappe reicht, um an der
  Sound-Abfrage vorbeizukommen; besser ist eine echte Einstellung über `PSMCFG4.EXE`.
- Bildschirmfoto: Ctrl+F5 legt ein PNG im Capture-Ordner von DOSBox ab. Alternativ
  `A000:0000` (64 000 Byte) und die DAC-Palette über einen Debugger-Build sichern und mit
  `vga_to_png.py` umwandeln.

## Skripte in `tools/re/`

| Skript | Zweck |
| --- | --- |
| `rib_codec.py` | RIB-Container entpacken, mit Selbsttest (`npm run test:rib`) |
| `resources.py` | Ressourcen-Tabellen, Paletten, Bilder dekodieren |
| `blit_emu.py` | Sprite-Blit über den Originalcode (Unicorn) |
| `png.py` | PNG-Schreiber ohne Fremdbibliothek |
| `extract_*.py` | Extraktion ([oben](#extraktion)) |
| `disasm.py` | Disassembler für die entpackten Programme |
| `survey.py` | Segment-Übersicht von `XP01` |
| `anim_disasm.py` | Listing der Animations-Skripte |
| `ghidra/` | Headless-Dekompilierung |
| `sound_reference.py` | Soundtreiber in Unicorn, Referenz für `npm run check:sound` |
| `vga_to_png.py` | VRAM-Dump plus DAC-Palette → PNG |

## Bekannte Fallen

| Falle | Richtig |
| --- | --- |
| Near-Call `0x11159 → 0x167E7` | Falscher Treffer: `shr ax,1` enthält `E8` |
| CS_base `0x15400` | Falsch; richtig `0x1601 << 4 = 0x16010` |
| Sprungtabellen bei CS:0 als Code lesen | Die Tabellen sind Daten bei `+0x0A` usw. im Grafik-CS |
| Wort `+8` eines RIB als Kopffeld lesen (Verzeichnisende, Breite) | Ab `+8` beginnen die gepackten Daten; was dort wie ein Verzeichnis oder wie 320 × 200 aussieht, sind die ersten Bytes der entpackten Daten ([RIB-Container](#rib-container-und-codec)) |
| Ein RIB reicht bis zum nächsten `RIB` | Die Länge kommt aus der Ressourcen-Tabelle. Sonst hängen fremde Daten an (bei Vollbildern die Palette), und weil der Codec von hinten entpackt, kommt das Bild verschoben und oben verrauscht heraus |
| Expander `0x13AB` = Container-Decode | Der Expander erzeugt das Zwischenformat eines Sprites, nach dem RIB-Codec |
| Bild-Offset als 16-Bit-`SI` an den Blit geben | Grafik-Sektionen sind größer als 64 KB; den Zeiger normalisieren (`DS += off >> 4`), sonst sind Kacheln und Sprites hinter der Grenze Müll (betrifft Chunk 9 und 19) |
| Ghidra zeigt Datenzugriffe ohne Segment (`*(n + 0x34)`) | Im Disassembly nachsehen: oft ein anderes Segment als `DS` (Ton-Tabellen in `2140`) |
| Ghidra zeigt Raumtabellen-Zugriffe ohne Segment (`*(room*0x34+7)`) | Es ist `204b:…`; der Record beginnt 9 Byte vor den Ausgängen, Wort `+7` ist der Raumtyp |
| `OMP` = Objektzustand je Raum, Slot `30+n` | `OMP` ist der Bauplan der Wald-Räume aus dem gemeinsamen Chunk 19 ([DATEN.md](DATEN.md#raumtypen-und-omp)) |

## Nützliche Konstanten

```text
PRSC magic          file+0x1C
RIB magic           "RIB\0" / 0x00424952
PLX magic           "PLX\0" (FM-Teil eines Musikstücks)
Graphics CS linker  0x1601
Graphics CS load    0x16010
RIB expander        0x1E050 (f_1e05_0000)
DS in Ghidra        Wert − 0x31ef0 = DS-Offset
Mode 13h            320×200 = 64000, +4 Kopf → 64004
DSROOM slots        121 (first u32 / 4): 60 Offsets, 0, 60 Längen
Room chunks         59 (0–58)
```
