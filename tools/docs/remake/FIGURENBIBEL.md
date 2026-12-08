# Figurenbibel – Dunkle Schatten

Grundlage für alle neuen Texte von Spiel+ ([SPIELPLUS.md](SPIELPLUS.md), Überblick in
[KONZEPT.md](KONZEPT.md)). Sie hält fest, was das Original über Figuren, Orte und Zeit sagt,
damit Erweiterungen nicht widersprechen und an vorhandene Fäden anknüpfen. Was Spiel+ dazu
festlegt, steht bei der Figur unter **Spiel+**; den Wortlaut haben die Textdateien in
[`tools/texte/`](../../texte/README.md).

## Lesehilfe

- Zahlen in Klammern sind der Index in der ersten Spalte von
  [`belege/dsroom.txt`](../belege/dsroom.txt) (Raumtexte), „g“ steht für den Index in
  [`belege/dialog.txt`](../belege/dialog.txt) (globale Texte). Es sind keine Zeilennummern. Beide
  Dateien sind ein fester Index der Texte des Originals. Bearbeitet werden die Texte in
  `tools/texte/`; dort findet man eine Stelle über ihren Wortlaut.
- **[Annahme]**: aus dem Zusammenhang erschlossen, nicht wörtlich belegt.
- **[offen]**: Das Original lässt die Frage unbeantwortet. Spiel+ darf entscheiden, trägt die
  Entscheidung aber hier ein.
- **Faden**: im Original angelegt, aber nicht aufgelöst. Hier setzt Spiel+ an.
- Zitate stehen in alter Rechtschreibung, wie im Original.

## Rahmen

### Zeit

- Sommerferien, fünf Tage: „Ferienluft“ (47), „erster Ferientag“ (786).
- Das Jugendzentrum wird am fünften Tag eingeweiht (42, 45).
- Jahr: 1994 [Annahme]. Belege sind die Zahlen „Ende 1993“ (g59), der Verfassungsschutzbericht 1993 (1693) und die Rechtslage mit „künftig“ (1689).
- Bezahlt wird in D-Mark: Nägel 12 Mark (818), Lokum 4 Mark (924), Fußball-Magazin „zwei fuffzig“ (1564).

### Ort

Eine deutsche Kleinstadt ohne Namen.

- **Spielorte:** Wohnung Wegener (Zimmer, Küche, Wohnzimmer), Stadtkarte, Ralfs Wohnung, Straße mit Jörgs Haus, Jugendzentrum in der alten Fabrikhalle, Laden von Herrn Hajem, Monopol (Kneipe und Treff), Schule mit Mauer, Werkstatt Strubick, Bogenstraße, Krankenhaus, Kiosk, Ruine am Waldrand, Schuppen im Wald, Stammtisch-Kneipe.
- **Erwähnt, aber nicht zu sehen:**
  - der FC und sein Sportplatz (478, 1415)
  - die Stadtbibliothek (1204)
  - die neue High-Tech-Fabrik (287, 965)
  - Luigis Pizzeria (312)
- **Die „alte Villa drüben im Park“** (1246) ist die Ruine. Karsten erzählt Herrn Becker dort von der Kiste, die er in der Ruine gefunden hat; Sefa nennt sie „das alte Haus“ (1526).

### Grundkonflikt und Lösung

- Karsten will mit Freunden das Jugendzentrum fertig bauen. Auf dem Weg trifft er auf Fremdenhass in drei Formen:
  - im Alltag: Vater, Stammtisch
  - auf der Straße: Frank, die Gang
  - in seiner schlimmsten Form: der Brandanschlag
- Gelöst wird im Spiel durch Reden, Mut und das Mitnehmen anderer, nie durch Gewalt: „Ohne Gewalt kommen wir garantiert weiter.“ (g12)

### Tagesablauf

Aus dem Lösungsweg [`tools/_walkthrough.mjs`](../../_walkthrough.mjs).

