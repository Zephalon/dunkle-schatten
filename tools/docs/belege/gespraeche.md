# Gespräche, die nie laufen

Erhoben von Hand: am Port gemessen, in den Raum-Modulen nachgelesen und am Maschinencode von
`XP01` gegengeprüft. Wie man es wiederholt, steht unter „Methode“.

Welche Gespräche (Dialogblöcke) liegen in den Daten, werden aber nie gespielt?

## Ergebnis

**Im Original nicht erreichbar** (kein Aufruf im Code, oder der nötige Zustand wird nie gesetzt):

| Wo | Nr. | Text | Warum nie |
| --- | --- | --- | --- |
| Karte | 24 | „Ich weiß nicht, was ich jetzt bei Ralf machen soll.“ | Ein Ort zeigt Gespräch *n*, wenn sein Zustandsbyte *n* + 2 ist (`f_0060_000a`). Den Wert 26 (0x1A) schreibt kein Code |
| Karte | 25 | „Ich kann doch dem Ralf nicht ständig auf 'n Wecker gehen!“ | die Wiederholung zu 24 (Zustand 26 \| 1) |
| Küche | 15 | „Nee, ich weiß nicht, ob Vater jetzt schon aufgestanden ist.“ | Wohnzimmertür (`DS:0x2716`) müsste 5 sein; geschrieben werden nur 1, 2, 3, 4 und 0x80 |
| Küche | 16 | „Das lassen wir mal lieber. Vater schläft vielleicht noch.“ | wie 15 |
| Küche | 18 | „Das ist keine gute Idee! Ich glaub, ich rede mal lieber sofort mit Vater!“ | kein Aufruf |
| Küche | 19 | „Nein! Ich sollte lieber etliches mit meinem Alten abklären!“ | kein Aufruf |
| Küche | 21 | „Ich glaub, ich geh am besten gleich ins Bett! / Ich hab so 'ne Wut auf die Schweine, die das Haus vom Sefa angezündet haben. / Am liebsten würd ich… Ach, lassen wir's lieber.“ | läuft beim Betreten mit Story-Schritt 6 (`DS:0x2725`); geschrieben werden 0–5, 7 und 9, nie 6 |
| global | 13 | „Ohne Gewalt kommen wir garantiert weiter.“ | kein Aufruf |
| global | 20 | „Vielleicht kann jemand anders das Werkzeug gebrauchen?“ | kein Aufruf |
| global | 26 | „Das Ding ist für Schrauben da!“ | kein Aufruf |

Die Küche 18/19 und global 20/26 sehen nach geplanten Antworten aus, deren Handler nie
eingetragen wurde. Küche 21 ist eine zweite Fassung des Abends nach dem Brand; gespielt wird nur
Gespräch 22 (Story-Schritt 5).

**Nur unter Sonderbedingungen:**

- **Küche 3** („Äh, Mutti?“, Gespräch mit der Mutter bei Laune 0): Die Mutter hat Laune 0 nur
  ganz am Anfang. Das erste Gespräch dort (0) schickt Karsten aber mit Code 129 sofort auf die
  Karte, und wenn er zurückkommt, ist sie weg. Im Original also nicht zu sehen, im Remake nur mit
  `?stay=1`.
- **Jugendzentrum (Raum 26) 15** („Morgen, Heike! Na, schon alles bereit für die Einweihung?“) und
  **Werkstatt 7** („Morgen, Jörg! Ist dein Chef da?“): Am Morgen von Tag 5 wartet eine Nachricht
  (`DS:0x2714` = 4). Wer sie zuerst bekommt, hängt davon ab, wohin Karsten nach dem Aufwachen
  zuerst geht: ins Wohnzimmer (Gespräch 10 dort, so der Lösungsweg), ins Jugendzentrum oder in die
  Werkstatt. Alle drei setzen danach dieselben Bytes. Beide sind erreichbar und gezielt
  nachgespielt, nur nicht auf dem Lösungsweg.

**Fehler im Port, nicht im Original:** Sechs Standard-Handler aus der globalen Tabelle fehlen in
`src/engine/globals.ts`. Die Engine überspringt einen fehlenden Handler (`engine.call`) und fällt
auf die allgemeine Antwort zurück, darum erscheinen diese Texte im Remake nie:

| Handler | Satz | Text (global) |
| --- | --- | --- |
| `f_1586_053f` | Gib Schlüsselanhänger an eine Person | 27 „Solche Geschenke gibt man nicht so einfach weiter.“ |
| `f_1586_054f` | Benutze (mit) Buttersäure | 28 „Das Zeug stinkt total nach Kotze …“ |
| `f_1586_055f` | Gib Geld an eine Person | 29 „Vielleicht brauch ich meine Kohle noch für wichtigere Dinge.“ |
| `f_1586_056f` | Benutze Schlüssel mit einer Tür | 30 „Sieht nicht so aus, als ob der Schlüssel hier paßt.“ |
| `f_1586_057f` | Benutze (mit) Sprühdosen | 31 „Ich sprüh doch nicht so einfach in der Gegend rum.“ |
| `f_1586_058f` | Gib Sportmagazin an eine Person | 32 „Meinst Du nicht, daß jemand anders sich da mehr drüber freuen würde?“ |

