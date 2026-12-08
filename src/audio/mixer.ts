// Port of the sample driver's mixer ("DMA" drivers in PSMDRV.DAT; offsets in
// comments are those of the first one). It mixes blocks of 128 samples for
// the Sound Blaster: channels 1..6 play the game's sounds, the channels
// behind them the drums of the music. Channel 0 (a stream fed by the game) is
// not used by this game.

export const BLOCK = 128;
/**
 * The card's time constant (0x4a0): 256 minus the microseconds per sample.
 * 0xd0 is the driver's full quality; only for the Sound Blaster 1.x the game
 * turns it down to 70 % (0xbc).
 */
const TIME_CONSTANT = 0xd0;
const MICROSECONDS = 256 - TIME_CONSTANT;
export const MIX_RATE = 1e6 / MICROSECONDS;
/** 0x49e, 0x49c: PIT ticks per output sample, whole and fraction (0x1042). */
const PIT_PER_US = [0x2e98, 0x2710] as const;
const OUT_PERIOD = Math.floor((MICROSECONDS * PIT_PER_US[0]) / PIT_PER_US[1]);
const OUT_PERIOD_FRACTION = Math.floor((((MICROSECONDS * PIT_PER_US[0]) % PIT_PER_US[1]) * 0x10000) / PIT_PER_US[1]);
const WHOLE = 0x10000;
/** Sounds use channels 1..6 (the game asks for six at init). */
const SOUND_CHANNELS = { FIRST: 1, LAST: 6 } as const;
export const FIRST_DRUM_CHANNEL = SOUND_CHANNELS.LAST + 1;
const DRUM_CHANNELS = 8;

export type Sample = { data: Uint8Array; period: number };

type Channel = {
  sample: Sample | null;
  /** 0x1646 */
  volume: number;
  /** Next byte and bytes left (0x1786, 0x1746). */
  at: number;
  left: number;
  /** 0x17c6: fraction of the read position. */
  phase: number;
  /** 0x1846: the value last mixed, repeated while no new byte is due. */
  held: number;
  /** 0x1806: times the sample is still to be played. */
  plays: number;
};

const idle = (): Channel => ({ sample: null, volume: 0, at: 0, left: 0, phase: 0, held: 0, plays: 0 });

export class Mixer {
  private channels = Array.from({ length: FIRST_DRUM_CHANNEL + DRUM_CHANNELS }, idle);
  /** 0x1180: the sound channel tried first. */
  private next: number = SOUND_CHANNELS.FIRST;
  private sum = new Int32Array(BLOCK);
  /**
   * Not in the driver: how loud the sounds and the drums are mixed, 0..1, for
   * the remake's volume controls. At 1 the block is the driver's, byte for byte.
   */
  readonly gains = { sounds: 1, drums: 1 };
  /** The gain the channel being mixed gets. */
  private gain = 1;

  /** 0x24c8 and the end of 0x200c: (re)starts a channel. */
  start(channel: number, sample: Sample, volume: number, plays = 1): void {
    this.channels[channel] = { sample, volume, at: 0, left: sample.data.length, phase: WHOLE - 1, held: 0, plays };
  }

  setVolume(channel: number, volume: number): void {
    this.channels[channel].volume = volume;
  }

  silence(channel: number): void {
    this.channels[channel].sample = null;
  }

  /** 0x2104: every channel falls silent. */
  silenceAll(): void {
    this.channels.forEach((_, channel) => this.silence(channel));
  }

  /**
   * 0x2045: a sound takes the next free sound channel, in turn; if all are
   * busy, the one whose turn it is.
   */
  play(sample: Sample, volume: number): void {
    const after = (c: number) => (c < SOUND_CHANNELS.LAST ? c + 1 : SOUND_CHANNELS.FIRST);
    let channel = this.next;
    do {
      if (!this.channels[channel].sample) break;
      channel = after(channel);
    } while (channel !== this.next);
    this.next = after(channel);
    this.start(channel, sample, volume);
  }

  /** 0x18e3 with 0x4b0: one block, as unsigned bytes the way the card gets them. */
  mix(out: Uint8Array): void {
    this.sum.fill(0);
    this.channels.forEach((channel, index) => {
      if (!channel.sample) return;
      this.gain = index < FIRST_DRUM_CHANNEL ? this.gains.sounds : this.gains.drums;
      this.mixChannel(channel);
    });
    for (let i = 0; i < BLOCK; i++) out[i] = Math.max(0, Math.min(0xff, this.sum[i] + 0x80));
  }

  /** 0x196b */
  private mixChannel(c: Channel): void {
    const { data, period } = c.sample!;
    const { gain } = this;
    /** What the channel adds to the sum while it holds a byte. */
    const add = gain === 1 ? () => c.held : () => Math.round(c.held * gain);
    const value = () => ((((data[c.at++] - 0x80) * c.volume) >> 8) << 16) >> 16;
    /** True if the channel has fallen silent. */
    const ended = (): boolean => {
      if (--c.plays === 0) {
        c.sample = null;
        return true;
      }
      c.at = 0;
      c.left = data.length;
      return false;
    };
    if (OUT_PERIOD < period) {
      // Slower than the output: a new byte whenever the phase overflows.
      const step = Math.floor((OUT_PERIOD * WHOLE + OUT_PERIOD_FRACTION) / period);
      for (let i = 0; i < BLOCK; i++) {
        c.phase += step;
        if (c.phase >= WHOLE) {
          c.phase -= WHOLE;
          c.held = value();
          this.sum[i] += add();
          if (--c.left === 0 && ended()) return;
        } else this.sum[i] += add();
      }
      return;
    }
    // As fast or faster: a byte per output sample, and one skipped on overflow. Twice the output rate is the limit.
    const step = Math.floor(OUT_PERIOD / period) === 1 ? Math.floor(((OUT_PERIOD % period) * WHOLE + OUT_PERIOD_FRACTION) / period) : WHOLE - 1;
    for (let i = 0; i < BLOCK; i++) {
      c.held = value();
      this.sum[i] += add();
      c.phase += step;
      const skip = c.phase >= WHOLE ? 1 : 0;
      c.phase -= skip * WHOLE;
      c.at += skip;
      c.left -= 1 + skip;
      if (c.left <= 0 && ended()) return;
    }
  }
}