| Tag | Kern |
| --- | --- |
| 1 | Verschlafen, Werkzeugkasten, Nägel bei Herrn Hajem bestellt (12 Mark), Vater verweigert das Geld |
| 2 | Zettel der Mutter, Jörg hat Hausarrest, Ralfs Schlüssel, Geld von der Mutter, Frank randaliert im Laden, Nägel; Ralf und Sefa geben die Bohrmaschine; Streit der Eltern, die Mutter will zu Ellen |
| 3 | Jörg und der Schlag gegen Hakan, Ralfs Lichtorgel, Tom im Monopol, Herr Becker und die Mauer; abends der Brand in der Bogenstraße, Krankenhaus |
| 4 | Geschenke für Sefa, Jörgs Lehrstelle und die Froidenfoier-CD, die Gang im Monopol, Farbe von Strubick, Mauer übersprüht, Verstärker, Mike, Flugblätter aus der Ruine; abends Mike beim Vater |
| 5 | Mutter zurück, Franks Beichte und Karte, Schuppen, Buttersäure, Einweihung und Finale |

## Hauptfigur

### Karsten Wegener

**Fakten**

- Schüler, die Lehre steht nächstes Jahr an (963). Er will sich bei der neuen Fabrik bewerben (288) und hält sich für „technisch begabt“ (965).
- Morgenmuffel (357, 47).
- Hat sein Taschengeld für die CD von „Ace of Space“ ausgegeben (261). Über dem Bett hängt ein Poster seiner Lieblingsband (84).
- Der Werkzeugkasten gehört ihm selbst (1819). Seine Taschenlampe sucht er „seit Monaten“ (51).
- Fußballfan, geht wegen Sefa zum FC (478).
- Schwärmt für Annette (1832–1848).
- Klaus ernennt ihn zum „Außendienst-Besorger“ des Jugendzentrums (1977).
- Trägt von Spielbeginn an eine Broschüre über Ausländer in Deutschland bei sich, die er „aus der Schule mitgebracht“ hat (317, g52–65). Er gibt sie im Streit an Tag 2 dem Vater.

**Wesen**

- Hält Versprechen (1), gerät mit dem Vater aneinander, ist spontan, witzig und manchmal vorlaut.
- Lernt im Lauf des Spiels hinzusehen. Bei Herrn Hajem gibt er seine Angst zu (857, 894), im Monopol rüttelt er die anderen auf (1036).
- Meta-Humor: „der bescheuerte Schlüssel, der in jedem Computerspiel vorkommt“ (g46), „Diese Programmierer mal wieder!“ (g16–19).

**Sprache:** Jugendsprache von 1994, zum Beispiel „affengeil“ (535), „Kröten“ (20), „No sweat“ (796), „Ehrensache“ (339), „Machs besser“. Erwachsene siezt er, außer Ralf und Mike, die ihm das Du anbieten (469, 1063).

**Bögen:** Familie (Streit mit dem Vater, Gespräch mit Mike), Zivilcourage (Laden, Monopol, Buttersäure).

**Fäden**

- sein eigener Weg zur Lehre
- Annette
- die Mauer-Sprüche, die er sich selbst ausdenkt (1209). Das passiert außerhalb des Bildes.

**Spiel+:** Ein Jahr später fängt er im August 1995 seine Lehre in der neuen Fabrik an. Mit
Annette hat er nicht gesprochen.

## Familie Wegener

### Vater (Herr Wegener, „Vati“)

**Fakten**

- Lagerverwalter, im Lager „hab ich das Sagen“ (406, 414).
- Seine Arbeiter kommen aus Jugoslawien und der Türkei, dazu einige Frauen und ein Gabelstaplerfahrer (408, 410).
- Die Firma steckt in Schwierigkeiten: „Wir halten uns ja kaum über Wasser“ (187, 429).
- Abends Quiz oder Nachrichten im Fernsehsessel, außerdem der Stammtisch (252, 276, 194).
- Urlaub auf Mallorca (305–308), Pizza bei Luigi (312), der Tisch ist „Deutsche Eiche“ (455).

**Haltung**

- Spricht Stammtisch-Parolen nach (291–302).
- Mike bringt ihn ins Wanken (421–441). Danach: „Ich denke mal darüber nach.“ (448), „mit mir gehts eben auch schon mal durch“ (450). Er ruft die Mutter an (452).

**Konflikt**

- Findet, die Mutter verwöhne Karsten (189).
- Er schlägt Karsten nach dem Streit über die Broschüre. Das „* Klatsch! *“ (333) kommt aus seinem Sprecher-Slot (Wohnzimmer, Dialog 1, Segment 59).

