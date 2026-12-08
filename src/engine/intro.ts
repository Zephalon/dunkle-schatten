// The intro: port of f_0323_08f5 of XP00.EXE, the program that runs before
// the game. Pictures are resources of INTROS.DAT, each followed by its palette.
//   f_0323_04d0  two logos; a click skips what is left of them. The first
//                stays 1.5 s, the second is animated (f_03b5_0003): it
//                slides in from the right stretched and dim, takes its
//                shape and full brightness, stays a second and fades
//   f_0323_0555  the title with its song and the start menu
//   f_0323_013e  for a new game: Karsten's portrait and six pages of text
// Not ported: the plain second logo the program shows with /FXOFF.
import { FULL, blankScreen, fade, framesIn, type Screen } from "./screens";

const PICTURE = { LOGO_1: 4, TITLE: 8, PORTRAIT: 10 } as const;
/**
 * The animated logo. It comes in from the right edge two columns per
 * hundredth of a second at brightness `DIM`, then takes a new frame every
 * four hundredths, each `PER_FRAME` brighter; from there the brightness
 * rises by `RISE` per picture frame to full, stays `HOLD` hundredths and
 * falls by `FALL` per picture frame.
 */
const LOGO = { FROM: 320, SPEED: 2, DIM: 0x70, FRAME_TIME: 4, PER_FRAME: 4, RISE: 4, HOLD: 100, FALL: 2 } as const;
const LOGO_PHASE = { SLIDE: 0, SHAPE: 1, RISE: 2, HOLD: 3, FALL: 4 } as const;
const FADE = 4;
/** Hundredths of a second a logo stays. */
const LOGO_TIME = 150;
const SONG = 0;
const MUSIC_FADE_MS = 2000;
/** Entries of the start menu, as f_0323_0555 returns them. */
export const START = { NEW: 1, CONTINUE: 2, QUIT: 3 } as const;

type Step =
  | { kind: "show"; picture: number }
  | { kind: "fade"; by: number; skippable?: true }
  | { kind: "hold"; hundredths: number }
  | { kind: "logo" }
  | { kind: "menu" }
  | { kind: "pages" }
  | { kind: "music"; action: "play" | "fade" | "stop" };

const logo = (picture: number): Step[] => [
  { kind: "show", picture },
  { kind: "fade", by: FADE, skippable: true },
  { kind: "hold", hundredths: LOGO_TIME },
  { kind: "fade", by: -FADE, skippable: true },
];
const LOGOS: Step[] = [...logo(PICTURE.LOGO_1), { kind: "logo" }];
const TITLE: Step[] = [
  { kind: "show", picture: PICTURE.TITLE },
  { kind: "music", action: "play" },
  { kind: "fade", by: FADE },
  { kind: "menu" },
  { kind: "music", action: "fade" },
  { kind: "fade", by: -FADE },
  { kind: "music", action: "stop" },
];
const STORY: Step[] = [{ kind: "show", picture: PICTURE.PORTRAIT }, { kind: "fade", by: FADE }, { kind: "pages" }, { kind: "fade", by: -FADE }];

export interface IntroHost {
  playSong(song: number, repeats: number): void;
  fadeOutMusic(ms: number): void;
  stopMusic(): void;
  /** The intro is over; `choice` is one of START. */
  finished(choice: number): void;
}

export class Intro {
  readonly screen: Screen = blankScreen("intros", PICTURE.LOGO_1);
  private steps: Step[] = [...LOGOS, ...TITLE];
  private at = -1;
  private ticks = 0;
  private clicked = false;
  private choice = 0;
  private logoPhase: number = LOGO_PHASE.SLIDE;

  constructor(
    /** "Altes Spiel fortsetzen" can only be picked if there is a saved game. */
    private hasSavedGame: boolean,
    private pages: number,
    private logo: { frames: number; x: number },
    private host: IntroHost,
    private ticksPerSecond: number,
  ) {
    this.next();
  }

  /** The start menu is up and takes clicks on its entries. */
  get choosing(): boolean {
    return this.steps[this.at]?.kind === "menu";
  }

