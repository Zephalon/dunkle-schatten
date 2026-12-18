// Game core: verb dispatch, dialogs, inventory and state bytes. Pure logic
// without rendering; time passes only through `tick` (120 ticks per second).
// What happened is also reported as an ordered list of outputs for tests and logs.
//
// Ported from XP01 (see tools/docs/re/PROGRAMM.md, "Wo die Spiellogik liegt" and
// "Verdrahtung der Räume und Verb-System"). Engine calls whose
// effect is not simulated yet (walking, animation, redraw) are passed through
// as `call` outputs under their original function name.

import { AnimPlayer, HIDDEN_FRAME } from "./anim";
import { roomName } from "./data";
import type { AnimSection, DialogBlock, DialogSegment, GameData, Handler, Hotspot, RoomEntry, RoomLogic, SceneActor, SceneObject, Token } from "./data";
import { DIALOG_EVENT, DialogPlayer, type Speech } from "./dialog";
import { ADDR, Memory } from "./memory";
import { CONDITIONS } from "./plus/conditions";
import { chained, hooksAt } from "./plus/scenes";
import { TASKS, epilogueFor, taskDue, type TaskText } from "./plus/tasks";
import { GLOBAL_KEY, REPLY_VERBS, newPlusState, nextStage, type ActVerb, type ItemVerb, type Place, type PlusData, type PlusState } from "./plus/variants";
import { PHASE, Sentence, STATE as SENTENCE } from "./sentence";
import { Ending, layoutCredits, type CreditLine } from "./ending";
import { Intro, START } from "./intro";
import type { Screen } from "./screens";
import { FACING, FRAMES_PER_DIRECTION, KARSTEN_GAIT, TICKS_PER_SECOND, Walker } from "./walk";
import type { Gait } from "./walk";

export { PHASE };

export const VERB = {
  LOOK: 1,
  TALK: 2,
  TAKE_OR_GIVE: 3,
  USE: 4,
  USE_WITH: 5,
  OPTIONS: 6,
  OPEN: 7,
  CLOSE: 8,
  GIVE: 9,
  WALK_THROUGH: 10,
  TAKE: 12,
  WALK_TO: 13,
} as const;

/** Handler results, as returned by the original functions. RETRY runs the search again with the verb the handler set. */
export const RESULT = { CONTINUE: 0, DONE: 10, RETRY: -1 } as const;

export const OBJECT = { ITEM: 0, SWITCH: 1, ANIMATED: 2, DOOR: 4, FIGURE_A: 9, FIGURE_B: 10 } as const;
/**
 * Object types whose hotspot disappears together with the object. Type 9
 * (only the ruin's entrance, room 18) is not one of them: the entrance can be
 * walked through exactly when its object is off.
 */
const REMOVABLE: readonly number[] = [OBJECT.ITEM, OBJECT.FIGURE_B];
const ON = 1;
/** Flag bit 1: switched off by an animation showing "no frame". */
const HIDDEN = 2;
const DOOR_STATE = 3;
/** Sequences of a door's animation script. */
const DOOR_SEQUENCE = { CLOSE: 0, OPEN: 1 } as const;
/** Events sent by animation scripts that the engine itself reads (f_0eb9_1d97). */
const ANIM_EVENT = { RELEASE_TEXT: 1, DOOR_OPEN: 2, DOOR_CLOSED: 3, HIDE_TEXT: 5, SHOW_TEXT: 6, DOOR_OPENS: 8, GESTURE_DONE: 11, GESTURE_DONE_2: 12 } as const;
/** Sound numbers of `Engine.sound`. */
/** Steps of each effect and hundredths of a second per step. */
const EFFECT = { out: { steps: 32, per: 3 }, in: { steps: 32, per: 2 }, blind: { steps: 24, per: 4 }, dissolve: { steps: 100, per: 1 } } as const;
/** Entries of the options menu, in the order of `tables.menu.items`. */
/**
 * SAVEGAME.CFG of the original (f_147a_0373, read by f_147a_0072 at the start):
 * what the options menu sets, kept apart from the saved game.
 */
export type Config = { mouse: number; text: GameData["tables"]["textTiming"]; speed: number };
export const MENU = { SOUND: 0, MOUSE: 1, TEXT: 2, SPEED: 3, SAVE: 4, LOAD: 5, QUIT: 6, BACK: 7 } as const;
/** Questions of the menu, in the order of `tables.menu.questions`. */
export const QUESTION = { SAVE: 0, LOAD: 1, QUIT: 2, SAVE_FIRST: 3 } as const;
/** The state bytes a saved game holds. */
const SAVED_MEMORY = { FROM: 0x26f6, COUNT: 0x45 } as const;
/** DS:0x1f48 after loading: Karsten is put back where his record says (f_0a9f_10b5). */
const VIA_RESTORED = -1;
/** f_0eb9_017a: the music fades with the picture; the effect picks one of six tints. */
const LEAVE = { MUSIC_FADE_MS: 1500, TINTS: [1, 6] } as const;
/** Records of `tables.pointers`: f_0590_064d picks 0, 2, 4 or 5, a click region one of 1..5. */
const POINTER = { ARROW: 0, QUESTION: 1, HAND: 2, LISTENING: 4, TALKING: 5 } as const;
/** Top line of the region an open choice puts over the panel. */
const CHOICE_TOP = 132;
const FIRST_ROOM_SOUND = 12;
const ROOM_TYPE = { WOOD: 3, FINALE: 5 } as const;
const WOOD_SOUNDS = 20;
const NO_SONG = -1;
const FOREVER = 0xffff;
const SOUND = { GESTURE: 2, DOOR_OPENS: 3, DOOR_CLOSED: 4, REACH: 8 } as const;
/** Text codes that only play a sound (inner jump table of f_0eb9_1968): code, sound number. */
const TEXT_SOUND: Readonly<Record<number, number>> = { 50: 5, 51: 6, 52: 7, 55: SOUND.REACH, 56: 10, 57: 9, 59: 11, 60: 18, 61: 18, 62: 18 };
const FRAME_OPEN = 1;
const INVENTORY_SLOTS = 8;
const INVENTORY_ROW = 4;
/**
 * Part of a figure made of several sprites, as laid out by f_0883_1a82.
 * `+2` placement (PLACE), `+3` format, `+4` object id, then either
 * x/y offsets (`+10`) and one sprite frame per figure frame (`+0xe`), or
 * (format 1) 8 bytes per figure frame from `+10`: placement, sprite frame, x, y, mirrored.
 */
const PART = { PLACE: 2, FORMAT: 3, OBJECT: 4, X: 10, Y: 12, FRAMES: 0xe, RECORDS: 10, RECORD_SIZE: 8 } as const;
const RECORD = { PLACE: 0, FRAME: 1, X: 2, Y: 4, MIRRORED: 6 } as const;
/** How a part is placed against the main part. */
const PLACE = { MAIN: 0, BELOW_STACK: 1, BELOW_MAIN: 2, ABOVE_STACK: 3, ABOVE_MAIN: 4, AT_MAIN_TOP: 5, ABSOLUTE: 6 } as const;
type Figure = { code: Uint8Array; main: number; parts: { at: number; object: number }[] };
const MAX_STEPS = 64;
/** Animation modes of an object record (+0x12), stepped by f_0883_012a. */
const ANIMATION = { NONE: 0, LOOP: 1, BACK_AND_FORTH: 2, RANDOM: 3 } as const;
/**
 * Changing part of an object record: flag byte (+2), position (+4), frame (+9), scale (+0xe)
 * and countdown to the next frame (+0x16). `mirrored` is flag bit 0x40.
 */
type ObjectState = { flags: number; frame: number; timer: number; x: number; y: number; mirrored: boolean; scaleX: number; scaleY: number };

/** Actor types f_0a9f_02cf mirrors for facing down and left; the others never turn. */
const MIRRORED_ACTORS = [6, 7];
/** Actor types that stop on their first walk frame instead of the frame behind the walk frames (f_0a9f_0892). */
const REST_ON_FIRST_FRAME = [6, 16];
const KARSTEN_GRAPH = 0;
const TIMER_100_HZ = 100;
/** Class the game gives an exit it sends Karsten through (f_1586_05e1). */
const CLASS_DOOR = 1;
type Actor = { record: SceneActor; walker: Walker | null; placed: boolean };
export type DrawnActor = { id: number; layer: number; x: number; y: number; scale: number; sprite: number; mirrored: boolean };

export type Output =
  /** A page of speech came up, see `Speech`. */
  | ({ kind: "page" } & Speech)
  /** A page of the background channel: people talking among themselves. */
  | ({ kind: "background" } & Speech)
  | { kind: "room"; room: number }
  /** The game has been played through. */
  | { kind: "end" }
  /** The game was saved, or with null the saved game was given up: the shell keeps `game` and hands it back as `Engine.savedGame` at the next start. */
  | { kind: "saved"; game: SaveGame | null }
  /** A saved game has replaced the state: what the shell has gathered about the game so far is of another one. */
  | { kind: "restored" }
  /** "Spiel beenden" of the options menu (the original returns to DOS). */
  | { kind: "quit" }
  /** The options menu was closed: the shell keeps `config` and hands it back as `Engine.config` at the next start. */
  | { kind: "config"; config: Config }
  /** Calls of the sound driver (played by src/audio): a sound starts, */
  | { kind: "sound"; sound: number; sample: number }
  /** all sounds stop, */
  | { kind: "silence" }
  /** a song starts, `repeats` 0xffff for ever, silent and rising within `fadeMs` if that is not 0, */
  | { kind: "music"; song: number; repeats: number; fadeMs: number }
  /** the music fades out within `ms`, */
  | { kind: "musicFade"; ms: number }
  /** the music stops. */
  | { kind: "musicStop" }
  | { kind: "call"; fn: string; args: number[] };

/**
 * Picture effect of a room change (segment 10b8), drawn by the shell. The
 * game stands still while it runs. `step` of `steps` have been drawn.
 *   out    f_10b8_0210: the picture turns into a mosaic in shades of one
 *          colour (`tint`: bit 0 red, 1 green, 2 blue), growing from the centre
 *   in     f_10b8_0cab: the new picture slides in, even lines from the left, odd from the right
 *   blind  f_10b8_03ba: the new picture rolls down over the old one (wood, finale)
 *   dissolve  f_11a0_0451: the options menu comes up pixel by pixel
 * `to`: the room that comes next (`out`) or has been entered.
 */
export type Transition = { kind: "out" | "in" | "blind" | "dissolve"; tint: number; to: number; step: number; steps: number };

/**
 * The game's one saved game (f_147a_044e): what the original copies into its
 * save buffer. Room modules keep their own variables, as the original does
 * not save them either: loading enters the saved room anew.
 *   memory   the state bytes DS:0x26f6..0x273a
 *   objects  the state of the objects of every room seen (DS:0x1f56, 0x20 bytes per room)
 *   karsten  from his record DS:0x1693: waypoint (-1 while he walks), facing, bit 0, delay byte
 *   vars     the variables of the room modules. Not part of the original's saved game:
 *            only `Engine.capture` writes them, for the remake's own backups.
 */
export type SaveGame = {
  /** SAVE_VERSION when it was saved; a saved game of another version is not loaded. */
  version: number;
  room: number;
  memory: number[];
  objects: [room: number, states: [id: number, state: ObjectState][]][];
  inventory: number[];
  inventoryFirst: number;
  karsten: { node: number; facing: number; visible: boolean; speed: number };
  vars?: [module: string, values: object][];
  /** Spiel+: what its texts have counted (src/engine/plus/variants.ts). */
  plus?: PlusState;
};

/** Counts up whenever the shape of `SaveGame` changes. */
export const SAVE_VERSION = 1;

export type HandlerFn = (engine: Engine) => number;
/**
 * Left in `Engine.completion` by a handler that returns a wait code. Called
 * when the wait is over (`interrupted` 0) or the player does something else
 * (1, 2); returning 0 asks to be called again.
 */
export type Completion = (engine: Engine, interrupted: number) => number;

export type RoomModule = {
  /**
   * Start of the room's main function: may replace the exit Karsten is taken
   * to have come through (`from` is the room he left, 0 at the start).
   */
  arrive?: (engine: Engine, via: number, from: number) => number;
  /** Body of the room's main function up to its event loop. */
  enter?: (engine: Engine) => void;
  /** Events sent by the room's animation scripts (opcode 23), after the engine has read them. */
  animation?: (engine: Engine, object: number, event: number) => void;
  /** The room's additions to the main loop, run on every pass after the engine's own work. */
  tick?: (engine: Engine) => void;
  /** Room callback for dialog events, `type` is one of DIALOG_EVENT (7 = `0x03 nn` from a text). */
  callback?: (engine: Engine, type: number, code: number) => void;
  /** Keyed by original function name, matching `Handler.fn`. */
  handlers: Record<string, HandlerFn>;
};

/**
 * The variables of a room module: what the original keeps as statics of the
 * room's code in the data segment. They belong to the engine, so two games
 * do not share them, and live as long as it does, across rooms. Like the
 * original the saved game does not hold them.
 *
 *     const vars = roomVars("joerg", () => ({ cdPlaying: false }));
 *     vars(e).cdPlaying = true;
 */
