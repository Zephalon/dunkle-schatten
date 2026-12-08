// Küche (room 3). Port of code segment 00d2 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-02.json.

import type { Engine, RoomModule } from "../engine";
import { DIALOG_EVENT as DIALOG_EVENT_TYPE } from "../dialog";
import { RESULT, roomVars } from "../engine";
import { ADDR } from "../memory";

const MOTHER = 200;
const CUPBOARD = 202;
const STAIRS = 100;
const ITEM = { GLOVES: 4, MONEY: 11, NOTE: 16 } as const;
const MOTHER_ABSENT = 0x80;
const MOTHER_FRAME = 3;
/** Sequences of mother's animation script; while a dialog runs the sequence is the speaker's slot + 1. */
const MOTHER_AT_WORK = 3;
/** Bit of mother's speaker slot in the mask a dialog starts with. */
const MOTHER_SPEAKS = 2;
const vars = roomVars("kueche", () => ({
  /** State of the dialog callback (00d2 data at DS:0x1594..0x1598). */
  talk: { withMother: false, speaker: -1, shown: -1 },
}));

/** Counter of the "father is asleep" answers at the living-room door. */
const LIVING_ROOM_TRIES = 0x271f;
const MOTHER_TALKS = 0x271e;

/** Random small talk with mother (dialogs 10..12). */
const SMALL_TALK = [10, 12] as const;

function enterByStory(e: Engine): void {
  const m = e.mem;
  switch (m.get(ADDR.STORY)) {
    case 0:
      e.walkTo(MOTHER);
      e.runDialog(0);
      m.setAll([[ADDR.STORY_SUB, 0], [ADDR.STORY, 1]]);
      break;
    case 2:
      e.walkTo(MOTHER);
      e.runDialog(5);
      break;
    case 3:
      if (m.get(ADDR.STORY_SUB) === 0) {
        m.set(ADDR.STORY_SUB, 1);
        e.walkTo(MOTHER);
        m.setAll([[MOTHER_TALKS, 0], [ADDR.MOTHER, 4]]);
        e.runDialog(0x11);
      } else if (m.get(ADDR.STORY_SUB) === 2) {
        e.call("f_1586_05e1", STAIRS); // Karsten is sent up to his room
      }
      break;
    case 4:
      e.walkTo(CUPBOARD);
      e.runDialog(6);
      m.setAll([[ADDR.STORY_SUB, 0], [ADDR.STORY, 9]]);
      break;
    case 5:
      e.runDialog(0x16);
      break;
    case 6:
      e.runDialog(0x15);
      break;
  }
}

/** Events sent by `0x03 nn` in the room's dialog streams (jump table at 00d2:02c5). */
const DIALOG_EVENT: Record<number, (e: Engine) => void> = {
  11: (e) => e.mem.set(ADDR.BED, 1),
  12: (e) => {
    e.addItem(ITEM.MONEY);
    e.mem.setAll([[0x26ff, 1], [ADDR.MOTHER, 4], [MOTHER_TALKS, 0], [0x2728, 3], [0x2731, 0]]);
  },
  13: (e) => e.addItem(ITEM.NOTE),
  14: (e) => e.addItem(ITEM.GLOVES),
};

export const kueche: RoomModule = {
  // f_00d2_00dc
  enter(e) {
    if (e.mem.get(ADDR.MOTHER) < MOTHER_ABSENT) {
      e.showObject(MOTHER, MOTHER_FRAME);
      e.startSequence(MOTHER, MOTHER_AT_WORK);
    } else e.hideObject(MOTHER);
    enterByStory(e);
  },

  // f_00d2_0205: besides the text codes it has mother listen and talk in dialogs she takes part in.
  callback(e, type, code) {
    if (type === DIALOG_EVENT_TYPE.START) {
      vars(e).talk.withMother = (code & MOTHER_SPEAKS) !== 0;
      vars(e).talk.speaker = vars(e).talk.shown = -1;
    } else if (type === DIALOG_EVENT_TYPE.END || type === DIALOG_EVENT_TYPE.ABORT) {
      if (vars(e).talk.withMother) e.startSequence(MOTHER, MOTHER_AT_WORK);
      vars(e).talk.withMother = false;
    } else if (type === DIALOG_EVENT_TYPE.PAGE_BEGIN) vars(e).talk.speaker = code + 1;
    else if (type === DIALOG_EVENT_TYPE.PAGE_READY) {
      if (vars(e).talk.withMother && vars(e).talk.shown !== vars(e).talk.speaker) {
        vars(e).talk.shown = vars(e).talk.speaker;
        e.startSequence(MOTHER, vars(e).talk.speaker);
      }
    } else if (type === DIALOG_EVENT_TYPE.CODE) DIALOG_EVENT[code]?.(e);
  },

  handlers: {
    // Gehe durch / Öffne Tür (Wohnzimmer)
    f_00d2_0004(e) {
      const state = e.mem.get(ADDR.LIVING_ROOM);
      if (state === 0) e.runDialog(1);
      else if (state === 4) e.runDialogSequence(LIVING_ROOM_TRIES, [0xd, 0xe]);
      else if (state === 5) e.runDialogSequence(LIVING_ROOM_TRIES, [0xf, 0x10]);
      else return RESULT.CONTINUE;
      return RESULT.DONE;
    },

    // Gehe durch / Öffne Treppenhaus: not before Karsten has been to town
    f_00d2_004b(e) {
      if (e.mem.get(ADDR.STORY) !== 1) return RESULT.CONTINUE;
      e.runDialog(2);
      return RESULT.DONE;
    },

    // Sprich mit Mutter
    f_00d2_0068(e) {
      const mood = e.mem.get(ADDR.MOTHER);
      if (mood === 5) {
        e.runDialog(0x17);
        e.mem.setAll([[ADDR.MOTHER, MOTHER_ABSENT], [MOTHER_TALKS, 0]]);
      } else if (mood === 0) e.runDialog(3);
      else if (mood === 2) e.runDialog(7);
      else e.runDialog(e.random(...SMALL_TALK));
      return RESULT.DONE;
    },

    // Betrachte Spüle: mother's rubber gloves
    f_00d2_00b4(e) {
      if (e.hasItem(ITEM.GLOVES)) return RESULT.CONTINUE;
      e.addItem(ITEM.GLOVES);
      e.runDialog(0x18);
      return RESULT.DONE;
    },
  },
};
