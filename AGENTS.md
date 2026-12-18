# Agent notes — Dunkle Schatten remake

Hinweise für KI-Agenten, die am Projekt arbeiten. Was das Projekt ist und wie es startet, steht im
[README](README.md); die Dokumentation mit Lesereihenfolge in [`tools/docs/README.md`](tools/docs/README.md).
Diese Datei hält nur Regeln und Fundorte, keinen Arbeitsstand.

## Originale und Reverse Engineering

- Spieldateien liegen in `original/` und werden nie eingecheckt oder weitergegeben.
- Das Dekompilat ist nicht im Repo. Vor dem Lesen einer Originalfunktion (`f_SSSS_OOOO`) erzeugen:
  `npm run decompile` → `decompiled/xp01/`, das Intro-Programm mit `sh tools/re/ghidra/run.sh XP00`
  → `decompiled/xp00/` (braucht Ghidra).
- Werkzeuge, Formate, Programm: [`re/WERKZEUGE.md`](tools/docs/re/WERKZEUGE.md),
  [`re/DATEN.md`](tools/docs/re/DATEN.md), [`re/PROGRAMM.md`](tools/docs/re/PROGRAMM.md).
- Animations-Skripte eines Raums lesen: `.venv/bin/python tools/re/anim_disasm.py <chunk> [objekt-id]`
- Unicorn (JIT) läuft in einer Agent-Sandbox nicht (SIGILL). Python-Skripte, die Unicorn nutzen,
  als Datei mit `.venv/bin/python` starten, nicht inline.
- DOSBox mit Fenster nicht aus der Agent-Shell forken (`Unable to obtain graphics context for
  NSWindow`), sondern über LaunchServices (`open -a DOSBox --args -conf …`). Verlässliche
  Vergleichs-Screenshots aus DOSBox kann ein Agent ohne interaktives Fenster nicht machen; die
  macht ein Mensch.

## Befehle

- `npm run dev` startet die App.
- `npm run check`: Engine-Selbsttest gegen die Originaldaten.
- `npm run check:story`: spielt das ganze Spiel über die Engine-API durch, einmal je Fassung
  (`--preset=1994` wählt eine). Lösungsweg in `tools/_walkthrough.mjs`.
- `npm run check:story:ui`: derselbe Weg mit Mausklicks in Headless-Chrome, ca. 3 Minuten je Fassung.
- `npm run check:ui`: einzelne Szenen in Headless-Chrome, Screenshots in `tools/_debug/ui/`, meldet
  Konsolenfehler; `--dev` testet den Dev-Server.
- Läuft ein Browser-Test schon (andere Sitzung) oder hängt etwas am Debug-Port, bricht `check:ui`
  mit „port … is still taken“ ab oder klickt in eine fremde Seite. Dann auf eigene Ports legen:
  `DS_PORT=5297 DS_DEBUG_PORT=9471 npm run check:ui`.
- `npm run check:texts`: prüft `tools/texte/`.
- `npm run check:sound`: Ton-Port gegen die Originaltreiber in Unicorn, braucht `original/` und `.venv`.
- `npm run report:reach` (ca. 5 Minuten) und `node tools/reach_give.mjs`: Rohdaten zu
  [`belege/erreichbarkeit.md`](tools/docs/belege/erreichbarkeit.md) und [`belege/geben.md`](tools/docs/belege/geben.md).
- Daten erzeugen: `npm run extract` oder einzeln `extract:ui`, `extract:logic`, `extract:tables`,
  `extract:rooms`, `extract:sound`.
- `npm run icons` zeichnet Favicon und App-Icons (`public/assets/icons/`, dazu `public/favicon.ico`)
  aus dem Pixelraster in `tools/icons.mjs` neu.
- Parameter der Adresszeile (`?room`, `?items`, `?set`, `?preset`, `?stay`, `?speed`, `?intro`,
  `?debug`) stehen im README. Mit `?debug` liegt die Engine als `window.__ds` offen, dazu
  `__ds.sound` mit `status` und dem zuletzt gemessenen Pegel `peak`.

## Aufbau

- React/Vite, Mode-13h logisch 320×200 = Bild 320×128 + Panel 72 px.
- **Engine** `src/engine/` (reines TS, kein React; Zeit in Ticks zu 120 Hz über `engine.tick`):
  `engine.ts` Verb-Dispatch, `sentence.ts` Eingabe (Verb, Objekt, zweites Objekt), `dialog.ts`
  Sprechtext und Dialoge im Originaltakt, `anim.ts` Animations-Skripte, `walk.ts` Laufen auf dem
  Wegenetz, `globals.ts` Standard-Handler, `memory.ts` Zustands-Bytes unter ihren DS-Adressen,
  `rooms/<name>.ts` ein Modul pro Raum, `intro.ts` und `ending.ts` als `engine.screen`.
- **Ton** `src/audio/`: Ports der Treiber aus `PSMDRV.DAT` (`fm.ts`, `drums.ts`, `mixer.ts`),
  `opl2.ts` ersetzt den Chip, `driver.ts` fügt zusammen, `worklet.ts` und `player.ts` sind die Seite
  des Browsers. Die Engine meldet Ton als Ausgaben (`sound`, `silence`, `music`, `musicFade`, `musicStop`).
- **Hülle** `src/ui/`: Bild, Panel, Schrift, Zeiger, Dialog-Auswahl und Optionsmenü sind original;
  Einstieg (`Notice.tsx`), Rahmen (`Frame.tsx`, Bausteine in `FrameParts.tsx`), Tafeln und
  Einstellungen gehören zum Remake.
