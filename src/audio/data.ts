// Shapes of sound/sound.json, written by tools/re/extract_sound.py. A `Range`
// is a byte range of sound/sound.bin.

export type Range = { at: number; length: number };

/** Unsigned 8-bit PCM; `period` is the time of one sample in PIT ticks. */
export type SampleEntry = Range & { period: number };

/** A drum channel plays one sample at one of four loudness levels. `sample` null: the channel is silent. */
export type DrumChannel = { sample: number | null; levels: number[] };

export type SongEntry = {
  /** "PLX" block: event lists for the nine voices of the OPL2. */
  fm: Range;
  drums: { channels: DrumChannel[]; stream: Range };
};

/** Tables of the FM driver ("MUS" in PSMDRV.DAT). */
export type FmTables = {
  /** Start values of the register shadow; 0xff: never written. */
  registers: number[];
  /** Register offset of each voice's modulator and carrier. */
  modulators: number[];
  carriers: number[];
  /** Frequency words (low byte first), addressed by the note byte as a byte offset. */
  notes: number[];
};

export type SoundData = {
  samples: SampleEntry[];
  songs: SongEntry[];
  fm: FmTables;
  /** Loudness of the drums for a music volume of 0..255 during a fade. */
  fadeCurve: number[];
};

export const SOUND_BASE = "/assets/extracted/sound/";

/** Ticks per second of the PC's timer chip: the unit of sample periods and of the music's tempo. */
export const PIT_HZ = 1193182;
