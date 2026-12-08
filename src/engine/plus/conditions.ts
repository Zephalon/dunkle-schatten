// Spiel+: the conditions the text files name in words ("wenn es ist Abend"),
// each as a look at the game's state. The words are those of
// `public/assets/plus/index.json`; a condition without an entry here never
// holds, and the self-check reports it.
import type { Engine } from "../engine";

/** The evening has begun (DS:0x270e, set by f_1586_06b1). */
const EVENING = 0x270e;

/** What there is to talk about with Herr Becker (DS:0x271b): from 2 on he has offered to help Tom. */
const BECKER_TOPIC = 0x271b;

/** A flag of Spiel+ (`! name` in the text files) is set. */
const flag = (name: string) => (e: Engine) => e.plusFlag(name);
const not = (holds: (e: Engine) => boolean) => (e: Engine) => !holds(e);

export const CONDITIONS: Record<string, (e: Engine) => boolean> = {
  "es ist Abend": (e) => e.mem.get(EVENING) !== 0,
  "Jörg war bei Hakan": flag("joerg-hakan"),
  "Jörg war nicht bei Hakan": not(flag("joerg-hakan")),
  "Ralfs Gruppe ist eingeladen": flag("gruppe-eingeladen"),
  "Ralfs Gruppe ist nicht eingeladen": not(flag("gruppe-eingeladen")),
  "Karsten weiß vom Lager-Computer": flag("lager-computer"),
  "Herr Becker kann von Tom erzählen": (e) => e.plusFlag("tom-angerufen") && !e.plusFlag("tom-spaet") && !e.plusFlag("tom-bei-becker"),
  // The epilogue (tools/texte/rahmen.txt): what Karsten has asked and decided.
  "Tom ist angerufen": flag("tom-angerufen"),
  "Sefa wurde nach dem Bleiben gefragt": flag("sefa-bleibt"),
  "Frank wurde nach seiner Mutter gefragt": flag("frank-mutter"),
  "Frank wurde nach Herrn Hajem gefragt": flag("frank-hajem"),
  "Herr Hajem hat von sich erzählt": flag("hajem-geschichte"),
  "Frank wurde gefragt und Herr Hajem hat erzählt": (e) => e.plusFlag("frank-hajem") && e.plusFlag("hajem-geschichte"),
  "Karsten hat die Ohrfeige verziehen": flag("ohrfeige-angenommen"),
  "Karsten hat die Ohrfeige nicht verziehen": flag("ohrfeige-offen"),
  "Karsten hat den Vater nach der Angst gefragt": flag("vater-angst"),
  "Tom wartet abends auf den Anruf": (e) => e.mem.get(EVENING) !== 0 && CONDITIONS["Tom wartet auf den Anruf"](e),
  "Tom wartet auf den Anruf": (e) => e.plusFlag("tom-versprochen") && !e.plusFlag("tom-angerufen") && e.mem.get(BECKER_TOPIC) >= 2,
};
