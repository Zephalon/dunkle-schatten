// Bogenstraße (room 14), in front of Sefa's house. Port of code segment 0333 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-13.json.

import { HIDDEN_FRAME } from "../anim";
import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const SEFA = 132;
/** What Sefa throws, and Karsten catching it: an object that stands in for his figure. */
const THROWN = 201;
const KARSTEN_CATCHES = 202;
const ITEM_8 = 8;
/** What ringing the bell leads to (DS:0x2719), with its counter (DS:0x2722). */
const BELL = 0x2719;
const RINGS = 0x2722;
const SEQUENCE = { COMES_OUT: 3, GOES_IN: 4, THROWS: 5, STANDS: 6 } as const;
const ANIM_EVENT = { THROWN: 100, IN_REACH: 101, CAUGHT: 102, DONE: 103 } as const;
const CODE = { SEFA_COMES: 10, SEFA_THROWS: 12, CATCH: 13, SEFA_STANDS: 14, SEFA_GOES: 15, GET_ITEM: 16, SEFA_STILL: 110 } as const;
/** Progress of the throw (DS:0x191e): the page with the catch and the flying thing arrive in either order. */
const THROW = { NONE: 0, STARTED: 1000, PAGE_WAITS: 1001, IN_REACH: 1002 } as const;
/** Dialogs per value of BELL: one per ring, staying on the last. */
const BELL_DIALOGS: Record<number, readonly number[]> = { 2: [1, 4, 5], 3: [2, 3], 8: [6, 7] };

const vars = roomVars("bogenstrasse", () => ({
  /** State of the dialog callback (DS:0x1920..0x1924). */
  talk: { present: false, sequence: 0, shown: 0 },
  thrown: THROW.NONE as number,
}));

/** f_0333_00d9: Karsten's figure gives way to the object that shows him catching. */
const startCatch = (e: Engine) => {
  e.playObject(KARSTEN_CATCHES);
  e.karstenVisible = false;
};
const sefaPlays = (e: Engine, sequence: number) => {
  vars(e).talk.sequence = vars(e).talk.shown = sequence;
  e.startSequence(SEFA, sequence);
};

export const bogenstrasse: RoomModule = {
  // f_0333_00e8: events of the scripts of the throw.
  animation(e, _object, event) {
    if (event === ANIM_EVENT.THROWN) {
      e.showObject(THROWN, HIDDEN_FRAME);
      e.startSequence(THROWN, 0);
    } else if (event === ANIM_EVENT.IN_REACH) {
      if (vars(e).thrown === THROW.PAGE_WAITS) startCatch(e);
      vars(e).thrown = THROW.IN_REACH;
    } else if (event === ANIM_EVENT.CAUGHT) e.hideObject(THROWN);
    else if (event === ANIM_EVENT.DONE) {
      vars(e).thrown = THROW.NONE;
      e.showText();
      e.hideObject(KARSTEN_CATCHES);
      e.karstenVisible = true;
    }
  },

  // f_0333_015c: Sefa follows the speaker (slot + 1) once he has come out.
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { present: false, sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (!vars(e).talk.present || vars(e).talk.shown === vars(e).talk.sequence) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      e.startSequence(SEFA, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.SEFA_COMES) {
        e.walkTo(SEFA);
        e.showObject(SEFA);
        sefaPlays(e, SEQUENCE.COMES_OUT);
        vars(e).talk.present = true;
      } else if (arg === CODE.SEFA_THROWS) {
        vars(e).talk.sequence = SEQUENCE.THROWS;
        vars(e).thrown = THROW.STARTED;
      } else if (arg === CODE.CATCH) {
        if (vars(e).thrown === THROW.IN_REACH) startCatch(e);
        else vars(e).thrown = THROW.PAGE_WAITS;
        e.hideText();
      } else if (arg === CODE.SEFA_STANDS) vars(e).talk.sequence = SEQUENCE.STANDS;
      else if (arg === CODE.SEFA_GOES) {
        sefaPlays(e, SEQUENCE.GOES_IN);
        vars(e).talk.present = false;
      } else if (arg === CODE.GET_ITEM) {
        vars(e).talk.sequence = SEQUENCE.STANDS;
        e.addItem(ITEM_8);
      } else if (arg === CODE.SEFA_STILL) vars(e).talk.sequence = 0;
    }
  },

  handlers: {
    // Benutze Klingel
    f_0333_000d(e) {
      const state = e.mem.get(BELL);
      if (state === 0) return RESULT.CONTINUE;
      if (state === 1) {
        e.runDialog(0);
        e.mem.setAll([[RINGS, 0], [BELL, 2]]);
      } else if (BELL_DIALOGS[state]) e.runDialogSequence(RINGS, BELL_DIALOGS[state]);
      return RESULT.DONE;
    },
  },
};