- **Offline:** `src/sw.js` (Service Worker, nur im Build), `tools/offline.mjs` packt den Build in
  `offline.pack` und schreibt Version und den obersten Abschnitt von `CHANGELOG.md` vor den Worker, `src/ui/update.ts` registriert ihn und
  meldet neue Versionen, `src/ui/NewVersion.tsx` zeigt sie im Rahmen. Wer offline testet,
  braucht `npm run build`; der Dev-Server hat keinen Worker.
- **Spiel+** `src/engine/plus/`: `load.ts`, `variants.ts`, `conditions.ts`, `patch.ts`, `scenes.ts`, `tasks.ts`.
- Wo was im Detail steht: [`remake/PORT.md`](tools/docs/remake/PORT.md) (Port),
  [`remake/KONZEPT.md`](tools/docs/remake/KONZEPT.md) (Ebenen darüber),
  [`remake/SPIELPLUS.md`](tools/docs/remake/SPIELPLUS.md) (Spiel+).

## Regeln

### Port

- Handler heißen wie die Originalfunktion (`f_SSSS_OOOO`). Raumdaten kommen nur aus den
  extrahierten JSONs. Nicht nachgebaute Engine-Aufrufe gehen als `engine.call(...)` hinaus.
- Ein Raum-Modul hält keinen Zustand in Modul-Variablen: Statics des Raums stehen in
  `roomVars("<modul>", () => ({ … }))` und werden als `vars(e).x` gelesen.
- Vorgehen und Bausteine für Raum-Module: [`remake/PORT.md`](tools/docs/remake/PORT.md).

### Ebenen über dem Port

- Die Hülle fragt Schalter nur über `effective()` in `src/ui/settings.ts` ab, nie die gespeicherten
  Werte. „Wie 1994“ (`?preset=1994`) muss das Ergebnis des reinen Ports liefern.
- Die Engine bekommt dafür nur lesende Aufrufe und Bedienung (`capture`, `loadGame`, `activeSpots`,
  `arriveNow`); Raum-Module bleiben unberührt.
- Texte korrigiert die Hülle beim Anzeigen über `useFix()` (`src/ui/FixContext.ts`); die Ausgaben
  der Engine bleiben original.
- Daten der Optionen nur aus `public/assets/extras/`, die von Spiel+ nur aus `public/assets/plus/`.
- Neue Tafeln bauen auf `src/ui/FrameParts.tsx`. Tasten und Schwellen der Hülle stehen nur in `src/ui/keys.ts`.
- Die Leiste zeigt nur, was man ständig braucht. Alles mit Lauftext oder vielen Schaltern kommt in
  ein `Overlay` (`FrameParts.tsx`, mit `pages` für eine Auswahlliste), geöffnet über einen Knopf der Leiste.
- Die Fassung wird nur im Einstieg gewählt (`src/ui/Notice.tsx`). Ein Schalter, der Spiel+ oder
  „Wie 1994“ im laufenden Spiel umlegt, gehört nicht in den Rahmen: Merker und Spielstände hängen
  an der Fassung (`versionOf()` in `src/ui/settings.ts`).
- Glossar-Einträge in `public/assets/extras/context.json` erscheinen nur mit `approved: true`
  (sonst nur mit `?debug`). Jede Aussage auf einer Tafel braucht ihren Beleg in
  [`remake/FAKTEN-EINORDNUNG.md`](tools/docs/remake/FAKTEN-EINORDNUNG.md).

### Texte

- Alle Texte liegen in `tools/texte/`; Format und Ablauf in [`tools/texte/README.md`](tools/texte/README.md).
  Geändert wird nur dort, nie in `public/assets/extracted/` oder `public/assets/plus/`:
  `npm run check:texts` prüft, `npm run texts:changes` listet Änderungen am Original,
  `npm run texts:build` legt den Unterschied nach `public/assets/plus/`.
- Neue Texte nur auf Grundlage der [`remake/FIGURENBIBEL.md`](tools/docs/remake/FIGURENBIBEL.md).
- Neue oder geänderte Spieltexte legt man dem Nutzer vor; `npm run texts:build` läuft erst nach der
  Freigabe. Ein Probe-Build für Tests wird danach zurückgenommen
  (`git checkout -- public/assets/plus && git clean -fdq public/assets/plus`).
- Eine neue Bedingung (`wenn …`) braucht ihren Eintrag in `src/engine/plus/conditions.ts`, sonst
  meldet `npm run check` sie. Eine neue Aufgabe des Notizbuchs braucht ihren Eintrag in
  `src/engine/plus/tasks.ts`, eine neue Szene ihren in `src/engine/plus/scenes.ts`.

### Dokumentation

- `CHANGELOG.md` richtet sich an Spieler und erscheint im Spiel: kurze Sätze ohne Dateinamen.
  Ein neuer Abschnitt ist ein Spieltext im Sinn der Regeln oben und wird dem Nutzer vorgelegt.

- Die Dokumente beschreiben den Stand, nicht den Weg dorthin: kein Datum der Arbeit, keine
  Arbeitspakete, keine Notizen an Agenten (die gehören hierher). Der Weg steht in der Git-Historie.
- Code-Kommentare verweisen auf Dokumente mit Datei und Überschrift, nicht mit Abschnittsnummer.

### Arbeitsweise im Repo

- Committen mit genannten Dateien (`git add <datei> …`), nie mit `git add src tools`: Im selben
  Arbeitsbaum können andere Sitzungen uncommittete Änderungen liegen haben.
- Das Repo hat keinen Formatierer. Dateien nicht durch Prettier schicken; der Stil sind lange Zeilen.
