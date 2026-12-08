import { roomVars } from "../engine";
// The finale: the party at the youth centre (F1, room 27), the gang at the
// door (F2, room 28) and the speech (F3, room 29). Port of code segments
// 03fe, 046c and 0485 of XP01. The three rooms hand over to each other by
// text codes; ADDR.STORY_SUB counts the scenes.
// Dialog numbers index section 3 of the room chunks, see logic/room-26.json to room-28.json.

import { DIALOG_EVENT } from "../dialog";
import type { Engine, RoomModule } from "../engine";
import { ADDR } from "../memory";

const ROOM = { PARTY: 27, DOOR: 28, SPEECH: 29 } as const;
/** Exit hotspots the rooms name when they hand over; they decide where Karsten stands afterwards. */
const VIA = { A: 100, B: 101, C: 102, D: 200 } as const;
/** Time a figure waits before it answers, in hundredths of a second. */
const PAUSE = 50;

/** A figure whose reaction to a page comes after a pause: state shared by F2 and F3 (DS:0x194c.., 0x1954..). */
const delayed = () => ({ pending: 0, sequence: 0, shown: 0 });
/** Loop part of both rooms: once the pause is over the figure takes up the held sequence and the text comes up. */
const endPause = (e: Engine, t: ReturnType<typeof delayed>) => {
  if (t.pending === 0 || e.timer100 <= PAUSE) return;
  t.sequence = t.pending - 1;
  t.pending = 0;
  e.showText();
};
/** Text code 10 of both rooms: the page waits, the figure stands still meanwhile. */
const startPause = (e: Engine, t: ReturnType<typeof delayed>) => {
  e.hideText();
  t.pending = t.sequence + 1;
  t.sequence = 0;
  e.timer100 = 0;
};

// ---- F1 ---------------------------------------------------------------------

/** Klaus: a figure made of parts while he stands, a side figure when he walks to the stage (DS:0x193c). */
const KLAUS = 200;
const KLAUS_GRAPH = 1;
const NODE = { START: 400, MIDWAY: 401, STAGE: 402, GONE: 403 } as const;
const KLAUS_X_LATER = 100;
const FRIENDS = [128, 132] as const;
const BAND = 204;
const CROWD = [211, 213, 214, 215, 216, 217, 219] as const;
const LIGHTS = [221, 223, 224] as const;
const SPEAKER = { KLAUS: 2, FRIENDS: 4 } as const;
/** Voices from the crowd hang at fixed places (speaker slots 4..9). */
const CROWD_VOICES = [[4, 150, 80], [5, 170, 85], [6, 130, 60], [7, 190, 65], [8, 150, 70], [9, 160, 64]] as const;
const SPOT_AT_STAGE = 3001;
/** Text pages come and go faster during the finale (DS:0x167d..0x1683). */
const FINALE_TIMING = { min: 103, perChar: 7, per32: 10, max: 1000 } as const;
/** Dialog per scene (ADDR.STORY_SUB), played one after the other. */
const SCENES = [0, 1, 2, 3, 6, 7] as const;
const SONG = { FIRST: 5, APPLAUSE: 14, PARTY: 15 } as const;
const FADE_MS = 4000;
const APPLAUSE_TIME = 500;
/** What the room's loop waits for (DS:0x194a). */
const WAIT = { NONE: 0, KLAUS_MIDWAY: 1, KLAUS_MIDWAY_KARSTEN_LEAVES: 2, KLAUS_ON_STAGE: 3, APPLAUSE: 4 } as const;

const vars = roomVars("finale", () => ({
  /** State of F1's dialog callback (DS:0x1944..0x194a). */
  party: { mask: 0, sequence: 0, shown: 0, wait: WAIT.NONE as number },
  atDoor: delayed(),
  onStage: delayed(),
  light: { fade: FADE.NONE as number, step: LIGHT.DARK as number },
}));

const play = (e: Engine, ids: readonly number[], sequence: number) => ids.forEach((id) => e.startSequence(id, sequence));
/** The friends follow the mood of the crowd unless they take part in the talk. */
const mood = (e: Engine, crowd: number, friends: number) => {
  play(e, CROWD, crowd);
  if (!(vars(e).party.mask & SPEAKER.FRIENDS)) play(e, FRIENDS, friends);
};
const klausWalks = (e: Engine, node: number) => e.walkActor(KLAUS, node, 0);

