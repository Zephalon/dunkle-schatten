// Krankenhaus (room 16), Sefa's ward. Port of code segment 0373 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-15.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const NURSE = 200;
const SEFA = 132;
/** Shown in the room data, taken away unless the nurse is there. */
const WITH_NURSE = 201;
const SPEAKER = { SEFA: 2, NURSE: 4 } as const;
/** What there is to do about Sefa (DS:0x2719), with its counter (DS:0x2722): 4 the nurse keeps watch, 5 Sefa is awake. */
const SEFA_STATE = 0x2719;
const TALKS = 0x2722;
const ITEM = { KEY_RING: 6, MAGAZINE: 18, SWEETS: 22 } as const;
const CODE = { GIVE_MAGAZINE: 10, GIVE_SWEETS: 11, GET_KEY_RING: 12, SEFA_READS: 13, SEFA_EATS: 14, STILL: 110 } as const;
/** First of Sefa's talk sequences: lying, with the magazine, with the sweets. */
const SEFA_BASE = { ABSENT: -1, LYING: 0, MAGAZINE: 3, SWEETS: 6 } as const;

const vars = roomVars("krankenhaus", () => ({
  /** State of the dialog callback (DS:0x192c..0x1932). */
  talk: { nurse: false, sefaBase: SEFA_BASE.ABSENT as number, sequence: 0, shown: 0 },
}));

export const krankenhaus: RoomModule = {
  // f_0373_004b
  enter(e) {
    vars(e).talk.sefaBase = SEFA_BASE.ABSENT;
    const state = e.mem.get(SEFA_STATE);
    if (state === 4) return e.playObject(NURSE);
    e.hideObject(WITH_NURSE);
    if (state === 5) e.playObject(SEFA);
  },

  // f_0373_00da: the nurse follows the speaker (slot + 1), Sefa plays base + slot + 1.
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) {
      Object.assign(vars(e).talk, {
        nurse: (arg & SPEAKER.NURSE) !== 0, sefaBase: arg & SPEAKER.SEFA ? SEFA_BASE.LYING : SEFA_BASE.ABSENT, sequence: 0, shown: 0,
      });
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (vars(e).talk.nurse) {
        Object.assign(vars(e).talk, { nurse: false, sequence: 0, shown: 0 });
        e.startSequence(NURSE, 0);
      }
      if (vars(e).talk.sefaBase < 0) return;
      e.startSequence(SEFA, vars(e).talk.sefaBase);
      vars(e).talk.sefaBase = SEFA_BASE.ABSENT;
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (vars(e).talk.shown === vars(e).talk.sequence) return;
      if (vars(e).talk.nurse) {
        vars(e).talk.shown = vars(e).talk.sequence;
        e.startSequence(NURSE, vars(e).talk.sequence);
      }
      if (vars(e).talk.sefaBase < 0) return;
      vars(e).talk.shown = vars(e).talk.sefaBase + vars(e).talk.sequence;
      e.startSequence(SEFA, vars(e).talk.shown);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.GIVE_MAGAZINE) {
        vars(e).talk.sefaBase = SEFA_BASE.MAGAZINE;
        e.removeItem(ITEM.MAGAZINE);
      } else if (arg === CODE.GIVE_SWEETS) {
        vars(e).talk.sefaBase = SEFA_BASE.SWEETS;
        e.removeItem(ITEM.SWEETS);
      } else if (arg === CODE.GET_KEY_RING) e.addItem(ITEM.KEY_RING);
      else if (arg === CODE.SEFA_READS) vars(e).talk.sefaBase = SEFA_BASE.MAGAZINE;
      else if (arg === CODE.SEFA_EATS) vars(e).talk.sefaBase = SEFA_BASE.SWEETS;
      else if (arg === CODE.STILL) vars(e).talk.sequence = 0;
    }
  },

  handlers: {
    // Sprich mit Krankenschwester
    f_0373_0006(e) {
      e.runDialogSequence(TALKS, [0, 1, 2]);
      e.mem.set(0x270f, 1);
      return RESULT.DONE;
    },
    // Sprich mit Sefa
    f_0373_0027(e) {
      e.runDialog(3);
      e.mem.setAll([[0x2708, 1], [0x2706, 0x14], [TALKS, 0], [SEFA_STATE, 7]]);
      return RESULT.DONE;
    },
  },
};
