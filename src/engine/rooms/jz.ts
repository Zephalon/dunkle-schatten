import { roomVars } from "../engine";
// Jugendzentrum (rooms 8, 24, 25, 26: the same place on different days, each
// with its own chunk). Port of code segment 01ad of XP01.
// Dialog numbers index section 3 of the room chunks, see logic/room-07.json
// and room-23.json to room-25.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { startEvening } from "../globals";

/** The two people Karsten talks to: speaker slots 1 and 2. */
const KLAUS = 200;
const HEIKE = 207;
const SPEAKER = { KLAUS: 2, HEIKE: 4 } as const;
/** A visitor who walks in during some talks, a side figure on its own graph. */
const VISITOR = 202;
const VISITOR_GRAPH = 1;
const NODE = { DOOR: 300, INSIDE: 301 } as const;
const FACING_RIGHT = 1;
/** Where Karsten walks to when a talk starts, by who takes part. */
const SPOT = { ALONE: 3002, BOTH: 3000 } as const;
/** People in the background who are there on every visit. */
const REGULARS = [203, 205, 206, 209, 210] as const;
/** Two more who come and go. */
const GUESTS = [212, 213] as const;
/** How far things have got at the youth centre (DS:0x271c). */
const STAGE = 0x271c;
/** Visits since the stage changed (DS:0x272a). */
const VISITS = 0x272a;
const ITEM = { ONE: 1, SEVEN: 7, EIGHT: 8, TEN: 10, TWELVE: 12, FIFTEEN: 15 } as const;
const SEQUENCE = { IDLE: 0, TAKES: 4, KLAUS_SPECIAL: 5 } as const;
const CODE = {
  GIVE_1: 10, GIVE_12: 11, GIVE_8: 12, GIVE_15: 13, GIVE_7: 14, GIVE_10: 15,
  KLAUS_SPECIAL: 16, VISITOR_COMES: 17, BOTH_STILL: 110,
} as const;
/** Small talk without news: one of two groups of four dialogs. */
const SMALL_TALK = [[9, 12], [19, 22]] as const;

const vars = roomVars("jz", () => ({
  /** State of the dialog callback: who takes part and each one's wanted and playing sequence (DS:0x18c2..0x18cc). */
  talk: {
    klaus: { present: false, sequence: 0, shown: 0 },
    heike: { present: false, sequence: 0, shown: 0 },
  },
}));
type Listener = ReturnType<typeof vars>["talk"]["klaus"];

const smallTalk = (e: Engine) => {
  const [first, last] = SMALL_TALK[e.random(0, 1)];
  e.runDialog(e.random(first, last));
};
/** One, the other or both of the guests are there. */
const someGuests = (e: Engine) => {
  const who = e.random(1, 3);
  if (who !== 2) e.playObject(GUESTS[0]);
  if (who !== 1) e.playObject(GUESTS[1]);
};
const bothGuests = (e: Engine) => GUESTS.forEach((id) => e.playObject(id));

/** f_01ad_033c: Karsten hands a thing over; whoever he talks to takes it. */
const give = (e: Engine, item: number) => {
  e.removeItem(item);
  (vars(e).talk.klaus.present ? vars(e).talk.klaus : vars(e).talk.heike).sequence = SEQUENCE.TAKES;
};

const show = (e: Engine, id: number, who: Listener) => {
  who.shown = who.sequence;
  e.startSequence(id, who.sequence);
};

/** What happens on entering, by stage (jump table at 01ad:0325). */
const ARRIVAL: Record<number, (e: Engine) => void> = {
  0: (e) => {
    e.runDialog(0);
    e.mem.setAll([
      [VISITS, 0], [STAGE, 1], [0x271e, 0], [0x2715, 0x80], [0x271f, 0], [0x2716, 0x80], [0x2726, 0], [0x2725, 9],
      [0x26fc, 1], [0x2701, 1], [0x2704, 1], [0x2707, 1], [0x2730, 0x10],
    ]);
  },
  1: (e) => {
    e.runDialog(e.hasItem(ITEM.ONE) ? 2 : 1);
    bothGuests(e);
  },
  2: (e) => {
    e.hideObject(214);
    e.runDialog(3);
    e.mem.setAll([[0x271f, 0], [0x2716, 1], [VISITS, 0], [STAGE, 3], [0x2712, 3], [0x26fe, 6]]);
    startEvening(e);
    bothGuests(e);
  },
  3: (e) => {
    e.hideObject(214);
    e.hideObject(215);
    e.runDialog(5);
    bothGuests(e);
  },
  4: (e) => {
    e.hideObject(216);
    e.runDialog(e.hasItem(ITEM.EIGHT) ? 7 : 6);
    bothGuests(e);
  },
  5: (e) => {
    if (e.hasItem(ITEM.FIFTEEN)) e.runDialog(8);
    else smallTalk(e);
    someGuests(e);
  },
  6: (e) => {
    const visits = e.mem.get(VISITS) + 1;
    e.mem.set(VISITS, visits);
    // The room empties from visit to visit.
    if (visits === 1 || visits === 2) e.hideObject(218);
    if (visits <= 3) e.hideObject(219);
    else e.mem.set(VISITS, 4);
    if (e.hasItem(ITEM.SEVEN)) e.runDialog(14);
    else {
      e.hideObject(217);
      smallTalk(e);
    }
    someGuests(e);
  },
  7: (e) => {
    if (e.mem.get(0x2714) === 4) {
      e.runDialog(15);
      e.mem.setAll([[0x272e, 0], [0x272d, 5], [0x2700, 1], [0x2714, 1]]);
    } else smallTalk(e);
    someGuests(e);
  },
  // Room -1: the game ends here if the evening was never reached.
  8: (e) => e.endGame(),
};

