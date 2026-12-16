# Trivia aus den Originaldaten

Was beim Zerlegen von „Dunkle Schatten“ (1994) nebenbei aufgefallen ist: versteckte Schalter,
Reste aus der Entwicklung, Code und Daten, die das Spiel nie benutzt. Alles ist aus
`original/` und dem Dekompilat belegt; die Fundstelle steht jeweils dabei. Was nur vermutet ist,
ist als **Annahme** markiert.

**Entwickler-Kommentare gibt es keine.** Die Programme sind kompiliertes Turbo C, Kommentare
aus dem Quelltext sind nicht mehr enthalten. Was der Sache am nächsten kommt, sind die Texte
in den Programmen selbst (Hilfetexte, Fehlermeldungen, Debug-Ausgaben), und davon gibt es
einige.

---

## 1. Versteckte Startschalter in XP01

Das eigentliche Spiel (`XP01.EXE`) kennt acht Schalter für die Kommandozeile, die nirgends
dokumentiert sind. Ihre Namen stehen nicht im Klartext in der EXE, sondern **verschleiert**,
zerlegt in zwei Hälften. Das erste Zeichen jeder Hälfte sagt, wie sie zu lesen ist
(`f_04e3_0649`):

| Präfix | Bedeutung | Beispiel in der EXE | ergibt |
| --- | --- | --- | --- |
| `a` | rückwärts lesen | `apmuJ` | `Jump` |
| `b` | jedes Zeichen um eins zurück (Caesar −1) | `bDifbu` | `Cheat` |
| `c` | ersten Buchstaben groß | `cstat` | `Stat` |
| anderes | Präfix weglassen | `*High` | `High` |

`f_04e3_070b` setzt die zwei Hälften zusammen, stellt ein `#` davor und sucht das Ergebnis
genau so (Groß- und Kleinschreibung zählt) unter den Parametern (`f_04e3_0756`). Das Ergebnis
landet als Bitmaske in `DS:0x1edc`:

| Schalter | Bits | Wirkung |
| --- | --- | --- |
| `#JumpCheat` | `0x01` | F2 öffnet einen **Raumwähler** („Raum %2d : %s [Esc] [Enter]“, `f_0eb9_04d1`), F10 beendet das Spiel sofort, ohne Abspann |
| `#KillDiag` | `0x02` | Shift-F3 bricht ein laufendes Gespräch ab (`f_0cfd`, Taste `0x403`) |
| `#MemStat` | `0x08` | schreibt beim Beenden `XP01STAT.DMP`: freier Speicher („Base“, „Max“, „Need“ in KB) und der letzte Raum |
| `#HighSpeed` | `0x10` | im Optionsmenü eine vierte, schnellste Laufstufe „\*\*\*\*“; ein Klick beendet eine Sprechblase sofort statt nach einer Restzeit |
| `#RaumInfo` | `0x20` | zeigt den Raumnamen in der Satzzeile |
| `#MasterCheat` | `0x803f` | alles oben, dazu Bit `0x04` und Bit `0x8000` (siehe unten) |
| `#MasterBug` | `0x7fff` | alle Debug-Bits außer `0x8000` |
| `#DeBug` | `0xffff` | alles |

Bit `0x04` hat keinen eigenen Schalter. Mit ihm gibt **Shift-F2 (Taste `0x402`) alle
22 Gegenstände** auf einmal ins Inventar (`0eb9:11e7`, Schleife über `f_0c3f_095c`).

