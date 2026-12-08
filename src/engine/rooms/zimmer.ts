// Karstens Zimmer (room 2). Port of code segment 0089 of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-01.json.

import { DIALOG_EVENT as EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";
import { FACING } from "../walk";
import { ADDR } from "../memory";

const BED = 200;
const DRAWER = 203;
const ITEM = { TOOLBOX: 1, TORCH: 2 } as const;
const IN_BED = 2;
const KARSTEN = 0;
/** Sequence of the bed (object 200, Karsten asleep in it): 0 he sleeps, 1 he stirs. */
const STIRRING = 1;
/** Hundredths of a second a page of the sleeper is held back. */
const SLEEPER_PAUSE = 100;
const vars = roomVars("zimmer", () => ({
  /** DS:0x1892: Karsten is asleep, what he "says" comes up late. */
  asleep: false,
}));

/** In bed Karsten is part of the bed's picture, and his text hangs over it. */
function showInBed(e: Engine): void {
  e.speakFromObject(KARSTEN, BED);
  e.removeKarsten();
  e.playObject(BED);
}

/** The page waits until the room's loop finds the pause over. */
function holdPage(e: Engine): void {
  vars(e).asleep = true;
  e.hideText();
  e.timer100 = 0;
}
const LAST_DAY = 5;

const DIALOG = {
  FIRST_MORNING: 0,
  NOT_TIRED: 1,
  FOUND_TORCH: 2,
  TAKE_TOOLBOX: 3,
  DRAWER_EMPTY: 9,
} as const;

/** Dialog played on entering, by story step (jump table at 0089:017d). */
const ENTER_DIALOG: Record<number, number> = { 2: 4, 5: 6 };
const STORY_BACK_FROM_FATHER = 3;

/** Bed dialog by day once Karsten may sleep (f_0089_0002). */
const SLEEP_DIALOG: Record<number, number> = { 2: 7, 3: 5 };
const SLEEP_DIALOG_OTHER = 6;

/**
 * State written when a new day starts (jump table at 0089:047e, index = day).
 * Raw DS offsets: most of these bytes belong to other rooms and get names as
 * those rooms are ported.
 */
const NEW_DAY: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0x26fe, 1], [0x26f9, 1], [ADDR.STORY, 0]],
  2: [[0x2720, 0], [0x2717, 1], [0x271f, 0], [0x2716, 0x80], [0x271e, 0], [0x2715, 0x80], [ADDR.STORY, 4], [0x26ff, 0x16]],
  3: [
    [0x271f, 0], [0x2716, 0x80], [0x271e, 0], [0x2715, 0x80], [0x26fb, 1], [0x2718, 1], [0x2720, 0], [0x2717, 3],
    [0x26ff, 0x1e], [0x2729, 5], [0x2714, 2], [0x2722, 0], [0x2719, 3],
  ],
  4: [
    [0x271f, 0], [0x2716, 0x80], [0x271e, 0], [0x2715, 0x80], [0x26fb, 0x18], [0x2720, 0], [0x2717, 5], [0x2714, 3],
    [0x26ff, 1], [0x2700, 0x24], [0x2706, 0x26], [0x2722, 0], [0x2719, 5], [0x272f, 0], [0x2729, 6], [0x2731, 0], [0x2728, 4],
  ],
  5: [
    [0x26fe, 1], [0x272a, 0], [0x271c, 7], [0x271f, 0], [0x2716, 0x80], [0x271e, 0], [0x2715, 5], [0x26fb, 0x18],
    [0x2720, 0], [0x2717, 4], [0x26ff, 0x1c], [0x2700, 0x24], [0x2706, 0x14], [0x2703, 1], [0x272c, 0], [0x272b, 1],
    [0x272e, 0], [0x272d, 1], [0x272f, 0], [0x2729, 5], [0x2724, 0], [0x271b, 2], [0x271d, 2], [0x2714, 4],
  ],
};

function newDay(e: Engine): void {
  const m = e.mem;
  m.setAll([[0x26fe, 6], [0x270e, 0], [ADDR.BED, 0]]);
  const day = m.get(ADDR.DAY) + 1;
  m.setAll([[ADDR.DAY, day], [0x2714, 1], [ADDR.STORY, 9]]);
  if (day <= LAST_DAY) m.setAll(NEW_DAY[day]);
  m.set(0x2726, 0);
  vars(e).asleep = false;
  e.hideObject(BED);
  e.putKarsten(BED, FACING.DOWN);
  e.speakFromObject(KARSTEN, null);
  e.redraw();
}

/** Events sent by `0x03 nn` in the room's dialog streams (jump table at 0089:0488). */
const DIALOG_EVENT: Record<number, (e: Engine) => void> = {
  10: newDay,
  11: (e) => {
    e.mem.set(ADDR.BED, IN_BED);
    holdPage(e);
    showInBed(e);
    e.redraw();
  },
  12: (e) => e.startSequence(BED, STIRRING),
  13: (e) => void e.walkTo(BED),
  14: (e) => {
    e.addItem(ITEM.TORCH);
    e.mem.set(ADDR.DRAWER_EMPTY, 1);
  },
  15: (e) => {
    e.hideObject(ITEM.TOOLBOX);
    e.addItem(ITEM.TOOLBOX);
  },
};

export const zimmer: RoomModule = {
  // f_0089_0079
  enter(e) {
    const story = e.mem.get(ADDR.STORY);
    vars(e).asleep = false;
    if (story === 0) {
      e.mem.set(ADDR.BED, IN_BED);
      e.speakFromObject(KARSTEN, BED);
      e.runDialog(DIALOG.FIRST_MORNING);
      holdPage(e);
    } else if (story === STORY_BACK_FROM_FATHER) {
      if (e.mem.get(ADDR.BED) !== 0) e.runDialog(7);
    } else if (story in ENTER_DIALOG) {
      e.runDialog(ENTER_DIALOG[story]);
    }
    if (e.mem.get(ADDR.BED) === IN_BED) showInBed(e);
  },

  // Loop of f_0089_0079
  tick(e) {
    if (vars(e).asleep && e.timer100 > SLEEPER_PAUSE) e.showText();
  },

  // f_0089_018b
  callback(e, type, code) {
    if (type === EVENT.CODE) DIALOG_EVENT[code]?.(e);
    else if (type === EVENT.PAGE_READY && vars(e).asleep) holdPage(e);
  },

  handlers: {
    // Benutze Bett
    f_0089_0002(e) {
      const awake = e.mem.get(ADDR.BED) === 0;
      e.runDialog(awake ? DIALOG.NOT_TIRED : (SLEEP_DIALOG[e.mem.get(ADDR.DAY)] ?? SLEEP_DIALOG_OTHER));
      return RESULT.DONE;
    },

    // Betrachte Schublade: only an open drawer shows its content.
    f_0089_0036(e) {
      if (e.objectState(DRAWER) === 0) return RESULT.CONTINUE;
      if (e.mem.get(ADDR.DRAWER_EMPTY) === 0) {
        e.mem.set(ADDR.DRAWER_EMPTY, 1);
        e.runDialog(DIALOG.FOUND_TORCH);
      } else {
        e.runDialog(DIALOG.DRAWER_EMPTY);
      }
      return RESULT.DONE;
    },

    // Nimm Werkzeugkasten
    f_0089_0069(e) {
      e.runDialog(DIALOG.TAKE_TOOLBOX);
      return RESULT.DONE;
    },
  },
};