export const roomVars = <T extends object>(module: string, initial: () => T) => (engine: Engine): T => engine.vars(module, initial);

const ANY_TARGET = -1;
const MAX_RETRIES = 4;
/** Global dialog numbers from here on are item descriptions. */
/** Item 19, "Broschüre". */
const START_ITEM = 19;
const ITEM_DIALOGS = 0x4000;
/** Global dialog played when a requested dialog does not exist. */
const MISSING_DIALOG = 19;
/** Waypoint id of the spot behind an exit is the exit's id plus this. */
export const BEHIND_EXIT = 2000;
/** Waypoint used as start position when Karsten does not come through an exit. */
const DEFAULT_SPOT = 0x7f;
const SETTLE_STEP = 2;
const SETTLE_LIMIT = 120 * 600;
/** Ticks `arriveNow` goes through at most: more than the longest way of a room takes. */
const ARRIVE_LIMIT = 120 * 120;
/** Text codes read by the engine's own dialog callback f_0eb9_1968 before the room sees them. */
const GESTURE = {
  FACE: 90, HANDLE: 94, HANDLE_PAGE: 98, FACE_AND_TALK: 100, TALK: 104, REACH: 105, REACH_DOWN: 106, REACH_RIGHT: 107,
  LISTEN: 110, HIDE_TEXT: 111, TALK_SPECIAL: 112,
} as const;
/** How many kinds of f_0a9f_10f7 the codes from HANDLE and from HANDLE_PAGE on select. */
const HANDLE_KINDS = { TALK: 4, PAGE: 2 } as const;
/** DS:0x1e5a: Karsten keeps the pose of a handling gesture until the talk ends, or until the next page. */
const HELD = { NO: 0, TALK: 1, PAGE: 2 } as const;
/**
 * Karsten's gesture sequences besides the talking ones. He handles something
 * with his back to the viewer (again and again, or once); he reaches out to
 * the right, or to the side he is mirrored to.
 */
const HAND_SEQUENCE = { HANDLE_LOOP: 0, HANDLE_ONCE: 1, REACH_RIGHT: 10, REACH_AS_MIRRORED: 11 } as const;
/** Sequence of text code 105 by the way Karsten looks (jump table at 0eb9:1cd9). */
const REACH_BY_FACING = [HAND_SEQUENCE.HANDLE_ONCE, HAND_SEQUENCE.REACH_RIGHT, HAND_SEQUENCE.REACH_AS_MIRRORED, HAND_SEQUENCE.REACH_AS_MIRRORED] as const;
/** The room's callback does not get the page events of speaker slots above this one. */
const LAST_ROOM_SLOT = 8;
/** Text codes 120..129: Karsten leaves through exit 100..109 once the talk is over. */
const LEAVE_CODE = { FIRST: 120, LAST: 129, EXIT_OFFSET: 20 } as const;
const DIRECTIONS = 4;
/** Karsten's gesture sequences: per direction one for listening and, one higher, one for talking. */
const TALK_SEQUENCE = { FIRST: 2, PER_DIRECTION: 2, SPECIAL: 12 } as const;
/** DS:0x1e52: no gesture / the talk gesture, to be worked out when the page comes up. */
const NO_GESTURE = -1;
const NO_HINT = -1;
/** Control characters in the sentence line that switch its colour (table at 0c3f:04c2). */
const SENTENCE_CODE = { POINTED: "\t", MISSING: "\n", SET: "\r" } as const;
const SENTENCE_COLOUR: Record<string, SentenceRun["colour"]> = { "\t": "pointed", "\n": "missing", "\r": "set" };
/** DS:0x53f: stands in the sentence line for a thing that is not named yet. */
const NO_NAME = `${SENTENCE_CODE.MISSING} ??? `;
/** A stretch of the sentence line in one colour. */
/**
 * A hotspot the player can act on, for the remake's markers: its name, what
 * kind of thing it is and the point of the picture that belongs to it and
 * lies nearest to the middle of its region. An exit carries where it leads.
 */
export type Spot = { id: number; name: string; kind: "exit" | "person" | "thing"; x: number; y: number };
const CLASS_PERSON = 2;
const CLASS_PLACE = 3;

export type SentenceRun = { text: string; colour: "set" | "pointed" | "missing" };
/** A hotspot's label shown at the pointer: the text and where the pointer was when it came up. */
export type Rgb = [number, number, number];
export type Hint = { text: string; x: number; y: number };
const TALK_GESTURE = -2;
/** Object id of Karsten's entry in the shared animation scripts (his actor id 0xff, negated). */
const KARSTEN_SCRIPT = 0xff01;
const hexBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16));

export class Engine {
  readonly mem = new Memory();
  /** Sorted ascending, like the original byte array at DS:0x1602. */
  /**
   * DS:0x1602, count in DS:0x15fe. The original's data segment starts with one
   * item, the brochure from school; Karsten gives it to his father in their
   * quarrel (Wohnzimmer, dialog code 16).
   */
  readonly inventory: number[] = [START_ITEM];
  /** Index of the item in the first slot of the panel (DS:0x15ff). */
  inventoryFirst = 0;
  readonly out: Output[] = [];
  /**
   * DS:0x28bb. A handler may leave a function here and return a wait code
   * (8..12: until a dialog, a walk or an animation has finished); it runs afterwards.
   */
  completion: Completion | null = null;
  /** Verb, objects and progress of the sentence the player builds (DS:0x288d..0x289d). */
  readonly sentence: Sentence;
  /** Optional comfort switches; everything off is the original's behaviour. */
  readonly comfort = {
    instantSkip: false,
    /** Text codes 120..129 do not send Karsten out of the room after a talk. */
    stayAfterTalk: false,
    /** Behind the intro the game begins at once; the original first opens its options menu on the black picture. */
    directStart: false,
  };

  /**
   * Spiel+, not in the original: the new texts, null while the game is played
   * without them, and what they have counted. The shell sets `plus`.
   */
  plus: PlusData | null = null;
  private plusState: PlusState = newPlusState();

  /** Karsten on the walk graph of the current room, null in rooms without one. */
  walker: Walker | null = null;

  /** Object states per room, copied from the scene data on first visit. */
  private readonly objectStates = new Map<number, Map<number, ObjectState>>();
  /** Script players of the current room by object id; the scripts are loaded anew with every visit. */
  private readonly players = new Map<number, AnimPlayer>();
  /** Figures made of several objects, by the id of their main object. */
  private readonly figures = new Map<number, Figure>();
  /** Ids of the objects that are a part of a figure, mapped to the figure's main object. */
  private readonly partOf = new Map<number, number>();
  /** Walking side figures of the current room by id. */
  private readonly actors = new Map<number, Actor>();
  /** Set once the game has been played through. */
  ended = false;
  private inputLocked = false;
  private pointerShown = true;
  /** Hotspot of the picture the pointer rests on and where the pointer is (DS:0x1860 and DS:0x1854). */
  private pointed: { id: number; x: number; y: number } | null = null;
  /** DS:0x28a3: the hotspot the hint was last decided for, NO_HINT after a click. */
  private hinted = NO_HINT;
  private hintShown: Hint | null = null;
  /** Palette entries of the room that a room function has given another entry's colour (index to source). */
  private readonly copiedColours = new Map<number, number>();
  /** Bit 0 of Karsten's actor record (DS:0x1695): a room may take him out of the picture for a scene. */
  karstenVisible = true;
  /**
   * DS:0x1c82: a clock of 100 ticks per second that room modules set to 0 and
   * read for their waits (the game clock runs at 120).
   */
  timer100 = 0;
  private timer100Rest = 0;
  /** Animation event a handler waits for (DS:0x28c1), 0 for none. */
  awaitedEvent = 0;
  /** DS:0x1ed0: held-back text comes up once Karsten stands. */
  private textAfterWalk = false;
  /** Strings a dialog text can take in (DS:0x1689). */
  readonly textArguments: string[] = [];
  private nextRoom: { room: number; via: number } | null = null;
  /** The options menu while it is open: the choice each entry shows. The game stands still meanwhile. */
  menu: { choices: number[]; question: number | null } | null = null;
  /** DS:0x1744 with the save buffer: the saved game, if there is one. */
  savedGame: SaveGame | null = null;
  /**
   * The room the game begins in once the options menu is closed, null while
   * the game runs: XP01 opens its menu before the first room (f_04e3_0001).
   */
  private opening: { room: number; via: number } | null = null;
  /** The saved game that takes effect when the room has been left (the original goes through room 60 for that). */
  private pending: SaveGame | null = null;
  /** The saved game last brought back: Karsten's place in the room entered after it. */
  private restored: SaveGame | null = null;
  private menuChoices: number[];
  /** DS:0x212: "Musik ein" of the options menu; off, neither sounds nor music are played. */
  private soundOn = true;
  /** DS:0x214..0x218: the song that plays for ever, to be taken up again when the sound comes back. */
  private loopingSong: number = NO_SONG;
  /** Karsten's record, +0x14 (DS:0x16a7): the walking speed of the options menu changes it. */
  private readonly karstenGait: Gait = { ...KARSTEN_GAIT };
  /** What comes before the game (XP00.EXE): logos, title and start menu. */
  private intro: Intro | null = null;
  /** What follows the game (segment 12d3): the credits or the pictures shown on quitting. */
  private ending: Ending | null = null;
  readonly credits: { lines: CreditLine[]; height: number };
  /** The effect of a room change that is running. */
  transition: Transition | null = null;
  /** Speaker tables changed by their rooms, by room index. */
  private readonly speakerTables = new Map<number, number[]>();
  /** Variables of the room modules by module name, see `roomVars`. */
  private readonly moduleVars = new Map<string, object>();
  /** DS:0x285d: the song of the room, loaded when it was entered. */
  private roomSong: number = NO_SONG;
  private readonly speakerPlaces = new Map<number, { x: number; y: number }>();
  private readonly speakerObjects = new Map<number, number>();
  /** Door Karsten opened or came through (DS:0x1ede); it closes once he walks elsewhere. */
  private autoDoor = 0;
  /** Where Karsten is being sent (DS:0x289f). */
  private walkTarget = 0;
  /** Display times of text pages (DS:0x167d..0x1683); a copy, because the finale changes them. */
  private readonly textTiming: GameData["tables"]["textTiming"];
  private readonly dialogs: DialogPlayer;
  /** Second channel of the text system (DS:0x1de8..): talk that runs beside the game, without stopping it. */
  private readonly background: DialogPlayer;
  /** Dialogs the background channel picks from again and again (DS:0x1e04, 0x1e06). */
  private backgroundLoop: { first: number; last: number } | null = null;
  /**
   * State of the dialog callback f_0eb9_1968: gesture wanted for the page
   * (DS:0x1e52) and the one to return to (DS:0x1e50), direction to turn to
   * when the page comes up (0x1e54), listening sequence of the direction he
   * talks in (0x1e56, 0 = no talk gestures) and the direction to end in (0x1e58).
   */
  private readonly talk = { gesture: NO_GESTURE, saved: NO_GESTURE, facing: -1, base: 0, restore: FACING.DOWN as number, held: HELD.NO as number };
  /** Karsten's gesture script and the part of his actor record it works on; `active` is animation mode 10. */
  private readonly karsten: { player: AnimPlayer | null; state: ObjectState; active: boolean };
  private seed: number;

  room!: RoomEntry;

  constructor(
    readonly data: GameData,
    private readonly modules: Record<number, RoomModule>,
    private readonly globals: Record<string, HandlerFn>,
    seed = 0,
  ) {
    this.seed = seed >>> 0;
    this.textTiming = { ...data.tables.textTiming };
    this.menuChoices = data.tables.menu.items.map((item) => item.choice);
    this.credits = layoutCredits(data.tables.credits.lines);
    data.tables.textArguments.forEach((text, n) => void (this.textArguments[n] = text ?? ""));
    this.sentence = new Sentence({
      dispatch: (phase) => this.dispatch(phase),
      handles: (phase) => this.findHandlers(phase).length > 0,
      classOf: (id) => this.classOf(id),
      walkTo: (id) => this.walkToThing(id),
      standing: () => !this.walker?.moving,
      arrived: () => this.walkTarget === 0 || !this.walker || this.walker.at === this.walkTarget,
      talking: () => this.talking,
      animationAwaited: () => this.awaitedEvent !== 0,
      complete: (interrupted) => {
        const done = this.completion ? this.completion(this, interrupted) !== 0 : true;
        if (done) this.completion = null;
        return done;
      },
    });
    this.dialogs = new DialogPlayer({
      timing: this.textTiming,
      event: (type, arg) => this.dialogEvent(type, arg),
      argument: (n) => this.textArguments[n] ?? "",
      shown: (speech) => this.out.push({ kind: "page", ...speech }),
      instantSkip: () => this.comfort.instantSkip,
      offers: (segment) => (!segment.days || segment.days.includes(this.mem.get(ADDR.DAY))) && (!segment.when || this.holds(segment.when)),
      spoken: (segment) => {
        if (segment.flag && !this.plusState.flags.includes(segment.flag)) this.plusState.flags.push(segment.flag);
      },
    });
    this.background = new DialogPlayer({
      timing: this.textTiming,
      // The room's callback gets these events too in the original, marked with the channel; no ported room reads them.
      event: (type) => {
        if (type === DIALOG_EVENT.END && this.backgroundLoop) this.startBackground();
      },
      argument: (n) => this.textArguments[n] ?? "",
      shown: (speech) => this.out.push({ kind: "background", ...speech }),
      instantSkip: () => false,
    });
    const state: ObjectState = { flags: ON, frame: 0, timer: 0, x: 0, y: 0, mirrored: false, scaleX: 0, scaleY: 0 };
    this.karsten = { player: this.karstenPlayer(data.dialogs.anim, state), state, active: false };
  }

