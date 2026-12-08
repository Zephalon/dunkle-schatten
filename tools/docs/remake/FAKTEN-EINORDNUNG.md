# Belege der Einordnung „Damals – heute“

Was die Tafeln der Einordnung sagen und worauf sich jede Aussage stützt. Die Tafeltexte
stehen in `public/assets/extras/context.json`; diese Datei ist ihr Beleg. Wie die Tafeln ins
Spiel kommen, steht in [KONZEPT.md](KONZEPT.md).

## Stand

- **Alle fünfzehn Tafeln sind freigegeben** (`approved: true`). Was geplant war und nicht gebaut
  ist, steht unter [Nicht gebaut](#nicht-gebaut).
- **Zeitstrahl:** Die Ereignisse (`events`) geben Aussagen ihrer Tafel verkürzt wieder und haben
  keine eigenen Belege. Ihre Wortwahl ist freigegeben (`timeline.approved`).
- **Links:** Jede Tafel nennt unter „Quelle“ ihre wichtigsten Belege als Links (Feld `links`); sie
  stammen aus den Tabellen dieser Datei.
- **Vier Aussagen stehen ohne Beleg** auf den Tafeln 4, 5, 8 und 9, dazu die Fernsehspots auf
  Tafel 9. Jede dieser Tafeln nennt sie selbst unter „Ohne Beleg“ (Feld `unproven`).
- **Glossar:** 22 Einträge mit Erklärung in `context.json`, alle freigegeben. Tabelle unter
  [Glossar](#glossar).
- **Methode:** Die Belege stammen aus einer Websuche. Gelesen sind die Treffer und Auszüge, nicht
  die vollständigen Dokumente; für die Tafeln 10 bis 15 und die Aussagen 2.7 bis 2.9 und 7.6 sind
  die genannten Seiten selbst gelesen. Die meisten Belege sind amtliche Stellen, Bundestagsdrucksachen,
  Gesetzestexte und die Bundeszentrale für politische Bildung, daneben Presse und Stiftungen. Was nur
  Spieleseiten oder Blogs sagen, steht unter „Ohne Beleg“ oder ist als schwach markiert.

## So ist die Datei zu lesen

- *Im Spiel* ist wörtlich zitiert; die Stellen stehen so in `tools/texte/`. Zahlen, die das
  Spiel selbst nennt (Broschüre, Flugblätter), bleiben, wie sie sind, und werden nur zitiert.
- Jede Zeile einer Tabelle ist eine Aussage. Die Spalte **Status** sagt, was mit ihr ist:
  - **belegt:** Eine genannte Quelle sagt es so.
  - **teils belegt, schwach belegt:** Die Anmerkung sagt, welcher Teil fehlt oder warum die
    Quelle schwach ist.
  - **ohne Beleg:** steht auf der Tafel und dort unter „Ohne Beleg“.
  - **nicht auf der Tafel:** war geplant, ist aber nicht belegt oder bewusst weggelassen.
- Die Nummern sind feste Kennungen der Aussagen und zählen nicht lückenlos.
- Neue oder geänderte Aussagen kommen erst in diese Datei, dann in `context.json`.

## Tafel 1: Die Broschüre

`broschuere` · Stelle: Gegenstand Broschüre (Betrachte), Gespräch mit dem Vater an Tag 3.
Im Spiel: „Ende 1993 lebten in der Bundesrepublik Deutschland rund 81,3 Millionen Menschen.
Darunter 6,8 Millionen Menschen mit einer anderen Nationalität. Das sind 8,4 Prozent der
Gesamtbevölkerung.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 1.1 | Die Broschüre gibt die damals veröffentlichten amtlichen Zahlen für Ende 1993 wieder. | belegt | Eine ältere Destatis-Veröffentlichung nennt 6.878,1 Tausend Ausländer; dazu passt die Broschüre. Destatis weist heute für den 31.12.1993 abweichend 81.338.093 Einwohner und 6.977.475 Ausländer (8,6 %) aus. Deshalb sagt die Tafel nicht, die Zahlen stimmten. [GENESIS 12411-0002](https://genesis.destatis.de/datenbank/online/statistic/124*/table/12411-0002), [Im Blickpunkt: Ausländische Bevölkerung](https://www.statistischebibliothek.de/mir/servlets/MCRFileNodeServlet/DEMonografie_derivate_00000265/5106155-9783824606252.pdf) |
| 1.2 | Ende 2025 rund 83,5 Mio. Einwohner, davon rund 12,4 Mio. ohne deutsche Staatsangehörigkeit. | belegt | 83.467.117 und 12.430.895 (Fortschreibung auf Basis Zensus 2022). Das Ausländerzentralregister zählt rund 14,07 Mio.; die Tafel nimmt beide Zahlen aus der Fortschreibung. [Destatis, Bevölkerung nach Nationalität](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Bevoelkerungsstand/Tabellen/bevoelkerung-nichtdeutsch-laender-basis-2022.html?view=main%5BPrint%5D), [Ausländerstatistik 31.12.2025](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Migration-Integration/auslaenderstatistik-stichtag.html) |
| 1.3 | Seit 2005 fragt die Statistik nach dem „Migrationshintergrund“, inzwischen auch nach der enger gefassten „Einwanderungsgeschichte“; 2025 hatten sie 21,8 Mio. Menschen, gut jeder Vierte. 1993 zählte die Statistik nur nach Staatsangehörigkeit. | belegt | 26,3 % (Erstergebnisse Mikrozensus 2025); Migrationshintergrund: 25,8 Mio. Die bpb nennt 2006 als das Jahr, in dem der Begriff amtlich wurde. [Destatis, PM vom 13.4.2026](https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/04/PD26_128_125.html), [Hintergrundpapier](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Migration-Integration/Methoden/Erlauterungen/einwanderungsgeschichte-hintergrundpapier.html), [bpb-Glossar](https://www.bpb.de/kurz-knapp/lexika/glossar-migration-integration/270615/migrationshintergrund/) |
| 1.4 | Wer die Vorlage der Broschüre herausgab. | nicht auf der Tafel | Nicht geklärt. Auskunft geben könnten Handbuch und Begleitheft des Spiels. |

## Tafel 2: Der Brand in der Bogenstraße

`brand` · Stelle: Raum Brand, Tag 3.
Im Spiel: „Die haben erst mit Steinen geworfen und dann noch mit Molotowcocktails.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 2.1 | Hoyerswerda, September 1991: tagelange Angriffe auf ein Wohnheim von Vertragsarbeitern und eine Unterkunft für Geflüchtete. | belegt | 17. bis 23. September 1991. [bpb](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/340381/1991-rechtsextreme-ausschreitungen-in-hoyerswerda/), [Stadt Hoyerswerda, Herbst 1991](https://www.hoyerswerda.de/wp-content/uploads/2018/01/Hoyerswerda_Herbst-1991.pdf) |
| 2.1a | … bis die Bewohner aus der Stadt gebracht wurden. | belegt | Vertragsarbeiter verließen die Stadt am 21. September unter Polizeiaufsicht (Stadtchronik), die Asylbewerber wurden am 23. September mit Bussen weggebracht (bpb). Quellen wie 2.1. |
| 2.1b | In Hoyerswerda starb niemand. | nicht auf der Tafel | Die Treffer nennen Verletzte (8 und 6 laut Stadtchronik, über 30 laut taz), zu Toten nichts. |
| 2.2 | Rostock-Lichtenhagen, August 1992: Ein Wohnheim brannte, die Eingeschlossenen retteten sich über das Dach. | belegt | Keine Toten. [bpb](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/254347/vor-30-jahren-die-rassistisch-motivierten-ausschreitungen-von-rostock-lichtenhagen/), [LpB Baden-Württemberg](https://www.lpb-bw.de/rostock-lichtenhagen) |
| 2.3 | Mölln, 23. November 1992: drei Tote bei einem Brandanschlag auf zwei Häuser türkischer Familien. | belegt | [bpb](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/515451/vor-30-jahren-rechtsextremer-brandanschlag-in-moelln/) |
| 2.4 | Solingen, Nacht zum 29. Mai 1993: fünf Frauen und Mädchen getötet. | belegt | [bpb](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/161980/29-mai-1993-brandanschlag-in-solingen/) |
| 2.5 | Das Spiel entstand unter dem Eindruck dieser Anschläge. | nicht auf der Tafel | Die Tafel sagt nur, der Brand im Spiel habe Vorbilder. Nicht geklärt; Auskunft gäbe das Begleitmaterial. |
| 2.6 | 2025 zählte das BKA 210 Straftaten gegen Unterkünfte von Geflüchteten, darunter zehn Brandstiftungen. | belegt | BKA-Auskunft, kann vorläufig sein; dazu 11 Körperverletzungen. Der Verfassungsschutzbericht 2025 zählt enger: 14 Gewalttaten, darunter 9 Brandanschläge. Die Tafel nimmt die Zählung des BKA (Entscheidung 5). [Mediendienst Integration](https://mediendienst-integration.de/rassismus-und-antisemitismus/rassistische-straftaten/angriffe-auf-fluechtlinge-und-fluechtlingsunterkuenfte/), [BT-Drs. 21/3974](https://dserver.bundestag.de/btd/21/039/2103974.pdf) |
| 2.7 | Halle, 9. Oktober 2019: Ein Rechtsextremist versuchte, in die Synagoge einzudringen, und tötete zwei Menschen. | nicht auf der Tafel | Belegt, aber weggelassen (Entscheidungen, Punkt 8). Die bpb nennt antisemitische und rassistische Motive; ein Opfer starb in einem Dönerlokal. [bpb, Halle](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/316638/der-anschlag-von-halle/) |
| 2.8 | In Hanau erschoss ein Rassist am 19. Februar 2020 neun Menschen. | belegt | Die bpb zählt in der Einleitung zehn Getötete: die neun und die Mutter des Täters. [bpb, Hanau](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/505333/19-februar-2020-anschlag-in-hanau) |
| 2.9 | Die „Initiative 19. Februar“ setzt sich in Hanau für Aufklärung und Gedenken ein; unter „#SayTheirNames“ wird an die Namen der Ermordeten erinnert. | belegt | Die Initiative vertritt Überlebende und Angehörige. Den Hashtag führt laut bpb die Partnerschaft für Demokratie in Hanau. Wer die Initiative gründete, sagen die Quellen nicht. [bpb, Hanau](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/505333/19-februar-2020-anschlag-in-hanau), [bpb, Initiative 19. Februar Hanau](https://www.bpb.de/veranstaltungen/reihen/festakt-grundgesetz/548745/die-initiative-19-februar-hanau/) |
| 2.9a | Das Gedenken stellt seither die Namen der Opfer statt des Täters in den Mittelpunkt. | nicht auf der Tafel | Von den gelesenen Seiten nicht belegt; nur Presse. |

## Tafel 3: Was strafbar ist

`gesetze` · Stelle: Flugblätter in der Ruine.
Im Spiel: „Das Herstellen, Einführen und Verbreiten – künftig auch das Ausführen – von
Propagandamaterial von Parteien und Vereinigungen, die wegen Verfassungswidrigkeit verboten
sind, ist strafbar! Das Strafmaß: Freiheitsstrafe bis zu drei Jahren.“ – „Das gilt ebenfalls für
die Verwendung und Verbreitung von Kennzeichen verfassungswidriger Organisationen wie für das
Hakenkreuz oder den Hitlergruß, künftig auch für andere Kennzeichen, die diesen sehr stark
ähneln.“ – „Wer zum Haß gegen Teile der Bevölkerung […] aufstachelt […], dem droht eine
Freiheitsstrafe von drei Monaten bis zu fünf Jahren. […] Auch das öffentliche Billigen, Leugnen
oder Verharmlosen des nationalsozialistischen Völkermordes, die ‚Auschwitzlüge‘, ist strafbar.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 3.1 | Die Flugblätter geben § 86 (Propagandamittel), § 86a (Kennzeichen) und § 130 StGB (Volksverhetzung) wieder. | belegt | Zuordnung aus dem Wortlaut der Flugblätter: Der Absatz über Kennzeichen ist § 86a (Entscheidung 7). |
| 3.2 | Das „künftig“ meint das Verbrechensbekämpfungsgesetz vom 28. Oktober 1994, in Kraft seit 1. Dezember 1994: Es stellte zum Verwechseln ähnliche Kennzeichen unter Strafe und nahm das Leugnen des NS-Völkermords in § 130 auf. | belegt | Fundstelle BGBl. 1994 I S. 3186 nicht geprüft. [Bundestag, WD: Kennzeichen](https://www.bundestag.de/resource/blob/494350/Das-strafbare-Verwenden-von-Kennzeichen-.pdf), [BGH 5 StR 485/01](https://www.hrr-strafrecht.de/5/01/5-485-01.php), [Wikipedia: Volksverhetzung](https://de.wikipedia.org/wiki/Volksverhetzungsparagraf) |
| 3.2a | Das Gesetz ergänzte das „Ausführen“ in § 86. | nicht auf der Tafel | Von der Suche nicht belegt. |
| 3.3 | Die heutigen Strafrahmen. | nicht auf der Tafel | Nicht geprüft. § 130 wurde zuletzt durch Gesetz vom 20. März 2026 geändert (BGBl. I Nr. 95); was sich änderte, ist offen. [buzer.de, § 130 StGB](https://www.buzer.de/130_StGB.htm) |
| 3.3a | Die drei Paragrafen gelten weiter. | belegt | Alle drei stehen im geltenden StGB, zuletzt geändert durch Gesetz vom 20. März 2026 (BGBl. 2026 I Nr. 95); §§ 86 und 86a heißen heute „… verfassungswidriger und terroristischer Organisationen“. Der Wortlaut ist nicht gelesen. [§ 86a, gesetze-im-internet.de](https://www.gesetze-im-internet.de/stgb/__86a.html), [§ 86, buzer.de](https://www.buzer.de/86_StGB.htm) |
| 3.4 | § 130 wurde 2005 um das Billigen und Verherrlichen der NS-Herrschaft erweitert (Abs. 4), im Dezember 2022 um das Billigen, Leugnen und grobe Verharmlosen anderer Völkermorde und Kriegsverbrechen (Abs. 5). | belegt | Abs. 4: BGBl. 2005 I S. 969. Abs. 5: Gesetz vom 4. Dezember 2022, in Kraft am 9. Dezember 2022. [HU Berlin, BGBl. 2005 S. 969](https://www.rewi.hu-berlin.de/en/lf/ls/bae/w/files/lsb_vl_polr/versammlungsrecht_bgbl_05_969.pdf), [Bundestag, WD 7 - 111/22](https://www.bundestag.de/resource/blob/934836/WD-7-111-22-pdf.pdf) |
| 3.5 | Aus welcher amtlichen Vorlage der Text der Flugblätter stammt. | nicht auf der Tafel | Nicht geklärt; Auskunft gäbe das Begleitmaterial zum Spiel. |

## Tafel 4: Gewalttaten in Zahlen

`gewalttaten` · Stelle: Flugblatt in der Ruine.
Im Spiel: „1993 wurden 1.609 fremdenfeindlich motivierte Gewalttaten bekannt: 20 Tötungsdelikte,
3 Sprengstoffanschläge, 284 Brandanschläge, 36 Landfriedensbrüche, 727 Körperverletzungen, 539
Sachbeschädigungen mit Gewaltanwendung. […] (Aus dem Verfassungsschutzbericht 1993.)“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 4.1 | 1.609 fremdenfeindliche Gewalttaten 1993; die Zahl nannte auch der Bundesinnenminister bei der Vorstellung des Verfassungsschutzberichts. | belegt | Die Quelle ist die Erklärung zum Verfassungsschutzbericht **1994**; die Quellenzeile der Tafel nennt sie so. Ihre Tabelle führt für 1993 die Zahl 1.609. Dieselbe Zahl nennt [Human Rights Watch, „Germany for Germans“ (1995)](https://www.hrw.org/reports/germany954.pdf) für Gewalttaten gegen Ausländer. Der Bericht 1993 selbst liegt nicht vor. Der Bericht 1993 wurde laut einem Treffer am 14. April 1994 vorgestellt (Fundstelle nicht festgehalten). [Bulletin der Bundesregierung, Erklärung Kanther](https://www.bundesregierung.de/breg-de/service/newsletter-und-abos/bulletin/zum-verfassungsschutzbericht-1994-erklaerung-von-bundesminister-kanther-801732) |
| 4.1a | Die Aufschlüsselung des Flugblatts (20 Tötungsdelikte usw.) steht so im Bericht; „Tötungsdelikte“ umfasst versuchte. | nicht auf der Tafel | Der Bericht selbst liegt nicht vor. |
| 4.2 | 2025: 1.395 rechtsextremistische Gewalttaten, davon 1.046 fremdenfeindliche. | belegt | 2024: 1.281. [Verfassungsschutzbericht 2025](https://www.verfassungsschutz.de/SharedDocs/publikationen/DE/verfassungsschutzberichte/2026-06-30-verfassungsschutzbericht-2025-start.pdf?__blob=publicationFile&v=3), [BMI, Fakten und Tendenzen](https://www.bmi.bund.de/SharedDocs/downloads/DE/publikationen/themen/sicherheit/BMI26021-vsb2025_kurz.pdf?__blob=publicationFile&v=2) |
| 4.3 | Nicht direkt vergleichbar: Seit 2001 wird nach dem System „Politisch motivierte Kriminalität“ gezählt. | belegt | Seit 1. Januar 2001. [bpb](https://www.bpb.de/themen/innere-sicherheit/dossier-innere-sicherheit/576976/was-ist-politisch-motivierte-kriminalitaet/) |
| 4.4 | Die Bundesregierung erkennt je nach Stand 109 bis 117 Todesopfer rechter Gewalt seit 1990 an. | ohne Beleg | Die Treffer nennen 109, 115 oder 117. Besser wäre die Zahl aus einer aktuellen Drucksache. [taz, Februar 2025](https://taz.de/Straftaten-von-rechts/!6065015/), [Thüringer Landtag, Drs. 8/3505](https://parldok.thltcloud.de/parldok/dokument/107248/8_3505_bericht_todesfaelle_mutmasslich_rechter_gewalt_in_thueringen_seit_1990_vom_21_september_2025) |
| 4.4a | Die Amadeu Antonio Stiftung zählt mindestens 223. | belegt | Dazu 21 Verdachtsfälle. [Amadeu Antonio Stiftung](https://www.amadeu-antonio-stiftung.de/todesopfer-rechter-gewalt/) |

## Tafel 5: Herr Hajem und die Anwerbung

`hajem` · Stelle: Laden, Gespräch mit Herrn Hajem.
Im Spiel: „War Anfang der 60er Jahre. Ich und meine Frau. Dann Söhne sind hier in Deutschland
geboren“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 5.1 | Anwerbung ab 1955, zuerst in Italien; das Abkommen mit der Türkei ist vom 30. Oktober 1961. | belegt | Italien: 20. Dezember 1955. [bpb Italien](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/324552/erstes-anwerbeabkommen-vor-65-jahren/), [bpb Türkei](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/342651/das-deutsch-tuerkische-anwerbeabkommen-von-1961/) |
| 5.2 | Im November 1973 endete die Anwerbung; viele blieben und holten ihre Familien nach. | belegt | 23. November 1973 laut Bundesarchiv, ein bpb-Text nennt Oktober; die Tafel sagt „im November“. |
| 5.3 | „Gastarbeiter“ war ein Wort der Alltagssprache, kein amtlicher Begriff; es unterstellte einen Aufenthalt auf Zeit und ist heute eine historische Bezeichnung. | belegt | Die Tafel sagt nicht „gilt als überholt“, weil keine der Quellen das so sagt. Alltagssprache, nicht amtlich: [bpb, Lexikon](https://www.bpb.de/nachschlagen/lexika/270369/gastarbeiter). Nur vorübergehend gedacht, von vielen abgelehnt: bpb-Themenblatt zum Anwerbeabkommen (2011). Historische Bezeichnung: Planet Schule, Arbeitsblatt „Begriffschaos“. |
| 5.4 | Staatliche Integrationskurse mit Sprachunterricht gibt es seit 2005. | belegt | [Bundesregierung](https://www.bundesregierung.de/breg-de/suche/zuwanderungsland-deutschland-403874) |
| 5.4a | Sprachkurse waren für die Angeworbenen kaum vorgesehen. | ohne Beleg | |
| 5.5 | Woher Herr Hajem kam. | nicht auf der Tafel | Die Tafel nennt keine Herkunft, die das Spiel nicht nennt. Die Figur in der Bogenstraße, die von der Türkei spricht, ist nicht Herr Hajem. |

## Tafel 6: „Irgendwie beides“

`beides` · Stelle: Bogenstraße.
Im Spiel: „Ich bin 1965 hier in Deutschland geboren und war seitdem immer nur mal auf Kurzurlaub
in der Türkei!“ – „Dann bist Du Deutscher?“ – „Ich bin irgendwie beides!“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 6.1 | 1994 galt das Abstammungsprinzip; Grundlage war das Reichs- und Staatsangehörigkeitsgesetz von 1913. | belegt | [bpb](https://www.bpb.de/themen/migration-integration/regionalprofile/deutschland/340954/staatsbuergerschaft-und-einbuergerung-in-deutschland/) |
| 6.2 | Seit 1. Januar 2000 werden hier geborene Kinder ausländischer Eltern unter Bedingungen Deutsche, zunächst mit Optionspflicht. | belegt | [bpb](https://www.bpb.de/themen/migration-integration/regionalprofile/deutschland/340954/staatsbuergerschaft-und-einbuergerung-in-deutschland/) |
| 6.3 | 2014 wurde die Optionspflicht eingeschränkt. | belegt | Dezember 2014. [bpb Optionspflicht](https://www.bpb.de/kurz-knapp/lexika/glossar-migration-integration/270617/optionspflicht/) |
| 6.4 | Seit 27. Juni 2024 entfällt sie ganz, Mehrstaatigkeit ist allgemein zugelassen, Einbürgerung nach fünf Jahren (Stand Ende 2025). | belegt | Seit 30. Oktober 2025 ist die Einbürgerung nach drei Jahren gestrichen; fünf Jahre und Mehrstaatigkeit gelten weiter. [BMI](https://www.bmi.bund.de/DE/themen/verfassung/staatsangehoerigkeit/staatsangehoerigkeitsrecht/staatsangehoerigkeitsrecht-node.html), [asyl.net](https://www.asyl.net/view/aenderungen-des-staatsangehoerigkeitsgesetzes-am-30102025-in-kraft-getreten) |

## Tafel 7: Ralf und das Wort „Krüppel“

`ralf` · Stelle: Ralfs Zimmer, Straße, Finale.
Im Spiel: „Als es dann doch nicht klappte, war ich für meine Kumpel der Krüppel.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 7.1 | Seit 15. November 1994 im Grundgesetz: „Niemand darf wegen seiner Behinderung benachteiligt werden.“ | belegt | Art. 3 Abs. 3 Satz 2. [bpb](https://www.bpb.de/kurz-knapp/taegliche-dosis-politik/556460/vor-dreissig-jahren-verbot-der-benachteiligung-von-menschen-mit-behinderung/) |
| 7.2 | 2002 Behindertengleichstellungsgesetz, 2006 Allgemeines Gleichbehandlungsgesetz. | belegt | 1. Mai 2002, 18. August 2006. [Bundesfamilienministerium, AGG](https://www.bmbfsfj.bund.de/bmbfsfj/aktuelles/alle-meldungen/allgemeines-gleichbehandlungsgesetz-80790) |
| 7.3 | Seit 26. März 2009 gilt die UN-Behindertenrechtskonvention. | belegt | [Bundesregierung, UN-BRK](https://www.bundesregierung.de/breg-de/themen/arbeit-und-soziales/un-behindertenrechtskonvention-2261648) |
| 7.4 | 2025: 147 Straftaten gegen Menschen mit Behinderung, darunter elf Gewalttaten. | belegt | Themenfeld „Behinderung“ der PMK; 2024: 132. [BKA, Fallzahlen 2025](https://www.bka.de/SharedDocs/Downloads/DE/UnsereAufgaben/Deliktsbereiche/PMK/2025PMKFallzahlen.pdf?__blob=publicationFile&v=4), [BMI, PMK-Jahresfallzahlen 2025](https://www.bmi.bund.de/SharedDocs/downloads/DE/publikationen/themen/sicherheit/BMI26014-pmk-jahresfallzahlen2025.pdf?__blob=publicationFile&v=3) |
| 7.5 | „Krüppel“ ist ein Schimpfwort; die Behindertenbewegung nahm es seit Ende der 1970er Jahre als Provokation selbst in den Mund: „Krüppelzeitung“, 1981 „Krüppeltribunal“ in Dortmund. | belegt | Bewegung ab Mitte der 1970er, „Krüppelzeitung“ 1979 bis 1985, Tribunal am 13. Dezember 1981. Die erste Fassung („in den 1980er Jahren“) war falsch. [der Freitag](https://www.freitag.de/autoren/der-freitag/die-revolte-der-kruppel), [bpb, APuZ](https://www.bpb.de/shop/zeitschriften/apuz/284894/50-behindertenbewegte-jahre-in-deutschland/), [Aktion Mensch](https://bestellservice.aktion-mensch.de/assets/files/30-Jahre-5.Mai.pdf) |
| 7.6 | Seit dem 28. Juni 2025 verpflichtet das Barrierefreiheitsstärkungsgesetz erstmals private Unternehmen, bestimmte Produkte und Dienstleistungen barrierefrei anzubieten, etwa Automaten, Online-Shops und Online-Banking. | belegt | Für Dienstleistungen von Kleinstunternehmen freiwillig. Zu Gebäuden sagt das Gesetz laut Quelle nichts. [Bundesregierung, Barrierefreiheitsstärkungsgesetz](https://www.bundesregierung.de/breg-de/service/fragen-und-antworten/barrierefreiheitsstaerkungsgesetz-2353790) |

## Tafel 8: Streetwork

`streetwork` · Stelle: Jörg, Monopol (Mike), Jugendzentrum (Klaus).
Im Spiel: „Streetworker ist so was wie 'n Betreuer für Jugendliche.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 8.1 | Streetwork ist aufsuchende Sozialarbeit: Die Fachkräfte gehen dorthin, wo sich Jugendliche aufhalten. | ohne Beleg | Fachstandards der BAG Streetwork/Mobile Jugendarbeit nicht gefunden. |
| 8.2 | Kinder- und Jugendhilfegesetz, im Westen seit 1991. | belegt | 3. Oktober 1990 in den neuen, 1. Januar 1991 in den alten Ländern. [Bayerisches Landesjugendamt](https://www.blja.bayern.de/imperia/md/content/blvf/bayerlandesjugendamt/25_jahre_sgb_viii_barrierfrei.pdf) |
| 8.3 | 1992 bis 1996 förderte der Bund mit dem „Aktionsprogramm gegen Aggression und Gewalt“ Jugendprojekte in Ostdeutschland; die „akzeptierende Jugendarbeit“ ist bis heute umstritten (rechte Haltungen dulden, andere Jugendliche verdrängen). | belegt | Nur Ostdeutschland: 144 Projekte in 30 Regionen. Bleibt auf der Tafel (Entscheidung 4). [AgAG-Faktenblatt](https://www.vielfalt-mediathek.de/wp-content/uploads/2020/12/biknetz_agag_faktenblatt.pdf), [bpb, APuZ 2022](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515775/jung-maennlich-ostdeutsch-gewalttaetig/) |
| 8.4 | Seit 2015 fördert der Bund die Arbeit über „Demokratie leben!“. | belegt | Dritte Förderperiode 2025 bis 2032; Stand 2026 nicht eigens geprüft. [Bundesfamilienministerium](https://www.bmbfsfj.bund.de/bmbfsfj/aktuelles/alle-meldungen/dritte-foerderperiode-des-bundesprogramms-demokratie-leben-gestartet-254596) |

## Tafel 9: FAIRSTÄNDNIS

`fairstaendnis` · Stelle: Ralfs Zimmer (Plakat), Abspann.
Im Spiel: „Das ist so 'ne Aktion: Für die Menschenwürde und gegen Fremdenhaß.“ – „Hat das nicht
auch was mit den Lichterketten zu tun und den Trikots der Fußballer mit ‚Mein Freund ist ein
Ausländer‘?“ Abspann: „‚Dunkle Schatten‘ – Im Rahmen der FAIRSTÄNDNIS-Kampagne“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 9.1 | „FAIRSTÄNDNIS – Menschenwürde achten – Gegen Fremdenhaß“ war eine Aufklärungskampagne der Innenminister von Bund und Ländern gegen Extremismus, Gewalt und Fremdenfeindlichkeit, begonnen 1993. | belegt | Beginn uneinheitlich: Ende 1992 (BT-Drs. 13/5772), März 1993 (13/6648), Plakate ab November 1993. [BT-Drs. 13/6648](https://dserver.bundestag.de/btd/13/066/1306648.pdf), [BT-Drs. 13/5772](https://dserver.bundestag.de/btd/13/057/1305772.pdf) |
| 9.1a | Zu ihr gehörten ein Heft für Schüler und Lehrer, Plakate und Fernsehspots. | teils belegt | Einen Anlass („nach dem Anstieg fremdenfeindlicher Gewalt“) nennt die Tafel nicht, die Drucksache nennt nur das Ziel der Kampagne. Schüler- und Lehrerheft, das Heft „basta – Nein zur Gewalt“ und das Spiel: BT-Drs. 13/6648. Plakate, Anzeigen und Spots im ZDF nennt nur ein Blog; die Spots stehen auf der Tafel unter „Ohne Beleg“. [1000ff.de](https://1000ff.de/dunkle-schatten/) |
| 9.2 | 1996 nannte die Bundesregierung „Dunkle Schatten“ unter den Materialien der Kampagne. | belegt | [BT-Drs. 13/6648](https://dserver.bundestag.de/btd/13/066/1306648.pdf) |
| 9.2a | … und kündigte an, die Kampagne fortzusetzen. | nicht auf der Tafel | Von der Suche nicht belegt. |
| 9.2b | Das Spiel bekam Fortsetzungen. | ohne Beleg | Nur Spieleseiten. [Spiele-Archäologen](https://www.spiele-archaeologen.de/games/dunkle_schatten_2/) |
| 9.2c | Auftraggeber, Entwickler, Vertrieb. | nicht auf der Tafel | Kostenlose Abgabe durch das BMI und Entwickler „The Art Department“ nennen nur Spieledatenbanken; für „The Hidden / Ariolasoft“ fand sich keine Quelle; die Auflage von 35.000 betrifft einen späteren Teil. [MobyGames](https://www.mobygames.com/game/6463/dunkle-schatten/), [videospielgeschichten.de](https://videospielgeschichten.de/dunkle-schatten-als-ein-spiel-haltung-zeigen-sollte/), [Computerwoche](https://computerwoche.de/a/computerspiel-unterstuetzt-anti-nazi-kampagne,517635) |
| 9.3 | München, 6. Dezember 1992: rund 400.000 Menschen in einer Lichterkette. | belegt | Die Quellen nennen rund 400.000, bis zu 400.000 und über 300.000; die Tafel sagt „rund“. Die Quellenzeile der Tafel nennt den FC Bayern, weil nur dessen Seite gelesen ist. Die Tafel sagt nicht „die erste“: Es war eine der ersten. [München Wiki](https://www.muenchenwiki.de/wiki/Lichterkette), [FC Bayern](https://fcbayern.com/de/news/2022/12/30-jahre-lichterkette-von-muenchen-praesident-hainer-leuchtendes-symbol-fuer-vielfalt), [Kreisjugendring München](https://www.kjr-m.de/wp-content/uploads/2022/05/Muenchner-Geschichte_90er.pdf) |
| 9.4 | Am 11. und 12. Dezember 1992 trugen die Bundesliga-Mannschaften statt Werbung „Mein Freund ist Ausländer“. | belegt | Die Nummer des Spieltags ist uneinheitlich; die Tafel nennt nur das Datum. [bundesliga.com](https://www.bundesliga.com/de/bundesliga/news/60-jahre-bundesliga-1983-1993-live-tv-24519), [deichstube.de](https://www.deichstube.de/wistorie/wita/werder-bremen-wita-12-dezember-1992-mein-freund-auslaender-bundesliga-gegen-rechts-wistorie-10844128.html) |
| 9.5 | Karsten zitiert den Satz mit einem „ein“ zu viel. | belegt | Spieltext gegen 9.4. |
| 9.6 | Die Wörter „Fremdenfeindlichkeit“ und „Ausländerfeindlichkeit“ gelten heute als unscharf: Das „Fremdsein“ sei eine willkürliche Zuschreibung. | belegt | „unscharf verwendet“; „keine unveränderliche Eigenschaft, sondern eine willkürliche Zuschreibung“. Die Seite trägt kein Datum. [bpb, Glossar](https://www.bpb.de/themen/rechtsextremismus/dossier-rechtsextremismus/500779/fremdenfeindlichkeit/) |
| 9.6a | Aus „Fremdenhaß“ und „Ausländerfeindlichkeit“ wurde in der öffentlichen Sprache „Rassismus“. | nicht auf der Tafel | So nicht belegt. |
| 9.7 | Seit 2001 erfasst die Polizei solche Taten als Politisch motivierte Kriminalität. | belegt | Im Themenfeld Hasskriminalität mit den Unterthemen „fremdenfeindlich“ und „rassistisch“. [bpb, 10.4.2026](https://www.bpb.de/themen/innere-sicherheit/dossier-innere-sicherheit/576976/was-ist-politisch-motivierte-kriminalitaet/) |

## Tafel 10: Das Kopftuch

`kopftuch` · Stelle: Wohnzimmer, Gespräch von Mike mit Karstens Vater.
Im Spiel: „Nee, aber die andere Kultur. Die Frauen mit ihren Kopftüchern!“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 10.1 | Baden-Württemberg hatte eine Lehrerin nicht in den Schuldienst übernommen, weil sie im Unterricht ein Kopftuch tragen wollte. | belegt | Das Jahr der Ablehnung nennt die Pressemitteilung nicht. [BVerfG, PM 71/2003](https://www.bundesverfassungsgericht.de/SharedDocs/Pressemitteilungen/DE/2003/bvg03-071.html) |
| 10.2 | Am 24. September 2003 entschied das Bundesverfassungsgericht, dafür fehle im Land eine „hinreichend bestimmte gesetzliche Grundlage“; die Länder könnten sie schaffen. | belegt | 2 BvR 1436/02, Zweiter Senat, 5:3 Stimmen. Quelle wie 10.1. |
| 10.3 | Am 27. Januar 2015 entschied das Gericht zu einem Gesetz aus Nordrhein-Westfalen: Ein pauschales Kopftuchverbot für Lehrkräfte an öffentlichen Schulen ist mit der Verfassung nicht vereinbar. | belegt | 1 BvR 471/10, 1 BvR 1181/10, veröffentlicht am 13. März 2015; § 57 Abs. 4 SchulG NW. [BVerfG, PM 14/2015](https://www.bundesverfassungsgericht.de/SharedDocs/Pressemitteilungen/DE/2015/bvg15-014.html) |
| 10.4 | Ein Verbot setzt eine hinreichend konkrete Gefahr für den Schulfrieden oder die staatliche Neutralität voraus. | belegt | Quelle wie 10.3. |
| 10.5 | Beide Entscheidungen betreffen Lehrerinnen im Staatsdienst, nicht das Kopftuch auf der Straße. | belegt | Gegenstand beider Verfahren. Quellen wie 10.1 und 10.3. |
| 10.6 | Wie das Kopftuch 1994 gesehen wurde oder rechtlich stand. | nicht auf der Tafel | Nicht gesucht. „Damals“ nennt deshalb nur den Satz des Spiels und das Urteil von 2003. |
| 10.7 | Welche Länder nach 2003 Verbote erließen und was heute gilt. | nicht auf der Tafel | Nur Sekundärquellen. |

## Tafel 11: Aussteigen

`aussteigen` · Stelle: Monopol, Tag 5, Gespräch mit Frank (im Spieltext Sprecher „Tom“).
Im Spiel: „Ich bin seit kurzem nicht mehr mit denen zusammen!“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 11.1 | Programme, die beim Ausstieg aus der rechtsextremen Szene helfen, gab es 1994 noch nicht; das erste entstand im Jahr 2000. | belegt | Die bpb nennt die Programme ab 2000 die ersten und keines davor. [bpb, 16.4.2021](https://www.bpb.de/politik/hintergrund-aktuell/331534/aussteigerprogramme-fuer-rechtsextreme) |
| 11.2 | EXIT-Deutschland, gegründet von einem früheren Kriminalpolizisten und einem früheren Neonazi, bis heute von einem privaten Verein getragen. | belegt | Die Seite von EXIT nennt daneben „founded … in 1989“ und widerspricht sich damit selbst; die Tafel folgt der bpb (2000). Die Namen der Gründer stehen nicht auf der Tafel. [bpb, 16.4.2021](https://www.bpb.de/politik/hintergrund-aktuell/331534/aussteigerprogramme-fuer-rechtsextreme), [EXIT-Deutschland](https://www.exit-deutschland.de/english/) |
| 11.3 | Im April 2001 folgte ein Aussteigerprogramm des Bundesamts für Verfassungsschutz; bis Anfang 2018 nahmen rund 1.200 Menschen Kontakt auf. | belegt | Weitergehend betreut wurden gut 130, davon 114 erfolgreich. Neuere Zahlen gibt es laut bpb nicht. Die zugrunde liegende BT-Drs. 19/1154 ist nicht gelesen. [bpb, 16.4.2021](https://www.bpb.de/politik/hintergrund-aktuell/331534/aussteigerprogramme-fuer-rechtsextreme) |
| 11.4 | Zehn Bundesländer haben eigene Programme aufgelegt (Stand 2021). | belegt | Stand ist das Datum des Artikels. [bpb, 16.4.2021](https://www.bpb.de/politik/hintergrund-aktuell/331534/aussteigerprogramme-fuer-rechtsextreme) |
| 11.5 | EXIT-Deutschland hat nach eigenen Angaben bis 2022 mehr als 800 Menschen beim Ausstieg begleitet. | schwach belegt | Eigene Angabe; die bpb nennt „fast 800“ ohne Jahr. [EXIT-Deutschland](https://www.exit-deutschland.de/english/) |

## Tafel 12: Wo man die Täter sucht

`ermittlung` · Stelle: Kiosk, Gespräch mit Karl und Erich.
Im Spiel: „Die Täter sind wahrscheinlich nicht hier aus der Stadt.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 12.1 | Erich ermittelt zum Brand und vermutet die Täter auswärts. | belegt | Spieltext; Erich ist „bei der Kriminalpolizei oder so“. |
| 12.1a | Wo Ermittler suchen, wurde Jahre später zu einer Frage an den Staat. | belegt | Überleitung, eine Deutung; sie stützt sich auf 12.5 und 12.7. |
| 12.2 | Von September 2000 bis April 2007 ermordete der NSU zehn Menschen. | belegt | Erster Mord 9. September 2000 (Nürnberg), letzter 25. April 2007 (Heilbronn). [bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/) |
| 12.3 | Die zehn Namen: Enver Şimşek, Abdurrahim Özüdoğru, Süleyman Taşköprü, Habil Kılıç, Mehmet Turgut, İsmail Yaşar, Theodoros Boulgarides, Mehmet Kubaşık, Halit Yozgat und Michèle Kiesewetter. | belegt | Schreibweise und Reihenfolge wie die bpb; ein zweiter bpb-Text schreibt „Ismail“ ohne Punkt. [bpb, Selbstenttarnung](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/343019/4-november-2011-selbstenttarnung-des-nsu/) |
| 12.4 | Die ersten neun waren Kleingewerbetreibende mit Migrationsgeschichte, Michèle Kiesewetter war Polizistin. | belegt | [bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/) |
| 12.5 | Die Polizei suchte die Täter zunächst vor allem im Umfeld der Opfer und verdächtigte auch deren Familien. | belegt | „ihr Täterbild lag zunächst vornehmlich im Umfeld der Opfer“. [bpb, Selbstenttarnung](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/343019/4-november-2011-selbstenttarnung-des-nsu/), [bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/) |
| 12.6 | Am 4. November 2011 wurde die Gruppe bekannt, weil sie sich selbst enttarnte. | belegt | [bpb, Selbstenttarnung](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/343019/4-november-2011-selbstenttarnung-des-nsu/), [bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/) |
| 12.7 | Der Untersuchungsausschuss des Bundestags stellte 2013 schwere Versäumnisse und Fehler der Behörden fest. | belegt | Bericht übergeben am 22. August 2013. [bpb, Selbstenttarnung](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/343019/4-november-2011-selbstenttarnung-des-nsu/), [bpb, Untersuchungsausschuss](https://www.bpb.de/themen/rechtsextremismus/dossier-rechtsextremismus/172857/der-nsu-untersuchungsausschuss/), [Bundestag, 22.8.2013](https://www.bundestag.de/webarchiv/textarchiv/2013/46400093_kw34_nsubericht-213362) |
| 12.8 | Im Juli 2018 verurteilte das Oberlandesgericht München die Hauptangeklagte wegen zehnfachen Mordes zu lebenslanger Haft. | belegt | Der Name der Verurteilten steht nicht auf der Tafel. [bpb, Selbstenttarnung](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/343019/4-november-2011-selbstenttarnung-des-nsu/), [bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/) |
| 12.9 | Wie viele Untersuchungsausschüsse es in Bund und Ländern gab. | nicht auf der Tafel | Die bpb nennt einmal 15 (2012 bis 2026, Bund und Länder), einmal acht Landesparlamente. |
| 12.10 | Das Wort, mit dem Medien die Mordserie vor 2011 nannten. | nicht auf der Tafel | Belegt als abwertend ([bpb, Der Terror des NSU](https://www.bpb.de/themen/rechtsextremismus/nsu-komplex/559273/der-terror-des-nsu-entstehung-verlauf-reaktionen/)), bewusst weggelassen. |
| 12.11 | Rechte Gewalt galt 1994 oft als Tat Zugereister oder Einzelner. | nicht auf der Tafel | Nicht belegt. „Damals“ nennt deshalb nur den Satz des Spiels. |

## Tafel 13: Hilfe bei den Schulaufgaben

`schulaufgaben` · Stelle: Finale.
Im Spiel: „Hat erzählt, hier soll jetzt auch ausländischen Schülern bei den Schulaufgaben geholfen werden.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 13.1 | Bei der ersten PISA-Studie im Jahr 2000 lagen Kinder aus sozial schlechter gestellten Familien deutlich hinter ihren Mitschülern. | belegt | [bpb, 3.12.2013](https://www.bpb.de/kurz-knapp/hintergrund-aktuell/174546/pisa-studie-deutsche-schueler-ueber-dem-durchschnitt/) |
| 13.2 | Das Ergebnis ging als „PISA-Schock“ in die Debatte ein. | belegt | Quelle wie 13.1. |
| 13.3 | Zur PISA-Studie 2022 hielt die Kultusministerkonferenz fest, der Zusammenhang zwischen sozialem Hintergrund und Bildungserfolg sei in Deutschland „nach wie vor stark ausgeprägt“. | belegt | [KMK, 5.12.2023](https://www.kmk.org/aktuelles/pressearchiv/mitteilung/pisa.html) |
| 13.4 | Seit dem 1. August 2024 fördern Bund und Länder im Startchancen-Programm zehn Jahre lang etwa 4.000 Schulen mit vielen sozial benachteiligten Schülerinnen und Schülern. | belegt | 20 Milliarden Euro über zehn Jahre. Zum Start waren es laut Suchauszug gut 2.100 Schulen, 4.000 ist der Endstand. [Bundesregierung, 1.8.2024](https://www.bundesregierung.de/breg-de/aktuelles/startchancen-programm-2225074) |
| 13.5 | Seit dem 1. August 2026 haben Erstklässler einen Rechtsanspruch auf Ganztagsförderung; bis zum Schuljahr 2029/30 kommt jedes Jahr eine Klassenstufe hinzu. | belegt | Ganztagsförderungsgesetz von 2021. [Bundesfamilienministerium, 30.7.2026](https://www.bmbfsfj.bund.de/bmbfsfj/aktuelles/pressemitteilungen/rechtsanspruch-auf-ganztag-startet-zum-1-august-2026-292232) |
| 13.6 | Was PISA 2000 eigens zu Kindern aus Einwandererfamilien sagte. | nicht auf der Tafel | Steht nicht in den gelesenen Seiten. Die Tafel spricht deshalb von sozialer Herkunft. |
| 13.7 | Das Ganztagsschulprogramm des Bundes von 2003. | nicht auf der Tafel | Seite nicht erreichbar, nicht belegt. |

## Tafel 14: Die CD vom Stauf

`rechtsrock` · Stelle: Jörgs Zimmer, Gespräch über die CD.
Im Spiel: „Solange Leute solche Lieder singen, brennen bei uns die Häuser ab!“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 14.1 | Jörg hat die CD ausgeliehen, findet die Musik gut und hat die Texte nicht gelesen. | belegt | Spieltext. |
| 14.2 | Im Juli 2004 warnte die bpb, die rechtsextreme Szene wolle vor Schulen rund 250.000 CDs mit rassistischer Musik verteilen, kostenlos, um Jugendliche über die Musik zu ködern. | belegt | Die Mitteilung spricht von „CD-ROMs“. Ein späterer bpb-Text nennt eine Partei als Verteilerin; die Tafel nennt keine Parteien und bleibt beim Wort der Mitteilung. Ob die CDs verteilt oder beschlagnahmt wurden, sagen die Seiten nicht. [bpb, 6.7.2004](https://www.bpb.de/die-bpb/presse/pressemitteilungen/50803/rechtsextremer-propaganda-an-schulen-entgegentreten/), [bpb, 13.11.2014](https://www.bpb.de/politik/extremismus/rechtsextremismus/185065/den-blick-in-den-abgrund-wagen) |
| 14.3 | 2014: Im Zeitalter des Internets seien Verbote „kaum mehr als hilflose Gesten“; die Lieder standen auch zum Herunterladen im Netz. | belegt | Aussage eines Interviewten, keine amtliche. [bpb, 13.11.2014](https://www.bpb.de/politik/extremismus/rechtsextremismus/185065/den-blick-in-den-abgrund-wagen) |
| 14.4 | Nicht jeder Jugendliche, der solche Musik hört, hat deshalb schon eine rechtsextreme Einstellung. | belegt | Quelle wie 14.3. |
| 14.5 | Wie Rechtsrock in den 1990ern verbreitet wurde (Versand, Kassetten, unter der Hand). | nicht auf der Tafel | Steht nicht in den gelesenen Seiten; „Damals“ nennt nur, wie die CD im Spiel zu Jörg kommt. Verklausulierte Texte seit Mitte der 1990er: [bpb, Rechtsrock-Texte](https://www.bpb.de/politik/extremismus/rechtsextremismus/185062/verklausulierte-volksverhetzung-die-vermeintliche-entschaerfung-von-rechtsrock-texten) |
| 14.6 | Indizierung: zuständige Stelle, ihr Name seit 2021, Zahl indizierter Tonträger. | nicht auf der Tafel | Seiten nicht erreichbar oder nicht lesbar. |
| 14.7 | Streaming, soziale Medien und Konzerte heute. | nicht auf der Tafel | Kein aktueller Beleg gelesen; „Heute“ stützt sich auf 2014. |

## Tafel 15: Die Baseballschläger

`baseballschlaeger` · Stelle: In der Ruine, „Nimm“ auf die Baseballschläger.
Im Spiel: „Nee, die faß ich nicht an.“

| Nr. | Aussage auf der Tafel | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| 15.1 | Neben den Anschlägen gab es, vor allem im Osten, eine alltägliche rechte Gewalt auf der Straße, getragen von einer rechten Jugendkultur. | belegt | „alltägliche, von einer rechten Jugendkultur getragene Straßengewalt“. Die vier Orte wie Tafel 2. [bpb, Editorial](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515768/editorial/) |
| 15.2 | Diese Zeit heißt heute „Baseballschlägerjahre“. | belegt | [bpb, Editorial](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515768/editorial/) |
| 15.3 | Im Oktober 2019 teilte Christian Bangel auf Twitter einen Text über eine Jugend unter Neonazis. | belegt | Der geteilte Text stammt von Hendrik Bolz. Dass Bangel das Wort prägte, sagt die Seite nicht ausdrücklich; die Tafel sagt es auch nicht. [bpb, Bangel](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515769/baseballschlaegerjahre/) |
| 15.4 | In zehn Tagen etwa 2.700 Antworten, mehr als 400 mit eigenen Erlebnissen, aus den 1990er und frühen 2000er Jahren. | belegt | [bpb, Bangel](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515769/baseballschlaegerjahre/) |
| 15.5 | Bangel nennt die Sammlung ein Archiv lebensweltlicher Erzählungen. | belegt | [bpb, Bangel](https://www.bpb.de/shop/zeitschriften/apuz/rechte-gewalt-in-den-1990er-jahren-2022/515769/baseballschlaegerjahre/) |
| 15.6 | Baseballschläger waren eine typische Waffe rechter Schläger. | nicht auf der Tafel | Nicht belegt; die Tafel sagt nur, dass sie im Spiel in der Ruine liegen. |

## Nicht gebaut

| Nr. | Vorhaben | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| N.1 | Tafel „Wer nimmt wem die Arbeit weg?“ (Auslöser „Die nehmen uns die Arbeit weg.“). | nicht auf der Tafel | Belegt ist nur: Fachkräfteeinwanderungsgesetz von 2020, Weiterentwicklung vom Bundestag am 23. Juni 2023 beschlossen, mit einer „Chancenkarte auf Basis eines Punktesystems“. [Bundestag, 23.6.2023](https://www.bundestag.de/dokumente/textarchiv/2023/kw25-de-fachkraefte-954400). Es fehlen: Rechtslage 1994, Zuwanderungsgesetz 2005, eine amtliche Zahl zum Fachkräftemangel. |

## Glossar

22 Einträge in `context.json`, je ein Satz, alle freigegeben. Jeder Eintrag nennt Stellen des
Originals, an denen das Wort fällt (`triggers`); `npm run check:texts` prüft sie. Die Wörter für
Geld stehen in einem Eintrag, ebenso „abzischen“ und „den Flattermann machen“. „Özür dilerim“
schreibt das Spiel „Özürdilerim“.

**Woher die Erklärungen stammen:** Die Wortbedeutungen sind aus Sprachkenntnis geschrieben und
in keinem Wörterbuch nachgeschlagen. Sachaussagen darin, die über die Wortbedeutung hinausgehen:

| Nr. | Aussage | Status | Quelle und Anmerkung |
| --- | --- | --- | --- |
| G.1 | „Glatzen“ meint im Spiel rechte Skinheads; die Skinhead-Szene war und ist nicht durchweg rechts. | belegt | [bpb, Dossier Rechtsextremismus: Skinhead](https://www.bpb.de/themen/rechtsextremismus/dossier-rechtsextremismus/500814/skinhead/): etliche, aber bei weitem nicht alle Skinheads sind rechtsextrem; daneben unpolitische, antirassistische (SHARP) und linke Skins ([APuZ](https://www.bpb.de/apuz/30256/ein-und-ausstiegsprozesse-rechtsextremer-skinheads)). |
| G.2 | „Lichterkette“: Ende 1992 protestierten so Hunderttausende gegen Fremdenhass. | belegt | wie 9.3 (München allein rund 400.000). |
| G.3 | Die D-Mark wurde 2002 vom Euro abgelöst. | belegt | [Bundesbank, 10 Jahre Euro-Bargeld](https://www.bundesbank.de/de/presse/pressemitteilungen/10-jahre-euro-bargeld-668958): Euro-Bargeld seit 1. Januar 2002; mit D-Mark konnte bis 28. Februar 2002 bezahlt werden. |
| G.4 | „dufte“ sagt im Spiel der Erwachsene Ralf, nicht die Jugendlichen. | belegt | Spieltext: einzige Stelle ist Ralfs „Dufter Typ“. |
| G.5 | „Prolo“ ist im Spiel der Spitzname von Frank Stauf. | belegt | Spieltext (Jörg, Frank im Monopol). |
| G.6 | Buttersäure riecht nach Erbrochenem und ranziger Butter; sie steckt deshalb in Stinkbomben. | belegt | Geruch: [IPA-Journal der DGUV 03/2018](https://sifa.dguv.de/medien/ipa/publikationen/ipa-journale/ipa-journale2018/documents/ipa_journal_1803_am_aktuell.pdf). Stinkbomben: [Lexikon yumda/chemie.de](https://www.yumda.com/de/lexikon/Butters%C3%A4ure.html). Für „hält sich lange und macht Räume unbenutzbar“ fand sich keine Quelle; der Eintrag sagt das deshalb nicht. |
| G.7 | Lokum: aus Zucker und Stärke, oft mit Rosenwasser oder Nüssen. | belegt | [Wikipedia, Lokum](https://en.wikipedia.org/wiki/Lokum) und Zutatenliste eines Handelsprodukts ([REWE](https://www.rewe.de/shop/p/suntat-gemischtes-lokum-tuerkische-suessigkeit-200g/9086766)): Zucker, Stärke, Wasser; Rosenwasser und Nüsse als Varianten. Keine Fachquelle. |
| G.8 | Heute wird kaum noch mit Libero gespielt. | belegt | [bundesliga.com, Aufstellungen erklärt](https://www.bundesliga.com/de/faq/fussball-allgemein/fussball-aufstellung-erklaerung-und-bezeichnungen-22361): Systeme mit Libero „nur noch selten“, Standard ist die Viererkette. |
| G.9 | „Özür dilerim“ ist Türkisch für „Entschuldigung“. | schwach belegt | [Busuu, „Sorry“ in 29 Sprachen](https://blog.busuu.com/sorry-in-different-languages/) führt „Özür dilerim“ für Türkisch. Ein Wörterbucheintrag wurde nicht gefunden. Deckt sich mit dem Spiel: Hakan hatte sich entschuldigt. |

## Entscheidungen

1. **Zahlen von heute:** eine feste Zahl mit Jahr, dazu der Hinweis auf die laufende Statistik.
2. **Tafel 2** nennt die vier Orte beim Namen, mit den Toten von Mölln (3) und Solingen (5).
   Dass in Hoyerswerda niemand starb, ist nicht belegt und steht deshalb nicht da.
3. **Tafel 7** heißt „Ralf und das Wort ‚Krüppel‘“.
4. **Tafel 8:** Das Aktionsprogramm und die Kritik an der akzeptierenden Jugendarbeit bleiben.
5. **Tafel 2** nennt die Zählung des BKA (210 Straftaten), nicht die engere des
   Verfassungsschutzes.
6. **Unbelegte Sätze bleiben** und stehen auf der Tafel unter „Ohne Beleg“ (Feld `unproven`).
   Die Markierung bleibt, bis jemand den Satz belegt oder streicht.
7. **Tafel 3** nennt alle drei Paragrafen, auch § 86a: Das Flugblatt nennt ihn der Sache nach
   (Kennzeichen). Erst ein gekürztes Zitat des Flugblatts lässt ihn fehlen.
8. **Tafel 2** nennt unter „Heute“ Hanau, nicht Halle: Der Anschlag von Halle galt einer
   Synagoge und gehört nicht zu Angriffen auf Unterkünfte. Namen von Opfern nennt die Tafel nicht.
9. **Tafel 12** nennt die zehn Ermordeten beim Namen, die Verurteilte nicht.
10. **Tafel 13** wird erst im Finale frei; ein früherer Auslöser ist nicht vorgesehen.
11. **Keine Tafel zur Arbeit** („Die nehmen uns die Arbeit weg.“): Die Belege reichen nicht (N.1),
    und fünfzehn Tafeln sind die Obergrenze.
12. **Der Zeitstrahl nennt keine Zahlen von Gewalttaten:** 1993 und 2025 lassen sich nicht direkt
    vergleichen (Tafel 4), und der Zeitstrahl hat keinen Platz für die Einschränkung. Er nennt nur
    den Wechsel der Zählweise 2001.

## Ohne Beleg / nicht geprüft

**Ohne Beleg markiert:** 4.4, 5.4a, 8.1, 9.2b, dazu aus 9.1a die Fernsehspots.

**Ungeklärt** (Aussagen dazu stehen auf keiner Tafel): 1.4 Herausgeber der Broschüre,
2.5 Anlass des Spiels, 3.5 Vorlage der Flugblätter, 9.2c Auftraggeber und Vertrieb.

**Nicht geprüft:** 3.2 Fundstelle BGBl. 1994 I S. 3186, 3.3 heutige Strafrahmen nach der
Änderung vom 20. März 2026, 8.4 Stand von „Demokratie leben!“ 2026.

**Glossar:** Schwach belegt ist G.9 (kein Wörterbuch), G.7 stützt sich auf Wikipedia und eine
Händlerseite. G.4 und G.5 belegt der Spieltext.
