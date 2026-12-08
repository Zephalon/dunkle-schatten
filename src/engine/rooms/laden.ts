// Laden (room 9), Herr Hajem's shop. Port of code segment 020c of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-08.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const HAJEM = 200;
const DOOR = 109;
/** Frank while he stands at the counter, a figure made of parts; 201 and 205 belong to his scene. */
const FRANK = 202;
const BOTTLE = 201;
const BROKEN_BOTTLE = 205;
/** Frank while he walks, a side figure on its own graph (DS:0x18ce). */
const FRANK_WALKING = 131;
const FRANK_GRAPH = 1;
/** Frank's waypoints from the counter (300) to the door (304). */
const NODE = { COUNTER: 300, FIRST: 301, SECOND: 302, THIRD: 303, DOOR: 304 } as const;
const FRANK_AT_COUNTER = { x: 153, y: 47 } as const;
const SPOT_AT_COUNTER = 3000;
const FACING = { RIGHT: 1, LEFT: 3 } as const;
/** Karsten enters by the side door when the scene with Frank is due. */
const SIDE_DOOR = 108;
/** How far things have got in the shop (DS:0x2728): 3 Frank is about to make trouble, 4 sweets for Sefa. */
const STAGE = 0x2728;
const STAGE_FRANK = 3;
const STAGE_SWEETS = 4;
/** Counter of the first talks about the nails (DS:0x2731). */
const NAIL_TALKS = 0x2731;
const ITEM = { MONEY: 11, NAILS: 12, SWEETS: 22 } as const;
const DOOR_SEQUENCE = { CLOSE: 0, OPEN: 1 } as const;
const FRANK_SEQUENCE = { BACK_AT_COUNTER: 7, TAKES_BOTTLE: 8, DROPS_BOTTLE: 9, LEAVES_COUNTER: 10 } as const;
/** Frank's talk sequences start here: while he threatens, and after Karsten has stepped in. */
const FRANK_BASE = { NONE: 0, THREATENS: 1, CAUGHT: 5 } as const;
const SOUND = { GLASS: 8, FRANK_STEP: 9, CRASH: 0x14 } as const;
const ANIM_EVENT = { FRANK_STEP: 100, FRANK_WALKS_OFF: 101, CRASH: 102, FRANK_THREATENS: 103 } as const;
const CODE = {
  GET_SWEETS: 10, GET_NAILS: 11, FRANK_LEAVES_COUNTER: 12, FRANK_TAKES_BOTTLE: 13, BOTTLE_BREAKS: 14,
  KARSTEN_TO_DOOR: 15, KARSTEN_TO_COUNTER: 16, FRANK_GOES: 17, PAY: 18, CHANGE: 19, HAJEM_STILL: 110,
} as const;

const vars = roomVars("laden", () => ({
  /**
   * State of the dialog callback (DS:0x18d4..0x18de): Hajem's wanted and playing
   * sequence, the speaker of the page and Frank's playing sequence.
   */
  talk: { active: false, sequence: 0, shown: 0, speaker: 0, frankShown: 0 },
  /** First of Frank's talk sequences, 0 while he does something else (DS:0x18d8). */
  frankBase: FRANK_BASE.NONE as number,
  /** Waypoint the room's loop waits for, reached by Frank or by Karsten (DS:0x18d2). */
  awaited: 0,
}));

const sound = (e: Engine, n: number) => e.sound(n);
const frankWalks = (e: Engine, node: number, facing: number) => {
  vars(e).awaited = node;
  e.walkActor(FRANK_WALKING, node, facing);
};

