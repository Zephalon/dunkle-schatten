// Werkstatt (room 13), the garage where Jörg is an apprentice. Port of code segment 02fd of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-12.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const STRUBICK = 200;
const JOERG = 129;
/** Herr Strubick after he has walked in: a standing figure, and the side figure that walks (DS:0x190a). */
const STRUBICK_STANDING = 202;
const STRUBICK_WALKING = 201;
const STRUBICK_GRAPH = 1;
const NODE = { DOOR: 300, INSIDE: 301 } as const;
const FACING_LEFT = 3;
const EXIT = 109;
const SPRAY_CANS = 14;
/** How far things have got at the garage (DS:0x272b), with its step (DS:0x272c). */
const STAGE = 0x272b;
const STEP = 0x272c;
const SPEAKER = { STRUBICK: 2, JOERG: 4 } as const;
const CODE = {
  JOERG_AT_WORK: 10, JOERG_TURNS: 11, STRUBICK_COMES: 12, WAIT_FOR_STRUBICK: 13,
  LEAVE: 14, GET_SPRAY_CANS: 15, WALK_TO_EXIT: 17,
} as const;
/** First of Jörg's talk sequences: turned to Karsten, or bent over his work. */
const JOERG_BASE = { TURNED: 1, AT_WORK: 6 } as const;

const vars = roomVars("werkstatt", () => ({
  /**
   * State of the dialog callback (DS:0x190e..0x191c). `figure` is the object
   * that plays slot 1's sequences: none until Herr Strubick has walked in, so
   * the seated Strubick (200) does not move his lips.
   */
  talk: {
    strubick: { present: false, sequence: 0, shown: 0 },
    figure: 0,
    joergBase: 0,
    joergShown: 0,
    speaker: 0,
    awaitingStrubick: false,
  },
}));

export const werkstatt: RoomModule = {
  // f_02fd_001e up to its loop
  enter(e) {
    const m = e.mem;
    const meet = (who: number, dialog: number) => {
      e.playObject(who);
      e.walkTo(who);
      e.runDialog(dialog);
    };
    vars(e).talk.figure = 0;
    const stage = m.get(STAGE);
    const step = m.get(STEP);
    if (stage === 0) {
      meet(JOERG, 0);
      m.setAll([[STEP, 0], [STAGE, 1], [0x2724, 0], [0x271b, 4]]);
    } else if (stage === 2) {
      if (step === 0) {
        m.set(STEP, 1);
        meet(STRUBICK, 4);
      } else if (step === 1) {
        m.set(STEP, 2);
        meet(JOERG, 5);
      } else if (step === 2) {
        meet(STRUBICK, 6);
        m.setAll([[STEP, 0], [STAGE, 1], [0x2724, 0], [0x271b, 3]]);
      }
    } else {
      e.playObject(JOERG);
      if (m.get(0x2714) === 4) {
        e.walkTo(JOERG);
        e.runDialog(7);
        m.setAll([[0x272e, 0], [0x272d, 5], [0x2700, 1], [0x2714, 1]]);
      } else e.runDialog(e.random(1, 3));
    }
  },

  // Loop of f_02fd_001e: once Herr Strubick stands, the standing figure takes his place and the text comes up.
  tick(e) {
    const at = e.actorAt(STRUBICK_WALKING);
    if (!vars(e).talk.awaitingStrubick || at === null || at === -1) return;
    vars(e).talk.awaitingStrubick = false;
    e.removeActor(STRUBICK_WALKING);
    const { strubick } = vars(e).talk;
    strubick.shown = strubick.sequence;
    vars(e).talk.figure = STRUBICK_STANDING;
    e.showObject(STRUBICK_STANDING);
    e.startSequence(STRUBICK_STANDING, strubick.sequence);
    strubick.present = true;
    e.showText();
  },

  // f_02fd_01d9
  callback(e, type, arg) {
    const { strubick } = vars(e).talk;
    if (type === DIALOG_EVENT.START) {
      Object.assign(strubick, { present: (arg & SPEAKER.STRUBICK) !== 0, sequence: 0, shown: 0 });
      Object.assign(vars(e).talk, { joergBase: arg & SPEAKER.JOERG ? JOERG_BASE.TURNED : 0, joergShown: 0, speaker: 0 });
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (strubick.present) {
        Object.assign(strubick, { present: false, sequence: 0, shown: 0 });
        e.startSequence(vars(e).talk.figure, 0);
      }
      if (vars(e).talk.joergBase === 0) return;
      e.startSequence(JOERG, vars(e).talk.joergBase - 1);
      Object.assign(vars(e).talk, { joergBase: 0, joergShown: 0, speaker: 0 });
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      vars(e).talk.speaker = arg;
      strubick.sequence = arg + 1;
    } else if (type === DIALOG_EVENT.PAGE_READY) {
      if (strubick.present && strubick.shown !== strubick.sequence) {
        strubick.shown = strubick.sequence;
        e.startSequence(vars(e).talk.figure, strubick.sequence);
      }
      const joerg = vars(e).talk.joergBase + vars(e).talk.speaker;
      if (vars(e).talk.joergBase === 0 || joerg === vars(e).talk.joergShown) return;
      vars(e).talk.joergShown = joerg;
      e.startSequence(JOERG, joerg);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.JOERG_AT_WORK) vars(e).talk.joergBase = JOERG_BASE.AT_WORK;
      else if (arg === CODE.JOERG_TURNS) vars(e).talk.joergBase = JOERG_BASE.TURNED;
      else if (arg === CODE.STRUBICK_COMES) {
        e.placeActor(STRUBICK_WALKING, STRUBICK_GRAPH, NODE.DOOR, FACING_LEFT);
        e.walkActor(STRUBICK_WALKING, NODE.INSIDE, FACING_LEFT);
      } else if (arg === CODE.WAIT_FOR_STRUBICK) {
        vars(e).talk.awaitingStrubick = true;
        e.hideText();
      } else if (arg === CODE.LEAVE) e.sendThrough(EXIT);
      else if (arg === CODE.GET_SPRAY_CANS) e.addItem(SPRAY_CANS);
      else if (arg === CODE.WALK_TO_EXIT) e.walkTo(EXIT);
    }
  },

  handlers: {
    // Sprich mit Jörg
    f_02fd_000e(e) {
      e.runDialog(0);
      return RESULT.DONE;
    },
  },
};
