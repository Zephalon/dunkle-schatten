// Runs the sound driver on the browser's audio thread, as the original ran
// in the card's and the timer's interrupts beside the game.
import { PROCESSOR, type FromWorklet, type SoundCommand, type ToWorklet } from "./commands";
import { SoundDriver } from "./driver";

// The worklet scope is not part of TypeScript's DOM types.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

const REPORTS_PER_SECOND = 4;

class SoundProcessor extends AudioWorkletProcessor {
  private driver: SoundDriver | null = null;
  private peak = 0;
  private sinceReport = 0;

  constructor() {
    super();
    this.port.onmessage = ({ data: message }: MessageEvent<ToWorklet>) => {
      if (message.type === "init") this.driver = new SoundDriver(message.data, message.bin);
      if (message.type === "command") {
        if (this.driver) this.run(this.driver, message.command);
      } else this.driver?.setVolumes(message.volumes);
    };
  }

  private run(driver: SoundDriver, command: SoundCommand): void {
    switch (command.kind) {
      case "sound":
        return driver.playSample(command.sample);
      case "silence":
        return driver.stopSamples();
      case "music":
        return command.fadeMs ? driver.fadeInSong(command.song, command.repeats, command.fadeMs) : driver.playSong(command.song, command.repeats);
      case "musicFade":
        return driver.fadeOut(command.ms);
      case "musicStop":
        return driver.stopSong();
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0]?.[0];
    if (!out || !this.driver) return true;
    this.driver.render(out, sampleRate);
    for (const value of out) this.peak = Math.max(this.peak, Math.abs(value));
    this.sinceReport += out.length;
    if (this.sinceReport >= sampleRate / REPORTS_PER_SECOND) {
      this.port.postMessage({ peak: this.peak } satisfies FromWorklet);
      this.peak = this.sinceReport = 0;
    }
    return true;
  }
}

registerProcessor(PROCESSOR, SoundProcessor);
