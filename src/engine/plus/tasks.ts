// Spiel+: the notebook and the epilogue. The texts come from
// `tools/texte/rahmen.txt` (built to `public/assets/plus/frame.json`); here
// stands when a task of the notebook is done, as a look at the game's state.
//
// The tasks follow the game's one way through, a step of it each. The engine keeps the number of
// the task that is due (`PlusState.task`) and moves it on while the game
// rests; a condition is only asked once its task is due, so it may be one that
// does not hold for ever ("the toolbox is handed over").
import type { Engine } from "../engine";
import { ADDR } from "../memory";

/** The texts of the frame as `npm run texts:build` writes them. */
export type TaskText = { name: string; day: number; note: string; hints: string[] };
export type EpilogueBoard = { title: string; versions: { when?: string; paragraphs: string[] }[] };
export type FrameTexts = { epilogue: EpilogueBoard[]; tasks: TaskText[] };

const ITEM = {
  TOOLBOX: 1, TORCH: 2, TORCH_LOADED: 3, GLOVES: 4, KEYS: 5, KEY_RING: 6, AMPLIFIER: 7, DRILL: 8, BATTERY: 9, ACID: 10, MONEY: 11,
  NAILS: 12, KEY: 13, SPRAY_CANS: 14, LIGHT_ORGAN: 15, MAP: 17, MAGAZINE: 18, CRATE: 20, PEN: 21, SWEETS: 22,
} as const;
const ROOM = { YOUTH_CENTRE: 8, SHOP: 9, MONOPOL: 10, GARAGE: 13, FIRE: 15, HOSPITAL: 16, KIOSK: 17, SHED: 21, FINALE: 27 } as const;
/** State of a place on the town map (DS:0x26f6 + room): 0 hidden, 1 open, above that closed with a text. */
const PLACE_STATE = 0x26f6;
/** State of the torch in the shed (DS:0x2711): 2 it was tried and stays dark, 3 the shed is lit. */
const SHED_TORCH = { ADDR: 0x2711, DEAD: 2, LIT: 3 } as const;
/**
 * State bytes the rooms count their talks in, and the value each has once the talk the notebook waits for is over:
 * the rings at Jörg's door (strasse.ts), what ringing Sefa's bell leads to (ralf.ts sets 1 with the address),
 * the evening at home on day 2 (ADDR.STORY_SUB), Jörg (joerg.ts), Herr Becker's topic (conditions.ts),
 * the talks at the hospital (krankenhaus.ts), the errands at the garage and to Herr Strubick (schule.ts),
 * the graffiti (mauer.ts), the wood reached (wald.ts), mother's place in the kitchen (ADDR.MOTHER).
 */
const TALK = {
  RINGS: 0x2720, SEFA: 0x2719, JOERG: 0x2717, BECKER: 0x271b, HOSPITAL: 0x2722, GARAGE: 0x272b, STRUBICK: 0x272c, WALL: 0x2713, WOOD: 0x270d,
} as const;
const JOERG = { DAY_3: 4, DAY_4: 6 } as const;
const MOTHER_AWAY = 0x80;

type Done = (e: Engine) => boolean;
const has = (...items: number[]): Done => (e) => items.every((item) => e.hasItem(item));
const hasAny = (...items: number[]): Done => (e) => items.some((item) => e.hasItem(item));
const gave = (item: number): Done => (e) => !e.hasItem(item);
const place = (room: number) => (e: Engine) => e.mem.get(PLACE_STATE + room);
const onMap = (room: number): Done => (e) => place(room)(e) !== 0;
const closed = (room: number): Done => (e) => place(room)(e) > 1;
/** A state byte has come to `least` or beyond. */
const reached = (addr: number, least = 1): Done => (e) => e.mem.get(addr) >= least;
const either = (...ways: Done[]): Done => (e) => ways.some((way) => way(e));
/** The last task of a day: done when the next day has come. */
const nextDay: Done = () => false;

