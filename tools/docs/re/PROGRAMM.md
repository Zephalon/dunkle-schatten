# Wie das Originalprogramm arbeitet

Was `XP01.EXE` (das Spiel) und `XP00.EXE` (das Intro) tun, gelesen im Dekompilat und im
Disassembly. Die Datenformate stehen in [DATEN.md](DATEN.md), die Werkzeuge in
[WERKZEUGE.md](WERKZEUGE.md), wie das Remake jeden Teil nachbaut, in
[PORT.md](../remake/PORT.md).

Schreibweise: `f_SSSS_OOOO` ist eine Funktion (Linker-Segment und Offset, so heißt sie auch
im Dekompilat und im Port), `SSSS:OOOO` eine Adresse in einem Segment, `DS:0xNNNN` eine
Variable im Datensegment. Ein Tick ist ein Schritt des 120-Hz-Spieltakts.

## Wo die Spiellogik liegt

Bedingungen und Wirkungen sind kompiliertes C (Turbo C, Far-Calls), keine Skriptdaten.
`XP01` hat für jeden Ort ein eigenes Code-Segment:

- **Raum-Module:** 26 Segmente `0x0060 … 0x04b0`, zusammen rund 19 KB
  ([Liste](../remake/PORT.md#stand-je-raum)). Jedes ruft dieselbe Rahmenfolge auf
  (`0eb9:0001`, `0eb9:0207`, `0eb9:00b8`, `0eb9:0fce`, `0eb9:01de`, `0eb9:017a`,
  `0766:0d34`) und verzweigt über Sprungtabellen nach Hotspot-ID und Ereignis. Segment
  `0x0060` ist der Stadtplan.
- **Spiel-API** für die Raum-Module: Segmente `0883`, `0a9f`, `0c3f`, `0cfd`, `0eb9`, `14dd`,
  `179e`. Am häufigsten gerufen: `0cfd:172f` (94-mal), `0883:2099` (82-mal), `0883:20b3`
  (76-mal).

  | Funktion | Wirkung |
  | --- | --- |
  | `f_0c3f_0b06` | `hasItem(id)`: sucht im sortierten Byte-Array `DS:0x1602` |
  | `f_0c3f_095c` | `addItem(id)`: fügt sortiert ein, `id < 23` |
  | `f_0c3f_09e1` | `removeItem(id)` |
  | `f_0bb6_052b` | `findObject(id)` → far ptr; alle Objekt-Funktionen rufen sie zuerst |
  | `f_0cfd_172f` | `runDialog(n)`: startet einen Dialogblock ([Sprechtext](#schrift-und-sprechtext)) |
  | `f_14dd_084a`, `f_14dd_096b` | Objekt einschalten bzw. ausschalten |
  | `f_0883_2099` | `startSequence(id, n)`: über `findObject` zu `f_0883_1f82(obj, n)` ([Objekt-Animationen](#objekt-animationen)) |
  | `f_0883_20b3` | Objekt einschalten und Sequenz 0 starten |

- **Zustand:** Byte-Flags im Datensegment, u. a. `0x26f6 + n` und `0x2706 … 0x2730`;
  `[0x2891]` aktuelles Objekt, `[0x1f48]`/`[0x1f4a]` Ziel-Hotspot und Zielraum.
- **System:** ab `0x1601` Grafik, `0x1e05` RIB-Expander, darüber die Laufzeitbibliothek.

### Aufbau eines Raum-Moduls

Gelesen an Segment `0089` (Karstens Zimmer):

- *Hauptfunktion* (`f_0089_0079`): baut den Rahmen auf, startet je nach Story-Stand
  (`DS:0x2725`) einen Eröffnungsdialog und läuft dann in einer Schleife, bis `DS:0x1f48`
  (Zielraum) gesetzt ist.
- *Hotspot-Handler* (`f_0089_0002`, `0036`, `0069`): wählen nach Zustands-Bytes einen
  Dialogblock und rufen `runDialog(n)`. `n` ist der Index in Sektion 3 des Raum-Chunks. Was
  sie zurückgeben, steht unter [Handler-Ergebnisse](#satz-und-handler-ergebnisse).
- *Callback* (`f_0089_018b(typ, code)`): Typ 7 kommt aus dem Dialogstrom. Das Steuerzeichen
  `0x03 nn` im Text ruft den Callback mit `code = nn`. Im Zimmer: `0x0a` Tageswechsel (Tag
  `DS:0x2727` + 1, setzt den Story-Stand je Tag), `0x0b` ins Bett legen, `0x0e`
  Taschenlampe (`addItem(2)`), `0x0f` Werkzeugkasten (`hideObject(1)`, `addItem(1)`).
  Typ 9 ist ein Zeit-Ereignis.

Die Wirkungen hängen also an den Dialogdaten: Text und Verzweigung kommen aus dem
Raum-Chunk, die Wirkung aus dem Callback des Raum-Moduls.

Jeder Raum hat 32 Byte Zustand ab `DS:0x1f56 + n × 0x20`; sie werden beim Betreten geladen
und beim Verlassen gesichert. Variablen der Raum-Module (Statics im Datensegment) gehören
nicht dazu und stehen auch nicht im Spielstand.

## Verdrahtung der Räume und Verb-System

**Raumtabelle** (Segment `204b`, 52 Byte je Raum, Räume 1–60, Raumnummern 1-basiert, Raum 20
fehlt): Wort `+7` Typ (1 draußen, 2 drinnen, 3 Wald, 5 Finale), `+9` acht
Ausgangs-Hotspots, `+0x11` acht Zielräume, `+0x19` zehn Sprecher-Objekte, `+0x23`
Far-Zeiger auf Hauptfunktion, internen Namen, Handler-Tabelle, Callback und Hook, danach
6 Byte Rest. Beispiel: Zimmer (2) Hotspot 100 → Küche (3); Küche 100 → Zimmer,
101 → Wohnzimmer, 109 → Karte (1). Raum 0 heißt „Extro“ (Abspann), Raum 60 lädt einen
Spielstand. `rooms.json` enthält die 58 Räume mit Hauptfunktion: 1–19, 21–29 und 30–59.

**Raum → Chunk** (Lader `f_0766_010a`): Raum `n` lädt DSROOM-Slot `n`, das ist RIB-Chunk
`n − 1` ([DATEN.md](DATEN.md#dsroomdat)); für die Räume 23 und 30–59 nur `OMP`
([Wald](#der-wald-und-das-labyrinth)).

**Handler-Tabelle** (Segment `1ffc`, 14 Byte je Eintrag, ein Null-Eintrag beendet sie):
`u16 link (Laufzeit), u16 verb, u16 phases, i16 target, i16 second, far fn`.
`target > 0` ist eine Hotspot- oder Item-ID, `−1` beliebig, andere negative Werte sind
`~Klasse`. Die Klasse ist das Low-Nibble des Hotspot-Flag-Bytes (1 Tür, 2 Person, 3 Ort auf
der Karte, 4 zum Öffnen …). `phases` ist eine Bitmaske: `1` beim Überfahren (wählt das
Standard-Verb), `2` beim Anklicken des ersten Objekts, `4` Ausführen, `0x10` Zeigen auf das
zweite Objekt, `0x20` Ausführen mit zweitem Objekt. Die Raumtabellen der Räume 1–29 haben
zusammen 56 Einträge, jeder Labyrinth-Raum zwei.

**Suche** (`f_13d0_009c`, aus dem Assembler): erst die Raum-Tabelle nach Objekt-ID, nach
`~Klasse` (nur Klasse ≠ 0) und nach Ziel 0 (jedes Ding im Raum); dann die globale Tabelle
nach ID und `~Klasse`; zuletzt die −1-Einträge des Raums und die der globalen Tabelle. Die
Raum-Tabelle setzt `f_13d0_0031`, die globale `f_13d0_000c`. Ein Handler gibt 0 zurück
(weiter suchen), −1 (Suche erneut beginnen, das Verb wurde geändert) oder einen anderen Wert,
der die Suche beendet ([Handler-Ergebnisse](#satz-und-handler-ergebnisse)).

**Globale Tabelle** (`2140:0050`, 33 Einträge, Funktionen in Segment `1586`): das
Standardverhalten jedes Verbs. `logic/game.json` führt sie zusammen mit den Verben und den
22 Gegenständen.

**Verben** (Index = Verbnummer, Satzmuster ab `DS:0x1084`): 1 Betrachte, 2 Sprich mit,
3 Nimm/Gib, 4 Benutze, 5 Benutze … mit, 6 Optionsmenü, 7 Öffne, 8 Schließe, 9 Gib … an,
10 Gehe durch, 11 Drücke, 12 Nimm, 13 Gehe zu, 14 Klingle bei. Aktuelles Verb `DS:0x288d`,
Satz-Zustand `DS:0x288f`, Objekt 1 `DS:0x2891` (Klasse `0x2893`), Objekt 2 `DS:0x2895`.

**Antworttexte der Hotspots** (`replies[0..4]`, im Speicher ab `+0x1a`): `[1]` Benutze,
`[2]` Betrachte, `[3]` Sprich mit, `[4]` Nimm; `[0]` ist ungeklärt. Fehlt der Text, nimmt
der Standard-Handler einen globalen Dialog (z. B. Betrachte auf Gegenstand `n` → Dialog
`~(n + 0x4000)`).

**Hotspot-Datensatz im Speicher** (46 Byte): `+0` Zeiger auf den nächsten, `+4` Flags (Bit 0
aktiv), `+8` Rechteck, `+0x10` Wort aus ID (Low-Byte), Klasse (Bits 8–11) und Bit 15
„ansprechbar“, `+0x12` Name, `+0x16` Hinweistext (Label).

**Dialogsegmente:** `kind` 1 = Karsten spricht, 2 = Gegenüber, 0 = Antwort zur Auswahl.
Hat ein Segment mehrere Sprungziele, sind das die Auswahlmöglichkeiten. `runDialog(n)`:
`n ≥ 0` Raum-Dialog, `n < 0` globaler Dialog (`~n`, ab `0x4000` eine dritte Tabelle).
`f_0eb9_1691(zähler, d1, d2, …, −1)` spielt bei jedem Aufruf den nächsten Dialog der Liste
und bleibt beim letzten.

**Warten und Abschluss:** Ein Handler kann in `DS:0x28bb` eine Abschlussfunktion
(Completion) hinterlegen und einen Warte-Code zurückgeben (9 bis die Figur angekommen ist,
12 bis eine Animation fertig ist). „Gehe durch“ (`f_1586_02e9`) hinterlegt den Raumwechsel
`f_1586_0000`; ist die Tür zu, gibt es −1 zurück, und die Suche läuft mit „Öffne“ erneut.
`f_1586_0000` schlägt den Zielraum in der Ausgangsliste nach und setzt `DS:0x1f48`
(Hotspot) und `0x1f4a` (Raum).

**Raum-Callback, Typen:** 7 Steuercode aus dem Dialog, 9 Zeit-Ereignis; 0, 5, 6 und 8
begleiten Sprechbeginn und -ende (in der Küche bewegt sich damit die Mutter). Alle Typen
unter [Sprechtext](#schrift-und-sprechtext), „Ablauf“.

**Zufall** (`f_1eb5_0028(min, max)`): `seed = seed × 0x19660D + 0x36191149` (32 Bit),
Ergebnis `(seed >> 16) % (max − min + 1) + min`. Woher der Startwert kommt, ist ungeklärt.

**Dialogstrom** (Tokenizer `f_0cfd_01be`): Bytes über `0x0d` sind Text. `0x00` Ende,
`0x01 a`, `0x02 a` und `0x03 a` haben ein Argument. `0x03` mit `a` = 1…5 sind interne
Schalter (1/2/5 setzen Flags `0x100`/`0x200`/`0x400`, 3/4 ändern das Tempo); jedes andere `a`
geht als Ereignis 7 an den Raum-Callback. Es gibt zwei Sprecher-Kanäle (Zustand je 0x4a Byte
ab `DS:0x1d9e`). `0x02 n` setzt die Zeichenkette n aus der Zeigertabelle `DS:0x1689` ein
(`f_13a7_0023`); das nutzen nur das Wohnzimmer (Name des Anrufers aus `DS:0x1060`) und
Chunk 26 (Finale: das Lösungswort des Preisausschreibens, `DS:0x168d`).

Einen Debug-Raumwähler hat das Programm auch (`f_0eb9_04d1`); er hängt an einem versteckten
Startschalter ([TRIVIA.md](TRIVIA.md#1-versteckte-startschalter-in-xp01)).

## Muster der Raum-Module

**Figuren im Gespräch:** Küche, Wohnzimmer, Ralf und Karte nutzen im Dialog-Callback
dasselbe Muster: Typ 0 merkt aus der Sprecher-Maske, wer teilnimmt, Typ 8 den Sprecher der
Seite, Typ 9 startet bei einem Wechsel die Sequenz „Slot + 1“ der Figur, Typ 5/6 die
Ruhe-Sequenz. Text-Code 110 heißt dort „Figur hält still“. Das Monopol hat die allgemeine
Form: für alle zehn Slots Sequenz = Sprecher-Slot + 1, solange die Figur laut Start-Maske
beteiligt ist.

**Sprecher-Tabelle:** Die zehn Sprecher-Objekte eines Raums (Bytes ab `204b:0221` im
Raum-Record, in `rooms.json` als `objects`) sind zur Laufzeit beschreibbar. Das Monopol trägt
in Slot 2 ein, wer am Tisch sitzt (Tom, Mike oder Frank).

**Karte (Raum 1):** Orte sind die Objekte 200…223; Objekt n führt in Raum n − 200 (Ort 208 je
nach `DS:0x2730` in Raum 8 + n). Zustandsbyte je Ort ab `DS:0x26f6`: 0 nicht auf der Karte,
1 offen, ab 2 erklärt Dialog (Wert − 2), warum Karsten nicht hingeht. Die Ausgänge 106…109
anderer Räume führen auf die Karte; Karsten steht dann auf dem Ort des verlassenen Raums.
Spricht er auf der Karte, erscheint sein Porträt (Objekt 200), und der Text hängt an einem
festen Punkt (`f_0cfd_1b14`).

**Straße (Raum 6):** Der Mann im Rollstuhl ist Akteur 128 auf Platz 1 (Wegpunkte 300
Bildrand, 301 Gespräch, 302 wartend). Das Raum-Modul hält im Dialog Text zurück (Code 15),
bis er auf 301 steht; das prüft die Raumschleife. Der zweite Dialog wird mit `f_0cfd_1781`
angehängt und startet, wenn der an der Haustür zu Ende ist. Bittet Frau Tauber Karsten
herein, schickt ihn `f_1586_05e1` durch die Tür: Objekt = Ausgang mit Klasse 1, nach dem
Dialog setzt die Completion `f_1586_059f` Verb 10 und lässt ihn loslaufen.

**Laden (Raum 9):** Frank ist am Tresen eine zusammengesetzte Figur (Objekt 202) und beim
Gehen Akteur 131. Das Skript-Ereignis 101 bzw. der Dialog-Code 17 tauscht: Akteur
hinstellen und loslaufen lassen, Objekt 202 ausblenden. Kommt er am Tresen an, nimmt
`f_0a9f_0e7f` den Akteur aus dem Bild, der Raum schreibt Position `+4/+6` des Objekts direkt
und startet dessen Sequenz. Die Raumschleife wartet dazu auf einen Wegpunkt (`DS:0x18d2`),
den Frank oder Karsten erreicht.

**Küche (Raum 3):** Die Mutter ist Objekt 200 (Oberkörper, Hauptteil) plus 201 (darunter).
`f_00d2_0205` wählt im Dialog-Callback ihre Sequenz: 3 bei der Arbeit, im Gespräch
Sprecher-Slot + 1 (1 hört zu, 2 spricht).

**Karsten im Bett** (Zimmer, `f_0089_0079` und `f_0089_018b`): Im Bett ist Karsten kein
Akteur, sondern Teil von Objekt 200 (fünf Bilder, Sequenz 0 schläft, 1 regt sich). Solange
`DS:0x270f` = 2 ist, nimmt `f_0a9f_0f42` ihn aus Bild und Wegenetz, `f_0883_20b3(200)`
schaltet das Bett-Objekt ein und `f_0cfd_1a8c(0, Objekt 200)` hängt seinen Sprechtext über
das Bett. `DS:0x1892` = 1 heißt „er schläft“: Jede Seite wird beim Erscheinen
zurückgehalten (`f_0cfd_1a2e`, 100-Hz-Zähler auf 0) und von der Raumschleife nach einer
Sekunde gezeigt. Textcodes des Raums: 13 geht zum Bett (ohne zu warten, dazu Code 111),
11 legt ihn hin, 12 startet Sequenz 1, 10 beginnt den neuen Tag und stellt ihn auf
Wegpunkt 200. Hinlegen und Aufstehen zeichnen den Raum hinter der Jalousie `f_10b8_03ba`
([Bildeffekte](#raumwechsel-die-bildeffekte)).

**Zeitgeber und Eingabesperre:** Raum-Module setzen den 100-Hz-Zähler `DS:0x1c82` auf 0 und
lesen ihn, um zu warten (die Mauer beim Übersprühen). `f_0eb9_188a` / `f_0eb9_18a4` sperren
und lösen die Eingabe (Bit 1 von `DS:0x289b`).

**Hintergrund-Kanal:** `f_0cfd_19a4` spielt Text auf dem zweiten Kanal des Textsystems,
neben dem Spiel und ohne Eingabesperre (die Stimmen in der Ruine). Die Ereignisse dieses
Kanals gehen mit Kanalnummer an den Raum-Callback.

**Objekttyp 9** (nur der Eingang der Ruine): Sein Hotspot bleibt stehen, wenn das Objekt aus
ist; Karsten kann genau dann hindurch.

**Finale (Räume 27–29):** `DS:0x2726` zählt die Szenen. F1 spielt je Besuch den nächsten
Dialog aus `[0, 1, 2, 3, 6, 7]`, die Dialog-Codes 21/22 wechseln nach F2/F3, deren Codes
20–22 zurück; die Folge ist F1 F2 F1 F2 F1 F2 F1 F3 F1 F2 F1. F1 stellt beim Betreten die
Anzeigezeiten der Textseiten schneller (`DS:0x167d…`). Die letzte Seite setzt über
Text-Argument 1 das Lösungswort ein (`DS:0x168d`) und wartet auf einen Klick; Code 40
beendet das Spiel. Das Bühnenlicht in F3 (`f_0485_000e`): Paletteneintrag `0x42` nimmt über
`f_0590_09e2` alle 10/100 s die nächste der Raumfarben 2–15 an.

## Zeit, Laufen, Figur

**Takt:** Der Soundtreiber (Segment `1950`) stellt den PIT auf Teiler `0x952` (500 Hz) und
zählt daraus eine beim Start registrierte Struktur ab `DS:0x1c74` hoch: Wort 0 mit 1000 Hz,
Wörter 1–3 (darunter `DS:0x1c76`, der Spieltakt) mit 120 Hz, Wörter 4–7 (darunter `0x1c82`,
Wartezeiten in Raum-Modulen) mit 100 Hz. Je Schleifendurchlauf nimmt `f_0eb9_01de` die
aufgelaufenen Ticks und gibt sie über `f_0eb9_163e(dt)` an Dialoge, Laufen (`f_0a9f_0892`)
und Animationen (`f_0883_0305`).

**Laufen** (Segment `0a9f`):

- `f_0a9f_0617(actor, id, facing)` startet: Wegsuche vom Ziel aus (`f_0a9f_0333`, Kosten je
  Kante `(blocked | length) + 10`), danach zeigt jeder Knoten auf die Kante Richtung Ziel.
  Rückgabe 0 kein Knoten, 1 schon dorthin unterwegs, 2 läuft.
- `f_0a9f_0404` richtet eine Kante ein: Schritt `0x2fffa / (length × speed)`, Parameter `t`
  läuft von 0 bis `0x7fff` (rückwärts bei Gegenrichtung).
- `f_0724_0035` interpoliert je Tick x, y und scale: `start + (t × delta × 2) >> 16`,
  gerundet.
- Karsten hat `speed` 13 (Akteur-Datensatz ab `DS:0x1693`, Byte `+0x14`), das sind rund
  55 Pixel pro Sekunde.
- Vor jeder Verb-Ausführung läuft er zum Hotspot (`f_0eb9_0698`); die Handler starten erst
  bei Ankunft (`f_0eb9_087f`).
- Kanten sperren können `f_0a9f_1002` und `f_0a9f_105c`. Niemand ruft sie auf, und in den
  Daten ist keine Kante gesperrt.

**Animation beim Laufen:** `f_0883_012a` macht alle `speed` Ticks einen Schritt. Beim Laufen
wird dabei das nächste von sechs Lauf-Bildern gesetzt und die Sprite-Position auf die exakte
Position nachgezogen; die Figur bewegt sich also ruckweise. `PLAY00` hat je Richtung (hoch,
rechts, runter) sechs Lauf-Bilder und ein Steh-Bild, links ist rechts gespiegelt. Die
übrigen 15 Bilder nutzt Karstens Gesten-Skript ([Sprechtext](#schrift-und-sprechtext)).

**Nebenfiguren** (Akteure): 0x30-Byte-Records im Grafik-Trailer (Anzahl im Feld nach der
Ebenenzahl, Zeiger danach; 9 in allen Räumen), gefunden über `f_0bb6_05b0(id)`. Die ersten
0x20 Byte sind ein Objekt-Record (Anker 2 = unten Mitte, `+0x14` Tempo, `+0x15` Zahl der
Lauf-Bilder ab Sprite `+0xa`), danach `+0x20` Verkettung in der Ebenenliste, `+0x24` Zeiger
auf den Wegenetz-Platz, `+0x28` Wegpunkt (−1 unterwegs), `+0x2a` Ebene, `+0x2e`
Blickrichtung bei Ankunft.

- `f_0a9f_0ea6(akteur, platz, wegpunkt, richtung)` hängt den Akteur an einen Platz und stellt
  ihn hin (`f_0a9f_0c59`: schaltet ihn ein, Bild = Zahl der Lauf-Bilder, also das Bild hinter
  den Lauf-Bildern). Erst dann hängt er in einer Ebene und wird gezeichnet. Die Blickrichtung
  beim Hinstellen ist am Hotspot dessen Richtung gespiegelt (`^ 2`), sonst nach unten.
- `f_0a9f_0617` lässt ihn laufen wie Karsten. Bei Ankunft (`f_0a9f_0892`) bleiben die Typen 6
  und 16 auf Lauf-Bild 0 stehen, alle anderen auf dem Bild hinter den Lauf-Bildern.
- `f_0a9f_0e7f` nimmt einen Akteur aus dem Bild.
- Drehen (`f_0a9f_02cf`, Sprungtabelle `0a9f:0315` nach Typ): Typ 3 hat vier
  Richtungsgruppen (`f_0a9f_01b9`), Typ 6 und 7 werden für unten und links gespiegelt
  (`f_0a9f_0254`), 16 und 17 drehen sich nicht. Karsten ist Typ 8. Typ 3 kommt in den
  Raumdaten nicht vor.

**Raum betreten** (`f_0eb9_0207`): Startpunkt ist der Knoten hinter dem Ausgang, durch den
Karsten kam (er läuft von dort herein), sonst der Ausgang selbst, sonst `0x7f`, sonst der
erste Ausgang des Raums.

## Schrift und Sprechtext

**Schrift:** Ressource 15 von `CMBMOU.DAT`. Kopf `u16 magic, u8 erstes Zeichen (0x20), u8 ?,
u16 Anzahl (194), u16 ?, u16 Zeilenhöhe (12)`, dann je Zeichen 8 Byte `u8 vorhanden,
u8 gemerkte Farbe, u16 Breite, u16 Höhe, u16 Offset` (relativ zur Tabelle). 122 Zeichen sind
belegt, mit Umlauten und ß. Ein Zeichen ist ein Mode-1-Bild mit den Werten 0 (Rand) und
1 (Tinte). `f_1601_13e7` färbt es vor dem Zeichnen um und rückt um Breite plus Abstand
weiter. Der Abstand ist ein Byte mit Vorzeichen neben der Textfarbe; `XP01` und `XP00` setzen
es beim Laden der Schrift auf −1 und ändern es nie. Die Ränder zweier Nachbarn teilen sich
damit eine Spalte, und `f_1601_1465` zieht je Zeichenpaar ein Pixel von der Breite ab.

**Sprecher:** Das Low-Nibble im Segmentkopf (`kind`) ist der Sprecher: 1 Karsten, 2…10 die
Figuren aus der `objects`-Liste des Raums (Slot n = `objects[n − 1]`), 0 eine Antwort zur
Auswahl. Je Slot liegen 6 Byte ab `DS:0x1d56` (`f_0cfd_1a8c`, `1ad0`, `1b14`): fester Punkt,
an ein Objekt gebunden oder Mausposition.

**Farbe:** drei Palettenindizes je Slot ab `2139:0009`. `f_1601_128b` addiert die Textfarbe
c auf die gespeicherten Pixel: Der Rand bekommt Index c, die Tinte c + 1. Karsten ist grün,
die Figuren cyan, hellblau, orange, gelb, türkis, der Erzähler weiß; die geraden Indizes
davor sind schwarz.

**Position** (`f_0cfd_02c0`, `f_1269_0082`): Anker ist bei Karsten der Fußpunkt minus
Sprite-Höhe, bei Objekten die obere Mitte. Die Box ist Textbreite + 8 mal Zeilen × 12 + 6.
Sie steht 10 Pixel über dem Anker, wenn darüber Platz ist, sonst 10 Pixel darunter,
waagerecht zentriert und auf das Bild 320 × 128 begrenzt.

**Dauer** einer Seite in Ticks (`f_0cfd_0754`, Werte ab `DS:0x167d`):
`120 + 8·n + (10·n >> 5)` für n Zeichen, mal `(8 + s) / 8`, mindestens 120, höchstens 1000.
`s` zählt die Tempo-Codes der Seite (`0x03 3` = +1, `0x03 4` = −1). Ob Steuerbytes in n
eingehen, ist ungeklärt.

**Ablauf** (Vordergrund-Kanal):

- Zustände `DS:0x1da0`: 0 Ruhe, 2 Hinweistext ([Hinweistext](#hinweistext-am-zeiger)),
  3 Einzeltext (`f_0cfd_18c2`), 4 Dialog, 5 Auswahl. `f_0cfd_11ec(dt)` zählt den Seiten-Timer
  `DS:0x1d9e` herunter und holt bei 0 die nächste Seite (`f_0cfd_0754`), sonst das nächste
  Segment (`f_0cfd_09e9`).
- `f_0cfd_172f` zeigt die erste Seite sofort, noch im aufrufenden Handler; der Rest läuft
  nach dem Handler im Spieltakt.
- Codes im Text (`0x03 n`, Tabelle `0cfd:029a`): 1 Seite halten, bis Karstens Geste fertig
  ist (`f_0cfd_1ba2` löst), 2 nicht überspringbar, 3/4 Tempo, 5 auf Klick warten. Alles ab
  6 geht als Ereignis 7 an den Callback, und zwar wenn die Seite erscheint. Eine Seite ohne
  Text sendet ihre Codes und beendet das Segment. Eine leere Seite vor weiteren ist eine
  Pause von 120 Ticks.
- Klick (`f_0cfd_0fd9`): Die Seite bleibt noch höchstens 40 Ticks. Mit Options-Bit
  `DS:0x1edc & 0x10` verschwindet sie sofort.
- Segmentkopf: Low-Nibble Sprecher, `0x1ff0` = Antwort, die nach dem Wählen bis zum nächsten
  Start des Dialogs entfällt. Zeigt die Fortsetzung auf eine Antwort, werden die offenen
  Antworten der Sprungliste angeboten; bleibt nur eine, sagt Karsten sie ohne Auswahl,
  bleibt keine, endet der Dialog. Die Bits `0x1000`/`0x2000` (Antwort an Zustandsbyte
  `0x273f + n` gebunden) kommen in den Daten nicht vor.
- Callback `DS:0x1e32` = `f_0eb9_1968`, Typen: 0 Start (Sprecher-Maske), 1 Karsten beginnt
  ein Segment, 2 anderer Sprecher (Slot), 3 Auswahl, 4 Segment-Ereignis (Wort +2, in den
  Daten immer 0), 5 Ende, 6 Abbruch, 7 Code, 8/9 vor und nach dem Lesen der Codes einer
  Seite, 10 zurückgehaltener Text wieder sichtbar. `f_0eb9_1968` wertet Karstens Gesten aus
  und ruft danach den Raum-Callback. Codes: 50–62 Geräusche (`f_0eb9_1949`; Code → Geräusch:
  50→5, 51→6, 52→7, 55→8, 56→10, 57→9, 59→11, 60–62→18), 90–93 Blickrichtung sofort, 94–99
  und 105–107 Hand-Gesten (unten), 100–103 Blickrichtung beim Erscheinen der Seite plus
  Sprechgesten, 104 Sprechgesten in der aktuellen Richtung, 110 Zuhör-Pose, 111 Text
  zurückhalten, bis Karsten steht (`DS:0x1ed0`, aufgelöst in der Hauptschleife
  `f_0eb9_0fce`), 112 Sonder-Sprechsequenz 12/13, 120–129 Karsten geht hinaus
  ([Wald](#der-wald-und-das-labyrinth), „Verlassen nach Gesprächen“). Seiten-Ereignisse (8,
  9, 10) von Sprecher-Slots über 8 gibt `f_0eb9_1968` nicht an den Raum weiter.
- **Karstens Gesten:** Sektion 2 von `DIALOG.DAT` ist eine Animations-Sektion
  ([Objekt-Animationen](#objekt-animationen), `DS:0x1ed4`), Eintrag mit id `0xff01`
  (= −Akteur-id 255). Bildnummern zählen ab Karstens erstem Bild in `PLAY00`. Sequenzen
  2 + 2·Richtung: Zuhören, eins höher: Sprechen (Richtung 3 = rechts gespiegelt). Gewählt
  wird je Seite: Spricht Karsten selbst (Slot 0), die Sprech-, sonst die Zuhör-Sequenz.
  `f_0883_20d9` startet sie, `f_0a9f_0c0c` (Blickrichtung setzen) und Loslaufen beenden sie.
- Der zweite Kanal (`f_0cfd_194b`, `f_0cfd_19a4`) spielt Text neben dem Spiel; `f_0cfd_194b`
  (Zufallsgerede) hat in `XP01` keinen Aufrufer. Die Warteschlange `f_0cfd_1781` nimmt bis
  16 Dialoge und startet den nächsten nach dem Ende-Ereignis des laufenden.

**Hand-Gesten** (Sequenzen 0, 1, 10, 11 desselben Skripts; jede endet mit Ereignis 11 oder
12, das die vorige Sprechgeste wieder startet):

- 94–97 rufen `f_0a9f_10f7(Code − 94)`: Karsten hantiert mit dem Rücken zum Betrachter
  (Bilder 21–24). Art 0/1 = Sequenz 0 (Schleife), 2/3 = Sequenz 1 (einmal); die ungeraden
  Arten nur, wenn er schon nach oben schaut (`DS:0x16bf` = Richtung × 7 muss 0 sein). Dazu
  Geräusch 2. Die Pose bleibt bis zum Ende des Gesprächs (`DS:0x1e5a` = 1), dann
  `f_0a9f_0c0c`. In den Daten kommt nur 96 vor (43 Stellen: Klingeln, Nehmen, Schalter).
- 98–99 dasselbe mit `Code − 98`, Pose nur bis zur nächsten Seite (`DS:0x1e5a` = 2). Kommt in
  den Daten nicht vor.
- 105 greift in Blickrichtung (Sprungtabelle `0eb9:1cd9`: oben Sequenz 1, rechts 10, unten
  und links 11), 106 setzt die Richtung „unten“ und Sequenz 11, 107 „rechts“ und Sequenz 10
  (Bild 31). Alle drei mit Geräusch 8; die Sequenz startet, wenn die Seite erscheint.
  Sequenz 11 lässt die Spiegelung, wie sie ist.
- Karstens Datensatz `DS:0x1693`: `+0x12` Modus (0 normal, 10 Skript), `+0x15` Lauf-Bilder
  (6), `+0x28` Standort (−1 = nicht im Bild), `+0x2c` Richtung × 7; Bit `0x40` der Flags =
  gespiegelt.

**Gehaltene Seite** (`0x03 1`, nur Kanal 0): setzt Kanal-Flag `0x100` (`DS:0x1db8`; `0x200`
nicht überspringbar, `0x400` auf Klick warten, `0x8000` versteckt). Läuft die Zeit der Seite
ab, bleibt sie stehen (Timer `0x7fff`), Klicks kürzen sie nicht. Animations-Ereignis 1 ruft
`f_0cfd_1ba2`: Flag weg, Timer 0, also sofort weiter, auch wenn die Seite ihre Zeit noch
nicht hatte. Einzige Stelle: Vaters Ohrfeige im Wohnzimmer („\* Klatsch! \*“ steht genau so
lange, wie sein Arm zurückgeht).

## Objekt-Animationen

Segment `0883`.

**Objekt-Record** (32 Byte, Grafik-Trailer): `+0` Typ, `+2` Flags (Bit 0 an, Bit 1 versteckt,
`0x40` gespiegelt, `0x80` neu zeichnen), `+3` Anker (0 links oben, 1 Mitte, 2 unten Mitte; in
den Raumdaten immer 0), `+4/+6` x/y, `+8` Sheet, `+9` Bild, `+0xa` gezeigte Ressource, `+0xc`
erste Ressource, `+0xe/+0x10` Skalierung (0 oder 0x100), `+0x12` Modus, `+0x13` id, `+0x14`
Verzögerung in Ticks, `+0x15` Anzahl Bilder, `+0x16` Countdown, `+0x18` Zeiger auf den
Skript-Zustand.

**Takt:** `f_0883_0305(dt)` zählt bei allen Objekten mit Bit 0 und Modus ≠ 0 den Countdown
herunter; bei ≤ 0 läuft `f_0883_012a` und addiert die nächste Wartezeit (der Überhang bleibt
erhalten).

**Modi** (Sprungtabelle `0883:02ed`):

| Modus | Verhalten |
| --- | --- |
| 1 | Schleife: Bild + 1, nach dem letzten wieder 0 |
| 2 | hin und zurück: die zweite Hälfte des Zyklus läuft rückwärts |
| 3 | Zufall: `r = random(0, delay/2 + 1)`; `delay + r` ungerade → vor, gerade → zurück; Wartezeit `delay + r` |
| 4, 5 | Animation aus (Modus wird 0) |
| 6 | Figur auf dem Wegenetz (`f_0a9f_0b4c`) plus Schleife |
| 7 | Skript, ein Sprite (`f_0883_0cbb`) |
| 8 | Skript, zusammengesetzte Figur (`f_0883_0d48`, `f_0883_1a82`) |
| 9 | wartet (Countdown 0x7fff) |
| 10, 11 | Figur mit Skript; 11 läuft zusätzlich auf dem Wegenetz. Karstens Gesten laufen in Modus 10 |

In den Raumdaten stehen nur 0, 1 (4 Objekte) und 3 (42 Objekte). Die Modi 7 bis 11 setzt der
Code zur Laufzeit. Fast alle Objekte mit Modus 1 oder 3 haben ein Skript, das den Modus beim
Laden ersetzt; ohne Skript bleiben vier (Chunks 14 und 17).

**Skripte:** Sektion 1 des Raum-Chunks: `"AN"`, u16, dann u32-Offsets bis 0. Jeder Eintrag
ist der Zustandsblock des Interpreters (0x78 Byte) plus Sequenztabelle: `+0` Offset des
nächsten Teils (zusammengesetzte Figuren), `+2` Objekt-id, `+4` Anzahl Sequenzen, `+5`
laufende Sequenz, `+6` gewünschte Sequenz + 1, `+7` Zustand, `+8` Zeitmodus der Bildliste,
`+9` Bild (0xff = unsichtbar), `+0x10/+0x12` Bedingung für den Sequenzwechsel, `+0x11`
Wartezeit danach, `+0x16` Schleifentiefe, `+0x17` Aufruftiefe, `+0x18` Aufrufstapel
(32 × u16), `+0x58` Schleifenzähler (16), `+0x68` Programmzeiger, `+0x6c` Bildliste, `+0x70`
Objekt, `+0x78` Sequenz-Offsets (ab Sektionsanfang). Die Räume haben 107 Einträge mit 414
Sequenzen in 25 Chunks, auch für Türen (drei Sequenzen). Dieselbe Struktur für Karsten liegt
global (`DS:0x1ed4`).

**Start:** `f_0883_1f82(objekt, sequenz)` (über `f_0883_2099(id, sequenz)`),
`f_0883_20d9(figur, sequenz)` für Figuren. Läuft schon eine Sequenz, wird die neue
vorgemerkt (`+6`) und greift, sobald die Bedingung (`f_0883_0486`) passt.

**Ablauf eines Schritts** (`f_0883_0642`): Ist eine Sequenz vorgemerkt und der Wechsel
erlaubt, startet sie. Dann laufen Befehle, bis einer ein Bild zeigt; dessen Dauer wird auf
den Countdown des Objekts addiert. Bild 0xff heißt „kein Bild“ (Flag-Bit 1). Ruht das
Skript, kommt alle 240 Ticks ein Leerschritt.

**Befehle** (Tabelle `DS:0x474`, Handler `f_0883_0d86` … `f_0883_1796`; Adressen sind
Offsets in die Sektion). Die Namen sind die des Listings von `tools/re/anim_disasm.py`.

| Code | Name | Wirkung |
| --- | --- | --- |
| 0 | end | vorgemerkte Sequenz starten, sonst ruhen |
| 1 / 2 | leave / next | innersten Block verlassen bzw. Schleife wiederholen |
| 3 a | block | Block öffnen; `a` = Adresse hinter dem Block |
| 4 a | call | Unterprogramm (ein `block` am Ziel wird übersprungen) |
| 5 / 6 | switch-never / -always | Sequenzwechsel gesperrt / jederzeit |
| 7 f, 8 n f…, 9 n (f, seq, a)… | switch-at-frame(s), switch-table | Wechsel nur bei diesen Bildern; Tabelle mit Übergangs-Code |
| 10 t | switch-wait | Countdown höchstens `t`, sobald ein Wechsel ansteht |
| 11 n a / 12 a | repeat / forever | Schleifen bis zum zugehörigen `next` |
| 13 a, 14 n a…, 15 n a… | goto, goto-random, call-random | Sprünge |
| 16 t / 17 t1 t2 | delay / delay-range | Standard-Bilddauer fest / zufällig |
| 18–21 w | move-x, move-y, set-x, set-y | Position |
| 22 dx dy w h | hotspot | Klickfläche des Hotspots mitziehen (`f_0883_13f2`); in den Skripten des Spiels nicht benutzt |
| 23 w | event | Ereignis an Engine und Raum |
| 24 b | mirror | 0 aus, 1 an, 2 umschalten |
| 25–28 w | scale-x/y, grow-x/y | Skalierung |
| 0x80+m | frame | ein Bild |
| 0x88+m | frames | Liste vorwärts |
| 0x90+m | frames-and-back | vorwärts, dann rückwärts bis Index 1 |
| 0x98+m | frames-random-walk | 2·n Schritte, je ±1 in der Liste (vor 32/47, zurück 15/47) |
| 0xa0+m | frame-random | ein zufälliges Bild der Liste |

`m` (untere 3 Bit) nennt die Quelle der Bilddauer: 0 `delay`, 1 `delay-range`, 2 ein Byte,
3 zwei Byte (von–bis), 4 ein Byte je Bild, 5 von–bis je Bild. Bei Listen stehen die Bytes von
Modus 2/3 vor der Anzahl. Die Handler ab `0883:0771` hat Ghidra nicht dekompiliert; sie sind
aus dem Assembler gelesen.

**Ereignisse** (`f_0eb9_1d97`, danach Raum-Callback `DS:0x1e60`): 1 gehaltene Textseite
freigeben, 2 Tür ist offen, 3 Tür ist zu (Geräusch 4), 5/6 Text zurückhalten/zeigen, 8 Tür
geht auf (Geräusch 3), 11/12 Karstens Geste zurücksetzen; ab 100 raumeigen. Ein Handler, der
12 zurückgibt, wartet, bis das in `DS:0x28c1` genannte Ereignis kam.

**Türen:** Sequenz 1 öffnet (kein Bild, Bild 0, Bild 1, je 10 Ticks), Sequenz 0 schließt
(40 Ticks warten, dann rückwärts), Sequenz 2 schließt sofort. Der Türzustand ist nur das
Flag-Paar: an und nicht versteckt = offen. `DS:0x1ede` merkt die Tür, die Karsten geöffnet
oder durchschritten hat; steht er nicht an ihr und will nicht zu ihr (`DS:0x16bb`,
`DS:0x289f`), schließt sie `f_0eb9_149d` wieder. Beim Betreten steht die Durchgangstür auf
Bild 1.

**Zusammengesetzte Figuren** (Modus 8, `f_0883_1a82`): Ein Eintrag mit `+0` ≠ 0 führt eine
Kette von Teilen. Teil: `+0` nächster Teil, `+2` Platzierung, `+3` Format, `+4` Objekt-id,
`+6` Objektzeiger (Laufzeit). Format 0: `+10/+12` x/y-Versatz, ab `+0xe` je Figur-Bild das
Sprite-Bild des Teils (0xff = aus). Format 1: ab `+10` je Figur-Bild 8 Byte `Platzierung,
Sprite-Bild, x, y, gespiegelt, ?`. Platzierung: 0 Hauptteil (sein Objekt trägt das Skript,
die anderen bekommen Modus 9), 1 unter dem bisher untersten Teil, 2 unter dem Hauptteil,
3 über dem bisher obersten, 4 über dem Hauptteil, 5 an dessen Oberkante, 6 absolute
Position. Gestapelt wird mit der Höhe des jeweiligen Sprite-Bilds.

## Panel, Inventar, Eingabe

Segmente `0c3f`, `0c1c`, `0eb9`.

**Klickflächen:** 17 Records zu 18 Byte ab `3115:0000` (`f_0c3f_0002` registriert sie mit
`f_179e_0210`), Rechteck ab `+8`, id bei `+16`: `0x100 + Verb` für die sechs Knöpfe (oben
Nimm/Gib 3, Benutze 4, Sprich mit 2; unten Optionsmenü 6, Benutze…mit 5, Betrachte 1),
`0x115/0x116` Pfeile, `0x11e…0x125` die acht Inventarfelder (4 × 2 ab x 200, Raster 27).
Gedrückte Knöpfe gibt es nicht: Die Leiste ist ein Bild ohne zweite Fassung.

**Reihenfolge überlappender Flächen:** `f_179e_07a0` hängt jede Fläche an den Kopf der
Liste; die zuletzt registrierte gewinnt. Bei Hotspots also der später gelistete (Schublade
vor Schreibtisch, Mutter vor Spüle).

**Inventar:** Bytes ab `DS:0x1602` (sortiert), Anzahl `0x1601`, erstes sichtbares Feld
`0x15ff`. Die Pfeile schieben um 1, mit der zweiten Maustaste um 4. `f_0c1c_000c` lädt die
Icons aus `PANELS.DAT` ([DATEN.md](DATEN.md#ressourcen-tabellen)).

**Verb-Auflösung:** Das Panel kennt nur sechs Verben. Beim ersten Objekt laufen die Handler
der Phase 2: Benutze wird bei Klasse 5 zu Öffne/Schließe, bei Türen zu Öffne/Gehe durch,
Nimm/Gib zu Gib…an (eigener Gegenstand) oder Nimm.

### Satz und Handler-Ergebnisse

**Satz-Zustand** `DS:0x288f`:

| Zustand | Bedeutung |
| --- | --- |
| 0 | nichts gewählt; Zeigen auf ein Ding lässt die Phase-1-Handler ein Verb vorschlagen |
| 1 | Zeiger auf einem Verb-Knopf |
| 2 | Verb gewählt, Objekt gesucht; Zeigen ruft Phase 2 (Ergebnis 5 = Verb ersetzt, 2 = nichts zu tun) |
| 3 | zweites Objekt gesucht (Verben 5 und 9, oder Handler-Ergebnis 6); Zeigen ruft Phase 0x10 |
| 4 / 5 / 6 | Karsten läuft zum Objekt (ohne / mit gewähltem Verb / zum zweiten Objekt) |
| 7 | Handler lief (Phase 4, beim zweiten Objekt 0x20; nicht angekommen: 0x80) |
| 8 | wartet auf das, was der Handler verlangt hat |

- `f_0eb9_0a0d` Zeigen, `f_0eb9_14c1` Verb-Klick, `f_0eb9_0c58` Klick auf ein Ding,
  `f_0eb9_07c7` losgehen (nur wenn ein Handler existiert: Die Suche mit Flag 0x1000 ruft
  nicht auf), `f_0eb9_0698` Weg zum Hotspot, `f_0eb9_087f` angekommen, `f_0eb9_0965` je
  Durchlauf der Hauptschleife.
- **Handler-Ergebnisse:** 0 weiter suchen, −1 Suche erneut beginnen. 8…12 setzen
  Warte-Bits in `DS:0x289b`: 8 → 0x40 (endet nur durch den Spieler), 9 → 0x80 Karsten steht,
  10 → 0x10 Dialog zu Ende, 11 → 0x20 Timer `DS:0x37af`, 12 → 0x100 Animations-Ereignis
  `DS:0x28c1`. Alles andere beendet den Satz (`f_0eb9_003f`). Die meisten Handler geben 10
  zurück, der Satz endet also mit dem Dialog. Ergebnis 11 gibt kein Handler des Spiels zurück.
- Danach ruft `f_0eb9_0654` die Completion `DS:0x28bb` mit 0. Gibt sie 0 zurück, wird weiter
  gewartet und sie später erneut gerufen. So läuft `f_1586_0000`: erst hinter den Ausgang
  gehen (Warte-Bit 0x80), dann Raumwechsel.
- Klick, während Karsten läuft: auf dasselbe Ding nimmt den Auftrag zurück, auf etwas anderes
  ruft die Completion mit 1 (Abbruch). Während des Wartens mit 2.
- Zweites Objekt: Handler passen, wenn `second` die id ist, `~second` die Klasse, oder
  0 / −1. Klasse eines Gegenstands: Byte `DS:0x527 + id`.
- Das Optionsmenü (Verb 6) läuft sofort über Phase 4 mit Objekt 0: `f_0eb9_04bd` setzt
  `f_0eb9_0489` als Completion, die das Menü öffnet.

### Hinweistext am Zeiger

`f_0cfd_1810`: Kommt der Zeiger im Bild auf einen Hotspot mit Label (Zeiger `+0x16` des
Hotspot-Satzes), zeigt die Hauptschleife `f_0eb9_0fce` das Label als Text. Bei den meisten
Dingen ist es der Name, bei Ausgängen das Ziel („Zur Stadt“, „In die Küche“). In den Daten
hat jeder Hotspot ein Label.

- Der Hinweis ist Zustand 2 des Text-Kanals 0 (`DS:0x1da0`) mit Sprecher-Slot 11.
  `f_0cfd_1810` trägt dessen Eintrag in die Sprecher-Tabelle `DS:0x1d56` selbst ein: Art 0
  (feste Stelle) an der Mausposition `DS:0x1854/0x1856` im Moment des Aufrufs,
  Ausrichtung 1. Der Text bleibt also stehen, solange der Zeiger auf demselben Hotspot ist,
  und folgt ihm nicht. Seiten-Timer `0x7fff`: keine Dauer.
- Ausrichtung in `f_1269_0082` (Sprungtabelle `1269:01d8`): 0 darüber, wenn Platz ist, sonst
  darunter; 1 immer über dem Anker; 2 darunter; 3 mittig. Waagerecht zentriert, danach auf
  das Bild begrenzt.
- Farbe: Farbsatz `2139:0006`, der Eintrag vor Karstens.
- `DS:0x28a3/0x28a5` merkt sich den Hotspot, für den zuletzt entschieden wurde. Nur ein
  Wechsel zeigt oder löscht (`f_0cfd_1a0e`) den Hinweis. Jeder Klick setzt den Merker auf −1:
  Der Hinweis kommt danach an der Klickstelle wieder.
- Ein Text (Zustand ab 3) verdrängt den Hinweis; solange Text läuft, bleibt der Merker
  stehen. Nach dem Text kommt der Hinweis deshalb erst wieder, wenn der Zeiger auf ein anderes
  Ding kommt. `f_0cfd_1810` gibt 0 zurück, wenn gerade Text läuft, und der Merker wird dann
  zurückgesetzt.
- Weg ist er auch bei gesperrter Eingabe (Bit 1 von `DS:0x289b`), ohne Mauszeiger
  (`DS:0x1e64`), auf dem Panel, beim Öffnen des Menüs und beim Raumwechsel (`f_0eb9_017a`).

### Satzzeile

`f_0eb9_14c1`: Der Satz entsteht per `sprintf` aus dem Verb-Muster, den beiden Namen und
Farbcodes dazwischen (Zeichen 9, `\n`, `0xd`); fehlt ein Name, steht dort „ ??? “
(`DS:0x53f`). `f_0c3f_0b3e` zentriert die Zeile, `f_0c3f_0312` zeichnet sie bei y = 0x80 und
schneidet bei 320 Pixel ab. Farben (Tinte = Index + 1): Gelb für das, was gesetzt ist, Rosa
für das, worauf der Zeiger nur zeigt, Orange für die Lücke. Nach Zustand: Bis 1 ist alles nur
gezeigt, bei 2 steht das Verb, bei 3 Verb und erstes Objekt, ab 4 alles. Den Raumnamen zeigt
die Zeile nur mit einem Debug-Startschalter (0x20,
[TRIVIA.md](TRIVIA.md#1-versteckte-startschalter-in-xp01)).

### Tasten

`f_179e_0611` liefert 0x100 Esc, 0x101 Enter, 0x105 Tab, 0x3nn F-Tasten. In der
Hauptschleife öffnet Esc das Optionsmenü, Tab setzt den Zeiger auf den nächsten Hotspot
(`f_0eb9_0e6c`: erst die Ausgänge in der Reihenfolge des Raum-Records, dann die übrigen vom
zuletzt angemeldeten an, am Ende von vorn; verdeckte Mittelpunkte werden übersprungen). Im
Menü schließt Esc, Tab geht zum nächsten Eintrag (`11a0:0a31`). F2, F10, Shift-F2 und
Shift-F3 wirken nur mit Debug-Startschaltern
([TRIVIA.md](TRIVIA.md#1-versteckte-startschalter-in-xp01)).

### Dialog-Auswahl

`f_0cfd` um `0xe8d`, Liste in Segment `1269`. Das Panel verschwindet (`f_0c3f_05da(1)`), an
seiner Stelle stehen die Antworten in einer Liste, deren Beschreibung bei `DS:0x4f8` liegt:
5 Zeilen, x = 5, y = 132, Breite 310, Zeilenhöhe 13, dazu Zeiger auf die Farbtabelle
`2139:0000`, auf die Zuordnung Zeile → Antwort und auf die Zeilentexte. `f_1269_0504` hängt
eine Antwort an und bricht sie wortweise um (`f_1269_05d1`: Ein Wort passt, solange danach
noch mindestens ein Pixel frei ist); was nicht mehr in die fünf Zeilen passt, entfällt. In
den Daten brauchen 2 von 83 Antworten zwei Zeilen, keine Auswahl mehr als fünf.
`f_1269_03be` zeichnet mit Farbe `Tabelle[0]`, die Antwort unter dem Zeiger mit
`Tabelle[3]`; das Steuerzeichen `0x01 n` im Text wählt `Tabelle[n]` bzw. `Tabelle[3 + n]`.
Welche Antwort gemeint ist, ergibt die Zeile unter der Maus ((y − 132) / 13) über die ganze
Bildbreite. `Tabelle[0]` = `0xf8` und `Tabelle[3]` = `0xe8` ergeben mit der Tinte
„Farbe + 1“ in der Palette dasselbe Grün (`0xf9` = `0xe9`); die Antwort unter dem Zeiger sieht
also nicht anders aus. Ob das Original doch einen sichtbaren Unterschied zeigt, etwa über
einen Schriftrand in der dunkleren Nachbarfarbe, ist ungeklärt (nur in DOSBox zu sehen).

### Optionsmenü

`f_11a0_0451`, gezeichnet von `f_11a0_0002`; Ghidra dekompiliert die Funktion nicht, sie ist
aus dem Disassembly gelesen. Das Menü ersetzt das Raumbild: Rahmen in Palettenfarbe `0xc1`,
darin ein Feld in `0xc0` (Zeilen 15…112), beide Farben aus `DS:0x14c8`. Titel `DS:0xe60` bei
y = 2, alle Texte zentriert. Einträge: Zeiger ab `DS:0x14a4` auf Sätze zu 10 Byte:
Textfarbe, Hintergrund, y, aktuelle Wahl, Zeiger auf die Texte der Wahlmöglichkeiten. Die
Tinte ist wie beim Sprechtext Farbe + 1; der Eintrag unter dem Zeiger wird mit `0xfe` neu
gezeichnet (weiß). Jeder Eintrag ist eine Klickfläche von Zeilenhöhe.

| Eintrag | Klick | Wirkung |
| --- | --- | --- |
| Musik ein/aus | `0x904` | `DS:0x212` kippt. Aus: Das endlos laufende Stück (`DS:0x216`) stoppt, und weil `f_0590_091c`, `06a9`, `07a5`, `08a9` alle `0x212` prüfen, schweigen auch die Geräusche. Ein: Das Stück startet von vorn |
| Maus (5 Stufen) | `0x966` | `DS:0x16f3`, `f_147a_05dc` stellt die Maus ein |
| Textanzeige (3) | beim Schließen | die vier Wörter ab `DS:0x167d` aus der Tabelle `DS:0x14ce`: langsam 150/12/16/1500, normal 120/8/10/1000, schnell 100/4/6/800 |
| Spielerbewegung (3) | beim Schließen | Karstens Verzögerungs-Byte `DS:0x16a7` aus `DS:0x14e6`: 14, 11, 8. Eine vierte Stufe „****“ (2) wird übersprungen, außer mit Startschalter (`DS:0x1edc` Bit 4) |
| Spielstand speichern / laden, Spiel beenden | `0x98b`, `0x9b1`, `0x9d8` | Rückfrage `f_11a0_00d2` (Texte ab `DS:0x1424`), dann `f_147a_044e` / `f_147a_0518` bzw. Raum −2; alle drei schließen das Menü. Beenden fragt danach noch, ob vorher gespeichert werden soll |
| Zum Spiel | | schließt |

Beim Öffnen liest das Menü Text- und Laufgeschwindigkeit aus den geltenden Werten zurück
(kleiner als „normal“ heißt schnell, größer langsam). Karstens Startwert 13 liegt zwischen
langsam und normal und erscheint als „langsam“; erst ein Durchschalten setzt einen der drei
Tabellenwerte. Das Menü erscheint über eine Sekunde, indem immer wieder ein zufälliges Pixel
der oberen Bildhälfte und sein Spiegelbild in der unteren übernommen werden, so oft die
Maschine es schafft; der Zeiger ist danach die Hand. Esc schließt, Tab geht zum nächsten
Eintrag.

**Rückfrage** (`f_11a0_00d2`): ein Kasten mitten im Bild, 60 Zeilen hoch und 16 Pixel breiter
als der längste seiner drei Texte, mit zwei Randlinien (Palette `0xfe`, `0xff`). Oben die
Frage auf `0xc1`, darunter die beiden Antworten in Zeilen zu 20 (grün ja, rot nein); um die
Antwort unter dem Zeiger liegt ein Rahmen in `0xee`. Nur ein Klick auf eine Antwort schließt
ihn.

### Spielstand und Konfiguration

**Spielstand** (Segment `147a`): Es gibt genau einen. `f_147a_044e` kopiert in einen Puffer
(Segment `3163`) und schreibt ihn als Datei (`f_147a_0241`, mit Prüfsumme): die
Zustands-Bytes `DS:0x26f6` (0x45 Byte), die Objektzustände aller Räume `DS:0x1f56` (0x20 Byte
je Raum; der aktuelle Raum wird vorher mit `f_14dd_068a` hineingeschrieben), den Raum-Stapel
`DS:0x1f4e`, Karstens Satz `DS:0x1693` (0x30 Byte, darin Wegpunkt, Richtung, Tempo) und
0x7f Byte ab `DS:0x15fe` (Inventar). Variablen der Raum-Module gehören nicht dazu.
`f_147a_0518` lädt nicht selbst, sondern setzt den nächsten Raum auf 60; dessen Funktion
`f_147a_052c` holt die Daten zurück und betritt den gespeicherten Raum mit Ausgang −1,
worauf `f_0a9f_10b5` Karsten auf den Wegpunkt seines Satzes stellt. Der Raum beginnt dabei
von vorn (Raumfunktion, Blenden, Musik).

**Start und Konfiguration:** `f_04e3_0001` öffnet vor der Raumschleife ohne Bedingung das
Optionsmenü (`f_11a0_0451`); das Spiel beginnt also vor schwarzem Bild mit dem Menü.
`SAVEGAME.CFG` (Kennung „DSchCFG“) hält den Mausschritt (`DS:0x16f3`), die acht Bytes des
Texttempos (`DS:0x167d`) und das Lauftempo (`DS:0x16a7`); `f_147a_0072` liest sie beim Start
(und stellt dabei auch `SAVEGAME.SAV` bereit), `f_147a_0373` schreibt sie am Programmende.
Ein weiteres Wort der Datei (`DS:0x1718`) ist ungedeutet.

### Mauszeiger

Segment `179e`, Auswahl in `0cfd`. `CMBMOU.DAT` enthält 14 Bilder: Pfeil, Fragezeichen,
schlafendes Gesicht, zeigende Hand, greifende Hand, zuhörendes Gesicht, acht Bilder eines
sprechenden Gesichts. Sechs Zeiger-Sätze zu 32 Byte ab `DS:0x234`: Versatz des Bilds zur
Mausposition (+4, +6), Flags (+8), erstes Bild (+0xa), kürzeste Wartezeit (+0xc), Bildzahl
(+0xe), Spanne der Wartezeit (+0x10). Satz 5 ist animiert (Flags `0x2f`): `f_179e_0f4f` geht
zufällig ein Bild vor oder zurück, `f_179e_0f18` wartet dazwischen 3 + 0…6 Einheiten
(Fünfzigstelsekunden, Timer-Teiler `DS:0x314`).

| Satz | Bild | Wann |
| --- | --- | --- |
| 0 | Pfeil | Normalfall in Räumen mit Wegenetz (`f_0cfd_06cd`, `DS:0x1e66`) |
| 1 | Fragezeichen | über der offenen Dialog-Auswahl: deren Klickfläche `3139:002a` trägt bei +6 die Zeiger-Nummer 1 |
| 2 | zeigende Hand, Fingerspitze an der Mausposition | Normalfall ohne Wegenetz (Mauer) |
| 3 | greifende Hand | nie gesetzt |
| 4 | zuhörendes Gesicht | ein anderer spricht (`f_0cfd_06af(3)`) |
| 5 | sprechendes Gesicht | Karsten spricht, auch nach einer gewählten Antwort (`f_0cfd_06af(4)`) |

Klickflächen können bei +6 einen Zeiger für „Maus darüber“ und bei +7 einen für „Taste
gedrückt“ tragen; Panel-Flächen und Hotspots haben dort 0. `f_0eb9_18f4` nimmt den Zeiger
weg (Szenen, die von selbst laufen, und während Karsten durch einen Ausgang geht),
`f_0eb9_1917` gibt ihn zurück; jeder Raum beginnt mit Zeiger (`DS:0x1e64`). Der Wechsel des
Zeigers kommt drei Durchläufe der Hauptschleife später (`DS:0x1e3e`). Für das schlafende
Gesicht und die greifende Hand gibt es in `XP01` keinen Aufrufer.

## Der Wald und das Labyrinth

Raum 23 „Wald“ und die namenlosen Räume 30–59 sind Typ 3 und werden aus dem gemeinsamen
Chunk 19 gebaut ([DATEN.md](DATEN.md#raumtypen-und-omp)).

**Labyrinth** (Segment `04b0`): Beim ersten Betreten zählt `f_04b0_01cd` Entfernungen von
drei Räumen aus (57 → 1, 30 → 20, 44 → 10) über die Ausgangs-Plätze 1…4 (`f_04b0_00ab`).
Danach macht `f_04b0_013d` daraus je Raum den Platz, den die Landkarte zeigt (Tabelle
`1ffc:04a0`): zur Ruine (nur Räume 30–39), zum Waldrand, nach Raum 50 über Platz 0, sonst
zum Nachbarn mit Entfernung − 1. „Landkarte benutzen“ (`f_04b0_0004`) schickt Karsten durch
diesen Ausgang. Mit Karte führt der Weg 18 → 40 → 46 → 45 → 44 → 50 → 54 → 57 → 23. Ohne
Karte klagt er nach `DS:0x2733` Räumen (Start 10, je Klage + 2 bis 30). Die Schleife spielt
alle 1–3 Sekunden eines von drei Geräuschen. In der Ruine (Raum 18) schickt „Landkarte
benutzen“ Karsten durch Ausgang 101 ins Labyrinth (Raum 40).

**Verlassen nach Gesprächen:** Die Dialog-Codes 120…129 rufen `f_1586_05e1(Code − 20)`:
Karsten geht nach dem Gespräch von selbst durch Ausgang 100…109 (129 = zur Karte, 120 =
Zimmertür nach dem Aufwachen, 125 = Schuppen bzw. Stammtisch → Wohnzimmer).

## Ton: die Treiber

Die Formate von `PSMP2L.DAT` und `PSMDRV.DAT` stehen in [DATEN.md](DATEN.md#ton-dateien).

**FM-Treiber `MUS`:** Die Timer-Routine (`0xa71`) zählt Ticks; alle „Ticks je Schritt“
arbeitet sie die fälligen Ereignisse ab (je Stimme und Schritt höchstens eins) und schreibt
danach die Träger-Pegel mit der Musik-Lautstärke. Register schreibt sie nur, wenn sich der
Wert gegenüber ihrem Schatten (`0x5c4`) ändert. Endet die Liste einer Stimme, deren Taste
noch an ist, endet damit das ganze Stück (Carry aus dem Registervergleich bei `0x7df`).
Blenden rechnet in 1/256 je Tick; ein Tick vor jedem Schritt bekommt der Sample-Treiber
seinen Aufruf. Der Treiber kann den Rhythmus-Modus des OPL2; die Musik nutzt ihn nicht.
Ebenso ungenutzt: Tempo- und Tonhöhen-Faktor (Einsprünge 3, 4) und Pause (14).

**Schlagzeugspur** (`MDH`, im `DMA`-Treiber): spielt die Schläge der Spur auf Sample-Kanälen;
das zweite Byte eines Kanals wertet der Treiber nur bei Überlast aus.

**Mischer** (`DMA`, `0x196b`): Blöcke von 128 Samples, 8 Bit. Das Spiel fordert sechs Kanäle
für Geräusche an (reihum vergeben; sind alle belegt, verliert der, der an der Reihe ist),
dahinter liegen bis zu acht Kanäle fürs Schlagzeug. Ausgaberate aus der Zeitkonstante der
Karte: 256 − `0xd0` = 48 µs, also 20 833 Hz (nur beim Sound Blaster 1.x stellt das Spiel
70 % ein). Umgerechnet wird ohne Interpolation: ein neues Byte, wenn der Phasenzähler
überläuft. Ein Schlag beginnt mit dem nächsten Block. Lautstärke der Geräusche: `0x3c` von
`0x100` (`f_18fd_044a(0x3c)` in der Hauptfunktion). Mehrfaches Abspielen eines Samples und
den Stream-Kanal 0 nutzt das Spiel nicht.

**Spielseite:** `f_0eb9_1949(n)` spielt Geräusch n, wenn es geladen ist: 0–11 immer
(`f_1458_01c1`), 12–20 nur in Räumen, deren Maske (`2140:0000`, Wort je Raum) das Bit n − 12
hat. Sample-Nummer: Byte `2140:0034 + n`. Musik je Raum: `DS:0x13e8` (Wort je Raum, −1:
keine); Räume vom Typ 3 (Wald) nutzen in beiden Tabellen den Index 20. `f_0eb9_00b8` startet
das Stück beim Betreten endlos, `f_0eb9_017a` blendet es beim Verlassen 1,5 s aus und stoppt
es nach der Bildblende `f_10b8_0210`; zwischen Wald-Räumen läuft es weiter. Schritte:
`f_0a9f_0b4c` spielt Geräusch 0 bzw. 1, wenn eine Figur Lauf-Bild 1 bzw. 4 verlässt;
`f_0a9f_0c0c` spielt Geräusch 2 bei jedem Umdrehen.

## Raumwechsel: die Bildeffekte

Segment `10b8`. Ein Raumwechsel hält das Spiel an und zeigt zwei Effekte auf dem Raumbild
(320 × 128). Ihr Takt ist der 100-Hz-Zähler `DS:0x1c82`, den jeder Effekt auf 0 setzt.

| Effekt | Funktion | Wann | Ablauf |
| --- | --- | --- | --- |
| Verlassen | `f_10b8_0210(n)` | `f_0eb9_017a`, außer zwischen Wald-Räumen; n = Zufall 1…6 | 32 Schritte zu 3/100 s |
| Einschieben | `f_10b8_0cab` | `f_0eb9_00b8`, Normalfall | 32 Schritte zu 2/100 s |
| Jalousie | `f_10b8_03ba` | `f_0eb9_00b8`, wenn alter und neuer Raum beide Typ 3 (Wald) oder beide Typ 5 (Finale) sind (`f_14dd_08f1`) | 24 Schritte zu 4/100 s |

**Verlassen:** n ist eine Farbmaske (Bit 0 Rot, 1 Grün, 2 Blau). Die Palettenplätze
`0xc0…0xcf` bekommen 16 Stufen dieser Farbe (Wert 4 × Stufe). `f_1373_015e` ersetzt jedes
Pixel durch `0xc0` + Helligkeit ((5 r + 9 g + 2 b) × 4 >> 8 aus der 6-Bit-Palette),
`f_1373_01bd` mittelt in Blöcken von 4 × 4. Dann wächst von der Bildmitte ein Rahmen (erst
10 × 4, je Schritt ein Ring von 5 × 2 Pixeln), in dem dieses Mosaik das Bild ersetzt; dabei
wird die Farbe je Schritt dunkler (`f_0563_002b`, von 252/256 auf 128/256). Davor startet
`f_0590_08a9(1500)` das Ausblenden der Musik, danach stoppt `f_0590_08fa` sie.

**Einschieben:** Das neue Bild liegt fertig im Puffer. Je Schritt kommen 10 Pixel dazu: gerade
Zeilen schieben sich von links herein (rechter Bildteil voran), ungerade von rechts
(`f_1373_028f` kopiert jede zweite Zeile).

**Jalousie:** Eine Front aus neun Bändern zu 8 Zeilen wandert nach unten, 8 Zeilen je
Schritt. Band j (0 = fertig) zeigt die unteren 8 − j Zeilen seines Bildteils, darunter
schwarze Linien, die zur Front hin kürzer werden (320 − 40 j Pixel, die zweite halb so
breit). Raum-Module nutzen die Jalousie auch, um den Raum neu aufzubauen (Karsten im Bett,
die Mauer nach dem Übersprühen).

## Vor dem Spiel: das Intro

`DS1.BAT` startet erst `XP00.EXE`, dann `XP01.EXE`. `XP00` ist ein eigenes Programm auf
derselben Bibliothek (Datensegment `0e3a`). Ablauf in `f_0323_08f5`, Bilder aus
`INTROS.DAT`:

1. `f_0323_04d0`: zwei Logos. Das erste (Bild 4): einblenden (Schritt 4), 1,5 s stehen
   lassen, ausblenden. Ein Klick überspringt den Rest der Logos. Das zweite ist animiert
   (`f_03b5_0003`; nur mit `/FXOFF` zeigt das Programm stattdessen Bild 6 wie das erste).
   Ressource 12 enthält dafür zwei Tabellen: eine Palette und das Logo in 287 Spalten zu
   1 × 123 Pixel, und acht Masken 320 × 200. `f_03b5_04ae` liest aus einer Maske je
   Bildschirmspalte Oberkante und Höhe (erstes gesetztes Pixel, dann die Länge des Laufs),
   `f_03b5_0584` zeichnet jede Logo-Spalte auf diese Höhe gestreckt. Maske 0 ist eine Welle,
   Maske 7 die echte Form. Ablauf: Mit Maske 0 und Helligkeit 0x70 schiebt sich das Logo von
   rechts herein (2 Spalten je 1/100 s) bis Spalte 16; dann alle 4/100 s die nächste Maske,
   je 4 heller; weiter um 4 je Bildaufbau bis 0x100; eine Sekunde stehen; um 2 je Bildaufbau
   ausblenden.
2. `f_0323_0555`: Titelbild (8) mit Stück 0, darauf das Startmenü: drei zentrierte Zeilen ab
   y = 160 im Abstand 13 (`DS:0x826`), weiß, unter dem Zeiger gelb. Ohne `SAVEGAME.SAV` ist
   „Altes Spiel fortsetzen“ grau und nicht wählbar. Nach der Wahl: Musik 2 s ausblenden, Bild
   ausblenden.
3. Nur bei „Neues Spiel beginnen“: `f_0323_013e`, Karstens Porträt (10) und sechs Textseiten
   (`DS:0x95a`) in Gelb, zentriert ab y = 167 im Abstand 15, jede bis zu einem Klick. Danach
   löscht `f_005c_0008` den alten Spielstand.

Rückgabe 1 neues Spiel, 2 fortsetzen, 3 beenden (dann startet `XP01` nicht).

## Nach dem Spiel: Abspann und Schlussbilder

Segment `12d3`. Der Abspann liegt in `XP01`, nicht in einem eigenen Programm (`XP02` ist nur
der Betrachter für `INFO.DOK`). Die Hauptfunktion ruft nach der Raumschleife:

- Raum −1 (durchgespielt): `f_12d3_0636`. Banner (`EXTROS` 2) mit Palette 3 einblenden,
  Stück 4 endlos, dann scrollt der Abspanntext im Fenster (60, 20, 200 × 160) über dem Bild,
  eine Zeile alle 3/100 s, und beginnt nach seiner Gesamthöhe von vorn. Ein Klick oder eine
  Taste: Musik 2 s ausblenden, Bild ausblenden, Schlussbild (`EXTROS` 0) einblenden, auf Klick
  warten, ausblenden, Ende.
- sonst (beendet): `f_12d3_03a7`. Schlussbild, Klick, Banner, Klick, Ende.

Blenden (`f_12d3_0055`): Die Palette des Bilds wird mit n/256 skaliert (`f_0563_002b`), n in
Schritten von 4 (Abspann) oder 8, ein Schritt je Bildaufbau. `f_1afa_00f0` wartet auf den
Bildaufbau.

Abspanntext: Zeiger ab `DS:0xad6`. Das erste Zeichen einer Zeile bestimmt, was sie ist
(`f_12d3_010a`); eine Zeile steht auf der Höhe, die vor ihr erreicht war, erst danach kommt
ihr eigener Vorschub. Start bei 160. Text steht zentriert im Fenster
(x = 60 + (200 − Breite) / 2).

| Zeichen | Vorschub | Text |
| --- | --- | --- |
| `p` | 16 | ja, Farbe `0xf4` (gelb): Rubrik |
| `n` | 15 | ja, `0xf6` (hellblau): Name |
| `c` | 14 | ja, `0xe6` (türkis) |
| `*` | 80 | nein |
| `/` | 8 | nein |
| `.` | 4 | nein |
| `+`, `-` | 0 | nein |
| sonst | 16 | nein |
