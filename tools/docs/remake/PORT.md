# Der Port

Wie das Remake das Originalprogramm nachbaut: die Regeln, das Vorgehen je Raum, die
Bausteine der Engine, wo welcher Teil des Originals steckt, was die Tests decken, wo der Port
bewusst abweicht und welche Fehler bekannt sind. Wie das Original arbeitet, steht in
[PROGRAMM.md](../re/PROGRAMM.md), die Datenformate in [DATEN.md](../re/DATEN.md), die
Werkzeuge in [WERKZEUGE.md](../re/WERKZEUGE.md). Was über den Port hinausgeht (Komfort,
Einordnung, Spiel+), beschreiben [KONZEPT.md](KONZEPT.md) und [SPIELPLUS.md](SPIELPLUS.md).

Alle 26 Raum-Segmente sind portiert. Das Spiel ist mit Intro, Ton, Optionsmenü, Spielstand
und Abspann von Anfang bis Ende spielbar; die Tests spielen es durch.

## Grundsätze

- Der Engine-Kern `src/engine/` ist reines TypeScript ohne React. Die Zeit läuft in Ticks zu
  120 Hz über `engine.tick(dt)`, wie der Spieltakt des Originals.
- Handler und Callbacks heißen wie die Originalfunktion (`f_SSSS_OOOO`). Wer eine Funktion im
  Dekompilat sucht, findet den Port unter demselben Namen.
- Raumdaten (Dialoge, Hotspots, Objekte, Wegenetze, Skripte, Tabellen) kommen nur aus den
  extrahierten JSON-Dateien in `public/assets/extracted/`. Kein Modul trägt Daten des
  Originals von Hand ein.
- Zustands-Bytes stehen unter ihren DS-Adressen (`engine.mem`, `src/engine/memory.ts`);
  `ADDR` benennt sie, sobald die Bedeutung feststeht.
- Ein Raum-Modul hält keinen eigenen Zustand in Modul-Variablen. Was im Original ein Static
  des Raums ist, steht in `roomVars("<modul>", () => ({ … }))` und wird als `vars(e).x`
  gelesen. So gehört es zur Engine: Es lebt über Raumwechsel hinweg, steht wie im Original
  nicht im Spielstand und hat nach einem Neustart seine Startwerte.
