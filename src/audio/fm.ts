// Port of the FM music driver ("MUS" in PSMDRV.DAT). Addresses in comments are
// offsets in the unpacked driver image. A song ("PLX" block) is one event
// list per OPL2 voice; the driver's timer routine steps through them and
// writes the chip's registers.
//
// Song: "PLX\0", byte ticks per step, word tempo (timer period in PIT ticks),
// nine words: offset of each voice's list, 0 for none. A list is a row of
// events: command byte, its arguments, then the number of steps to the next
// event. Command 0 ends the list, 0x80 only waits. Otherwise bits:
//   01  instrument: word offset of 12 register bytes (the first is skipped)
//   02  loudness: byte for the carrier's level register
//   04  key off
//   08  note: byte, an offset into the frequency table
//   10  frequency: word for registers A0 and B0
//   20  key on
//   40  alone: tempo, a word
// Not ported: speed and pitch factors (driver functions 3 and 4) and pausing
// (function 14); the game does not use them.
import type { FmTables } from "./data";

/** What the driver writes to: the OPL2. */
export interface FmChip {
  write(register: number, value: number): void;
}

/**
 * The sample driver's side of the music (its callback at 0x2318): the drum
 * track runs in step with the FM part. `start` and `step` return the number of
 * steps until `step` is due again.
 */
export interface FmFollower {
  start(volume: number): number;
  step(): number;
  stop(): void;
  /** Music volume 0..0x100 during a fade. */
  setVolume(volume: number): void;
}

const VOICES = 9;
const FULL_VOLUME = 0x100;
const SPEED = 0x100;
const SHORTEST_PERIOD = 0x200;
/** PIT ticks per millisecond as the driver counts them. */
const PIT_PER_MS = 0x4a9;
const HEADER = { TICKS_PER_STEP: 4, TEMPO: 5, TRACKS: 7 } as const;
const COMMAND = { END: 0, WAIT: 0x80, INSTRUMENT: 1, LOUDNESS: 2, KEY_OFF: 4, NOTE: 8, FREQUENCY: 0x10, KEY_ON: 0x20, PITCH: 0x38, TEMPO: 0x40 } as const;
const REG = { MODE: 0x20, LEVEL: 0x40, ATTACK: 0x60, RELEASE: 0x80, FREQUENCY: 0xa0, KEY: 0xb0, FEEDBACK: 0xc0, WAVE: 0xe0 } as const;
const KEY_ON = 0x20;
const NOT_WRITTEN = 0xff;
/** Stopping sets every operator to the fastest release. */
const FAST_RELEASE = 0x0f;
const SILENT_LEVEL = 0xff;

const u16 = (n: number) => n & 0xffff;

export class FmPlayer {
  /** 0x5c4: what each register was last set to. */
  private shadow: Uint8Array;
  private song: Uint8Array | null = null;
  /** 0x26a: 0 not playing, else the number of the current run. */
  private run = 0;
  private repeats = 0;
  /** 0x26e */
  private stepCount = 0;
  /** 0x270: PIT ticks between two calls of `tick`. */
  period = 0;
  /** 0x272: change of `volume` per tick in 1/256, signed 16 bit. */
  private fadeStep = 0;
  /** 0x278: steps until the follower is due. */
  private followerDue = 0;
  /** 0x280 with its fraction 0x27f. */
  private volume = FULL_VOLUME;
  private volumeFraction = 0;
  private tempo = 0;
  private ticksPerStep = 0;
  /** 0x5b1: timer ticks left in the step, a signed byte. */
  private ticksLeft = 0;
  /** 0x59e: per voice 63 - level, and the key scaling bits of the level register. */
  private loudness = new Uint8Array(VOICES);
  private keyScaling = new Uint8Array(VOICES);
  /** 0x5b2: last frequency word with its key bit. */
  private frequency = new Uint16Array(VOICES);
  /** 0x796, 0x7a8: read position (0: list has ended) and step of the next event. */
  private track = new Uint16Array(VOICES);
  private due = new Uint16Array(VOICES);

  constructor(
    private tables: FmTables,
    private chip: FmChip,
    private follower: FmFollower,
  ) {
    this.shadow = Uint8Array.from(tables.registers);
    // 0x1062: the driver's init sets the chip to the shadow's start values.
    this.shadow.forEach((value, register) => value !== NOT_WRITTEN && chip.write(register, value));
  }

  get playing(): boolean {
    return this.run !== 0;
  }

  /** Function 5 (0x2f9). */
  setSong(song: Uint8Array | null): void {
    this.followerDue = 0;
    if (this.run) this.halt();
    this.song = song;
  }

  /** Function 10 (0x470): plays the song `repeats` + 1 times, 0xffff for ever. */
  play(repeats: number): void {
    this.followerDue = 0;
    if (this.run) this.halt();
    if (!this.song) return;
    this.repeats = u16(repeats);
    this.volume = FULL_VOLUME;
    this.begin();
    this.run++;
    this.volumeFraction = this.fadeStep = 0;
  }

