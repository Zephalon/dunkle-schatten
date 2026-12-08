// Stadtkarte (room 1). Port of code segment 0060 of XP01.
// Places are the objects 200..223; object n leads to room n - 200.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, VERB, roomVars } from "../engine";
import { ADDR } from "../memory";

const FIRST_PLACE = 200;
const PLACES = 24;
/** State byte of a place: 0 not on the map, 1 open, from 2 on dialog (value - 2) says why Karsten does not go there. */
const placeState = (object: number) => 0x262e + object;
const VISITED = 1;
/** Exits 106..109 of other rooms lead to the map. */
const MAP_EXITS = { FIRST: 0x6a, COUNT: 4 } as const;
/** Exit the next room is entered through. */
const FROM_MAP = 0x6d;
const LAST_ROOM_WITH_PLACE = 0x17;
const PLACE_OF_OTHER_ROOMS = 0xd0;
/** Place 208 leads to one of several rooms, chosen by this state byte. */
const PLACE_WITH_VARIANTS = 8;
const VARIANT = 0x2730;
const DAY_SIGN = 202;
const DIALOG_DAY_SIGN = 0x32;
/** Karsten's portrait, shown while he talks on the map; speech hangs on this point (f_0cfd_1b14). */
const PORTRAIT = 200;
const PORTRAIT_TEXT = { x: 0x82, y: 0x40 } as const;
const KARSTEN_SPEAKS = 1;
const CODE_PORTRAIT_STILL = 0x6e;
const vars = roomVars("karte", () => ({
  /** State of the dialog callback (DS:0x158e, 0x1590 and 0x188c). */
  talk: { withKarsten: false, sequence: 1, shown: 1 },
}));

export const karte: RoomModule = {
  // f_0060_008e, first lines: coming from a room Karsten stands on that room's place.
  arrive(_e, via, from) {
    if (via < MAP_EXITS.FIRST || via >= MAP_EXITS.FIRST + MAP_EXITS.COUNT) return via;
    return from <= LAST_ROOM_WITH_PLACE ? from + FIRST_PLACE : PLACE_OF_OTHER_ROOMS;
  },

  // f_0060_008e
  enter(e) {
    for (let object = FIRST_PLACE + PLACES - 1; object >= FIRST_PLACE; object--) {
      if (e.mem.get(placeState(object)) === 0) e.hideObject(object);
      else e.showObject(object);
    }
    if (e.mem.get(0x2719) === 5) {
      if (e.hasItem(0x12) && e.hasItem(0x16)) e.mem.set(0x2706, 1);
      else if (e.mem.get(0x2706) === 1) e.mem.set(0x2706, 0x26);
    }
    e.showObject(DAY_SIGN, e.mem.get(ADDR.DAY) - 1);
  },

  // f_0060_01c6: the portrait talks along with Karsten.
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) {
      vars(e).talk.withKarsten = (arg & KARSTEN_SPEAKS) !== 0;
      vars(e).talk.sequence = vars(e).talk.shown = 1;
      e.showObject(PORTRAIT, 1);
      e.startSequence(PORTRAIT, arg); // the original passes the speaker mask on as the sequence
      e.placeSpeaker(0, PORTRAIT_TEXT);
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      e.hideObject(PORTRAIT);
      e.placeSpeaker(0, null);
      vars(e).talk.withKarsten = false;
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = Math.min(arg + 1, 2);
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (vars(e).talk.withKarsten && vars(e).talk.sequence !== vars(e).talk.shown) {
        vars(e).talk.shown = vars(e).talk.sequence;
        e.startSequence(PORTRAIT, vars(e).talk.sequence);
      }
    } else if (type === DIALOG_EVENT.CODE && arg === CODE_PORTRAIT_STILL) vars(e).talk.sequence = 0;
  },

  handlers: {
    // Gehe zu <Ort>
    f_0060_000a(e) {
      const state = e.mem.get(placeState(e.object));
      if (state > VISITED) {
        e.runDialog(state - 2);
        e.mem.set(placeState(e.object), state | VISITED);
        return RESULT.DONE;
      }
      const place = e.object - FIRST_PLACE;
      e.goToRoom(place === PLACE_WITH_VARIANTS ? e.mem.get(VARIANT) + PLACE_WITH_VARIANTS : place, FROM_MAP);
      return 1;
    },

    // Benutze <Ort> means going there
    f_0060_0062(e) {
      e.verb = VERB.WALK_TO;
      return 5;
    },

    // pointing at a place proposes "Gehe zu"
    f_0060_0070(e) {
      e.verb = VERB.WALK_TO;
      return 1;
    },

    // Betrachte Tagesanzeige
    f_0060_007e(e) {
      e.runDialog(DIALOG_DAY_SIGN);
      return RESULT.DONE;
    },
  },
};
