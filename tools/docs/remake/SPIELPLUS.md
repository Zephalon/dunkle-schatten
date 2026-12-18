# Spiel+

Spiel+ ist die inhaltliche Erweiterung des Remakes. Es baut aus, was das Original von 1994
anlegt: Figuren, offene Fäden, Interaktionen. Eine neue Geschichte erfindet es nicht. Die
Handlung bleibt 1994.

Spiel+ läuft in der Fassung „Erweitert“. In „Original“ und „Wie 1994“ ist es aus, und der Inhalt
des Originals läuft unverändert. Die Fassung wird am Einstieg gewählt und gilt für das laufende
Spiel; die Ebenen des Remakes und ihre Schalter beschreibt [KONZEPT.md](KONZEPT.md).
Originaldaten und Raum-Module bleiben in jeder Fassung unberührt.

- Tatsachen über Figuren und Welt: [FIGURENBIBEL.md](FIGURENBIBEL.md). Neue Texte entstehen nur
  auf dieser Grundlage.
- Format der Textdateien und Ablauf beim Schreiben: [tools/texte/README.md](../../texte/README.md).
- Wer wann erreichbar ist und was Karsten dann bei sich hat:
  [belege/erreichbarkeit.md](../belege/erreichbarkeit.md) und [belege/geben.md](../belege/geben.md).

Zahlen in Klammern sind der Index in Spalte 1 von [belege/dsroom.txt](../belege/dsroom.txt),
Zahlen mit „g“ der Index in Spalte 1 von [belege/dialog.txt](../belege/dialog.txt).

## Überblick

Was Spiel+ dem Original hinzufügt, gezählt von `npm run check:texts`:

| Was | Umfang |
| --- | --- |
| Neue Stufen an Dingen, Standardsätzen und Gegenständen | 435 Stufen an 318 Stellen |
| Gegenstand zeigen oder geben | 49 Reaktionen bei neun Figuren |
| Gegenstand an einer Figur benutzen | 10 Reaktionen bei vier Figuren |
| Nachfragen in Gesprächen | 56 neue Antworten in 14 Räumen |
| Szenen | 11 |
| Herrn Hajems Deutsch | 54 Seiten des Originals geglättet |
| Epilog | 8 Tafeln mit 19 Fassungen |
| Notizbuch | 58 Aufgaben mit je einer Notiz und einem Hinweis |

## Befund

Was das Original nicht hat. Die Zahlen je Raum stehen in
[tools/texte/UEBERSICHT.md](../../texte/UEBERSICHT.md), erzeugt von `npm run texts:export`.

### Gespräche

- Alle Gespräche zusammen haben 42 Auswahlpunkte: 10 mit zwei Antworten, 30 mit drei, 2 mit vier.
  Jede Auswahl zählt einmal, auch wenn mehrere Zeilen zu ihr führen.
- 1.822 Gesprächsschritte haben genau einen Nachfolger.
- Antworten, die nach Gebrauch verschwinden, kennt die Engine schon (`ONCE_ONLY` in
  [`src/engine/dialog.ts`](../../../src/engine/dialog.ts)). Darauf bauen die Nachfragen auf.

### Dinge und Gegenstände

- Das Spiel hat 83 Dinge zum Anklicken, Ausgänge nicht mitgezählt. Ohne eigenen Text sind beim
  Betrachten 12, beim Benutzen 32, beim Nehmen 30. Dann antwortet das Spiel mit einem der
  Standardsätze (g0–15), etwa „Das nutzt nichts.“ (g7).
- „Sprich mit“ hat bei 79 Dingen keinen Text. Das ist gewollt: Figuren haben eigene Handler.
- Gibt Karsten einer Figur einen Gegenstand, kommt fast immer die allgemeine Absage
  ([belege/geben.md](../belege/geben.md)).
- Eskalation kennt das Original nur vereinzelt und in zwei Stufen: die geschlossene Werkstatt
  (14, 15) und Frau Tauber (568, 581).

### Offene Fäden

Alle mit Belegen in der [Figurenbibel](FIGURENBIBEL.md):

- Tom und Herr Becker
- Jörg und Hakan
- Ralfs Selbsthilfegruppe und der Jugendtreff
- Herrn Hajems Söhne im Zentrum
- Biggi vor dem Finale
- die Mutter bei Tante Ellen
- die Ohrfeige des Vaters
- der verstörte Zuschauer beim Brand
- Sefa und seine Familie nach dem Brand
- Franks Neuanfang

### Sensible Stellen

- Herrn Hajems „Gastarbeiterdeutsch“.
- Frauenfiguren ohne eigene Rolle: Mutter, Heike, Annette, Biggi.
- Die schwach beantwortete Kopftuch-Passage (446–447).
- Die Fakten stammen von 1993/94: Broschüre (g53–65), Verfassungsschutzbericht 1993 (1693),
  Rechtslage mit „künftig“ (1689). Sie ordnet die Einordnung ein, nicht Spiel+
  ([KONZEPT.md](KONZEPT.md)).

### Spielablauf

- Fünf Tage, linear. Der Lösungsweg des Remakes ([`tools/_walkthrough.mjs`](../../_walkthrough.mjs))
  hat 101 Schritte.
- Nur drei Entscheidungen sind echt, und keine hat Folgen: ehrlich sein bei Herrn Hajem,
  standhaft bleiben im Monopol, Frank versprechen, ruhig zu bleiben.
- Reibungen: Laufwege hin und zurück, eine versteckte Bedingung an der Spüle, Orte, die zu
  bestimmten Zeiten geschlossen sind, ohne dass es sichtbar ist, ein Labyrinth aus 30 Räumen.
- Am Ende steht der Hinweis auf das Preisausschreiben (2053–2055), das längst abgelaufen ist.

## Leitlinien

1. **Das Original bleibt jederzeit abrufbar.** Spiel+ legt sich über die Daten und verändert
   sie nicht.
2. **Ausbauen statt erfinden.** Jede Erweiterung hängt an einer Stelle, die in der Figurenbibel
   belegt ist. Neue Tatsachen über Figuren stehen dort, bevor Texte darauf bauen.
3. **Die Handlung bleibt 1994.** Keine Handys, keine Euro. Alte Rechtschreibung, Ton des
   Originals.
4. **Keine Fakten erfinden.** Neue Spieltexte nennen keine Zahlen oder Rechtsangaben über
   Deutschland, die das Original nicht nennt. Wissen von heute gehört in die Einordnung
   ([KONZEPT.md](KONZEPT.md)).
5. **Original-Texte werden ergänzt, nicht ersetzt.** Einzige Ausnahme: Herrn Hajems Deutsch.
6. **Figuren statt Parolen.** Eine Figur sagt, was sie selbst erlebt und will. Ein Satz, der wie
   eine Parole klingt, fliegt raus.
7. **Nur, was das Bild zeigt.** Texte an Dingen beschreiben nichts, was im Bild nicht zu sehen ist.
8. **Keine neuen Sackgassen.** Das Ende bleibt dasselbe. Wer Nachfragen und Nebenstränge
   auslässt, spielt das Original.