  private karstenPlayer(anim: AnimSection | null, state: ObjectState): AnimPlayer | null {
    const entry = anim?.entries.find((e) => e.object === KARSTEN_SCRIPT);
    if (!anim || !entry) return null;
    return new AnimPlayer(hexBytes(anim.raw), entry.at, state, {
      random: (min, max) => this.random(min, max),
      event: (event) => this.animationEvent(0, event),
      hotspot: () => {},
    });
  }

  /**
   * Cel of Karsten to draw, counted from his first cel: three groups of six
   * walk frames and a standing frame (up, right, down), then the gesture
   * cels. Left is the right group mirrored.
   */
  get karstenPose(): { cel: number; mirrored: boolean } {
    const { karsten, walker } = this;
    if (karsten.active && karsten.player) return { cel: karsten.player.frame, mirrored: karsten.state.mirrored };
    const facing = walker?.facing ?? FACING.DOWN;
    const mirrored = facing === FACING.LEFT;
    return { cel: (mirrored ? FACING.RIGHT : facing) * FRAMES_PER_DIRECTION + (walker?.shown.frame ?? 0), mirrored };
  }

  /**
   * f_0883_20d9 for Karsten: plays one of his gesture sequences. Like any
   * script it starts at once if none runs, else when the running one allows.
   */
  startGesture(sequence: number): void {
    const { player, state } = this.karsten;
    if (!player || sequence >= player.sequenceCount || this.walker?.moving) return;
    if (!this.karsten.active) {
      // f_14dd_0098: the script takes over from the frame he stands in
      this.karsten.active = true;
      player.frame = this.karstenPose.cel;
      state.mirrored = this.walker?.facing === FACING.LEFT;
    }
    if (player.idle) {
      player.start(sequence);
      state.timer = 0;
    } else {
      player.pending = sequence + 1;
      if (player.canSwitch() !== 0 && player.switchWait < state.timer) state.timer = player.switchWait;
    }
  }

  /** f_14dd_01d4: Karsten stands normally again. */
  private endGesture(): void {
    if (!this.karsten.active) return;
    this.karsten.active = false;
    this.karsten.player?.reset();
  }

  private animateKarsten(dt: number): void {
    const { player, state } = this.karsten;
    if (!this.karsten.active || !player) return;
    if (this.walker?.moving) return this.endGesture();
    state.timer -= dt;
    for (let guard = 0; state.timer <= 0 && guard < MAX_STEPS && this.karsten.active; guard++) player.step();
  }

  /** Verb of the sentence (DS:0x288d). Handlers of the hover and pick phases set it. */
  get verb(): number {
    return this.sentence.verb;
  }

  set verb(verb: number) {
    this.sentence.verb = verb;
  }

  /** Object 1 of the sentence (DS:0x2891), its hotspot (DS:0x28b3) and object 2 (DS:0x2895). */
  get object(): number {
    return this.sentence.object;
  }

  get objectHotspot(): Hotspot | null {
    return this.hotspot(this.sentence.object);
  }

  get second(): number {
    return this.sentence.second;
  }

  /** Page of speech on screen. */
  get speech(): Speech | null {
    return this.dialogs.hidden ? null : this.dialogs.speech;
  }

  /** Options of a dialog waiting for `choose`, null while no choice is open. */
  get options(): string[] | null {
    return this.dialogs.options;
  }

  /** True while a dialog or a spoken text runs; the original takes no verbs then. */
  get talking(): boolean {
    return this.dialogs.active;
  }

  get logic(): RoomLogic {
    return this.data.logic.get(this.room.index)!;
  }

  /** Object records of the current room in storage order. */
  private get objects(): SceneObject[] {
    return this.logic.scene?.layers.flatMap((l) => l.objects) ?? [];
  }

  /** True if the room has scripted objects or shows objects that animate by themselves. */
  get animating(): boolean {
    return this.players.size > 0 || this.objects.some((o) => o.mode !== ANIMATION.NONE && this.isObjectOn(o.id));
  }

  /** Returns and clears everything produced since the last call. */
  drain(): Output[] {
    return this.out.splice(0);
  }

  /**
   * `via` is the exit hotspot of the previous room (DS:0x1f48). The room is
   * there at once; with `reveal` its picture slides in first as at the start
   * of the game. Room changes of the game itself go through `goToRoom`.
   */
  enterRoom(index: number, via = 0, reveal = false): void {
    this.enter(index, via);
    this.transition = null;
    if (reveal) this.beginEffect("in", index);
  }

  private enter(index: number, via: number): void {
    const room = this.data.rooms.find((r) => r.index === index);
    if (!room) throw new Error(`unknown room ${index}`);
    const from = this.room?.index ?? 0;
    const withinWood = this.room?.type === ROOM_TYPE.WOOD && room.type === ROOM_TYPE.WOOD;
    this.room = room;
    if (!withinWood) this.changeSounds(from !== 0);
    this.nextRoom = null;
    this.speakerPlaces.clear();
    this.speakerObjects.clear();
    via = this.modules[index]?.arrive?.(this, via, from) ?? via;
    this.sentence.reset();
    this.completion = null;
    this.inputLocked = false;
    this.pointerShown = true;
    // f_0eb9_017a takes the hint off; the new room's hotspots are other records.
    this.hintShown = null;
    this.hinted = NO_HINT;
    this.copiedColours.clear();
    this.dialogs.reset();
    this.background.reset();
    this.backgroundLoop = null;
    if (!this.objectStates.has(index)) {
      const fresh = (o: SceneObject): ObjectState => ({
        flags: o.flags, frame: o.frame, timer: 0, x: o.x, y: o.y, mirrored: false, scaleX: 0, scaleY: 0,
      });
      this.objectStates.set(index, new Map(this.objects.map((o) => [o.id, fresh(o)])));
    }
    this.loadAnimations();
    this.actors.clear();
    for (const record of this.logic.scene?.actors ?? []) this.actors.set(record.id, { record, walker: null, placed: false });
    this.awaitedEvent = this.autoDoor = this.walkTarget = 0;
    this.out.push({ kind: "room", room: index });
    // f_0eb9_0207: a door Karsten came through stands open and is his to close.
    if (via >= 100 && via < 110 && this.objectType(via) === OBJECT.DOOR) {
      this.autoDoor = via;
      this.showObject(via, FRAME_OPEN);
    }
    this.placeKarsten(via);
    this.modules[index]?.enter?.(this);
  }

  /**
   * Start position as in f_0eb9_0207: behind the exit he came through (and
   * walking in from there), else on that exit, else on waypoint 0x7f, else on
   * the room's first exit.
   */
  private placeKarsten(via: number): void {
    const graph = this.logic.walk?.[KARSTEN_GRAPH];
    this.walker = graph ? new Walker(graph, this.karstenGait) : null;
    this.karstenVisible = true;
    const w = this.walker;
    if (!w) return;
    // f_0a9f_0c59 with a facing of -1 or -2: away from the way the hotspot of that id has him look, down if there is none.
    const outward = (id: number) => (this.hotspot(id) ? this.hotspotFacing(id) ^ 2 : FACING.DOWN);
    if (via === VIA_RESTORED && this.restored) {
      // f_0a9f_10b5: back on the waypoint of his saved record. Assumption: saved while walking, he starts at the usual place.
      const { node, facing, visible } = this.restored.karsten;
      if (w.place(node, facing)) return void (this.karstenVisible = visible);
    }
    if (via > 0 && w.place(via + BEHIND_EXIT, outward(via))) {
      this.walkTarget = via;
      w.start(via);
      return;
    }
    if (via > 0 && w.place(via, outward(via))) return;
    if (w.place(DEFAULT_SPOT, outward(DEFAULT_SPOT))) return;
    const first = this.room.exits[0]?.hotspot;
    if (first !== undefined) w.place(first, outward(first));
  }

  /** Direction Karsten faces at a hotspot: bits 4-5 of its flag byte, down without a hotspot. */
  private hotspotFacing(id: number): number {
    const h = this.logic.hotspots.find((x) => x.id === id);
    return h ? (h.flags >> 4) & 3 : FACING.DOWN;
  }

  /** f_14dd_0a56: sends Karsten to a waypoint without waiting for him. */
  walkTo(id: number, facing?: number): boolean {
    const walking = (this.walker?.start(id, facing) ?? 0) !== 0;
    if (walking) this.walkTarget = id;
    return walking;
  }

  /**
   * f_0a9f_0ea6: attaches a side figure to graph `slot` of the room and puts
   * it on a waypoint (f_0a9f_0c59). False if there is no such figure, graph or waypoint.
   */
  placeActor(id: number, slot: number, node: number, facing: number): boolean {
    const actor = this.actors.get(id);
    const graph = slot === KARSTEN_GRAPH ? undefined : this.logic.walk?.[slot];
    if (!actor || !graph) return false;
    const { speed, frames, type } = actor.record;
    const gait: Gait = { speed, frames, restFrame: REST_ON_FIRST_FRAME.includes(type) ? 0 : frames };
    actor.walker = new Walker(graph, gait);
    actor.placed = actor.walker.place(node, facing);
    return actor.placed;
  }

  /** f_0a9f_0e7f: takes a side figure out of the picture; it stays attached to its graph. */
  removeActor(id: number): void {
    const actor = this.actors.get(id);
    if (actor) actor.placed = false;
  }

  /** f_0a9f_0617 for a side figure: 0 no way, 1 already heading there, 2 walking or turning on the spot. */
  walkActor(id: number, node: number, facing = -1): number {
    const walker = this.actors.get(id)?.walker;
    if (!walker) return 0;
    // f_0a9f_0254: at the waypoint already and given no direction, a mirrored figure turns round.
    if (walker.at === node && facing < 0) walker.facing ^= 2;
    return walker.start(node, facing);
  }

  /** Waypoint a side figure stands on (+0x28 of its record): -1 while it walks, null if it is not in the picture. */
  actorAt(id: number): number | null {
    const actor = this.actors.get(id);
    return actor?.placed && actor.walker ? actor.walker.at : null;
  }

  /** Side figures in the picture. x/y is the point between the feet, `scale` 256 is full size. */
  actorList(): DrawnActor[] {
    return [...this.actors.values()].flatMap(({ record, walker, placed }) => {
      if (!walker || !placed) return [];
      const { x, y, scale, frame } = walker.shown;
      const mirrored = MIRRORED_ACTORS.includes(record.type) && walker.facing >= FACING.DOWN;
      return [{ id: record.id, layer: walker.layer, x, y, scale, sprite: record.sprite + frame, mirrored }];
    });
  }

  /**
   * The figures that can speak in the room: speaker slot n (1..9) is entry
   * n - 1. A room may change its own (the pub seats another guest at the
   * table); like the original's room table that holds for the rest of the game.
   */
  get speakers(): readonly number[] {
    return this.speakerTables.get(this.room.index) ?? this.room.objects;
  }

  setSpeaker(slot: number, object: number): void {
    const table = [...this.speakers];
    table[slot - 1] = object;
    this.speakerTables.set(this.room.index, table);
  }

  /** The variables of a room module, made by `initial` when first asked for. */
  vars<T extends object>(module: string, initial: () => T): T {
    if (!this.moduleVars.has(module)) this.moduleVars.set(module, initial());
    return this.moduleVars.get(module) as T;
  }

  /** f_0eb9_18f4 / f_0eb9_1917 (DS:0x1e64): the mouse pointer is taken off the screen and put back. */
  hidePointer(): void {
    this.pointerShown = false;
  }

  showPointer(): void {
    this.pointerShown = true;
  }

  /**
   * The mouse pointer at screen line `y`, as an index into `tables.pointers`,
   * or null if there is none. f_0cfd_06cd: an arrow where Karsten walks, a
   * pointing hand where he does not (the wall). f_0cfd_06af: while he speaks
   * a talking face, while he is spoken to a listening one. Over an open
   * choice a question mark (the click region 3139:002a carries pointer 1).
   * Not ported: the change comes three passes of the main loop late (DS:0x1e3e).
   */
  pointerAt(y: number): number | null {
    // The start menu of the intro has the arrow, the pictures before and after the game no pointer.
    if (this.intro?.choosing) return POINTER.ARROW;
    if (this.transition || this.intro || this.ending) return null;
    // f_11a0_0451 shows the pointer and makes it the hand.
    if (this.menu) return POINTER.HAND;
    if (!this.pointerShown) return null;
    if (this.dialogs.options && y >= CHOICE_TOP) return POINTER.QUESTION;
    if (this.dialogs.pointer) return this.dialogs.pointer === "talk" ? POINTER.TALKING : POINTER.LISTENING;
    return this.walker ? POINTER.ARROW : POINTER.HAND;
  }