Bit `0x8000` ist der Entwicklermodus: Das Spiel lädt dann nicht aus `DSROOM.DAT` und
`DIALOG.DAT`, sondern aus losen Arbeitsdateien unter `RESOURCE.TMP\` (`DIALOG.DLX`,
`PITEMS.DLX`, `RDAT\GLOBAL.ANI`, `RDAT\ROOM%%…`). Fehlt `RESOURCE.TMP\DIALOG.DLX`, schaltet das
Spiel das Bit stillschweigend wieder ab (`f_04e3_030d`). Die Fehlermeldungen „.ANI defekt“ und
„RDO fehlt!“ gehören zu diesem Weg.

Bit `0x4000` stellt bei jedem Raumwechsel den Timer-Baustein um (`f_1950_166d(0xffff)`).
**Annahme:** ein Testmodus für langsame Rechner; die Wirkung ist nicht geprüft.

Dazu kommt ein offener Schalter `/TEST` (Bit `0x100`): Fehlt einem Raum ein Gespräch, schreibt das
Spiel statt eines Ersatztexts eine Zeile `!NULLDLG: D<Raum>_<Nummer>.DCS` nach `NULLDLG.LST`. So
ließ sich vor der Auslieferung prüfen, welche Gesprächsdateien noch fehlen.

Die Startdatei `DS1.BAT` reicht bis zu fünf Parameter an `XP00` und `XP01` durch
(`xp01.exe %1 %2 %3 %4 %5`), die Schalter ließen sich 1994 also direkt beim Start angeben. Im
Remake sind sie nicht portiert ([PORT.md](../remake/PORT.md#bewusste-abweichungen-und-annahmen)).

## 2. „Oha!“ – die Hilfe zu `/?` im Intro-Programm

`XP00.EXE` (Intro und Startmenü) antwortet auf `/?` mit:

> Oha!
> "/?" eingegeben?
> Na, gut...
>
> Klar gibt's ein paar Kommandozeilen-Parameter!
> /VERSION            Versionsmeldung ausgeben.
> /JUKEBOX            Hidden Jukebox aktivieren.
> /TEXT:<ZAHL>        Textschatten (8 bis 24).

- **Die „Hidden Jukebox“ gibt es wohl nicht.** `/JUKEBOX` steht in `XP00` nur in diesem Hilfetext,
  als eigener String zum Vergleichen kommt er weder dort noch in `XP01` vor. **Annahme:** Die
  Funktion war geplant oder ist vor der Auslieferung entfernt worden; die Hilfe blieb stehen.
- `/TEXT:<ZAHL>` wirkt erst in `XP01`: Der Wert (nur 8 bis 24 wird angenommen) bestimmt den
  Verlauf einer Schattierungstabelle (`f_0724_0360(0, 0, DS:0x21a)`), also wie stark der Schatten
  hinter der Schrift abdunkelt.
- `/FXOFF` steht in `XP00` als eigener String, aber nicht in der Hilfe. **Annahme:** schaltet die
  Geräusche ab.

## 3. Reste und unbenutzte Teile

- **Raum 20 gibt es nicht als Raum.** Die Raumtabelle springt von 19 („In der Ruine“) auf 21
  („Schuppen“). Sein Datenblock (DSROOM-Slot 20, Chunk 19) ist der **Bauplan des Walds**: Aus ihm
  setzt das Spiel den Wald (Raum 23) und die 30 namenlosen Labyrinth-Räume 30–59 zusammen
  ([DATEN.md](DATEN.md#raumtypen-und-omp)).
- **Raum 0 heißt „Extro“**: der Abspann, im Raumwähler als erster Eintrag. Die drei Räume des
  Finales heißen intern schlicht „F1“, „F2“, „F3“, die drei Szenen im Jugendzentrum „JZ(1)“ bis
  „JZ(3)“.
- **Dateien, die nie ausgeliefert wurden:** `XP00` kennt noch `RESOURCE\ROOM%%.DAT`,
  `PMUSIC.DAT` und `PSAMPL.DAT`, `XP01` sucht `PLAY0%.DAT` (ausgeliefert ist nur `PLAY00.DAT`).
  **Annahme:** Reste einer früheren Aufteilung der Daten, bevor alle Räume in `DSROOM.DAT`
  zusammengefasst wurden.
- **Vorgesehen, aber nie benutzt:** die greifende Hand unter den Mauszeigern
  ([PROGRAMM.md](PROGRAMM.md#mauszeiger)), gesperrte Kanten im Wegenetz und Akteur-Typ 3
  ([PROGRAMM.md](PROGRAMM.md#zeit-laufen-figur)), das Warten auf den Timer als Ergebnis 11 eines
  Handlers ([PROGRAMM.md](PROGRAMM.md#satz-und-handler-ergebnisse)) und der Rhythmus-Modus des
  OPL2-Chips in der Musik ([PROGRAMM.md](PROGRAMM.md#ton-die-treiber)).
- **„Dummy“:** Die Liste der einsetzbaren Wörter (`tools/texte/spiel.txt`) hat zwei Einträge,
  „Dummy“ und „FAIRSTÄNDNIS“. Der erste ist ein Platzhalter, der im Spiel stehen geblieben ist.
- **Gespräche ohne Auftritt:** Zehn Gespräche liegen fertig in den Daten und laufen nie, weil kein
  Code sie aufruft oder der nötige Zustand nie gesetzt wird. Darunter eine zweite Fassung des Abends
  nach dem Brand („Ich hab so 'ne Wut auf die Schweine, die das Haus vom Sefa angezündet haben. Am
  liebsten würd ich… Ach, lassen wir's lieber.“), zwei Ausreden zu Ralf auf der Stadtkarte und die
  Antworten „Ohne Gewalt kommen wir garantiert weiter.“ und „Das Ding ist für Schrauben da!“.
  Liste, Gründe und Methode: [`belege/gespraeche.md`](../belege/gespraeche.md).
- **Ein Satz, den man 1994 nicht sehen konnte:** „Äh, Mutti?“ in der Küche gibt es nur, solange die
  Mutter in ihrer Anfangslaune ist. Das erste Gespräch schickt Karsten aber sofort aus der Wohnung,
  und danach ist sie fort. Im Remake erscheint der Satz nur mit `?stay=1`.
- **Vierte Laufstufe:** Das Optionsmenü hat für „Spielerbewegung“ vier Stufen; die schnellste
  („\*\*\*\*“) wird übersprungen, außer mit `#HighSpeed` ([PROGRAMM.md](PROGRAMM.md#optionsmenü)).