**Fäden**

- die Angst um den Job hinter den Parolen
- ob er sich wirklich ändert (Tag 5)
- Im Original kommt die Ohrfeige nie wieder zur Sprache.

**Spiel+**

- Das Lager soll auf Computer umgestellt werden, gefragt wird er nicht. Er ist am längsten von allen im Lager.
- Am Abend mit Mike (Tag 4) spricht er die Ohrfeige mit einem knappen Satz an: „Die Hand ist mir ausgerutscht. Das hätte nicht passieren dürfen.“ Karsten kann verzeihen oder nicht. Ein eigener Erzählstrang wird daraus nicht.

### Mutter („Mutti“)

**Fakten**

- Gibt Karsten heimlich einen Vorschuss aufs Taschengeld, als Gegenleistung soll er das Auto waschen (164–165).
- Hinterlässt den Erbsensuppen-Zettel (g49) und die Gummihandschuhe vom Spülen (219).
- Ihre Schwester ist Tante Ellen (334). Nach dem Streit fährt sie zu ihr (190) und kommt an Tag 5 zurück (204–218).

**Haltung:** loyal und erschöpft. „Red bloß nicht so über deinen Vater.“ (160), „Hausesel“ (206). Sie steht zwischen Vater und Sohn.

**Faden:** ihre eigene Sicht auf die Ehe und die Tage bei Ellen; im Original nur angedeutet.

**Spiel+:** Bei Ellen wurde für sie gekocht. Der Vater hat sich am Telefon nicht entschuldigt, aber gefragt, wann er sie abholen soll. Beim nächsten Mal will sie nicht wegfahren, sondern es ihm ins Gesicht sagen.

## Freunde und Jugendzentrum

### Jörg

**Fakten**

- Spontan und hitzig. Er hat Hakan Hajem geschlagen, weil er „Özürdilerim“ für eine Beleidigung hielt, und bekam Hausarrest (648–660, 571).
- Lehrstelle bei Strubick, vermittelt über Mike, den Freund seiner Schwester (696–705).
- Hört harte Musik (777) und hat Franks Froidenfoier-CD ausgeliehen (728–758).
- „Ich mach zwar manchmal Witze über Türken, aber sowas...“ (716)

**Beziehungen**

- Seine Mutter ist Frau Tauber, also heißt er vermutlich Jörg Tauber [Annahme].
- Seine Schwester ist mit Mike zusammen (697–698).
- Biggi steht ihm nahe (669), ob sie seine Freundin ist, ist [offen].

**Faden:** Er entschuldigt sich nie bei Hakan, obwohl er sagt: „Jetzt steh ich aber blöd da!“ (660).

**Spiel+:** Drängt Karsten ihn, geht Jörg an Tag 3 in den Laden und entschuldigt sich bei Hakan.

### Frau Tauber

Jörgs Mutter, streng und freundlich (557–623). Im Original reagiert sie bei wiederholtem Klingeln schon in Stufen.

### Tom Hamacher

**Fakten**

- Eine Klasse über Karsten, hat eine Ehrenrunde gedreht (1181).
- Will aufs Gymnasium, die Eltern wollen eine Lehre (962–970).
- Nicole (969). Sein Bruder war in Herrn Beckers Klasse (1181).

**Faden:** Herr Becker bietet Hilfe an: „Wenn Du willst, kannst Du ihn ja in den nächsten Tagen mal mitbringen“ (1182). Das wird nie eingelöst.

**Spiel+:** Tom will Tierarzt werden; die Familie hat einen Hund. Abends geht sein Vater ans Telefon.

### Klaus

**Fakten**

- Leitet das Jugendzentrum, ist älter und „vom Jugendamt“ (1263). Die Jugendlichen bestimmen „das meiste“ mit.
- Neckt Karsten wegen Annette (1832ff.), murmelt über Vorurteile (1897).
- Ergreift im Finale das Mikrofon (2048, 2071–2088).

**Faden:** seine Arbeit zwischen den Jugendlichen, seinem Chef und den Stadträten (1269).

**Spiel+:** Sein Chef vom Amt hat drei Seiten Auflagen gemacht (Notausgang, Brandschutz, Lärm). Vor der Einweihung baut er eine Rampe für Ralfs Gruppe.

