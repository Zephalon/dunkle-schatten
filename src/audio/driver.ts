// The game's sound system as one unit: the FM driver with the OPL2 it writes
// to, the drum track and the sample mixer. Methods are the calls the game
// makes (segment 0590 of XP01); `render` produces the sound.
import { PIT_HZ, type Range, type SoundData } from "./data";
import { Drums } from "./drums";
import { FmPlayer } from "./fm";
import { BLOCK, MIX_RATE, Mixer, type Sample } from "./mixer";
import { OPL_RATE, Opl2 } from "./opl2";

/** f_18fd_044a(0x3c) in the game's main function: loudness of the sounds, of 0x100. */
const SOUND_VOLUME = 0x3c;
/**
 * Assumption: how loud FM and samples are against each other. On the card
 * both go through its analog mixer; the levels here put a full FM voice and a
 * full-scale sample at about the same height.
 */
const GAIN = { FM: 1 / 16384, SAMPLES: 1 / 128, MASTER: 0.6 } as const;

/** The remake's volume controls, each 0..1; all at 1 is the original. */
export type Volumes = { music: number; effects: number; master: number };

export class SoundDriver {
  private volumes: Volumes = { music: 1, effects: 1, master: 1 };
  private opl = new Opl2();
  private mixer = new Mixer();
  private drums: Drums;
  private fm: FmPlayer;
  private samples: Sample[];
  private block = new Uint8Array(BLOCK);
  private blockAt = BLOCK;
  /** PIT ticks since the music's last timer tick. */
  private musicClock = 0;
  /** Position between two samples of each source, in output samples. */
  private fmPhase = 0;
  private fmLast = 0;
  private fmNow = 0;
  private mixPhase = 0;
  private mixNow = 0;

  constructor(
    private data: SoundData,
    private bin: Uint8Array,
  ) {
    this.samples = data.samples.map((s) => ({ data: this.bytes(s), period: s.period }));
    this.drums = new Drums(this.mixer, this.samples, data.fadeCurve);
    this.fm = new FmPlayer(data.fm, this.opl, this.drums);
  }

  private bytes(range: Range): Uint8Array {
    return this.bin.subarray(range.at, range.at + range.length);
  }

  /** f_0590_091c */
  playSample(index: number): void {
    const sample = this.samples[index];
    if (sample) this.mixer.play(sample, SOUND_VOLUME);
  }

  /** f_0590_0948 */
  stopSamples(): void {
    this.mixer.silenceAll();
  }

  private setSong(index: number): boolean {
    const song = this.data.songs[index];
    if (!song) return false;
    this.drums.setTrack({ channels: song.drums.channels, stream: this.bytes(song.drums.stream) });
    this.fm.setSong(this.bytes(song.fm));
    return true;
  }

  /** f_0590_06a9: `repeats` 0xffff plays for ever. */
  playSong(index: number, repeats: number): void {
    if (this.setSong(index)) this.fm.play(repeats);
  }

  /** f_0590_07a5 */
  fadeInSong(index: number, repeats: number, ms: number): void {
    if (this.setSong(index)) this.fm.fadeIn(ms, repeats);
  }

  /** f_0590_08a9 with a positive time. */
  fadeOut(ms: number): void {
    this.fm.fadeOut(ms);
  }

  /** f_0590_08fa */
  stopSong(): void {
    this.fm.stop();
    this.drums.setTrack(null);
  }

  /** Music is the FM voices and the drums, effects are the game's sounds. */
  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    Object.assign(this.mixer.gains, { sounds: volumes.effects, drums: volumes.music });
  }

  /** Fills `out` with mono samples at `rate` per second, about -1..1. */
  render(out: Float32Array, rate: number): void {
    const pitPerSample = PIT_HZ / rate;
    const fmPerSample = OPL_RATE / rate;
    const mixPerSample = MIX_RATE / rate;
    for (let i = 0; i < out.length; i++) {
      if (this.fm.playing) {
        this.musicClock += pitPerSample;
        while (this.fm.playing && this.musicClock >= this.fm.period) {
          this.musicClock -= this.fm.period;
          this.fm.tick();
        }
      } else this.musicClock = 0;
      for (this.fmPhase += fmPerSample; this.fmPhase >= 1; this.fmPhase--) {
        this.fmLast = this.fmNow;
        this.fmNow = this.opl.sample();
      }
      // The card holds each byte until the next one.
      for (this.mixPhase += mixPerSample; this.mixPhase >= 1; this.mixPhase--) {
        if (this.blockAt === BLOCK) {
          this.mixer.mix(this.block);
          this.blockAt = 0;
        }
        this.mixNow = this.block[this.blockAt++] - 0x80;
      }
      const fm = this.fmLast + (this.fmNow - this.fmLast) * this.fmPhase;
      out[i] = (fm * GAIN.FM * this.volumes.music + this.mixNow * GAIN.SAMPLES) * GAIN.MASTER * this.volumes.master;
    }
  }
}