  /**
   * f_0eb9_188a / f_0eb9_18a4 (bit 1 of DS:0x289b): a room takes the pointer
   * away while a scene plays by itself.
   */
  lockInput(locked: boolean): void {
    this.inputLocked = locked;
  }

  /** True while a walk, an awaited animation or an action and what it waits for are under way. */
  get busy(): boolean {
    return this.sentence.acting || this.inputLocked || this.awaitedEvent !== 0 || this.nextRoom !== null || this.transition !== null || (this.walker?.moving ?? false);
  }

  /**
   * f_14dd_0229, animation part: a script entry drives the object of its id
   * (mode 7). An entry with linked parts drives a figure (mode 8): the part
   * placed as "main" names the object that carries the script.
   */
  private loadAnimations(): void {
    this.players.clear();
    this.figures.clear();
    this.partOf.clear();
    const anim = this.logic.anim;
    if (!anim) return;
    const code = hexBytes(anim.raw);
    const word = (at: number) => code[at] | (code[at + 1] << 8);
    for (const entry of anim.entries) {
      let object = entry.object;
      if (entry.link !== 0) {
        const parts: Figure["parts"] = [];
        for (let at = entry.link, guard = 0; at !== 0 && guard < MAX_STEPS; at = word(at), guard++) {
          parts.push({ at, object: word(at + PART.OBJECT) });
        }
        const main = parts.find((part) => code[part.at + PART.PLACE] === PLACE.MAIN);
        if (!main) continue;
        object = main.object;
        this.figures.set(object, { code, main: main.at, parts });
        for (const part of parts) this.partOf.set(part.object, object);
      }
      const target = this.state(object);
      if (!target) continue;
      const player = new AnimPlayer(code, entry.at, target, {
        random: (min, max) => this.random(min, max),
        event: (event) => this.animationEvent(object, event),
        hotspot: (dx, dy, w, h) => this.call("f_0883_13f2", object, dx, dy, w, h),
      });
      // An object that comes "on but not drawn" (the shed door of the wood) keeps
      // showing nothing until a sequence starts. Assumed: the original's idle script leaves it alone.
      if (target.flags & HIDDEN && !this.figures.has(object)) player.frame = HIDDEN_FRAME;
      this.players.set(object, player);
    }
  }

  /**
   * f_0883_1a82: shows a figure's frame. The main part takes its sprite frame
   * from its table; the other parts are stacked below or above it, or placed
   * at their own position, each with the sprite frame its table names.
   */
  private layoutFigure(id: number, frame: number): void {
    const figure = this.figures.get(id);
    const main = this.state(id);
    if (!figure || !main) return;
    const { code } = figure;
    const hide = (state: ObjectState) => void (state.flags |= HIDDEN);
    const members = figure.parts.flatMap((part) => {
      const state = this.state(part.object);
      const object = this.objects.find((o) => o.id === part.object);
      return state && object ? [{ at: part.at, state, object }] : [];
    });
    if (frame === HIDDEN_FRAME) return members.forEach((m) => hide(m.state));

    const signed = (at: number) => ((code[at] | (code[at + 1] << 8)) << 16) >> 16;
    const height = (object: SceneObject, spriteFrame: number) => this.logic.sprites[object.spriteB + spriteFrame]?.h ?? 0;
    /** Placement, sprite frame, offsets and mirroring of a part for this figure frame. */
    const read = (at: number) => {
      if (code[at + PART.FORMAT] === 0) {
        return { place: code[at + PART.PLACE], shown: code[at + PART.FRAMES + frame], x: signed(at + PART.X), y: signed(at + PART.Y), mirrored: main.mirrored };
      }
      const record = at + PART.RECORDS + frame * PART.RECORD_SIZE;
      return {
        place: code[record + RECORD.PLACE], shown: code[record + RECORD.FRAME],
        x: signed(record + RECORD.X), y: signed(record + RECORD.Y), mirrored: code[record + RECORD.MIRRORED] !== 0,
      };
    };

    const body = read(figure.main);
    const mainObject = this.objects.find((o) => o.id === id);
    if (code[figure.main + PART.FORMAT] !== 0 && body.place === PLACE.ABSOLUTE) {
      main.x = body.x;
      main.y = body.y;
    }
    const left = main.x;
    const mainTop = main.y;
    let mainBottom = mainTop;
    if (body.shown === HIDDEN_FRAME || !mainObject) hide(main);
    else {
      main.flags &= ~HIDDEN;
      main.frame = body.shown;
      mainBottom = mainTop + height(mainObject, body.shown);
    }
    let top = mainTop;
    let bottom = mainBottom;
    for (const { at, state, object } of members) {
      const part = read(at);
      if (part.place === PLACE.MAIN || part.place > PLACE.ABSOLUTE) continue;
      const visible = part.shown !== HIDDEN_FRAME;
      const h = height(object, visible ? part.shown : state.frame);
      let x = part.x + left;
      let y = part.y;
      if (part.place === PLACE.BELOW_STACK) {
        y += bottom;
        bottom += h;
      } else if (part.place === PLACE.BELOW_MAIN) {
        y += mainBottom;
        bottom = Math.max(bottom, y + h);
      } else if (part.place === PLACE.ABOVE_STACK) {
        y += top - h;
        top = y;
      } else if (part.place === PLACE.ABOVE_MAIN) {
        y += mainTop - h;
        top = Math.min(top, y);
      } else if (part.place === PLACE.AT_MAIN_TOP) y += mainTop;
      else x = part.x;
      if (!visible) {
        hide(state);
        continue;
      }
      state.flags &= ~HIDDEN;
      Object.assign(state, { frame: part.shown, x, y, mirrored: part.mirrored });
    }
  }

  /**
   * f_0883_1f82: asks an object's script for a sequence. It starts at once if
   * the script rests, else when the running sequence allows the change. A
   * closed door is switched on for it, still without a frame.
   */
  startSequence(id: number, sequence: number): void {
    const player = this.players.get(id);
    const state = this.state(id);
    if (!player || !state || sequence >= player.sequenceCount) return;
    if (!(state.flags & ON)) {
      if (this.objectType(id) !== OBJECT.DOOR) return;
      state.flags |= ON | HIDDEN;
      state.timer = 0;
      player.frame = HIDDEN_FRAME;
    }
    if (player.idle) {
      player.start(sequence);
      state.timer = 0;
    } else {
      player.pending = sequence + 1;
      if (player.canSwitch() !== 0 && player.switchWait < state.timer) state.timer = player.switchWait;
    }
  }

  /** f_0eb9_1d97: what the engine does on events from animation scripts, then the room gets them. */
  private animationEvent(object: number, event: number): void {
    if (event === ANIM_EVENT.HIDE_TEXT) this.hideText();
    else if (event === ANIM_EVENT.SHOW_TEXT) this.showText();
    else if (event === ANIM_EVENT.DOOR_OPENS) this.sound(SOUND.DOOR_OPENS);
    else if (event === ANIM_EVENT.DOOR_CLOSED) this.sound(SOUND.DOOR_CLOSED);
    else if (event === ANIM_EVENT.GESTURE_DONE || event === ANIM_EVENT.GESTURE_DONE_2) {
      this.talk.gesture = this.talk.saved;
      if (this.talk.saved >= 0) this.startGesture(this.talk.saved);
      this.talk.saved = NO_GESTURE;
    }
    else if (event === ANIM_EVENT.RELEASE_TEXT) this.dialogs.release();
    if (event === this.awaitedEvent) this.awaitedEvent = 0;
    if (this.room) this.modules[this.room.index]?.animation?.(this, object, event);
  }

  /** Advances time by `dt` game ticks (120 per second). */
  tick(dt: number): void {
    this.timer100Rest += dt * TIMER_100_HZ;
    this.timer100 += Math.floor(this.timer100Rest / TICKS_PER_SECOND);
    this.timer100Rest %= TICKS_PER_SECOND;
    const show = this.intro ?? this.ending;
    if (show) return show.tick(dt);
    if (this.transition) return this.runEffect(this.transition);
    if (this.menu) return;
    this.updateHint();
    for (const walker of [this.walker, ...[...this.actors.values()].map((actor) => actor.walker)]) {
      walker?.tick(dt);
      for (const foot of walker?.footfalls.splice(0) ?? []) this.sound(foot);
    }
    if (this.textAfterWalk && !this.walker?.moving) {
      this.textAfterWalk = false;
      this.showText();
    }
    this.animate(dt);
    this.animateKarsten(dt);
    this.sentence.tick();
    this.closeDoorBehind();
    this.modules[this.room.index]?.tick?.(this);
    this.dialogs.tick(dt);
    this.background.tick(dt);
    if (this.nextRoom) this.leave(this.nextRoom.room);
    // Kept with and without Spiel+, so that the notebook is right whenever it is switched on; it only reads the game.
    if (!this.busy && !this.talking) this.plusState.task = taskDue(this, this.plusState.task);
  }

  // ---- room change ------------------------------------------------------------

  /** f_14dd_08f1: both rooms belong to the wood, or both to the finale. */
  private sameKind(from: RoomEntry, to: number, kind: number): boolean {
    return from.index !== to && from.type === kind && this.data.rooms.find((r) => r.index === to)?.type === kind;
  }

  /** f_0eb9_017a: the room is left. Between rooms of the wood nothing fades. */
  private leave(to: number): void {
    if (!this.pending && this.sameKind(this.room, to, ROOM_TYPE.WOOD)) return this.arrive();
    this.fadeOutMusic(LEAVE.MUSIC_FADE_MS);
    this.beginEffect("out", to, this.random(...LEAVE.TINTS));
  }

  /** Every effect starts the 100 Hz timer anew (DS:0x1c82) and takes its steps from it. */
  private beginEffect(kind: Transition["kind"], to: number, tint = 0): void {
    this.transition = { kind, tint, to, step: 1, steps: EFFECT[kind].steps };
    this.timer100 = this.timer100Rest = 0;
  }

  private runEffect(effect: Transition): void {
    const { steps, per } = EFFECT[effect.kind];
    effect.step = Math.min(steps, Math.floor(this.timer100 / per) + 1);
    if (this.timer100 < steps * per) return;
    this.transition = null;
    if (this.nextRoom) this.arrive();
  }

  /** f_0eb9_00b8: the next room is entered and shows itself. */
  private arrive(): void {
    if (!this.nextRoom) return;
    const from = this.room;
    const { room, via } = this.nextRoom;
    const rolls = !this.pending && (this.sameKind(from, room, ROOM_TYPE.WOOD) || this.sameKind(from, room, ROOM_TYPE.FINALE));
    if (this.pending) this.restore(this.pending);
    this.pending = null;
    this.enter(room, via);
    this.beginEffect(rolls ? "blind" : "in", room);
  }

  /** End of f_0eb9_0965 with f_0eb9_149d: the door Karsten used closes when he neither stands at it nor heads for it. */
  private closeDoorBehind(): void {
    // f_0eb9_087f: having arrived, Karsten is not heading anywhere any more.
    if (this.walkTarget !== 0 && this.walker?.at === this.walkTarget) this.walkTarget = 0;
    const door = this.autoDoor;
    if (!door || this.walker?.at === door || this.walkTarget === door) return;
    this.closeUsedDoor();
  }

  /** f_0eb9_149d: the door Karsten used starts to close. */
  closeUsedDoor(): void {
    if (this.autoDoor === 0) return;
    this.startSequence(this.autoDoor, DOOR_SEQUENCE.CLOSE);
    this.autoDoor = 0;
  }

  /** DS:0x1ede: the door that closes behind Karsten, 0 for none. A room may name one itself. */
  get usedDoor(): number {
    return this.autoDoor;
  }

  set usedDoor(door: number) {
    this.autoDoor = door;
  }

  /**
   * f_1586_05e1 with its completion f_1586_059f: the game sends Karsten
   * through an exit. Once nobody talks he walks there with "Gehe durch".
   */
  sendThrough(exit: number): void {
    this.sentence.send(exit, CLASS_DOOR);
    this.completion = (e, interrupted) => {
      if (interrupted) return 0;
      e.sentence.walkWith(VERB.WALK_THROUGH);
      e.walkTarget = exit;
      e.walker?.start(exit);
      e.completion = null;
      return 0;
    };
  }

  /** f_0883_0305: counts down the objects that are on and animated, and steps those that are due. */
  private animate(dt: number): void {
    for (const o of this.objects) {
      const state = this.state(o.id);
      const player = this.players.get(o.id);
      if (!state || !(state.flags & ON) || (o.mode === ANIMATION.NONE && !player)) continue;
      state.timer -= dt;
      if (player) this.runScript(o.id, player, state);
      // A delay of 0 would never end in the original either; such records do not exist.
      else while (state.timer <= 0 && o.delay > 0) state.timer += this.stepAnimation(o, state);
    }
  }

