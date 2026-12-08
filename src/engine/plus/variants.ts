// Spiel+: the variants of a text (tools/docs/remake/SPIELPLUS.md, "Varianten und Eskalation (T1)").
// `public/assets/plus/replies/<room>.json` holds, per place of the game, new
// stages beside the original's text; `npm run texts:build` writes the files
// from tools/texte/. Here the stage to speak is chosen. Pure functions over
// data and a state of their own: nothing of this is in the original.
import type { Scene } from "./scenes";
import type { FrameTexts } from "./tasks";
import type { DialogSegment, Token } from "../data";

export type Stage = { segments: DialogSegment[] };
/** The verbs a hotspot answers by itself, at their places in `Hotspot.replies`. */
export const REPLY_VERBS = ["", "use", "look", "talk", "take"] as const;
export type ReplyVerb = (typeof REPLY_VERBS)[number];
/** The verbs with a thing from the inventory that a hotspot can be given new answers to. */
export type ItemVerb = "give" | "useWith";
/** The verbs of a thing that opens and shuts without a word in the original (hotspot class 4): Karsten may remark on it. */
export const ACT_VERBS = ["open", "close"] as const;
export type ActVerb = (typeof ACT_VERBS)[number];
/**
 * Where a text is spoken: a hotspot's answer to a verb, or to a verb with an
 * item ("Gib Bohrmaschine an Mutter"), one of the room's dialogs, one of the
 * shared ones, the look at an item of the inventory, two items of the
 * inventory used together (`other`: the second one).
 */
export type Place =
  | { hotspot: number; verb: ReplyVerb }
  | { hotspot: number; verb: ActVerb }
  | { hotspot: number; verb: ItemVerb; item: number }
  | { dialog: number }
  | { global: number }
  | { item: number; verb: "look" }
  | { item: number; verb: "useWith"; other: number };
const PLACE_FIELDS = ["hotspot", "verb", "item", "dialog", "global", "other"] as const;
export type Mode = "escalate" | "cycle" | "random";
export type Variants = Partial<{ hotspot: number; verb: string; item: number; dialog: number; global: number; other: number }> & {
  mode: Mode;
  /** The count begins anew with every day of the game. */
  perDay: boolean;
  /** Limits: the days it holds on, and a condition in words (conditions.ts). */
  days?: number[];
  when?: string;
  /** "none": the original has no text here, the stages are all there is. Otherwise the original is the first stage. */
  original: { source: "none" | "reply" | "dialog" | "global"; index?: number };
  stages: Stage[];
};

/** How often a place was asked, on which day last, and what it said last. */
type Count = { n: number; day: number; last: number };
/** The state of Spiel+; it belongs to the game and is saved with it, beside the original's memory. */
/** `task`: the task of the notebook that is due, as its place in `TASKS` (tasks.ts). */
export type PlusState = { counts: Record<string, Count>; seed: number; flags: string[]; task: number };
export const newPlusState = (): PlusState => ({ counts: {}, seed: 1, flags: [], task: 0 });

/** The file of a room's variants is named like its logic file; this is the one of the shared texts. */
export const GLOBAL_KEY = "global";
/**
 * `replies`: the variants per file. The others are the original's own texts
 * as Spiel+ has them (patch.ts): `dialogs` the blocks of a room or the shared
 * ones by their number, `items` the texts of the items by their place in the
 * data, `streams` a hotspot's answers by its id.
 */
export type PlusData = {
  replies: Map<string, Variants[]>;
  dialogs: Map<string, Map<number, DialogSegment[]>>;
  items: Map<number, DialogSegment[]>;
  streams: Map<string, Map<number, (Token[] | null)[]>>;
  /** The scenes of a room by their names (src/engine/plus/scenes.ts says where they come in). */
  scenes: Map<string, Map<string, Scene>>;
  /** The texts of the notebook and the epilogue; null as long as none are built. */
  frame: FrameTexts | null;
};

const samePlace = (entry: Variants, place: Place): boolean => PLACE_FIELDS.every((field) => entry[field] === (place as Variants)[field]);

/** A generator of its own, so that the game's keeps the numbers it would draw without Spiel+. */
function draw(state: PlusState, below: number): number {
  state.seed = (Math.imul(state.seed, 0x19660d) + 0x3c6ef35f) >>> 0;
  return (state.seed >>> 16) % below;
}

/**
 * The entry that counts for a place now. Of several that hold, one with a
 * condition goes before one without, then the one with fewer days, then the
 * one that stands first (tools/texte/README.md, "Vorrang").
 */
export function entryFor(entries: readonly Variants[], place: Place, day: number, holds: (when: string) => boolean): Variants | null {
  const rank = (entry: Variants) => (entry.when ? 0 : 100) + (entry.days?.length ?? 50);
  return (
    entries
      .filter((entry) => samePlace(entry, place) && (!entry.days || entry.days.includes(day)) && (!entry.when || holds(entry.when)))
      .sort((a, b) => rank(a) - rank(b))[0] ?? null
  );
}

/**
 * The stage a place speaks this time, and the count goes on. Null: the
 * original's own text is due (or there is nothing new here), the engine then
 * does what it always did.
 */
export function nextStage(entries: readonly Variants[], place: Place, day: number, holds: (when: string) => boolean, state: PlusState): Stage | null {
  const entry = entryFor(entries, place, day, holds);
  if (!entry) return null;
  const own = entry.original.source === "none" ? 0 : 1;
  const total = own + entry.stages.length;
  if (!total) return null;
  const key = JSON.stringify([place, entry.days ?? null, entry.when ?? null]);
  const before = state.counts[key];
  const count: Count = before && !(entry.perDay && before.day !== day) ? before : { n: 0, day, last: -1 };
  let index: number;
  if (entry.mode === "cycle") index = count.n % total;
  else if (entry.mode === "random") {
    // Never the same twice in a row: drawn from the others.
    index = total === 1 ? 0 : draw(state, count.last < 0 ? total : total - 1);
    if (count.last >= 0 && index >= count.last) index++;
  } else index = Math.min(count.n, total - 1);
  state.counts[key] = { n: count.n + 1, day, last: index };
  return index < own ? null : entry.stages[index - own];
}