  /** Function 7 (0x34a): starts the song silent, or takes a playing one, and brings it up within `ms`. */
  fadeIn(ms: number, repeats: number): void {
    if (!this.run) {
      if (!this.song) return;
      this.repeats = u16(repeats);
      this.volume = 0;
      this.begin();
      this.run++;
      this.volumeFraction = 0;
    }
    if (this.volume === FULL_VOLUME) return;
    const ticks = this.fadeTicks(ms);
    if (ticks === null) this.fadeStep = 1;
    else if (ticks <= 2) {
      this.fadeStep = this.volumeFraction = 0;
      this.volume = FULL_VOLUME;
    } else this.fadeStep = Math.floor(0x10000 / ticks);
  }

  /** Function 8 (0x3e2): takes the music down to silence within `ms`; it plays on unheard. */
  fadeOut(ms: number): void {
    if (!this.run || !this.volume) return;
    this.volumeFraction = 0;
    this.volume = Math.min(this.volume, FULL_VOLUME);
    const ticks = this.fadeTicks(ms);
    if (ticks === null) this.fadeStep = -1;
    else if (ticks <= 2) {
      // The next tick finds the volume below zero and silences the voices.
      this.fadeStep = -0x8000;
      this.volume = 0;
    } else this.fadeStep = -Math.floor(0x10000 / ticks);
  }

  /** Function 11 (0x4c9). */
  stop(): void {
    this.followerDue = 0;
    if (this.run) this.halt();
  }

  /** Timer ticks that fit into `ms`; null if there are more than the driver can count. */
  private fadeTicks(ms: number): number | null {
    if (!ms) return 0;
    const ticks = Math.floor((PIT_PER_MS * u16(ms)) / this.period);
    return ticks > 0x8000 ? null : ticks;
  }

  // ---- registers ------------------------------------------------------------

  /** 0x7ec */
  private write(register: number, value: number): void {
    this.shadow[register] = value;
    this.chip.write(register, value);
  }

  /** 0x7df, and the compare before most calls of 0x7ec. */
  private set(register: number, value: number): void {
    if (this.shadow[register] !== value) this.write(register, value);
  }

  // ---- start and stop -------------------------------------------------------

  /** 0xcb4 */
  private begin(): void {
    const song = this.song!;
    this.ticksPerStep = song[HEADER.TICKS_PER_STEP];
    this.ticksLeft = ((this.ticksPerStep - 1) << 24) >> 24;
    this.stepCount = 0;
    this.tempo = song[HEADER.TEMPO] | (song[HEADER.TEMPO + 1] << 8);
    for (let v = 0; v < VOICES; v++) this.track[v] = song[HEADER.TRACKS + v * 2] | (song[HEADER.TRACKS + v * 2 + 1] << 8);
    this.due.fill(0);
    this.setPeriod();
    this.followerDue = this.follower.start(this.volume);
  }

  /** 0xe58: the timer period that follows from tempo and speed. */
  private setPeriod(): void {
    this.period = Math.max(SHORTEST_PERIOD, Math.min(0xffff, (this.tempo * SPEED + 0x80) >> 8));
  }

  /** 0xde2: silences the chip and ends the run. */
  private halt(): void {
    this.followerDue = 0;
    this.run = 0;
    this.period = 0;
    for (let v = VOICES - 1; v >= 0; v--) {
      this.set(REG.KEY + v, this.shadow[REG.KEY + v] & ~KEY_ON);
      this.set(REG.RELEASE + this.tables.carriers[v], FAST_RELEASE);
      this.set(REG.RELEASE + this.tables.modulators[v], FAST_RELEASE);
    }
    this.follower.stop();
  }

  // ---- the timer routine ----------------------------------------------------

  /** 0xa71: called every `period` PIT ticks while a song plays. */
  tick(): void {
    if (!this.run) return;
    this.ticksLeft--;
    if (this.ticksLeft >= 0) {
      // The follower gets its turn one tick before the step.
      if (this.ticksLeft === 0) this.callFollower();
      if (this.fadeStep) this.fade();
      return;
    }
    this.ticksLeft += this.ticksPerStep;
    if (this.step()) this.fade();
  }

  /** 0xa8b */
  private callFollower(): void {
    this.followerDue = u16(this.followerDue - 1);
    if (!this.followerDue) this.followerDue = this.follower.step();
  }

  /** 0xab7: the events due in this step. False if the run has ended. */
  private step(): boolean {
    for (;;) {
      let active = 0;
      let ended = false;
      for (let v = VOICES - 1; v >= 0 && !ended; v--) {
        if (!this.track[v]) continue;
        active++;
        if (this.stepCount < this.due[v]) continue;
        ended = this.event(v);
      }
      if (!ended && active) {
        this.stepCount = u16(this.stepCount + 1);
        if (this.stepCount) return true;
      }
      // 0xb26: the song is over.
      if (this.run > this.repeats) {
        this.follower.stop();
        this.run = 0;
        return false;
      }
      if (this.run !== 0xffff) this.run++;
      this.begin();
      this.callFollower();
    }
  }

