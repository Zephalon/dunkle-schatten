// YM3812 (OPL2), the FM chip of the AdLib and Sound Blaster cards. Not part of
// the game: this stands in for the hardware the original music driver writes
// to. Nine two-operator voices, no rhythm mode (the game's music does not use
// it). Operator and envelope follow the well documented table model of the
// chip: a log-sine table, an exponent table, envelope steps of 0.1875 dB.

/** Samples per second the chip produces (its clock of 3.579545 MHz / 72). */
export const OPL_RATE = 49716;

const VOICES = 9;
const SINE_LENGTH = 1024;
const SINE_MASK = SINE_LENGTH - 1;
/** Entries of the exponent table per halving of the amplitude, signs interleaved. */
const HALVING = 512;
const HALVINGS = 12;
const EXP_LENGTH = HALVINGS * HALVING;
/** Envelope: 0 loudest, 511 silent. */
const ENV_MAX = 511;
const ENV_QUIET = EXP_LENGTH >> 4;
/** Phase is kept with 16 fraction bits. */
const PHASE_SHIFT = 16;

const STATE = { OFF: 0, RELEASE: 1, SUSTAIN: 2, DECAY: 3, ATTACK: 4 } as const;

/** Envelope steps over eight envelope clocks, one row per rate pattern. */
const ENV_STEPS = [
  [0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 0, 1, 1, 1, 0, 1], [0, 1, 1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 2, 1, 1, 1, 2], [1, 2, 1, 2, 1, 2, 1, 2], [1, 2, 2, 2, 1, 2, 2, 2],
  [2, 2, 2, 2, 2, 2, 2, 2], [2, 2, 2, 4, 2, 2, 2, 4], [2, 4, 2, 4, 2, 4, 2, 4], [2, 4, 4, 4, 2, 4, 4, 4],
  [4, 4, 4, 4, 4, 4, 4, 4], [8, 8, 8, 8, 8, 8, 8, 8], [0, 0, 0, 0, 0, 0, 0, 0],
];
const ROW = { FASTEST: 12, AT_ONCE: 13, NEVER: 14 } as const;
/** From this rate on an attack is immediate. */
const ATTACK_AT_ONCE = 62;
const MULTIPLIERS = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 20, 24, 24, 30, 30];
/** Key scale level by the top four bits of the frequency number. */
const KEY_SCALE = [0, 32, 40, 45, 48, 51, 53, 55, 56, 58, 59, 60, 61, 62, 63, 64];
const KEY_SCALE_SHIFT = [8, 1, 2, 0];
const TREMOLO_LENGTH = 210;
const TREMOLO_PEAK = 26;
/** Samples per step of the tremolo and of the vibrato. */
const TREMOLO_STEP = 64;
const VIBRATO_STEP = 1024;

const SINE = new Uint16Array(SINE_LENGTH * 4);
const EXP = new Int16Array(EXP_LENGTH);
const TREMOLO = new Uint8Array(TREMOLO_LENGTH);

const roundHalf = (n: number) => (n & 1 ? (n >> 1) + 1 : n >> 1);

for (let x = 0; x < HALVING / 2; x++) {
  const n = roundHalf(Math.floor(65536 / Math.pow(2, (x + 1) / 256)) >> 4) << 1;
  for (let i = 0; i < HALVINGS; i++) {
    EXP[x * 2 + i * HALVING] = n >> i;
    EXP[x * 2 + 1 + i * HALVING] = -(n >> i);
  }
}
for (let i = 0; i < SINE_LENGTH; i++) {
  const m = Math.sin(((i * 2 + 1) * Math.PI) / SINE_LENGTH);
  const n = roundHalf(Math.floor(2 * 256 * Math.log2(1 / Math.abs(m))));
  SINE[i] = n * 2 + (m >= 0 ? 0 : 1);
}
// Wave forms 1..3: half sine, rectified sine, quarter pulses.
for (let i = 0; i < SINE_LENGTH; i++) {
  SINE[SINE_LENGTH + i] = i & (SINE_LENGTH >> 1) ? EXP_LENGTH : SINE[i];
  SINE[2 * SINE_LENGTH + i] = SINE[i & ((SINE_LENGTH >> 1) - 1)];
  SINE[3 * SINE_LENGTH + i] = i & (SINE_LENGTH >> 2) ? EXP_LENGTH : SINE[i & ((SINE_LENGTH >> 2) - 1)];
}
// A triangle from 0 to the peak and back, four steps per level.
for (let i = 0; i < TREMOLO_LENGTH; i++) {
  const up = (i + 1) >> 2;
  TREMOLO[i] = up <= TREMOLO_PEAK ? up : Math.min(TREMOLO_PEAK, (TREMOLO_LENGTH + 4 - i) >> 2);
}

