// Schule (room 11), the school yard. Port of code segment 02ad of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-10.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";
import { startEvening } from "../globals";
import { ADDR } from "../memory";

/** Herr Becker while he stands in the yard, a figure made of parts. */
const BECKER = 202;
/** Herr Becker while he walks out of the entrance, a side figure on its own graph (DS:0x18fe). */
const BECKER_WALKING = 204;
const BECKER_GRAPH = 1;
const ENTRANCE = 201;
const GRAFFITI = 200;
const FACING_RIGHT = 1;
const ROOM_WALL = 12;
const WALL_EXIT = 100;
/** What there is to talk about with Herr Becker (DS:0x271b), with its counter (DS:0x2724). */
const TOPIC = 0x271b;
const TOPIC_TALKS = 0x2724;
/** State of the graffiti on the wall (DS:0x2713): 1 Karsten has painted over it. */
const WALL = 0x2713;
const ITEM = { AMPLIFIER: 7, CRATE: 20 } as const;
const CODE = { BECKER_COMES: 10, GET_AMPLIFIER: 11, GIVE_CRATE: 12 } as const;
const SEQUENCE_HANDS_OVER = 3;
const STORY_WALL_DONE = 7;
/**
 * Where Herr Becker is (DS:0x1902): 0 standing in the yard, 1 walking out of
 * the entrance, 2 the text waits for him, -1 not there yet, -2 arrived and to
 * be swapped for the standing figure. Like the original the value outlives the visit.
 */
const WHERE = { YARD: 0, WALKING: 1, AWAITED: 2, INSIDE: -1, ARRIVED: -2 } as const;
const vars = roomVars("schule", () => ({
  where: WHERE.YARD as number,
  /** State of the dialog callback (DS:0x1904..0x1908). */
  talk: { present: false, sequence: 0, shown: 0 },
}));
/** Topics at which Herr Becker stands in the yard, and those at which the entrance is shown (jump table at 02ad:0209). */
const BECKER_IN_YARD = (topic: number) => [1, 4, 5, 6].includes(topic) || topic > 7;
const ENTRANCE_SHOWN = (topic: number) => topic === 3 || BECKER_IN_YARD(topic);

export const schule: RoomModule = {
  // f_02ad_0101 up to its loop
  enter(e) {
    const m = e.mem;
    const topic = m.get(TOPIC);
    if (BECKER_IN_YARD(topic)) e.playObject(BECKER);
    if (ENTRANCE_SHOWN(topic)) e.showObject(ENTRANCE);
    if (m.get(ADDR.STORY) === STORY_WALL_DONE) {
      e.runDialog(9);
      m.setAll([[ADDR.STORY_SUB, 0], [ADDR.STORY, 9], [TOPIC_TALKS, 0], [TOPIC, 3]]);
      e.hideObject(BECKER);
      vars(e).where = WHERE.INSIDE;
      m.set(0x2703, 0x28);
    }
    if (m.get(WALL) === 1) e.showObject(GRAFFITI);
  },

  // Loop of f_02ad_0101: the text held back comes up once Herr Becker has walked over.
  tick(e) {
    if (vars(e).where !== WHERE.AWAITED || e.actorAt(BECKER_WALKING) !== BECKER) return;
    vars(e).talk.present = true;
    vars(e).where = WHERE.ARRIVED;
    e.showText();
  },

  // f_02ad_0219
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { present: vars(e).where === WHERE.YARD && (arg & 2) !== 0, sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (!vars(e).talk.present) return;
      Object.assign(vars(e).talk, { present: false, sequence: 0, shown: 0 });
      e.startSequence(BECKER, 0);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (!vars(e).talk.present || vars(e).talk.shown === vars(e).talk.sequence) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      if (vars(e).where === WHERE.ARRIVED) {
        // The standing figure takes the place of the walking one.
        e.showObject(BECKER);
        e.startSequence(BECKER, vars(e).talk.sequence);
        e.removeActor(BECKER_WALKING);
      } else e.startSequence(BECKER, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.BECKER_COMES) {
        e.walkTo(BECKER);
        e.placeActor(BECKER_WALKING, BECKER_GRAPH, ENTRANCE, FACING_RIGHT);
        e.walkActor(BECKER_WALKING, BECKER, FACING_RIGHT);
        vars(e).where = WHERE.WALKING;
      } else if (arg === CODE.GET_AMPLIFIER) {
        if (vars(e).where < WHERE.WALKING) {
          vars(e).where = WHERE.ARRIVED;
          vars(e).talk.present = true;
        } else {
          e.hideText();
          vars(e).where = WHERE.AWAITED;
        }
        vars(e).talk.sequence = SEQUENCE_HANDS_OVER;
        e.addItem(ITEM.AMPLIFIER);
      } else if (arg === CODE.GIVE_CRATE) {
        vars(e).talk.sequence = SEQUENCE_HANDS_OVER;
        e.removeItem(ITEM.CRATE);
      }
    }
  },

  handlers: {
    // Gib Holzkiste an Herr Becker
    f_02ad_0001(e) {
      e.runDialog(11);
      startEvening(e);
      e.mem.setAll([[TOPIC_TALKS, 0], [TOPIC, 7], [0x271d, 0], [0x271f, 0], [0x2716, 3]]);
      return RESULT.DONE;
    },
    // Sprich mit Herr Becker
    f_02ad_002f(e) {
      const m = e.mem;
      const topic = m.get(TOPIC);
      if (topic === 1) {
        e.runDialog(0);
        m.setAll([[TOPIC_TALKS, 0], [TOPIC, 2], [0x2705, 1]]);
      } else if (topic === 4) {
        e.runDialogSequence(TOPIC_TALKS, [4, 5, 6, 7]);
        m.set(0x2703, 1);
        if (m.get(0x272b) !== 2) m.setAll([[0x272c, 0], [0x272b, 2]]);
      } else if (topic === 5) e.runDialog(10);
      else if (topic === 6) return schule.handlers.f_02ad_0001(e);
      else return RESULT.CONTINUE;
      return RESULT.DONE;
    },
    // Benutze / Betrachte Eingang
    f_02ad_00b5(e) {
      if (e.mem.get(TOPIC) !== 3) return RESULT.CONTINUE;
      e.runDialog(e.random(1, 3));
      return RESULT.DONE;
    },
    // Betrachte Mauer: the close view of the wall
    f_02ad_00dd(e) {
      e.goToRoom(ROOM_WALL, WALL_EXIT);
      return 1;
    },
    // Benutze Spraydose mit Mauer
    f_02ad_00f1(e) {
      e.runDialog(13);
      return RESULT.DONE;
    },
  },
};