## 4. Witz in den Rückfragen

Fehlt ein Gespräch, springt ein Ersatztext ein (global 19). Karsten schimpft dann selbst:

> \* Grr! \* Diese Programmierer mal wieder! \* Wüt! \* Haben doch tatsächlich vergessen, den
> vorgesehenen Dialog einzubauen! \* Schnauf! \* Und ich stehe jetzt da und weiß nicht, was ich hier
> sagen soll! Na ja, wenns die Programmierer vergessen haben, kanns ja auch nichts allzu Wichtiges
> sein… \* Brüll! \* IST ABER TROTZDEM ÄRGERLICH, IHR FAULPELZE VON DER PROGRAMMABTEILUNG!

Im fertigen Spiel kommt er nie vor: Jedes Gespräch, das angefordert wird, ist auch vorhanden.

Die Sicherheitsabfragen im Optionsmenü antworten nicht mit „Ja/Nein“:

| Frage | Ja | Nein |
| --- | --- | --- |
| Wirklich abspeichern? | Na klar! | Nein, doch nicht! |
| Tatsächlich neu einladen? | Aber hundertprozentig! | Nein, war ein Versehen! |
| Schon aufhören? | Tja, muß leider sein! | Huch, hab' mich geirrt! |
| Vorher noch den Spielstand speichern? | Natürlich, ist doch klar! | Nein! |

Wenn das Telefon im Wohnzimmer klingelt, zieht das Spiel einen zufälligen Anrufer aus einer
eigenen Liste: der Kleintierzuchtverein, Familie Penzelklöt, das Amt für Denkmalschutz, der
Fanclub der Roten Dosen, die Frau Klorbinger, ihre „liebe Großmutter“, das städtische Finanzamt
oder die Weihnachtsmannvermittlung (`src/engine/rooms/wohnzimmer.ts`, Dialoge 11–13).

Das Optionsmenü kennt neben „Maus schnell / normal / langsam“ auch **„Maus vertikal langsam“**
und **„Maus horizontal langsam“**.

## 5. Herkunft und Technik

- **Auftraggeber:** Herausgeber ist das Bundesministerium des Innern, das Spiel lief „im Rahmen
  der FAIRSTÄNDNIS-Kampagne“. Konzeption und Beratung: Platzer Kommunikation (München), Umsetzung:
  The Art Department WA (Bochum). So steht es im Abspann, der in `XP00` und `XP01` je einmal
  vollständig liegt.
- **„A PARSEC Production“** steht am Ende jeder gepackten EXE. Es ist die Kennung des EXE-Packers
  (`tools/unpack_parsec.py`), kein Studio: Abspann und extrahierte Texte nennen Parsec nicht.
- **Eigene Soundbibliothek:** Musik und Geräusche laufen über das „PSM 2.00 Soundsystem,
  Copyright (C) 1988–1994, Norbert Schmidt & Jochen Heß“, also vom Programmierer und vom
  Komponisten des Spiels selbst. Das Einstellprogramm `PSMCFG4.EXE` ist ein allgemeines Werkzeug
  („kann von jedem Produzenten benutzt werden, der das PSM Soundsystem lizensiert“) und warnt, dass
  „viele Soundkarten, die sich mit dem Zusatz ‚16‘ schmücken“, in Wahrheit nur Soundblaster-Pro-
  kompatibel seien.
- **Compiler:** Alle vier Programme tragen „Turbo-C – (c) 1988 Borland Intl. modified 1989 by
  Palladix“, eine angepasste Laufzeitbibliothek.
- **Mindestanforderung:** 286er, DOS 3.30, VGA, etwa 550 KB freier Hauptspeicher, 1,7 MB auf der
  Festplatte. „Das Spiel läuft am besten ab 80386/33 und mit einem Soundblaster“ (`INFO.DOK`).
- **Ein Druckfehler in der Anleitung:** Der letzte Tipp in `INFO.DOK` lautet „Gewalt ist ist
  niemals eine Lösung.“
- **Ein Tipp gegen das Labyrinth:** `INFO.DOK` verrät, wie man aus dem Wald kommt: „drei- oder
  viermal durch das Gestrüpp“. Im Code zählt der Wald dafür Entfernungen zu drei Ausgangsräumen
  ([PROGRAMM.md](PROGRAMM.md#der-wald-und-das-labyrinth)).
- **Hotline:** Montag bis Freitag, 15 bis 18 Uhr, unter einer Bochumer Nummer (`INFO.DOK`).
- **Alle Dateien sind auf den 24.10.1994, 20:00 Uhr datiert** (`FILES.DOK`): ein einheitlich
  gesetzter Zeitstempel für die Auslieferung.

---

Fundstellen nachlesen: Strings mit `strings original/unpacked/XP01.unpacked.exe`, Code im
Dekompilat (`npm run decompile`, Funktionen in `decompiled/xp01/seg_SSSS.c`), Maschinencode mit
`.venv/bin/python tools/re/disasm.py <offset> <länge>`.
