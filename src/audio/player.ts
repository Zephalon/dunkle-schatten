// The page's side of the sound: starts the audio output once the browser
// allows it and passes the engine's sound calls on to the worklet.
import type { Output } from "../engine/engine";
import { PROCESSOR, isSoundCommand, type FromWorklet, type SoundCommand, type ToWorklet } from "./commands";
import { SOUND_BASE, type SoundData } from "./data";
import type { Volumes } from "./driver";
import workletUrl from "./worklet.ts?worker&url";

type Music = Extract<SoundCommand, { kind: "music" }>;

export class SoundPlayer {
  status: "waiting" | "starting" | "running" | "failed" = "waiting";
  /** Loudest output sample the worklet last reported, 0..1 (for tests). */
  peak = 0;
  private context: AudioContext | null = null;
  private port: MessagePort | null = null;
  /** The song that should be heard: asked for again when the sound comes up late. */
  private song: Music | null = null;

  /** `volumes`: the remake's controls, kept for a sound that comes up late. */
  constructor(
    private on: boolean,
    private volumes: Volumes,
  ) {}

  /** Takes the sound calls out of what the engine reported. */
  handle(outputs: Output[]): void {
    for (const command of outputs.filter(isSoundCommand)) {
      if (command.kind === "music") this.song = command;
      else if (command.kind === "musicStop") this.song = null;
      // A sound that could not be heard is not played later.
      if (command.kind === "sound" && this.context?.state !== "running") continue;
      this.send({ type: "command", command });
    }
  }

  /** Browsers let a page make sound only after a click or key press: call this from one, or after one. */
  unlock(): void {
    if (this.on && this.status === "waiting" && navigator.userActivation?.hasBeenActive !== false) void this.start();
  }

  /** The switch of the frame. */
  setOn(on: boolean): void {
    this.on = on;
    this.unlock();
    if (on) void this.context?.resume();
    else void this.context?.suspend();
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.send({ type: "volumes", volumes });
  }

  private send(message: ToWorklet): void {
    this.port?.postMessage(message);
  }

  private async start(): Promise<void> {
    this.status = "starting";
    try {
      const context = new AudioContext();
      this.context = context;
      const [data, bin] = await Promise.all([
        fetch(SOUND_BASE + "sound.json").then((r) => r.json() as Promise<SoundData>),
        fetch(SOUND_BASE + "sound.bin").then(async (r) => new Uint8Array(await r.arrayBuffer())),
        context.audioWorklet.addModule(workletUrl),
      ]);
      const node = new AudioWorkletNode(context, PROCESSOR, { numberOfInputs: 0, outputChannelCount: [1] });
      node.port.onmessage = ({ data: report }: MessageEvent<FromWorklet>) => (this.peak = report.peak);
      node.connect(context.destination);
      this.port = node.port;
      this.send({ type: "init", data, bin, volumes: this.volumes });
      if (this.song) this.send({ type: "command", command: { ...this.song, fadeMs: 0 } });
      if (!this.on) await context.suspend();
      this.status = "running";
    } catch (error) {
      this.status = "failed";
      console.error("sound could not be started", error);
    }
  }
}
