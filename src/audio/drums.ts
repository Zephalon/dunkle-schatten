// Port of the drum track of a song ("MDH" block), played by the sample driver
// in step with the FM part: functions 0x2325 (stop), 0x2329 (start), 0x2342
// (step) and 0x2405 (volume) of the driver's callback. Each of up to eight
// channels has one sample and four loudness levels.
//
// The track is a byte stream:
//   80..bf       wait 2 * (byte & 0x3f) steps
//   c0..ff, n    wait ((byte & 0x3f) << 8 | n) steps
//   00..1f       hit: channel = bits 2-4, level = bits 0-1
//   20 and up    end of the track
//   40 added to a hit or the end: one step passes before it
import type { DrumChannel } from "./data";
import type { FmFollower } from "./fm";
import { FIRST_DRUM_CHANNEL, type Mixer, type Sample } from "./mixer";

const FULL_VOLUME = 0x100;
const STATE = { OFF: 0, READING: 1, HIT_PENDING: 2 } as const;
const CODE = { WAIT: 0x80, LONG_WAIT: 0x40, DELAYED: 0x40, HIT_MASK: 0x3f, FIRST_END: 0x20 } as const;
const LEVELS = 4;

export type DrumTrack = { channels: DrumChannel[]; stream: Uint8Array };

export class Drums implements FmFollower {
  private track: DrumTrack | null = null;
  /** 0x2210 */
  private state: number = STATE.OFF;
  private at = 0;
  /** 0x21e1, 0x21e2: per channel the level last hit and the music volume it is scaled by. */
  private level = new Uint8Array(8);
  private volumes = new Uint16Array(8);

  constructor(
    private mixer: Mixer,
    private samples: Sample[],
    private fadeCurve: number[],
  ) {}

  /** Function 21 (0x25ea): the drum track of the song set next, or none. */
  setTrack(track: DrumTrack | null): void {
    this.silence();
    this.track = track;
  }

  /** 0x2329 */
  start(volume: number): number {
    this.silence();
    if (!this.track) return 0;
    this.volumes.fill(volume);
    this.at = 0;
    this.state = STATE.READING;
    return 1;
  }

  /** 0x2325, 0x2444 */
  stop(): void {
    this.silence();
  }

  private silence(): void {
    this.state = STATE.OFF;
    for (let c = 0; c < this.level.length; c++) this.mixer.silence(FIRST_DRUM_CHANNEL + c);
  }

  /** 0x2342: plays the hits that are due and returns the steps to wait. */
  step(): number {
    const { stream, channels } = this.track ?? { stream: new Uint8Array(), channels: [] };
    while (this.state !== STATE.OFF) {
      let code = stream[this.at++];
      if (this.state === STATE.READING) {
        if (code & CODE.WAIT) return code & CODE.LONG_WAIT ? ((code & 0x3f) << 8) | stream[this.at++] : (code & 0x3f) << 1;
        if (code & CODE.DELAYED) {
          this.at--;
          this.state = STATE.HIT_PENDING;
          return 1;
        }
      }
      this.state = STATE.READING;
      code &= CODE.HIT_MASK;
      if (code >= CODE.FIRST_END) break;
      const c = code >> 2;
      const channel = channels[c];
      const sample = channel?.sample != null ? this.samples[channel.sample] : null;
      // 0x23a8: the level is taken down even for a channel without a sample.
      this.level[c] = channel?.levels[code & (LEVELS - 1)] ?? 0;
      if (sample) this.mixer.start(FIRST_DRUM_CHANNEL + c, sample, this.scaled(c));
      else this.mixer.silence(FIRST_DRUM_CHANNEL + c);
    }
    this.silence();
    return 0;
  }

  /** 0x2405, called with channel -1: the music volume has changed. */
  setVolume(volume: number): void {
    const scale = volume < FULL_VOLUME ? this.fadeCurve[volume] : volume;
    this.track?.channels.forEach((channel, c) => {
      if (channel.sample == null) return;
      this.volumes[c] = scale;
      this.mixer.setVolume(FIRST_DRUM_CHANNEL + c, this.scaled(c));
    });
  }

  private scaled(c: number): number {
    return (this.level[c] * this.volumes[c]) >> 8;
  }
}