  /** A click or key anywhere: skips the logos, turns the pages. */
  click(): void {
    this.clicked = true;
  }

  /** A click on an entry of the start menu (0..2). */
  choose(item: number): void {
    if (!this.choosing || item < 0 || item > 2 || this.screen.menu?.disabled.includes(item)) return;
    this.choice = item + 1;
    if (this.choice === START.NEW) this.steps.push(...STORY);
    this.next();
  }

  tick(dt: number): void {
    const step = this.steps[this.at];
    if (!step) return;
    this.ticks += dt;
    const { screen } = this;
    if (step.kind === "fade") {
      const { brightness, done } = fade(this.ticks, step.by, this.ticksPerSecond);
      screen.brightness = brightness;
      // f_0323_000c: a click during the logos cuts the fade short and what follows of the logos.
      if (step.skippable && this.clicked) this.skipLogos();
      else if (done) this.next();
    } else if (step.kind === "hold") {
      if (this.clicked) this.skipLogos();
      else if ((this.ticks * 100) / this.ticksPerSecond >= step.hundredths) this.next();
    } else if (step.kind === "logo") {
      if (this.clicked) this.skipLogos();
      else this.animateLogo();
    } else if (step.kind === "pages" && this.clicked) {
      this.clicked = false;
      if (screen.page !== null && screen.page + 1 < this.pages) screen.page++;
      else this.next();
    }
  }

  /** f_03b5_0003: one pass of the phase the logo is in; a phase that is over hands on to the next. */
  private animateLogo(): void {
    const { screen } = this;
    const state = screen.logo;
    if (!state) return;
    const hundredths = Math.floor((this.ticks * 100) / this.ticksPerSecond);
    const frames = framesIn(this.ticks, this.ticksPerSecond);
    const shaped = LOGO.DIM + LOGO.PER_FRAME * this.logo.frames;
    let over = false;
    switch (this.logoPhase) {
      case LOGO_PHASE.SLIDE:
        screen.brightness = LOGO.DIM;
        state.x = Math.max(this.logo.x, LOGO.FROM - LOGO.SPEED * hundredths);
        over = state.x === this.logo.x;
        break;
      case LOGO_PHASE.SHAPE:
        state.frame = Math.min(this.logo.frames - 1, Math.floor(hundredths / LOGO.FRAME_TIME));
        screen.brightness = LOGO.DIM + LOGO.PER_FRAME * state.frame;
        over = state.frame === this.logo.frames - 1;
        break;
      case LOGO_PHASE.RISE:
        screen.brightness = Math.min(FULL, shaped + LOGO.RISE * frames);
        over = screen.brightness === FULL;
        break;
      case LOGO_PHASE.HOLD:
        over = hundredths >= LOGO.HOLD;
        break;
      default:
        screen.brightness = Math.max(0, FULL - LOGO.FALL * frames);
        if (screen.brightness === 0) return this.next();
    }
    if (!over) return;
    this.logoPhase++;
    this.ticks = 0;
  }

  private skipLogos(): void {
    this.at = LOGOS.length - 1;
    this.next();
  }

  /** Steps that take no time are done at once. */
  private next(): void {
    for (;;) {
      const step = this.steps[++this.at];
      this.ticks = 0;
      this.clicked = false;
      if (!step) return this.host.finished(this.choice);
      this.screen.menu = step.kind === "menu" ? { disabled: this.hasSavedGame ? [] : [START.CONTINUE - 1] } : null;
      this.screen.page = step.kind === "pages" ? 0 : null;
      this.screen.logo = step.kind === "logo" ? { x: LOGO.FROM, frame: 0 } : null;
      if (step.kind === "logo") this.screen.brightness = LOGO.DIM;
      if (step.kind === "show") Object.assign(this.screen, blankScreen("intros", step.picture));
      else if (step.kind === "music") {
        if (step.action === "play") this.host.playSong(SONG, -1);
        else if (step.action === "fade") this.host.fadeOutMusic(MUSIC_FADE_MS);
        else this.host.stopMusic();
      } else return;
    }
  }
}
