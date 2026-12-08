// Kiosk (room 17). Port of code segment 0395 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-16.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const KARL = 201;
/** A customer who joins one of the talks (speaker slot 2). */
const CUSTOMER = 203;
const CLOSED_SHUTTER = 200;
const SPEAKER = { KARL: 2, CUSTOMER: 4 } as const;
/** What there is to do at the kiosk (DS:0x2729), with its counter (DS:0x272f). */
const STAGE = 0x2729;
const TALKS = 0x272f;
const ITEM = { KEYS: 5, BATTERY: 9, MONEY: 11, MAGAZINE: 18 } as const;
const CODE = { GET_KEYS: 10, GET_MAGAZINE: 11, GET_BATTERY: 12, PAY: 13 } as const;
/** Dialogs per stage that are played one per talk, staying on the last, and the stage that follows. */
const TALK_LISTS: Record<number, { dialogs: readonly number[]; next?: number }> = {
  1: { dialogs: [1, 2] }, 2: { dialogs: [1, 2] },
  3: { dialogs: [4, 5], next: 4 }, 4: { dialogs: [4, 5], next: 4 },
  6: { dialogs: [9, 10], next: 7 }, 7: { dialogs: [9, 10], next: 7 },
  8: { dialogs: [11, 12] },
};

const vars = roomVars("kiosk", () => ({
  /** State of the dialog callback (DS:0x1934..0x193a). */
  talk: { karl: false, customer: false, sequence: 0, shown: 0 },
}));

export const kiosk: RoomModule = {
  // f_0395_00a8 (jump table at 0395:014c)
  enter(e) {
    const m = e.mem;
    const stage = m.get(STAGE);
    if (stage === 9) return e.showObject(CLOSED_SHUTTER);
    if (stage === 2) m.setAll([[TALKS, 0], [STAGE, 0]]);
    else if (stage === 4 || stage === 7) m.setAll([[TALKS, 0], [STAGE, 5]]);
    e.playObject(KARL);
    if (stage === 8) e.playObject(CUSTOMER);
  },

  // f_0395_015c: Karl and the customer follow the speaker (slot + 1).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) {
      Object.assign(vars(e).talk, { karl: (arg & SPEAKER.KARL) !== 0, customer: (arg & SPEAKER.CUSTOMER) !== 0, sequence: 0, shown: 0 });
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (vars(e).talk.karl) {
        Object.assign(vars(e).talk, { karl: false, sequence: 0, shown: 0 });
        e.startSequence(KARL, 0);
      }
      if (!vars(e).talk.customer) return;
      vars(e).talk.customer = false;
      e.startSequence(CUSTOMER, 0);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).talk.sequence = arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY) {
      if (vars(e).talk.sequence === vars(e).talk.shown) return;
      if (vars(e).talk.karl) {
        vars(e).talk.shown = vars(e).talk.sequence;
        e.startSequence(KARL, vars(e).talk.sequence);
      }
      if (vars(e).talk.customer) e.startSequence(CUSTOMER, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.GET_KEYS) e.addItem(ITEM.KEYS);
      else if (arg === CODE.GET_MAGAZINE) e.addItem(ITEM.MAGAZINE);
      else if (arg === CODE.GET_BATTERY) e.addItem(ITEM.BATTERY);
      else if (arg === CODE.PAY) e.removeItem(ITEM.MONEY);
    }
  },

  handlers: {
    // Sprich mit Karl
    f_0395_0006(e) {
      const m = e.mem;
      const stage = m.get(STAGE);
      if (stage === 1) m.setAll([[0x26ff, 1], [STAGE, 2]]);
      const list = TALK_LISTS[stage];
      if (list) {
        e.runDialogSequence(TALKS, list.dialogs);
        if (list.next !== undefined) m.set(STAGE, list.next);
      } else if (stage === 0) e.runDialog(0);
      else if (stage === 5) e.runDialog(e.random(6, 8));
      else if (stage === 9) e.runDialog(3);
      return RESULT.DONE;
    },
  },
};