Jeder ruft nur `runDialog(~n)` und gibt 10 zurück (`decompiled/xp01/seg_1586.c`).

**Ersatztext für fehlende Gespräche** (global 19, „\* Grr! \* Diese Programmierer mal wieder!
…“): Ihn spielt die Engine, wenn ein Gespräch fehlt (`f_0cfd_059e`). Er kam in keinem Lauf vor;
jedes Gespräch, das das Spiel anfordert, ist vorhanden.

**Alles andere ist erreichbar.** Die übrigen Lücken der Messung (unten) haben einen gewöhnlichen
Grund:

- Folgegespräche beim wiederholten Klingeln oder Ansprechen (`runDialogSequence`): Straße,
  Bogenstraße, Schule, Krankenhaus, Kiosk, Schuppen. Der erste Eintrag jeder Liste lief, die
  übrigen kommen beim zweiten und dritten Versuch.
- Zufallsantworten: Anja im Monopol (1–4), das Telefon im Wohnzimmer (5–7), der Schuleingang (1–3).
- Gewöhnliche Handler, die die Erkundung nicht angeklickt hat: die Mauer, die Infotafeln in der
  Ruine, Franks Antworten im Monopol, Hajem nach der Szene mit Frank (Laden 3), die Schuppentür.
- Wald 2 und 3 sind die Klagen im Labyrinth, die das Labyrinth spielt, nicht Raum 23. Die
  Wald-Vorlage (DSROOM-Slot 20, Chunk 19) enthält dieselben Texte noch einmal; aus ihr baut das
  Spiel Wald und Labyrinth.
- Globale Antworten, die im Code stehen (z. B. 0–2 „Gib etwas an einen eigenen Gegenstand“, 4
  „Sprich mit einem eigenen Gegenstand“), und die Beschreibungen von Buttersäure und Lichtorgel.

Leere Plätze sind keine unbenutzten Gespräche: Die Karte hat 51 Plätze, davon 43 belegt (42–49
leer, 50 ist die Tagesanzeige); global 17 und 18 sind leer.

## Methode

1. **Messen.** Die Engine meldet jede angeforderte Gesprächsnummer (`segmentsOf`, `findDialog`).
   Erst der Lösungsweg in allen drei Voreinstellungen (84 Gespräche), dann eine Erkundung: nach
   jedem der 101 Schritte an jeden von 21 Orten gehen, dort an jedem Hotspot Betrachte, Sprich,
   Benutze, Nimm, Öffne, Schließe, und jeden Gegenstand ansehen, benutzen, geben und mit jedem
   Hotspot und Gegenstand benutzen, mit drei Strategien für die Antwortauswahl (6732 Teilspiele).
   Ergebnis: 158 von 241 Raum-Gesprächen (ohne die 30 Kopien des Labyrinths), 13 von 32 globalen,
   20 von 22 Gegenstandsbeschreibungen.
2. **Prüfen.** Jeden der übrigen 83 + 19 + 2 Kandidaten im Raum-Modul nachgelesen: Wer ruft ihn
   auf, unter welcher Bedingung, und wird der nötige Zustand irgendwo geschrieben?
3. **Gegenprobe im Original.** Zustände: alle Befehle `mov byte ptr [addr], imm8` (`C6 06`) und
   `mov word ptr [addr], imm16` (`C7 06`) im Code von `XP01`, dazu Schreibzugriffe über Register
   und Rechenbefehle (keine auf die betroffenen Bytes). Diese Suche findet auch, was Ghidra an
   Sprungtabellen verliert (etwa `DS:0x2725` = 3 im Jugendzentrum, das im Dekompilat fehlt).
   Globale Gespräche: alle `push -n`, `mov ax, -n` usw. für die Nummern 13, 20 und 26 (keine).

Die Skripte für Messung und Gegenprobe liegen nicht im Repository. So lässt sich das Ergebnis
nachprüfen:

- **Am Port:** Eine Zeile aus „Ergebnis“ in `src/engine/rooms/<raum>.ts` oder
  `src/engine/globals.ts` suchen und nachlesen, wer das Gespräch aufruft und unter welcher
  Bedingung. Den nötigen Zustand im Spiel setzen und ansehen: `?debug&room=…&set=…` (Adresse hex,
  Wert dezimal). Eine eigene Messung baut auf `tools/_story.mjs` auf,
  wie `tools/reach.mjs`: Lösungsweg bis zu einem Schritt nachspielen, dann probieren. Sie lädt die
  Engine für jedes Teilspiel neu und muss in kurzen Prozessen laufen, sonst wächst der Speicher
  unbegrenzt; die volle Erkundung dauert etwa 25 Minuten.
- **Am Original:** Das Dekompilat von `XP01` entsteht lokal mit `npm run decompile` (braucht
  Ghidra und das entpackte Programm unter `original/unpacked/`) und liegt dann in
  `decompiled/xp01/`. Dort den Handler des Raums nachlesen. Für Schreibzugriffe auf ein Zustandsbyte, die Ghidra in
  Sprungtabellen verliert, den Code mit `.venv/bin/python tools/re/disasm.py` disassemblieren und
  nach der Adresse suchen. Werkzeuge: [WERKZEUGE.md](../re/WERKZEUGE.md).
