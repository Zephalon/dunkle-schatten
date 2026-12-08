// Shapes of the JSON written by the extraction tools. Nothing here is authored
// by hand: `npm run extract:logic` and tools/re/extract_code_tables.py produce
// these files from the original game data and executable.

export type Rect = { x: number; y: number; w: number; h: number };

/** One element of a text stream, as split by the game's tokenizer. */
export type Token =
  | { text: string }
  | { page: true }
  /** op 1: text style. op 2: text argument `arg` goes here. op 3: arg 1..5 internal switches, any other arg is an event. */
  | { op: 1 | 2 | 3; arg: number }
  | { ctl: number };

export type Hotspot = {
  id: number;
  flags: number;
  /** 0 plain, 1 door, 2 person, 3 place on the map, 4 openable, 5 usable. */
  class: number;
  rect: Rect;
  name: string | null;
  label: string | null;
  /** Default answers: [1] use, [2] look, [3] talk, [4] take. [0] unknown. */
  replies: (Token[] | null)[];
};

/** kind: 1 Karsten speaks, 2 the other person, 0 an option the player may pick. */
/**
 * `flag`, `days`, `when`: only on segments Spiel+ adds (src/engine/plus/): a
 * marker set when the segment is spoken, and limits of an answer on offer.
 */
export type DialogSegment = { kind: number; next: number[]; stream: Token[]; flag?: string; days?: number[]; when?: string };
export type DialogBlock = { segments: DialogSegment[] } | null;

/**
 * type: 0 item, 1 switch (drawer …), 2 animated, 4 door, 9/10 figures. flags bit 0: on / visible / open.
 * `sprite` is the resource shown first, `spriteB` the first frame's resource.
 * mode: 0 still, 1 loop, 2 back and forth, 3 random walk through the frames; `delay` in ticks.
 */
export type SceneObject = {
  id: number;
  type: number;
  flags: number;
  x: number;
  y: number;
  sprite: number;
  spriteB: number;
  frame: number;
  frames: number;
  mode: number;
  delay: number;
};

export type WalkNode = { x: number; y: number; scale: number; layer: number; id: number; firstEdge: number };
export type WalkEdge = {
  a: number;
  b: number;
  nextA: number;
  nextB: number;
  blocked: number;
  length: number;
  vertical: number;
  layer: number;
};
export type WalkGraph = { nodes: WalkNode[]; edges: WalkEdge[] };

/**
 * A figure that can walk (actor record of the graphics section). Sprites
 * `sprite`..`sprite + frames - 1` are its walk frames, the one behind them
 * shows when it was put somewhere. x/y is the point between its feet.
 * type: how it turns, see `Engine.actorList`. speed: ticks per walk frame.
 */
export type SceneActor = { id: number; type: number; flags: number; x: number; y: number; sprite: number; frames: number; speed: number };

export type AnimSection = { entries: { object: number; link: number; at: number; sequences: number[] }[]; raw: string };

export type RoomLogic = {
  /** One graph per walking figure: Karsten is on graph 0, side figures are attached to the others. */
  walk: WalkGraph[] | null;
  hotspots: Hotspot[];
  dialogs: DialogBlock[];
  /**
   * Scripted animations: `raw` is the room's animation section as hex, an
   * entry is the script state block of one object (`link` != 0: one of
   * several parts of a figure), `sequences` are code offsets into `raw`.
   */
  anim: AnimSection | null;
  /** `palette`: the room's own colours 0..127 as one string of rrggbb. */
  scene: { layers: { objects: SceneObject[] }[]; actors: SceneActor[]; palette: string } | null;
  /** Pixel sizes of the exported object sprites, keyed by resource number (extract_scene.py). */
  sprites: Record<string, { w: number; h: number }>;
};

export type Handler = {
  verb: number;
  /** Bit mask: 1 hover, 2 first object picked, 4 execute, 0x20 execute with second object. */
  phases: number;
  /** > 0 hotspot or item id, -1 any, other negatives are ~class. */
  target: number;
  second: number;
  /** Name of the original function, f_SSSS_OOOO. */
  fn: string;
};

export type RoomEntry = {
  index: number;
  name: string;
  chunk: number;
  /** 3: a room of the wood, 5: the finale. Music and sounds carry on between rooms of the wood. */
  type: number;
  /**
   * Rooms of the wood are built from one shared chunk (extract_logic.py does
   * that); their pictures and sprites are that chunk's. Null for other rooms.
   */
  baseChunk: number | null;
  exits: { hotspot: number; room: number }[];
  /** All eight exit slots of the room record, empty ones with hotspot 0. */
  exitSlots: { hotspot: number; room: number }[];
  /** Ids of the figures that can speak here: speaker slot n (1..9) is `objects[n - 1]`. */
  objects: number[];
  handlers: Handler[];
};