/** The tasks by their names in `rahmen.txt`, in the order of the game: one step of the way each. */
export const TASKS: readonly (readonly [name: string, day: number, done: Done])[] = [
  ["klaus", 1, onMap(ROOM.KIOSK)],
  ["werkzeug", 1, has(ITEM.TOOLBOX)],
  ["werkzeug-bringen", 1, gave(ITEM.TOOLBOX)],
  ["naegel-suchen", 1, onMap(ROOM.SHOP)],
  ["naegel-bestellen", 1, closed(ROOM.SHOP)],
  // The youth centre closes for the day once Klaus knows about the money.
  ["geld-klaus", 1, closed(ROOM.YOUTH_CENTRE)],
  ["geld-vater", 1, nextDay],
  ["joerg", 2, reached(TALK.RINGS)],
  ["schluessel-suchen", 2, has(ITEM.KEYS)],
  ["schluessel-bringen", 2, gave(ITEM.KEYS)],
  ["geld-mutter", 2, has(ITEM.MONEY)],
  ["naegel-holen", 2, has(ITEM.NAILS)],
  ["naegel-bringen", 2, gave(ITEM.NAILS)],
  ["ralf", 2, either(reached(TALK.SEFA), has(ITEM.DRILL))],
  ["bohrer", 2, has(ITEM.DRILL)],
  ["bohrer-bringen", 2, gave(ITEM.DRILL)],
  ["abend-mutter", 2, reached(ADDR.STORY_SUB, 1)],
  ["abend-vater", 2, reached(ADDR.STORY_SUB, 2)],
  ["bett-zwei", 2, nextDay],
  ["joerg-besuch", 3, reached(TALK.JOERG, JOERG.DAY_3)],
  ["ralf-besuch", 3, has(ITEM.LIGHT_ORGAN)],
  ["lichtorgel-bringen", 3, gave(ITEM.LIGHT_ORGAN)],
  ["anruf", 3, onMap(ROOM.MONOPOL)],
  ["tom", 3, reached(TALK.BECKER)],
  ["becker", 3, onMap(ROOM.FIRE)],
  ["brand", 3, onMap(ROOM.HOSPITAL)],
  ["krankenhaus", 3, reached(TALK.HOSPITAL)],
  ["bett-drei", 3, nextDay],
  ["geschenk-suesses", 4, has(ITEM.SWEETS)],
  ["geschenk-lesen", 4, has(ITEM.MAGAZINE)],
  ["besuch", 4, has(ITEM.KEY_RING)],
  ["joerg-lehre", 4, reached(TALK.JOERG, JOERG.DAY_4)],
  ["monopol", 4, onMap(ROOM.GARAGE)],
  ["werkstatt", 4, either(reached(TALK.GARAGE), has(ITEM.SPRAY_CANS))],
  ["becker-farbe", 4, either(reached(TALK.GARAGE, 2), has(ITEM.SPRAY_CANS))],
  ["strubick", 4, either(reached(TALK.STRUBICK), has(ITEM.SPRAY_CANS))],
  ["farbe", 4, has(ITEM.SPRAY_CANS)],
  ["mauer", 4, reached(TALK.WALL)],
  ["schulhof", 4, has(ITEM.AMPLIFIER)],
  ["verstaerker", 4, gave(ITEM.AMPLIFIER)],
  // The Monopol is open again when the amplifier is delivered and closes with Mike's promise.
  ["mike", 4, closed(ROOM.MONOPOL)],
  ["ruine", 4, has(ITEM.CRATE)],
  ["kiste-becker", 4, gave(ITEM.CRATE)],
  ["abend-vier", 4, nextDay],
  ["frank", 5, has(ITEM.KEY)],
  ["stift", 5, hasAny(ITEM.PEN, ITEM.MAP)],
  ["karte", 5, has(ITEM.MAP)],
  ["wald", 5, reached(TALK.WOOD)],
  ["schuppen", 5, (e) => e.room.index === ROOM.SHED],
  ["lampe", 5, hasAny(ITEM.TORCH, ITEM.TORCH_LOADED)],
  ["lampe-probieren", 5, either(reached(SHED_TORCH.ADDR, SHED_TORCH.DEAD), hasAny(ITEM.BATTERY, ITEM.TORCH_LOADED))],
  ["batterie", 5, hasAny(ITEM.BATTERY, ITEM.TORCH_LOADED)],
  ["lampe-laden", 5, has(ITEM.TORCH_LOADED)],
  ["licht", 5, reached(SHED_TORCH.ADDR, SHED_TORCH.LIT)],
  ["mutter-spuele", 5, either(reached(ADDR.MOTHER, MOTHER_AWAY), has(ITEM.GLOVES))],
  ["handschuhe", 5, has(ITEM.GLOVES)],
  ["glas", 5, has(ITEM.ACID)],
  ["fest", 5, (e) => e.room.index >= ROOM.FINALE],
];

/** The task due from `from` on: what is done, and what belonged to a day gone by, is passed. `TASKS.length`: nothing is left. */
export function taskDue(e: Engine, from: number): number {
  const day = e.mem.get(ADDR.DAY);
  let due = from;
  while (due < TASKS.length && (TASKS[due][1] < day || TASKS[due][2](e))) due++;
  return due;
}

/** Each board of the epilogue as this game ends: the first version whose condition holds, else the one without. */
export function epilogueFor(boards: readonly EpilogueBoard[], holds: (when: string) => boolean): { title: string; paragraphs: string[] }[] {
  return boards.map(({ title, versions }) => ({ title, paragraphs: versions.find(({ when }) => !when || holds(when))!.paragraphs }));
}
