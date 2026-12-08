// Mauer (room 12), the close view of the school wall. Port of code segment 02e5 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-11.json.

import type { RoomModule } from "../engine";
import { RESULT } from "../engine";
import { ADDR } from "../memory";

/** Karsten's arm with the spray can, the new picture and the old slogans' cover. */
const SPRAYING = 201;
const NEW_PICTURE = [200, 203] as const;
const ROOM_SCHOOL = 11;
const SCHOOL_EXIT = 200;
/** Karsten has no figure here; what he says hangs at a fixed place. */
const KARSTEN_TEXT = { x: 160, y: 64 } as const;
/** State of the graffiti (DS:0x2713). */
const WALL = 0x2713;
const STATE = { OLD: 0, PAINTED: 1, SPRAYING: 2, FINISHING: 3, DONE: 4 } as const;
/** Time Karsten sprays before the last strokes, in hundredths of a second. */
const SPRAY_TIME = 200;
const SEQUENCE_LAST_STROKES = 1;
const ANIM_EVENT_FINISHED = 102;

export const mauer: RoomModule = {
  // f_02e5_0071 up to its loop
  enter(e) {
    e.placeSpeaker(0, KARSTEN_TEXT);
  },

  // Loop of f_02e5_0071
  tick(e) {
    const m = e.mem;
    if (m.get(WALL) === STATE.SPRAYING) {
      if (e.timer100 <= SPRAY_TIME) return;
      m.set(WALL, STATE.FINISHING);
      e.startSequence(SPRAYING, SEQUENCE_LAST_STROKES);
    } else if (m.get(WALL) === STATE.DONE) {
      e.hideObject(SPRAYING);
      NEW_PICTURE.forEach((id) => e.showObject(id));
      m.setAll([[0x2724, 0], [0x271b, 5], [ADDR.STORY_SUB, 0], [ADDR.STORY, 7]]);
      // The original redraws the picture here and gives the pointer back (f_0eb9_1917, f_0eb9_18a4).
      e.lockInput(false);
      e.showPointer();
      m.set(WALL, STATE.PAINTED);
    }
  },

  // f_02e5_017c
  animation(e, _object, event) {
    if (event === ANIM_EVENT_FINISHED) e.mem.set(WALL, STATE.DONE);
  },

  handlers: {
    // Benutze Spraydose (mit Mauer): Karsten paints over the slogans, the player can only watch.
    f_02e5_0008(e) {
      if (e.mem.get(WALL) !== STATE.OLD) {
        e.runDialog(2);
        return RESULT.DONE;
      }
      e.mem.set(WALL, STATE.SPRAYING);
      e.playObject(SPRAYING);
      e.timer100 = 0;
      e.lockInput(true);
      e.hidePointer();
      return 1;
    },
    // Betrachte Mauer
    f_02e5_0042(e) {
      e.runDialog(e.mem.get(WALL) !== STATE.OLD ? 1 : 0);
      return RESULT.DONE;
    },
    // Betrachte Schulhof: back to the yard
    f_02e5_005d(e) {
      e.goToRoom(ROOM_SCHOOL, SCHOOL_EXIT);
      return RESULT.DONE;
    },
  },
};
