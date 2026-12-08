// Monopol (room 10), the pub. Port of code segment 025e of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-09.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const TOM = 200;
const ANJA = 201;
const MIKE = 130;
const FRANK = 131;
/** Guests at the other tables; who is there changes from visit to visit. */
const GUESTS = { TABLE: 204, A: 202, B: 213, C: 215, D: 217 } as const;
/** The crowd of the evening when Frank and his friends are there. */
const FULL_HOUSE = [FRANK, 205, 207, 209, 211, GUESTS.A, GUESTS.B, GUESTS.D] as const;
const SPOT_AT_BAR = 3000;
/** Who is in the pub and what there is to talk about (DS:0x272d), with its counter (DS:0x272e). */
const STAGE = 0x272d;
const STAGE_TALKS = 0x272e;
const ITEM = { KEY: 13, NOTE: 16, MAP: 17, CRATE: 20, BALLPEN: 21 } as const;
const CODE = { ANJA_KNOWS: 10, GET_BALLPEN: 11, GET_MAP: 12, GIVE_NOTE: 13, GIVE_BALLPEN: 14, GET_KEY: 15 } as const;
const SLOTS = 10;
/**
 * Speaker slot 2 belongs to whoever sits at the table that evening. The
 * original writes that figure into the room's own speaker table (204b:0222),
 * where it stays until the next visit.
 */
const TABLE_SLOT = 2;
const MIKE_SITTING_FRAME = 7;

const vars = roomVars("monopol", () => ({
  /** State of the dialog callback per speaker slot: takes part, wanted and playing sequence (DS:0x18e0..0x18fd). */
  talk: Array.from({ length: SLOTS }, () => ({ present: false, sequence: 0, shown: 0 })),
}));

const startOver = (e: Engine) => e.mem.setAll([[STAGE_TALKS, 0], [STAGE, 1]]);
const atTable = (e: Engine, figure: number) => e.setSpeaker(TABLE_SLOT, figure);

/** Who else is there, one of six pictures (jump table at 025e:0357). */
const CROWDS: readonly { shown?: number; playing: readonly number[] }[] = [
  { shown: GUESTS.TABLE, playing: [GUESTS.B, GUESTS.C, GUESTS.A] },
  { playing: [GUESTS.B, GUESTS.C, GUESTS.D] },
  { shown: GUESTS.TABLE, playing: [GUESTS.D] },
  { playing: [GUESTS.A, GUESTS.D] },
  { shown: GUESTS.TABLE, playing: [GUESTS.A] },
  { playing: [GUESTS.A] },
];

/** Text codes of the room's dialogs (table at 025e:04d1). */
const ON_CODE: Record<number, (e: Engine) => void> = {
  [CODE.ANJA_KNOWS]: (e) => {
    e.mem.setAll([[0x2700, 0x20], [0x2703, 1], [0x2720, 0], [0x2717, 7], [STAGE_TALKS, 0], [STAGE, 1]]);
    e.walkTo(ANJA);
  },
  [CODE.GET_BALLPEN]: (e) => e.addItem(ITEM.BALLPEN),
  [CODE.GET_MAP]: (e) => {
    e.addItem(ITEM.MAP);
    e.mem.setAll([[STAGE, 1], [STAGE_TALKS, 0]]);
  },
  [CODE.GIVE_NOTE]: (e) => e.removeItem(ITEM.NOTE),
  [CODE.GIVE_BALLPEN]: (e) => e.removeItem(ITEM.BALLPEN),
  [CODE.GET_KEY]: (e) => e.addItem(ITEM.KEY),
};