  /** f_0883_0cbb / f_0883_0d48: steps the script while the countdown is used up and shows its frame. */
  private runScript(id: number, player: AnimPlayer, state: ObjectState): void {
    for (let guard = 0; state.timer <= 0 && guard < MAX_STEPS; guard++) {
      player.step();
      if (this.figures.has(id)) this.layoutFigure(id, player.frame);
      else if (player.frame === HIDDEN_FRAME) state.flags |= HIDDEN;
      else {
        state.flags &= ~HIDDEN;
        state.frame = player.frame;
      }
    }
  }

  /** One step of f_0883_012a for the modes stored in room data. Returns the ticks until the next step. */
  private stepAnimation(o: SceneObject, state: ObjectState): number {
    const forward = () => (state.frame = state.frame + 1 >= o.frames ? 0 : state.frame + 1);
    if (o.mode !== ANIMATION.RANDOM) {
      forward();
      return o.delay;
    }
    const extra = this.random(0, (o.delay >> 1) + 1);
    if ((o.delay + extra) & 1) forward();
    else state.frame = state.frame === 0 ? o.frames - 1 : state.frame - 1;
    return o.delay + extra;
  }

  /** Resource number of the frame an object shows. */
  private shownSprite(o: SceneObject): number {
    const frame = this.state(o.id)?.frame ?? 0;
    if (this.players.has(o.id) || this.partOf.has(o.id)) return o.spriteB + frame;
    if (o.type === OBJECT.DOOR) return o.sprite + o.frames - 1;
    if (o.mode === ANIMATION.NONE) return o.spriteB + frame;
    // Back and forth: the second half of the cycle runs down again.
    return o.spriteB + (o.mode === ANIMATION.BACK_AND_FORTH && frame >= o.frames >> 1 ? o.frames - frame : frame);
  }

  /**
   * Lets time pass until nothing is under way any more or a choice is open
   * (for tests and skipping). Pages that wait for a click get one.
   */
  settle(maxTicks = SETTLE_LIMIT): void {
    const pending = () => !this.options && (this.busy || this.talking);
    for (let t = 0; pending() && t < maxTicks; t += SETTLE_STEP) {
      if (this.dialogs.waitingForClick) this.dialogs.click();
      this.tick(SETTLE_STEP);
    }
  }

  /** A click that is not aimed at anything: shortens the page on screen (f_0cfd_0fd9). */
  click(): boolean {
    const show = this.intro ?? this.ending;
    if (!show) return this.dialogs.click();
    show.click();
    return true;
  }

  /** The full-screen picture shown in place of the game before it starts and once it is over, null while it runs. */
  get screen(): Screen | null {
    return (this.intro ?? this.ending)?.screen ?? null;
  }

  /**
   * Starts the game in `room`, with `intro` behind the intro of XP00.EXE:
   * its start menu decides whether the game begins anew (a saved game is
   * given up, as the original deletes its file) or goes on from the saved game.
   */
  start(room: number, intro: boolean): void {
    if (!intro) return this.enterRoom(room, 0, true);
    const entry = this.data.rooms.find((r) => r.index === room);
    if (!entry) throw new Error(`unknown room ${room}`);
    // The room is only named so far; it is entered when the intro is over.
    this.room = entry;
    const host = {
      playSong: (song: number, repeats: number) => this.playSong(song, repeats),
      fadeOutMusic: (ms: number) => this.fadeOutMusic(ms),
      stopMusic: () => this.stopMusic(),
      finished: (choice: number) => this.begin(room, choice),
    };
    const { pages, logo } = this.data.tables.intro;
    this.intro = new Intro(this.savedGame !== null, pages.length, logo, host, TICKS_PER_SECOND);
  }

  /** A click on an entry of the intro's start menu. */
  clickStart(item: number): void {
    this.intro?.choose(item);
  }

  /** End of XP00 and start of XP01, by the entry picked in the start menu. */
  private begin(room: number, choice: number): void {
    this.intro = null;
    if (choice === START.QUIT) return void this.out.push({ kind: "quit" });
    // f_147a_0072 brings a saved game back before anything is shown; XP00 has deleted it for a new game.
    if (choice === START.CONTINUE && this.savedGame) {
      this.restore(this.savedGame);
      this.opening = { room: this.savedGame.room, via: VIA_RESTORED };
    } else {
      if (this.savedGame) {
        this.savedGame = null;
        this.out.push({ kind: "saved", game: null });
      }
      this.opening = { room, via: 0 };
    }
    // Without its menu the settings take effect as if it had been closed unchanged.
    if (this.comfort.directStart) this.closeMenu();
    else this.openMenu();
  }

  /** f_12d3_0636 after the game was played through, f_12d3_03a7 after it was quit. */
  private startEnding(played: boolean): void {
    this.out.push({ kind: "silence" });
    this.stopMusic();
    this.ending = new Ending(played, this.credits.height, {
      playSong: (song, repeats) => this.playSong(song, repeats),
      fadeOutMusic: (ms) => this.fadeOutMusic(ms),
      stopMusic: () => this.stopMusic(),
      finished: () => this.out.push({ kind: "quit" }),
    }, TICKS_PER_SECOND);
  }

  hotspot(id: number): Hotspot | null {
    return this.logic.hotspots.find((h) => h.id === id && this.isPresent(h.id)) ?? null;
  }

  /**
   * Hotspot under a point. Where several overlap, the one listed last wins:
   * the original puts each new click region at the head of its list (f_179e_07a0).
   */
  hotspotAt(x: number, y: number): Hotspot | null {
    return (
      [...this.logic.hotspots].reverse().find(
        (h) => this.isPresent(h.id) && x >= h.rect.x && x < h.rect.x + h.rect.w && y >= h.rect.y && y < h.rect.y + h.rect.h,
      ) ?? null
    );
  }

  /**
   * Verb the game proposes when the pointer rests on a thing. Leaves the
   * sentence untouched: an action may be under way.
   */
  defaultVerb(id: number): number {
    const s = this.sentence;
    const kept = { verb: s.verb, object: s.object, objectClass: s.objectClass };
    Object.assign(s, { object: id, objectClass: this.classOf(id) ?? 0 });
    this.dispatch(PHASE.HOVER);
    const proposed = s.verb;
    Object.assign(s, kept);
    return proposed;
  }

  // ---- input, as the original's main loop feeds it to the sentence ----------

  private get inputOpen(): boolean {
    return !this.inputLocked && !this.talking && this.awaitedEvent === 0;
  }

  /**
   * The pointer rests on a hotspot or item (`id`), on a verb button, or on
   * neither. `at` is where it is in the picture; a thing of the panel has none.
   */
  pointAt(target: { id?: number; verb?: number; at?: { x: number; y: number } }): void {
    this.pointed = target.id && target.at ? { id: target.id, ...target.at } : null;
    this.updateHint();
    if (!this.inputOpen) return;
    if (target.verb) this.sentence.pointAtVerb(target.verb);
    else if (target.id) this.sentence.point(target.id);
    else this.sentence.pointAtNothing();
  }

  /**
   * Hint part of the main loop f_0eb9_0fce: the label of a hotspot comes up
   * when the pointer gets onto it (f_0cfd_1810) and goes when it leaves
   * (f_0cfd_1a0e). It stands where the pointer was at that moment.
   */
  private updateHint(): void {
    // Bit 1 of DS:0x289b: a scene that plays by itself takes the hint off.
    if (this.inputLocked) return void (this.hintShown = null);
    // A text replaces the hint (the hint is state 2 of the text channel, texts are 3 and up).
    if (this.talking) return void (this.hintShown = null);
    const id = this.pointed?.id ?? 0;
    if (id === this.hinted) return;
    this.hinted = id;
    const label = this.pointerShown && this.pointed ? this.hotspot(id)?.label : null;
    this.hintShown = label && this.pointed ? { text: label, x: this.pointed.x, y: this.pointed.y } : null;
  }

  /**
   * f_0590_09e2 with a colour of the room's own palette: entry `index` takes
   * the colour of entry `from`, and everything painted with it changes on screen.
   */
  copyColour(index: number, from: number): void {
    if (from === index) this.copiedColours.delete(index);
    else this.copiedColours.set(index, from);
  }

  /** The colours that have changed since the room was entered: what a pixel of colour `from` shows now. */
  get recolours(): { from: Rgb; to: Rgb }[] {
    const palette = this.logic.scene?.palette ?? "";
    const rgb = (index: number) => [0, 2, 4].map((at) => parseInt(palette.slice(index * 6 + at, index * 6 + at + 2), 16)) as Rgb;
    return [...this.copiedColours].map(([index, source]) => ({ from: rgb(index), to: rgb(source) }));
  }

  /** The hint text at the pointer, null if there is none. */
  get hint(): Hint | null {
    return this.screen || this.transition || this.menu || this.talking ? null : this.hintShown;
  }

  /** A click makes the main loop decide about the hint anew (it sets DS:0x28a3 to -1). */
  private clicked(): boolean {
    this.hinted = NO_HINT;
    return this.inputOpen;
  }

  clickVerb(verb: number): void {
    if (this.clicked()) this.sentence.clickVerb(verb);
  }

  /** Key Esc: the options menu, whatever Karsten is doing. In the menu it is the way back. */
  pressEscape(): void {
    if (this.menu) return this.clickMenu(MENU.BACK);
    if (this.clicked()) this.sentence.escape();
  }

  /**
   * Key Tab, f_0eb9_0e6c: where the pointer jumps to from the thing `from`
   * it is on (0 for none). The original moves the mouse to the middle of
   * the next hotspot: the exits in the order of the room's record, then the
   * other things from the last registered on, then round again. A hotspot
   * whose middle belongs to another one is passed over.
   */
  nextThing(from: number): { id: number; x: number; y: number } | null {
    if (!this.inputOpen || !this.pointerShown) return null;
    const exits = this.room.exits.map((exit) => exit.hotspot);
    const present = this.logic.hotspots.filter((h) => this.isPresent(h.id));
    const round = [
      ...exits.flatMap((id) => present.find((h) => h.id === id) ?? []),
      ...present.filter((h) => !exits.includes(h.id)).reverse(),
    ];
    const start = round.findIndex((h) => h.id === from);
    for (let i = 1; i <= round.length; i++) {
      const { id, rect } = round[(start + i) % round.length];
      const at = { x: rect.x + (rect.w >> 1), y: rect.y + (rect.h >> 1) };
      if (id !== from && this.hotspotAt(at.x, at.y)?.id === id) return { id, ...at };
    }
    return null;
  }

  /**
   * Not in the original, for the remake's hotspot markers: the hotspots that
   * are there and can be pointed at, none while the game does not wait for
   * the player. It only reads. A hotspot others cover completely is left out.
   */
  activeSpots(): Spot[] {
    if (this.screen || this.menu || this.transition || this.opening || !this.inputOpen || !this.pointerShown) return [];
    const present = this.logic.hotspots.filter((h) => this.isPresent(h.id));
    const exits = this.room.exits.map((exit) => exit.hotspot);
    return present.flatMap((h, index): Spot[] => {
      const name = exits.includes(h.id) || h.class === CLASS_PLACE ? (h.label ?? h.name) : h.name;
      if (!name) return [];
      // Hotspots listed later lie on top (see `hotspotAt`).
      const above = present.slice(index + 1).map((other) => other.rect);
      const covered = (x: number, y: number) => above.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      const middle = { x: h.rect.x + (h.rect.w >> 1), y: h.rect.y + (h.rect.h >> 1) };
      let best: { x: number; y: number } | null = null;
      let far = Infinity;
      for (let y = h.rect.y; y < h.rect.y + h.rect.h; y++) {
        for (let x = h.rect.x; x < h.rect.x + h.rect.w; x++) {
          const d = (x - middle.x) ** 2 + (y - middle.y) ** 2;
          if (d < far && !covered(x, y)) [best, far] = [{ x, y }, d];
        }
      }
      const kind = exits.includes(h.id) || h.class === CLASS_PLACE ? "exit" : h.class === CLASS_PERSON ? "person" : "thing";
      return best ? [{ id: h.id, name, kind, ...best }] : [];
    });
  }

  /**
   * Not in the original, for the remake's double click: Karsten arrives at
   * once where the player has sent him. His way over the walk graph is gone
   * through to its end, so what happens on arrival happens as ever; only the
   * time and the footsteps are left out. False if he is not on such a way.
   */
  arriveNow(): boolean {
    const w = this.walker;
    const { state } = this.sentence;
    if (!w?.moving || !this.inputOpen || state < SENTENCE.WALK || state > SENTENCE.WALK_SECOND) return false;
    for (let guard = 0; w.moving && guard < ARRIVE_LIMIT; guard++) w.tick(1);
    w.footfalls.length = 0;
    return !w.moving;
  }

  clickThing(id: number): void {
    if (this.clicked()) this.sentence.click(id);
  }

  /**
   * Shortcut for tests, scripts and the remake's gestures: picks `verb` (any
   * verb, not only the panel's six) and clicks the thing, then `second` where
   * the verb takes two. Karsten walks there, then the handlers run.
   */
  execute(verb: number, id: number, second?: number): void {
    if (!this.inputOpen || this.sentence.acting) return;
    this.sentence.reset();
    this.sentence.clickVerb(verb);
    this.sentence.click(id);
    if (second !== undefined) this.sentence.click(second);
  }