export type GameTables = {
  verbs: (string | null)[];
  /** `icon`: resource number of the item's picture in PANELS.DAT. */
  items: { id: number; name: string | null; class: number; icon: number }[];
  /** Click regions of the panel in screen pixels: verb buttons, the eight inventory slots and the scroll arrows. */
  /** Start values of the strings a dialog text can take in (`0x02 n`). */
  textArguments: (string | null)[];
  /** Names of the people who ring up in the living room. */
  phoneCallers: string[];
  panel: { buttons: (Rect & { verb: number })[]; slots: (Rect & { slot: number })[]; scroll: { up: Rect; down: Rect } };
  handlers: Handler[];
  /** RGB of the speech text per speaker slot: 0 Karsten, 1..9 the room's figures, 10 narrator. */
  speakerColours: [number, number, number][];
  /** RGB of the hint text at the pointer (colour record 2139:0006, the one before Karsten's). */
  hintColour: [number, number, number];
  /** The sentence line: its screen line and the colours of what is chosen, of what the pointer is on and of the "???" for a missing thing. */
  sentence: { y: number; colours: Record<"set" | "pointed" | "missing", [number, number, number]> };
  /**
   * The options menu (f_11a0_0451). An entry shows the text of its current
   * `choice`; `background` 0 is the panel, 1 the frame around it. Entries in
   * order: sound, mouse speed, text speed (`textTimings`), walking speed
   * (`speeds`: delay of Karsten's steps), save, load, quit, back to the game.
   */
  menu: {
    title: string;
    titleColour: [number, number, number];
    highlight: [number, number, number];
    backgrounds: [number, number, number][];
    items: { y: number; colour: [number, number, number]; background: number; choice: number; choices: string[] }[];
    /** Asked before saving, loading, quitting, and whether to save before quitting (f_11a0_00d2). */
    questions: { text: string; yes: string; no: string }[];
    questionColours: { border: [number, number, number][]; marker: [number, number, number]; yes: [number, number, number]; no: [number, number, number] };
    textTimings: GameTables["textTiming"][];
    speeds: number[];
  };
  /**
   * The list a dialog choice is shown in (f_1269_0504): options one below the
   * other from x/y on, wrapped at `width`, at most `lines` lines. `pointed`
   * colours the option under the pointer.
   */
  choice: { lines: number; x: number; y: number; width: number; lineHeight: number; text: [number, number, number]; pointed: [number, number, number] };
  /** The intro (XP00.EXE): frames and place of the animated logo, entries of the start menu, the pages of text before a new game, text colours. */
  intro: { logo: { frames: number; x: number }; menu: string[]; pages: string[][]; colours: Record<"menu" | "pointed" | "disabled" | "text", [number, number, number]> };
  /** The credits: lines whose first character says what they are (see `layoutCredits`), text colour by that character. */
  credits: { lines: string[]; colours: Record<string, [number, number, number]> };
  /**
   * Mouse pointers, see `Engine.pointer` for their numbers. `frame` counts
   * from the first sprite of the pointer sheet, x/y is where the picture lies
   * relative to the mouse position. More than one frame: the pointer steps
   * forward or back at random, `delay[0]` + 0..`delay[1]` - 1 fiftieths of a second apart.
   */
  pointers: { x: number; y: number; frame: number; frames: number; delay: [number, number] }[];
  /**
   * `samples`: sample of each sound number. `rooms`: per room index a mask of
   * the sounds 12..20 loaded there (bit n: sound 12 + n). `songs`: song per
   * room index, -1 none. The rooms of the wood use index 20 in both tables.
   */
  sound: { samples: number[]; rooms: number[]; songs: number[] };
  /** Display time of a text page in game ticks, see Engine.pageTicks. */
  textTiming: { min: number; perChar: number; per32: number; max: number };
};

/** DIALOG.DAT: `global[n]` is `runDialog(~n)`, `items[i - 1]` describes item i. */
/** DIALOG.DAT. `anim`: scripts that exist in every room; the entry of object 0xff01 is Karsten's gestures. */
export type SharedDialogs = { global: DialogBlock[]; items: DialogBlock[]; anim: AnimSection | null };

export type GameData = {
  tables: GameTables;
  dialogs: SharedDialogs;
  rooms: RoomEntry[];
  /** Keyed by room index. */
  logic: Map<number, RoomLogic>;
};

const chunkName = (chunk: number) => `room-${String(chunk).padStart(2, "0")}`;
/** The name of a room's files: its logic file, and its file of Spiel+. */
export const roomName = (room: RoomEntry) => chunkName(room.chunk);
const pictureName = (room: RoomEntry) => chunkName(room.baseChunk ?? room.chunk);
export const LOGIC_BASE = "/assets/extracted/logic/";
export const roomLogicFile = (room: RoomEntry) => `${roomName(room)}.json`;
/** Relative to the logic directory, like every name passed to `read`. */
export const roomSpritesFile = (room: RoomEntry) => `../scene/${pictureName(room)}.json`;
const SCENE_BASE = "/assets/extracted/scene/";
export const layerImageUrl = (room: RoomEntry, layer: number) => `${SCENE_BASE}${pictureName(room)}/layer-${layer}.png`;
export const spriteImageUrl = (room: RoomEntry, sprite: number) => `${SCENE_BASE}${pictureName(room)}/sprite-${sprite}.png`;

/** `read` resolves a file name below the logic directory (fetch in the browser, fs in tests). */
export async function loadGameData(read: (file: string) => Promise<unknown>): Promise<GameData> {
  const [tables, rooms, dialogs] = (await Promise.all([
    read("game.json"),
    read("rooms.json"),
    read("dialog.json"),
  ])) as [GameTables, RoomEntry[], SharedDialogs];
  const logic = new Map<number, RoomLogic>();
  await Promise.all(
    rooms.map(async (room) => {
      const [data, sprites] = await Promise.all([read(roomLogicFile(room)), read(roomSpritesFile(room)).catch(() => ({}))]);
      logic.set(room.index, { ...(data as RoomLogic), sprites: sprites as RoomLogic["sprites"] });
    }),
  );
  return { tables, rooms, dialogs, logic };
}
