// Straße (room 6). Port of code segment 0158 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-05.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

/** Door of Jörg's house with its bell; Frau Tauber appears in it. */
const DOOR = 100;
/** The man looking for his keys, a walking side figure (DS:0x18ac). */
const MAN = 128;
const MAN_GRAPH = 1;
/** Waypoints of the man: where he comes in, where he talks, where he waits for his keys. */
const NODE = { EDGE: 300, TALK: 301, WAITING: 302 } as const;
const FACING = { RIGHT: 1, LEFT: 3 } as const;
/** Where Karsten stands to talk to him. */
const SPOT_AT_MAN = 3000;
const KEYS = 5;
/** What ringing the bell leads to (DS:0x2717). */
const BELL = 0x2717;
/** Counter of the answers to repeated ringing (DS:0x2720). */
const RINGS = 0x2720;
const SEQUENCE = { CLOSE: 0, OPEN: 1, FIRST_TALK: 4, STAYS_OPEN: 7 } as const;
const ANIM_EVENT_DOOR_OPEN = 2;
const CODE = {
  TAUBER_OPENS: 10, DOOR_OPENS: 11, DOOR_CLOSES: 12, COME_IN: 13, MAN_APPEARS: 14,
  WAIT_FOR_MAN: 15, MAN_LEAVES: 16, GIVE_KEYS: 17, WALK_TO_MAN: 18,
} as const;
/** Dialogs per value of BELL: a list is played one per ring and stays on its last entry. */
const BELL_DIALOGS: Record<number, readonly number[]> = {
  2: [6, 7, 8], 4: [3, 4, 5], 6: [16, 17, 18], 7: [9, 10, 11], 8: [12, 13], 9: [19, 20],
};
const NOBODY_HOME = [0, 1, 2] as const;
const INVITED_IN: Record<number, number> = { 3: 21, 5: 22 };

const vars = roomVars("strasse", () => ({
  /**
   * State of the dialog callback: Frau Tauber stands in the door (DS:0x18b6),
   * the door's sequence for the page being read (0x18b2) and the one playing (0x18b4).
   */
  talk: { atDoor: false, sequence: 0, shown: 0 },
  /** Waypoint that brings held-back text up once Karsten or the man stands on it (DS:0x18b0). */
  awaited: 0,
  /** Register si of f_0158_00a7: the door Karsten came through still has to close. */
  cameThroughDoor: false,
}));

const openDoor = (e: Engine) => {
  e.startSequence(DOOR, SEQUENCE.OPEN);
  vars(e).talk.shown = vars(e).talk.sequence;
};

export const strasse: RoomModule = {
  // f_0158_00a7 up to its loop: with the keys in his pocket Karsten is expected.
  enter(e) {
    vars(e).awaited = 0;
    vars(e).cameThroughDoor = e.usedDoor !== 0;
    if (!e.hasItem(KEYS)) return;
    e.walkTo(SPOT_AT_MAN);
    e.runDialog(15);
    e.placeActor(MAN, MAN_GRAPH, NODE.WAITING, FACING.LEFT);
    e.walkActor(MAN, NODE.TALK, FACING.LEFT);
    e.mem.set(0x26fb, e.mem.get(0x271c) === 4 ? 1 : 0x18);
  },

  // Loop of f_0158_00a7
  tick(e) {
    if (vars(e).awaited !== 0 && (e.walker?.at === vars(e).awaited || e.actorAt(MAN) === vars(e).awaited)) {
      e.showText();
      vars(e).awaited = 0;
    }
    // Unlike elsewhere the door falls shut as soon as Karsten stands in front of it.
    if (vars(e).cameThroughDoor && e.walker && !e.walker.moving) {
      vars(e).cameThroughDoor = false;
      e.closeUsedDoor();
    }
  },

  // f_0158_01ae: once the door is open, Frau Tauber takes up the pose of the current page.
  animation(e, object, event) {
    if (event === ANIM_EVENT_DOOR_OPEN && vars(e).talk.atDoor) e.startSequence(object, vars(e).talk.shown);
  },

  // f_0158_01d2
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { atDoor: false, sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + SEQUENCE.FIRST_TALK;
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (!vars(e).talk.atDoor || vars(e).talk.sequence === vars(e).talk.shown) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      e.startSequence(DOOR, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.TAUBER_OPENS) {
        vars(e).talk.atDoor = true;
        openDoor(e);
      } else if (arg === CODE.DOOR_OPENS) openDoor(e);
      else if (arg === CODE.DOOR_CLOSES) {
        e.startSequence(DOOR, SEQUENCE.CLOSE);
        vars(e).talk.atDoor = false;
      } else if (arg === CODE.COME_IN) {
        e.startSequence(DOOR, SEQUENCE.STAYS_OPEN);
        vars(e).talk.atDoor = false;
        e.usedDoor = DOOR;
        e.sendThrough(DOOR);
      } else if (arg === CODE.MAN_APPEARS) {
        e.queueDialog(14);
        e.mem.setAll([[0x272f, 0], [0x2729, 3], [0x271e, 0], [0x2715, 2], [0x271f, 0], [0x2716, 4], [0x26fe, 2]]);
        e.placeActor(MAN, MAN_GRAPH, NODE.EDGE, FACING.LEFT);
        e.walkActor(MAN, NODE.TALK, FACING.LEFT);
      } else if (arg === CODE.WAIT_FOR_MAN) {
        e.hideText();
        vars(e).awaited = NODE.TALK;
      } else if (arg === CODE.MAN_LEAVES) e.walkActor(MAN, NODE.EDGE, FACING.RIGHT);
      else if (arg === CODE.GIVE_KEYS) e.removeItem(KEYS);
      else if (arg === CODE.WALK_TO_MAN) e.walkTo(SPOT_AT_MAN);
    }
  },

  handlers: {
    // Benutze Klingel
    f_0158_000e(e) {
      const state = e.mem.get(BELL);
      if (state === 1) e.mem.set(BELL, 2);
      const invited = INVITED_IN[state];
      if (invited !== undefined) e.runDialog(invited);
      else e.runDialogSequence(RINGS, BELL_DIALOGS[e.mem.get(BELL)] ?? NOBODY_HOME);
      return RESULT.DONE;
    },
  },
};
