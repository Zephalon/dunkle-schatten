# Datenformate des Originals

Wie die Dateien von „Dunkle Schatten“ (1994) aufgebaut sind. Wie sie gelesen und
extrahiert werden, steht in [WERKZEUGE.md](WERKZEUGE.md), wie das Programm sie benutzt, in
[PROGRAMM.md](PROGRAMM.md). Funktionen heißen `f_SSSS_OOOO` (Linker-Segment und Offset in
`XP01`), Variablen `DS:0xNNNN` (Offset im Datensegment).

## Dateien des Spiels

| Datei | Inhalt |
| --- | --- |
| `DS1.BAT` | Startdatei: erst `XP00.EXE`, dann `XP01.EXE` |
| `XP00.EXE` | Intro und Startmenü ([PROGRAMM.md](PROGRAMM.md#vor-dem-spiel-das-intro)) |
| `XP01.EXE` | das Spiel samt Abspann |
| `XP02.EXE` | Betrachter für `INFO.DOK` |
| `PSMCFG4.EXE`, `PSMCFG4.DAT` | Einstellprogramm der Soundkarte und seine Einstellungen |
| `RESOURCE/DSROOM.DAT` | alle Räume: Bild, Wegenetz, Hotspots, Dialoge, Skripte |
| `RESOURCE/DIALOG.DAT` | globale Dialoge und Karstens Gesten-Skript |
| `RESOURCE/PLAY00.DAT` | Karstens Figur |
| `RESOURCE/PANELS.DAT` | Icons der Gegenstände, Palette der Leiste |
| `RESOURCE/CMBMOU.DAT` | Mauszeiger und Schrift |
| `RESOURCE/INTROS.DAT`, `EXTROS.DAT` | Vollbilder von Intro und Abspann |
| `RESOURCE/PSMDRV.DAT`, `PSMP2L.DAT` | Soundtreiber; Samples und Musik |

Die vier EXE-Dateien sind mit PRSC gepackt, fast alle Daten mit dem RIB-Codec
([WERKZEUGE.md](WERKZEUGE.md#rib-container-und-codec)).

## DSROOM.DAT

Die Datei beginnt nicht mit `RIB`, sondern mit einer Tabelle aus u32-Wörtern. Ihre Länge
ergibt sich aus dem ersten Wort: `firstOffset / 4` = 121 Wörter. Die Slots 0–59 sind Offsets,
Slot 60 ist 0, die Slots 61–120 sind die Längen der Slots 0–59 (nachgerechnet). Das ist
dasselbe Verzeichnismuster wie in den Ressourcen-Tabellen (n Offsets, Null, n Größen).
An einem Offset steht ein RIB, manchmal mit dem Präfix `NULLPTR\r\n` davor. Es gibt 59
verschiedene Chunks (0–58).

Raum `n` lädt Slot `n`, also RIB-Chunk `n − 1` (Lader `f_0766_010a`). Für den Wald
(Raum 23) und das Labyrinth (Räume 30–59) enthält der Chunk nur die Sektion `OMP`; Bild und
Logik kommen aus Chunk 19 ([Raumtypen und `OMP`](#raumtypen-und-omp)).

## Raum-Chunk: die Sektionen

Ein entpackter Raum-Chunk beginnt mit 13 × u32: sechs Sektions-Offsets, eine Null, sechs
Größen. `extract_logic.py` liest alle Sektionen und prüft dabei jede Strukturannahme
(Bericht unter `tools/_debug/logic-report.json`).

| # | Inhalt | Format |
| --- | --- | --- |
| 0 | Wegenetze | Wort 0 = Anzahl Plätze, ab Byte 4 je Platz 46 Byte: Knoten- und Kantenzahl, Far-Zeiger auf beide Tabellen, dann Laufzeit-Zustand der Figur. Jeder Platz hat ein eigenes Netz; Karsten läuft auf Platz 0. Knoten à 16 Byte: `x, y, scale, layer, id, firstEdge`, dazu zwei Arbeitswörter der Wegsuche. Kanten à 16 Byte: `a, b, nextA, nextB, blocked, length, vertical, layer` |
| 1 | Animations-Skripte | `"AN"`, u16, dann u32-Offsets bis 0; Aufbau in [PROGRAMM.md](PROGRAMM.md#objekt-animationen) |
| 2 | `OMP` („Object Map“) | Kopf 0x20 Byte (`OMP\0`, Anzahl, Flag-Wort), dann 28-Byte-Einträge. Nur in den 31 kleinen Chunks ohne Grafik ([Raumtypen und `OMP`](#raumtypen-und-omp)) |
| 3 | Dialoge | Verzeichnis (Offsets, 0, Größen) von `II`-Blöcken. Block = `II`, u16 n, n × `u16 kind, u16 ?, u16 start, u16 branchAt`; bei `branchAt` steht `u16 count, u16 target[count]`. 236 nicht leere Blöcke, alle Sprungziele gültig. Der Text ist ein Strom mit Steuercodes ([PROGRAMM.md](PROGRAMM.md#schrift-und-sprechtext)) |
| 4 | Hotspots | Kopf 8 Byte (Anzahl bei +6), Einträge à 46 Byte: `u32 ?, u32 ?, i16 x, y, w, h, u8 id, u8 flags, u32 name, u32 label, 5 × u32 Antworttext`. 132 Hotspots, alle Zeiger gültig |
| 5 | Grafik (`RDV1.00`) | [Raumbilder](#raumbilder) |

**Wegenetz:** Knoten-`id` ist eine Hotspot-ID (Standpunkt davor), ID + 2000 (Punkt hinter
einem Ausgang), `0x7f` (Startpunkt ohne Ausgang); negative Werte sind reine Wegpunkte.
`scale` ist die Figurengröße (256 = volle Größe), `layer` die Ebene, in der die Figur dort
steht.

**Hotspot-Flags:** Das Low-Nibble ist die Klasse (1 Tür, 2 Person, 3 Ort auf der Karte,
4 zum Öffnen …), Bit 4–5 die Blickrichtung am Hotspot (0 hoch, 1 rechts, 2 runter, 3 links).
Von den fünf Antworttexten sind `[1]` Benutze, `[2]` Betrachte, `[3]` Sprich mit, `[4]` Nimm;
wofür `[0]` steht, ist ungeklärt. Das Bild des Hotspots im Speicher beschreibt
[PROGRAMM.md](PROGRAMM.md#verdrahtung-der-räume-und-verb-system).

Bedingungen und Wirkungen (Gegenstand nehmen, Zustands-Bytes, Tageswechsel) stehen nicht in
diesen Daten, sondern im Code der Raum-Module ([PROGRAMM.md](PROGRAMM.md#wo-die-spiellogik-liegt)).

## Ressourcen-Tabellen

`PLAY00`, `CMBMOU` und `PANELS` sind je ein RIB, dessen entpackte Daten mit einem
Verzeichnis beginnen wie ein Raum-Chunk: n Offsets, Null, n Größen. `INTROS.DAT` und
`EXTROS.DAT` haben dasselbe Verzeichnis, sind aber nicht als Ganzes gepackt
([Vollbilder](#vollbilder)). Eine Ressource ist entweder eine Palette (`u8 erster Index,
u8 Anzahl`, dann 6-Bit-RGB) oder ein Bild ([Bilder](#bilder-kopf-und-modi)).
`tools/re/resources.py` liest die Tabellen.

| Datei | Inhalt |
| --- | --- |
| `PLAY00` | Ressource 0 Palette, 1–36 Karsten (Bildmodus 2): 1–7 von hinten, 8–14 nach rechts, 15–21 von vorn (je sechs Lauf-Frames und ein Steh-Frame), 22–36 Gesten. Links ist rechts gespiegelt |
| `CMBMOU` | Ressource 0 Palette, 14 Mauszeiger (Bildmodus 2), Ressource 15 die Schrift |
| `PANELS` | Ressource 0 die Leiste (320 × 72), 1 ihre Palette, ab 2 die 22 Icons der Gegenstände (Bildmodus 1) |

Welche Geste welche Bilder nutzt, sagt Karstens Gesten-Skript
([PROGRAMM.md](PROGRAMM.md#schrift-und-sprechtext), „Karstens Gesten“). Gegenstand n zeigt
Ressource `Byte[DS:0x4c9 + n + 1] + 2` von `PANELS`; die beiden Lampen teilen ein Icon.
Aufbau der Mauszeiger: [PROGRAMM.md](PROGRAMM.md#mauszeiger), der Schrift:
[PROGRAMM.md](PROGRAMM.md#schrift-und-sprechtext).

## Palette

Die 256 Farben setzt das Spiel aus Paletten-Ressourcen zusammen (`f_0590_0a1f` lädt jede an
ihren Startindex, Master-Puffer `DS:0x1974`):

| Indizes | Quelle |
| --- | --- |
| 0–127 | aktueller Raum (Ressource 0 der Raumgrafik) |
| 128–159 | Figuren: `PLAY00` Ressource 0. Auch Raumfiguren und farbige Raumdetails nutzen sie |
| 160–191 | Leiste: `PANELS` Ressource 1 (das Spiel leitet daraus zwei Helligkeitsstufen ab, `f_0c1c_0202`) |
| 224–255 | Mauszeiger: `CMBMOU` Ressource 0 |

192–223 gehören keiner Datei. Das Programm setzt sie selbst, wenn es sie braucht
(`0xc0…0xcf` beim Verlassen eines Raums, siehe
[PROGRAMM.md](PROGRAMM.md#raumwechsel-die-bildeffekte); `0xc0`, `0xc1` im Optionsmenü).
Vollbilder bringen ihre eigene Palette mit.

## Bilder: Kopf und Modi

Jedes Bild beginnt mit `u16 width, u16 height, u8 mode, 3 Byte pad`, danach ab `+8` der
Datenstrom. Ein rohes Bild hat nur `u16 width, u16 height` und `w × h` Bytes. Gezeichnet wird
mit dem Grafik-Code von `XP01` (Linker-Segment `0x1601`, Load-Offset `0x16010`); die
Blit-Einrichtung `0x10DF` verzweigt nach `mode` (bx = `cs:[0x116]` = 0):

| mode | Routine | Bedeutung | Vorkommen |
| --- | --- | --- | --- |
| 0 | `cs:[0x8a]` = `0x02f3` → Kopierschleife `0x16401` | rohes Rechteck (`rep movsb` je Zeile, plus Zeilenrest) | Kacheln der Raumbilder |
| 1 | `cs:[0x6a]` = `0x01df` (T0) | transparenter Sprite-Blit | Kacheln, Objekte, Icons, Schrift |
| 2 | IP `0x0530` | transparenter Sprite-Blit | Karsten (`PLAY00`), Mauszeiger (`CMBMOU`) |

Weitere Modi haben eigene Handler (`cs:[0x90…0xd0]`); die Extraktion dekodiert nur die Modi
0 bis 2 (`decode_image` in `resources.py`).

**Blit-Bytecode.** Ein Befehlswort wird mit `lodsw` gelesen; `AH` ist der Opcode (gerade
Werte 0 … 0xE), `AL` ein Parameter. Verzweigt wird mit `jmp word ptr cs:[bp + table]`.
Der Blit ist ein Zustandsautomat über sechs Tabellen; jeder Opcode kann die Tabelle wechseln.

| Tabelle | CS-Offset | Verwendung |
| --- | --- | --- |
| T0 | `0x0A` | ungeschnittener Blit |
| T1 | `0x1A` | mehrere Zeilen (`BH` = Zeilen) |
| T2 | `0x2A` | geschnitten |
| T3 | `0x3A` | geschnitten, mit Zeilenzähler `cs:[0x114]` |
| T4, T5 | `0x4A`, `0x5A` | weitere Schnitt-Varianten |

Zustand (CS-relativ): `0x112`/`0x114` sichtbare Breite und Höhe, `0x118`/`0x11A`
Quellbreite und -höhe, `0x124` Zeilenabstand des Ziels (320 in Mode 13h); nach der
Einrichtung ist `DX = stride − width` (Zeilenrest). Einige Handler von T0 (IP relativ zu CS
`0x1601`):

| AH | IP | Wirkung |
| --- | --- | --- |
| 0 | `0x808` | `ret` (Ende) |
| 2 | `0x7d1` | `BX` Pixel überspringen, nächste Zeile (`+DX`), nächster Befehl |
| 4 | `0x7e1` | `BX` Literale kopieren, nächste Zeile |
| 6 | `0x7f3` | `AL` Literale kopieren, `AX` überspringen (nach `xchg`), nächste Zeile |
| 8 | `0x809` | `AL` überspringen, `CX` Literale kopieren, nächste Zeile |

Die übrigen sind weitere Mischungen aus Überspringen und Kopieren. Der Automat ist zu
verwinkelt, um ihn von Hand zu übertragen; die Extraktion führt den Originalcode aus
([WERKZEUGE.md](WERKZEUGE.md#bilder-über-den-originalcode)).

Weitere Einsprünge des Grafik-Segments:

| IP | Load | Funktion |
| --- | --- | --- |
| `0x10DF` | `0x170EF` | Blit-Einrichtung: liest w/h/mode aus dem Strom, schneidet, verzweigt |
| `0x01DF` | `0x161EF` | Einstieg T0 (über `cs:0x6A`) |
| `0x13AB` | `0x173BB` | Hülle des Strom-Expanders `0x17399` |
| `0x13E7`, `0x1465` | | Schrift und Zeichen |
| `0x12DA` | | Sprungtabelle des Expanders |

Der Strom-Expander (`0x17399`) kopiert den Kopf eines gespeicherten Sprites
(w/h/mode/extra) und entpackt bei `mode == 1` die Läufe in einen Zwischenpuffer
(Tabelle `0x12DA`). Er arbeitet nach dem RIB-Codec, nicht an seiner Stelle. Ein
Mode-13h-Kontext entsteht im entpackten Programm um `0x110F6`: Sicht `0x140 × 0xC8`,
Puffer-Segment `0xA000`.

## Raumbilder

Sektion 5 eines Raum-Chunks ist der Block `RDV1.00\0`, dann `u8 start, u8 count` (128) und
`count × 3` Byte 6-Bit-Palette, danach eine fortlaufende Liste von Sprites (`u16 w, u16 h,
u8 mode, 3 pad`, Strom). Ressource 0 ist die Palette, die Ressourcen 1…n sind Kacheln und
Objekt-Sprites.

Die letzten 36 Byte sind ein Trailer: Bildgröße, Kachelgröße, Raster, Zahl der Ebenen,
Zeiger auf die Ebenen. Eine Ebene (20 Byte) nennt ihre Objektzahl, ihre Kachelkarte und
ihre Objekte. Die Kachelkarte ist 20 × 8 Byte groß (160 Byte, 1-basiert); jede ID zeigt auf
ein 16 × 16-Sprite in Speicherreihenfolge (mode 0 roh, mode 1 T0-Blit), `0` ist eine leere
Zelle. Jede Ebene hat eine eigene Kachel-Zeigertabelle. Nach der Ebenenzahl folgen die Zahl
der Akteure und Zeiger auf sie ([PROGRAMM.md](PROGRAMM.md#zeit-laufen-figur), „Nebenfiguren“).

Das Spielbild ist 320 × 128 Pixel (20 × 8 Kacheln), darunter liegt die Leiste mit 320 × 72.

**Objekt-Record** (32 Byte): `+0` Typ (0 Gegenstand, 1 Schalter, 2 animiert, 4 Tür,
9 und 10 Figuren), `+2` Flags (Bit 0 an/sichtbar/offen), `+4` x, `+6` y, `+0xa` Sprite,
`+0x13` ID, `+0x15` Frames. Die übrigen Felder sind Laufzeit-Zustand der Animation
([PROGRAMM.md](PROGRAMM.md#objekt-animationen)). Die Raumdaten enthalten 214 Objekte und
9 Akteure.

Türen haben zwei Bilder (halb offen, offen); geschlossen ist die Tür Teil der Kacheln. In
sieben Räumen bleiben einzelne Flächen ohne Kachel; ungeklärt ist, ob dort anfangs
unsichtbare Objekte liegen.

## Vollbilder

`INTROS.DAT` und `EXTROS.DAT` sind Ressourcen-Tabellen wie `PLAY00` (Offsets, eine Null,
Größen), aber nicht als Ganzes gepackt. Ein Bild ist ein eigenes RIB; entpackt ergibt es
`u16 320, u16 200` und 64 000 Index-Bytes. Die Ressource dahinter ist seine Palette (erste
Farbe, Anzahl, 6-Bit-RGB). Das RIB endet an der Größe aus der Tabelle
([WERKZEUGE.md](WERKZEUGE.md#bekannte-fallen)).

| Datei | Ressource | Inhalt |
| --- | --- | --- |
| `INTROS` | 4, 6 | Logos |
| `INTROS` | 8 | Titelbild |
| `INTROS` | 10 | Karsten im Porträt |
| `INTROS` | 12 | animiertes Logo ([PROGRAMM.md](PROGRAMM.md#vor-dem-spiel-das-intro)) |
| `INTROS` | 1 | eine Schrift, die das Intro nicht lädt |
| `EXTROS` | 0 | Schlussbild |
| `EXTROS` | 2 | Banner der Kampagne |

## DIALOG.DAT

Ein RIB mit Verzeichnis. Die Dialog-Sektionen enthalten die globalen Dialoge (aufgerufen
mit negativer Nummer, ab `0x4000` eine dritte Tabelle, siehe
[PROGRAMM.md](PROGRAMM.md#verdrahtung-der-räume-und-verb-system)). Sektion 2 ist eine
Animations-Sektion wie Sektion 1 eines Raums: Karstens Gesten-Skript mit der id `0xff01`.
`extract_logic.py` schreibt sie nach `logic/dialog.json`.

## Raumtypen und `OMP`

Die Raumtabelle in `XP01` (Segment `204b`, [PROGRAMM.md](PROGRAMM.md#verdrahtung-der-räume-und-verb-system))
trägt bei `+7` den Typ eines Raums: 1 draußen, 2 drinnen, 3 Wald, 5 Finale.

Räume vom Typ 3 (Raum 23 „Wald“ und die namenlosen Räume 30–59) haben keinen eigenen
Inhalt. `f_0766_010a` lädt Bild, Wegenetz, Hotspots, Dialoge und Skripte aus DSROOM-Slot
0x14 (Chunk 19) und aus dem eigenen Chunk nur die Sektion `OMP`. Raum 20 gibt es darum
nicht als Raum: Sein Slot ist der gemeinsame Bauplan.

Jeder `OMP`-Eintrag (28 Byte; ab `+0xc` Laufzeit-Zeiger) benennt je höchstens ein Objekt,
einen Hotspot, einen Wegpunkt und ein Skript des gemeinsamen Raums um:

| Feld | Bedeutung |
| --- | --- |
| `+0` | Id im gemeinsamen Raum |
| `+2` | Id in diesem Raum |
| `+4` | Zustand: −1 aus, 0xff an, aber nicht gezeichnet (Flags 3), sonst Frame |
| `+6` | Byte für `+1` des Objekt-Records |
| `+8`, `+0xa` | Versatz x, y (Objekt und Hotspot-Rechteck) |

Das Flag-Wort im Kopf (`+6`) sagt, was angewendet wird: Bit 0 Hotspots, Bit 4 Skripte,
Bit 5 Wegpunkte. Für Typ 3 setzt der Lader vorher die ersten Einträge aus der Raumtabelle:
Eintrag i (0…3, Weg 101…104 des Bilds) bekommt die Id des Ausgangs-Platzes 1 + i. Gibt es
den Ausgang, wird der Blocker (Eintrag i + 4) ausgeschaltet und der Wegpunkt dahinter
(Eintrag i + 8) heißt Id + 2000; sonst ist der Weg aus. `extract_logic.py` (`compose_room`)
rechnet das beim Extrahieren aus ([PORT.md](../remake/PORT.md#der-wald)).

## Ton-Dateien

Das Soundsystem heißt „PSM 2.00“ und ist laut `PSMCFG4.EXE` ein lizenziertes System.
`PSMCFG4.EXE` stellt die Karte ein, `RESOURCE/PSMDRV.DAT` enthält die Treiber,
`RESOURCE/PSMP2L.DAT` Samples und Musik. Wie die Treiber die Daten abspielen, steht in
[PROGRAMM.md](PROGRAMM.md#ton-die-treiber).

**`PSMP2L.DAT`** („PSMLST PSM 2.00“): drei Tabellen, im Kopf je (Offset, Anzahl, Bytes).

| Tabelle | Eintrag | Inhalt |
| --- | --- | --- |
| Samples (60) | Offset, gepackt, entpackt | `SM8\0`, Wort `0x100`, Länge, Periode in PIT-Ticks (Rate = 1193182 / Periode, 5–22 kHz), dann 8 Bit vorzeichenlos. Die ersten 21 sind die Geräusche des Spiels, der Rest das Schlagzeug der Musik |
| FM (16) | wie oben | `PLX`-Blöcke, RIB-gepackt (`f_1e05_0000`): die FM-Stimmen eines Stücks |
| Stücke (16) | Speicherbedarf, Offset, gepackt, entpackt | `MTCVTS PSM 2.00`, Größe, 8 Sample-Nummern (−1: keins), Nummer des FM-Blocks, dann `MDH`: die Schlagzeugspur |

Ein Stück besteht also aus zwei Teilen, die im Gleichschritt laufen: FM auf dem OPL2 der
Karte und Schlagzeug aus Samples. Ohne digitale Ausgabe lädt das Spiel nur den `PLX`-Block
(`f_13ec_049a`).

**`PLX`-Block** (FM-Teil): `PLX\0`, ein Byte Timer-Ticks je Schritt, ein Wort Tempo (Periode
des Timers in PIT-Ticks, meist 5730 = 208 Hz), neun Wörter mit den Offsets der
Ereignislisten der neun Stimmen (0: keine). Ein Ereignis ist ein Befehlsbyte, seine
Argumente und ein Byte „Schritte bis zum nächsten Ereignis“. Befehl 0 beendet die Liste,
`0x80` wartet nur. Sonst gelten die Bits:

| Bit | Bedeutung | Argument |
| --- | --- | --- |
| `01` | Instrument | Wort: Offset von 12 Register-Bytes (das erste wird übersprungen): C0, Modulator 20/40/60/80/E0, Träger 20, Pegel, 60/80/E0 |
| `02` | Lautstärke | Byte für das Pegel-Register des Trägers |
| `04` | Taste aus | |
| `08` | Note | Byte: Byte-Offset in die Frequenztabelle des Treibers (`0x6d6`) |
| `10` | Frequenz | Wort für die Register A0/B0 |
| `20` | Taste an | |
| `40` | allein: Tempo | Wort |

**`MDH`** (Schlagzeugspur): Kopf mit der Kanalzahl (+8) und dem Offset des Datenstroms (+6);
ab `+10` je Kanal acht Bytes: zwei Bytes (das zweite wertet der Treiber bei Überlast aus),
der Sample-Platz als Wort, vier Lautstärkestufen. Der Strom: `80..bf` wartet
2 × (Byte & 0x3f) Schritte, `c0..ff, n` wartet ((Byte & 0x3f) << 8 | n), `00..1f` ist ein
Schlag (Kanal = Bits 2–4, Stufe = Bits 0–1), ab `20` ist die Spur zu Ende; `40` dazu heißt
„einen Schritt später“.

**`PSMDRV.DAT`**: RIB-Container mit sechs Treibern, jeder noch einmal RIB-gepackt: `DTC`
(nicht untersucht), viermal `DMA` (Sample-Ausgabe, je nach Sound-Blaster-Modell; gelesen
ist der erste), `MUS` (FM). Ein Treiber ist ein verschiebbarer Code-Block: Kennung, Version,
Zahl der Einsprünge (+6), Zahl der Importe (+8), Offset der Endmarke `NS`, ab `+0x18` die
Einsprung-Offsets, dahinter die Importe (ferne Zeiger, die das Spiel einträgt). Segment
`18fd` von `XP01` hält dafür Sprungtabellen (`f_18fd_0431` = Einsprung 17 von `DMA` usw.).