/** Text codes of F1's dialogs (table at 03fe:067c). */
const PARTY_CODE: Record<number, (e: Engine) => void> = {
  10: (e) => void e.walkTo(FRIENDS[0]),
  11: (e) => void e.walkTo(VIA.A),
  12: (e) => void e.walkTo(KLAUS),
  13: (e) => void e.walkTo(VIA.B),
  // Klaus sets out for the stage: the walking figure takes the place of the standing one.
  17: (e) => {
    e.placeActor(KLAUS, KLAUS_GRAPH, NODE.START, 0);
    klausWalks(e, NODE.MIDWAY);
    e.hideObject(KLAUS);
    vars(e).party.wait = WAIT.KLAUS_MIDWAY;
    vars(e).party.mask = 0;
  },
  18: (e) => {
    if (vars(e).party.wait === WAIT.KLAUS_MIDWAY) {
      vars(e).party.wait = WAIT.KLAUS_MIDWAY_KARSTEN_LEAVES;
      e.hideText();
    } else {
      e.walkTo(VIA.B);
      klausWalks(e, NODE.STAGE);
    }
  },
  19: (e) => {
    klausWalks(e, NODE.STAGE);
    vars(e).party.wait = WAIT.KLAUS_ON_STAGE;
    e.hideText();
  },
  20: (e) => e.startSequence(BAND, 2),
  21: (e) => {
    e.goToRoom(ROOM.DOOR, VIA.A);
    e.hideText();
  },
  22: (e) => {
    e.goToRoom(ROOM.SPEECH, VIA.B);
    e.hideText();
  },
  25: (e) => e.startSequence(BAND, 1),
  26: (e) => {
    e.startSequence(BAND, 1);
    e.playSong(SONG.FIRST, 0);
  },
  27: (e) => {
    e.hideText();
    e.startSequence(BAND, 1);
    vars(e).party.wait = WAIT.APPLAUSE;
    e.timer100 = 0;
    e.playSong(SONG.APPLAUSE, -1);
  },
  28: (e) => {
    e.startSequence(LIGHTS[0], 2);
    e.startSequence(LIGHTS[1], 2);
    e.startSequence(LIGHTS[2], 0);
    e.fadeOutMusic(FADE_MS);
  },
  29: (e) => {
    e.startSequence(LIGHTS[1], 2);
    e.startSequence(LIGHTS[2], 2);
    e.stopMusic();
    e.playSong(SONG.PARTY, -1);
  },
  30: (e) => mood(e, 0, 0),
  31: (e) => {
    play(e, CROWD, 1);
    play(e, LIGHTS, 1);
    if (!(vars(e).party.mask & SPEAKER.FRIENDS)) play(e, FRIENDS, 5);
  },
  32: (e) => mood(e, 2, 6),
  33: (e) => e.playSong(SONG.PARTY, -1),
  40: (e) => {
    e.endGame();
    e.hideText();
  },
  110: (e) => void (vars(e).party.sequence = 0),
};

export const f1: RoomModule = {
  // f_03fe_000f up to its loop
  enter(e) {
    e.hidePointer();
    e.setTextTiming(FINALE_TIMING);
    vars(e).party.wait = WAIT.NONE;
    const scene = e.mem.get(ADDR.STORY_SUB);
    if (scene === 0) e.playObject(KLAUS);
    else if (scene <= 3) {
      e.moveObject(KLAUS, KLAUS_X_LATER);
      e.playObject(KLAUS);
    } else if (scene <= 6) {
      // After his speech Klaus is out of the picture: this waypoint is not on his graph.
      e.hideObject(KLAUS);
      e.placeActor(KLAUS, KLAUS_GRAPH, NODE.GONE, 1);
    }
    [BAND, FRIENDS[1], FRIENDS[0], ...CROWD.slice(0, 6), CROWD[6], LIGHTS[0], LIGHTS[1], LIGHTS[2]].forEach((id) => e.playObject(id));
    CROWD_VOICES.forEach(([slot, x, y]) => e.placeSpeaker(slot, { x, y }));
    e.runDialogSequence(ADDR.STORY_SUB, SCENES);
  },

  // Loop of f_03fe_000f (jump table at 03fe:02c6)
  tick(e) {
    const klausAt = e.actorAt(KLAUS);
    if (vars(e).party.wait === WAIT.KLAUS_MIDWAY || vars(e).party.wait === WAIT.KLAUS_MIDWAY_KARSTEN_LEAVES) {
      if (klausAt !== NODE.MIDWAY) return;
      e.walkTo(vars(e).party.wait === WAIT.KLAUS_MIDWAY ? SPOT_AT_STAGE : VIA.B);
      klausWalks(e, NODE.STAGE);
      vars(e).party.wait = WAIT.NONE;
      e.showText();
    } else if (vars(e).party.wait === WAIT.KLAUS_ON_STAGE) {
      if (klausAt !== NODE.STAGE) return;
      vars(e).party.wait = WAIT.NONE;
      e.goToRoom(ROOM.SPEECH, VIA.B);
    } else if (vars(e).party.wait === WAIT.APPLAUSE && e.timer100 > APPLAUSE_TIME) {
      e.showText();
      vars(e).party.wait = WAIT.NONE;
    }
  },

  // f_03fe_033a
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) {
      Object.assign(vars(e).party, { mask: e.mem.get(ADDR.STORY_SUB) < 5 ? arg & (SPEAKER.KLAUS | SPEAKER.FRIENDS) : 0, sequence: 0, shown: 0 });
    } else if (type === DIALOG_EVENT.END || type === DIALOG_EVENT.ABORT) {
      [FRIENDS[1], FRIENDS[0]].forEach((id) => e.playObject(id));
      if (vars(e).party.mask & SPEAKER.FRIENDS) e.playObject(KLAUS);
      vars(e).party.mask = 0;
    } else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).party.sequence = (arg > 3 ? 0 : arg) + 1;
    else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (vars(e).party.shown === vars(e).party.sequence) return;
      vars(e).party.shown = vars(e).party.sequence;
      if (vars(e).party.mask & SPEAKER.FRIENDS) play(e, FRIENDS, vars(e).party.sequence);
      if (vars(e).party.mask & SPEAKER.KLAUS) e.startSequence(KLAUS, vars(e).party.sequence);
    } else if (type === DIALOG_EVENT.CODE) PARTY_CODE[arg]?.(e);
  },

  handlers: {},
};

