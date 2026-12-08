// Bei Ralf (room 5). Port of code segment 0140 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-04.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const RALF = 128;
const ITEM_15 = 15;
/** What Ralf has to say: 0 the first talk, 1 a reminder, 2 nothing new (DS:0x2718). */
const RALF_TOPIC = 0x2718;
const TOPIC_DONE = 2;
const SPEAKER_RALF = 2;
const CODE = { WALK_TO_RALF: 10, GET_ITEM: 11, RALF_STILL: 0x6e } as const;
const FACING_AT_RALF = 3;
const vars = roomVars("ralf", () => ({
  /** State of the dialog callback (DS:0x18a6..0x18aa). */
  talk: { withRalf: false, sequence: -1, shown: -1 },
}));

export const ralf: RoomModule = {
  // f_0140_0057
  enter(e) {
    e.startSequence(RALF, 0);
  },

  // f_0140_00bb: Ralf's sequence follows the speaker (slot + 1).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { withRalf: (arg & SPEAKER_RALF) !== 0, sequence: -1, shown: -1 });
    else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (!vars(e).talk.withRalf) return;
      Object.assign(vars(e).talk, { withRalf: false, sequence: 0, shown: 0 });
      e.startSequence(RALF, 0);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      if (vars(e).talk.withRalf) vars(e).talk.sequence = arg + 1;
    } else if (type === DIALOG_EVENT.PAGE_READY) {
      if (vars(e).talk.shown === vars(e).talk.sequence) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      e.startSequence(RALF, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.WALK_TO_RALF) e.walker?.start(RALF, FACING_AT_RALF);
      else if (arg === CODE.GET_ITEM) {
        e.addItem(ITEM_15);
        e.mem.setAll([[0x26fb, 0x18], [0x2721, 0], [RALF_TOPIC, TOPIC_DONE]]);
      } else if (arg === CODE.RALF_STILL) vars(e).talk.sequence = 0;
    }
  },

  handlers: {
    // Sprich mit Ralf
    f_0140_0009(e) {
      const topic = e.mem.get(RALF_TOPIC);
      if (topic === 0) {
        e.runDialog(0);
        e.mem.setAll([[0x26fb, 0x18], [0x2704, 1], [0x2722, 0], [0x2719, 1], [0x2721, 0], [RALF_TOPIC, TOPIC_DONE]]);
      } else if (topic === 1) e.runDialog(1);
      else return RESULT.CONTINUE;
      return RESULT.DONE;
    },
  },
};