/** Frank has reached a waypoint (jump table at 020c:028c). */
const FRANK_ARRIVES: Record<number, (e: Engine) => void> = {
  // Back at the counter the walking figure is replaced by the standing one.
  [NODE.COUNTER]: (e) => {
    vars(e).frankBase = FRANK_BASE.CAUGHT;
    e.removeActor(FRANK_WALKING);
    e.moveObject(FRANK, FRANK_AT_COUNTER.x, FRANK_AT_COUNTER.y);
    e.showObject(FRANK);
    e.startSequence(FRANK, FRANK_SEQUENCE.BACK_AT_COUNTER);
    vars(e).awaited = 0;
    e.showText();
  },
  [NODE.FIRST]: (e) => {
    frankWalks(e, NODE.SECOND, FACING.LEFT);
    e.face(FACING.LEFT);
  },
  [NODE.SECOND]: (e) => frankWalks(e, NODE.THIRD, FACING.LEFT),
  [NODE.THIRD]: (e) => {
    e.startSequence(DOOR, DOOR_SEQUENCE.OPEN);
    frankWalks(e, NODE.DOOR, FACING.LEFT);
    e.walkTo(HAJEM);
  },
  [NODE.DOOR]: (e) => {
    e.removeActor(FRANK_WALKING);
    e.startSequence(DOOR, DOOR_SEQUENCE.CLOSE);
    vars(e).awaited = HAJEM;
  },
};

/** Text codes of the room's dialogs (table at 020c:04e8). */
const ON_CODE: Record<number, (e: Engine) => void> = {
  [CODE.GET_SWEETS]: (e) => {
    e.addItem(ITEM.SWEETS);
    e.mem.set(0x26ff, 0x1c);
  },
  [CODE.GET_NAILS]: (e) => {
    e.addItem(ITEM.NAILS);
    e.mem.setAll([[0x26fe, 1], [0x26ff, 0x1c]]);
  },
  [CODE.FRANK_LEAVES_COUNTER]: (e) => {
    vars(e).frankBase = FRANK_BASE.NONE;
    e.startSequence(FRANK, FRANK_SEQUENCE.LEAVES_COUNTER);
    e.hideText();
  },
  [CODE.FRANK_TAKES_BOTTLE]: (e) => {
    vars(e).frankBase = FRANK_BASE.NONE;
    e.startSequence(FRANK, FRANK_SEQUENCE.TAKES_BOTTLE);
    e.hideObject(BOTTLE);
    e.hideText();
  },
  [CODE.BOTTLE_BREAKS]: (e) => {
    e.playObject(BROKEN_BOTTLE);
    sound(e, SOUND.GLASS);
    e.startSequence(FRANK, FRANK_SEQUENCE.DROPS_BOTTLE);
    e.hideText();
  },
  [CODE.KARSTEN_TO_DOOR]: (e) => {
    e.startSequence(DOOR, DOOR_SEQUENCE.OPEN);
    e.walker?.start(DOOR, FACING.RIGHT);
    vars(e).awaited = DOOR;
  },
  [CODE.KARSTEN_TO_COUNTER]: (e) => {
    vars(e).awaited = SPOT_AT_COUNTER;
    e.walkTo(SPOT_AT_COUNTER);
    e.hideText();
  },
  [CODE.FRANK_GOES]: (e) => {
    vars(e).frankBase = FRANK_BASE.NONE;
    e.placeActor(FRANK_WALKING, FRANK_GRAPH, NODE.COUNTER, FACING.LEFT);
    e.walkActor(FRANK_WALKING, NODE.FIRST, FACING.LEFT);
    e.hideObject(FRANK);
    vars(e).awaited = NODE.FIRST;
    e.hideText();
  },
  [CODE.PAY]: (e) => e.removeItem(ITEM.MONEY),
  [CODE.CHANGE]: (e) => e.addItem(ITEM.MONEY),
  [CODE.HAJEM_STILL]: (e) => void Object.assign(vars(e).talk, { sequence: 0, speaker: 0 }),
};