### Heike

**Fakten:** hilft im Jugendzentrum (806). Sie erzählt Karsten von Ralfs Besuch und davon, dass Frank nach ihm gefragt hat (1982–1995).

**Faden:** Sie hat kaum eine eigene Stimme. Das Original erwähnt Hilfe bei den Schulaufgaben für ausländische Schüler (2007).

**Spiel+:** Daraus wird ihr Thema. Sie will nach der Einweihung nachmittags Hausaufgabenhilfe anbieten.

### Bernd

Wollte einen Bohrer mitbringen, sein Vater hat es verboten (1895).

### Annette

Karstens Schwarm, kommt nur als Witz vor (1832–1848). Das Original schreibt „Anette“ (1832, 1836) und einmal „Annette“ (1844). Die Korrektur der Tippfehler (`public/assets/extras/fixes.json`) macht beim Anzeigen aus „Anette“ „Annette“, in allen Fassungen außer „Wie 1994“. Das gilt auch für die Gesprächstexte von Spiel+, die wie das Original „Anette“ schreiben. Die Tafeln des Epilogs laufen nicht durch die Korrektur; `rahmen.txt` schreibt dort deshalb gleich „Annette“. Diese Bibel schreibt „Annette“.

### Biggi

**Fakten:** Sängerin der Band „5-2-12“ und tritt bei der Einweihung auf (688–689, 2005). „Biggi for President!“ (2050)

**Faden:** Vor dem Finale hat sie keinen Auftritt.

## Erwachsene, die helfen

### Ralf

**Fakten**

- Früher Elektriker mit Meisterbrief und Motorradfahrer (469, 509).
- Vor drei Jahren verunglückte er auf nasser Straße, seitdem ist er querschnittsgelähmt und sitzt im Rollstuhl (499–502).
- Die alten Kumpels ließen ihn fallen. Sefa hielt zu ihm, als er „nur noch Schluß machen“ wollte (503). **Sensibel**, nur mit Bedacht aufgreifen.
- Macht eine Umschulung (505) und geht in eine Selbsthilfegruppe (528).
- An der Wand hängt das FAIRSTÄNDNIS-Plakat (511). Er wird als „Scheißkrüppel“ angepöbelt (515).
- Verliert an Tag 2 seinen Schlüsselbund, die Vermieterin ist im Urlaub (588, 599).
- Hat die Lichtorgel selbst gebaut (534). Den Verstärker repariert er außerhalb des Bildes (1987).

**Zu Sefa:** Ein Bruder von Sefa hat in dem Betrieb gelernt, in dem Ralf Jungmeister war (488).

**Haltung:** „Frust, Zoff und Alkohol - und schon geht was schief.“ (523), „Reden hilft schon viel.“ (532)

**Faden:** Karsten will die Selbsthilfegruppe im Jugendtreff zum Thema machen (531–532).

**Spiel+:** Die Umschulung ist zum Technischen Zeichner (Schaltpläne). Die Gruppe hat neun Leute, vier davon im Rollstuhl. Das Jugendzentrum hat zwei Stufen am Eingang; Klaus baut vor der Einweihung eine Rampe.

### Mike

**Fakten:** Streetworker beim Jugendamt (702–703), Freund von Jörgs Schwester. Vermittelt Jörgs Lehrstelle und moderiert das Gespräch mit dem Vater (355–454).

**Haltung:** neutraler Beobachter. „Wenns schwierig wird, muß eben ein Sündenbock her.“ (432), „Meinen Sie wirklich, ein Paß kann Menschen in zwei Kategorien teilen?“ (440)

**Schwache Stelle:** Auf die Kopftuch-Passage (446) antwortet er nur mit der „großen Familie“ (447).

**Spiel+:** Er macht den Job, um vor der Polizei da zu sein.

### Herr Becker

**Fakten**

- Karstens Lehrer, kommt auch in den Ferien immer wieder in die Schule (1184).
- Will die Sprüche an der Mauer weghaben (1188), seine Farbe ist vertrocknet (1203).
- Schenkt der Fabrik einen Verstärker aus dem Musikzimmer (1230, 1972).
- Seine Frau wartet mit dem Essen (1238, 1281).