class Operator {
  phase = 0;
  step = 0;
  multiplier = 1;
  /** Total level and key scaling in envelope steps. */
  level = 0;
  totalLevel = 0;
  keyScaleShift = KEY_SCALE_SHIFT[0];
  volume = ENV_MAX;
  state: number = STATE.OFF;
  attack = 0;
  decay = 0;
  release = 0;
  sustainLevel = 0;
  sustained = false;
  /** How far the key code speeds up the envelope: shift 0 (strong) or 2. */
  rateScaleShift = 2;
  tremolo = false;
  vibrato = false;
  wave = 0;
  /** The modulator's last two outputs, for its feedback. */
  last = [0, 0];
  /** Shift and step row per envelope phase, from rate and key code. */
  shifts = [0, 0, 0];
  rows: number[] = [ROW.NEVER, ROW.NEVER, ROW.NEVER];
  attackAtOnce = false;

  setRates(keyCode: number): void {
    const scale = keyCode >> this.rateScaleShift;
    [this.attack, this.decay, this.release].forEach((rate, i) => {
      const effective = rate ? rate * 4 + scale : -1;
      const group = effective >> 2;
      this.shifts[i] = effective < 0 ? 0 : Math.max(0, 12 - group);
      this.rows[i] = effective < 0 ? ROW.NEVER : group <= 12 ? effective & 3 : group <= 14 ? (group - 12) * 4 + (effective & 3) : ROW.FASTEST;
    });
    this.attackAtOnce = this.attack !== 0 && this.attack * 4 + scale >= ATTACK_AT_ONCE;
  }

  keyOn(): void {
    this.phase = 0;
    this.state = STATE.ATTACK;
  }

  keyOff(): void {
    if (this.state > STATE.RELEASE) this.state = STATE.RELEASE;
  }

  advanceEnvelope(clock: number): void {
    const step = (phase: number) =>
      clock & ((1 << this.shifts[phase]) - 1) ? -1 : ENV_STEPS[this.rows[phase]][(clock >> this.shifts[phase]) & 7];
    let inc: number;
    switch (this.state) {
      case STATE.ATTACK:
        inc = this.attackAtOnce ? ENV_STEPS[ROW.AT_ONCE][0] : step(0);
        if (inc < 0) return;
        this.volume += (~this.volume * inc) >> 3;
        if (this.volume <= 0) {
          this.volume = 0;
          this.state = STATE.DECAY;
        }
        return;
      case STATE.DECAY:
        if ((inc = step(1)) < 0) return;
        this.volume += inc;
        if (this.volume >= this.sustainLevel) this.state = STATE.SUSTAIN;
        return;
      case STATE.SUSTAIN:
        if (this.sustained || (inc = step(2)) < 0) return;
        this.volume = Math.min(ENV_MAX, this.volume + inc);
        return;
      case STATE.RELEASE:
        if ((inc = step(2)) < 0) return;
        this.volume += inc;
        if (this.volume >= ENV_MAX) {
          this.volume = ENV_MAX;
          this.state = STATE.OFF;
        }
    }
  }

  /** Output for a phase offset given in sine steps with `PHASE_SHIFT` fraction bits. */
  output(envelope: number, modulation: number): number {
    const p = (envelope << 4) + SINE[this.wave * SINE_LENGTH + (((this.phase + modulation) >> PHASE_SHIFT) & SINE_MASK)];
    return p >= EXP_LENGTH ? 0 : EXP[p];
  }
}

class Voice {
  modulator = new Operator();
  carrier = new Operator();
  frequency = 0;
  block = 0;
  keyOn = false;
  /** 0: none, else the shift of the modulator's feedback. */
  feedback = 0;
  additive = false;
}

/** Register offset (0..0x15) to operator: voice and whether it is the carrier. Offsets 6, 7, 14, 15 are unused. */
const operatorAt = (offset: number): { voice: number; carrier: boolean } | null => {
  const column = offset & 7;
  if (column > 5 || offset > 0x15) return null;
  return { voice: (offset >> 3) * 3 + (column % 3), carrier: column >= 3 };
};

export class Opl2 {
  private voices = Array.from({ length: VOICES }, () => new Voice());
  private clock = 0;
  private waveSelect = false;
  private noteSelect = false;
  private deepTremolo = false;
  private deepVibrato = false;

