# Erreichbarkeit: Wer ist wann wo, und was hat Karsten dabei?

Erzeugt mit `npm run report:reach` ([`tools/reach.mjs`](../../reach.mjs)); derselbe Aufruf
wiederholt die Messung. Die Auswertung darunter ist von Hand.

Grundlage für die Texte von Spiel+ ([SPIELPLUS.md](../remake/SPIELPLUS.md)). Erhoben aus dem
portierten Spiel ohne Spiel+ (Voreinstellung „Wie 1994“), nicht aus dem Original in DOSBox.

## Methode

- Ein Skript spielt den Lösungsweg ([`tools/_walkthrough.mjs`](../../_walkthrough.mjs), 101
  Zeilen) bis zu jedem Stand vor dem Finale nach, Schritt 0 bis 100. Von dort besucht es jeden
  Ort der Stadtkarte und spricht jede anwesende Figur an. Jeder Versuch startet mit einem
  frischen Spiel.
- „Erreichbar“ heißt: Der Ort lässt sich betreten, und das Ansprechen führt zu einem Gespräch oder
  zu einem Standardsatz.
- **Grenze:** Die Fenster folgen der Reihenfolge des Lösungswegs. Wer innerhalb eines Tages anders
  spielt, kann einzelne Fenster etwas breiter erleben. Enger werden sie nicht.
- Der Aufruf dauert rund fünf Minuten und gibt drei Tabellen aus: Gegenstände, Figuren, Orte.
  Schritt n ist der Stand nach der n-ten Zeile des Lösungswegs, Schritt 0 der Spielbeginn.
- In der Tabelle der Gegenstände zählt eine Figur auch dann als erreichbar, wenn Karsten nur
  abwinkt, etwa „Der Kiosk ist geschlossen!“. Was sie wirklich sagt, steht in der Tabelle der
  Figuren.

## Figuren

| Figur | Ort | Erreichbar | Sonst |
| --- | --- | --- | --- |
| Mutter | Küche | Tag 1 morgens, bevor Karsten im Jugendzentrum war. Tag 2 ab dem Klingeln bei Jörg bis zum Abend. Tag 5 morgens, bis zum Gespräch mit ihr. | Tag 3 und 4 ist sie bei ihrer Schwester. Nach dem Gespräch an Tag 5 verlässt sie die Küche. |
| Vater | Wohnzimmer | Tag 1 abends und Tag 2 abends, je ein Gespräch | Tag 4 abends nur in der Szene mit Mike, die von selbst läuft. **An Tag 3 und 5 ist er nie da.** |
| Karl | Kiosk | jeden Tag tagsüber | Abends ist der Kiosk geschlossen. Meist antwortet Karsten selbst mit einem von drei Sätzen („Ich sehe nichts, was mich zur Zeit interessiert!“). |
| Herr Hajem | Laden | Tag 1 nach Karls Tipp. Tag 2 als Szene beim Betreten (Frank). Tag 4 morgens (Lokum). | Sonst ist der Laden zu. |
| Ralf | Ralfs Wohnung | Tag 2 nach dem Abliefern der Nägel. Tag 3 bis zur Lichtorgel. | **Ab der Lichtorgel nie mehr.** Die Wohnung bleibt an Tag 4 und 5 zu. |
| Jörg | über die Klingel | Tag 3 und Tag 4, je ein Gespräch | Tag 4 außerdem in der Werkstatt, in Szenen, die von selbst laufen. |
| Sefa | Bogenstraße, Krankenhaus | Tag 2 über die Klingel. Tag 4 im Krankenhaus, sobald Karsten Lokum und Magazin hat. | |
| Krankenschwester | Krankenhaus | Tag 3 abends, Tag 4 | siehe „Auffälligkeiten“ |
| Tom | Monopol | Tag 3 nach dem Anruf | siehe „Auffälligkeiten“ |
| Anja | Monopol | Tag 3, Tag 4 abends, Tag 5 | oft nur „Ich weiß nicht, worüber ich jetzt mit Anja sprechen soll!“ |
| Mike | Monopol | Tag 4 abends | siehe „Auffälligkeiten“ |
| Frank | Monopol | Tag 5 | Tag 4 abends nur als Teil der Gang |
| Herr Becker | Schule | ab Tag 3 bis zum Ende ansprechbar | Echte Gespräche gibt es viermal (Tag 3, zweimal Tag 4 zur Farbe, Tag 4 abends zur Kiste). Sonst antwortet der Standardsatz „Ich glaub, das wird 'n ziemlich ödes Gespräch.“ |
| Klaus, Heike | Jugendzentrum | nie frei ansprechbar | Entweder ist das Zentrum zu, oder ein Gespräch läuft beim Betreten und Karsten steht wieder auf der Karte. |
| Herr Strubick | Werkstatt | nur in Szenen an Tag 4 | |

## Gegenstände

„Fenster“ ist die Zeit, in der Karsten den Gegenstand bei sich hat.