/** Text codes of the room's dialogs (table at 01ad:05ac). */
const ON_CODE: Record<number, (e: Engine) => void> = {
  [CODE.GIVE_1]: (e) => {
    give(e, ITEM.ONE);
    e.mem.setAll([[0x26fe, 2], [0x272f, 0], [0x2729, 1], [VISITS, 0], [STAGE, 3], [0x2712, 1]]);
  },
  [CODE.GIVE_12]: (e) => {
    give(e, ITEM.TWELVE);
    e.mem.setAll([[VISITS, 0], [STAGE, 4]]);
    if (e.mem.get(0x26fb) !== 0) e.mem.set(0x26fb, 1);
    e.mem.set(0x2730, 0x11);
  },
  [CODE.GIVE_8]: (e) => {
    give(e, ITEM.EIGHT);
    startEvening(e);
    e.mem.setAll([
      [0x271e, 0], [0x2715, 3], [0x271f, 0], [0x2716, 2], [0x2726, 0], [0x2725, 3], [0x2722, 0], [0x2719, 8],
      [VISITS, 0], [STAGE, 5],
    ]);
  },
  [CODE.GIVE_15]: (e) => {
    give(e, ITEM.FIFTEEN);
    e.mem.setAll([[VISITS, 0], [STAGE, 6], [0x272e, 0], [0x272d, 2], [0x2730, 0x12]]);
  },
  [CODE.GIVE_7]: (e) => {
    give(e, ITEM.SEVEN);
    e.mem.setAll([[0x271d, 1], [0x26fe, 6], [0x2700, 1], [0x272e, 0], [0x272d, 3], [VISITS, 0], [STAGE, 7]]);
  },
  [CODE.GIVE_10]: (e) => give(e, ITEM.TEN),
  [CODE.KLAUS_SPECIAL]: (e) => void (vars(e).talk.klaus.sequence = SEQUENCE.KLAUS_SPECIAL),
  [CODE.VISITOR_COMES]: (e) => {
    e.placeActor(VISITOR, VISITOR_GRAPH, NODE.DOOR, FACING_RIGHT);
    e.walkActor(VISITOR, NODE.INSIDE, FACING_RIGHT);
  },
  [CODE.BOTH_STILL]: (e) => void (vars(e).talk.klaus.sequence = vars(e).talk.heike.sequence = SEQUENCE.IDLE),
};

export const jz: RoomModule = {
  // f_01ad_000f
  enter(e) {
    ARRIVAL[e.mem.get(STAGE)]?.(e);
    REGULARS.forEach((id) => e.playObject(id));
  },

  // f_01ad_035f: Klaus and Heike each follow the speaker (slot + 1) while they take part.
  callback(e, type, arg) {
    const { klaus, heike } = vars(e).talk;
    if (type === DIALOG_EVENT.START) {
      const both = SPEAKER.KLAUS | SPEAKER.HEIKE;
      e.walkTo({ 0: SPOT.ALONE, [SPEAKER.KLAUS]: KLAUS, [SPEAKER.HEIKE]: HEIKE, [both]: SPOT.BOTH }[arg & both] ?? SPOT.ALONE);
      Object.assign(klaus, { present: (arg & SPEAKER.KLAUS) !== 0, sequence: 0, shown: 0 });
      Object.assign(heike, { present: (arg & SPEAKER.HEIKE) !== 0, sequence: 0, shown: 0 });
      if (klaus.present) e.playObject(KLAUS);
      if (heike.present) e.playObject(HEIKE);
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (klaus.present) {
        Object.assign(klaus, { present: false, sequence: 0, shown: 0 });
        e.startSequence(KLAUS, SEQUENCE.IDLE);
      }
      if (!heike.present) return;
      Object.assign(heike, { present: false, sequence: 0 });
      show(e, HEIKE, heike);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      klaus.sequence = heike.sequence = arg + 1;
    } else if (type === DIALOG_EVENT.PAGE_READY) {
      if (klaus.present && klaus.shown !== klaus.sequence) show(e, KLAUS, klaus);
      if (heike.present && heike.shown !== heike.sequence) show(e, HEIKE, heike);
    } else if (type === DIALOG_EVENT.CODE) ON_CODE[arg]?.(e);
  },

  handlers: {},
};
