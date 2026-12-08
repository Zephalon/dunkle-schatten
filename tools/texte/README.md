# Die Texte des Spiels

Hier liegen alle Texte des Spiels als Textdateien: zum Lesen, zum Ändern und zum Ergänzen.
**Was** Spiel+ hinzufügt und warum, steht in [SPIELPLUS.md](../docs/remake/SPIELPLUS.md); die
Tatsachen über Figuren und Welt in der [Figurenbibel](../docs/remake/FIGURENBIBEL.md); wer wann
erreichbar ist in [belege/erreichbarkeit.md](../docs/belege/erreichbarkeit.md). Hier steht nur
das **Wie**.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `NN-raum.txt` | ein Raum: Dinge, Einzeltexte, Gespräche |
| `global.txt` | Standardsätze und die Texte zu den Gegenständen im Inventar |
| `spiel.txt` | Texte außerhalb der Räume: Verben, Namen, Intro, Menü, Abspann |
| `rahmen.txt` | Texte außerhalb des Spielbilds, nur Spiel+: Epilog und Notizbuch mit Hinweisen (kein Abzug des Originals) |
| [`UEBERSICHT.md`](UEBERSICHT.md) | Lücken und Auswahlpunkte je Raum, gezählt im Original (erzeugt von `npm run texts:export`) |
| `sprecher.json` | Namen für Sprecher, die das Spiel nicht benennt |

Jede Datei beginnt als Abzug des Originals. Wer schreibt, ändert nur diese Dateien und
`sprecher.json`; neue Tatsachen über Figuren kommen in die Figurenbibel.

Die Spieldaten in `public/assets/extracted/` bleiben, wie das Original sie liefert. Das Werkzeug
vergleicht die Dateien damit und legt nur den Unterschied nach `public/assets/plus/`; er gilt
mit Spiel+, also in der Fassung „Erweitert“. `git diff` einer Datei zeigt, was gegenüber dem
Original anders ist.

| Befehl | Wirkung |
| --- | --- |
| `npm run check:texts` | prüft alle Dateien, meldet Fehler mit Datei und Zeile. Ist `public/assets/plus/` älter als die Quellen, steht das als Hinweis da; `-- --gebaut` macht daraus einen Fehler |
| `npm run texts:changes` | listet jeden Text des Originals, der in den Dateien anders lautet, und jede Bedingung mit ihren Stellen |
| `npm run texts:build` | übersetzt nach `public/assets/plus/` |
| `npm run texts:export` | legt fehlende Dateien neu aus dem Original an, erneuert die Übersicht |

## Ablauf

