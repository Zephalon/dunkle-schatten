// Ruine (room 18), outside the ruin in the wood. Port of code segment 03b9 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-17.json.

import type { RoomModule } from "../engine";
import { RESULT } from "../engine";

const ENTRANCE = 103;
const CAR = [201, 200] as const;
const WAY_TO_SHED = 101;
/** Who is at the ruin (DS:0x271d): 0 the car is there, 1 nobody, 2 voices come from inside. */
const RUIN = 0x271d;
const EMPTY = 1;
const VOICES = 2;
/** The voices' text hangs over the ruin (speaker slots 3 and 4). */
const VOICE_PLACES = [[3, { x: 165, y: 50 }], [4, { x: 130, y: 50 }]] as const;
const VOICE_DIALOGS = [0, 2] as const;

export const ruine: RoomModule = {
  // f_03b9_003e
  enter(e) {
    const state = e.mem.get(RUIN);
    if (state !== 0 && state !== VOICES) return;
    if (state === VOICES) {
      VOICE_PLACES.forEach(([slot, at]) => e.placeSpeaker(slot, at));
      e.playBackground(...VOICE_DIALOGS, true);
    }
    e.playObject(ENTRANCE);
    e.playObject(CAR[0]);
    e.showObject(CAR[1]);
  },

  handlers: {
    // Gehe durch Eingang: only when nobody is there
    f_03b9_0003(e) {
      if (e.mem.get(RUIN) === EMPTY) return RESULT.CONTINUE;
      e.runDialog(5);
      return RESULT.DONE;
    },
    // Betrachte / Benutze Landkarte: Karsten takes the way to the shed.
    f_03b9_001e(e) {
      e.runDialog(6);
      e.walkTo(WAY_TO_SHED);
      e.sendThrough(WAY_TO_SHED);
      return RESULT.DONE;
    },
  },
};
