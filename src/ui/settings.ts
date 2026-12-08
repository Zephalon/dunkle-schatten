// The switches of the remake's frame and what they come to (tools/docs/remake/KONZEPT.md, "Fassungen").
// Plain data and functions: nothing here touches the page when the module is
// loaded, so the story tests can bundle it (tools/_story.mjs).

import type { Volumes } from "../audio/driver";

export const SETTINGS_KEY = "dunkle-schatten.settings";

/** Switches of the frame; picture and sound default to the original on a 4:3 monitor. */
export type Settings = {
  /** 320×200 with square pixels (8:5) instead of stretched to 4:3 as a CRT showed mode 13h. */
  square: boolean;
  scanlines: boolean;
  /** Sounds and music. */
  sound: boolean;
  /** How loud music, sounds and both together are, 0..1; the original has no such controls. */
  volume: Volumes;
  /** Milder picture effects at a room change; not set, it follows what the system asks for. */
  reducedMotion?: boolean;
  /** The game clock runs this many times faster. */
  speed: number;
  /** Karsten does not leave the room by himself after a talk. */
  stayAfterTalk: boolean;
  /** The extension Spiel+. */
  plus: boolean;
  /** All helps of handling behind one switch. */
  comfort: boolean;
  /** Markers on the hotspots stay; only with `comfort`. */
  hotspotsAlways: boolean;
  /** The boards "Damals – heute" and the glossary. */
  context: boolean;
  /** The plain port: overrides the five switches of `OVERRIDDEN` without changing what they are set to. */
  asIn1994: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  square: false,
  scanlines: false,
  sound: true,
  volume: { music: 1, effects: 1, master: 1 },
  speed: 1,
  stayAfterTalk: false,
  plus: true,
  comfort: true,
  hotspotsAlways: false,
  context: true,
  asIn1994: false,
};

/** The switches "Wie 1994" holds off while it is on. */
export const OVERRIDDEN = ["plus", "comfort", "hotspotsAlways", "context", "stayAfterTalk"] as const satisfies readonly (keyof Settings)[];

/** The three presets (tools/docs/remake/KONZEPT.md, "Fassungen"), each as its difference to the defaults. */
export const PRESETS = {
  standard: {},
  original: { plus: false },
  "1994": { asIn1994: true },
} as const satisfies Record<string, Partial<Settings>>;
export type Preset = keyof typeof PRESETS;
export const PRESET_NAMES = Object.keys(PRESETS) as Preset[];

/**
 * The version a game is played in: picked at the start (src/ui/Notice.tsx),
 * fixed while the game runs, and what its saved games belong to.
 */
export const VERSION_SWITCHES = ["plus", "asIn1994"] as const satisfies readonly (keyof Settings)[];
export const versionOf = (settings: Settings): Preset => (settings.asIn1994 ? "1994" : settings.plus ? "standard" : "original");
export const VERSION_NAMES: Record<Preset, string> = { standard: "Erweitert", original: "Original", "1994": "Wie 1994" };

/** A preset sets the switches of the game and leaves picture, sound and clock as they are in `base`. */
export const presetSettings = (name: Preset, base: Settings = DEFAULT_SETTINGS): Settings => ({
  ...base,
  ...Object.fromEntries([...OVERRIDDEN, "asIn1994" as const].map((key) => [key, DEFAULT_SETTINGS[key]])),
  ...PRESETS[name],
});

/**
 * The settings as they take effect. Everything that acts on a switch asks
 * here, never the saved values: "Wie 1994" turns the overridden ones off,
 * the hotspot markers need comfort, and milder effects follow the system
 * until the switch is touched.
 */
export function effective(settings: Settings): Settings & { reducedMotion: boolean } {
  const held = settings.asIn1994 ? Object.fromEntries(OVERRIDDEN.map((key) => [key, false])) : {};
  const now: Settings = { ...settings, ...held };
  return { ...now, hotspotsAlways: now.comfort && now.hotspotsAlways, reducedMotion: now.reducedMotion ?? systemReducesMotion() };
}

/** What the system says its user wants (`prefers-reduced-motion`); false where there is no page to ask. */
const systemReducesMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Sets what the engine itself knows of the switches: its own comfort
 * (`Engine.comfort`) and the texts of Spiel+ (`Engine.plus`), which it has
 * only while that switch takes effect. `plus` is what was loaded, null if nothing.
 */
export function applySettings<P>(engine: { comfort: { instantSkip: boolean; stayAfterTalk: boolean; directStart: boolean }; plus: P | null }, settings: Settings, plus: P | null): void {
  const now = effective(settings);
  Object.assign(engine.comfort, { instantSkip: now.comfort, stayAfterTalk: now.stayAfterTalk, directStart: now.comfort });
  engine.plus = now.plus ? plus : null;
}

/**
 * Saved switches; storage can be missing or blocked, then the defaults apply,
 * as they do for a field a saved set does not have yet. The address overrides
 * them: `?preset=1994` takes a preset, `?stay=1` forces that switch on,
 * `?speed=20` sets the clock (for tools/ui_story.mjs).
 */
export function loadSettings(): Settings {
  const query = new URLSearchParams(window.location.search);
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
  } catch {
    // keep the defaults
  }
  const preset = query.get("preset") as Preset | null;
  const stored = { ...DEFAULT_SETTINGS, ...saved, volume: { ...DEFAULT_SETTINGS.volume, ...saved.volume } };
  const settings: Settings = {
    ...(preset && preset in PRESETS ? presetSettings(preset, stored) : stored),
    ...(query.has("stay") ? { stayAfterTalk: true } : {}),
    ...(query.has("speed") ? { speed: Number(query.get("speed")) } : {}),
  };
  return { ...settings, speed: Math.max(1, Number(settings.speed) || 1) };
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // not saved, the switch still works for this visit
  }
}