1. **Stellen finden.** `UEBERSICHT.md` zählt die Lücken je Raum, die Raumdateien zeigen sie an
   ihrem Platz (`# kein eigener Text`). Eine Stelle, die bewusst keinen Text bekommt, steht mit
   Grund unter [Ausgelassene Stellen](../docs/remake/SPIELPLUS.md#ausgelassene-stellen).
2. **Schreiben**, im Format unten. Jeden Text gegen die Figurenbibel und die Fragen unter
   [Leitlinien](../docs/remake/SPIELPLUS.md#leitlinien) halten.
3. **Prüfen:** `npm run check:texts` läuft ohne Fehler, und `npm run texts:changes` zeigt nur
   gewollte Änderungen am Original.
4. **Bauen und spielen:** `npm run texts:build`, dann `npm run check`. Im Spiel
   (`npm run dev`) mit `?room=N` direkt in den Raum gehen, Gegenstände mit `?items=…` vorher ins
   Inventar legen; Spiel+ gilt dabei, solange die Fassung „Erweitert“ eingestellt ist
   (`?preset=standard`).
5. **Figurenbibel nachführen:** Neue Tatsachen über Figuren dort eintragen, etwa einen Beruf oder
   eine Herkunft.

## Format

Eine Datei besteht aus Blöcken. Ein Block beginnt mit einer Kopfzeile in eckigen Klammern, deren
Angaben ` / ` trennt. Zeilen mit `#` und Leerzeilen zählen nicht. Die Beispiele unten stammen
aus den Dateien.

**Eine Zeile ist eine Textseite.** Die Zeilen der Seite bricht das Werkzeug um. Ist eine Seite zu
lang, wird sie gekürzt oder mit `+` auf zwei verteilt.

| Zeichen | Bedeutung |
| --- | --- |
| `= Text` | eine Seite des Originals an ihrem Platz |
| `3 Name: Text`, `3 ? Text` | Zeile 3 eines Gesprächs des Originals |
| `- Text` | neue Stufe an einem Ding oder Einzeltext |
| `+ Text` | eine weitere Seite desselben Sprechers |
| `Name: Text` | in neuem Text: jemand spricht; die Namen stehen im Kopf der Datei unter „Sprecher“ |
| `? Text` | eine neue Antwort zur Auswahl |
| `?> Text` | die Antwort, mit der es wie im Original weitergeht |
| `! name` | setzt einen Merker an der Zeile davor |
| `~ Tag 5 / wenn …` | die Nachfrage darüber gilt nur dann |
| `--` | Ende einer Auswahl in einer Szene |

### Originaltext ändern

Die Zeile überschreiben. Das gilt für `=`-Zeilen, für die nummerierten Zeilen der Gespräche und
für alles in `spiel.txt`.

```text
[Gespräch 0]
0 Karsten: Tach, Herr Hajem!
1 Herr Hajem: Guten Tag, Karsten.
  + Wie kann ich helfen?
```

Im Original lauten die beiden Seiten von Zeile 1 „Gute Tag, Karsten.“ und „Kann ich wie helfen?“
(`08-laden.txt`).

- **Das Gerüst des Originals bleibt:** jeder Block, jede `=`-Zeile, jede nummerierte Zeile mit
  ihren `+`-Seiten, in der Reihenfolge des Originals. Geändert wird der Wortlaut. Mehr Text
  kommt als neue Stufe oder Nachfrage dazu (unten).
- Eingesetzte Wörter wie `{1}` bleiben stehen.
- In `spiel.txt` steht jeder Text in seiner `=`-Zeile; `%c` und `%s` sind Platzhalter des
  Spiels und bleiben, `\n` ist ein Zeilenumbruch. Ein Name unter `[Namen]` gilt überall, wo das
  Ding so heißt. Die Kopfzeilen der Raumdateien nennen weiter den Namen des Originals.
  Änderungen in `spiel.txt` baut das Werkzeug nach `tables.json`; das Spiel liest diese Datei
  nicht (SPIELPLUS.md, [Nicht umgesetzt](../docs/remake/SPIELPLUS.md#nicht-umgesetzt)).
- Eine Datei auf das Original zurücksetzen: löschen, dann `npm run texts:export`.

### Neue Stufen an Dingen (T1, T3, T4)

```text
[Kühlschrank / Benutze]
= Der bleibt zu!
- Immer noch zu. Ich hab keinen Hunger. Behaupte ich jedenfalls.
- Wer dreimal reinguckt, muß auch einkaufen gehen. Nee, danke.
```

- Der Block steht schon da. Die `=`-Zeilen sind Stufe 1, jede `-`-Zeile ist eine weitere.
  Steht dort `# kein eigener Text`, ist die erste `-`-Zeile Stufe 1.
- **Modus** in den Kopf schreiben: `escalate` (Standard), `cycle` oder `random`, dazu `perDay`
  ([Varianten und Eskalation](../docs/remake/SPIELPLUS.md#varianten-und-eskalation-t1)).
- Antwortet eine Figur, beginnt die Stufe mit ihrem Namen: `- Mutter: Wo hast Du die denn her?`
- Steht am Block der Hinweis auf einen **eigenen Ablauf**, sagt Karsten dort einen der
  Einzeltexte des Raums (`[Text 12]`). Dann kommen die Stufen unter diesen Einzeltext.
- **Eigene Blöcke** für Stellen, die das Original nicht kennt, ans Ende der Datei:
  - mit Gegenstand: `[Mutter / Gib Bohrmaschine]`, `[Tür / Benutze Schlüssel]`
  - `Öffne` und `Schließe` bei Dingen, die sich öffnen lassen (nur die Schublade im Zimmer):
    Karsten sagt etwas dazu, das Original bleibt dort stumm. Am besten mit `cycle`.
  - andere Verben: `Gehe durch`, `Drücke`, `Gehe zu`, `Klingle bei`, dazu `Öffne` und `Schließe`
    bei Türen. Das Werkzeug nimmt sie an, die Engine fragt dort aber nicht, und `npm run check`
    meldet sie.
  - je Tag oder Bedingung (T4): `[Spüle / Betrachte / Tag 3-4]`,
    `[Spiegel / Betrachte / Tag 3 / wenn es ist Abend]`. Solche Blöcke haben nur `-`-Zeilen und
    gelten statt des Blocks ohne Bedingung.
  - **Vorrang**, wenn mehrere Blöcke zugleich gelten: Ein Block mit `wenn` geht vor einen ohne,
    danach der mit weniger Tagen (`Tag 3` vor `Tag 3-4`). Zwei gleich genaue Blöcke für
    denselben Tag meldet `check:texts` als Fehler. Bei zwei verschiedenen `wenn` gilt der
    Block, der in der Datei zuerst steht.

### Standardsätze und Gegenstände (T2), in `global.txt`

```text
[Standard 8 / random]
= Das nutzt nichts.
- Das bringt's nicht.
```

Wie bei den Dingen. Die Nummer ist die der Spieldaten. Die „g“-Nummern in den Dokumenten sind der
Index in Spalte 1 von [`belege/dialog.txt`](../docs/belege/dialog.txt), Zahlen ohne „g“ der Index
in Spalte 1 von [`belege/dsroom.txt`](../docs/belege/dsroom.txt). Die Beleg-Dateien enthalten nur
lesbare Zeilen, deshalb weicht die Zählung ab: `[Standard 8]` ist g7.

**Zwei Gegenstände miteinander** („Benutze Geld mit Nägel“) stehen ebenfalls in `global.txt`:

```text
[Gegenstand Nägel / Benutze Geld]
- Zwölf Mark für Nägel. Das Jugendzentrum ist es mir wert. Knapp.
```

Ein Block gilt in beiden Reihenfolgen; dasselbe Paar zweimal meldet `check:texts`. Ohne Block kommt
`[Standard 8]`. Mit der Lampe gibt es keine Blöcke, sie antwortet selbst. Welche Paare Karsten
zugleich bei sich hat, misst `node tools/reach_give.mjs --items`.

### Nachfragen in Gesprächen (T5)

```text
 9 Heike: Anscheinend ein Wackler auf dem rechten Kanal und 'ne Röhre durch.
   + Die Röhre bringt er heute noch vorbei!
   ? Und was läuft hier nach der Einweihung?
   Heike: Ich will nachmittags Hausaufgabenhilfe machen. Die Großen für die Kleinen.
   Karsten: Schule? Im Jugendzentrum?
   Heike: Freiwillig, Du Held. Wer da war, darf zuerst an den Kicker.
   ? Kommt Ralfs Gruppe eigentlich auch?
   ~ wenn Ralfs Gruppe ist eingeladen
   Heike: Die mit den Rollstühlen? Klaus hat gestern noch 'ne Rampe gezimmert.
   + Aus der alten Bühnenverkleidung. Wackelt, hält aber.
   Karsten: Zwei Bretter hätten gereicht.
   Heike: Sag das mal Klaus. Der macht nichts halb.
   ?> Klasse!
10 Karsten: Und wer hat dann nach mir gefragt?
```

(`25-jz-3.txt`, Gespräch 15)

- Eine Nachfrage ist ein `?` ohne Nummer mit seinen Antwortzeilen. Sie steht unter einer Antwort
  der Auswahl, zu der sie gehört, oder unter der Zeile, die zur Auswahl führt. Im Spiel
  erscheint sie zusätzlich in der Auswahl, verschwindet nach Gebrauch und führt an die Auswahl
  zurück.
- **Neue Auswahl:** Steht die Nachfrage unter einer Zeile, auf die im Original keine Auswahl
  folgt, entsteht dort eine. Sie braucht genau eine Antwort `?> Text`, mit der Karsten das
  Gespräch wie im Original fortsetzt (oben „Klasse!“ vor Zeile 10).
- Eine Auswahl fasst höchstens vier Antworten, die des Originals mitgezählt.
- `!` und `~` stehen direkt unter dem `?`.

### Szenen (T6)

```text
[Szene ohrfeige / Tag 4]
Vater: Karsten. Noch was.
+ Das vorgestern abend. Die Hand ist mir ausgerutscht.
+ Das hätte nicht passieren dürfen.
? Ist schon gut, Vati.
! ohrfeige-angenommen
Vater: Ist es nicht. Aber danke, Junge.
? Das kann ich nicht einfach vergessen.
! ohrfeige-offen
Vater: Sollst Du auch nicht. Ich vergeß es auch nicht.
--
Mike: Ich glaub, ich geh dann mal.
```

(`03-wohnzimmer.txt`, gekürzt)

Ein neues Gespräch mit eigenem Namen (Kleinbuchstaben, Ziffern, Bindestrich), am Ende der Datei
des Raums. `?` beginnt einen Zweig, `--` beendet die Auswahl, danach geht es für alle Zweige
gemeinsam weiter. Wann die Szene fällig ist, sagen Tage und `wenn …` im Kopf; an welchem
Gespräch des Raums sie hängt (statt seiner oder dahinter), steht in
`src/engine/plus/scenes.ts`. Eine neue Szene braucht dort ihren Eintrag.

### Rahmen (T8, T9), in `rahmen.txt`

```text
[Epilog Tom]
- Tom hat die Lehre angefangen, die seine Eltern wollten. Herr Becker sagt, das Abitur läuft ihm nicht weg.
- Abends sieht man ihn mit dem Hund am Waldrand.

[Epilog Tom / wenn Tom ist angerufen]
- Tom geht seit dem Herbst aufs Gymnasium.

[Aufgabe werkzeug / Tag 1]
- Klaus fehlt Werkzeug. Ich hab doch irgendwo einen eigenen Kasten.
? Nach Hause gehen, von der Küche die Treppe hoch ins Zimmer, und den Werkzeugkasten nehmen.
```

(`rahmen.txt`, der gefärbte Epilog gekürzt)

- **Epilog:** eine Tafel je Titel, `-` ist ein Absatz. Zuerst steht die Fassung ohne Bedingung,
  darunter die gefärbten. Treffen mehrere zu, gilt die, die in der Datei zuerst steht.
- **Aufgabe:** Name, Tag, eine Notiz Karstens (`-`) und genau ein Hinweis (`?`). Eine Aufgabe ist
  ein Schritt des Wegs. Die Notiz sagt in Karstens Worten, was zuletzt war und was er vorhat. Der
  Hinweis sagt neutral, was zu tun ist. Beide nennen nur, was Karsten an dieser Stelle schon weiß;
  was der Schritt bringt, steht erst in der Notiz der nächsten Aufgabe. Die Aufgaben stehen in der
  Reihenfolge des Spiels. Wann eine erledigt ist, steht unter ihrem Namen in
  `src/engine/plus/tasks.ts`; eine neue Aufgabe braucht dort ihren Eintrag an derselben Stelle der
  Reihenfolge, sonst meldet es `npm run check`.
- Der Text bricht im Rahmen von selbst um. Grenzen: Notiz 120, Hinweis 160, Absatz 180 Zeichen.

### Merker und Bedingungen

- `! name` hält fest, dass der Spieler hier war. Alle Merker und wer sie liest:
  [Bedingungen und Merker](../docs/remake/SPIELPLUS.md#bedingungen-und-merker).
- `wenn …` beschreibt in Worten, wann ein Text gilt. Dieselbe Bedingung immer gleich schreiben;
  `npm run texts:changes` listet jede Bedingung mit ihren Stellen.
- Eine neue Bedingung braucht ihren Eintrag in `src/engine/plus/conditions.ts`. Ohne ihn gilt
  sie nie, und `npm run check` meldet sie.

## Regeln

Das Werkzeug prüft:

- Zeichen: nur die der Spielschrift. Gerade Anführungszeichen `"` und Bindestrich `-` nehmen.
- Länge: eine Seite passt in drei Zeilen zu 40 Zeichen; umbrochen wird bei 36, wo es geht.
- Antworten zur Auswahl: eine Zeile, höchstens vier je Auswahl.
- Das Gerüst des Originals ist vollständig.
- Dinge, Verben, Gegenstände, Sprecher, Modi und Tage gibt es.

Wer schreibt, prüft selbst: Ton und Rechtschreibung nach der Figurenbibel („Ton und Regeln für
neue Texte“), die Fenster aus `erreichbarkeit.md`, die Fragen unter
[Leitlinien](../docs/remake/SPIELPLUS.md#leitlinien).

## Besonderheiten

- **Sprecher ohne Namen** heißen `Figur#3`. Ist aus den Texten belegt, wer spricht, bekommt die
  Figur in `sprecher.json` einen Namen: `{ "13-bogenstrasse": { "2": "Sefa" } }`. Danach die
  Namen in der Datei des Raums von Hand nachziehen (oder die unveränderte Datei löschen und neu
  anlegen lassen). Ein Raum kann einen Sprecher-Platz im Lauf des Spiels neu besetzen: Im
  Monopol sprechen Tom, Frank und Mike auf einem Platz, in `09-monopol.txt` stehen alle drei als
  `Tom:`.
- **Das Labyrinth** ist eine Datei für 30 Räume, die dasselbe sagen. Was dort steht, muss in
  jedem von ihnen gelten.
- **Tippfehler** des Originals korrigiert `public/assets/extras/fixes.json` für alle
  Fassungen außer „Wie 1994“ ([KONZEPT.md](../docs/remake/KONZEPT.md)). Sie hier zu ändern, ist
  nicht nötig. Die Korrektur wirkt nur im Spielbild, nicht auf den Tafeln des Rahmens: In neuen
  Texten deshalb gleich richtig schreiben, etwa „Annette“.
- **Einordnung, Glossar und Inhaltshinweis** sind keine Texte von Spiel+ und stehen nicht hier,
  sondern in `public/assets/extras/context.json` und `src/ui/Notice.tsx`
  ([KONZEPT.md](../docs/remake/KONZEPT.md)).
