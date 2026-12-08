// Wohnzimmer (room 4). Port of code segment 0100 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-03.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";
import { ADDR } from "../memory";

const FATHER = 200;
/** Second figure of the room (speaker slot 2). */
const VISITOR = 130;
const PHONE = 202;
const OBJECT_204 = 204;
const OBJECT_205 = 205;
const FATHER_ABSENT = 0x80;
const MOTHER_ABSENT = 0x80;
const ITEM_19 = 19;
/** What waits in the living room when father is out (DS:0x2714). */
const PENDING = 0x2714;
const MOTHER_TALKS = 0x271e;
const VISITS = 0x271f;
/** Dialogs 11..13: the phone rings; the caller's name is text argument 0. */
const PHONE_CALLS = [11, 13] as const;
/** Dialogs 5..7: Karsten has nobody to ring up. */
const NOBODY_TO_CALL = [5, 7] as const;
const SPEAKER = { FATHER: 2, VISITOR: 4 } as const;
/** Waypoints of the text codes 13 and 14, with the direction Karsten ends in. */
const WALK = { 13: [0x69, 3], 14: [0x65, 1] } as const;
const SOUND = { 8: 8, 9: 9, 10: 10, 14: 0xe, 19: 0x13 } as const;
const ANIMATION_EVENT = { TEXT_BACK: 100, FATHER_TALKS: 0x65 } as const;

const vars = roomVars("wohnzimmer", () => ({
  /**
   * State of the dialog callback (DS:0x189a..0x18a4). `father` is the first of
   * father's sequences in use: the speaker's slot is added while a dialog runs.
   */
  talk: { father: 0, fatherShown: -1, speaker: -1, visitor: false, visitorSequence: -1, visitorShown: -1 },
}));

const sound = (e: Engine, n: number) => e.sound(n);

/** Father is out: something may be waiting, or now and then the phone rings (0100:0110..01b2). */
function whileFatherIsOut(e: Engine): void {
  const m = e.mem;
  const pending = m.get(PENDING);
  if (pending === 2 || pending === 3 || pending === 4) {
    if (pending === 2) {
      m.set(0x2700, 1);
      if (m.get(0x272d) !== 2) m.setAll([[0x272e, 0], [0x272d, 1]]);
      e.runDialog(4);
    } else if (pending === 3) e.runDialog(8);
    else {
      e.runDialog(10);
      m.setAll([[0x272e, 0], [0x272d, 5], [0x2700, 1]]);
    }
    m.set(PENDING, 1);
    return;
  }
  if (pending === 1) {
    if (e.random(0, 2) !== 0) return;
    m.set(PENDING, 0);
  } else if (e.random(0, 4) !== 0) return;
  const callers = e.data.tables.phoneCallers;
  e.textArguments[0] = callers[e.random(0, callers.length - 1)];
  e.runDialog(e.random(...PHONE_CALLS));
}

/** Events sent by `0x03 nn` in the room's dialog streams (table at 0100:03cf). */
const DIALOG_CODE: Record<number, (e: Engine) => void> = {
  10: (e) => void (vars(e).talk.father = 5),
  11: (e) => void (vars(e).talk.father = 1),
  12: (e) => {
    e.hideText();
    sound(e, SOUND[8]);
    sound(e, SOUND[9]);
    vars(e).talk.father = 0;
    e.startSequence(FATHER, 8);
    e.mem.set(ADDR.BED, 1);
  },
  13: (e) => void e.walker?.start(...WALK[13]),
  14: (e) => void e.walker?.start(...WALK[14]),
  15: (e) => void e.walkTo(PHONE),
  16: (e) => e.removeItem(ITEM_19),
  17: (e) => sound(e, SOUND[14]),
  110: (e) => {
    vars(e).talk.speaker = -1;
    vars(e).talk.visitorSequence = 0;
  },
};

export const wohnzimmer: RoomModule = {
  // f_0100_0073
  enter(e) {
    const m = e.mem;
    const state = m.get(ADDR.LIVING_ROOM);
    if (state === 3) {
      e.playObject(VISITOR);
      e.playObject(FATHER);
      const visits = m.get(VISITS);
      m.set(VISITS, visits + 1);
      if (visits === 0) e.runDialog(9);
      else {
        e.hidePointer(); // until the scene is over
        m.setAll([[ADDR.STORY_SUB, 0], [ADDR.STORY, 5]]);
        e.runDialog(0xe);
      }
    } else if (state === FATHER_ABSENT) {
      e.hideObject(FATHER);
      whileFatherIsOut(e);
    } else {
      e.playObject(FATHER);
      e.playObject(OBJECT_205);
      e.showObject(OBJECT_204);
    }
  },

  // f_0100_0240: father and the visitor change their sequence with the speaker.
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) {
      Object.assign(vars(e).talk, {
        father: arg & SPEAKER.FATHER ? 1 : 0, fatherShown: -1, speaker: -1,
        visitor: (arg & SPEAKER.VISITOR) !== 0, visitorSequence: -1, visitorShown: -1,
      });
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (vars(e).talk.father !== 0) {
        e.startSequence(FATHER, vars(e).talk.father - 1);
        Object.assign(vars(e).talk, { father: 0, speaker: 0, fatherShown: 0 });
      }
      if (vars(e).talk.visitor) {
        Object.assign(vars(e).talk, { visitor: false, visitorSequence: 0, visitorShown: 0 });
        e.startSequence(VISITOR, 0);
      }
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      vars(e).talk.speaker = arg;
      vars(e).talk.visitorSequence = arg + 1;
    } else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (vars(e).talk.visitor && vars(e).talk.visitorShown !== vars(e).talk.visitorSequence) {
        vars(e).talk.visitorShown = vars(e).talk.visitorSequence;
        e.startSequence(VISITOR, vars(e).talk.visitorSequence);
      }
      if (vars(e).talk.father !== 0 && vars(e).talk.father + vars(e).talk.speaker !== vars(e).talk.fatherShown) {
        vars(e).talk.fatherShown = vars(e).talk.father + vars(e).talk.speaker;
        e.startSequence(FATHER, vars(e).talk.fatherShown);
      }
    } else if (type === DIALOG_EVENT.CODE) DIALOG_CODE[arg]?.(e);
  },

  // f_0100_01fc
  animation(e, _object, event) {
    if (event === ANIMATION_EVENT.TEXT_BACK) {
      e.showText();
      sound(e, SOUND[19]);
      sound(e, SOUND[19]);
    } else if (event === ANIMATION_EVENT.FATHER_TALKS) {
      sound(e, SOUND[9]);
      sound(e, SOUND[10]);
      vars(e).talk.father = 1;
    }
  },

  handlers: {
    // Sprich mit Vater
    f_0100_0001(e) {
      const m = e.mem;
      const state = m.get(ADDR.LIVING_ROOM);
      if (state === 1) {
        e.runDialog(0);
        m.setAll([[ADDR.STORY_SUB, 0], [ADDR.STORY, 2], [MOTHER_TALKS, 0], [ADDR.MOTHER, 1]]);
      } else if (state === 2) {
        e.runDialog(1);
        m.setAll([[MOTHER_TALKS, 0], [ADDR.MOTHER, MOTHER_ABSENT], [VISITS, 0], [ADDR.LIVING_ROOM, 4]]);
        m.set(ADDR.STORY_SUB, m.get(ADDR.STORY_SUB) + 1);
      }
      return RESULT.DONE;
    },

    // Sprich mit / Benutze Telefon
    f_0100_0058(e) {
      e.runDialog(e.random(...NOBODY_TO_CALL));
      return RESULT.DONE;
    },
  },
};
