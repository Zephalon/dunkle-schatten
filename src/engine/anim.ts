// Interpreter for the scripted object animations. Port of f_0883_0642 and its
// opcode handlers (table DS:0x474, frame lists at 0883:0771..0c35), for
// objects with one sprite (animation mode 7). The bytecode is run straight
// from the room's animation section; addresses are offsets into it.
// See tools/docs/re/PROGRAMM.md, "Objekt-Animationen" and tools/re/anim_disasm.py for listings.
//
// Not ported yet: figures made of several parts (mode 8, f_0883_1a82).

/** The object record as far as scripts touch it. */
export type AnimTarget = { timer: number; x: number; y: number; mirrored: boolean; scaleX: number; scaleY: number };

export type AnimHost = {
  /** f_1eb5_0028 */
  random(min: number, max: number): number;
  /** Opcode 23: event for the engine and the room (DS:0x1ee2). */
  event(code: number): void;
  /** Opcode 22: click area of the object's hotspot, relative to the object. Width or height 0 means the sprite's. */
  hotspot(dx: number, dy: number, w: number, h: number): void;
};

/** Offsets inside an entry of the animation section (the interpreter's state block). */
const ENTRY = { COUNT: 4, FRAME: 9, DELAY_MIN: 0xc, DELAY_MAX: 0xd, DELAY: 0xe, SEQUENCES: 0x78 } as const;
/** `+7` of the state block. */
const STATE = { IDLE: 0, RUN: 1, FRAME_SHOWN: 2, LIST: 3, LIST_THEN_BACK: 4, LIST_BACK: 5, LIST_RANDOM: 6 } as const;
/** Condition for changing to a requested sequence (`+0x10`). */
const SWITCH = { NEVER: 0, ALWAYS: 1, AT_FRAME: 2, AT_FRAMES: 3, TABLE: 4, IN_TRANSITION: 0x80 } as const;
const OP = {
  END: 0, LEAVE: 1, NEXT: 2, BLOCK: 3, CALL: 4, SWITCH_NEVER: 5, SWITCH_ALWAYS: 6, SWITCH_AT_FRAME: 7,
  SWITCH_AT_FRAMES: 8, SWITCH_TABLE: 9, SWITCH_WAIT: 10, REPEAT: 11, FOREVER: 12, GOTO: 13, GOTO_RANDOM: 14,
  CALL_RANDOM: 15, DELAY: 16, DELAY_RANGE: 17, MOVE_X: 18, MOVE_Y: 19, SET_X: 20, SET_Y: 21, HOTSPOT: 22,
  EVENT: 23, MIRROR: 24, SCALE_X: 25, SCALE_Y: 26, GROW_X: 27, GROW_Y: 28,
  FRAME: 0x80, FRAMES: 0x88, FRAMES_AND_BACK: 0x90, FRAMES_RANDOM: 0x98, FRAME_RANDOM: 0xa0,
} as const;
const FRAME_OPS = 0xf8;
const TIMING_MODES = 6;
export const HIDDEN_FRAME = 0xff;
const IDLE_TICKS = 0xf0;
const MAX_CALLS = 32;
const MAX_LOOPS = 16;
/** Bounds the instructions run in one step; scripts without a frame would hang the original. */
const MAX_INSTRUCTIONS = 1000;

export class AnimPlayer {
  /** Frame to show, HIDDEN_FRAME for none (`+9`). */
  frame: number;
  /** Requested sequence + 1, 0 for none (`+6`). */
  pending = 0;
  /** Ticks after which a requested change is looked at again (`+0x11`). */
  switchWait = 0;

  private readonly sequences: number[];
  private state: number = STATE.IDLE;
  private sequence = 0;
  private pc = 0;
  private timing = 0;
  private list = 0;
  private index = 0;
  private count = 0;
  private delayMin: number;
  private delayMax: number;
  private delay: number;
  private switchOn: number = SWITCH.NEVER;
  private switchFrame = 0;
  private switchAt = 0;
  private readonly calls: number[] = [];
  private readonly loops: number[] = [];

  constructor(
    private readonly code: Uint8Array,
    entry: number,
    private readonly target: AnimTarget,
    private readonly host: AnimHost,
  ) {
    const count = code[entry + ENTRY.COUNT];
    this.sequences = Array.from({ length: count }, (_, i) => this.word(entry + ENTRY.SEQUENCES + i * 2));
    this.frame = code[entry + ENTRY.FRAME];
    this.delayMin = code[entry + ENTRY.DELAY_MIN];
    this.delayMax = code[entry + ENTRY.DELAY_MAX];
    this.delay = code[entry + ENTRY.DELAY];
  }