- Engine-Aufrufe, deren Wirkung der Port nicht nachbildet, gehen als
  `engine.call("f_…", …)` hinaus ([Bekannte Fehler und Lücken](#bekannte-fehler-und-lücken)).
- Die Engine meldet, was die Hülle tun soll, als Ausgaben (Ton, Spielstand, Konfiguration,
  Spielende). Die Hülle (`src/ui/`) zeichnet und spielt ab; sie verändert keine Spiellogik.

## Wie ein Raum portiert wurde

Jedes Raum-Modul unter `src/engine/rooms/` ist auf demselben Weg entstanden:

1. In `logic/rooms.json` standen die Funktionen des Raums (`main`, `callback`,
   `handlers[].fn`). Gelesen wurden sie im Dekompilat `decompiled/xp01/seg_SSSS.c`
   (`npm run decompile`). Fehlte dort `main` oder ein Handler, kam er aus dem Disassembly
   (`disasm.py <seg*16+off> <len>`). Sprungtabellen wurden mit `struct.unpack_from` aus dem
   Load-Image gelesen (`disasm.load_image()`); Ghidra ordnet Switch-Fälle nach Adresse, nicht
   nach Index ([WERKZEUGE.md](../re/WERKZEUGE.md#code-lesen)).
2. Dialoge, Hotspots, Objekte, Akteure und Wegpunkte kamen aus `logic/room-NN.json`. `NN` ist
   der `chunk` aus `rooms.json`, nicht die Raumnummer. Animations-Skripte zeigt
   `anim_disasm.py <chunk>`.
3. Das Modul bekam seine Teile: `arrive` sind die Zeilen der Hauptfunktion vor `f_0eb9_0207`
   (sie dürfen den Eingang umschreiben), `enter` ist die Hauptfunktion bis zur Schleife,
   `tick` die Zusätze der Raumschleife, `callback` der Dialog-Callback, `animation` die
   Ereignisse der Animations-Skripte, `handlers` die Hotspot-Handler unter ihrem
   Originalnamen. Raumwechsel laufen über `engine.goToRoom`. Eingetragen wurde das Modul in
   `src/engine/rooms/index.ts` unter der Raumnummer.
4. Zustands-Bytes wurden über `engine.mem` mit ihrer DS-Adresse angesprochen. Ghidra zeigt sie
   als `uRam000337xx`; der DS-Offset ist der Wert − 0x31ef0.
5. Was die Engine noch nicht konnte, ging zunächst als `engine.call` hinaus und wurde danach
   in der Engine nachgebaut.
6. Für den Raum kamen Fälle in `tools/_selfcheck.mjs` dazu. Zum Ansehen einer Szene diente
   `?room=N&set=ADDR:WERT&items=…`, im Browser oder in `tools/ui_smoke.mjs` mit Screenshot.

Wer ein Raum-Modul ändert, geht denselben Weg: Originalfunktion lesen, Modul anpassen,
`npm run check` und `npm run check:story`.

## Bausteine für Raum-Module

Alle in `src/engine/engine.ts`; in Klammern die Originalfunktion, soweit eine dahintersteht.

| Bereich | Bausteine |
| --- | --- |
| Dialoge | `runDialog` (`f_0cfd_172f`), `queueDialog` (`f_0cfd_1781`), `runDialogSequence` (`f_0eb9_1691`), `hideText`/`showText`, `playBackground` (`f_0cfd_19a4`), `setTextTiming` |
| Objekte | `startSequence` (`f_0883_1f82`), `playObject` (`f_0883_20b3`), `showObject` (`f_14dd_084a`), `hideObject` (`f_14dd_096b`), `moveObject`, `copyColour` (`f_0590_09e2`) |
| Karsten | `walkTo`, `face`, `sendThrough` (`f_1586_05e1`), `closeUsedDoor` (`f_0eb9_149d`), `usedDoor`, `karstenVisible`, `redraw` |
| Nebenfiguren | `placeActor` (`f_0a9f_0ea6`), `walkActor`, `removeActor` (`f_0a9f_0e7f`), `actorAt`, `actorList` |
| Inventar | `addItem` (`f_0c3f_095c`), `removeItem` (`f_0c3f_09e1`), `hasItem` (`f_0c3f_0b06`) |
| Ablauf | `goToRoom`, `random` (`f_1eb5_0028`), `mem`, `timer100` (`DS:0x1c82`), `lockInput` (`f_0eb9_188a`/`18a4`), `setSpeaker`, `speakers` |

Teile eines Moduls (`RoomModule`): `arrive`, `enter`, `tick`, `animation`, `callback`,
`handlers`. Vorlagen: `ralf.ts` (ein Gesprächspartner), `monopol.ts` (viele Sprecher,
Geben), `laden.ts` (Szene mit Nebenfigur und Warten auf Wegpunkte), `jz.ts` (ein Modul für
mehrere Räume, Einstieg je Story-Stand), `zimmer.ts` (Karsten im Bett, Tageswechsel),
`wald.ts` (Wald und Labyrinth).

## Was wo nachgebaut ist

| Original ([PROGRAMM.md](../re/PROGRAMM.md)) | Port |
| --- | --- |
| [Verb-System](../re/PROGRAMM.md#verdrahtung-der-räume-und-verb-system), Handler-Suche | `src/engine/engine.ts`, globale Handler in `src/engine/globals.ts` |
| [Satz und Handler-Ergebnisse](../re/PROGRAMM.md#satz-und-handler-ergebnisse) | `src/engine/sentence.ts` |
| [Laufen](../re/PROGRAMM.md#zeit-laufen-figur) | `src/engine/walk.ts`; Nebenfiguren in `engine.ts`, Daten `scene.actors` und `walk[platz]` |
| [Sprechtext und Dialoge](../re/PROGRAMM.md#schrift-und-sprechtext) | `src/engine/dialog.ts` (`DialogPlayer`, Warteschlange `enqueue`, gehaltene Seite `release`), Callback `Engine.dialogEvent` |
| [Objekt-Animationen](../re/PROGRAMM.md#objekt-animationen) | Skripte `src/engine/anim.ts`, Modi 0–3 `Engine.animate`, zusammengesetzte Figuren `Engine.layoutFigure` |
| Raum-Module | `src/engine/rooms/` |
| [Intro](../re/PROGRAMM.md#vor-dem-spiel-das-intro) | `src/engine/intro.ts` |
| [Abspann](../re/PROGRAMM.md#nach-dem-spiel-abspann-und-schlussbilder) | `src/engine/ending.ts` (`layoutCredits`) |
| [Ton](../re/PROGRAMM.md#ton-die-treiber) | `src/audio/` |
| Schrift | `src/ui/BitmapText.tsx` |
| Satzzeile | `Engine.sentenceRuns`, gezeichnet von `Sentence` in `src/ui/Game.tsx` |
| Hinweistext | `Engine.hint` |
| Dialog-Auswahl | `src/ui/Choice.tsx` |
| Optionsmenü | `Engine.openMenu`/`clickMenu`, `src/ui/Menu.tsx` |
| Mauszeiger | `Engine.pointerAt`, `src/ui/Pointer.tsx` |
| [Bildeffekte](../re/PROGRAMM.md#raumwechsel-die-bildeffekte) | `engine.transition`, `src/ui/effects.ts`, `src/ui/Transition.tsx` |
| Vollbilder | `engine.screen`, gezeichnet von `src/ui/FullScreen.tsx` |

### Sprechtext

Die Schrift liegt als zwei Bilder vor: `font.png` (Tinte) und `font-rim.png` (Rand), ein Port
des Umfärbens in `resources.recolour`. `BitmapText.tsx` zeichnet erst den Rand schwarz, dann
die gefärbte Tinte. Der Dialog-Callback des Originals (`f_0eb9_1968`) ist
`Engine.dialogEvent`. Der zweite Kanal ist ein eigener `DialogPlayer`
(`engine.playBackground`, Anzeige über `engine.backgroundSpeech`, Ausgabe `background`).

### Eingabe und Menü

Tasten: `Engine.pressEscape`, `Engine.nextThing`, `nextMenuPoint` in `src/ui/Menu.tsx`; sie
gelten, solange das Spielbild den Fokus hat. Das Erscheinen des Menüs ist der Effekt
`dissolve`. `Engine.begin` öffnet beim Start das Menü vor schwarzem Bild (`Engine.dark`,
solange kein Raum steht).

### Spielstand und Konfiguration

`Engine.savedGame` ist der eine Spielstand des Optionsmenüs; die Engine meldet ihn als
Ausgabe `saved`, die Hülle hält ihn im `localStorage` (`src/ui/savegame.ts`). „Spiel beenden“
meldet `quit`, die Hülle lädt die Seite neu. Der Spielstand trägt `version`
(`SAVE_VERSION`); einen Stand anderer Version lädt die Engine nicht. Die Konfiguration
(`SAVEGAME.CFG`) ist `Engine.config` mit der Ausgabe `config`, ebenfalls im `localStorage`.

Für die Sicherungen des Remakes ([KONZEPT.md](KONZEPT.md)) liest `Engine.capture()` den
Stand samt den Variablen der Raum-Module (Feld `vars`); `Engine.loadGame()` bringt einen
solchen Stand auf dem Weg von `f_147a_0518` zurück. Der Spielstand des Optionsmenüs trägt
`vars` nicht, wie im Original.

### Raumwechsel, Intro und Abspann

Während eines Bildeffekts hält die Engine an und führt `engine.transition` (Art, Farbe,
Schritt). `src/ui/effects.ts` rechnet die Pixel, `src/ui/Transition.tsx` zeichnet sie auf
eine Canvas über dem Raumbild, das dafür aus den Teilen der Szene (`src/ui/pieces.ts`)
gemalt wird. `engine.enterRoom` wechselt ohne Effekt (Tests, `?room=`); nur das Einschieben
am Spielstart ist dabei (`reveal`).

Das Intro startet `Engine.start(raum, true)`. Es läuft bei einem Aufruf ohne Parameter;
jeder Parameter in der Adresse führt direkt ins Spiel, `?intro` erzwingt es. „Beenden“ lädt
die Seite neu. Am Ende des Abspanns meldet die Engine `quit`, und die Hülle lädt die Seite
neu.

### Der Wald

`extract_logic.py` (`compose_room`) baut die Wald-Räume beim Extrahieren aus dem gemeinsamen
Chunk und schreibt fertige `room-NN.json`. Die Engine kennt keinen Sonderfall; nur die Bilder
kommen über `baseChunk` aus Chunk 19. Wald und Labyrinth teilen sich `rooms/wald.ts`.

### Weitere Einzelheiten

- **Monopol:** Das Original setzt einen anderen Gast an den Tisch, indem es seine Zeile der
  Raumtabelle umschreibt. Im Port tut das `engine.setSpeaker`, gelesen über
  `engine.speakers`; die geladenen Daten bleiben unverändert.
- **Finale:** F1 stellt die Anzeigezeiten schneller (`engine.setTextTiming`); jede Engine
  hält dafür eine eigene Kopie. Das Lösungswort steht als `textArguments` in `game.json`.
- **Bühnenlicht in F3:** `engine.copyColour`; die Hülle färbt die Bilder um
  (`src/ui/recolour.ts`, über die RGB-Farbe, weil in diesem Raum nur Index 66 sie trägt). Die
  Palette steht als `scene.palette` in den Raumdaten.
- **Bogenstraße:** Für den Wurf weicht Karstens Figur Objekt 202; `engine.karstenVisible`
  entspricht Bit 0 von `DS:0x1695`.
- **Werkstatt:** Slot 1 spielt seine Sequenzen auf dem Objekt in `DS:0x191a`, das erst nach
  Strubicks Hereinkommen gesetzt ist; der Port übernimmt das.
- **Ton:** `src/audio/driver.ts` fasst FM-Treiber (`fm.ts`), Schlagzeug (`drums.ts`), Mischer
  (`mixer.ts`) und den OPL2-Nachbau (`opl2.ts`, kein Originalcode: er ersetzt die Hardware)
  zusammen und läuft in einem AudioWorklet (`worklet.ts`), also neben dem Spiel wie im
  Original der Interrupt. `player.ts` startet die Ausgabe nach dem ersten Klick (vorher lässt
  der Browser keinen Ton zu) und reicht die Ausgaben `sound`, `silence`, `music`,
  `musicFade`, `musicStop` weiter.
- **Komfort:** Zwei Schalter greifen in die Engine: `engine.comfort.instantSkip` (ein Klick
  beendet eine Seite sofort, wie Options-Bit `DS:0x1edc & 0x10`) und
  `engine.comfort.stayAfterTalk` (`?stay=1`: Karsten bleibt nach Gesprächen im Raum statt
  über die Codes 120–129 hinauszugehen). Die Voreinstellung „Wie 1994“ schaltet beide ab
  ([KONZEPT.md](KONZEPT.md)).

## Stand je Raum

| Raum | Segment | Modul | Was `npm run check` daran prüft |
| --- | --- | --- | --- |
| 1 Karte | 0060 | `karte.ts` | Orte als Objekte nach ihren Zustands-Bytes, „Gehe zu“ wechselt den Raum |
| 2 Zimmer | 0089 | `zimmer.ts` | Aufwachen, Seiten im Spieltakt, Laufen, Verb-Vorschlag, Standardantworten, Schublade, Tür zur Küche, ins Bett und neuer Tag |
| 3 Küche | 00d2 | `kueche.ts` | Mutter als Figur aus zwei Objekten |
| 4 Wohnzimmer | 0100 | `wohnzimmer.ts` | Vater, das Telefon, Vaters Ohrfeige (gehaltene Seite) |
| 5 Ralf | 0140 | `ralf.ts` | erstes Gespräch setzt den Story-Stand |
| 6 Straße | 0158 | `strasse.ts` | zweites Wegenetz, Mann im Rollstuhl als Nebenfigur |
| 7 Jörg | 018b | `joerg.ts` | Eingang über die Haustür, langes Gespräch, Tür fällt zu |
| 8, 24, 25, 26 Jugendzentrum | 01ad | `jz.ts` | Einstieg je Stand, Besucher, Übergabe, Smalltalk |
| 9 Laden | 020c | `laden.ts` | Nägel bestellen, Szene mit Frank, Süßigkeiten |
| 10 Monopol | 025e | `monopol.ts` | wechselnde Gäste am Tisch, Abend mit vielen Sprechern, Kugelschreiber und Zettel an Frank |
| 11 Schule | 02ad | `schule.ts` | Herr Becker kommt heraus und gibt den Verstärker |
| 12 Mauer | 02e5 | `mauer.ts` | Übersprühen mit Zeitgeber und Eingabesperre |
| 13 Werkstatt | 02fd | `werkstatt.ts` | Strubick kommt herein, Sprühdosen beim dritten Gang |
| 14 Bogenstraße | 0333 | `bogenstrasse.ts` | Klingeln, Wurf und Fang |
| 15 Brand | 035c | `brand.ts` | die Szene läuft einmal |
| 16 Krankenhaus | 0373 | `krankenhaus.ts` | Schwester, Gespräch mit Sefa samt Übergaben |
| 17 Kiosk | 0395 | `kiosk.ts` | Schlüsselbund, Magazin, geschlossen |
| 18 Ruine | 03b9 | `ruine.ts` | Stimmen auf dem Hintergrund-Kanal, Eingang gesperrt und frei |
| 19 In der Ruine | 03c7 | `inDerRuine.ts` | Kiste nehmen |
| 21 Schuppen | 03d2 | `schuppen.ts` | Lampe ohne und mit Batterie, Glas mit Handschuhen |
| 22 Stammtisch | 03e6 | `stammtisch.ts` | Szene ohne Karsten, zurück ins Wohnzimmer |
| 23 Wald | 03f1 | `wald.ts` | Landkarte, Vorhängeschloss, Schlüssel, Gang in den Schuppen |
| 30–59 Labyrinth | 04b0 | `wald.ts` | Raumtabelle, Ausgänge, Klage ohne Karte, Geräusche |
| 27–29 Finale (F1, F2, F3) | 03fe, 046c, 0485 | `finale.ts` | läuft von selbst bis zum Spielende, schnellerer Text, Lösungswort |

Über die Räume hinaus prüft `npm run check` Hand- und Sprechgesten, Sätze mit zwei Objekten,
Ton-Ausgaben, Mauszeiger, Optionsmenü, Spielstand, Intro und Abspann, Dialog-Auswahl,
Bildeffekte, Hinweistext, Tasten, die Variablen der Raum-Module und die Ebenen über dem Port.

## Tests

Wie man die Tests startet, steht im [README](../../../README.md#tests).

- **`npm run check`** (`tools/_selfcheck.mjs`): bündelt `src/engine` und spielt einzelne
  Szenen aller Räume über die Engine-API gegen die extrahierten Daten
  ([Stand je Raum](#stand-je-raum)).
- **`npm run check:story`** (`tools/_playthrough.mjs`): spielt den Lösungsweg
  (`tools/_walkthrough.mjs`, 101 Schritte, 5 Spieltage) vom ersten Morgen bis zum Spielende
  über die öffentliche Engine-API, einmal je Voreinstellung (`--preset=1994` wählt eine),
  zusammen in wenigen Sekunden. Die Schritte und ihre Prüfungen setzt `tools/_story.mjs` um,
  ein „Treiber“ führt sie aus (`--trace` zeigt Raum, Tag, Inventar und offene Orte nach jedem
  Schritt). Zusätzlich prüft er, dass kein Hotspot von einem später gelisteten ganz verdeckt
  ist.
- **`npm run check:story:ui`** (`tools/ui_story.mjs`): derselbe Weg im Headless-Chrome mit
  echten Mausereignissen auf Verb-Knöpfe, Hotspots, Inventarfelder und Dialog-Antworten, rund
  drei Minuten je Voreinstellung. Die Seite läuft dafür mit `?debug` (Engine als
  `window.__ds`) und `?speed=20` (Spieluhr 20-fach; die Engine bekommt die Zeit weiter in
  Scheiben von 2 Ticks, das Spiel ist also dasselbe). Meldet Konsolenfehler und -warnungen;
  bei einem Fehlschlag liegt ein Screenshot in `tools/_debug/ui/story-fail-N.png`. Die
  Chrome-Anbindung teilt er mit `ui_smoke.mjs` (`tools/_chrome.mjs`).
- **`npm run check:ui`** (`tools/ui_smoke.mjs`): klickt einzelne Szenen im Headless-Chrome
  durch, legt Screenshots in `tools/_debug/ui/` ab und meldet Konsolenfehler.
- **`npm run check:sound`**: vergleicht den Ton-Port mit den Originaltreibern in Unicorn
  ([WERKZEUGE.md](../re/WERKZEUGE.md#ton-gegen-die-originaltreiber-prüfen)).
- **`npm run report:reach`** (`tools/reach.mjs`) und **`node tools/reach_give.mjs`**: keine
  Tests, sondern Messungen am Port: wer wann erreichbar ist und was Karsten dabei hat
  ([erreichbarkeit.md](../belege/erreichbarkeit.md)), was kommt, wenn Karsten wem etwas gibt
  ([geben.md](../belege/geben.md)).

Die Durchspiel-Tests laufen mit dem Originalverhalten (Karsten geht nach Gesprächen von
selbst hinaus) und prüfen den einen Lösungsweg, nicht die Sackgassen und Varianten. Der Weg
ist aus dem portierten Code hergeleitet; die Tests bestätigen, dass der Port ihn zulässt.

| Tag | Weg |
| --- | --- |
| 1 | Jugendzentrum → Werkzeugkasten aus dem Zimmer → Nägel bei Herrn Hajem bestellen (vorher Karl am Kiosk fragen) → Vater um Geld bitten, Abfuhr |
| 2 | Klingeln bei Jörg (Hausarrest), Mann im Rollstuhl sucht Schlüssel → Kiosk → zurückbringen → Geld von Mutter → Laden (Frank-Szene, ehrlich antworten) → Nägel abliefern → Ralf → Bohrmaschine von Sefa → abliefern → Streit der Eltern |
| 3 | Jörg → Lichtorgel von Ralf → abliefern → Anruf zu Hause → Tom im Monopol → Herr Becker → Brand in der Bogenstraße → Krankenschwester → Bett |
| 4 | Süßigkeiten und Sportmagazin für Sefa → Jörg → Monopol (Gang, standhaft bleiben) → Werkstatt (dreimal) und Herr Becker → Mauer übersprühen → Verstärker abliefern → Mike → Holzkiste aus der Ruine zu Herrn Becker → Abend mit Mike |
| 5 | Frank im Monopol: Schlüssel, Kugelschreiber von Anja, Karte auf dem Zettel → Lampe aus der Schublade, mit Mutter reden (sie steht vor der Spüle und geht danach) → Handschuhe aus der Spüle → mit der Karte durch den Wald → Schuppen: Lampe ohne Batterie → Batterie vom Kiosk → Buttersäure → Jugendzentrum: Finale |

An Tag 5 ist die Spüle ganz von Mutters Hotspot verdeckt; erst nach dem Gespräch mit ihr
(Stimmung 5, Dialog 0x17) verlässt sie die Küche.

## Bewusste Abweichungen und Annahmen

| Bereich | Original | Port |
| --- | --- | --- |
| Start | Optionsmenü vor schwarzem Bild, davor `XP00` | Intro und Startmenü nur beim Aufruf ohne Parameter; mit Parametern direkt ins Spiel |
| Konfiguration | `SAVEGAME.CFG` am Programmende geschrieben | beim Schließen des Menüs geschrieben (eine Seite hat kein verlässliches Ende); das ungedeutete Wort `DS:0x1718` wird nicht geführt |
| Mausstufe | stellt die Maus ein | ohne Wirkung |
| Spielstand | 0x20 Byte Objektzustand je Raum | Objektzustände so, wie der Port sie führt (auch Position und Bild). Annahme: Wurde im Laufen gespeichert, steht Karsten nach dem Laden am üblichen Platz des Raums |
| Satzzeile | bei 320 Pixel geschnitten | nicht geschnitten (Annahme: kein Satz des Spiels ist so lang) |
| Debug | Startschalter und Debug-Tasten ([TRIVIA.md](../re/TRIVIA.md#1-versteckte-startschalter-in-xp01)) | weggelassen |
| Mauszeiger | Wechsel drei Durchläufe der Hauptschleife später | sofort |
| Optionsmenü | Pixel wechseln, so oft die Maschine es schafft | Tempo geschätzt; Annahme: das Panel bleibt sichtbar (`f_0c3f_0581(2)` nicht gelesen) |
| Timer-Warten | Handler-Ergebnis 11 wartet auf `DS:0x37af` | sofort vorbei; kein Handler gibt 11 zurück |
| Zufall | Startwert ungeklärt | Startwert 0, die Folge ist in jedem Spiel dieselbe |
| Intro | `/FXOFF` zeigt das Logo statisch | nicht portiert; der Ton setzt erst nach dem ersten Klick ein (Browser), die Logos sind stumm |
| Abspann | | Annahmen: `f_1afa_00f0` wartet auf den Bildaufbau (70 je Sekunde), der Mauszeiger ist währenddessen aus |
| Bildeffekte | | Annahmen: Die Linien der Jalousie enden am unteren Bildrand (das Original könnte eine Zeile ins Panel zeichnen); Sprechtext, der beim Betreten sofort kommt, liegt unter dem Effekt |
| Hintergrund-Kanal | Ereignisse gehen mit Kanalnummer an den Raum-Callback | nicht weitergegeben, kein portierter Raum liest sie; Annahme: Klicks wirken nur auf Kanal 0 |
| Objekt „an, aber nicht gezeichnet“ | | zeigt kein Bild, bis eine Sequenz startet (Annahme; die Schuppentür im Wald) |
| Ton | OPL2 auf der Karte, analoger Mixer | OPL2-Nachbau nach dem bekannten Tabellenmodell, nicht gegen Hardware geprüft, ohne Rhythmus-Modus (unbenutzt). Lautstärkeverhältnis FM zu Samples geschätzt (`GAIN` in `driver.ts`) |
| Ton | ein Schlag beginnt mit dem nächsten Block; Takt aus dem 500-Hz-Zeitgeber | Schlag sofort (bis 6 ms früher); Treiber-Takt aus der Audio-Uhr |
| Ton | | nicht portiert, weil ungenutzt: Tempo- und Tonhöhen-Faktor, Pause, mehrfaches Abspielen eines Samples, Stream-Kanal 0, das Überlast-Byte der Schlagzeugspur, `DTC` und die übrigen `DMA`-Treiber |

## Bekannte Fehler und Lücken

- **Sechs globale Handler fehlen.** `f_1586_053f`, `f_1586_054f`, `f_1586_055f`,
  `f_1586_056f`, `f_1586_057f` und `f_1586_058f` stehen in
  `public/assets/extracted/logic/game.json`, aber nicht in `src/engine/globals.ts`. Die Engine
  überspringt einen fehlenden Handler und fällt auf die allgemeine Antwort zurück; sechs
  Zeilen des Originals (globale Dialoge 27–32, etwa „Gib Geld an eine Person“) erscheinen im
  Remake darum nie. Einzelheiten: [gespraeche.md](../belege/gespraeche.md).
- **Mauer:** Den Neuaufbau des Raums hinter der Jalousie (`f_10b8_03ba`) nach dem Übersprühen
  bildet der Port dort nicht nach; im Zimmer ist er als `engine.redraw()` portiert.
- **Aufrufe ohne Wirkung** (`engine.call`):
  - `f_0883_13f2` (Skriptbefehl 22, Klickfläche mitziehen): in den Skripten des Spiels nicht
    benutzt.
  - `f_0cfd_1a8c` im globalen Handler „Gib … an“ (`f_1586_00d3`): Im Original hängt die Antwort
    über der Person (Slot 9). Der Port bindet den Slot dort nicht, obwohl `speakFromObject` den
    Aufruf nachbildet; wo der Text dann steht, ist nicht geprüft.
  - `f_1586_05e1` in der Küche (`kueche.ts`, bei `DS:0x2726` = 2): Karsten wird nicht die
    Treppe hinaufgeschickt. Ob der Fall im Spiel eintritt, ist nicht geprüft.
  - `f_179e_1017` im Schuppen: zeichnet im Original den Mauszeiger neu.

## Was nur DOSBox klären kann

Nach Augenschein und Gehör ungeprüft, weil der Vergleich mit dem laufenden Original fehlt
([WERKZEUGE.md](../re/WERKZEUGE.md#dosbox)): Klang und Lautstärken, Tempo der Blenden und
Bildeffekte, Textposition über Figuren am oberen Bildrand, ein möglicher Unterschied der
Antwort unter dem Zeiger in der Dialog-Auswahl, und die Türen, die beim ersten Betreten einen
Spalt offen stehen (Haustür der Straße, zwei Türen bei Ralf: in den Raumdaten eingeschaltet,
Bild 0).
