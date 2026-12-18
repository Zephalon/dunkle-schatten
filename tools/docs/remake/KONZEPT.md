# Was über den 1:1-Port hinausgeht und warum

Das Remake ist zuerst ein Port: Bild, Panel, Texte, Ton und Abläufe kommen aus dem Original
([PORT.md](PORT.md)). Darüber liegen drei Ebenen, die der Port nicht kennt. Dieses Dokument sagt,
was jede Ebene enthält, wo es im Code steht, in welcher Fassung es wirkt und welche
Entscheidungen dahinter stehen.

Die inhaltliche Erweiterung Spiel+ mit Notizbuch, Hinweisen und Epilog steht in
[SPIELPLUS.md](SPIELPLUS.md). Die Belege der Einordnung stehen in
[FAKTEN-EINORDNUNG.md](FAKTEN-EINORDNUNG.md), die Grundlage aller zusätzlichen Texte in
[FIGURENBIBEL.md](FIGURENBIBEL.md).

## Drei Ebenen

| Ebene | Was sie ist | Wie man sie wählt |
| --- | --- | --- |
| **Basis** | Fest eingebaut, in jeder Fassung. Verändert weder Bild noch Ablauf noch Texte des Originals. | gar nicht, sie ist immer da |
| **Optionen** | Verändern, *wie* man spielt oder was man *neben* dem Spiel sieht: Komfort, Tippfehler, Einordnung. | Fassung, dazu Schalter im Fenster „Erweitert“ |
| **Spiel+** | Die Erweiterung. Verändert, *was* im Spiel gesagt wird, was man erfährt und wie schwer es ist. | nur über die Fassung „Erweitert“ |

### Maßstab

Das Original machen Geschichte, Rätsel, Reihenfolge der Ereignisse, Bild und Panel, Texte und Ton
aus. Daraus folgt die Zuordnung:

- **Basis** ist, was unsichtbar bleibt oder nur im Rahmen des Remakes steht und nichts verrät.
- **Option** ist, was das Bild auf Wunsch verändert, die Bedienung umstellt, einen Tippfehler
  korrigiert oder Wissen von außerhalb des Spiels zeigt. Keine Option löst oder verrät ein Rätsel.
- **Spiel+** ist alles, was zusätzliche Spieltexte bringt, Lösungen andeutet oder das Ende
  ergänzt.

### Was nie geändert wird

- **Raum-Module** (`src/engine/rooms/`) bleiben in allen Ebenen unberührt.
- **Ausgaben der Engine** bleiben original. Die Hülle korrigiert Texte nur beim Anzeigen, über
  `useFix()` aus [`src/ui/FixContext.ts`](../../../src/ui/FixContext.ts).
- **Schalter** fragt die Hülle nur über `effective()` in
  [`src/ui/settings.ts`](../../../src/ui/settings.ts) ab, nie die gespeicherten Werte.
- **„Wie 1994“** liefert das Ergebnis des reinen Ports. `npm run check:story` und
  `npm run check:story:ui` spielen das Spiel in jeder Fassung durch.
- **Für Basis und Optionen** bekommt die Engine nur lesende Aufrufe und Bedienung: `activeSpots`,
  `arriveNow`, `acting`, `chosenVerb`, `capture`, `loadGame`. Spiel+ hat eigene Logik in
  `src/engine/plus/` ([SPIELPLUS.md](SPIELPLUS.md)).
- **Daten** der Optionen kommen nur aus `public/assets/extras/`, die von Spiel+ nur aus
  `public/assets/plus/`. `public/assets/extracted/` bleibt, wie die Extraktion es schreibt.

## Fassungen

Vor dem ersten Aufruf ohne Parameter steht der Einstieg
([`src/ui/Notice.tsx`](../../../src/ui/Notice.tsx)). Er stellt das Spiel vor, erzählt den
Beweggrund des Projekts, zeigt den Inhaltshinweis und lässt zwischen „Erweitert“ und „Original“
wählen. Die dritte Fassung, „Wie 1994“, bietet der Einstieg nicht an: Sie ist der reine Port zum
Vergleichen und Prüfen und nur über `?preset=1994` zu erreichen. Jede Fassung ist eine Voreinstellung der
Schalter (`PRESETS` in [`src/ui/settings.ts`](../../../src/ui/settings.ts)); ihre Namen stehen
in `VERSION_NAMES`.

| Fassung | Knopf im Einstieg | Hinweis darunter | `?preset=` | Spiel+ | Komfort | Einordnung | Tippfehler |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Erweitert** | „Erweitert spielen“ | „Neue Gespräche, Notizbuch mit Hinweisen, Tafeln ‚Damals – heute‘“ | `standard` | an | an | an | korrigiert |
| **Original** | „Original spielen“ | „Die Texte von 1994, mit Komfortfunktionen“ | `original` | aus | an | an | korrigiert |
| **Wie 1994** | keiner | – | `1994` | aus | aus | aus | wie im Original |

- **Die Fassung gilt für das laufende Spiel.** Im Rahmen gibt es keinen Schalter für Spiel+ oder
  „Wie 1994“. Der Titel des Rahmens nennt die Fassung neben dem Namen des Spiels (`versionOf()`).
- **„Neu starten“** fragt nach einer Bestätigung, lädt die Seite noch einmal und lässt
  die Fassung wählen. Die erste Seite zeigt der Einstieg dann nicht noch einmal (`pickVersionAgain()`).
- **Jede Fassung hat ihre eigenen Spielstände**: den einen Spielstand des Optionsmenüs und die
  Plätze des Rahmens ([`src/ui/savegame.ts`](../../../src/ui/savegame.ts)). Die Fassung
  „Erweitert“ nutzt die Schlüssel ohne Zusatz, die anderen hängen `.original` oder `.1994` an.
- **Eine Fassung setzt nur die Schalter des Spiels** (`presetSettings()`): Spiel+, Komfort,
  „Hotspots zeigen“, Einordnung, „Im Raum bleiben“ und „Wie 1994“ gehen auf die Werte der Fassung.
  Bild, Ton, Lautstärken und Tempo bleiben, wie sie sind.
- **„Wie 1994“ hält die Schalter aus `OVERRIDDEN` aus**, ohne ihre Werte zu ändern: Spiel+,
  Komfort, „Hotspots zeigen“, Einordnung und „Im Raum bleiben“. Im Fenster „Erweitert“ sind sie
  dann ausgegraut, die Lampe zeigt weiter ihren gespeicherten Wert. Die Korrektur der Tippfehler
  entfällt.
