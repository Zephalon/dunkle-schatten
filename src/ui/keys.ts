// The keys and mouse gestures "Komfort" adds to those of the original (Esc,
// Tab), tools/docs/remake/KONZEPT.md, "Tasten". The one place that names them:
// the shell acts on `KEYS`, the frame shows `KEY_HELP`.

export const KEYS = {
  /** The six verb buttons of the panel, row by row. */
  verbs: ["1", "2", "3", "4", "5", "6"],
  /** Held: the hotspots show. */
  spots: " ",
  quickSave: "F5",
  quickLoad: "F9",
  history: "l",
  /** Held: the game clock runs `FAST_FACTOR` times as fast. */
  fast: "v",
  /** Does what a click at the pointer does, for playing with Tab alone. */
  act: "Enter",
} as const;

export const FAST_FACTOR = 8;
/** A finger resting this long on a thing looks at it. */
export const LONG_PRESS_MS = 500;
/** An item of the panel moved this far, in pixels of the game screen, is being dragged. */
export const DRAG_START = 4;
/** A click on nothing in the picture shows the signs of the hotspots for this long. */
export const SPOTS_FLASH_MS = 1800;
/** What the recap after loading stays on screen, at most. */
export const RECAP_MS = 8000;

/** How often a running game looks for a new version of the remake (src/ui/update.ts). */
export const UPDATE_CHECK_MS = 60 * 60 * 1000;

/** Two clicks on a thing of the picture within this time are a double click. */
export const DOUBLE_CLICK_MS = 400;

export const KEY_HELP: readonly (readonly [keys: string, does: string])[] = [
  ["1 bis 6", "Verben des Panels"],
  ["Zeiger auf einem Verb", "Der Knopf leuchtet auf; das gewählte Verb bleibt umrandet"],
  ["Leertaste halten", "Hotspots zeigen"],
  ["Klick ins Leere", "Zeigt kurz, wo es etwas gibt"],
  ["Rechtsklick", "Betrachten"],
  ["Doppelklick", "Karsten kommt sofort an"],
  ["F5 und F9", "Schnell speichern und laden"],
  ["L", "Gesprächsverlauf"],
  ["V halten", "Vorspulen"],
  ["Tab, Umschalt+Tab, Enter", "Ohne Maus: von Ding zu Ding, zu Verben und Inventar, ausführen"],
  ["Gegenstand ziehen", "Benutzen mit einem Ding, einer Figur geben"],
  ["Finger", "Tippen zeigt, zweites Tippen führt aus, lange drücken betrachtet, Tippen ins Leere zeigt kurz die Hotspots, zwei Finger zeigen sie mit Namen"],
  ["Gamepad", "Stick: Zeiger, A: Klick, B: Betrachten, X: Hotspots, Y: Menü, LB und RB: von Ding zu Ding, RT: Vorspulen"],
];