Für jeden Text gelten diese Fragen:

- Könnte Karsten das 1994 so sagen?
- Erfährt der Spieler etwas Neues über eine Figur oder den Ort?
- Widerspricht es der Figurenbibel?
- Ist es kürzer möglich?
- Bei Gegenspielern: Bekommt die Hässlichkeit im Spiel eine Antwort?

Ton, Anrede und Zeichensatz stehen in der Figurenbibel unter „Ton und Regeln für neue Texte“.

## Textarten

Die Kürzel stehen auch in [tools/texte/README.md](../../texte/README.md).

| Nr. | Textart | Wo im Spiel | Datei |
| --- | --- | --- | --- |
| T1 | Varianten für Betrachten, Benutzen, Nehmen | an Dingen | Raumdateien |
| T2 | Pools für die Standardsätze | überall | `global.txt` |
| T3 | Gegenstand zeigen oder geben | an Figuren | Raumdateien, Abschnitt „Gegenstände zeigen“ |
| T4 | Kommentare je Tag | an Dingen | Raumdateien, Blöcke mit Tag oder Bedingung |
| T5 | Nachfragen | in Gesprächen | Raumdateien, unter der Auswahl |
| T6 | Nebenstränge und Szenen | in Gesprächen | Raumdateien |
| T7 | Herrn Hajems geglättetes Deutsch | Laden | `08-laden.txt` |
| T8 | Epilog | im Rahmen | `rahmen.txt` |
| T9 | Notizbuch und Hinweise | im Rahmen | `rahmen.txt` |

Einordnung, Glossar und Inhaltshinweis gehören nicht zu Spiel+, sondern zu den Optionen und zur
Basis ([KONZEPT.md](KONZEPT.md), Belege in [FAKTEN-EINORDNUNG.md](FAKTEN-EINORDNUNG.md)). Das
Glossar hat 22 Einträge.

## Texte an Dingen

### Varianten und Eskalation (T1)

Jede Stelle aus Ding und Verb kann eine Liste von Stufen mit einem Modus bekommen. Dasselbe gilt
für Gegenstand an Figur, für Einzeltexte der Räume und für die Standardsätze.

| Modus | Verhalten |
| --- | --- |
| `escalate` | Stufe für Stufe; die letzte bleibt. Standard. |
| `cycle` | Die Stufen der Reihe nach, danach von vorn. |
| `random` | Zufällig, aber nie zweimal hintereinander dieselbe. |
| `perDay` (Zusatz) | Der Zähler beginnt an jedem Spieltag neu. |

Stufe 1 ist der Text des Originals, wo es einen gibt. Muster der Eskalation:

| Stufe | Ton | Regel |
| --- | --- | --- |
| 1 | sachlich | der Originaltext |
| 2 | genervt oder amüsiert | nimmt Bezug auf Stufe 1 |
| 3 | Witz, Erinnerung oder Meta-Kommentar | höchstens ein Meta-Witz je Raum |
| letzte, nur an Rätselstellen | Hinweis | sagt, wo es weitergeht, nicht wie |

Beispiel Kühlschrank, Benutze (`02-kueche.txt`):

1. „Der bleibt zu!“ (239, Original)
2. „Immer noch zu. Ich hab keinen Hunger. Behaupte ich jedenfalls.“
3. „Wer dreimal reinguckt, muß auch einkaufen gehen. Nee, danke.“

Jeder Text soll etwas über Karsten, seine Familie oder die Stadt verraten. Ein Text, der nur
„geht nicht“ sagt, ist verschenkt.