- **Ein Aufruf mit Parametern** (`?room=…`, `?debug`, `?preset=…`) überspringt den Einstieg.
  `?preset=` wählt die Fassung für diesen Aufruf.

## Was es gibt

„mit Komfort“ heißt: wirkt, solange der Schalter „Komfort“ an ist. In „Erweitert“ und „Original“
ist er zu Beginn an und lässt sich ausschalten, in „Wie 1994“ ist er gesperrt.

| Was | Ebene | Wo im Code | Erweitert | Original | Wie 1994 |
| --- | --- | --- | --- | --- | --- |
| [Einstieg mit Vorstellung des Spiels, Beweggrund, Inhaltshinweis und Wahl der Fassung](#einstieg-und-inhaltshinweis) | Basis | `src/ui/Notice.tsx` | an | an | an |
| [Gesprächsverlauf](#gesprächsverlauf) | Basis | `src/ui/History.tsx` | an | an | an |
| [Lautstärke für Musik, Geräusche, Gesamt](#lautstärken) | Basis | `src/ui/Frame.tsx`, `src/audio/driver.ts`, `src/audio/mixer.ts` | an | an | an |
| [Sicherung zu Tagesbeginn, Sicherung als Datei](#sichern) | Basis | `src/ui/savegame.ts`, `src/ui/Saves.tsx` | an | an | an |
| [Satzzeile und Verlauf für Screenreader](#screenreader) | Basis | `src/ui/Game.tsx`, `src/ui/History.tsx` | an | an | an |
| [Tippen als Klick, Mausrad im Inventar](#touch-und-mausrad) | Basis | `src/ui/Game.tsx` | an | an | an |
| [Effekte reduzieren](#effekte-reduzieren) | Basis, Schalter | `src/ui/Transition.tsx`, `src/index.css` | folgt dem System | folgt dem System | folgt dem System |
| [Offline spielen, Hinweis auf neue Version](#offline-und-neue-versionen) | Basis | `src/sw.js`, `tools/offline.mjs`, `src/ui/update.ts`, `src/ui/NewVersion.tsx`, `CHANGELOG.md` | an | an | an |
| Bild (Quadratische Pixel, Bildzeilen), Ton, Tempo, Vollbild | Rahmen | `src/ui/Frame.tsx` | Schalter | Schalter | Schalter |
| [Hotspots bei gehaltener Leertaste](#hotspots-sehen-und-finden) | Komfort | `src/ui/Spots.tsx`, `Engine.activeSpots` | mit Komfort | mit Komfort | aus |
| [Zeichen der Hotspots nach einem Klick ins Leere](#hotspots-sehen-und-finden) | Komfort | `src/ui/Game.tsx` (`flashSpots`), `SPOTS_FLASH_MS` in `src/ui/keys.ts` | mit Komfort | mit Komfort | aus |
| [Schon Untersuchtes gedämpft](#hotspots-sehen-und-finden) | Komfort | `src/ui/Game.tsx` (`looked`), `src/ui/Spots.tsx` | mit Komfort | mit Komfort | aus |
| [Tasten 1–6, L, V, F5, F9, Tab, Enter](#tasten) | Komfort | `src/ui/keys.ts` | mit Komfort | mit Komfort | aus |
| [Rechtsklick betrachtet, Doppelklick lässt ankommen](#maus) | Komfort | `src/ui/Game.tsx`, `Engine.arriveNow` | mit Komfort | mit Komfort | aus |
| [Verbknopf unter dem Zeiger und gewähltes Verb markiert](#maus) | Komfort | `src/ui/Game.tsx`, `src/index.css` | mit Komfort | mit Komfort | aus |
| [Gegenstände ziehen](#gegenstände-ziehen) | Komfort | `src/ui/Game.tsx` | mit Komfort | mit Komfort | aus |
| [Touch-Gesten](#touch-gesten) | Komfort | `src/ui/Game.tsx` | mit Komfort | mit Komfort | aus |
| [Gamepad](#gamepad) | Komfort | `src/ui/gamepad.ts` | mit Komfort | mit Komfort | aus |
| [Vorspulen](#vorspulen) | Komfort | `src/ui/Game.tsx`, `FAST_FACTOR` in `src/ui/keys.ts` | mit Komfort | mit Komfort | aus |
| [Sofort weiter, Textfläche, Antwort hervorgehoben](#lesen) | Komfort | `applySettings()` in `src/ui/settings.ts`, `src/ui/Choice.tsx`, `src/index.css` | mit Komfort | mit Komfort | aus |
| [Plätze Raumwechsel, Schnell, Platz 1–3](#sichern) | Komfort | `src/ui/savegame.ts`, `src/ui/Saves.tsx` | mit Komfort | mit Komfort | aus |
| [Wiedereinstieg nach dem Laden](#wiedereinstieg) | Komfort | `src/ui/Recap.tsx` | mit Komfort | mit Komfort | aus |
| [Weiterspielen beim nächsten Besuch](#weiterspielen) | Komfort | `Engine.resume`, `loadResume()` in `src/ui/savegame.ts`, `src/ui/Game.tsx` | mit Komfort | mit Komfort | aus |
| [Direkt ins Spiel hinter dem Intro](#direktstart) | Komfort | `Engine.comfort.directStart`, `applySettings()` in `src/ui/settings.ts` | mit Komfort | mit Komfort | aus |
| [Hotspots zeigen](#hotspots-sehen-und-finden) (Marker bleiben, Zeiger reagiert) | Option, Schalter | `src/ui/Spots.tsx`, `src/ui/Pointer.tsx` | Schalter, aus | Schalter, aus | aus |
| [Im Raum bleiben](#im-raum-bleiben) | Option, Schalter | `Engine.comfort.stayAfterTalk` | Schalter, aus | Schalter, aus | aus |
| [Tippfehler korrigiert](#tippfehler) | Option, ohne Schalter | `src/ui/fixes.ts`, `public/assets/extras/fixes.json` | an | an | aus |
| [Einordnung: Tafeln „Damals – heute“ und Glossar](#einordnung) | Option, Schalter | `src/ui/context.ts`, `src/ui/Boards.tsx`, `public/assets/extras/context.json` | Schalter, an | Schalter, an | aus |
| Spiel+: Nachfragen, Szenen, Varianten, geänderte Seiten | Spiel+ | `src/engine/plus/` | an | aus | aus |
| Notizbuch mit Notiz und einem Hinweis je Aufgabe | Spiel+ | `src/ui/Notebook.tsx`, `src/engine/plus/tasks.ts` | an | aus | aus |
| Epilog „Ein Jahr später“ | Spiel+ | `src/ui/Notebook.tsx` (`EpilogueScreen`, `Epilogue`) | an | aus | aus |

Die drei Zeilen zu Spiel+ beschreibt [SPIELPLUS.md](SPIELPLUS.md).

## Basis

### Einstieg und Inhaltshinweis

Der Einstieg ([`src/ui/Notice.tsx`](../../../src/ui/Notice.tsx)) steht an der Stelle des
Spiels, bevor es zum ersten Mal startet. Er ist eine eigene Seite mit Lauftext und soll Lust auf das Spiel machen. In einem breiten
Fenster steht das Titelbild aus dem Intro im Rahmen des Monitors neben dem Text, und beide Seiten
passen ohne Scrollen hinein. In einem schmalen Fenster steht das Bild über dem Text und entfällt
auf der zweiten Seite, damit die Wahl der Fassung oben steht. Er hat zwei Seiten, zwischen denen
„Weiter“ und „Zurück“ blättern:

1. **„Dunkle Schatten“**: worum es im Spiel geht (Titelbild `intros-8.png`), dann warum es
   noch etwas zu sagen hat, am Ende die Frage „Wer widerspricht?“ in der Spielschrift.
2. **„Warum dieses Remake?“**: der Beweggrund des Projekts, der Inhaltshinweis, darunter die
   beiden Fassungen „Erweitert“ und „Original“ und der Satz „Die Wahl gilt für das ganze Spiel
   und seine Spielstände.“

Die Aussagen der ersten Seite sind belegt: die Handlung aus dem Spiel selbst, die Kampagne
FAIRSTÄNDNIS in [FAKTEN-EINORDNUNG.md](FAKTEN-EINORDNUNG.md) (9.1 und 9.2).

Der Inhaltshinweis lautet: „Dieses Spiel stammt von 1994. Es zeigt rassistische und
behindertenfeindliche Beschimpfungen und einen Brandanschlag, um sich dagegenzustellen. Die
Sprache der Figuren ist die ihrer Zeit.“

Ist die Wahl getroffen, merkt sich der Browser das (`dunkle-schatten.entry`). Beweggrund und
Inhaltshinweis stehen danach im Fenster „Über das Spiel“ (Tafel „Mehr“), zusammen mit Impressum, Kontakt und einem
Link zum Quelltext. Ohne
Browser-Speicher erscheint der Einstieg bei jedem Aufruf ohne Parameter.

### Gesprächsverlauf

Die Tafel „Verlauf“ ([`src/ui/History.tsx`](../../../src/ui/History.tsx)) zeigt alle
Sprechseiten des Spieltags mit Sprecher, Raum und der Farbe des Sprechers. Sie ist eingeklappt,
bis der Spieler sie öffnet; mit Komfort öffnet und schließt sie die Taste L. Die Hülle sammelt nur,
was die Engine als Sprechseite meldet. Gezeichnet werden die letzten 200 Einträge.

### Lautstärken

Drei Regler mit je fünf Stufen (0 bis 4): „Gesamt“ steht in der Tafel „Einstellungen“, „Musik“
und „Geräusche“ im Fenster „Erweitert“. Alle auf 4 ist das Original. Das Schlagzeug der Musik
läuft über denselben Mischer wie die Geräusche; der Mischer gewichtet deshalb beide Kanalgruppen
getrennt (`gains` in [`src/audio/mixer.ts`](../../../src/audio/mixer.ts), `setVolumes()` in
[`src/audio/driver.ts`](../../../src/audio/driver.ts)). Das Optionsmenü des Originals bleibt
mit seinem Schalter für den Ton.

### Sichern

Der eine Spielstand im Optionsmenü des Originals bleibt, wie er ist. Daneben hält die Hülle eigene
Plätze in der Tafel „Spielstände“ ([`src/ui/Saves.tsx`](../../../src/ui/Saves.tsx),
`SLOTS` in [`src/ui/savegame.ts`](../../../src/ui/savegame.ts)). Jeder Platz zeigt Ort, Tag,
Spielzeit und ein kleines Bild des Raums.

| Platz | Ebene | Wer ihn füllt |
| --- | --- | --- |
| Tagesbeginn | Basis | die Hülle, sobald ein Spieltag beginnt und das Spiel auf den Spieler wartet |
| Raumwechsel | Komfort | die Hülle bei jedem Raum, den Karsten betritt |
| Schnell | Komfort | der Spieler mit F5, geladen mit F9 ohne Rückfrage |
| Platz 1 bis 3 | Komfort | der Spieler mit „Sichern“ |

- Ein Platz trägt den ganzen Zustand über `Engine.capture()`, auch die Variablen der Raum-Module
  und die Zähler von Spiel+. Geladen wird über `Engine.loadGame()`; jedes Laden aus dem Rahmen
  fragt vorher nach.
- **Als Datei sichern** und **Aus Datei laden** (Basis): Die Datei
  `dunkle-schatten-sicherung.json` enthält die Spielstände aller Fassungen, die Einstellungen des
  Optionsmenüs und die Schalter des Rahmens. Einlesen schreibt sie in den Browser-Speicher zurück
  und lädt die Seite noch einmal. Eine Datei mit Spielständen anderer Form lehnt das Spiel ab.

### Screenreader

Die Satzzeile steht zusätzlich als unsichtbarer Text in einer `aria-live`-Region. Der Verlauf hat
neben seiner Tafel eine `role="log"`-Region mit den letzten 20 Sprechseiten, denn die Zeilen der
Tafel selbst sind Bilder der Spielschrift. Der Wiedereinstieg meldet sich als `role="status"`.

### Touch und Mausrad

- **Tippen ist Klicken.** Das Bild nimmt einen Tipp als Klick und lässt die Seite dort nicht
  scrollen (`touch-action: none` auf `.ds-screen`). Was mit Komfort dazukommt, steht unter
  [Touch-Gesten](#touch-gesten).
- **Das Mausrad über dem Inventar des Panels** blättert wie die Pfeile daneben, ein Gegenstand je
  Raste. Die Seite scrollt dabei nicht.

### Effekte reduzieren

Der Schalter „Effekte reduzieren“ steht im Fenster „Erweitert“ unter „Bild“. Bis er benutzt wird,
folgt er der Einstellung des Systems (`prefers-reduced-motion`). Ist er an:

- Raumwechsel werden eine Blende über Schwarz in der Zeit des Originaleffekts
  ([`src/ui/Transition.tsx`](../../../src/ui/Transition.tsx)).
- Die Jalousie (zwischen Räumen des Walds und des Finales) und das Auflösen zum Optionsmenü
  entfallen ganz.
- Die Marker der Hotspots pulsieren nicht.

### Offline und neue Versionen

Der fertige Build bringt einen Service Worker mit ([`src/sw.js`](../../../src/sw.js)). Beim ersten
Besuch legt er alle Dateien des Builds im Cache des Browsers ab; danach läuft das Spiel
ohne Netz, auch als installierte Web-App. Jede Adresse liefert die eine Seite, die Parameter der
Adresszeile wirken also auch offline. Im Dev-Server ist er aus.

- **Paket:** Das Vite-Plugin [`tools/offline.mjs`](../../../tools/offline.mjs) packt nach dem Build
  alle Dateien in eine Datei `offline.pack` (knapp 4 MB), die der Worker mit einem einzigen Abruf
  holt und in den Cache entpackt. Einzeln abgerufen wären es über tausend Anfragen auf einmal, und
  der Server sperrt einen Besucher, der das tut, für einige Minuten aus.
- **Version:** Ein Hash über die Inhalte aller Dateien, den Worker und die Neuigkeiten; das Plugin
  schreibt ihn vor den Worker und in das Paket. Jede Änderung am Build ergibt eine neue Version;
  für den Hinweis muss niemand eine Nummer pflegen. Passt das Paket nicht zum Worker (ein Release
  mitten im Laden), scheitert die Installation, und der nächste Besuch versucht es neu.
- **Cache des Browsers:** [`public/.htaccess`](../../../public/.htaccess) lässt den Browser vor
  jeder Datei nachfragen (`Cache-Control: no-cache`); nur die Bundles mit Hash im Namen bleiben für
  immer. Ohne diese Angabe schätzt der Browser die Haltbarkeit und zeigt nach einem Release
  stundenlang die alte Fassung.
- **Neue Version:** Der Browser prüft `sw.js` beim Laden der Seite, ein laufendes Spiel fragt
  zusätzlich jede Stunde und beim Zurückkehren auf die Seite (`UPDATE_CHECK_MS` in
  [`src/ui/keys.ts`](../../../src/ui/keys.ts)). Die neue Version lädt sich im Hintergrund und wartet
  neben der laufenden. Der Rahmen zeigt dann oben die Tafel „Neue Version“ mit „Jetzt laden“; nach
  der Rückfrage lädt die Seite neu und der alte Cache wird gelöscht
  ([`src/ui/update.ts`](../../../src/ui/update.ts), [`src/ui/NewVersion.tsx`](../../../src/ui/NewVersion.tsx)).
  Ohne Klick bleibt die alte Version, bis alle Tabs des Spiels geschlossen sind.
- **Was ist neu:** [`CHANGELOG.md`](../../../CHANGELOG.md) hält je Version eine Überschrift
  `## <Version>` mit Punkten `- …`, die neueste oben. Das Plugin gibt dem Worker den obersten
  Abschnitt mit, aber nur, wenn seine Überschrift der Version in `package.json` gleicht; die Seite
  fragt den wartenden Worker danach, also auch offline. Dann steht in der Tafel „Was ist neu ...“
  mit dem Fenster „Neu in Version …“. Passt der Changelog nicht, warnt der Build, und die Tafel
  erscheint ohne den Knopf, statt alte Punkte als neu zu zeigen.
- **Veröffentlichen:** Version in `package.json` heben, Abschnitt in `CHANGELOG.md` schreiben,
  `npm run build`, `dist/` ausliefern.
- Spielstände und Schalter liegen im `localStorage` und bleiben bei einer neuen Version erhalten.

## Komfort

Komfort ist ein einziger Schalter für alle Bedienhilfen. Fast alle wirken nur, wenn der Spieler
sie auslöst (Taste, Rechtsklick, Doppelklick, Ziehen, Geste). Wer sie nicht nutzt, merkt nichts
von ihnen. Der Hilfetext des Schalters zeigt die Tastenbelegung (`KEY_HELP`).

### Hotspots sehen und finden

Das Original zeigt Hotspots nur über die Satzzeile, und der Zeiger ändert sich über einem Hotspot
nicht. Wer etwas finden will, muss das Bild abfahren. Das ist die größte Hürde für heutige Spieler.

- **Klick ins Leere:** Ein Klick oder Tipp auf eine Stelle des Bilds, an der nichts ist, zeigt
  für knapp zwei Sekunden (`SPOTS_FLASH_MS`) die Zeichen aller Hotspots, ohne Namen. Karsten
  geht dabei wie im Original zu der Stelle. So sieht man auch auf einem Touchscreen, womit sich
  etwas tun lässt, ohne eine Geste zu kennen.
- **Auslöser mit Namen:** Leertaste halten, auf dem Gamepad X halten, auf dem Touchscreen zwei Finger. Mit
  dem Schalter „Hotspots zeigen“ (Standard aus, wirkt nur mit Komfort) bleiben die Marker stehen.
- **Welche Hotspots:** die, die `Engine.activeSpots()` meldet, also anwesende Hotspots, solange
  das Spiel auf den Spieler wartet. Ein Hotspot, den andere ganz verdecken, fehlt.
- **Wo der Marker steht:** auf dem Punkt des Hotspots, der seiner Mitte am nächsten liegt und
  nicht von einem anderen Hotspot verdeckt ist. Keine Rechtecke: Die Flächen überlappen und sind
  oft größer als das Ding.
- **Zeichen** ([`src/ui/Spots.tsx`](../../../src/ui/Spots.tsx), Formen in `src/index.css`):
  Raute für Dinge, Scheibe für Personen, Pfeil für Ausgänge und Orte der Karte. Die Farben kommen
  aus dem Original: Dinge in der Farbe der Hinweistexte, Ausgänge und Personen in den beiden
  Farben der Satzzeile. Die Zeichen pulsieren leicht.
- **Namen:** in der Spielschrift auf dunklem Grund direkt am Zeichen (rechts, links, darunter,
  darüber oder halb versetzt). Ein Name berührt weder ein anderes Zeichen noch einen anderen
  Namen; findet er keinen Platz, bleibt nur das Zeichen. Ein Ausgang trägt sein Ziel, zum
  Beispiel „In die Küche“ (Feld `label` der Raumdaten).
- **Schon untersucht:** Die Hülle merkt sich je Raum, was Karsten betrachtet hat (`Engine.acting`,
  nur lesend), und dämpft dessen Marker. Die Liste geht als `looked` in die Plätze des Rahmens.
- **Zeiger:** Mit „Hotspots zeigen“ bekommt der Zeiger über einem Hotspot einen hellen Rand
  ([`src/ui/Pointer.tsx`](../../../src/ui/Pointer.tsx)). Ist der Schalter aus, bleibt der Zeiger
  wie im Original.

### Tasten

Die Tasten gelten, solange das Spielbild den Fokus hat. Die eine Stelle, die sie nennt, ist
[`src/ui/keys.ts`](../../../src/ui/keys.ts): Die Hülle handelt nach `KEYS`, der Rahmen zeigt
`KEY_HELP`.

| Taste | Wirkung | Herkunft |
| --- | --- | --- |
| Esc | Satz verwerfen, sonst Optionsmenü | Original |
| Tab | Zeiger zum nächsten Hotspot oder Menüeintrag | Original, ohne Komfort |
| 1 bis 6 | die sechs Verbknöpfe des Panels, Reihe für Reihe | Komfort |
| Leertaste halten | Hotspots zeigen | Komfort |
| F5 / F9 | schnell speichern / schnell laden | Komfort |
| L | Gesprächsverlauf öffnen und schließen | Komfort |
| V halten | Vorspulen | Komfort |
| Tab, Umschalt+Tab | reihum über die Dinge im Bild, die Verben und das Inventar, in einer Auswahl über die Antworten | Komfort |
| Enter | klickt dort, wo der Zeiger steht | Komfort |

Mit Komfort ersetzt Tab den Sprung des Originals: Die Dinge im Bild kommen in der Reihenfolge des
Originals (`Engine.nextThing`), danach Verben und Inventar. Der Zeiger des Spiels wandert mit, die
Satzzeile zeigt den Vorschlag.

### Maus

- **Rechtsklick** auf ein Ding im Bild oder einen Gegenstand im Panel betrachtet ihn sofort. Auf
  den Pfeilen des Inventars behält der Rechtsklick seine Bedeutung aus dem Original
  (`scrollInventory`).
- **Doppelklick** auf ein Ding im Bild lässt Karsten sofort ankommen (`Engine.arriveNow`). Der
  zweite Klick zählt nur innerhalb von 400 ms (`DOUBLE_CLICK_MS`) und solange der erste noch wirkt.
  Er schließt den Weg auf dem Wegenetz ab; was danach kommt (Tür, Hindurchgehen), behält seine
  Zeit. Warum das den Ablauf nicht ändert, steht unter [Entscheidungen](#entscheidungen).
- **Verbknöpfe:** Der Knopf unter dem Zeiger leuchtet auf, das gewählte Verb bleibt umrandet. Auf
  Geräten ohne Zeiger (`hover: none`) entfällt das Aufleuchten.

### Gegenstände ziehen

Ein Gegenstand im Inventar des Panels wartet mit Komfort auf das Loslassen der Taste. Ohne
Bewegung ist es der Klick des Originals. Bewegt er sich mehr als 4 Pixel (`DRAG_START`), wird er
gezogen:

- auf eine Person gezogen heißt das „Gib … an“,
- auf ein anderes Ding „Benutze … mit“ (`Engine.execute` mit zweitem Ding).

Aus der Inventarliste des Rahmens lässt sich nicht ziehen; sie ist eine reine Anzeige.

### Touch-Gesten

Als Finger zählt nur `pointerType === "touch"`.

| Geste | Wirkung |
| --- | --- |
| Tippen auf ein Ding oder einen Gegenstand | zeigt darauf, die Satzzeile erscheint wie unter der Maus |
| zweites Tippen darauf | führt aus |
| Tippen auf ein Verb oder einen Pfeil | wirkt sofort |
| Finger liegen lassen (500 ms, `LONG_PRESS_MS`) | betrachtet |
| Tippen ins Leere | zeigt kurz die Zeichen der Hotspots, ohne Namen |
| zwei Finger | zeigen die Hotspots mit Namen |

Ohne Komfort ist jeder Tipp ein Klick ([Touch und Mausrad](#touch-und-mausrad)).

### Gamepad

[`src/ui/gamepad.ts`](../../../src/ui/gamepad.ts) liest das erste Gamepad über die
Standard-Belegung der Gamepad-API des Browsers.

| Knopf | Wirkung |
| --- | --- |
| linker Stick, Steuerkreuz | bewegen den Zeiger |
| A | Klick |
| B | Betrachten |
| X (halten) | Hotspots zeigen |
| Y, Start | wie Esc: Satz verwerfen, sonst Optionsmenü |
| LB, RB | von Ding zu Ding wie Umschalt+Tab und Tab |
| RT (halten) | Vorspulen |

### Vorspulen

V halten (auf dem Gamepad RT): Die Spieluhr läuft achtmal so schnell (`FAST_FACTOR`), für Wege und
lange Szenen. Das ist derselbe Weg wie der Schalter „Tempo“ und `?speed=`: Die Engine bekommt die
Zeit weiter in Scheiben, das Spiel bleibt dasselbe.

### Lesen

- **Sofort weiter:** Ein Klick beendet eine Textseite sofort. Das Original kennt dafür ein eigenes
  Bit (`DS:0x1edc`, Bit 4); die Hülle setzt es mit Komfort (`Engine.comfort.instantSkip` über
  `applySettings()`).
- **Textfläche:** Sprechtext und Hinweis stehen auf einer halbdurchsichtigen dunklen Fläche
  (`data-plate` in `src/index.css`). Auf hellen Bildern ist die farbige Schrift des Originals sonst
  schwer zu lesen.
- **Auswahl:** Die Antwort unter dem Zeiger steht in der Farbe der Hinweistexte
  ([`src/ui/Choice.tsx`](../../../src/ui/Choice.tsx)). Das Original färbt sie wie die übrigen.
- Das Lesetempo stellt weiter das Optionsmenü des Originals ein.

### Wiedereinstieg

Jeder Platz des Rahmens trägt die letzten drei Sprechseiten vor dem Sichern (`last`). Nach dem
Laden steht „Zuletzt: …“ über dem Bild ([`src/ui/Recap.tsx`](../../../src/ui/Recap.tsx)), acht
Sekunden lang (`RECAP_MS`) oder bis zur ersten Eingabe.

### Weiterspielen

Ein Aufruf ohne Parameter in der Adresse setzt das Spiel dort fort, wo der letzte Besuch aufgehört
hat, ohne Intro und Startmenü. Die Hülle hält dafür den Stand fest, sobald das Spiel nach einer
Handlung wieder auf den Spieler wartet, und noch einmal, wenn die Seite in den Hintergrund geht
(`dunkle-schatten.resume`, je Fassung, neben den Plätzen und ohne kleines Bild). Der Stand trägt,
was ein Platz trägt: Spielzeit, betrachtete Hotspots, aufgedeckte Hinweise des Notizbuchs und die
letzten Sprechseiten für den [Wiedereinstieg](#wiedereinstieg). Wer mitten in einem Gespräch
geht, kommt vor dem Gespräch wieder an.

- `Engine.resume()` beginnt das Spiel in einem Stand der Hülle, wie „Spielstand laden“ im
  Startmenü es mit dem einen Spielstand des Originals tut.
- Ein Start mit Parametern (`?room`, `?debug`, …) setzt nichts fort und hält nichts fest.
- „Neu starten“ verwirft den Stand aller Fassungen, „Spiel beenden“ im Optionsmenü den der
  laufenden. Ein durchgespieltes Spiel beginnt beim nächsten Besuch von vorn.

### Direktstart

Das Original öffnet nach dem Intro sein Optionsmenü vor schwarzem Bild; erst dessen Schließen
beginnt das Spiel. Mit Komfort beginnt das Spiel hinter dem Intro sofort
(`Engine.comfort.directStart`); die Einstellungen des Menüs gelten dann, als wäre es unverändert
geschlossen worden. Das Menü bleibt über den Knopf unten links und Esc erreichbar.

### Im Raum bleiben

Ein eigener Schalter, Standard aus, auch als `?stay=1`. Karsten geht nach Gesprächen nicht von
selbst hinaus; das Original schickt ihn über die Dialog-Codes 120 bis 129 hinaus. Der Schalter
bleibt einzeln, weil er ändert, wie Szenen des Originals enden.

## Tippfehler

Die Korrekturen gelten in den Fassungen „Erweitert“ und „Original“, ohne eigenen Schalter.
[`public/assets/extras/fixes.json`](../../../public/assets/extras/fixes.json) bildet das falsch
geschriebene Stück, genau wie es im Original steht, auf seine Korrektur ab.
[`src/ui/fixes.ts`](../../../src/ui/fixes.ts) baut daraus die Funktion, die
[`src/ui/FixContext.ts`](../../../src/ui/FixContext.ts) an alles reicht, was Text zeigt:
Sprechtext, Hinweis, Auswahl, Verlauf, Wiedereinstieg. `npm run check:texts` prüft, dass jedes
Stück in einem Originaltext steht.

Die Stellen sind Indizes: Zahlen stehen für den Index in Spalte 1 von
[`belege/dsroom.txt`](../belege/dsroom.txt), „g“ für den Index in
[`belege/dialog.txt`](../belege/dialog.txt).

| Stelle | Steht da | Richtig |
| --- | --- | --- |
| 253, g34 | Jugenzentrum | Jugendzentrum |
| 649 | Trainigscamp | Trainingscamp |
| 1188, 1195, 1229 | Grafitti, Grafittimäßig | Graffiti, Graffitimäßig |
| 1967 | ausieht | aussieht |
| 331 | deine Unverschämten | deine Unverschämtheiten |
| g66 | vom bloßem Hinsehen | vom bloßen Hinsehen |
| 1254 | gröhlen | grölen |
| 542 | nur'n Bild | nur 'n Bild |
| 839 | Hawai | Hawaii |
| 1832, 1836 | Anette (1844: Annette) | Annette |
| 2054 | nachdem Du das Spiel beendet hat | beendet hast |

Stehen bleiben:

- „jede Menge Mütter“ (491): Gemeint sind vermutlich Schraubenmuttern, es kann aber Absicht sein.
- Absichtliche Eigenheiten: „Zum Bleistift“, „Bis neulich“, „Allohool“, die Meta-Witze und die
  alte Rechtschreibung.
- Herrn Hajems Deutsch. Es wird nur in Spiel+ geglättet ([SPIELPLUS.md](SPIELPLUS.md)).

## Einordnung

Tafeln „Damals – heute“ und ein Glossar im Rahmen, nie im Bild. Der Spieler öffnet sie, sie
unterbrechen das Spiel nicht.

- **Daten:** [`public/assets/extras/context.json`](../../../public/assets/extras/context.json)
  mit `boards` (Titel, Auslöser, Zitat aus dem Spiel, Sprecher, „Damals“, „Heute“, Quelle mit Links, „Ohne
  Beleg“, Ereignisse für den Zeitstrahl) und `glossary` (Begriff, Auslöser, Erklärung). Typen und Regeln in
  [`src/ui/context.ts`](../../../src/ui/context.ts), Anzeige in
  [`src/ui/Boards.tsx`](../../../src/ui/Boards.tsx).
- **Freischalten:** Ein Auslöser ist ein Stück Originaltext wie in `fixes.json`. Sagt das Spiel
  eine Seite, die ihn enthält, ist die Tafel frei. Die Engine bleibt unberührt; die Hülle prüft die
  Sprechseiten, die sie ohnehin bekommt. `npm run check:texts` belegt, dass jeder Auslöser im
  Original steht.
- **Archiv:** Die freien Tafeln liegen im Browser-Speicher (`dunkle-schatten.context`) und
  bleiben über Spielstände und Neustarts hinweg.
- **Anzeige:** Der Knopf „Einordnung (frei/alle)“ in der Tafel „Mehr“ öffnet ein Fenster mit
  den freien Tafeln; eine noch nicht geöffnete trägt eine Marke, der Knopf dann den Zusatz „neu“.
  Das Glossar ist eine eigene Seite dieses Fensters mit allen freigegebenen Begriffen.
- **Zeitstrahl:** eine Seite desselben Fensters. Sie zeigt die Ereignisse (`events`: Jahr und ein
  Satz) der freien Tafeln in zeitlicher Folge, dazwischen das Jahr des Spiels; jedes Ereignis führt
  zu seiner Tafel. Sie wächst mit den Tafeln und verrät deshalb nichts im Voraus. Jedes Ereignis
  gibt eine Aussage seiner Tafel verkürzt wieder, eigene Belege hat es nicht. Die Seite erscheint mit
  `timeline.approved`, vorher nur mit `?debug`.
- **Freigabe:** Jede Tafel und jeder Begriff trägt `approved`. Es wird von Hand gesetzt, wenn der
  Text geprüft ist. Eine Tafel erscheint nur mit `approved`, mit „Damals“, „Heute“ und Quelle und
  ohne Platzhalter in eckigen Klammern (`written()`), ein Begriff nur mit `approved` und Erklärung
  (`explained()`). Alles andere ist nur mit `?debug` zu sehen. Gibt es nichts zu zeigen, fehlen
  Tafel und Schalter „Einordnung“ ganz.

Die fünfzehn Tafeln und ihre Auslöser:

| Tafel | Wer oder was es sagt | Auslöser (ein Beispiel) |
| --- | --- | --- |
| Die Broschüre | Broschüre | „Mal sehen, was in der Broschüre steht...“ |
| Der Brand in der Bogenstraße | Brand | „Die haben erst mit Steinen geworfen und dann noch mit Molotowcocktails.“ |
| Was strafbar ist | Flugblatt in der Ruine | „NAZI-EMBLEME UND NAZI-GRUSS STRAFBAR.“ |
| Gewalttaten in Zahlen | Flugblatt in der Ruine | „FREMDENFEINDLICH MOTIVIERTE GEWALTTATEN 1993.“ |
| Herr Hajem und die Anwerbung | Herr Hajem | „War Anfang der 60er Jahre.“ |
| „Irgendwie beides“ | Bogenstraße | „Ich bin irgendwie beides!“ |
| Ralf und das Wort „Krüppel“ | Ralf | „Als es dann doch nicht klappte, war ich für meine Kumpel der Krüppel.“ |
| Streetwork | Jörg | „Streetworker ist so was wie 'n Betreuer für Jugendliche.“ |
| FAIRSTÄNDNIS | Ralf | „Das ist so 'ne Aktion: Für die Menschenwürde und gegen Fremdenhaß.“ |
| Das Kopftuch | Karstens Vater | „Die Frauen mit ihren Kopftüchern!“ |
| Aussteigen | Frank | „Ich bin seit kurzem nicht mehr mit denen zusammen!“ |
| Wo man die Täter sucht | Erich | „Die Täter sind wahrscheinlich nicht hier aus der Stadt.“ |
| Hilfe bei den Schulaufgaben | Finale | „… ausländischen Schülern bei den Schulaufgaben geholfen …“ |
| Die CD vom Stauf | Karsten | „Solange Leute solche Lieder singen, brennen bei uns die Häuser ab!“ |
| Die Baseballschläger | Karsten | „Nee, die faß ich nicht an.“ |

Das Glossar erklärt 22 Begriffe aus dem Spiel, von „affengeil“ bis „Özür dilerim“. Aussagen,
Belege und Quellen jeder Tafel stehen in [FAKTEN-EINORDNUNG.md](FAKTEN-EINORDNUNG.md).

## Rahmen und Tafeln

Der Rahmen ([`src/ui/Frame.tsx`](../../../src/ui/Frame.tsx)) gehört zum Remake, nicht zum Spiel.
Er steht in der Spielschrift und den Grautönen des Original-Panels; seine Bausteine (Tafel,
Fenster, Knopf, Stufen) liegen in [`src/ui/FrameParts.tsx`](../../../src/ui/FrameParts.tsx).
Je nach Breite des Fensters stehen die Tafeln unter dem Bild, in einer Leiste rechts oder in zwei
Leisten links und rechts (`src/index.css`).

| Tafel oder Fenster | Inhalt |
| --- | --- |
| Titel | „Dunkle Schatten“, daneben die Fassung des laufenden Spiels |
| Neue Version | nur wenn eine neue Version bereitliegt: „Was ist neu ...“ (aus `CHANGELOG.md`) und „Jetzt laden“ ([Offline und neue Versionen](#offline-und-neue-versionen)) |
| Stand | Ort, Tag, Spielzeit, nach dem Spiel „Ende“ |
| Notizbuch, Ein Jahr später | nur mit Spiel+ ([SPIELPLUS.md](SPIELPLUS.md)) |
| Inventar | die Gegenstände als Liste mit Bild |
| Spielstände | die Plätze, Sicherung als Datei ([Sichern](#sichern)) |
| Verlauf | [Gesprächsverlauf](#gesprächsverlauf) |
| Mehr | Knöpfe für die Fenster „Ein Jahr später“ (nach dem Spiel, nur mit Spiel+), „Einordnung“ ([Einordnung](#einordnung)) und „Über das Spiel“ |
| Einstellungen | Ton, Lautstärke „Gesamt“, Tempo (1x, 2x, 4x), Vollbild, „Erweitert ...“, „Neu starten“ |
| Fenster „Erweitert“ | **Spiel:** Komfort, Hotspots zeigen, Im Raum bleiben, Einordnung. **Ton:** Musik, Geräusche. **Bild:** Quadratische Pixel, Bildzeilen, Effekte reduzieren |
| Fenster „Über das Spiel“ | Seiten „Über das Projekt“ (Beweggrund), Inhaltshinweis und „Impressum“ mit Kontakt und Link zum Quelltext |
| Engine-Aufrufe | nur mit `?debug` |

Ein Schalter steht im Rahmen erst, wenn er etwas bewirkt. Jeder Knopf trägt einen Hilfetext
(`title`). Das Optionsmenü des Originals (Knopf unten links im Panel, Taste Esc) bleibt daneben
unverändert.

## Gemeinsame Technik

- **Schalter:** `Settings` in [`src/ui/settings.ts`](../../../src/ui/settings.ts), gespeichert
  unter `dunkle-schatten.settings`. Fehlt ein Feld, gilt sein Standard (`DEFAULT_SETTINGS`).
  `effective()` liefert die wirksamen Werte: „Wie 1994“ hält die Schalter aus `OVERRIDDEN` aus,
  „Hotspots zeigen“ braucht Komfort, „Effekte reduzieren“ folgt dem System, bis der Schalter
  benutzt wird. `applySettings()` gibt der Engine, was sie selbst davon wissen muss: `comfort`
  (Sofort weiter, Im Raum bleiben) und `plus` (die Texte von Spiel+ oder nichts).
- **Engine-Aufrufe für die Hülle**, alle lesend oder reine Bedienung: `activeSpots()` (Marker),
  `arriveNow()` (Doppelklick), `acting` (schon untersucht), `chosenVerb` (umrandetes Verb),
  `nextThing()` (Tab), `execute()` (Rechtsklick, Ziehen, Touch), `capture()` und `loadGame()`
  (Plätze).
- **Daten:** `public/assets/extras/` für die Optionen (`fixes.json`, `context.json`),
  `public/assets/plus/` für Spiel+.
- **Tests:**
  - `npm run check:story` und `npm run check:story:ui` spielen das Spiel einmal je Fassung;
    `--preset=1994` wählt eine. In „Erweitert“ klickt `check:story:ui` alles im Bild doppelt, und
    die Geschichte muss gleich bleiben.
  - `npm run check:ui` deckt jede Geste ab. Zwei Finger schickt der Test als eigene
    Zeigerereignisse, weil der Headless-Chrome nur einen Berührungspunkt weiterreicht.
  - `npm run check:texts` prüft die Stücke in `fixes.json` und die Auslöser in `context.json`
    gegen die Originaltexte.

## Entscheidungen

- **Fassung statt Schalter für Spiel+ und „Wie 1994“.** Spielstände von Spiel+ tragen Merker und
  Entscheidungen, die in einer anderen Fassung nichts bedeuten. Deshalb gilt die Fassung für das
  laufende Spiel, und jede Fassung hat ihre eigenen Spielstände. Gewechselt wird nur über „Neu
  starten“.
- **Der Einstieg bietet zwei Fassungen an, nicht drei.** „Wie 1994“ ohne jede Hilfe ist für
  Spieler kaum von „Original“ zu unterscheiden und macht die Wahl schwerer. Der reine Port bleibt
  als Maßstab für die Tests über `?preset=1994` erhalten.
- **Komfort ist ein Schalter, nicht viele.** Die Hilfen wirken nur, wenn der Spieler sie auslöst.
  Einzeln schaltbar ist nur, was das Bild dauerhaft verändert („Hotspots zeigen“) oder den Ablauf
  einer Szene („Im Raum bleiben“).
- **Der Doppelklick ändert die Spielzeit nicht.** Die Tageszeit hängt an den Story-Bytes (`DAY`,
  `STORY` in `src/engine/memory.ts`), nicht an der vergangenen Zeit. Zeitgeber (`timer100`) gibt es
  nur innerhalb einzelner Szenen: Mauer und Finale sperren währenddessen die Eingabe, Bett und Wald
  nutzen sie nur für Schnarchen und Waldgeräusche. Der Doppelklick spart also nur Wartezeit.
- **Der zweite Klick ist kein eigener Klick.** Solange der erste noch wirkt, nähme das Original
  ihn als Unterbrechung. Deshalb schließt er nur den Weg ab.
- **Tippfehler werden nur beim Anzeigen korrigiert.** Spieldaten und Ausgaben der Engine bleiben
  original. So vergleichen die Story-Tests weiter den Originaltext, und „Wie 1994“ zeigt die Texte,
  wie sie waren.
- **Tippfehler haben keinen eigenen Schalter.** Eine Korrektur verrät nichts und ändert nichts am
  Spiel; nur „Wie 1994“ zeigt das Original.
- **Vorspulen liegt auf V, nicht auf Umschalt.** Umschalt gehört zu Umschalt+Tab.
- **Textfläche statt Kontur.** Den Rand der Schrift hat das Original schon (`font-rim.png`).
- **Ziehen wartet auf das Loslassen.** Nur so lässt sich ein Klick auf einen Gegenstand von einem
  Ziehen unterscheiden. Ohne Bewegung bleibt es der Klick des Originals.
- **Tafeltext in der Schrift der Seite.** Der Spielschrift fehlen „§“ und typografische
  Anführungszeichen, und lange Texte lesen sich so besser. Titel und Köpfe bleiben in der
  Spielschrift.
- **„Ohne Beleg“ statt Weglassen.** Was eine Tafel sagt, ohne dass eine Quelle es stützt, nennt sie
  selbst im Teil „Ohne Beleg“ (Feld `unproven`).
- **Freigabe von Hand.** Tafeln und Begriffe erscheinen erst mit `approved`, damit kein
  ungeprüfter Text ins Spiel kommt.
- **Eigener Zufallsgenerator für Spiel+.** Die Varianten mit Modus `random`
  (`src/engine/plus/variants.ts`) ziehen aus einem eigenen Generator im Zustand von Spiel+. Der
  Generator des Spiels zieht damit dieselben Zahlen wie ohne Spiel+.
- **Startinventar mit der Broschüre.** Das Original beginnt mit der Broschüre (Gegenstand 19;
  `DS:0x15fe` = 1, `DS:0x1602` = 19 in `XP01`). Das ist eine Korrektur des Ports in der Engine und
  gilt deshalb auch für „Wie 1994“.
- **Tagesbeginn am ersten Morgen als Spielbeginn.** Das Zimmer spielt den ersten Morgen, wann immer
  es betreten wird, solange das Story-Byte (`STORY`) 0 ist, und beginnt damit den nächsten Tag. Bis Karsten sein
  Zimmer verlassen hat, sichert deshalb jeder Platz den Spielbeginn. Den Spielstand des
  Optionsmenüs trifft das genauso (im Zimmer an Tag 1 speichern und laden führt zu Tag 2); er
  bleibt, wie er ist.
- **Sicherung als Datei ohne eigenen Ladeweg.** Einlesen schreibt den Browser-Speicher zurück und
  lädt die Seite noch einmal; sie startet mit dem Speicher, wie bei jedem Aufruf.
- **Texte nur in `tools/texte/` ändern.** Die extrahierten Daten bleiben unberührt; das Werkzeug
  legt nur den Unterschied nach `public/assets/plus/`. So bleibt „Wie 1994“ der reine Port, und
  `npm run extract` überschreibt keine Handarbeit ([`tools/texte/README.md`](../../texte/README.md)).

## Nicht umgesetzt

Geplant, aber im Code nicht vorhanden:

- **Kapitelwahl:** Tag 1 bis 5 direkt anspringen.
- **Stadtkarte im Rahmen** mit offenen und geschlossenen Orten.
- **Franks Karte als Einblendung** im Labyrinth.
- **Batterie vorher kaufen**, sobald Karsten weiß, dass die Lampe leer ist.