  get sequenceCount(): number {
    return this.sequences.length;
  }

  get idle(): boolean {
    return this.state === STATE.IDLE;
  }

  /** Part of f_14dd_01d4: the script rests, nothing is requested. */
  reset(): void {
    this.state = STATE.IDLE;
    this.pending = 0;
    this.calls.length = this.loops.length = 0;
  }

  /** f_0883_0582: starts a sequence at once. */
  start(sequence: number): boolean {
    const at = this.sequences[sequence];
    if (!at) {
      this.pending = 0;
      this.end();
      return false;
    }
    this.state = STATE.RUN;
    this.sequence = sequence;
    this.pc = at;
    this.calls.length = this.loops.length = 0;
    this.pending = 0;
    this.switchOn &= ~SWITCH.IN_TRANSITION;
    return true;
  }

  /**
   * f_0883_0486: may the requested sequence start now? Returns 0 for no, the
   * pending value for yes, or ~row when the switch table names a transition.
   */
  canSwitch(): number {
    if (this.state === STATE.IDLE) return this.pending;
    if (this.state === STATE.RUN) return 0;
    const { code, switchAt: at } = this;
    switch (this.switchOn) {
      case SWITCH.ALWAYS:
        return this.pending;
      case SWITCH.AT_FRAME:
        return this.frame === this.switchFrame ? this.pending : 0;
      case SWITCH.AT_FRAMES:
        for (let i = code[at]; i > 0; i--) if (code[at + i] === this.frame) return this.pending;
        return 0;
      case SWITCH.TABLE:
        for (let row = 0; row < code[at]; row++) {
          const wanted = code[at + row * 4 + 2];
          if (code[at + row * 4 + 1] === this.frame && (wanted === HIDDEN_FRAME || wanted === this.sequence)) return ~row;
        }
        return 0;
      default:
        return 0;
    }
  }

  /** f_0883_0642: runs the script up to the next frame and adds that frame's time to the object's countdown. */
  step(): void {
    const { target } = this;
    if (this.pending !== 0) {
      const go = this.canSwitch();
      if (go < 0) {
        this.switchOn |= SWITCH.IN_TRANSITION;
        this.transition(this.word(this.switchAt + ~go * 4 + 3));
      } else if (go > 0) this.start(go - 1);
    }
    for (let guard = 0, again = true; again && guard < MAX_INSTRUCTIONS; guard++) {
      again = false;
      if (this.state === STATE.FRAME_SHOWN) this.state = STATE.RUN;
      if (this.state === STATE.IDLE) target.timer += IDLE_TICKS;
      else if (this.state === STATE.RUN) again = this.execute();
      else this.stepList();
    }
    if (this.pending !== 0 && this.canSwitch() !== 0 && this.switchWait < target.timer) target.timer = this.switchWait;
  }

  private word(at: number): number {
    return this.code[at] | (this.code[at + 1] << 8);
  }

  private signedWord(at: number): number {
    return (this.word(at) << 16) >> 16;
  }

  /** f_0883_19d2 */
  private between(min: number, max: number): number {
    return min < max ? min + this.host.random(0, max - min) : min;
  }

  /** f_0883_060f */
  private transition(at: number): void {
    if (at === 0) {
      this.pending = 0;
      this.end();
    } else {
      this.state = STATE.RUN;
      this.pc = at;
    }
  }

  /** f_0883_0d86: a requested sequence follows, else the player rests. */
  private end(): void {
    if (this.pending !== 0) {
      this.start(this.pending - 1);
      return;
    }
    this.calls.length = this.loops.length = 0;
    this.switchOn &= ~SWITCH.IN_TRANSITION;
    this.state = STATE.IDLE;
    this.target.timer = IDLE_TICKS;
  }

  /** f_0883_19f8: remembers the instruction that opens a block. */
  private push(): boolean {
    if (this.calls.length >= MAX_CALLS) return false;
    this.calls.push(this.pc);
    return true;
  }

  /** Start of a subroutine: a `block` instruction there is stepped over. */
  private entryOf(at: number): number {
    return this.code[at] === OP.BLOCK ? at + 3 : at;
  }

  private show(frame: number, ticks: number): void {
    this.frame = frame;
    this.target.timer += ticks;
  }