  /** Not in the original, for the remake's shell: the verb of the panel button that is picked, 0 for none. It only reads. */
  get chosenVerb(): number {
    return this.sentence.chosenVerb;
  }

  /** Not in the original, for the remake's shell: the sentence that is being carried out, null while none is. It only reads. */
  get acting(): { verb: number; object: number } | null {
    return this.sentence.acting ? { verb: this.sentence.verb, object: this.sentence.object } : null;
  }

  /**
   * f_0eb9_14c1: the sentence line, the verb's pattern filled in. Each `%c`
   * takes a colour code and each `%s` a name, in this order: verb, first
   * thing, its name, verb, second thing, its name, verb. What is chosen has
   * one colour and what the pointer is on another; a thing not named yet
   * reads "???" in a third (f_0c3f_0312 draws the codes as colour switches).
   */
  get sentenceRuns(): SentenceRun[] {
    const s = this.sentence;
    if (!s.verb) return [];
    const { SET, POINTED } = SENTENCE_CODE;
    const [verb, first, second] =
      s.state <= SENTENCE.VERB_SHOWN ? [POINTED, POINTED, POINTED]
      : s.state === SENTENCE.VERB ? [SET, POINTED, POINTED]
      : s.state === SENTENCE.SECOND_OBJECT ? [SET, SET, POINTED]
      : [SET, SET, SET];
    const name = (id: number) => (id ? this.nameOf(id) : NO_NAME);
    const args = [verb, first, name(s.object), verb, second, name(s.second), verb];
    const line = (this.data.tables.verbs[s.verb] ?? "").replace(/%[cs]/g, () => args.shift() ?? "");
    const runs: SentenceRun[] = [];
    // The line starts in the colour of what is chosen.
    let colour: SentenceRun["colour"] = "set";
    for (const part of line.split(/([\t\n\r])/)) {
      if (part in SENTENCE_COLOUR) colour = SENTENCE_COLOUR[part];
      else if (part) runs.push({ text: part, colour });
    }
    return runs;
  }

  /** The sentence line as plain text. */
  get sentenceLine(): string {
    return this.sentenceRuns.map((run) => run.text).join("").replace(/\s+/g, " ").trim();
  }

  /** Class of a thing as the sentence sees it (f_0eb9_0a0d): items by their table, everything else by its hotspot. */
  private classOf(id: number): number | null {
    const item = this.data.tables.items.find((i) => i.id === id);
    if (item) return item.class;
    return this.hotspot(id)?.class ?? null;
  }

  /**
   * f_0eb9_0698: sends Karsten to a hotspot, to turn the way its flags say.
   * Without a walk he steps back in from behind an exit he was sent to.
   */
  private walkToThing(id: number): boolean {
    const w = this.walker;
    if (w && this.hotspot(id) && w.start(id, this.hotspotFacing(id)) !== 0) {
      this.walkTarget = id;
      return true;
    }
    if (w && this.walkTarget >= BEHIND_EXIT) w.start(this.walkTarget - BEHIND_EXIT);
    return false;
  }

  /**
   * Part of f_1586_0000: on the way out Karsten first walks behind the exit.
   * True while that walk is under way; the completion is then called again.
   */
  walkBehind(exit: number): boolean {
    if (this.walkTarget >= BEHIND_EXIT || !this.walker || this.walker.start(exit + BEHIND_EXIT) === 0) return false;
    this.walkTarget = exit + BEHIND_EXIT;
    this.sentence.waitForArrival();
    return true;
  }

  /** The door Karsten opened is about to close again because he is not at it (first test of f_1586_02e9). */
  isClosingBehind(door: number): boolean {
    return this.autoDoor === door && this.walker?.at !== door;
  }

  /** Picks an option of the open dialog choice. */
  choose(option: number): void {
    this.dialogs.choose(option);
  }

  nameOf(id: number): string {
    return this.hotspot(id)?.name ?? this.data.tables.items.find((i) => i.id === id)?.name ?? "";
  }

  // ---- API used by room modules and default handlers ------------------------

  /**
   * f_0cfd_172f. `n >= 0` is a dialog of the room, negative numbers are global
   * dialogs. The first page comes up at once, the rest plays on the game
   * clock; a later call replaces a running dialog.
   */
  runDialog(n: number): void {
    const segments = this.segmentsOf(n);
    if (segments) this.dialogs.start(segments);
  }

  /**
   * Spiel+: a place of the game is about to speak. The new stage that is due
   * there, or null where the original's own text is (and always without Spiel+).
   */
  private varied(place: Place): DialogSegment[] | null {
    if (!this.plus) return null;
    const entries = this.plus.replies.get("hotspot" in place || "dialog" in place ? roomName(this.room) : GLOBAL_KEY);
    return (entries && nextStage(entries, place, this.mem.get(ADDR.DAY), (when) => this.holds(when), this.plusState)?.segments) ?? null;
  }

  /** Spiel+: a condition the texts name in words; one the engine does not know never holds. */
  private holds(when: string): boolean {
    return CONDITIONS[when]?.(this) ?? false;
  }

  /** Spiel+: the name of the notebook's task that is due (plus/tasks.ts); null once all are done. */
  get task(): string | null {
    return TASKS[this.plusState.task]?.[0] ?? null;
  }

  /** Spiel+: Karsten's note for the task that is due, with its hints; null without Spiel+, without its texts or with nothing left to do. */
  get notebook(): TaskText | null {
    return this.plus?.frame?.tasks.find((task) => task.name === this.task) ?? null;
  }

  /** Spiel+: the boards "Was wurde aus ...?" as this game has turned out; none without Spiel+ or its texts. */
  epilogue(): { title: string; paragraphs: string[] }[] {
    return epilogueFor(this.plus?.frame?.epilogue ?? [], (when) => this.holds(when));
  }

  /** Spiel+: whether a marker of the texts (`! name`) was set in this game. */
  plusFlag(name: string): boolean {
    return this.plusState.flags.includes(name);
  }

  /** What dialog `n` says this time: with Spiel+ maybe a new stage, else the original's block. */
  private segmentsOf(n: number): DialogSegment[] | null {
    // The texts of the items lie behind the shared ones: they are what Karsten says when he looks at one.
    const place: Place = n >= 0 ? { dialog: n } : ~n < ITEM_DIALOGS ? { global: ~n } : { item: ~n - ITEM_DIALOGS, verb: "look" };
    const own = this.varied(place) ?? this.findDialog(n)?.segments ?? null;
    return n >= 0 ? this.withScene(n, own) : own;
  }

  /** Spiel+: the scenes that are due come instead of the room's dialog `n`, before it or behind it (src/engine/plus/scenes.ts). */
  private withScene(n: number, own: DialogSegment[] | null): DialogSegment[] | null {
    const key = roomName(this.room);
    const scenes = this.plus?.scenes.get(key);
    if (!scenes) return own;
    const due = hooksAt(key, n).flatMap((hook) => {
      const scene = scenes.get(hook.scene);
      const holds = scene && (!scene.days || scene.days.includes(this.mem.get(ADDR.DAY))) && (!scene.when || this.holds(scene.when));
      return holds ? [{ hook, segments: scene.segments }] : [];
    });
    const instead = due.find(({ hook }) => "instead" in hook);
    if (instead || !own) return instead?.segments ?? due[0]?.segments ?? own;
    const all = (kind: "before" | "after") => due.filter(({ hook }) => kind in hook).map(({ segments }) => segments);
    return [...all("before"), own, ...all("after")].reduce((first, then) => chained(first, then));
  }

  /** Spiel+: the hotspot of the sentence answers a verb (place in `Hotspot.replies`) with a new stage. False: the original's answer is due. */
  variedReply(slot: number): boolean {
    return this.startVaried({ hotspot: this.object, verb: REPLY_VERBS[slot] });
  }

  /**
   * Spiel+: the second thing of the sentence answers to the item it is given or used with. Two of Karsten's own items used
   * together have their texts among the shared ones, in either order. False: the original's refusal is due.
   */
  variedWith(verb: ItemVerb): boolean {
    if (verb === "useWith" && this.hasItem(this.second)) return this.startVaried({ item: this.second, verb, other: this.object }) || this.startVaried({ item: this.object, verb, other: this.second });
    return this.startVaried({ hotspot: this.second, verb, item: this.object });
  }

  /** Spiel+: Karsten remarks on what he has just done to the thing of the sentence (opened or shut it); the original does it without a word. */
  variedAct(verb: ActVerb): boolean {
    return this.startVaried({ hotspot: this.object, verb });
  }

  private startVaried(place: Place): boolean {
    const segments = this.varied(place);
    if (segments) this.dialogs.start(segments);
    return segments !== null;
  }

  /** The answer of the sentence's hotspot to a verb (place in `Hotspot.replies`), as Spiel+ has it where it changed a page. */
  replyStream(slot: number): Token[] | null {
    const hotspot = this.objectHotspot;
    const changed = hotspot && this.plus?.streams.get(roomName(this.room))?.get(hotspot.id);
    return (changed ?? hotspot?.replies)?.[slot] ?? null;
  }

  /** f_0cfd_1781: like `runDialog`, but a running dialog is played to its end first. */
  queueDialog(n: number): void {
    const segments = this.segmentsOf(n);
    if (segments) this.dialogs.enqueue(segments);
  }

  /**
   * f_0cfd_19a4 (f_0cfd_194b for a single dialog): plays one of the room's
   * dialogs `first`..`last` on the background channel; with `loop` another
   * one follows whenever one has ended.
   */
  playBackground(first: number, last: number, loop: boolean): void {
    this.backgroundLoop = { first, last };
    this.startBackground();
    if (!loop) this.backgroundLoop = null;
  }

  private startBackground(): void {
    const range = this.backgroundLoop;
    if (!range) return;
    const block = this.findDialog(this.random(range.first, range.last));
    if (block) this.background.enqueue(block.segments);
  }

  /** Page of the background channel on screen. */
  get backgroundSpeech(): Speech | null {
    return this.background.speech;
  }

  /** Lookup of f_0cfd_059e, including its fallback to the "missing dialog" joke. */
  private findDialog(n: number): DialogBlock {
    const shared = this.data.dialogs;
    // Spiel+: a block it has changed or added questions to goes before the original's.
    const changed = (segments: DialogSegment[] | undefined): DialogBlock => (segments ? { segments } : null);
    const plus = this.plus;
    if (n >= 0) return changed(plus?.dialogs.get(roomName(this.room))?.get(n)) ?? this.logic.dialogs[n] ?? shared.global[MISSING_DIALOG] ?? null;
    const index = ~n;
    const item = index - ITEM_DIALOGS - 1;
    const block = index < ITEM_DIALOGS ? (changed(plus?.dialogs.get(GLOBAL_KEY)?.get(index)) ?? shared.global[index]) : (changed(plus?.items.get(item)) ?? shared.items[item]);
    return block ?? shared.global[MISSING_DIALOG] ?? null;
  }

  /** f_0eb9_1691: plays the next dialog of a list on each call and stays on the last one. */
  runDialogSequence(counter: number, dialogs: readonly number[]): void {
    const step = this.mem.get(counter);
    const last = dialogs.length - 1;
    if (step < last) this.mem.set(counter, step + 1);
    this.runDialog(dialogs[Math.min(step, last)]);
  }

  /** f_0cfd_18c2: Karsten says a text stream that is not part of a dialog block. */
  play(stream: Token[]): void {
    this.dialogs.say(stream);
  }

  /** f_0cfd_1a2e / f_0cfd_1a3f: keeps the page on screen back, e.g. while an animation plays. */
  hideText(): void {
    this.dialogs.hidden = true;
  }

  showText(): void {
    this.dialogs.showText();
  }

  /**
   * A room sets "next room" to -1 (DS:0x1f4a): the game is over and the
   * credits follow.
   */
  endGame(): void {
    if (this.ended) return;
    this.ended = true;
    this.out.push({ kind: "end" });
    this.startEnding(true);
  }

  /** The finale writes the display times of text pages (DS:0x167d..0x1683) directly. */
  setTextTiming(timing: GameData["tables"]["textTiming"]): void {
    Object.assign(this.textTiming, timing);
  }

  /** f_1eb5_0028: the game's own generator, inclusive bounds. */
  random(min: number, max: number): number {
    if (min >= max) return min;
    this.seed = (Math.imul(this.seed, 0x19660d) + 0x36191149) >>> 0;
    return ((this.seed >>> 16) % (max - min + 1)) + min;
  }

  /** Items in the eight slots of the panel, from the first shown one on. */
  get shownInventory(): number[] {
    return this.inventory.slice(this.inventoryFirst, this.inventoryFirst + INVENTORY_SLOTS);
  }

  /**
   * Scroll arrows of the panel (f_0c3f_0677): by one item, or by four with
   * `fast` (the original's second mouse button). Down stops when the last
   * item reaches the first row.
   */
  scrollInventory(down: boolean, fast = false): void {
    const step = fast ? INVENTORY_ROW : 1;
    const last = Math.max(0, this.inventory.length - INVENTORY_ROW);
    if (!down) this.inventoryFirst = Math.max(0, this.inventoryFirst - step);
    else if (this.inventory.length > this.inventoryFirst + INVENTORY_ROW) this.inventoryFirst = Math.min(last, this.inventoryFirst + step);
  }

