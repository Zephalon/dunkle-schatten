// Where the one saved game and the settings of the options menu live between
// visits: the browser's storage, in place of the original's files
// SAVEGAME.SAV and SAVEGAME.CFG. Storage can be missing or blocked; then
// both last for the session only. Beside them the remake keeps saved games of
// its own in slots (tools/docs/remake/KONZEPT.md, "Sichern"): the beginning of the
// day, and with "Komfort" the last room change, a quick save and a few the
// player fills, and the game as it last stood, with which the next visit goes on.
import { SAVE_VERSION, type Config, type SaveGame } from "../engine/engine";
import type { Uncovered } from "./Notebook";
import { PRESET_NAMES, SETTINGS_KEY, loadSettings, versionOf, type Preset } from "./settings";

const KEY = { game: "dunkle-schatten.save", config: "dunkle-schatten.config", slots: "dunkle-schatten.slots", resume: "dunkle-schatten.resume" } as const;
/**
 * Saved games belong to the version they were played in (flags and decisions
 * of Spiel+ mean nothing elsewhere): each version has its own. The extended
 * game keeps the names from before there was a choice.
 */
const versioned = (key: string, version: Preset = versionOf(loadSettings())): string => (version === "standard" ? key : `${key}.${version}`);

/** A saved game of the remake with what the frame shows of it; `shot` is a small picture of the room as a data URL. */
export type Slot = {
  game: SaveGame;
  day: number;
  room: string;
  ticks: number;
  shot?: string | null;
  /** Hotspots looked at so far, as `room:id` (the markers of those are dimmed). */
  looked?: string[];
  /** The last pages of speech before saving, shown again after loading. */
  last?: { speaker: string; text: string }[];
  /** The hints of the notebook uncovered for the task that is due. */
  hints?: Uncovered;
};
/**
 * The slots in the order the frame lists them. `auto`: the shell fills it by
 * itself. `comfort`: only with that switch; the beginning of the day is kept always.
 */
export const SLOTS = [
  { id: "day", name: "Tagesbeginn", auto: true, comfort: false },
  { id: "room", name: "Raumwechsel", auto: true, comfort: true },
  { id: "quick", name: "Schnell", auto: false, comfort: true },
  { id: "1", name: "Platz 1", auto: false, comfort: true },
  { id: "2", name: "Platz 2", auto: false, comfort: true },
  { id: "3", name: "Platz 3", auto: false, comfort: true },
] as const;
export type SlotId = (typeof SLOTS)[number]["id"];
export type Slots = Partial<Record<SlotId, Slot>>;

export function read<T>(key: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** Keeps a value; null gives it up. */
export function write(key: string, value: unknown): void {
  try {
    if (value) window.localStorage.setItem(key, JSON.stringify(value));
    else window.localStorage.removeItem(key);
  } catch {
    // kept by the engine until the page is left
  }
}

/** A saved game of another shape cannot be read; it stays in the storage until the next save. */
const readable = (game: SaveGame | undefined | null): game is SaveGame => game?.version === SAVE_VERSION;

export function loadSavedGame(): SaveGame | null {
  const game = read<SaveGame>(versioned(KEY.game));
  return readable(game) ? game : null;
}

export const storeSavedGame = (game: SaveGame | null) => write(versioned(KEY.game), game);

/** The slots that can be read; one of another shape is left out. */
export function loadSlots(): Slots {
  const stored = read<Slots>(versioned(KEY.slots)) ?? {};
  return Object.fromEntries(SLOTS.flatMap(({ id }) => (readable(stored[id]?.game) ? [[id, stored[id]]] : [])));
}

export const storeSlots = (slots: Slots) => write(versioned(KEY.slots), slots);

/** The game as it last stood, kept apart from the slots: it is written after every step of the game (tools/docs/remake/KONZEPT.md, "Weiterspielen"). */
export function loadResume(): Slot | null {
  const slot = read<Slot>(versioned(KEY.resume));
  return readable(slot?.game) ? slot : null;
}

export const storeResume = (slot: Slot | null) => write(versioned(KEY.resume), slot);

/** A game begun anew goes on from nowhere, whichever version is picked for it. */
export const forgetResumes = () => RESUME_KEYS.forEach((key) => write(key, null));

export function loadConfig(): Config | null {
  const config = read<Config>(KEY.config);
  return config && typeof config.speed === "number" && typeof config.mouse === "number" && config.text ? config : null;
}

export const storeConfig = (config: Config) => write(KEY.config, config);

// ---- backup as a file --------------------------------------------------------
// The browser may clear its storage. A backup file holds everything the game
// keeps there; reading one puts it back, and the page starts anew with it.

const BACKUP = { app: "dunkle-schatten", format: 1, name: "dunkle-schatten-sicherung.json" } as const;
export const BACKUP_NAME = BACKUP.name;
const GAME_KEYS = PRESET_NAMES.map((version) => versioned(KEY.game, version));
const SLOT_KEYS = PRESET_NAMES.map((version) => versioned(KEY.slots, version));
const RESUME_KEYS = PRESET_NAMES.map((version) => versioned(KEY.resume, version));
const BACKED_UP: readonly string[] = [...GAME_KEYS, ...SLOT_KEYS, ...RESUME_KEYS, KEY.config, SETTINGS_KEY];
type BackupFile = { app: string; format: number; entries: Record<string, unknown> };

export const exportBackup = (): string =>
  JSON.stringify({ app: BACKUP.app, format: BACKUP.format, entries: Object.fromEntries(BACKED_UP.map((key) => [key, read(key)])) } satisfies BackupFile);

/** Puts the entries of a backup file into the storage. "unreadable": not such a file; "version": its saved games are of another shape. */
export function importBackup(text: string): "done" | "unreadable" | "version" {
  let file: Partial<BackupFile> | null = null;
  try {
    file = JSON.parse(text) as Partial<BackupFile> | null;
  } catch {
    // not JSON
  }
  const entries = file?.entries;
  if (file?.app !== BACKUP.app || !entries || typeof entries !== "object") return "unreadable";
  const games = [...GAME_KEYS.map((key) => entries[key] as SaveGame | null), ...RESUME_KEYS.map((key) => (entries[key] as Slot | null)?.game), ...SLOT_KEYS.flatMap((key) => Object.values((entries[key] as Slots | null) ?? {}).map((slot) => slot?.game))];
  if (file.format !== BACKUP.format || games.some((game) => game && !readable(game))) return "version";
  for (const key of BACKED_UP) if (key in entries) write(key, entries[key]);
  return "done";
}