| Gegenstand | Fenster | Wer in dieser Zeit erreichbar ist |
| --- | --- | --- |
| Werkzeugkasten | Tag 1, vom Zimmer bis zum Jugendzentrum | Karl. Die Mutter ist dann schon nicht mehr in der Küche. |
| Zettel der Mutter | Tag 2 morgens bis Tag 5 (Frank zeichnet darauf) | fast alle |
| Schlüsselbund | Tag 2, vom Kiosk bis zu Ralf auf der Straße | Karl, Mutter |
| Geld | Tag 2 bis Tag 5 (Batterie) | fast alle |
| Nägel | Tag 2, vom Laden bis zum Jugendzentrum | Mutter, Karl |
| Bohrmaschine | Tag 2, von Sefa bis zum Jugendzentrum | Mutter, Karl |
| Lichtorgel | Tag 3, von Ralf bis zum Jugendzentrum | Karl |
| Süßigkeiten (Lokum), Sportmagazin | Tag 4 morgens bis zu Sefa | Karl, Herr Becker, Krankenschwester, Sefa |
| Schlüsselanhänger | Tag 4 ab dem Krankenhaus bis zum Ende | Karl, Jörg, Herr Becker, alle im Monopol, Mutter (Tag 5), nach dem Schuppen Krankenschwester und Sefa |
| Sprühdosen | Tag 4 bis zum Ende, sie bleiben im Inventar | wie Schlüsselanhänger |
| HiFi-Verstärker | Tag 4, von der Schule bis zum Jugendzentrum | Karl, Herr Becker |
| Holzkiste | Tag 4 abends, von der Ruine bis zu Herrn Becker | Herr Becker, Karl |
| Schlüssel, Landkarte | Tag 5 ab Frank | alle im Monopol, Mutter, Karl, Herr Becker, nach dem Schuppen Krankenschwester und Sefa |
| Kugelschreiber | Tag 5, von Anja bis Frank | alle im Monopol, Mutter, Karl, Herr Becker |
| Lampe | Tag 5 ab der Schublade | Mutter (kurz), Karl, Monopol, Herr Becker, nach dem Schuppen Krankenschwester und Sefa |
| Gummihandschuhe | Tag 5 ab der Spüle | Karl, Monopol, Herr Becker, nach dem Schuppen Krankenschwester und Sefa |
| Batterie | Tag 5, vom Kiosk bis zum Einsetzen | Karl, alle im Monopol, Herr Becker |
| Buttersäure | Tag 5, vom Schuppen zum Finale | Herr Becker, Karl, Krankenschwester, Sefa |
| Broschüre | von Spielbeginn bis zum Streit mit dem Vater am Abend von Tag 2 (siehe unten) | Mutter, Karl, Herr Hajem (Tag 1), Ralf (Tag 2), Vater (Tag 1 und Tag 2 abends) |

## Die Broschüre

- **Karsten hat sie im Original von Anfang an bei sich.** Im Datensegment von `XP01` steht das
  Inventar ab `DS:0x15fe` mit dem Startwert „ein Gegenstand, Nummer 19“. Nummer 19 ist die
  Broschüre. Keine Stelle im Programm fügt sie später hinzu: Alle 20 Aufrufe von `f_0c3f_095c`
  (Gegenstand hinzufügen) haben andere Nummern.
- **Er verliert sie im Streit mit dem Vater am Abend von Tag 2.** Bei „Schau mal hier! Das steht
  alles in der Broschüre, die ich aus der Schule mitgebracht habe.“ (317) läuft der Dialog-Code
  16, der sie aus dem Inventar nimmt (Wohnzimmer, Dialog 1, Segment 42).
- **Solange er sie hat, kann er sie lesen.** „Betrachte Broschüre“ öffnet ein Menü mit vier
  Kapiteln (g52–65).
- **Der Port beginnt wie das Original mit der Broschüre** (`START_ITEM` in
  `src/engine/engine.ts`; nachgelesen im Datensegment: `DS:0x15fe` = 1, `DS:0x1602` = 19).
  Gemessene Fenster stehen in [geben.md](geben.md).

## Die Stammtisch-Szene

- Sie ist eine **Rückblende am Abend von Tag 4**, mitten im Gespräch mit Mike. Karsten sagt:
  „Immer, wenn Mutti mich in seine Kneipe schickt …“ (376), der Dialog-Code 125 wechselt in den
  Stammtisch-Raum, danach geht das Gespräch weiter.
- Einen Besuch am Stammtisch, den der Spieler selbst auslöst, gibt es nicht.

## Auffälligkeiten im Port

So verhält sich der Port. Ob das Original sich genauso verhält, zeigt erst ein Vergleich in
DOSBox.

- **Monopol an Tag 4 abends:** Vor dem Gespräch mit Mike ist auch Tom ansprechbar und spielt sein
  Gespräch von Tag 3 noch einmal ab (Schritt 70–71).
- **Monopol an Tag 5:** Tom und Mike sind ansprechbar und spielen ihre alten Gespräche von Tag 3
  und Tag 4 noch einmal ab.
- **Krankenhaus nach dem Schuppen (Tag 5):** Der Ort ist wieder offen, und die Gespräche mit Sefa
  und der Krankenschwester aus Tag 4 laufen noch einmal (Schritt 100).
- **Herr Becker** ist ab Tag 3 durchgehend ansprechbar. Ob er dabei immer im Bild steht, hat das
  Skript nicht geprüft.