  /** Runs one instruction. Returns whether the next one follows at once. */
  private execute(): boolean {
    const { code, target } = this;
    const p = this.pc;
    const op = code[p];
    const pick = (count: number) => this.between(0, count - 1);
    switch (op) {
      case OP.END:
        this.end();
        return false;
      case OP.LEAVE:
        return this.leave(false);
      case OP.NEXT:
        return this.leave(true);
      case OP.BLOCK:
      case OP.FOREVER:
        this.pc = this.push() ? p + 3 : this.word(p + 1);
        return true;
      case OP.CALL:
        this.pc = this.push() ? this.entryOf(this.word(p + 1)) : p + 3;
        return true;
      case OP.SWITCH_NEVER:
        this.switchOn = SWITCH.NEVER;
        this.pc = p + 1;
        return true;
      case OP.SWITCH_ALWAYS:
        this.switchOn = SWITCH.ALWAYS;
        this.pc = p + 1;
        return true;
      case OP.SWITCH_AT_FRAME:
        this.switchOn = SWITCH.AT_FRAME;
        this.switchFrame = code[p + 1];
        this.pc = p + 2;
        return true;
      case OP.SWITCH_AT_FRAMES:
        this.switchOn = SWITCH.AT_FRAMES;
        this.switchAt = p + 1;
        this.pc = p + code[p + 1] + 2;
        return true;
      case OP.SWITCH_TABLE:
        this.switchOn = SWITCH.TABLE;
        this.switchAt = p + 1;
        this.pc = p + code[p + 1] * 4 + 2;
        return true;
      case OP.SWITCH_WAIT:
        this.switchWait = code[p + 1];
        this.pc = p + 2;
        return true;
      case OP.REPEAT:
        if (this.push()) {
          if (this.loops.length < MAX_LOOPS) {
            this.loops.push(code[p + 1]);
            this.pc = p + 4;
            return true;
          }
          this.calls.pop();
        }
        this.pc = this.word(p + 2);
        return true;
      case OP.GOTO:
        this.pc = this.word(p + 1);
        return true;
      case OP.GOTO_RANDOM:
        this.pc = this.word(p + 2 + pick(code[p + 1]) * 2);
        return true;
      case OP.CALL_RANDOM:
        this.pc = this.push() ? this.entryOf(this.word(p + 2 + pick(code[p + 1]) * 2)) : p + code[p + 1] * 2 + 2;
        return true;
      case OP.DELAY:
        this.delay = code[p + 1];
        this.pc = p + 2;
        return true;
      case OP.DELAY_RANGE:
        this.delayMin = code[p + 1];
        this.delayMax = code[p + 2];
        this.pc = p + 3;
        return true;
      case OP.MOVE_X:
      case OP.MOVE_Y:
      case OP.SET_X:
      case OP.SET_Y: {
        const value = this.signedWord(p + 1);
        if (op === OP.MOVE_X) target.x += value;
        else if (op === OP.MOVE_Y) target.y += value;
        else if (op === OP.SET_X) target.x = value;
        else target.y = value;
        this.pc = p + 3;
        return true;
      }
      case OP.HOTSPOT:
        this.host.hotspot(this.signedWord(p + 1), this.signedWord(p + 3), this.word(p + 5), this.word(p + 7));
        this.pc = p + 9;
        return true;
      case OP.EVENT:
        this.pc = p + 3;
        this.host.event(this.word(p + 1));
        return true;
      case OP.MIRROR: {
        const how = code[p + 1];
        if (how <= 1) target.mirrored = how === 1;
        else if (how === 2) target.mirrored = !target.mirrored;
        this.pc = p + 2;
        return true;
      }
      case OP.SCALE_X:
      case OP.SCALE_Y:
      case OP.GROW_X:
      case OP.GROW_Y: {
        const value = this.word(p + 1);
        if (op === OP.SCALE_X) target.scaleX = value;
        else if (op === OP.SCALE_Y) target.scaleY = value;
        else if (op === OP.GROW_X) target.scaleX = (target.scaleX + value) & 0xffff;
        else target.scaleY = (target.scaleY + value) & 0xffff;
        this.pc = p + 3;
        return true;
      }
    }
    return this.executeFrames(op, p);
  }