  /** f_0c3f_0b06 */
  hasItem(id: number): boolean {
    return this.inventory.includes(id);
  }

  /** f_0c3f_095c */
  addItem(id: number): void {
    if (this.hasItem(id)) return;
    this.inventory.push(id);
    this.inventory.sort((a, b) => a - b);
  }

  /** f_0c3f_09e1 */
  removeItem(id: number): void {
    const at = this.inventory.indexOf(id);
    if (at < 0) return;
    this.inventory.splice(at, 1);
    this.inventoryFirst = Math.max(0, Math.min(this.inventoryFirst, this.inventory.length - INVENTORY_ROW));
  }

  /** f_0883_20b3: switches an object on and starts its first animation sequence. */
  playObject(id: number): void {
    this.showObject(id);
    this.startSequence(id, 0);
  }

  /** f_14dd_096b */
  hideObject(id: number): void {
    for (const member of this.membersOf(id)) this.setFlags(member, this.flags(member) & ~ON);
  }

  /** The object itself, or all objects of the figure it is the main part of. */
  private membersOf(id: number): number[] {
    return this.figures.get(id)?.parts.map((part) => part.object) ?? [id];
  }

  /** f_14dd_084a / f_14dd_0a06 with f_0883_03eb: switches an object on, showing `frame`. */
  showObject(id: number, frame = 0): void {
    const state = this.state(id);
    if (!state) return;
    state.flags = (state.flags | ON) & ~HIDDEN;
    state.frame = frame;
    const player = this.players.get(id);
    if (!player) return;
    if (!this.figures.has(id)) {
      player.frame = frame;
      return;
    }
    // A figure: its parts come on with it and the script's frame is laid out.
    for (const member of this.membersOf(id)) this.setFlags(member, this.flags(member) | ON);
    this.layoutFigure(id, player.frame);
  }

  /** A room's code writes the position of an object record (+4, +6) directly. */
  moveObject(id: number, x: number, y?: number): void {
    const state = this.state(id);
    if (state) Object.assign(state, { x, y: y ?? state.y });
  }

  /**
   * Objects to draw, per layer and in storage order: those switched on and
   * not hidden by their script. Shown frame: the script's or the animation's
   * current frame, doors without a script their last frame, everything else
   * its first frame.
   */
  drawList(): { layer: number; id: number; x: number; y: number; sprite: number; mirrored: boolean }[] {
    const layers = this.logic.scene?.layers ?? [];
    return layers.flatMap((l, layer) =>
      l.objects.flatMap((o) => {
        const state = this.state(o.id);
        if (!state || (state.flags & DOOR_STATE) !== ON) return [];
        return [{ layer, id: o.id, x: state.x, y: state.y, sprite: this.shownSprite(o), mirrored: state.mirrored }];
      }),
    );
  }

  /** Bit 0 of the object's flag byte. */
  isObjectOn(id: number): boolean {
    return (this.flags(id) & ON) !== 0;
  }

  objectType(id: number): number | null {
    return this.objects.find((o) => o.id === id)?.type ?? null;
  }

  /** f_14dd_07e7: 0 off/closed, 1 on/open, 3 for types without a state, -1 if there is no such object. */
  objectState(id: number): number {
    const type = this.objectType(id);
    if (type === null) return -1;
    if (type === OBJECT.SWITCH || type === OBJECT.ANIMATED) return this.flags(id) & ON;
    if (type === OBJECT.DOOR) return (this.flags(id) & DOOR_STATE) === ON ? 1 : 0;
    return 3;
  }

  /**
   * Door part of f_1586_0364 / f_1586_0438: plays the door's opening or
   * closing sequence and has the caller wait for its end. The door's state
   * follows from the frames (no frame = closed). A door without a script
   * changes at once. Returns whether there is an animation to wait for.
   */
  setDoorOpen(id: number, open: boolean): boolean {
    if (!this.players.has(id)) {
      this.setFlags(id, (this.flags(id) & ~DOOR_STATE) | (open ? ON : 0));
      return false;
    }
    this.startSequence(id, open ? DOOR_SEQUENCE.OPEN : DOOR_SEQUENCE.CLOSE);
    if (open && this.autoDoor === 0) this.autoDoor = id;
    this.awaitedEvent = open ? ANIM_EVENT.DOOR_OPEN : ANIM_EVENT.DOOR_CLOSED;
    return true;
  }

  setSwitch(id: number, on: boolean): void {
    this.setFlags(id, on ? this.flags(id) | ON : this.flags(id) & ~ON);
  }

  /** End of f_1586_0000: leaves through an exit hotspot if it leads to a room. */
  leaveThrough(hotspot: number): void {
    const target = this.room.exits.find((x) => x.hotspot === hotspot)?.room;
    if (target) this.goToRoom(target, hotspot);
  }

  /**
   * Sets the next room and the exit taken (DS:0x1f4a, DS:0x1f48). Like in the
   * original the change happens when the room's loop comes round, not inside the handler.
   */
  goToRoom(room: number, via: number): void {
    if (this.data.rooms.some((r) => r.index === room)) this.nextRoom = { room, via };
  }

  /** f_0cfd_1b14: speech of a speaker slot hangs centred on a fixed point; null gives it back to its figure (f_0cfd_1ad0). */
  placeSpeaker(slot: number, at: { x: number; y: number } | null): void {
    if (at) this.speakerPlaces.set(slot, at);
    else this.speakerPlaces.delete(slot);
  }

  speakerPlace(slot: number): { x: number; y: number } | null {
    return this.speakerPlaces.get(slot) ?? null;
  }

  /**
   * f_0cfd_1a8c with f_0bb6_052b: what a speaker slot says hangs over an
   * object instead of its figure; null gives it back to the figure (f_0cfd_1ad0).
   */
  speakFromObject(slot: number, id: number | null): void {
    if (id === null) this.speakerObjects.delete(slot);
    else this.speakerObjects.set(slot, id);
  }

  speakerObject(slot: number): number | null {
    return this.speakerObjects.get(slot) ?? null;
  }

  /** f_0a9f_0f42 with bit 0 of his record cleared: Karsten leaves the picture and the paths. */
  removeKarsten(): void {
    this.karstenVisible = false;
  }

  /** f_0a9f_0c59 with bit 0 of his record set: Karsten stands on a waypoint. */
  putKarsten(node: number, facing: number): void {
    this.karstenVisible = this.walker?.place(node, facing) ?? false;
  }

  // ---- options menu ----------------------------------------------------------

  /**
   * f_11a0_0451: the options menu opens. What it shows follows from the
   * settings in force: text and walking speed are read back from the values
   * they set, so a speed in between counts as slow or fast.
   */
  openMenu(): void {
    const { textTimings, speeds } = this.data.tables.menu;
    const [, normalText] = textTimings;
    const [, normalSpeed] = speeds;
    const rank = (value: number, normal: number) => (value < normal ? 2 : value > normal ? 0 : 1);
    this.menuChoices[MENU.TEXT] = rank(this.textTiming.min, normalText.min);
    this.menuChoices[MENU.SPEED] = rank(this.karstenGait.speed, normalSpeed);
    this.menu = { choices: this.menuChoices, question: null };
    this.beginEffect("dissolve", this.room.index);
  }

  /** A click on an entry of the menu. The mouse speed has no effect here. */
  clickMenu(item: number): void {
    if (!this.menu || this.transition || this.menu.question !== null) return;
    const { items, speeds } = this.data.tables.menu;
    if (!items[item]) return;
    if (item === MENU.BACK) return this.closeMenu();
    const question = ({ [MENU.SAVE]: QUESTION.SAVE, [MENU.LOAD]: QUESTION.LOAD, [MENU.QUIT]: QUESTION.QUIT } as Record<number, number>)[item];
    if (question !== undefined) return void (this.menu.question = question);
    if (item === MENU.SOUND) this.toggleSound();
    // The fourth walking speed, "****", is left out (0x96f).
    const count = item === MENU.SPEED ? speeds.length : items[item].choices.length;
    this.menuChoices[item] = (this.menuChoices[item] + 1) % count;
  }

  /** The answer to the question the menu asks (f_11a0_00d2). Saving, loading and quitting close the menu. */
  answerMenu(yes: boolean): void {
    const question = this.menu?.question;
    if (!this.menu || question == null) return;
    this.menu.question = null;
    if (!yes && question !== QUESTION.SAVE_FIRST) return;
    if (question === QUESTION.QUIT) return void (this.menu.question = QUESTION.SAVE_FIRST);
    if (question === QUESTION.LOAD) this.load();
    else if (yes) this.save();
    // Leaving from the menu of the start: the game never begins.
    if (question === QUESTION.SAVE_FIRST) this.opening = null;
    this.closeMenu();
    if (question === QUESTION.SAVE_FIRST) this.startEnding(false);
  }

  /** What f_147a_044e copies into the save buffer. */
  private record(): SaveGame {
    const w = this.walker;
    return structuredClone({
      version: SAVE_VERSION,
      room: this.room.index,
      memory: this.mem.read(SAVED_MEMORY.FROM, SAVED_MEMORY.COUNT),
      objects: [...this.objectStates].map(([room, states]) => [room, [...states]] as [number, [number, ObjectState][]]),
      inventory: this.inventory,
      inventoryFirst: this.inventoryFirst,
      karsten: { node: w?.at ?? VIA_RESTORED, facing: w?.facing ?? FACING.DOWN, visible: this.karstenVisible, speed: this.karstenGait.speed },
    });
  }

  /** f_147a_044e: the game as it stands becomes the saved game. */
  private save(): void {
    this.savedGame = this.record();
    this.out.push({ kind: "saved", game: this.savedGame });
  }

  /** f_147a_0518: if there is a saved game, the room is left and the saved one comes back. */
  private load(): void {
    if (!this.savedGame) return;
    this.pending = this.savedGame;
    this.nextRoom = { room: this.savedGame.room, via: VIA_RESTORED };
  }

  /**
   * Not in the original, for the remake's own backups: the game as it stands,
   * with the variables of the room modules. It only reads; the one saved game
   * of the options menu stays as it is.
   */
  capture(): SaveGame {
    return { ...this.record(), vars: structuredClone([...this.moduleVars]), plus: structuredClone(this.plusState) };
  }

  /** True where `loadGame` can bring a game back: the game runs and waits for the player, as it does when the options menu can be opened. */
  get canLoad(): boolean {
    return !this.screen && !this.opening && !this.menu && !this.transition && !this.nextRoom && !this.ended && this.inputOpen && !this.sentence.acting;
  }

  /** The way of `load` with a game of the shell's own: the room is left and `game` comes back. False if that cannot be done now. */
  loadGame(game: SaveGame): boolean {
    if (!this.canLoad || game.version !== SAVE_VERSION) return false;
    this.pending = structuredClone(game);
    this.nextRoom = { room: game.room, via: VIA_RESTORED };
    return true;
  }

  /**
   * Not in the original, in place of `start`: the game begins in a game of
   * the shell's own, as the start menu's "Spielstand laden" does with the
   * saved one, without the intro before it. False if `game` is of another shape.
   */
  resume(game: SaveGame): boolean {
    if (game.version !== SAVE_VERSION) return false;
    this.restore(structuredClone(game));
    this.opening = { room: game.room, via: VIA_RESTORED };
    this.closeMenu();
    return true;
  }

  /** f_147a_052c: the saved game replaces the state. */
  private restore(game: SaveGame): void {
    this.mem.write(SAVED_MEMORY.FROM, game.memory);
    this.objectStates.clear();
    for (const [room, states] of structuredClone(game.objects)) this.objectStates.set(room, new Map(states));
    this.inventory.splice(0, this.inventory.length, ...game.inventory);
    this.inventoryFirst = game.inventoryFirst;
    this.karstenGait.speed = game.karsten.speed;
    if (game.vars) {
      this.moduleVars.clear();
      for (const [module, values] of structuredClone(game.vars)) this.moduleVars.set(module, values);
    }
    this.plusState = { ...newPlusState(), ...structuredClone(game.plus) };
    this.restored = game;
    this.out.push({ kind: "restored" });
  }

  /** End of f_11a0_0451: text and walking speed take effect. Closing the menu of the start begins the game. */
  private closeMenu(): void {
    const { textTimings, speeds } = this.data.tables.menu;
    this.setTextTiming(textTimings[this.menuChoices[MENU.TEXT]]);
    this.karstenGait.speed = speeds[this.menuChoices[MENU.SPEED]];
    this.menu = null;
    // The original writes its file when the program ends; a page has no such moment.
    this.out.push({ kind: "config", config: this.config });
    const opening = this.opening;
    this.opening = null;
    if (!opening) return;
    // "Spielstand laden" has named the saved room itself.
    if (this.nextRoom) this.arrive();
    else this.enterRoom(opening.room, opening.via, true);
  }

  /** True before the first room: the picture is still black. */
  get dark(): boolean {
    return this.opening !== null;
  }