export const laden: RoomModule = {
  // Start of f_020c_0071
  arrive(e, via) {
    return e.mem.get(STAGE) === STAGE_FRANK ? SIDE_DOOR : via;
  },

  // f_020c_0071 up to its loop
  enter(e) {
    vars(e).awaited = 0;
    vars(e).frankBase = FRANK_BASE.NONE;
    e.startSequence(HAJEM, 0);
    if (e.mem.get(STAGE) !== STAGE_FRANK) return;
    e.playObject(FRANK);
    e.showObject(BOTTLE);
    vars(e).frankBase = FRANK_BASE.THREATENS;
    e.mem.setAll([[NAIL_TALKS, 0], [STAGE, 1]]);
    e.runDialog(2);
  },

  // Loop of f_020c_0071: the scene goes on when Frank or Karsten has reached the awaited waypoint.
  tick(e) {
    if (vars(e).awaited === 0) return;
    if (e.actorAt(FRANK_WALKING) === vars(e).awaited) return FRANK_ARRIVES[vars(e).awaited]?.(e);
    if (e.walker?.at !== vars(e).awaited) return;
    if (vars(e).awaited === DOOR) e.startSequence(DOOR, DOOR_SEQUENCE.CLOSE);
    else if (vars(e).awaited === HAJEM) {
      e.face(FACING.LEFT);
      e.showText();
    } else if (vars(e).awaited === SPOT_AT_COUNTER) e.showText();
    else return;
    vars(e).awaited = 0;
  },

  // f_020c_0296: events of Frank's scripts.
  animation(e, _object, event) {
    if (event === ANIM_EVENT.FRANK_STEP) sound(e, SOUND.FRANK_STEP);
    else if (event === ANIM_EVENT.FRANK_WALKS_OFF) {
      // He turns into the walking figure, goes one waypoint away and comes back.
      e.placeActor(FRANK_WALKING, FRANK_GRAPH, NODE.FIRST, FACING.RIGHT);
      e.hideObject(FRANK);
      frankWalks(e, NODE.COUNTER, FACING.RIGHT);
      return;
    } else if (event === ANIM_EVENT.CRASH) return sound(e, SOUND.CRASH);
    else if (event === ANIM_EVENT.FRANK_THREATENS) vars(e).frankBase = FRANK_BASE.THREATENS;
    else return;
    e.showText();
  },

  // f_020c_0313: Hajem follows the speaker (slot + 1), Frank plays base + slot while he has a base.
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { active: (arg & 1) !== 0, sequence: 0, shown: 0, speaker: 0, frankShown: 0 });
    else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (!vars(e).talk.active) return;
      Object.assign(vars(e).talk, { active: false, sequence: 0, shown: 0 });
      e.startSequence(HAJEM, 0);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      if (vars(e).talk.active) vars(e).talk.sequence = arg + 1;
      vars(e).talk.speaker = arg;
    } else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (vars(e).talk.shown !== vars(e).talk.sequence) {
        vars(e).talk.shown = vars(e).talk.sequence;
        e.startSequence(HAJEM, vars(e).talk.sequence);
      }
      const frank = vars(e).frankBase + vars(e).talk.speaker;
      if (vars(e).frankBase === FRANK_BASE.NONE || frank === vars(e).talk.frankShown) return;
      vars(e).talk.frankShown = frank;
      e.startSequence(FRANK, frank);
    } else if (type === DIALOG_EVENT.CODE) ON_CODE[arg]?.(e);
  },

  handlers: {
    // Sprich mit Herr Hajem
    f_020c_0002(e) {
      const stage = e.mem.get(STAGE);
      if (stage === 0 || stage === 2) {
        e.runDialogSequence(NAIL_TALKS, [0, 1]);
        e.mem.setAll([[0x26fe, 1], [0x26ff, 4], [0x272a, 0], [0x271c, 2]]);
      } else if (stage === 1) e.runDialog(3);
      else if (stage === STAGE_SWEETS) {
        e.runDialog(6);
        e.mem.setAll([[0x26ff, 0x1c], [STAGE, 5]]);
      } else return RESULT.CONTINUE;
      return RESULT.DONE;
    },
  },
};