// ---- F2 ---------------------------------------------------------------------

const GANG_LEADER = 200;
const SPEAKER_SLOT_LEADER = 1;
/** Dialog of F2 per scene (jump table at 046c:00bb); scene 4 has none. */
const DOOR_SCENES: Record<number, number> = { 1: 0, 2: 1, 3: 2, 5: 4 };
const DOOR_BACK: Record<number, number> = { 20: VIA.A, 21: VIA.D, 22: VIA.C };

export const f2: RoomModule = {
  // f_046c_0006 up to its loop
  enter(e) {
    e.playObject(GANG_LEADER);
    const dialog = DOOR_SCENES[e.mem.get(ADDR.STORY_SUB)];
    if (dialog !== undefined) e.runDialog(dialog);
  },

  tick: (e) => endPause(e, vars(e).atDoor),

  // f_046c_00c5: the leader talks (sequence 1) or listens (0).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.START) Object.assign(vars(e).atDoor, { sequence: 0, shown: 0 });
    else if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).atDoor.sequence = arg === SPEAKER_SLOT_LEADER ? 1 : 0;
    else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (vars(e).atDoor.shown === vars(e).atDoor.sequence) return;
      vars(e).atDoor.shown = vars(e).atDoor.sequence;
      e.startSequence(GANG_LEADER, vars(e).atDoor.sequence);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === 10) startPause(e, vars(e).atDoor);
      else if (DOOR_BACK[arg] !== undefined) e.goToRoom(ROOM.PARTY, DOOR_BACK[arg]);
    }
  },

  handlers: {},
};

// ---- F3 ---------------------------------------------------------------------

const ON_STAGE = [200, 202, 204] as const;
/** Voices from the audience hang in a row below the stage (speaker slots 4..9). */
const AUDIENCE_VOICES = [[4, 150], [5, 170], [6, 130], [7, 190], [8, 110], [9, 210]] as const;
const AUDIENCE_Y = 120;
/** The stage light: palette colour 66 runs through colours 2..15 of the room's palette, one step per tenth of a second. */
const LIGHT = { COLOUR: 0x42, DARK: 2, BRIGHT: 16, STEP_TIME: 10 } as const;
const FADE = { NONE: 0, UP: 1, DOWN: 2 } as const;

export const f3: RoomModule = {
  // f_0485_000e up to its loop
  enter(e) {
    vars(e).light.step = LIGHT.DARK;
    ON_STAGE.forEach((id) => e.playObject(id));
    // Karsten is one of the three on stage: what he says hangs over that figure (f_0cfd_1a8c).
    e.speakFromObject(0, ON_STAGE[2]);
    AUDIENCE_VOICES.forEach(([slot, x]) => e.placeSpeaker(slot, { x, y: AUDIENCE_Y }));
    e.runDialog(0);
  },

  // Loop of f_0485_000e
  tick(e) {
    endPause(e, vars(e).onStage);
    if (vars(e).light.fade === FADE.NONE || e.timer100 <= LIGHT.STEP_TIME) return;
    vars(e).light.step += vars(e).light.fade === FADE.UP ? 1 : -1;
    const done = vars(e).light.fade === FADE.UP ? vars(e).light.step >= LIGHT.BRIGHT : vars(e).light.step < LIGHT.DARK;
    if (done) vars(e).light.fade = FADE.NONE;
    else e.copyColour(LIGHT.COLOUR, vars(e).light.step);
    e.timer100 = 0;
  },

  // f_0485_01c6: all three on stage follow the speaker (slot + 1, slots above 2 count as nobody).
  callback(e, type, arg) {
    if (type === DIALOG_EVENT.PAGE_BEGIN) vars(e).onStage.sequence = arg + 1 > 3 ? 0 : arg + 1;
    else if (type === DIALOG_EVENT.PAGE_READY || type === DIALOG_EVENT.TEXT_BACK) {
      if (vars(e).onStage.shown === vars(e).onStage.sequence) return;
      vars(e).onStage.shown = vars(e).onStage.pending !== 0 ? 0 : vars(e).onStage.sequence;
      play(e, ON_STAGE, vars(e).onStage.shown);
    } else if (type === DIALOG_EVENT.CODE) {
      if (arg === 10) startPause(e, vars(e).onStage);
      else if (arg === 11 || arg === 12) {
        vars(e).light.fade = arg === 11 ? FADE.UP : FADE.DOWN;
        e.timer100 = 0;
      } else if (arg === 20) e.goToRoom(ROOM.PARTY, VIA.C);
    }
  },

  handlers: {},
};
