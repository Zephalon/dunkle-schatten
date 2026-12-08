// Wald (room 23), the edge of the wood with the shed, and the maze of paths
// behind it (rooms 30..59). Port of code segments 03f1 and 04b0 of XP01.
// All of these rooms are built from one shared chunk, see compose_room in
// tools/re/extract_logic.py; dialog numbers index its section 3 (logic/room-19.json).

import type { Engine, RoomModule } from "../engine";
import { RESULT, roomVars } from "../engine";

const SHED_DOOR = 105;
/** Something that moves in the shared picture; it only exists in some of the rooms. */
const ANIMATED = 215;
const ITEM_MAP = 17;
/** The padlock on the shed is open (DS:0x270b). */
const UNLOCKED = 0x270b;
/** Rooms entered since the last complaint about being lost (DS:0x2732) and how many it takes (DS:0x2733). */
const STEPS = 0x2732;
const PATIENCE = 0x2733;
const PATIENCE_START = 10;
const PATIENCE_STEP = 2;
const PATIENCE_MAX = 0x1e;
const MAZE = { FIRST: 30, LAST: 59 } as const;
/** Exit slots 1..4 are the four ways of the shared picture. */
const WAYS = [1, 2, 3, 4] as const;
const SLOTS = [0, 1, 2, 3, 4] as const;
const NO_WAY = 5;
const FAR = 0xfe;
/** Rooms the map leads to from the maze: the ruin (only from the first ten maze rooms), the edge of the wood, room 50. */
const ROOM = { RUIN: 18, EDGE: 23, FIFTY: 50 } as const;
const RUIN_SIDE = 10;
/** Rooms the distances are counted from, with their start values (f_04b0_01cd). */
const SEEDS = [[57, 1], [30, 20], [44, 10]] as const;
/** Ambient sounds: one of 15..17 now and then, in hundredths of a second. */
const SOUND = { FIRST: 15, PICK_LAST: 20, PLAYED_BELOW: 18 } as const;
const PAUSE = { FIRST: [100, 200], LATER: [100, 300] } as const;

const vars = roomVars("wald", () => ({
  /**
   * Per maze room the exit slot the map points to (1ffc:04a0 + room - 30), 5
   * for none: the way to the ruin, to the edge of the wood, or to a room that
   * is one step closer to one of the seeds. Worked out when a game first enters the maze.
   */
  ways: null as Map<number, number> | null,
  /** Value of the 100 Hz clock at which the wood makes its next sound. */
  nextSound: 0,
}));

const slots = (e: Engine, room: number) => e.data.rooms.find((r) => r.index === room)?.exitSlots ?? [];

/** f_04b0_00ab with f_04b0_0059 */
const spread = (e: Engine, table: Map<number, number>, room: number): void => {
  for (const way of WAYS) {
    const next = slots(e, room)[way]?.room ?? 0;
    const number = (table.get(room) ?? FAR) + 1;
    if (next < MAZE.FIRST || next > MAZE.LAST || (table.get(next) ?? FAR) <= number) continue;
    table.set(next, number);
    spread(e, table, next);
  }
};

/** f_04b0_013d: turns the distances into the exit slot to take in each room. */
const pickWays = (e: Engine, distance: Map<number, number>): Map<number, number> => {
  const inMaze = (room: number) => room >= MAZE.FIRST && room <= MAZE.LAST;
  const picked = new Map<number, number>();
  for (let room = MAZE.LAST; room >= MAZE.FIRST; room--) {
    const closer = (distance.get(room) ?? FAR) - 1;
    const leadsOn = (slot: number) => {
      const next = slots(e, room)[slot]?.room ?? 0;
      return (
        (room < MAZE.FIRST + RUIN_SIDE && next === ROOM.RUIN) || next === ROOM.EDGE || (slot === 0 && next === ROOM.FIFTY) ||
        (inMaze(next) && distance.get(next) === closer)
      );
    };
    picked.set(room, SLOTS.find(leadsOn) ?? NO_WAY);
  }
  return picked;
};

/** f_04b0_01cd */
const mapWays = (e: Engine): Map<number, number> => {
  if (e.mem.get(PATIENCE) === 0) e.mem.set(PATIENCE, PATIENCE_START);
  const distance = new Map<number, number>();
  for (const [room, number] of SEEDS) {
    distance.set(room, number);
    spread(e, distance, room);
  }
  return pickWays(e, distance);
};

export const wald: RoomModule = {
  // f_03f1_0061
  enter(e) {
    e.startSequence(ANIMATED, 0);
    e.mem.set(0x270d, 1);
  },

  handlers: {
    // Betrachte / Benutze Landkarte: the shed is right here.
    f_03f1_0008(e) {
      e.walkTo(SHED_DOOR);
      return 9;
    },
    // Öffne Tür
    f_03f1_0018(e) {
      if (e.mem.get(UNLOCKED) !== 0) return RESULT.CONTINUE;
      e.runDialog(1);
      e.completion = null;
      return RESULT.DONE;
    },
    // Benutze Schlüssel mit Tür
    f_03f1_0041(e) {
      const locked = e.mem.get(UNLOCKED) === 0;
      if (locked) e.mem.set(UNLOCKED, 1);
      e.runDialog(locked ? 0 : 4);
      return RESULT.DONE;
    },
  },
};

export const labyrinth: RoomModule = {
  // f_04b0_0223 up to its loop
  enter(e) {
    vars(e).ways ??= mapWays(e);
    e.startSequence(ANIMATED, 0);
    const m = e.mem;
    const steps = m.get(STEPS);
    const patience = m.get(PATIENCE);
    m.set(STEPS, steps + 1);
    if (patience < steps) {
      if (patience < PATIENCE_MAX) m.set(PATIENCE, patience + PATIENCE_STEP);
      m.set(STEPS, 0);
      e.runDialog(e.hasItem(ITEM_MAP) ? 3 : 2);
    }
    e.timer100 = 0;
    vars(e).nextSound = e.random(...PAUSE.FIRST);
  },

  // Loop of f_04b0_0223: sounds of the wood.
  tick(e) {
    if (e.timer100 <= vars(e).nextSound) return;
    const sound = e.random(SOUND.FIRST, SOUND.PICK_LAST);
    if (sound < SOUND.PLAYED_BELOW) e.sound(sound);
    e.timer100 = 0;
    vars(e).nextSound = e.random(...PAUSE.LATER);
  },

  handlers: {
    // Betrachte / Benutze Landkarte: Karsten takes the way the map shows.
    f_04b0_0004(e) {
      e.mem.set(STEPS, 0);
      const way = vars(e).ways?.get(e.room.index) ?? NO_WAY;
      if (way >= NO_WAY) return RESULT.CONTINUE;
      const exit = e.room.exitSlots[way]?.hotspot ?? 0;
      if (exit >= 100 && exit < 105) {
        e.walkTo(exit);
        e.sendThrough(exit);
      }
      return RESULT.DONE;
    },
  },
};
