# Reverse-Engineering-Skripte

Alles, was die Originaldateien von *Dunkle Schatten* öffnet: Entpacken, Extrahieren,
Disassemblieren, Dekompilieren und die Tonprüfung gegen die Originaltreiber. Welches Skript
was tut und wie man die Kette nachvollzieht, steht in
[`../docs/re/WERKZEUGE.md`](../docs/re/WERKZEUGE.md); die Formate in
[`../docs/re/DATEN.md`](../docs/re/DATEN.md), das Verhalten des Programms in
[`../docs/re/PROGRAMM.md`](../docs/re/PROGRAMM.md).

Alle Skripte laufen mit `.venv/bin/python` (siehe `../requirements.txt`); `npm run extract`
startet die Extraktion in der richtigen Reihenfolge. Die Ausgabe unter
`public/assets/extracted/` ist abgeleitet und eingecheckt, damit das Spiel ohne Originale
läuft. Kontrollbilder und Berichte gehen nach `tools/_debug/` (nicht versioniert). Die
Originale selbst dürfen nicht weitergegeben werden.
