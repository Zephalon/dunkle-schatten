// What follows the game: port of segment 12d3 of XP01. The pictures are the
// full screens of EXTROS.DAT, shown with their palette faded in and out.
//   f_12d3_0636  the game was played through: the credits scroll over the
//                campaign's banner while a song plays, a click leads on to
//                the closing picture
//   f_12d3_03a7  the game was quit: the closing picture, then the banner

import { blankScreen, fade, type Screen } from "./screens";

/** Resources of EXTROS.DAT: each picture is followed by its palette. */
export const PICTURE = { CLOSING: 0, BANNER: 2 } as const;
const FADE = { SLOW: 4, FAST: 8 } as const;
/** The credits move up a line every 3 hundredths of a second. */
const SCROLL_PERIOD = 3;
const SONG = 4;
const MUSIC_FADE_MS = 2000;
/** Lines of the credits start below the window: 160 lines under its top. */
const FIRST_LINE = 0xa0;
/** f_12d3_010a: what the first character of a line adds to the height; with a height in `TEXT` the rest is shown. */
const ADVANCE: Readonly<Record<string, number>> = { "*": 0x50, "+": 0, "-": 0, ".": 4, "/": 8, c: 0xe, n: 0xf, p: 0x10 };
const DEFAULT_ADVANCE = 0x10;
const TEXT = "cnp";

export type CreditLine = { y: number; kind: string; text: string };

/** The lines that show, with their place in the scroll, and the height of it all. */
export function layoutCredits(lines: readonly string[]): { lines: CreditLine[]; height: number } {
  let y = FIRST_LINE;
  const placed: CreditLine[] = [];
  for (const line of lines) {
    const kind = line[0] ?? "";
    // A line stands at the height reached before it, its own advance comes after.
    if (kind && TEXT.includes(kind)) placed.push({ y, kind, text: line.slice(1) });
    y += kind in ADVANCE ? ADVANCE[kind] : DEFAULT_ADVANCE;
  }
  return { lines: placed, height: y };
}

type Step =
  | { kind: "show"; picture: number }
  | { kind: "fade"; by: number }
  | { kind: "credits" }
  | { kind: "wait" }
  | { kind: "music"; action: "play" | "fade" | "stop" };

const CREDITS: Step[] = [
  { kind: "show", picture: PICTURE.BANNER },
  { kind: "fade", by: FADE.SLOW },
  { kind: "music", action: "play" },
  { kind: "credits" },
  { kind: "music", action: "fade" },
  { kind: "fade", by: -FADE.SLOW },
  { kind: "music", action: "stop" },
  { kind: "show", picture: PICTURE.CLOSING },
  { kind: "fade", by: FADE.FAST },
  { kind: "wait" },
  { kind: "fade", by: -FADE.FAST },
];
const QUIT: Step[] = [
  { kind: "show", picture: PICTURE.CLOSING },
  { kind: "fade", by: FADE.FAST },
  { kind: "wait" },
  { kind: "fade", by: -FADE.FAST },
  { kind: "show", picture: PICTURE.BANNER },
  { kind: "fade", by: FADE.FAST },
  { kind: "wait" },
  { kind: "fade", by: -FADE.FAST },
];

export interface EndingHost {
  playSong(song: number, repeats: number): void;
  fadeOutMusic(ms: number): void;
  stopMusic(): void;
  /** The program would return to DOS now. */
  finished(): void;
}

export class Ending {
  readonly screen: Screen = blankScreen("extros", PICTURE.BANNER);
  private steps: Step[];
  private at = -1;
  /** Game ticks and hundredths of a second spent in the current step. */
  private ticks = 0;
  private clicked = false;

  constructor(
    played: boolean,
    private height: number,
    private host: EndingHost,
    private ticksPerSecond: number,
  ) {
    this.steps = played ? CREDITS : QUIT;
    this.next();
  }

  /** f_12d3_0001: a click or key ends the credits and the wait on a picture. */
  click(): void {
    this.clicked = true;
  }

  tick(dt: number): void {
    const step = this.steps[this.at];
    if (!step) return;
    this.ticks += dt;
    const { screen } = this;
    if (step.kind === "fade") {
      const { brightness, done } = fade(this.ticks, step.by, this.ticksPerSecond);
      screen.brightness = brightness;
      if (done) this.next();
    } else if (step.kind === "credits") {
      screen.scroll = Math.floor((this.ticks * 100) / this.ticksPerSecond / SCROLL_PERIOD) % this.height;
      if (this.clicked) this.next();
    } else if (step.kind === "wait" && this.clicked) this.next();
  }

  /** Steps that take no time are done at once. */
  private next(): void {
    for (;;) {
      const step = this.steps[++this.at];
      this.ticks = 0;
      this.clicked = false;
      if (!step) return this.host.finished();
      // The lines are there with the credits and gone with the click that ends them (the picture is drawn anew).
      this.screen.scroll = step.kind === "credits" ? 0 : null;
      if (step.kind === "show") Object.assign(this.screen, blankScreen("extros", step.picture));
      else if (step.kind === "music") {
        if (step.action === "play") this.host.playSong(SONG, -1);
        else if (step.action === "fade") this.host.fadeOutMusic(MUSIC_FADE_MS);
        else this.host.stopMusic();
      } else return;
    }
  }
}