- Die Dinge der Räume haben für Betrachte, Benutze und Nimm ein bis drei neue Stufen, nur
  Karstens Stimme; Ausnahmen stehen unter [Ausgelassene Stellen](#ausgelassene-stellen). Wo das
  Original keinen Text hat, ist die erste neue Zeile Stufe 1.
- In Karstens Wohnung haben auch wiederholbare Einzeltexte Stufen: im Zimmer das Bett am Tag
  (`perDay`) und die leere Schublade, in der Küche drei Absagen Karstens (Wohnzimmer am Tag,
  Treppe, schlafender Vater).
- **Hinweis-Stufen:** Schublade (Betrachte), Werkzeugkasten (Benutze) und Vater (Betrachte, Tag 1
  und 2) in der Wohnung; das Glas im Schuppen, Nimm: „Mutti faßt beim Spülen auch nicht alles
  mit bloßen Fingern an.“ Sie entschärfen versteckte Bedingungen ohne Hilfemenü.
- **Ton je Ort:** Im Brand-Raum sind die Stufen ernst („Laß den Quatsch, Karsten.“). In Ruine
  und Schuppen steht Abscheu statt Witz. Bei Ralf ist der Rollstuhl nie Pointe.
- **Gegenstände im Inventar:** 18 Gegenstände haben für Betrachte ein oder zwei neue Stufen in
  `global.txt`, wo das Original nur einen Satz hat. Ohne neue Stufen bleiben Zettel und Broschüre
  (das Original liest sie vor), die Holzkiste und der Kugelschreiber, der nur einen Schritt lang
  im Inventar liegt. Die Taschenlampe ohne Batterie hat eine Hinweis-Stufe.

#### Rückschau

Für heutige Spieler wirkt 1994 schon fremd. Einige Stufen nutzen das, ohne die Zeit zu verlassen:
Karsten denkt über die Zukunft nach und liegt komisch daneben oder unheimlich richtig („Ein
Telefon ohne Schnur, das man überallhin mitnimmt? Dann hätte man ja nie mehr Ruhe.“). Dazu kommt
Technik von damals als Alltag (Bandsalat und Bleistift, die Mikrowelle bei Jörg).

- Karsten vermutet, er weiß nichts. Er nennt keine Geräte, Firmen oder Jahre aus der Zukunft.
- Höchstens zwei Rückschauen je Raum, vier unter den Gegenständen im Inventar. Heute stehen sie
  im Zimmer (Poster, Schreibtisch), im Wohnzimmer (Telefon, Fernseher), im Inventar (Verstärker,
  Batterie, Landkarte) und am Kiosk (Karl, Geld).
- Keine Rückschau dort, wo der Ton ernst ist (siehe Ton je Ort, dazu Krankenhaus, Buttersäure,
  Holzkiste, Broschüre).

### Standardsätze (T2)

Die Standardsätze sind Pools im Modus `random`; der Originalsatz bleibt im Pool. In `global.txt`
sind das `[Standard 0]` bis `[Standard 16]` mit je zwei bis sechs neuen Sätzen. Der größte Pool
hängt an „Sprich mit“ auf Dinge (`[Standard 3]`, g2 „Ich glaub, das wird 'n ziemlich ödes
Gespräch.“), weil Spieler das gern ausprobieren. `[Standard 19]` bis `[Standard 33]` sind
Reaktionen auf einzelne Gegenstände und keine Pools.

### Gegenstand zeigen oder geben (T3)

- 49 Reaktionen auf „Gib `<Gegenstand>` an `<Figur>`“: Karl 16, Mutter 10, Herr Becker 8, Anja 5,
  je 2 bei Krankenschwester, Sefa, Vater, Ralf und Herrn Hajem.
- Grundlage ist [belege/geben.md](../belege/geben.md) (`node tools/reach_give.mjs`): welche Paare
  auf dem Lösungsweg möglich sind und was das Original dort sagt. Ein neuer Text erscheint nur,
  wo sonst die allgemeine Absage käme.
- **Der Gegenstand bleibt bei Karsten.** „Geben“ ist hier ein Zeigen; niemand nimmt etwas an.
- **„Benutze `<Gegenstand>` mit `<Figur>`“:** 10 Reaktionen bei Karl, der Mutter, Herrn Becker
  und Anja (je zwei oder drei), Blöcke unter „Benutzen mit Figuren“ in den Raumdateien. Erhoben mit
  `node tools/reach_give.mjs --verb=useWith` ([belege/geben.md](../belege/geben.md)); sonst kommt die
  Absage `[Standard 12]`, an der Lampe die eigenen Sätze des Originals. Für die meisten Paare gibt es
  schon einen Text zu „Gib“. Damit Spieler nicht zweimal dasselbe hören, tut Karsten hier etwas *an*
  der Person (ansprühen, bezahlen, nach dem Weg fragen); wo kein solcher Dreh paßt, bleibt die Absage.
  Ohne Text bleiben die Leute im Monopol außer Anja (ein Sprecher-Platz für Tom, Frank und Mike), das
  Krankenhaus, Vater, Ralf und Herr Hajem sowie Paare, die nur einen Schritt lang möglich sind.
- **„Benutze `<Gegenstand>` mit `<Ding>`“:** 37 Reaktionen an Dingen in Zimmer (12), Küche (7),
  Wohnzimmer (7), Straße (4), an der Mauer (3) und am Kiosk (4), Blöcke unter „Benutzen mit Dingen“ in
  den Raumdateien, einige je Tag (Zettel am Kühlschrank an Tag 2, 3–4 und 5). Erhoben mit
  `node tools/reach_give.mjs --things`; sonst kommt der Pool `[Standard 8]`. Ein Text steht nur bei
  einem Paar, das etwas über Karsten, die Familie oder die Stadt sagen kann; Buttersäure bleibt
  ohne, Holzkiste und Broschüre bekommen nur ernste Sätze. Die Lampe antwortet an jedem Ding selbst.
- **„Benutze `<Gegenstand>` mit `<Gegenstand>`“:** 13 Reaktionen in `global.txt` unter „Gegenstände
  miteinander“, je Paar ein Block für beide Reihenfolgen. Von 54 Paaren, die Karsten zugleich bei sich
  hat (`node tools/reach_give.mjs --items`), bekommen nur die einen Text, die etwas erzählen; die
  übrigen behalten den Pool `[Standard 8]`.
- **Drei Sorten:** Die Figur sagt etwas Eigenes (Bohrmaschine an die Mutter, Tag 2: „Wo hast Du
  die denn her?“). Karsten winkt mit Grund ab (Geld an Karl: „Nee, die Kohle ist verplant. Dafür
  gibt's jetzt keine Comics.“). Oder ein kurzer Wortwechsel (Schlüsselanhänger bei Mutter und
  Anja).
- **Karl** sieht fast jeden Gegenstand, weil der Kiosk fast immer erreichbar ist. Das passt zu
  einem Kioskbesitzer.
- **Die Broschüre** zeigt vor dem Streit, wie jeder zu dem Thema steht: Die Mutter warnt vor dem
  Vater, der Vater guckt lieber sein Quiz, Karl winkt ab, Ralf und Herr Hajem nehmen sie ernst.
  Karsten hat sie wie im Original von Spielbeginn bis zum Streit am Abend von Tag 2.

### Kommentare je Tag (T4)

Blöcke mit Tag oder Bedingung gelten an diesem Tag statt des Blocks ohne; die Originalzeile
entfällt dann. Den Vorrang mehrerer Blöcke regelt [tools/texte/README.md](../../texte/README.md),
„Eigene Blöcke“. Sie stehen in Karstens Wohnung:

- **Zimmer:** Spiegel an Tag 2 bis 5 als Bilanz des Vortags, dazu Spiegel und Fenster am Abend
  von Tag 3.
- **Küche:** Tag 2 (Erbsensuppe, die Mutter geladen), Tag 3 und 4 (die Mutter ist weg: Tisch,
  Spüle, Herd, Kühlschrank), Tag 5 (die Mutter ist zurück).
- **Wohnzimmer:** der Vater an Tag 2, Sessel und Fernseher an Tag 3 und 4.

An Tag 3 und 4 merkt Karsten an Spüle, Tisch, Herd und Kühlschrank, was die Mutter sonst trägt;
an Tag 5 sagt sie selbst „Hausesel“.

## Nachfragen (T5)

Eine Nachfrage ist eine zusätzliche Antwort an einem Auswahlpunkt. Sie verschwindet nach
Gebrauch und führt an denselben Punkt zurück. Wo das Original keine Auswahl hat, entsteht eine
neue; Karsten setzt das Gespräch dann mit einer Antwort `?>` wie im Original fort.

| Figur | Wo | Nachfragen | Merker |
| --- | --- | --- | --- |
| Vater | Wohnzimmer, Gespräch 1 (Abend von Tag 2) | Ärger in der Firma? · Angst um den Job? · „Zahlen lügen nicht“ (Karsten verliert) | `vater-angst` |
| Mutter | Küche, Gespräch 23 (Tag 5) | Wie wars bei Tante Ellen? · Was hat Vati am Telefon gesagt? · Warum zurückgekommen? | `mutter-gefragt` |
| Herr Hajem | Laden, Gespräch 6 (Tag 4) | Warum hergekommen? · Wollten Sie mal zurück? · Wie gehts Hakan? (zwei Fassungen) | `hajem-geschichte`, `hakan-gefragt` |
| Sefa | Bogenstraße, Gespräch 0 (Tag 2) | Bist Du im Verein der Türke? · Was machst Du beruflich? | `sefa-beruf` |
| Sefa | Krankenhaus, Gespräch 3 (Tag 4) | Angst, zurückzugehen? · Weiß die Familie Bescheid? · Bleibt ihr in der Bogenstraße? | `sefa-bleibt` |
| Frank | Monopol, Gespräch 10 (Tag 5) | Wie reingeraten? · Weiß deine Mutter davon? · Und Hajem? | `frank-mutter`, `frank-hajem` |
| Ralf | Gespräch 1 (Tag 3) | Was für eine Umschulung? · Kommt doch alle zur Einweihung! | `gruppe-eingeladen` |
| Jörg | Gespräch 0 (Tag 3), Gespräch 1 (Tag 4) | Hast Du dich entschuldigt? · Woher hat der Stauf so was? | `joerg-hakan` |
| Tom | Monopol, Gespräch 0 (Tag 3) | Was willst Du mal werden? · Ich frag den Becker und ruf dich an. | `tom-versprochen` |
| Mike | Monopol, Gespräch 8 (Tag 4) | Warum machst Du den Job? | |
| Anja | Monopol, Gespräche 5 und 6 | Hast Du keine Angst vor denen? | |
| Herr Becker | Schule, Gespräche 4 und 9 | Warum Lehrer geworden? · Und wenn die wieder sprühen? | |
| Klaus | Jugendzentrum, Gespräch 5 (Tag 2) | Macht dir das Amt Ärger? | |
| Klaus | Jugendzentrum, Gespräch 8 (Tag 3) | Die Lichtorgel hat er selbst gebaut. · Der bringt seine ganze Gruppe mit. (nur mit `gruppe-eingeladen`) | |
| Heike | Jugendzentrum, Gespräch 15 (Tag 5) | Was läuft nach der Einweihung? · Kommt Ralfs Gruppe? (nur mit `gruppe-eingeladen`) | |
| Feuerwehrmann | Brand, Gespräch 0 | Haben Sie den Sefa selbst rausgeholt? | |
| Krankenschwester | Krankenhaus, Gespräch 0 | Haben Sie so was öfter? | |
| Karl | Kiosk, Gespräch 11 (Tag 5, vor Erich) | Sie sitzen doch auch am Stammtisch? | `karl-stammtisch` |

Regeln:

- Eine Nachfrage hat zwei bis sechs Textseiten. Länger wird sie nur, wenn sie einen Nebenstrang
  trägt.
- Jede Antwort einer Figur bringt etwas Neues oder etwas, das ihrem Bild widerspricht.
- Keine Belehrung. Neue Texte zeigen lieber, als zu erklären.
- Karsten darf sich irren. Dann widerspricht ihm jemand, wie Sefa bei „Ich hätte dich jetzt echt
  nie für 'nen Türken gehalten“ (1389), oder der Vater beim Argument mit den Zahlen.
- Eine Auswahl fasst höchstens vier Antworten, die des Originals mitgezählt.
- Neue Tatsachen über Figuren aus den Nachfragen (Sefas Beruf, Herrn Hajems Herkunft, Toms
  Berufswunsch …) stehen in der Figurenbibel.

## Herrn Hajems Deutsch (T7)

Herr Hajem behält einen hörbaren Akzent und einfachen Satzbau, verliert aber das
Klischee-„Gastarbeiterdeutsch“. Das betrifft 54 Seiten in vier Gesprächen des Ladens
(`npm run texts:changes` listet jede).

- **Korrigiert:** fehlende Artikel und Verben, falsche Verbstellung, Infinitiv statt gebeugter
  Form. Beispiele aus `08-laden.txt`:
  - „Gute Tag, Karsten.“ / „Kann ich wie helfen?“ → „Guten Tag, Karsten.“ / „Wie kann ich helfen?“
  - „Ah, ich weiß! Mein Sohn erzählen!“ → „Ah, ich weiß! Mein Sohn hat erzählt!“
  - „Wenn ich nach Deutschland gekommen bin, dann wir nie hatten Angst.“ (908) → „Als ich nach
    Deutschland gekommen bin, hatten wir nie Angst.“
- **Behalten:** das Du gegenüber Karsten, kurze Sätze, Wortwahl und Inhalt, Eigenheiten wie
  „Neegel?“, „Füünfzeeen?“ und „Sin' große Nägel!“.
- Auch seine neuen Texte (Nachfragen, Reaktionen auf Gegenstände) sprechen geglättet.

Die Figurenbibel hält die Entscheidung bei Herrn Hajem fest; die Einordnungstafel zur
„Gastarbeiter“-Generation bleibt ([KONZEPT.md](KONZEPT.md)).

## Nebenstränge (T6)

Jeder Nebenstrang ist freiwillig, kommt ohne neue Grafik aus und besteht aus wenigen kurzen
Stationen. Wer ihn auslässt, verpasst nur Text und eine Fassung im Epilog. Figuren ohne Grafik
(Hakan, Biggi, Tom bei Herrn Becker) treten nicht auf; von ihnen wird erzählt.

| Strang | Stationen | Merker |
| --- | --- | --- |
| Tom und Herr Becker | Tom erzählt im Monopol (Tag 3), Karsten verspricht anzurufen → Herr Becker bietet Hilfe an (Schule, 1182, Original) → Anruf am Telefon in drei Fassungen (`tom-anruf` an Tag 3, `tom-anruf-abend` am Abend des Brands, `tom-anruf-spaet` an Tag 4) → Szene `becker-tom`: Herr Becker erzählt an Tag 4, dass Tom da war, wenn der Anruf an Tag 3 kam | `tom-versprochen`, `tom-angerufen`, `tom-spaet`, `tom-bei-becker` |
| Jörg und Hakan | Nachfrage bei Jörg (Tag 3, nach „Bockmist“, 660) → Herr Hajem erzählt an Tag 4, dass Jörg da war, sonst dass Hakan noch wartet → Epilog | `joerg-hakan` |
| Ralfs Gruppe | Einladung bei Ralf (Tag 3, nach „im Jugendtreff mal drüber sprechen“, 531) → Karsten sagt es Klaus (Tag 3) → Heike erzählt an Tag 5 von der Rampe → die Gruppe im Finale → Epilog | `gruppe-eingeladen` |
| Karl | Nachfrage beim Batteriekauf (Tag 5); Erich hakt nach | `karl-stammtisch` |
| Die Ohrfeige | Szene `ohrfeige` am Ende des Abends mit Mike (Tag 4), zwei Antworten → Epilog | `ohrfeige-angenommen`, `ohrfeige-offen` |

Anmerkungen:

- **Karl** ist in Spiel+ auch der Karl vom Stammtisch (Figurenbibel). Karsten kennt den
  Stammtisch selbst: Er holt den Vater dort zum Abendessen ab (376) und hat Karl daneben sitzen
  sehen. Das hält er Karls Mitgefühl für Sefa (1573) entgegen. Kein Bekehrungsgespräch: Karl wird
  nachdenklich, mehr nicht.
- **Die Ohrfeige** spricht der Vater knapp an, ohne das Wort „Entschuldigung“. Beide Antworten
  Karstens sind richtig; der Epilog greift sie auf.
- **Das Telefon** ist das Werkzeug für erzählte Stränge. Man hört nur Karstens Seite, wie bei
  den Anrufen im Original.

## Szenen

Eine Szene ist ein neues Gespräch mit eigenem Namen. Sie hängt an Gesprächen ihres Raums: statt
eines Gesprächs, davor oder dahinter. An einem Gespräch können mehrere Szenen hängen: Von denen,
die statt seiner kommen, gilt die erste fällige; die davor und dahinter laufen alle, in der
Reihenfolge von `scenes.ts`. Wann sie fällig ist, sagt die Szene selbst (Tage und Bedingung);
wo sie hängt, steht in [`src/engine/plus/scenes.ts`](../../../src/engine/plus/scenes.ts).

| Szene | Raum | Hängt | Fällig |
| --- | --- | --- | --- |
| `tom-anruf-abend` | Wohnzimmer | statt der Gespräche 5 bis 7 („Keinen Schimmer, wen ich jetzt anrufen könnte.“, 343) | Tag 3, wenn Tom wartet abends auf den Anruf |
| `tom-anruf` | Wohnzimmer | wie oben | Tag 3, wenn Tom wartet auf den Anruf |
| `tom-anruf-spaet` | Wohnzimmer | wie oben | Tag 4, wenn Tom wartet auf den Anruf |
| `ohrfeige` | Wohnzimmer | hinter Gespräch 14 (der Abend mit Mike, nach „Gute Nacht, Mike.“) | Tag 4 |
| `becker-tom` | Schule | hinter dem ersten der Gespräche 4, 9 und 11 | Tag 4, wenn Herr Becker kann von Tom erzählen |
| `finale-sefa`, `finale-frank` | Finale (F1) | vor Gespräch 6 (der Jubel nach Klaus' Rede) | Tag 5 |
| `finale-ralf` oder `finale-gruppe` | Finale (F1) | vor Gespräch 6 | Tag 5, je nachdem, ob Ralfs Gruppe eingeladen ist |
| `finale-hakan` oder `finale-hakan-joerg` | Finale (F1) | vor Gespräch 6 | Tag 5, je nachdem, ob Jörg bei Hakan war |

Im Finale sprechen Stimmen aus der Menge, wie im Original; neue Figuren zeigt das Bild nicht. Die
Szenen hängen vor Gespräch 6, weil dessen letzte Seite an den nächsten Raum übergibt.

`becker-tom` hängt hinter Gesprächen, weil Herr Becker nur bei bestimmten Gesprächsthemen im Hof
steht (`BECKER_IN_YARD` in [`src/engine/rooms/schule.ts`](../../../src/engine/rooms/schule.ts)).
Ein Block an „Sprich mit“ käme nie.

Eine neue Szene braucht ihren Eintrag in `scenes.ts`; `npm run check` meldet Szenen ohne
Eintrag und Einträge ohne Szene.

## Texte im Rahmen

Beide stehen in [`tools/texte/rahmen.txt`](../../texte/rahmen.txt) und werden nach
`public/assets/plus/frame.json` gebaut. Die Engine liefert `notebook` (Notiz und Hinweise der
fälligen Aufgabe) und `epilogue()` (je Tafel die Fassung dieses Spiels);
[`src/ui/Notebook.tsx`](../../../src/ui/Notebook.tsx) zeigt beides als Tafeln im Rahmen. Sie
unterbrechen das Spiel nie.

### Epilog „Ein Jahr später“ (T8)

- Acht Tafeln: Sefa, Frank, Ralf, Tom, Jörg und Hakan, Herr Hajem, die Eltern, Karsten. Nach
  Abspann und Schlussbild zeigt das Spielbild sie Seite für Seite in der Spielschrift
  (`EpilogueScreen`), danach lädt die Seite neu. Bis dahin und solange das Spiel zu Ende ist,
  lassen sie sich im Fenster „Ein Jahr später“ (Tafel „Mehr“) nachlesen. Abspann und Schlussbild
  des Originals bleiben unverändert.
- Erzählt wird der Sommer 1995: nüchtern, kurz, im Präsens. Kein Blick in die Gegenwart; der
  gehört in die Einordnung.
- Jede Tafel hat eine Fassung ohne Bedingung und bis zu drei gefärbte. Es gilt die erste
  gefärbte Fassung, deren Bedingung zutrifft, sonst die ohne
  (`epilogueFor` in [`src/engine/plus/tasks.ts`](../../../src/engine/plus/tasks.ts)).
- **Kein Happy End auf Bestellung.** Frank bleibt offen: Er hat die Lehre angefangen, aber die
  alten Kumpels stehen vor dem Betrieb.
- **Die Fassung ohne Merker ist nie eine Strafe.** Sie ist nur knapper.

| Tafel | Gefärbt durch |
| --- | --- |
| Sefa | `sefa-bleibt` |
| Frank | `frank-mutter` |
| Ralf | `gruppe-eingeladen` |
| Tom | `tom-angerufen` |
| Jörg und Hakan | `joerg-hakan` |
| Herr Hajem | `frank-hajem` und `hajem-geschichte` zusammen, oder jeder allein |
| Die Eltern | `ohrfeige-angenommen` oder `ohrfeige-offen` |
| Karsten | `vater-angst` |

Was der Epilog über 1995 festlegt, steht in der Figurenbibel unter „Ein Jahr später“.

### Notizbuch und Hinweise (T9)

- 58 Aufgaben in der Reihenfolge des Lösungswegs, je eine Notiz Karstens und ein Hinweis. Eine
  Aufgabe ist ein Schritt des Wegs.
- **Die Notiz** sagt in Karstens Worten, was zuletzt war und was er vorhat. **Der Hinweis** sagt
  neutral, was zu tun ist. Beide nennen nur, was Karsten an dieser Stelle schon weiß: Was ein
  Schritt bringt, steht erst in der Notiz der nächsten Aufgabe.
- Beispiel: `[Aufgabe mutter-spuele / Tag 5]` mit der Notiz „Da steht das Glas. Das faß ich nicht
  mit bloßen Händen an. Mutti hat Gummihandschuhe.“ und dem Hinweis „Nach Hause gehen und in der
  Küche mit der Mutter sprechen.“ Danach `[Aufgabe handschuhe / Tag 5]`: „Mutti steht nicht mehr
  an der Spüle. Da liegen ihre Handschuhe.“ / „Noch einmal in die Küche gehen und die Spüle
  betrachten.“
- Hinweise sprechen vom Spiel, nicht von der Mechanik.
- Wann eine Aufgabe erledigt ist, sagt [`src/engine/plus/tasks.ts`](../../../src/engine/plus/tasks.ts)
  als Blick auf den Zustand des Spiels (Gegenstand im Inventar, Ort auf der Karte, Raum, Zähler
  der Gespräche). Die
  Engine hält die Nummer der fälligen Aufgabe und rückt sie vor, solange das Spiel ruht. Eine
  Aufgabe eines vergangenen Tages gilt als erledigt.
- Die Tafel „Notizbuch“ steht mit Spiel+ im Rahmen, bis das Spiel endet. Sie zeigt die Notiz der
  fälligen Aufgabe und deckt mit dem Knopf „Was soll ich tun?“ ihren Hinweis auf. Ein
  aufgedeckter Hinweis gehört zum Spiel: Die Plätze der Hülle sichern ihn mit (`Slot.hints` in
  [`src/ui/savegame.ts`](../../../src/ui/savegame.ts)), ein neues Spiel beginnt mit verdeckten Hinweisen.
- Eine neue Aufgabe braucht in `tasks.ts` ihren Eintrag an derselben Stelle der Reihenfolge und
  am selben Tag; sonst meldet es `npm run check`.

## Formale Regeln

Gemessen am Original und geprüft von `npm run check:texts` (`LIMITS` in
[`tools/_texts.mjs`](../../_texts.mjs)):

| Regel | Wert |
| --- | --- |
| Zeichen | nur die der Spielschrift: ASCII, Umlaute, ß, Akzente. Es fehlen typografische Anführungszeichen, Gedankenstrich und €; gerade Anführungszeichen `"` und `-` nehmen. |
| Zeilenlänge | Umbruch bei 36 Zeichen, wo es geht, höchstens 40 und 312 Pixel |
| Zeilen je Textseite | höchstens 3 |
| Antworten je Auswahl | höchstens 4, je eine Zeile bis 40 Zeichen und 310 Pixel |
| Texte im Rahmen | Notiz 120, Hinweis 160, Absatz des Epilogs 180 Zeichen; der Rahmen bricht selbst um |

Zeilen bricht niemand von Hand um; das erledigt das Werkzeug und meldet, was nicht passt.
Dazu aus der Figurenbibel: alte Rechtschreibung, Jugendsprache von 1994, „Du“ groß wie im
Original, Geräuschwörter in Sternen (`* Grins! *`).

## Bedingungen und Merker

`! name` setzt einen Merker, wenn die Zeile darüber gesprochen oder gewählt wird. `wenn …`
beschreibt in Worten, wann ein Text gilt. Jede Bedingung braucht ihren Eintrag in
[`src/engine/plus/conditions.ts`](../../../src/engine/plus/conditions.ts); eine Bedingung ohne
Eintrag gilt nie, und `npm run check` meldet sie. `npm run texts:changes` listet jede Bedingung
mit ihren Stellen.

| Bedingung | Gilt, wenn | Steht in |
| --- | --- | --- |
| es ist Abend | der Abend des Brands an Tag 3 hat begonnen (DS:0x270e, gesetzt von `f_1586_06b1`) | `01-zimmer.txt` |
| Jörg war bei Hakan | `joerg-hakan` | `08-laden.txt`, `26-f1.txt`, `rahmen.txt` |
| Jörg war nicht bei Hakan | nicht `joerg-hakan` | `08-laden.txt`, `26-f1.txt` |
| Ralfs Gruppe ist eingeladen | `gruppe-eingeladen` | `24-jz-2.txt`, `25-jz-3.txt`, `26-f1.txt`, `rahmen.txt` |
| Ralfs Gruppe ist nicht eingeladen | nicht `gruppe-eingeladen` | `26-f1.txt` |
| Tom wartet abends auf den Anruf | wie „Tom wartet auf den Anruf“, und der Abend des Brands hat begonnen | `03-wohnzimmer.txt` |
| Karsten hat den Vater nach der Angst gefragt | `vater-angst` | `rahmen.txt` |
| Tom wartet auf den Anruf | `tom-versprochen`, nicht `tom-angerufen`, und Herr Becker hat Hilfe angeboten (DS:0x271b ≥ 2) | `03-wohnzimmer.txt` |
| Herr Becker kann von Tom erzählen | `tom-angerufen`, nicht `tom-spaet`, nicht `tom-bei-becker` | `10-schule.txt` |
| Tom ist angerufen | `tom-angerufen` | `rahmen.txt` |
| Sefa wurde nach dem Bleiben gefragt | `sefa-bleibt` | `rahmen.txt` |
| Frank wurde nach seiner Mutter gefragt | `frank-mutter` | `rahmen.txt` |
| Frank wurde nach Herrn Hajem gefragt | `frank-hajem` | `rahmen.txt` |
| Herr Hajem hat von sich erzählt | `hajem-geschichte` | `rahmen.txt` |
| Frank wurde gefragt und Herr Hajem hat erzählt | `frank-hajem` und `hajem-geschichte` | `rahmen.txt` |
| Karsten hat die Ohrfeige verziehen | `ohrfeige-angenommen` | `rahmen.txt` |
| Karsten hat die Ohrfeige nicht verziehen | `ohrfeige-offen` | `rahmen.txt` |
| Karsten weiß vom Lager-Computer | `lager-computer` (Nachfrage beim Vater am Abend von Tag 2) | `03-wohnzimmer.txt` |

Vier Merker setzen die Texte, ohne dass eine Bedingung sie liest: `mutter-gefragt`,
`hakan-gefragt`, `sefa-beruf`, `karl-stammtisch`. Sie halten fest, was Karsten
gefragt hat.

## Ausgelassene Stellen

Stellen, die keinen neuen Text bekommen, mit Grund.

| Stelle | Grund |
| --- | --- |
| Zimmer: Schublade / Benutze | wird im Spiel immer zu Öffne oder Schließe (Klasse 4, `f_1586_0620`); ein Text erschiene nie |
| Zimmer: Werkzeugkasten / Nimm (`Text 3`), `Text 0`, `Text 2`, `Text 4` bis `Text 7` | einmalige Abläufe: Aufwachen, Fund, Einschlafen |
| Zimmer: Bett und Spiegel „jeder Abend“ | Frei im Zimmer ist Karsten abends nur an Tag 3; an Tag 1, 2 und 4 schläft er beim Betreten ein. Die Tagesbilanz steht deshalb am Spiegel am Morgen danach, dazu Tag 3 abends. |
| Wohnzimmer: Telefon (`Text 5` bis `Text 7`) | keine Stufen; an Tag 3 und 4 kommt statt der Absage die Szene `tom-anruf`, wenn sie fällig ist |
| Wohnzimmer: Vater an Tag 4 | Die Szene mit Mike läuft von selbst; Karsten kann den Vater dann nicht anklicken. |
| Sprich mit an Dingen | kein Text je Ding, dafür der Pool `[Standard 3]`. Ausnahme: Spiegel, der im Original einen Text hat. |
| Küche: `Text 6`, `Text 22`, `Text 24` | einmalige Abläufe |
| Küche: `Text 21` | Story-Schritt 6 (DS:0x2725) wird nie gesetzt, auch im Original nicht |
| Küche: `Text 18`, `Text 19` | kein Aufruf im Code, auch im Original nicht ([belege/gespraeche.md](../belege/gespraeche.md)). `Text 12` ist dagegen eine der Zufallsantworten der Mutter und erreichbar. |
| Küche: `Text 15`, `Text 16` | Zustand 5 der Wohnzimmertür (DS:0x2716) wird nie gesetzt, auch im Original nicht |
| Stellen mit eigenem Ablauf des Raums: Kalender / Betrachte, Klingel / Benutze (Bogenstraße), Traktor / Betrachte, Kiste / Nimm, „Sprich mit“ an Figuren | Der Raum antwortet selbst; ein Text käme nie. |
| Einzeltexte der Räume (`[Text n]`) außerhalb der Wohnung, auch die 43 der Karte | Ob und wann sie sich wiederholen, steht im Code der Raum-Module; viele haben im Original schon zwei Fassungen. |
| Jugendzentrum, Stammtisch, Finale, Labyrinth | keine Dinge zum Anklicken |
| Wald | Nur die Tür hat einen Betrachte-Text; ihre übrigen Verben laufen über den Raum. |
| Frank im Monopol / Gib | Der Raum antwortet auf jeden Gegenstand selbst. |
| Herr Becker / Gib Holzkiste | löst im Original das Gespräch über die Kiste aus |
| Tom, Mike und Gäste im Monopol / Gib | Tom und Mike stehen an Tag 5 nur durch eine Auffälligkeit des Ports da ([belege/erreichbarkeit.md](../belege/erreichbarkeit.md)); Gäste haben keine Stimme. |
| Jörg in seinem Zimmer / Gib | von der Erhebung in `belege/geben.md` nicht erfasst (Zugang über die Klingel) |
| `global.txt`: `[Standard 19]` bis `[Standard 33]` | Reaktionen auf einzelne Gegenstände, keine Standardsätze |
| Frank: „Und was machst Du jetzt?“ | Das fragt Karsten im Original schon („Und was jetzt?“); dafür die Frage nach Herrn Hajem. |
| Herr Hajem, Tag 1 und 2 | Tag 1 ist ein Kauf ohne Anlass für Fragen, an Tag 2 steht Frank im Raum. Seine Geschichte kommt an Tag 4, wo er selbst davon anfängt. |
| Telefon: Ralf anrufen | Die Einladung steht als Nachfrage im Gespräch an Tag 3; ein zweiter Weg hätte dieselbe Wirkung. Besuchen kann Karsten Ralf danach nicht mehr. |
| Erich: eigene Nachfrage | Seine Auswahl ist mit Karls Nachfrage voll (vier Antworten). |
| Herr Becker: „War Tom bei Ihnen?“ | Seine Auswahlpunkte handeln von der Gang; er erzählt es von sich aus (`becker-tom`). |
| Klaus und Heike: längere Auftritts-Gespräche | Im Jugendzentrum gibt es keine Dinge; Klaus und Heike sprechen nur beim Betreten. Je eine Nachfrage, die Standard-Gespräche bleiben. |

## Technische Umsetzung

### Daten

`npm run texts:build` vergleicht die Textdateien in `tools/texte/` mit den Spieldaten und legt
nur den Unterschied nach `public/assets/plus/`. Segmente und Streams haben das Format von
`public/assets/extracted/`.

| Datei | Inhalt | Geladen |
| --- | --- | --- |
| `index.json` | woher jede Datei stammt, alle Bedingungen (`when`), Merker (`flags`), Szenen und Aufgaben | ja |
| `replies/<raum>.json` | Stufen je Stelle (Ding und Verb, Gegenstand an Ding, Einzeltext, Standardsatz) mit Modus; `original` sagt, wo der Text der ersten Stufe liegt | ja |
| `dialogs/<raum>.json` | `blocks`: neue Segmente hinter denen eines Gesprächs und geänderte Folgelisten (`next`); `scenes`: die Szenen des Raums | ja |
| `texts.json` | je Raum die Seiten des Originals, die anders lauten (Herr Hajem), mit Platz und Wortlaut des Originals zur Kontrolle | ja |
| `frame.json` | Epilog und Aufgaben des Notizbuchs | ja |
| `tables.json` | geänderte Texte außerhalb der Räume (`spiel.txt`) und geänderte Namen | nein |

### Laden und Schalter

- [`src/engine/plus/load.ts`](../../../src/engine/plus/load.ts) liest `public/assets/plus/` beim
  Start (`src/ui/Game.tsx`). Fehlt eine Datei eines Raums, ist das kein Fehler.
- [`src/engine/plus/patch.ts`](../../../src/engine/plus/patch.ts) arbeitet `texts.json` und die
  `blocks` in Kopien der Gesprächsblöcke ein. Die extrahierten Daten bleiben unverändert.
- `applySettings()` in `src/ui/settings.ts` setzt `Engine.plus` nur, solange Spiel+ wirkt; sonst
  ist es `null`, und die Engine tut, was sie immer tat.

### Wo die Engine fragt

Es gibt keinen Haken je Raum. Die Engine fragt Spiel+ an drei Stellen; die Raum-Module bleiben
unberührt.

1. **Ein Ding antwortet auf ein Verb** (Standard-Handler in `src/engine/globals.ts`):
   `Engine.variedReply()` spielt eine fällige neue Stufe; sonst liefert `replyStream()` den Text
   des Originals, mit den Seiten, die `texts.json` ändert.
2. **Ein Gegenstand geht an eine Figur, ein Ding oder einen anderen Gegenstand** (Standard-Handler
   für Gib und Benutze mit in `src/engine/globals.ts`):
   `Engine.variedWith()` spielt die Reaktion statt der allgemeinen Absage. Zwei Gegenstände des
   Inventars sucht es unter den geteilten Texten (`global.txt`), in beiden Reihenfolgen; die Lampe
   hat eigene Handler und kommt dort nie an.
3. **Ein Gespräch beginnt** (`segmentsOf()` und `findDialog()` in `src/engine/engine.ts`): erst
   eine fällige Stufe des Einzeltexts, Standardsatzes oder Gegenstandstexts, dann der geänderte
   Block mit Nachfragen, dann die Szene, die statt des Gesprächs oder dahinter fällig ist.

[`src/engine/plus/variants.ts`](../../../src/engine/plus/variants.ts) wählt die Stufe:
`entryFor()` den Block, der gilt (mit Bedingung vor ohne, dann weniger Tage vor mehr, dann der
zuerst stehende), `nextStage()` die Stufe nach dem Modus.

### Zustand

`PlusState` in `variants.ts`: Zähler je Stelle, ein eigener Zufallsgenerator, die gesetzten
Merker und die fällige Aufgabe. Er belegt keine Adresse des Originals, liegt neben
`src/engine/memory.ts` und wird mit dem Spielstand gespeichert (`capture()`, `loadGame()`). Der
eigene Zufallsgenerator lässt dem Spiel die Zahlen, die es ohne Spiel+ ziehen würde.

### Grenzen

- Höchstens vier Antworten je Auswahlpunkt.
- Neue Segmente tragen keine Event-Codes des Originals (`op 3`).
- Ein Merker hängt an einer neuen Zeile, nie an einer Antwort des Originals.
- Die Engine fragt Stufen nur für Betrachte, Benutze, Nimm, Sprich mit und für Gegenstände mit
  Gib und Benutze; Gegenstände im Inventar beim Betrachten und miteinander bei Benutze.

### Prüfen

- `npm run check:texts` prüft die Textdateien: Zeichen, Längen, volle Auswahlen, das Gerüst des
  Originals, Dinge, Verben, Gegenstände, Sprecher, Modi und Tage, die Schlüssel von
  `extras/fixes.json`, den Stand von `public/assets/plus/` und das Werkzeug selbst.
- `npm run check` prüft die Stufenwahl, dass jede Stufe an einer Stelle steht, die die Engine
  fragt, dass jede Bedingung, jede Szene und jede Aufgabe ihren Eintrag hat, und Notizbuch und
  Epilog im Spiel.
- `npm run check:story` spielt den Lösungsweg in jeder Fassung, in „Erweitert“ mit Nachfragen
  und Szenen, und prüft an 18 Stellen, welche Aufgabe fällig ist.

## Entscheidungen

- **Spiel+ hängt an der Fassung.** „Erweitert“ hat es, „Original“ und „Wie 1994“ nicht. Die
  Fassung gilt für das laufende Spiel, weil Merker und Zähler zum Spielstand gehören; jede
  Fassung hat eigene Spielstände ([KONZEPT.md](KONZEPT.md)).
- **Herrn Hajems Deutsch wird geglättet**, weil das Klischee die Figur kleiner macht, als das
  Original sie zeichnet. Akzent und Du bleiben, damit er hörbar er selbst bleibt.
- **Karl vom Kiosk ist der Karl vom Stammtisch.** Das macht ihn zur zwiespältigsten Figur: einer,
  der mitläuft, kein Bösewicht. Steht in der Figurenbibel.
- **Die Ohrfeige kommt als Szene am Abend mit Mike.** Der Vater ist an Tag 5 nie zu Hause. Das
  Format der Nachfragen kann weder einen Satz, den der Vater von sich aus sagt, noch zwei
  Antworten, die sich ausschließen.
- **Erzählen statt zeigen**, wo Grafik fehlt: Hakan, Biggi und Toms Besuch bei Herrn Becker
  kommen nur im Gespräch vor. Das Telefon trägt dafür den Tom-Strang.
- **Der Epilog spielt im Sommer 1995.** Ein Jahr Abstand reicht für Folgen, ohne in die Gegenwart
  zu greifen.
- **58 Aufgaben, ein Hinweis je Aufgabe.** Der Lösungsweg hat 101 Schritte. Eine Aufgabe ist
  ein Schritt, der etwas ändert (ein Gespräch, ein Gegenstand, ein Ort), damit Notiz und Hinweis
  nie mehr verraten als diesen einen Schritt. Drei Stufen je Aufgabe (Andeutung, Ort, Lösung)
  waren beim Spielen zu ungenau: Die ersten beiden halfen selten, die dritte nahm mehrere
  Schritte vorweg.
- **Kein Merker „ehrlich beim ersten Mal“.** Er hinge an einer Antwort des Originals, und dort
  nimmt das Format keinen Merker an. Herrn Hajems Tafel färben stattdessen `hajem-geschichte`
  und `frank-hajem`; wer beides erspielt, bekommt eine eigene Fassung.
- **Kleinigkeiten an Dingen gelten als gedeckt.** Details, die die Figurenbibel nicht nennt, aber
  keiner Figur eine neue Geschichte geben, brauchen keinen Eintrag dort.
- **Tagesblöcke ersetzen das Original an ihrem Tag**, damit dasselbe Ding nach einem Ereignis
  anders klingt und nicht erst den alten Satz wiederholt.
- **Die Broschüre liegt von Anfang an im Inventar**, wie im Original (`START_ITEM` in
  `src/engine/engine.ts`). Sie ist der Gegenstand, an dem jede Figur vor dem Streit Haltung zeigt.
- **Zahlen über Figuren sind erlaubt, über Deutschland nicht.** Ralfs Gruppe hat neun Leute, die
  Krankenschwester ist zwanzig Jahre im Beruf; Statistiken und Rechtslage bleiben in der
  Einordnung.

## Nicht umgesetzt

Geplant oder angelegt, aber nicht im Spiel:

- **Neue Räume.** Ausblick: eine Stadtbibliothek (Herr Becker kündigt sie an, 1204; Karsten
  denkt sich dort seine Sprüche für die Mauer aus, 1205–1209) und Sportplatz mit Vereinsheim
  des FC (Fußball als Leitmotiv, ein Ort für Jörgs Entschuldigung). Beide brauchen Pixel-Art in
  der Original-Palette (320×128, Ebenen, Hotspots, Wegenetz) und Markierungen auf der Stadtkarte.
- **Spielhilfen jenseits von Notizbuch und Hinweisen:** Kapitelwahl, Stadtkarte mit offenen und
  geschlossenen Orten, Franks Karte als Einblendung im Labyrinth, die Batterie vorher kaufen. Nichts
  davon steht in `src/`.
- **Herr Hajem im Finale.** Sefa, Ralf, Hakan und Frank haben dort ihre Zeilen; Herr Hajem kommt
  nur im Epilog vor.
- **Biggi vor dem Finale:** kein Auftritt, kein Text.
- **Kommentare je Tag außerhalb der Wohnung** (Laden an Tag 4, Ralfs Plakat). Ralfs Wohnung ist
  nach dem Gespräch an Tag 3 nicht mehr erreichbar.
- **Blöcke mit anderen Verben:** `Öffne` und `Schließe` fragt die Engine bei Dingen, die sich
  öffnen lassen (Klasse 4, `variedAct` in den Standard-Handlern `f_1586_0364` und `f_1586_0438`);
  im Spiel ist das nur die Schublade in Karstens Zimmer. Karsten sagt dann etwas zu dem, was er
  getan hat; das Original bleibt dort stumm. Türen bleiben stumm, weil Karsten sie im Gehen
  öffnet. `Gehe durch`, `Gehe zu` und `Klingle bei` führen aus dem Raum oder in ein Gespräch,
  ein Kommentar hielte nur auf; `Drücke` kommt im Spiel nicht vor. Dort fragt die Engine nicht,
  und `npm run check` meldet solche Blöcke.
- **`tables.json`:** Änderungen in `spiel.txt` (Verben, Namen, Intro, Menü, Abspann) baut das
  Werkzeug, `load.ts` liest die Datei nicht. Sie ist leer.
- **Entscheidungen mit Folgen im Spiel:** Merker färben nur den Epilog; der Spielverlauf bleibt
  derselbe.

## Bekannte Lücken

- **Die Tafeln des Epilogs gehen nicht durch die Korrektur der Tippfehler**
  (`public/assets/extras/fixes.json`). `rahmen.txt` schreibt deshalb gleich „Annette“.
- **Wiederholte Gespräche bringen ihre Nachfragen wieder.** Spielt ein Raum ein Gespräch noch
  einmal ab (Monopol und Krankenhaus an Tag 5, unten), stehen auch dessen Nachfragen wieder zur
  Auswahl.
- **Das Notizbuch folgt einem Weg.** Lampe und Handschuhe fragt es erst im Schuppen ab; wer sie
  vorher holt, sieht diese Aufgaben nie. Wer an Tag 2 erst zur Mutter geht, liest weiter die
  Notiz zum Schlüsselbund, bis der zurückgegeben ist.
- **Frank spricht in den Dateien als „Tom:“.** Im Monopol teilen sich Tom, Frank und Mike einen
  Sprecher-Platz; im Spiel stimmen Name und Farbe.
- **`[Standard 13]`** („Ohne Gewalt kommen wir garantiert weiter.“, g12) hat einen Pool, aber im
  Port keinen Aufruf.
- **Monopol und Krankenhaus an Tag 5:** Tom und Mike sowie Sefa spielen dort ihre alten Gespräche
  noch einmal ab. Ob das Original das auch tut, ist nicht geprüft
  ([belege/erreichbarkeit.md](../belege/erreichbarkeit.md)); Tom und Mike bekommen dort deshalb
  keine Reaktionen auf Gegenstände.