  /** One event of a voice. True if the whole song ends with it. */
  private event(v: number): boolean {
    const song = this.song!;
    let at = this.track[v];
    const byte = () => song[at++];
    const word = () => byte() | (byte() << 8);
    const command = byte();
    if (command !== COMMAND.WAIT && (command === COMMAND.END || this.command(v, command, byte, word))) return this.endTrack(v);
    this.due[v] += byte();
    this.track[v] = at;
    return false;
  }

  /**
   * 0x868: the list of a voice has ended. A voice whose key is still on takes
   * the whole song with it (the carry left by the register compare at 0x7df).
   */
  private endTrack(v: number): boolean {
    this.track[v] = this.due[v] = 0;
    const key = this.shadow[REG.KEY + v];
    if (!(key & KEY_ON)) return false;
    this.write(REG.KEY + v, key & 0x1f);
    return true;
  }

  /** 0x890. True if the command is not valid: the list ends. */
  private command(v: number, command: number, byte: () => number, word: () => number): boolean {
    const { modulators, carriers, notes } = this.tables;
    const song = this.song!;
    if (command & COMMAND.INSTRUMENT) {
      let at = word() + 1;
      this.set(REG.FEEDBACK + v, song[at++]);
      for (const register of [REG.MODE, REG.LEVEL, REG.ATTACK, REG.RELEASE, REG.WAVE]) this.set(register + modulators[v], song[at++]);
      this.set(REG.MODE + carriers[v], song[at++]);
      this.setLoudness(v, song[at++]);
      for (const register of [REG.ATTACK, REG.RELEASE, REG.WAVE]) this.set(register + carriers[v], song[at++]);
    }
    if (command & COMMAND.LOUDNESS) this.setLoudness(v, byte());
    if (command & COMMAND.KEY_OFF && this.shadow[REG.KEY + v] & KEY_ON) this.write(REG.KEY + v, this.shadow[REG.KEY + v] & ~KEY_ON);
    if (command & COMMAND.PITCH) {
      let frequency = this.frequency[v];
      if (command & COMMAND.NOTE) {
        const note = byte();
        frequency = notes[note] | (notes[note + 1] << 8);
      } else if (command & COMMAND.FREQUENCY) frequency = word();
      // The key stays on if it was, and goes on with the key-on bit.
      frequency |= ((this.shadow[REG.KEY + v] | command) & KEY_ON) << 8;
      this.frequency[v] = frequency;
      this.set(REG.FREQUENCY + v, frequency & 0xff);
      this.set(REG.KEY + v, frequency >> 8);
    }
    const rest = command & ~(COMMAND.INSTRUMENT | COMMAND.LOUDNESS | COMMAND.KEY_OFF | COMMAND.PITCH);
    if (!rest) return false;
    if (rest !== COMMAND.TEMPO) return true;
    this.tempo = word();
    this.setPeriod();
    return false;
  }

  /** The carrier's level is not written at once: `fade` does it with the music volume applied. */
  private setLoudness(v: number, level: number): void {
    this.loudness[v] = (level & 0x3f) ^ 0x3f;
    this.keyScaling[v] = level & 0xc0;
  }

  // ---- volume ---------------------------------------------------------------

  /** 0xb77: moves the music volume along and writes the carriers' levels. */
  private fade(): void {
    if (!this.fadeStep) {
      if (this.volume) this.writeLevels(FULL_VOLUME);
      return;
    }
    const sum = this.volumeFraction + (this.fadeStep & 0xff);
    this.volumeFraction = sum & 0xff;
    const volume = u16((this.fadeStep >> 8) + this.volume + (sum >> 8));
    if (volume >= FULL_VOLUME) {
      this.fadeStep = 0;
      // Past either end: below zero is silence, above is full volume.
      this.volume = u16(volume - FULL_VOLUME) & 0x8000 ? 0 : FULL_VOLUME;
    } else this.volume = volume;
    // At the end of a fade in the follower hears of it first, else after the registers.
    if (this.volume === FULL_VOLUME) this.follower.setVolume(this.volume);
    if (!this.volume) for (let v = VOICES - 1; v >= 0; v--) this.set(REG.LEVEL + this.tables.carriers[v], SILENT_LEVEL);
    else this.writeLevels(this.volume);
    if (this.volume !== FULL_VOLUME) this.follower.setVolume(this.volume);
  }

  /** 0xbc9, 0xc5e: level registers of the voices that still play. */
  private writeLevels(volume: number): void {
    for (let v = VOICES - 1; v >= 0; v--) {
      if (!this.track[v]) continue;
      const loudness = volume === FULL_VOLUME ? this.loudness[v] : (volume * this.loudness[v]) >> 8;
      this.set(REG.LEVEL + this.tables.carriers[v], (loudness ^ 0x3f) | this.keyScaling[v]);
    }
  }
}
