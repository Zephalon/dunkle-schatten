// What the engine asks of the sound driver, and how the page tells the
// worklet that runs it.
import type { Output } from "../engine/engine";
import type { SoundData } from "./data";
import type { Volumes } from "./driver";

export type SoundCommand = Extract<Output, { kind: "sound" | "silence" | "music" | "musicFade" | "musicStop" }>;

const KINDS: ReadonlySet<string> = new Set<SoundCommand["kind"]>(["sound", "silence", "music", "musicFade", "musicStop"]);
export const isSoundCommand = (output: Output): output is SoundCommand => KINDS.has(output.kind);

export const PROCESSOR = "ds-sound";
export type ToWorklet =
  | { type: "init"; data: SoundData; bin: Uint8Array; volumes: Volumes }
  | { type: "command"; command: SoundCommand }
  | { type: "volumes"; volumes: Volumes };
/** Sent a few times per second: the loudest output sample since the last report. */
export type FromWorklet = { peak: number };