  write(register: number, value: number): void {
    if (register === 0x01) this.waveSelect = (value & 0x20) !== 0;
    else if (register === 0x08) {
      this.noteSelect = (value & 0x40) !== 0;
      this.voices.forEach((v) => this.updateFrequency(v));
    } else if (register === 0xbd) {
      this.deepTremolo = (value & 0x80) !== 0;
      this.deepVibrato = (value & 0x40) !== 0;
    } else if (register >= 0xa0 && register <= 0xa8) {
      const v = this.voices[register - 0xa0];
      v.frequency = (v.frequency & 0x300) | value;
      this.updateFrequency(v);
    } else if (register >= 0xb0 && register <= 0xb8) {
      const v = this.voices[register - 0xb0];
      v.frequency = (v.frequency & 0xff) | ((value & 3) << 8);
      v.block = (value >> 2) & 7;
      this.updateFrequency(v);
      const on = (value & 0x20) !== 0;
      if (on !== v.keyOn) for (const op of [v.modulator, v.carrier]) on ? op.keyOn() : op.keyOff();
      v.keyOn = on;
    } else if (register >= 0xc0 && register <= 0xc8) {
      const v = this.voices[register - 0xc0];
      const feedback = (value >> 1) & 7;
      v.feedback = feedback ? feedback + 7 : 0;
      v.additive = (value & 1) !== 0;
    } else this.writeOperator(register, value);
  }

  private writeOperator(register: number, value: number): void {
    const at = operatorAt(register & 0x1f);
    if (!at) return;
    const v = this.voices[at.voice];
    const op = at.carrier ? v.carrier : v.modulator;
    switch (register & 0xe0) {
      case 0x20:
        op.tremolo = (value & 0x80) !== 0;
        op.vibrato = (value & 0x40) !== 0;
        op.sustained = (value & 0x20) !== 0;
        op.rateScaleShift = value & 0x10 ? 0 : 2;
        op.multiplier = MULTIPLIERS[value & 15];
        break;
      case 0x40:
        op.keyScaleShift = KEY_SCALE_SHIFT[value >> 6];
        op.totalLevel = (value & 0x3f) << 2;
        break;
      case 0x60:
        op.attack = value >> 4;
        op.decay = value & 15;
        break;
      case 0x80:
        op.sustainLevel = (value >> 4 === 15 ? 31 : value >> 4) << 4;
        op.release = value & 15;
        break;
      case 0xe0:
        if (this.waveSelect) op.wave = value & 3;
        return;
      default:
        return;
    }
    this.updateFrequency(v);
  }

  /** Everything that follows from a voice's frequency: phase steps, key scaling, envelope rates. */
  private updateFrequency(v: Voice): void {
    const keyCode = (v.block << 1) | ((v.frequency >> (this.noteSelect ? 8 : 9)) & 1);
    const keyScale = Math.max(0, (KEY_SCALE[v.frequency >> 6] << 2) - ((8 - v.block) << 5));
    for (const op of [v.modulator, v.carrier]) {
      op.step = this.phaseStep(v.frequency, v.block, op.multiplier);
      op.level = op.totalLevel + (keyScale >> op.keyScaleShift);
      op.setRates(keyCode);
    }
  }

  private phaseStep(frequency: number, block: number, multiplier: number): number {
    return (((frequency << 12) >> (7 - block)) * multiplier) | 0;
  }

  /** One output sample: the sum of the nine voices, about -37000..37000. */
  sample(): number {
    const tremoloNow = TREMOLO[Math.floor(this.clock / TREMOLO_STEP) % TREMOLO_LENGTH];
    const tremolo = this.deepTremolo ? tremoloNow : tremoloNow >> 2;
    const vibratoAt = Math.floor(this.clock / VIBRATO_STEP) & 7;
    let out = 0;
    for (const v of this.voices) {
      const m = v.modulator;
      const c = v.carrier;
      let modulation = 0;
      let envelope = m.level + m.volume + (m.tremolo ? tremolo : 0);
      const feedback = m.last[0] + m.last[1];
      m.last[0] = m.last[1];
      if (v.additive) out += m.last[0];
      else modulation = m.last[0] << PHASE_SHIFT;
      m.last[1] = envelope < ENV_QUIET ? m.output(envelope, v.feedback ? feedback << v.feedback : 0) : 0;
      envelope = c.level + c.volume + (c.tremolo ? tremolo : 0);
      if (envelope < ENV_QUIET) out += c.output(envelope, modulation);
      for (const op of [m, c]) op.phase = (op.phase + (op.vibrato ? this.vibratoStep(v, op, vibratoAt) : op.step)) | 0;
    }
    this.clock++;
    for (const v of this.voices) {
      v.modulator.advanceEnvelope(this.clock);
      v.carrier.advanceEnvelope(this.clock);
    }
    return out;
  }

  /** Phase step with the vibrato's offset to the frequency number at one of its eight positions. */
  private vibratoStep(v: Voice, op: Operator, at: number): number {
    let range = (v.frequency >> 7) & 7;
    if (!(at & 3)) range = 0;
    else if (at & 1) range >>= 1;
    if (!this.deepVibrato) range >>= 1;
    return this.phaseStep(v.frequency + (at & 4 ? -range : range), v.block, op.multiplier);
  }
}
