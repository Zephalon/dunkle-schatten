// Stammtisch (room 22), father's regulars' table. Port of code segment 03e6 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-21.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";

const REGULARS = [200, 202, 204] as const;

export const stammtisch: RoomModule = {
  // f_03e6_000e: the scene plays by itself.
  enter(e) {
    e.hidePointer();
    e.runDialog(0);
  },

  // f_03e6_0072: all three follow the speaker (slot + 1).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.PAGE_READY) REGULARS.forEach((id) => e.startSequence(id, arg + 1));
  },

  handlers: {},
};
