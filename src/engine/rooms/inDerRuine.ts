// In der Ruine (room 19). Port of code segment 03c7 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-18.json.

import type { RoomModule } from "../engine";
import { RESULT } from "../engine";

export const inDerRuine: RoomModule = {
  handlers: {
    // Nimm Kiste: sets the story bytes, then the default handler picks it up.
    f_03c7_000d(e) {
      const m = e.mem;
      if (m.get(0x272d) !== 3) m.setAll([[0x2724, 0], [0x271b, 6]]);
      m.setAll([[0x26ff, 4], [0x2706, 0x14], [0x272f, 0], [0x2729, 9]]);
      return RESULT.CONTINUE;
    },
    // Betrachte Hakenkreuz
    f_03c7_0039(e) {
      e.runDialog(1);
      return RESULT.DONE;
    },
    // Betrachte Baseballschläger
    f_03c7_0049(e) {
      e.runDialog(2);
      return RESULT.DONE;
    },
  },
};
