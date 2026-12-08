import { roomVars } from "../engine";
// Brand (room 15), Bogenstraße on the evening of the fire. Port of code segment 035c of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-14.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { startEvening } from "../globals";

/** The two people Karsten talks to (speaker slots 1 and 2). */
const SPEAKERS = [200, 207] as const;
const SPEAKER_MASK = 6;
/** Fire, firemen and onlookers; the last three are still pictures. */
const SCENE_PLAYING = [200, 201, 203, 205, 207, 209] as const;
const SCENE_SHOWN = [211, 212, 213] as const;
const SPOT = 3000;
/** What ringing Sefa's bell leads to (DS:0x2719), with its counter (DS:0x2722); 4 and up: the fire has happened. */
const BELL = 0x2719;
const RINGS = 0x2722;
const AFTER_FIRE = 4;

const vars = roomVars("brand", () => ({
  /** State of the dialog callback (DS:0x1926..0x192a). */
  talk: { present: false, sequence: 0, shown: 0 },
}));

export const brand: RoomModule = {
  // f_035c_0009: the scene plays once.
  enter(e) {
    if (e.mem.get(BELL) >= AFTER_FIRE) return;
    SCENE_PLAYING.forEach((id) => e.playObject(id));
    SCENE_SHOWN.forEach((id) => e.showObject(id));
    e.mem.setAll([[RINGS, 0], [BELL, AFTER_FIRE]]);
    startEvening(e);
    e.mem.set(0x2706, 1);
    e.walkTo(SPOT);
    e.runDialog(0);
  },

  // f_035c_00dd: both follow the speaker (slot + 1).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { present: (arg & SPEAKER_MASK) !== 0, sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (!vars(e).talk.present) return;
      vars(e).talk.present = false;
      SPEAKERS.forEach((id) => e.playObject(id));
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (!vars(e).talk.present || vars(e).talk.shown === vars(e).talk.sequence) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      SPEAKERS.forEach((id) => e.startSequence(id, vars(e).talk.sequence));
    }
  },

  handlers: {},
};