  /**
   * Frame instructions. The low three bits say where the frame time comes
   * from: 0 the set delay, 1 the set range, 2 one byte, 3 a range of two
   * bytes, 4 one byte per frame, 5 a range per frame.
   */
  private executeFrames(op: number, p: number): boolean {
    const { code } = this;
    const mode = op & ~FRAME_OPS;
    const kind = op & FRAME_OPS;
    if (mode >= TIMING_MODES || kind < OP.FRAME || kind > OP.FRAME_RANDOM) {
      this.end();
      return false;
    }
    if (kind === OP.FRAME) {
      // frame, then its time
      const ticks = [
        () => this.delay,
        () => this.between(this.delayMin, this.delayMax),
        () => code[p + 2],
        () => this.between(code[p + 2], code[p + 3]),
      ][mode < 4 ? mode : mode - 2]();
      this.show(code[p + 1], ticks);
      this.pc = p + [2, 2, 3, 4, 3, 4][mode];
      this.state = STATE.FRAME_SHOWN;
      return false;
    }
    if (kind === OP.FRAME_RANDOM) {
      // one frame out of a list; the time bytes of modes 2 and 3 stand before the count
      const before = [0, 0, 1, 2, 0, 0][mode];
      const size = [1, 1, 1, 1, 2, 3][mode];
      const count = code[p + 1 + before];
      const at = p + 2 + before + this.between(0, count - 1) * size;
      const ticks = [
        () => this.delay,
        () => this.between(this.delayMin, this.delayMax),
        () => code[p + 1],
        () => this.between(code[p + 1], code[p + 2]),
        () => code[at + 1],
        () => this.between(code[at + 1], code[at + 2]),
      ][mode]();
      this.show(code[at], ticks);
      this.pc = p + 2 + before + count * size;
      this.state = STATE.FRAME_SHOWN;
      return false;
    }
    // f_0883_1952: a list of frames follows
    this.timing = mode;
    this.list = p + (mode === 2 ? 2 : mode === 3 ? 3 : 1);
    if (kind === OP.FRAMES_RANDOM) {
      const count = code[this.list];
      if (this.index >= count) this.index = 0;
      this.count = count > 0x7f ? 0xff : count * 2;
      this.state = STATE.LIST_RANDOM;
    } else {
      this.index = 0;
      this.state = kind === OP.FRAMES ? STATE.LIST : STATE.LIST_THEN_BACK;
    }
    return true;
  }

  /** f_0883_1862: adds the time of the list entry at `index` and returns the size of an entry. */
  private listTime(): number {
    const { code, list, index } = this;
    switch (this.timing) {
      case 0:
        this.target.timer += this.delay;
        return 1;
      case 1:
        this.target.timer += this.between(this.delayMin, this.delayMax);
        return 1;
      case 2:
        this.target.timer += code[list - 1];
        return 1;
      case 3:
        this.target.timer += this.between(code[list - 2], code[list - 1]);
        return 1;
      case 4:
        this.target.timer += code[list + index * 2 + 2];
        return 2;
      default:
        this.target.timer += this.between(code[list + index * 3 + 2], code[list + index * 3 + 3]);
        return 3;
    }
  }

  /** One frame of a running list: forwards, backwards or a random walk of twice its length. */
  private stepList(): void {
    const { code, list } = this;
    const count = code[list];
    const size = this.listTime();
    const done = () => {
      this.state = STATE.FRAME_SHOWN;
      this.pc = list + size * count + 1;
    };
    const frameAt = (index: number) => code[list + index * size + 1];
    switch (this.state) {
      case STATE.LIST:
      case STATE.LIST_THEN_BACK:
        this.frame = frameAt(this.index);
        this.index = (this.index + 1) & 0xff;
        if (this.index < count) break;
        if (this.state === STATE.LIST) done();
        else this.state = STATE.LIST_BACK;
        break;
      case STATE.LIST_BACK:
        this.index = (this.index - 1) & 0xff;
        this.frame = frameAt(this.index);
        if (this.index <= 1) done();
        break;
      default: {
        const direction = (this.between(-15, 31) >> 4) | 1;
        this.frame = frameAt(this.index);
        const next = this.index + direction;
        this.index = next < 0 ? count - 1 : next >= count ? 0 : next;
        const left = this.count;
        this.count = (this.count - 1) & 0xff;
        if (left <= 1) done();
      }
    }
  }

  /**
   * f_0883_0dcc (leave) and f_0883_0eb5 (next): act on the innermost open
   * block. `next` repeats loops, `leave` ends them.
   */
  private leave(next: boolean): boolean {
    const { code } = this;
    const top = this.calls[this.calls.length - 1];
    if (top === undefined) {
      this.end();
      return false;
    }
    switch (code[top]) {
      case OP.BLOCK:
        this.pc = this.word(top + 1);
        break;
      case OP.CALL:
        this.pc = top + 3;
        break;
      case OP.REPEAT: {
        const last = this.loops.length - 1;
        if (next && last >= 0) {
          this.loops[last] = (this.loops[last] - 1) & 0xff;
          if (this.loops[last] !== 0) {
            this.pc = top + 4;
            return true;
          }
        }
        this.loops.pop();
        this.pc = this.word(top + 2);
        break;
      }
      case OP.FOREVER:
        if (next) {
          this.pc = top + 3;
          return true;
        }
        this.pc = this.word(top + 1);
        break;
      case OP.CALL_RANDOM:
        this.pc = top + code[top + 1] * 2 + 2;
        break;
      default:
        this.end();
        return false;
    }
    this.calls.pop();
    return true;
  }
}