**Haltung:** „Laß dich nie überreden, sondern nur überzeugen.“ (1277), „je einfacher die Parole, um so verdächtiger“ (1275)

**Fäden**

- die Bibliothek (1204)
- die Aufgabe fürs neue Schuljahr: „Nur blöde Sprüche, oder steckt mehr dahinter?“ (1236)
- Tom

**Spiel+:** Als Schüler stand er in Mathe auf fünf; ein Lehrer hat ihm unbezahlt geholfen.

### Herr Strubick

Besitzer der Autowerkstatt und Jörgs Lehrherr. Achtet auf Sondermüll (1323), schenkt die Sprühdosen (1353), hat einen Sohn auf Karstens Schule (1337).

### Anja

„Chefin“ vom Monopol (1169). Hält gegen die Gang (1051, 1055) und leiht Karsten den Kugelschreiber (1145).

**Spiel+:** Sie hat zweimal die Polizei gerufen, beide Male wegen Familienvätern.

## Familie Hajem und Familie Erer

### Herr Hajem

**Fakten**

- Führt den türkischen Laden.
- Kam Anfang der 60er mit seiner Frau nach Deutschland, die Söhne sind hier geboren (910).
- „Wenn ich nach Deutschland gekommen bin, dann wir nie hatten Angst.“ (908)
- Zeigt Frank nicht an, droht beim nächsten Mal aber mit der Polizei (860, 870).
- Bestellt die Nägel. In einer Variante schenkt er sie Karsten (885).
- Verkauft das Lokum für Sefa, Karsten besteht darauf zu bezahlen (920–924).
- „Bei uns, wir mögen Griechen nicht. Aber alle essen Oliven hier aus Griechenland - auch wir.“ (919)

**Sprache:** Im Original spricht er gebrochenes Deutsch. Spiel+ glättet es leicht: Er behält
Akzent, kurze Sätze und das Du gegenüber Karsten, aber es fehlen keine Verben und Artikel mehr
([SPIELPLUS.md](SPIELPLUS.md)).

**Fäden**

- „Können meine Söhne auch da kommen?“ (864)
- seine eigene Geschichte

**Spiel+:** Er stammt aus der Gegend von Trabzon. Er und seine Frau wollten zwei Jahre bleiben und sparen; dann kamen die Kinder, dann der Laden. Die Rückkehr nimmt er sich jedes Jahr vor.

### Hakan Hajem

**Fakten:** Sohn von Herrn Hajem. Jörg hat ihn geschlagen, obwohl Hakan sich entschuldigt hatte (912, 675). Ein Sohn von Herrn Hajem geht auf Karstens Schule (1547), ob das Hakan ist, ist [offen].

**Faden:** Er tritt nie auf.

**Spiel+:** Körperlich ist ihm nichts geblieben. Er fragt seinen Vater, was er falsch gemacht hat.

### Sefa Erer

**Fakten**

- Geboren 1965 in Deutschland (1394), also **Ende 20 und erwachsen**, kein Jugendlicher.
- Libero beim FC, „dufter Typ und immer gut drauf“ (478).
- Wohnt in der Bogenstraße 14 (483). Sein Vater hat das Haus gekauft und über dreißig Jahre im Hoch- und Tiefbau gearbeitet (1421–1422).
- Er ist der älteste Sohn (1571), ein Bruder hat bei Ralfs Firma gelernt (488).
- Mitspieler Rudi Schohmberg (1418).
- „Ich bin irgendwie beides!“ (1396). Sein Türkisch „is' nämlich nicht so sonderlich berühmt“ (1390).
- Schenkt Karsten seinen vergoldeten Anhänger aus der Türkei (1410, 1531).
- Wird beim Brand bewusstlos gerettet, Rauchvergiftung (1454, 1479).
- Die Familie ist im Urlaub (1506). Er kommt bei Ralf unter (1510).
- Verdächtigt die Leute aus der Ruine (1525–1530).

**Fäden**

- wie es für die Familie nach dem Brand weitergeht
- sein Auftritt bei der Einweihung, er sagt zu (1508)

**Spiel+:** Er ist Gas- und Wasserinstallateur, Geselle. Fußball spielt er nach Feierabend. Als Karsten ihn im Krankenhaus besucht, weiß die Familie noch nichts vom Brand. Ob sie in der Bogenstraße bleibt, entscheidet der Vater; Sefa will bleiben.

