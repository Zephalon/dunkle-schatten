// Bei Jörg (room 7). Port of code segment 018b of XP01.
// Dialog numbers index section 3 of the room chunk, see logic/room-06.json.

import { DIALOG_EVENT } from "../dialog";
import type { RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const JOERG = 129;
const STEREO = 200;
const SPEAKER_JOERG = 2;
/** What ringing the bell in the street leads to (DS:0x2717). */
const BELL = 0x2717;
const FIRST_VISIT = 3;
const CODE = { WALK_TO_JOERG: 10, WALK_TO_STEREO: 11, PLAY_CD: 12, STOP_CD: 13 } as const;
const FACING = { UP: 0, LEFT: 3 } as const;
const CD_SONG = 11;
const FADE_MS = 2000;
const vars = roomVars("joerg", () => ({
  /** State of the dialog callback (DS:0x18bc..0x18c0). */
  talk: { withJoerg: false, sequence: 0, shown: 0 },
  /** The CD is loaded and playing (far pointer DS:0x18b8). */
  cdPlaying: false,
}));

export const joerg: RoomModule = {
  // f_018b_0061
  enter(e) {
    vars(e).cdPlaying = false;
    if (e.mem.get(0x2714) === 3) e.mem.set(0x2714, 1);
    e.playObject(JOERG);
  },

  // f_018b_00fe: Jörg's sequence follows the speaker (slot + 1).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).talk, { withJoerg: (arg & SPEAKER_JOERG) !== 0, sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      if (!vars(e).talk.withJoerg) return;
      Object.assign(vars(e).talk, { withJoerg: false, sequence: 0, shown: 0 });
      e.startSequence(JOERG, 0);
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) {
      if (vars(e).talk.withJoerg) vars(e).talk.sequence = arg + 1;
    } else if (type === DIALOG_EVENT.PAGE_READY) {
      if (vars(e).talk.shown === vars(e).talk.sequence) return;
      vars(e).talk.shown = vars(e).talk.sequence;
      e.startSequence(JOERG, vars(e).talk.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === CODE.WALK_TO_JOERG) e.walker?.start(JOERG, FACING.LEFT);
      else if (arg === CODE.WALK_TO_STEREO) {
        e.walker?.start(STEREO, FACING.UP);
        e.fadeOutMusic(FADE_MS); // the room's music makes way
      } else if (arg === CODE.PLAY_CD) {
        vars(e).cdPlaying = true;
        e.playSong(CD_SONG, -1);
      } else if (arg === CODE.STOP_CD && vars(e).cdPlaying) {
        e.stopMusic();
        e.fadeInRoomSong(FADE_MS);
      }
    }
  },

  handlers: {
    // Sprich mit Jörg
    f_018b_0009(e) {
      const m = e.mem;
      m.set(0x26fe, 1);
      if (m.get(BELL) === FIRST_VISIT) {
        e.runDialog(0);
        m.set(BELL, 4);
      } else {
        e.runDialog(1);
        m.setAll([[BELL, 6], [0x272e, 0], [0x272d, 4], [0x2700, 1]]);
        if (m.get(0x2714) === 3) m.set(0x2714, 1);
      }
      m.set(0x2720, 0);
      return RESULT.DONE;
    },
  },
};
