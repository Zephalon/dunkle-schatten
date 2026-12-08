# Dokumentation

Drei Teile: was im Original steckt und wie es entschlüsselt wurde (`re/`), wie das Remake es
nachbaut und was darüber hinausgeht (`remake/`), und die Auswertungen, auf die sich beides stützt
(`belege/`). Installation, Start und Tests stehen im [README](../../README.md) des Projekts.

## Lesereihenfolge

Wer verstehen will, wie das Spiel entschlüsselt wurde:

1. [re/WERKZEUGE.md](re/WERKZEUGE.md): die Werkzeugkette vom Entpacken der EXE-Dateien über
   das Containerformat RIB bis zu Ghidra und DOSBox. Hier beginnt jede Untersuchung.
2. [re/DATEN.md](re/DATEN.md): wie die Dateien des Spiels aufgebaut sind (Räume, Bilder,
   Paletten, Dialoge, Ton).
3. [re/PROGRAMM.md](re/PROGRAMM.md): wie das Originalprogramm arbeitet (Verben, Dialoge,
   Animationen, Laufen, Panel, Ton, Intro und Abspann).
4. [re/TRIVIA.md](re/TRIVIA.md): Nebenfunde, versteckte Schalter, Unbenutztes.

Wer verstehen will, wie das Remake entstand und was es anders macht:

1. [remake/PORT.md](remake/PORT.md): Regeln und Vorgehen des 1:1-Ports, Bausteine der Engine,
   Tests, bewusste Abweichungen, bekannte Fehler.
2. [remake/KONZEPT.md](remake/KONZEPT.md): die Ebenen über dem Port (Basis, Komfort,
   Tippfehler, Einordnung), die Fassungen und die Entscheidungen dahinter.
3. [remake/SPIELPLUS.md](remake/SPIELPLUS.md): die Erweiterung Spiel+ mit ihren neuen Texten,
   ihren Regeln und ihrer Technik.
4. [remake/FIGURENBIBEL.md](remake/FIGURENBIBEL.md): was das Original über Figuren, Orte und
   Zeit sagt und was Spiel+ dazu festlegt. Grundlage jedes neuen Texts.
5. [remake/FAKTEN-EINORDNUNG.md](remake/FAKTEN-EINORDNUNG.md): die Belege für jede Aussage auf
   den Tafeln „Damals – heute“ und im Glossar.
6. [remake/INHALT.md](remake/INHALT.md): worum es im Spiel geht, ohne Spoiler.

Die Texte selbst liegen in [`tools/texte/`](../texte/README.md), die Skripte für die
Extraktion in [`tools/re/`](../re/README.md).

## Belege

| Datei | Inhalt |
| --- | --- |
| [belege/gespraeche.md](belege/gespraeche.md) | Gespräche, die nie laufen, geprüft am Port und am Maschinencode |
| [belege/erreichbarkeit.md](belege/erreichbarkeit.md) | wer an welchem Punkt des Lösungswegs ansprechbar ist (`npm run report:reach`) |
| [belege/geben.md](belege/geben.md) | was kommt, wenn Karsten wem was gibt (`node tools/reach_give.mjs`) |
| `belege/dsroom.txt`, `belege/dialog.txt` | fester Index der Originaltexte; andere Dokumente zitieren seine erste Spalte |

## Begriffe

- **Port:** der 1:1-Nachbau des Originalprogramms in `src/engine/`. Seine Ausgaben bleiben original.
- **Hülle:** die React-Oberfläche in `src/ui/` um die Engine.
- **Fassung:** Erweitert, Original oder Wie 1994, gewählt vor dem Spiel.
- **Spiel+:** die neuen Texte, nur in der Fassung Erweitert.
- `f_SSSS_OOOO`: eine Funktion des Originals (Segment und Offset in `XP01`); Raum-Handler im
  Port heißen genauso. `DS:0xNNNN`: ein Zustands-Byte im Datensegment des Originals.