### Mehmed und Rudi Schohmberg

- Mehmed spielt Fußball und sagt „Özürdilerim“ (657).
- Rudi Schohmberg ist Sefas Mitspieler (1417–1419).

Beide sind nur erwähnt.

## Gegenspieler

### Frank Stauf

**Fakten**

- In Karstens Klasse. Zieht mit Rechtsradikalen herum, trinkt, hat Streit zu Hause (857).
- „Kein Vater und mit meiner Mutter komm ich überhaupt nicht klar“, alle nennen ihn „Prolo“ (1102).
- Randaliert im Laden (828–842).
- Besitzt die CD „Froidenfoier – Knüppelhart“ (744).
- Hat die Buttersäure aus der Schule geklaut (1113).

**Wandel**

- Jörg gibt ihm die CD zurück und richtet Karstens Satz aus: „Solange Leute solche Lieder singen, brennen bei uns die Häuser ab!“ (753, 1088–1092).
- Frank steigt aus (1094), fürchtet seine Ex-Kumpels (1131) und gibt Karsten den Schuppenschlüssel und die Karte.

**Faden:** Wie geht es mit ihm weiter? Karsten sagt: „bei uns hat jeder die Chance, noch mal ganz von vorne anzufangen“ (1164).

**Spiel+:** Die Gang hat ihn angesprochen, als ihn sonst keiner fragte. Seine Mutter arbeitet Schicht ab mittags und weiß nichts von der Gang. Zur Einweihung kommt er bis an die Tür; Karsten holt ihn herein. Er geht in Karstens Klasse und macht die Schule wie er im Sommer 1995 fertig.

### Die Gang in der Ruine

- Franks Ex-Kumpels, ohne Namen.
- Arbeitslos oder ohne Lehrstelle, gewalttätige Väter (1667–1676), Alkohol.
- Planen den Buttersäure-Anschlag (1628–1639).
- Beim Brand haben sie zugeschaut und gejohlt, gelegt haben sie ihn vermutlich nicht (1124).

### Franks Kumpels im Monopol

Pöbeln und ziehen den Schwanz ein, sobald sich der Raum wehrt (1004–1048).

### Der verstörte Zuschauer beim Brand

Murmelt: „Kein Feuer... Keine brennenden Menschen...“ (1466). Der Feuerwehrmann will ihn anzeigen (1467–1469).

**Faden:** Wer ist er, und gehört er zur Gang? [offen]

**Spiel+:** Er meldet sich später selbst und sagt im Prozeß aus. Wer er ist, bleibt offen.

### Der Stammtisch

- Drei Männer als Silhouetten, die Parolen wiederholen (1767–1770).
- Der zweite Sprecher heißt „Karl“ (1769).
- Das Original belegt nicht, ob er der Kiosk-Karl ist. In Spiel+ ist er es ([SPIELPLUS.md](SPIELPLUS.md)); er nickt zu den Parolen.

## Nebenfiguren

- **Karl:** Kioskbesitzer. Verkauft das Magazin und die Batterie und gibt den gefundenen Schlüsselbund weiter. Spricht vom „Türkenhaus“ und zeigt gleich danach Mitgefühl (1568–1575). Sein Freund ist Erich. **Spiel+:** Er ist auch der Karl vom Stammtisch, und das macht ihn zur zwiespältigsten Figur des Spiels. Er ist kein Bösewicht, aber einer, der mitläuft.
- **Erich:** „bei der Kriminalpolizei oder so“ (1587). Ermittelt zum Brand und glaubt, die Täter seien „wahrscheinlich nicht hier aus der Stadt“ (1601).
- **Feuerwehrmann (Brand):** ohne Namen, will die johlenden Zuschauer anzeigen (1469). In Spiel+ hat er Sefa mit einem Kollegen aus dem Flur geholt und kennt ihn vom Sportplatz.
- **Krankenschwester:** ohne Namen (1474–1493). In Spiel+ ist sie seit zwanzig Jahren im Beruf.
- **Bürgermeister:** nur erwähnt, hinterlässt einen Scheck (2002).
- **Nur erwähnt:** Luigi, Tante Ellen, Nicole, Hakans Brüder, Sefas Bruder, Strubicks Sohn, Jörgs Schwester.