  get config(): Config {
    return structuredClone({ mouse: this.menuChoices[MENU.MOUSE], text: this.textTiming, speed: this.karstenGait.speed });
  }

  set config(config: Config) {
    this.menuChoices[MENU.MOUSE] = config.mouse;
    this.setTextTiming(config.text);
    this.karstenGait.speed = config.speed;
  }

  /** 0x904: with the sound off the song that plays for ever stops; it starts anew when the sound comes back. */
  private toggleSound(): void {
    this.soundOn = !this.soundOn;
    if (this.loopingSong === NO_SONG) return;
    this.out.push(this.soundOn ? { kind: "music", song: this.loopingSong, repeats: FOREVER, fadeMs: 0 } : { kind: "musicStop" });
  }

  /**
   * A room shows a changed picture the way the wood shows its next room: the
   * scene is drawn anew behind f_10b8_03ba, the game waits meanwhile.
   */
  redraw(): void {
    this.beginEffect("blind", this.room.index);
  }

  // ---- sound ----------------------------------------------------------------

  /** Index of the room in the sound tables: the wood shares one entry (f_0766_010a). */
  private get soundRoom(): number {
    return this.room.type === ROOM_TYPE.WOOD ? WOOD_SOUNDS : this.room.index;
  }

  /**
   * What a room change does to the sound: f_0766_0d34 stops the sounds and
   * the music of the room left, f_0eb9_00b8 starts the song of the new one.
   * Before that the music has faded with the picture, see `leave`.
   */
  private changeSounds(leaving: boolean): void {
    if (leaving) {
      this.out.push({ kind: "silence" });
      this.stopMusic();
    }
    this.roomSong = this.data.tables.sound.songs[this.soundRoom] ?? NO_SONG;
    if (this.roomSong !== NO_SONG) this.playSong(this.roomSong, FOREVER);
  }

  /**
   * f_0eb9_1949: plays a sound if it is loaded. Sounds below 12 always are
   * (f_1458_01c1), the others in the rooms that have them (f_1458_00f7).
   */
  sound(n: number): void {
    const { samples, rooms } = this.data.tables.sound;
    const loaded = n < FIRST_ROOM_SOUND || (((rooms[this.soundRoom] ?? 0) >> (n - FIRST_ROOM_SOUND)) & 1) === 1;
    if (this.soundOn && loaded && n < samples.length) this.out.push({ kind: "sound", sound: n, sample: samples[n] });
  }

  /** f_1197_000d and f_0590_06a9: loads a song and plays it `repeats` + 1 times, for ever with -1. */
  playSong(song: number, repeats: number): void {
    this.startSong(song, repeats & 0xffff, 0);
  }

  /** f_0590_06a9, f_0590_07a5: a song that plays for ever is noted even while the sound is off. */
  private startSong(song: number, repeats: number, fadeMs: number): void {
    this.loopingSong = repeats === FOREVER ? song : NO_SONG;
    if (this.soundOn) this.out.push({ kind: "music", song, repeats, fadeMs });
  }

  /** f_0590_07a5 with the room's song (DS:0x285d): it comes back, rising within `ms`. */
  fadeInRoomSong(ms: number): void {
    if (this.roomSong !== NO_SONG) this.startSong(this.roomSong, FOREVER, ms);
  }

  /** f_0590_08a9 */
  fadeOutMusic(ms: number): void {
    this.loopingSong = NO_SONG;
    if (this.soundOn) this.out.push({ kind: "musicFade", ms });
  }

  /** f_0590_08fa */
  stopMusic(): void {
    this.loopingSong = NO_SONG;
    this.out.push({ kind: "musicStop" });
  }

  /** Records an engine call that has no simulated effect yet. */
  call(fn: string, ...args: number[]): void {
    this.out.push({ kind: "call", fn, args });
  }

  // ---- dispatch -------------------------------------------------------------

  private state(id: number): ObjectState | undefined {
    return this.objectStates.get(this.room.index)?.get(id);
  }

  private flags(id: number): number {
    return this.state(id)?.flags ?? 0;
  }

  private setFlags(id: number, flags: number): void {
    const state = this.state(id);
    if (state) state.flags = flags;
  }

  /** A hotspot whose object is a removable thing vanishes with it. */
  private isPresent(id: number): boolean {
    const type = this.objectType(id);
    return type === null || !REMOVABLE.includes(type) || (this.flags(id) & ON) !== 0;
  }

  /**
   * f_0a9f_10f7: Karsten handles something with his back to the viewer.
   * Kinds 0 and 1 do it again and again, 2 and 3 once; the odd ones only if
   * he looks up already. False if nothing was started.
   */
  private handle(kind: number): boolean {
    if (!this.walker) return false;
    this.endGesture();
    if ((kind & 1) !== 0 && this.walker.facing !== FACING.UP) return false;
    this.sound(SOUND.GESTURE);
    this.startGesture(kind >= 2 ? HAND_SEQUENCE.HANDLE_ONCE : HAND_SEQUENCE.HANDLE_LOOP);
    return true;
  }

  /**
   * Dialog callback f_0eb9_1968: Karsten's turning and gestures, then the
   * event goes on to the room. Text codes: 50..62 sounds, 90..93 turn at once,
   * 94..97 handle something until the talk ends, 98..99 until the next page,
   * 100..103 turn when the page comes up and talk that way, 104 talk the way
   * he stands, 105..107 reach out (as he stands, down, right), 110 listening
   * pose, 111 keep the text back until he stands, 112 special talk sequence,
   * 120..129 leave through exit 100..109.
   */
  private dialogEvent(type: number, arg: number): void {
    const t = this.talk;
    const standing = this.walker !== null && !this.walker.moving;
    /** Listening sequence, or the talking one above it while Karsten himself speaks. */
    const talkGesture = () => t.base + (arg === 0 ? 1 : 0);
    const talkIn = (direction: number) => {
      t.base = TALK_SEQUENCE.FIRST + direction * TALK_SEQUENCE.PER_DIRECTION;
      t.gesture = TALK_GESTURE;
    };
    const noTalk = () => Object.assign(t, { gesture: NO_GESTURE, facing: -1, base: 0 });
    /** He lets go of what he handled and stands as before. */
    const letGo = () => {
      this.face(t.restore);
      t.held = HELD.NO;
    };
    const posed = this.karsten.active;
    switch (type) {
      case DIALOG_EVENT.START:
        noTalk();
        t.held = HELD.NO;
        break;
      case DIALOG_EVENT.END:
      case DIALOG_EVENT.ABORT:
        if (t.held !== HELD.NO && posed) {
          letGo();
          noTalk();
        } else if (t.base !== 0) {
          this.face(t.restore);
          noTalk();
        }
        t.saved = NO_GESTURE;
        break;
      case DIALOG_EVENT.PAGE_BEGIN:
        if (t.held === HELD.PAGE && posed) letGo();
        if (t.base === 0) t.gesture = NO_GESTURE;
        else t.gesture = t.saved = talkGesture();
        if (arg > LAST_ROOM_SLOT) return;
        break;
      case DIALOG_EVENT.PAGE_READY:
      case DIALOG_EVENT.TEXT_BACK:
        if (standing) {
          if (t.facing >= 0) {
            if (t.base !== 0) this.face((t.restore = t.facing));
            t.facing = -1;
            t.held = HELD.NO;
          }
          if (t.base !== 0) {
            if (t.gesture === TALK_GESTURE) t.gesture = talkGesture();
            if (t.saved === TALK_GESTURE) t.saved = talkGesture();
          }
          if (t.gesture >= 0) this.startGesture(t.gesture);
        }
        if (arg > LAST_ROOM_SLOT) return;
        break;
      case DIALOG_EVENT.CODE: {
        const within = (first: number, count: number) => arg >= first && arg < first + count;
        const facing = this.walker?.facing ?? FACING.DOWN;
        const reach = (sequence: number) => {
          t.saved = t.gesture;
          t.gesture = sequence;
        };
        if (arg in TEXT_SOUND) this.sound(TEXT_SOUND[arg]);
        else if (within(GESTURE.FACE, DIRECTIONS)) {
          this.face((t.restore = arg - GESTURE.FACE));
          Object.assign(t, { gesture: NO_GESTURE, base: 0, held: HELD.NO });
        } else if (within(GESTURE.HANDLE, HANDLE_KINDS.TALK) || within(GESTURE.HANDLE_PAGE, HANDLE_KINDS.PAGE)) {
          const toEnd = arg < GESTURE.HANDLE_PAGE;
          if (!standing) break;
          if (toEnd) t.saved = t.gesture;
          if (!this.handle(arg - (toEnd ? GESTURE.HANDLE : GESTURE.HANDLE_PAGE))) break;
          Object.assign(t, { held: toEnd ? HELD.TALK : HELD.PAGE, restore: facing, gesture: NO_GESTURE });
        } else if (within(GESTURE.FACE_AND_TALK, DIRECTIONS)) {
          t.facing = arg - GESTURE.FACE_AND_TALK;
          talkIn(t.facing);
        } else if (arg === GESTURE.TALK) talkIn((t.restore = facing));
        else if (arg === GESTURE.REACH) {
          if (!this.walker) break;
          t.restore = t.facing >= 0 ? t.facing : facing;
          reach(REACH_BY_FACING[t.restore]);
          this.sound(SOUND.REACH);
        } else if (arg === GESTURE.REACH_DOWN || arg === GESTURE.REACH_RIGHT) {
          const right = arg === GESTURE.REACH_RIGHT;
          t.facing = right ? FACING.RIGHT : FACING.DOWN;
          reach(right ? HAND_SEQUENCE.REACH_RIGHT : HAND_SEQUENCE.REACH_AS_MIRRORED);
          this.sound(SOUND.REACH);
        } else if (arg === GESTURE.LISTEN) {
          if (t.base !== 0) t.gesture = t.base;
        } else if (arg === GESTURE.HIDE_TEXT) this.hideTextWhileWalking();
        else if (arg === GESTURE.TALK_SPECIAL) {
          t.facing = 0;
          t.base = TALK_SEQUENCE.SPECIAL;
          t.gesture = TALK_GESTURE;
        } else if (arg >= LEAVE_CODE.FIRST && arg <= LEAVE_CODE.LAST) {
          if (!this.comfort.stayAfterTalk) this.sendThrough(arg - LEAVE_CODE.EXIT_OFFSET);
        }
        break;
      }
    }
    this.modules[this.room.index]?.callback?.(this, type, arg);
  }

  /** f_0eb9_0fbf: the page waits until Karsten stands (the main loop f_0eb9_0fce shows it then). */
  hideTextWhileWalking(): void {
    this.textAfterWalk = true;
    this.hideText();
  }

  /** f_14dd_0a77 (f_0a9f_0c0c for Karsten): he stops gesturing and looks that way. */
  face(direction: number): void {
    if (!this.walker) return;
    this.sound(SOUND.GESTURE);
    if (this.walker.moving) return;
    this.endGesture();
    this.walker.facing = direction;
  }

  /**
   * Handler search of f_13d0_009c: the room's table by object id, by class
   * and its entries for target 0, then the global table by id and class, then
   * the wildcards of both.
   */
  private findHandlers(phase: number): Handler[] {
    const { sentence } = this;
    const cls = sentence.objectClass;
    const room = this.room.handlers;
    const global = this.data.tables.handlers;
    // Order of f_13d0_009c. Class 0 has no class step; target 0 in a room's table stands for every thing.
    const byClass: [Handler[], number][] = cls ? [[room, ~cls], [global, ~cls]] : [];
    const steps: [Handler[], number][] = [
      [room, sentence.object],
      ...byClass.slice(0, 1),
      [room, 0],
      [global, sentence.object],
      ...byClass.slice(1),
      [room, ANY_TARGET],
      [global, ANY_TARGET],
    ];
    const twoObjects = (phase & (PHASE.PICK_SECOND | PHASE.EXECUTE_SECOND)) !== 0;
    /** Second object of a handler: an id, ~class, or 0 / -1 for any (f_13d0_0141). */
    const secondFits = (h: Handler) =>
      h.second === 0 || h.second === ANY_TARGET || h.second === sentence.second || ~h.second === sentence.secondClass;
    return steps.flatMap(([table, target]) =>
      table.filter(
        (h) =>
          h.target === target &&
          (h.phases & phase) !== 0 &&
          (phase === PHASE.HOVER || h.verb === 0 || h.verb === sentence.verb) &&
          (!twoObjects || secondFits(h)),
      ),
    );
  }

  /**
   * Runs the handlers of a phase until one returns non-zero. A handler that
   * returns -1 has changed the verb and the search starts again.
   */
  private dispatch(phase: number): number {
    for (let retry = 0; retry <= MAX_RETRIES; retry++) {
      let result: number = RESULT.CONTINUE;
      for (const h of this.findHandlers(phase)) {
        const fn = this.modules[this.room.index]?.handlers[h.fn] ?? this.globals[h.fn];
        if (!fn) {
          this.call(h.fn);
          continue;
        }
        result = fn(this);
        if (result !== RESULT.CONTINUE) break;
      }
      if (result !== RESULT.RETRY) return result;
    }
    return RESULT.CONTINUE;
  }
}