export const monopol: RoomModule = {
  // f_025e_0175
  enter(e) {
    const stage = e.mem.get(STAGE);
    if (stage === 2) {
      atTable(e, TOM);
      e.playObject(TOM);
    } else if (stage === 3) {
      atTable(e, MIKE);
      e.showObject(MIKE, MIKE_SITTING_FRAME);
    } else if (stage === 4) {
      e.walkTo(SPOT_AT_BAR);
      atTable(e, FRANK);
      FULL_HOUSE.forEach((id) => e.playObject(id));
      e.showObject(GUESTS.TABLE);
      e.runDialogSequence(STAGE_TALKS, [5, 6]);
    } else if (stage >= 5 && stage <= 8 && !e.hasItem(ITEM.MAP)) {
      atTable(e, FRANK);
      e.playObject(FRANK);
    } else startOver(e);
    if (e.mem.get(STAGE) !== 4) {
      const crowd = CROWDS[e.random(0, CROWDS.length - 1)];
      if (crowd.shown !== undefined) e.showObject(crowd.shown);
      crowd.playing.forEach((id) => e.playObject(id));
    }
    e.playObject(ANJA);
  },

  // f_025e_0371: every figure that takes part follows the speaker (slot + 1).
  callback(e, type, arg) {
    const figure = (slot: number) => e.speakers[slot];
    if (type === DIALOG_EVENT.START) {
      vars(e).talk.forEach((t, slot) => Object.assign(t, { present: (arg & (2 << slot)) !== 0, sequence: 0, shown: 0 }));
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      vars(e).talk.forEach((t, slot) => {
        if (!t.present) return;
        Object.assign(t, { present: false, sequence: 0, shown: 0 });
        e.startSequence(figure(slot), 0);
      });
    } else if (type === DIALOG_EVENT.PAGE_BEGIN || type === DIALOG_EVENT.PAGE_READY) {
      vars(e).talk.forEach((t, slot) => {
        if (type === DIALOG_EVENT.PAGE_BEGIN && t.present) t.sequence = arg + 1;
        if (t.shown === t.sequence) return;
        t.shown = t.sequence;
        e.startSequence(figure(slot), t.sequence);
      });
    } else if (type === DIALOG_EVENT.CODE) ON_CODE[arg]?.(e);
  },

  handlers: {
    // Sprich mit Tom
    f_025e_000a(e) {
      e.runDialog(0);
      e.mem.setAll([[0x2714, 1], [STAGE_TALKS, 0], [STAGE, 1], [0x2724, 0], [0x271b, 1]]);
      return RESULT.DONE;
    },
    // Sprich mit Anja
    f_025e_0033(e) {
      const stage = e.mem.get(STAGE);
      if (stage === 6) {
        e.runDialog(16);
        e.mem.set(STAGE, 7);
      } else e.runDialog(stage === 1 ? e.random(1, 4) : 4);
      return RESULT.DONE;
    },
    // Sprich mit Mike
    f_025e_0070(e) {
      e.runDialog(8);
      e.mem.setAll([[0x2700, 0x24], [STAGE_TALKS, 0], [STAGE, 1]]);
      if (e.hasItem(ITEM.CRATE)) e.mem.setAll([[0x2724, 0], [0x271b, 6]]);
      return RESULT.DONE;
    },
    // Sprich mit Frank: he will draw a map and needs something to draw on and a pen.
    f_025e_00a5(e) {
      const stage = e.mem.get(STAGE);
      if (stage === 5) {
        e.runDialog(10);
        e.mem.set(STAGE, 6);
      } else if (stage === 7 && !e.hasItem(ITEM.BALLPEN)) e.runDialog(13);
      else if (stage === 6 || stage === 7) e.runDialog(e.hasItem(ITEM.NOTE) ? 11 : 12);
      else return RESULT.CONTINUE;
      return RESULT.DONE;
    },
    // Gib Kugelschreiber an Frank
    f_025e_010e(e) {
      e.runDialog(e.hasItem(ITEM.NOTE) ? 14 : 17);
      return RESULT.DONE;
    },
    // Gib Zettel an Frank
    f_025e_012e(e) {
      const stage = e.mem.get(STAGE);
      if (stage === 6) e.runDialog(15);
      else if (stage === 7) e.runDialog(e.hasItem(ITEM.BALLPEN) ? 15 : 17);
      else return RESULT.CONTINUE;
      return RESULT.DONE;
    },
    // Gib anything else an Frank
    f_025e_0165(e) {
      e.runDialog(18);
      return RESULT.DONE;
    },
  },
};
