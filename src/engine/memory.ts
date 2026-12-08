// Game state bytes, addressed exactly like the original data segment.
// Keeping the DS offsets makes every ported line checkable against the
// decompiled code; names are added as their meaning is confirmed.

export const ADDR = {
  /** Current day. Starts at 0, the first wake-up makes it 1. */
  DAY: 0x2727,
  /** Story step that decides what happens when a room is entered. */
  STORY: 0x2725,
  /** Zimmer: 0 Karsten is up, 1 he may go to sleep, 2 he lies in bed. */
  BED: 0x270f,
  /** Zimmer: the torch was taken from the drawer. */
  DRAWER_EMPTY: 0x2711,
  /** Mother's mood/topic in the kitchen; 0x80 and above: she is not there. */
  MOTHER: 0x2715,
  /** State of the living-room door: 0 no reason to go in, 4 and 5 father is asleep. */
  LIVING_ROOM: 0x2716,
  /** Sub-step inside a story step. */
  STORY_SUB: 0x2726,
} as const;

const FIRST = 0x26f0;
const LAST = 0x273f;

export class Memory {
  private readonly bytes = new Uint8Array(LAST - FIRST + 1);

  get(addr: number): number {
    return this.bytes[this.index(addr)];
  }

  set(addr: number, value: number): void {
    this.bytes[this.index(addr)] = value & 0xff;
  }

  /** `count` bytes from `addr` on, and the same written back. */
  read(addr: number, count: number): number[] {
    return [...this.bytes.subarray(this.index(addr), this.index(addr + count - 1) + 1)];
  }

  write(addr: number, values: readonly number[]): void {
    values.forEach((value, i) => this.set(addr + i, value));
  }

  /** Writes several `[addr, value]` pairs, in order. */
  setAll(pairs: readonly (readonly [number, number])[]): void {
    for (const [addr, value] of pairs) this.set(addr, value);
  }

  private index(addr: number): number {
    if (addr < FIRST || addr > LAST) throw new RangeError(`state byte ${addr.toString(16)} outside ${FIRST.toString(16)}..${LAST.toString(16)}`);
    return addr - FIRST;
  }
}