## Beziehungsnetz

| Von | Zu | Beziehung |
| --- | --- | --- |
| Karsten | Jörg, Tom, Klaus, Heike | Freunde |
| Karsten | Frank | Klassenkameraden, Gegner, am Ende Verbündete |
| Karsten | Ralf | über den Schlüsselbund, dann Freundschaft |
| Ralf | Sefa | enge Freunde |
| Mike | Jörgs Schwester | Paar |
| Mike | Vater | Vermittler |
| Herr Hajem | Hakan | Vater und Sohn |
| Jörg | Hakan | Schlag ohne Entschuldigung |
| Herr Becker | Karsten, Tom | Lehrer (Tom über seinen Bruder) |
| Strubick | Jörg | Lehrherr und Lehrling |
| Karl | Erich | Freunde |

## Ton und Regeln für neue Texte

- **Rechtschreibung:** alte Rechtschreibung (daß, muß, bißchen), wie im Original.
- **Jugendsprache:** wie 1994, keine heutigen Wörter.
- **Anrede:** Karsten siezt Erwachsene, außer Ralf und Mike.
- **Zeichensatz:** nur Zeichen aus dem Font des Originals. Es fehlen typografische Anführungszeichen, Gedankenstrich und €. Gerade Anführungszeichen `"` und `-` nehmen.
- **Länge:** Seiten mit 1–3 Zeilen, Zeilen so kurz wie im Original (Umbruch und Kürzen: [`tools/texte/README.md`](../../texte/README.md)).
- **Gegenspieler:** dürfen hässlich reden, wenn die Szene es braucht. Dann bekommen sie im Spiel immer eine Antwort.
- **Humor:** Karstens Selbstironie und Meta-Witze sind erwünscht, Witze über Opfer nie.
- **Neue Entscheidungen** zu [offen]-Punkten werden hier eingetragen, bevor Texte dazu entstehen.

## Ein Jahr später

Der Epilog von Spiel+ erzählt den Sommer 1995 (`tools/texte/rahmen.txt`). Was vom Spielverlauf
abhängt, steht in Klammern.

- **Sefa:** spielt weiter Libero beim FC. Das Haus ist repariert und wieder bewohnt, der Prozeß läuft noch. Einer der Zuschauer vom Brand hat sich selbst gemeldet und ausgesagt. (Hat Karsten ihn nach dem Bleiben gefragt: Der Vater wollte verkaufen; Sefa hat Wasser und Heizung selbst gemacht.)
- **Frank:** hat die Schule knapp zu Ende gemacht und fängt im August 1995 eine Lehre an, Mike hat nachgeholfen; die alten Kumpels warteten manchmal vor der Schule. (Hat Karsten nach seiner Mutter gefragt: Er hat es ihr an einem Sonntag gesagt, zwischen zwei Schichten.)
- **Ralf:** Umschulung abgeschlossen, zeichnet Schaltpläne für einen Betrieb zwei Städte weiter, fährt nicht mehr Motorrad. (Ist die Gruppe eingeladen: Sie trifft sich jeden zweiten Donnerstag im Jugendzentrum.)
- **Tom:** Lehre (nach Karstens Anruf: Gymnasium, Mathe auf vier).
- **Jörg:** erstes Lehrjahr bei Strubick hinter sich. **Hakan:** spielt in der Jugend vom FC (nach Jörgs Entschuldigung: kommt in die Werkstatt).
- **Herr Hajem:** führt den Laden weiter, die Söhne kommen ins Jugendzentrum. (Je nach Gesprächen: Frank legt ihm zwanzig Mark auf die Theke; drei Wochen bei Trabzon.)
- **Die Eltern:** Die Mutter ist geblieben und fährt einmal im Monat zu Tante Ellen. Der Vater sitzt noch am Stammtisch, redet aber weniger. (Je nach Antwort auf die Ohrfeige: Karsten wäscht samstags den Wagen, oder sie steht noch zwischen Vater und Sohn.)
- **Karsten:** Lehre in der neuen Fabrik ab August 1995; mit Annette hat er nicht gesprochen. (Hat er den Vater nach der Angst um den Job gefragt: Der Vater hat die Bewerbung zweimal gelesen.)
