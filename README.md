# Dunkle Schatten – Browser-Remake

Ein Nachbau des DOS-Adventures *Dunkle Schatten* (The Art Department WA für das Bundesministerium des Innern, 1994) für den Browser.
Grafik, Texte, Räume, Ton und Spiellogik kommen aus den Originaldateien: Die Daten
werden aus den Spieldateien extrahiert, die Logik ist aus dem dekompilierten
Originalprogramm portiert, Funktion für Funktion. Über diesem 1:1-Port liegen
zuschaltbare Ebenen: Komfort in der Bedienung, Tafeln zur Einordnung „Damals – heute“
und die Erweiterung **Spiel+** mit neuen Texten.

Das Repository enthält nicht das Originalspiel und nicht das Dekompilat, wohl aber
die extrahierten Daten, die das Remake zur Laufzeit lädt (`public/assets/extracted/`).
Zum Spielen reicht deshalb ein Klon. Das Originalspiel braucht nur, wer die Daten
oder das Dekompilat selbst erzeugen will.

## Rechte

Das Originalspiel und alle daraus extrahierten Daten sind urheberrechtlich geschützt;
die Rechte liegen bei den Rechteinhabern des Originals.

## Fassungen

Vor dem ersten Spiel steht ein Einstieg, der das Spiel vorstellt, mit Inhaltshinweis und der
Wahl zwischen „Erweitert“ und „Original“.
Die Fassung gilt für das laufende Spiel und hat eigene Spielstände; „Neu starten“
fragt sie neu ab.

| Fassung | Was sie zeigt |
| --- | --- |
| Erweitert | Port mit Komfort, Einordnung und Spiel+ |
| Original | Port mit Komfort und Einordnung, ohne Spiel+ |
| Wie 1994 | der reine Port, so nah am Original wie möglich; nur über `?preset=1994` |

Einzelne Schalter (Komfort, Hotspots zeigen, Im Raum bleiben, Einordnung, Bild und
Ton) liegen im Rahmen um das Spielbild unter „Einstellungen“ und „Erweitert“.

## Voraussetzungen

