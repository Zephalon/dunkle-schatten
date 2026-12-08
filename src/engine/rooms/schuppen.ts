// Schuppen (room 21), the shed in the wood. Port of code segment 03d2 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-20.json.

import type { RoomModule } from "../engine";
import { RESULT } from "../engine";

/** The jar of butyric acid; it only shows once Karsten has light. */
const JAR = 10;
const ITEM = { BATTERY: 9, ACID: 10 } as const;
/** State of the torch (DS:0x2711, counted up by the tries with the dead one); 3: the shed is lit. */
const TORCH = 0x2711;
const LIT = 3;
const SOUND = { GLASS: 8, STEP: 9 } as const;

export const schuppen: RoomModule = {
  handlers: {
    // Benutze Lampe (without batteries) mit Traktor
    f_03d2_0000(e) {
      e.runDialogSequence(TORCH, [1, 1, 2]);
      if (!e.hasItem(ITEM.BATTERY)) e.mem.setAll([[0x272f, 0], [0x2729, 8]]);
      return RESULT.DONE;
    },
    // Benutze Lampe (with batteries) mit Traktor
    f_03d2_0032(e) {
      if (e.mem.get(TORCH) === LIT) return RESULT.CONTINUE;
      e.showObject(JAR);
      e.runDialog(3);
      e.mem.set(TORCH, LIT);
      return RESULT.DONE;
    },
    // Benutze Gummihandschuhe mit Glas: Karsten takes the acid, the gang's plan for the evening is off.
    f_03d2_005a(e) {
      e.hideObject(JAR);
      e.sound(SOUND.GLASS);
      e.sound(SOUND.STEP);
      e.addItem(ITEM.ACID);
      e.mem.setAll([
        [0x26fb, 0x22], [0x2720, 0], [0x2717, 9], [0x272a, 0], [0x271c, 8], [0x2730, 0x13], [0x26fe, 1], [0x26ff, 4],
        [0x2700, 0x24], [0x26f9, 0x2a], [0x2703, 0x28], [0x2706, 1], [0x2722, 0], [0x2719, 7], [0x271d, 1], [0x272f, 0],
        [0x2729, 9],
      ]);
      e.call("f_179e_1017"); // redraws the pointer
      return 1;
    },
    // Betrachte Traktor
    f_03d2_00dc(e) {
      if (e.mem.get(TORCH) === LIT) return RESULT.CONTINUE;
      e.runDialog(0);
      return RESULT.DONE;
    },
  },
};