| Was | Wofür |
| --- | --- |
| [Node.js](https://nodejs.org/) 20 oder neuer (getestet mit 22) | Spiel und Tests |
| Google Chrome (optional) | Oberflächentests `npm run check:ui` und `check:story:ui` |

Nur, wer Daten oder Dekompilat selbst erzeugen will:

| Was | Wofür |
| --- | --- |
| Python 3.12 | Daten aus den Originaldateien extrahieren |
| Originalspiel *Dunkle Schatten* | Quelle aller Daten |
| Ghidra (`brew install ghidra`) | Dekompilat erzeugen |

## Lokal starten

```bash
npm install
npm run dev
```

Der Browser öffnet sich unter <http://localhost:5173>. Als fertiger Build:

```bash
npm run build
npm run preview
```

Der Build läuft nach dem ersten Besuch auch offline und meldet neue Versionen im Rahmen, mit dem
Abschnitt der Version aus [`CHANGELOG.md`](CHANGELOG.md); ausgeliefert wird `dist/` an der Wurzel einer Domain (siehe
[KONZEPT.md, „Offline und neue Versionen“](tools/docs/remake/KONZEPT.md#offline-und-neue-versionen)).

## Bedienung

Wie im Original: unten auf dem Panel ein Verb anklicken, dann einen Gegenstand im
Bild oder im Inventar. Ein Klick während eines Sprechtexts blättert weiter. Der Knopf
unten links öffnet das Optionsmenü des Originals mit dem einen Spielstand. Esc öffnet
das Menü oder verwirft einen angefangenen Satz, Tab springt zum nächsten Hotspot.

### Parameter in der Adresszeile

Zum Ausprobieren einzelner Stellen. Jeder Parameter überspringt Intro und Einstieg.

| Parameter | Wirkung | Beispiel |
| --- | --- | --- |
| `room` | startet in einem Raum | `?room=3` |
| `items` | legt Gegenstände ins Inventar | `?items=5,15` |
| `set` | setzt Zustands-Bytes (Adresse hex, Wert dezimal) | `?set=2728:3` |
| `preset` | wählt eine Fassung: `standard` (Erweitert), `original`, `1994` | `?preset=1994` |
| `stay` | Karsten bleibt nach Gesprächen im Raum | `?stay=1` |
| `speed` | beschleunigt die Spieluhr | `?speed=20` |
| `intro` | zeigt das Intro trotz weiterer Parameter | `?intro&preset=1994` |
| `debug` | legt die Engine als `window.__ds` offen und zeigt das Aufruf-Log | `?debug` |

Kombinierbar, zum Beispiel `http://localhost:5173/?room=3&items=5`.

## Tests

```bash
npm run check          # Engine-Selbsttest gegen die extrahierten Daten
npm run check:story    # spielt das ganze Spiel über die Engine durch, je Fassung
npm run check:texts    # prüft die Textdateien in tools/texte/
npm run check:ui       # baut die App und klickt Szenen in Headless-Chrome durch
npm run check:story:ui # spielt das ganze Spiel in Headless-Chrome mit der Maus durch (ca. 3 Minuten je Fassung)
npm run check:sound    # vergleicht den Ton mit den Originaltreibern (braucht original/ und .venv)
```

`check:ui` und `check:story:ui` erwarten Chrome unter `/Applications/Google Chrome.app`
(macOS) und legen Screenshots in `tools/_debug/ui/` ab.

## Daten und Dekompilat erzeugen (optional)

### 1. Python-Umgebung

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r tools/requirements.txt
```

### 2. Originaldateien ablegen

Die komplette Installation des Originalspiels gehört in den Ordner `original/`:

```text
original/
├── RESOURCE/
├── XP00.EXE
├── XP01.EXE
├── XP02.EXE
└── …
```

Der Ordner steht in `.gitignore`.

### 3. Erzeugen

```bash
npm run unpack:exes   # entpackt die EXE-Dateien nach original/unpacked/
npm run extract       # erzeugt Grafiken und Spieldaten in public/assets/extracted/
npm run decompile     # erzeugt das Dekompilat in decompiled/ (braucht Ghidra, bleibt lokal)
```

`extract` überschreibt die eingecheckten Daten; `git status` zeigt danach, was sich
geändert hat. Viele Kommentare im Code verweisen auf Funktionen des Originals
(`f_SSSS_OOOO`); nachlesen lassen sie sich im Dekompilat.

## Projektaufbau

| Pfad | Inhalt |
| --- | --- |
| `src/engine/` | Spiel-Engine in reinem TypeScript: Verben, Dialoge, Animationen, Laufen, ein Modul pro Raum |
| `src/engine/plus/` | Spiel+: lädt die neuen Texte und spielt sie in die Engine ein |
| `src/audio/` | Ton: Nachbau der Soundtreiber (FM-Musik, Schlagzeug, Sample-Mischer) und des OPL2-Chips |
| `src/ui/` | React-Oberfläche um die Engine: Spielbild, Panel, Rahmen mit Einstellungen und Tafeln |
| `tools/re/` | Python-Skripte, die die Originaldateien lesen und extrahieren, dazu die Ghidra-Skripte |
| `tools/texte/` | alle Texte des Spiels als Textdateien, Quelle für Spiel+ |
| `tools/docs/` | Dokumentation: Reverse Engineering, Port, Anpassungen |
| `tools/*.mjs` | Tests und Auswertungen |
| `public/assets/extracted/` | extrahierte Daten des Originals |
| `public/assets/extras/`, `public/assets/plus/` | Daten der Optionen und von Spiel+ |

## Weiterlesen

[tools/docs/README.md](tools/docs/README.md) führt durch die Dokumentation: wie das
Original aufgebaut ist und entschlüsselt wurde, wie der Port entstand und was über
ihn hinausgeht. [AGENTS.md](AGENTS.md) enthält Arbeitsnotizen für KI-Agenten, die am
Projekt mitarbeiten.
