// Speech and dialog playback on the game clock. Port of the foreground channel
// of the state machine in code segment 0cfd: f_0cfd_0754 (next page),
// f_0cfd_09e9 (next segment or choice), f_0cfd_11ec (clock), f_0cfd_0fd9
// (click), f_0cfd_0efe (option picked). See tools/docs/re/PROGRAMM.md, "Schrift und Sprechtext".
//
// The second (background) channel started by f_0cfd_194b/19a4 is Engine.playBackground.

import type { DialogSegment, Token } from "./data";

/** First argument of the dialog callback (DS:0x1e32), in the original's numbering. */
export const DIALOG_EVENT = {
  /** arg: bit mask of the speakers taking part. */
  START: 0,
  /** A segment begins, spoken by Karsten. */
  KARSTEN: 1,
  /** A segment begins, arg: speaker slot. */
  OTHER: 2,
  CHOICE: 3,
  END: 5,
  /** Sent by the original when a dialog is cut off. */
  ABORT: 6,
  /** `0x03 nn` in the text, arg: nn. */
  CODE: 7,
  /** Before and after the control codes of a page are read, arg: speaker slot or -1 for a choice. */
  PAGE_BEGIN: 8,
  PAGE_READY: 9,
  /** Held-back text is shown again. */
  TEXT_BACK: 10,
} as const;

/** `slot`: 0 Karsten, 1..9 the room's figures. `ticks`: display time the page started with. */
export type Speech = { text: string; slot: number; ticks: number };
export type TextTiming = { min: number; perChar: number; per32: number; max: number };

export type DialogHost = {
  timing: TextTiming;
  event(type: number, arg: number): void;
  /** Text argument n (far pointers from DS:0x1689), put where a text has `0x02 n`. */
  argument(n: number): string;
  /** A page appears on screen. */
  shown(speech: Speech): void;
  /** Comfort switch of the original (DS:0x1edc bit 4): a click ends a page at once. */
  instantSkip(): boolean;
  /** Spiel+: whether an answer it has added is on offer now, and a segment of its own was spoken. Not in the original. */
  offers?(segment: DialogSegment): boolean;
  spoken?(segment: DialogSegment): void;
};

const STATE = { IDLE: 0, MONOLOGUE: 3, DIALOG: 4, CHOICE: 5 } as const;
type State = (typeof STATE)[keyof typeof STATE];

const SPEAKER_MASK = 0xf;
const KARSTEN = 1;
/** Header word of an option that disappears once it was picked, until the dialog starts again. */
const ONCE_ONLY = 0x1ff0;
/** A click leaves a page this many ticks. */
const CLICK_REST = 40;
/** Timer of a held page that has run out (text code 1): it stays until an animation releases it. */
const HELD_TICKS = 0x7fff;
const QUEUE_SIZE = 16;
/** Display time is scaled in eighths by the speed codes. */
const SPEED_UNIT = 8;
/** Arguments of `0x03` handled by the text system itself (jump table at 0cfd:029a). */
const CODE = { HOLD: 1, NO_SKIP: 2, SLOWER: 3, FASTER: 4, WAIT_CLICK: 5, LAST_INTERNAL: 5 } as const;

/** Pages of a stream. An empty page before further ones is a pause. */
function splitPages(stream: Token[]): Token[][] {
  const pages: Token[][] = [[]];
  for (const token of stream) {
    if ("page" in token) pages.push([]);
    else pages[pages.length - 1].push(token);
  }
  return pages;
}


export class DialogPlayer {
  /** Page on screen, null during pauses and choices. */
  speech: Speech | null = null;
  /** Texts of an open choice. */
  options: string[] | null = null;
  /** Text is kept back, e.g. while an animation plays (f_0cfd_1a2e / f_0cfd_1a3f). The clock of the page stands still. */
  hidden = false;
  /** What the mouse pointer shows while this channel speaks (f_0cfd_06af): Karsten talks, or listens. */
  pointer: "talk" | "listen" | null = null;

  private state: State = STATE.IDLE;
  /** DS:0x1d9e */
  private timer = 0;
  private waitClick = false;
  private noSkip = false;
  /** Channel flag 0x100, set by text code 1. */
  private hold = false;
  private slot = 0;
  private pages: Token[][] = [];
  private segments: DialogSegment[] = [];
  /** Segment to play next (DS:0x1de4). */
  private at: number | undefined;
  /** Branch list of the segment played last (DS:0x1e36). */
  private branches: number[] = [];
  /** Options on offer (DS:0x1ce8). */
  private open: number[] = [];
  private readonly used = new Set<number>();
  /** Dialogs waiting for the running one to end (DS:0x1cf2..0x1d16). */
  private readonly queue: DialogSegment[][] = [];
  /** Changes whenever something new starts, so a callback that starts a dialog is noticed. */
  private run = 0;

  constructor(private readonly host: DialogHost) {}

  /** f_13a7_0023: the text of a page with its arguments filled in. */
  private textOf(tokens: Token[]): string {
    return tokens.map((t) => ("text" in t ? t.text : "op" in t && t.op === 2 ? this.host.argument(t.arg) : "")).join("");
  }

  get active(): boolean {
    return this.state !== STATE.IDLE;
  }

  get waitingForClick(): boolean {
    return this.waitClick;
  }

  /** f_0cfd_06df */
  reset(): void {
    this.run++;
    this.state = STATE.IDLE;
    this.pointer = null;
    this.speech = null;
    this.options = null;
    this.hidden = false;
    this.timer = 0;
    this.waitClick = this.noSkip = this.hold = false;
    this.pages = [];
    this.at = undefined;
  }

  /** f_0cfd_172f: starts a dialog block at once and replaces whatever is running or waiting. */
  start(segments: DialogSegment[]): void {
    this.queue.length = 0;
    if (this.load(segments)) this.nextSegment();
  }

  /**
   * f_0cfd_1781: starts a dialog block unless a dialog is running; then it
   * waits for that one to end. The original holds 16 of them.
   */
  enqueue(segments: DialogSegment[]): void {
    if (this.state !== STATE.DIALOG && this.state !== STATE.CHOICE) {
      if (this.load(segments)) this.nextSegment();
    } else if (this.queue.length < QUEUE_SIZE) this.queue.push(segments);
  }

  /** f_0cfd_059e: makes a block the current dialog. False if the callback started something else. */
  private load(segments: DialogSegment[]): boolean {
    this.reset();
    const run = this.run;
    this.segments = segments;
    this.used.clear();
    this.branches = [];
    this.at = 0;
    this.state = STATE.DIALOG;
    const speakers = segments.reduce((mask, s) => (s.kind & SPEAKER_MASK ? mask | (1 << ((s.kind & SPEAKER_MASK) - 1)) : mask), 0);
    this.host.event(DIALOG_EVENT.START, speakers);
    return run === this.run;
  }

  /** f_0cfd_18c2: Karsten says a text that is not part of a dialog block. */
  say(stream: Token[], slot = 0): void {
    this.reset();
    const run = this.run;
    this.state = STATE.MONOLOGUE;
    this.pointer = "talk";
    this.slot = slot;
    this.pages = splitPages(stream);
    if (!this.showPage() && run === this.run) this.reset();
  }

  /** f_0cfd_11ec */
  tick(dt: number): void {
    if (this.state === STATE.IDLE || this.state === STATE.CHOICE) return;
    if ((this.hidden || this.waitClick) && this.timer >= 1) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.hold && this.state === STATE.DIALOG) {
      this.timer = HELD_TICKS;
      return;
    }
    const run = this.run;
    this.speech = null;
    if (this.showPage() || run !== this.run) return;
    if (this.state === STATE.MONOLOGUE) return this.reset();
    if (this.nextSegment() || run !== this.run) return;
    this.reset();
    const ended = this.run;
    this.host.event(DIALOG_EVENT.END, 0);
    // A waiting dialog becomes the current one; its first page comes with the next pass of the clock.
    const next = this.queue.shift();
    if (next && ended === this.run) this.load(next);
  }

  /** f_0cfd_0fd9: a click while somebody speaks. Returns whether the click was used up. */
  click(): boolean {
    if (this.state !== STATE.MONOLOGUE && this.state !== STATE.DIALOG) return false;
    if (this.waitClick) {
      this.waitClick = false;
      this.timer = 0;
    } else if (!this.hidden && !this.noSkip && !this.hold) {
      this.timer = this.host.instantSkip() ? 0 : Math.min(this.timer, CLICK_REST);
    }
    return true;
  }

  /** f_0cfd_1ba2: an animation lets a held page go on. */
  release(): void {
    if (!this.hold) return;
    this.hold = false;
    this.timer = 0;
  }

  /** f_0cfd_0efe: Karsten says the picked option, then the dialog goes on behind it. */
  choose(option: number): void {
    const index = this.open[option];
    if (this.state !== STATE.CHOICE || index === undefined) return;
    this.options = null;
    this.pointer = "talk";
    this.state = STATE.DIALOG;
    this.at = index;
    if (!this.speak(index, KARSTEN)) this.nextSegment();
  }

  /** f_0cfd_1a3f */
  showText(): void {
    if (!this.hidden) return;
    this.hidden = false;
    this.host.event(DIALOG_EVENT.TEXT_BACK, this.slot);
  }

  /**
   * f_0cfd_0754: shows the next page of the current stream. A page without
   * text still sends its codes, then ends the stream.
   */
  private showPage(): boolean {
    const page = this.pages.shift();
    if (!page) return false;
    const { timing } = this.host;
    if (page.length === 0) {
      if (this.pages.length === 0) return false;
      this.timer = timing.min;
      return true;
    }
    const run = this.run;
    this.waitClick = this.noSkip = this.hold = false;
    this.host.event(DIALOG_EVENT.PAGE_BEGIN, this.slot);
    let speed = 0;
    for (const token of page) {
      if (run !== this.run) return true;
      if (!("op" in token) || token.op !== 3) continue;
      if (token.arg === CODE.SLOWER) speed++;
      else if (token.arg === CODE.FASTER) speed--;
      else if (token.arg === CODE.WAIT_CLICK) this.waitClick = true;
      else if (token.arg === CODE.NO_SKIP) this.noSkip = true;
      else if (token.arg === CODE.HOLD) this.hold = true;
      else if (token.arg > CODE.LAST_INTERNAL) this.host.event(DIALOG_EVENT.CODE, token.arg);
    }
    if (run !== this.run) return true;
    this.host.event(DIALOG_EVENT.PAGE_READY, this.slot);
    if (run !== this.run) return true;
    const text = this.textOf(page);
    if (!text) {
      this.pages = [];
      return false;
    }
    const n = Math.min(text.length, timing.max);
    const plain = timing.min + timing.perChar * n + ((timing.per32 * n) >> 5);
    const scaled = speed < -(SPEED_UNIT - 1) ? timing.min : (plain * (speed + SPEED_UNIT)) >> 3;
    const ticks = Math.max(timing.min, Math.min(timing.max, scaled));
    this.timer = ticks;
    this.speech = { text, slot: this.slot, ticks };
    this.host.shown(this.speech);
    return true;
  }

  /** Starts a segment's text. Returns whether a page came up. */
  private speak(index: number, speaker: number): boolean {
    const segment = this.segments[index];
    if (segment.kind === ONCE_ONLY) this.used.add(index);
    this.host.spoken?.(segment);
    const run = this.run;
    this.slot = speaker - 1;
    this.pages = splitPages(segment.stream);
    const shown = this.showPage();
    if (run !== this.run) return true;
    if (shown) this.pointer = speaker === KARSTEN ? "talk" : "listen";
    if (shown) this.host.event(speaker === KARSTEN ? DIALOG_EVENT.KARSTEN : DIALOG_EVENT.OTHER, this.slot);
    if (run !== this.run) return true;
    this.branches = segment.next;
    this.at = segment.next[0];
    return shown;
  }

  /**
   * f_0cfd_09e9: plays segments until one shows a page. Reaching an option
   * offers the open options of the last branch list; a single one is spoken
   * without asking.
   */
  private nextSegment(): boolean {
    const run = this.run;
    for (let guard = 0; guard < this.segments.length + 1; guard++) {
      if (this.at === undefined || !this.segments[this.at]) return false;
      let index = this.at;
      let speaker = this.segments[index].kind & SPEAKER_MASK;
      if (speaker === 0) {
        this.open = this.branches.filter((n) => this.segments[n] && !this.used.has(n) && this.host.offers?.(this.segments[n]) !== false);
        if (this.open.length === 0) return false;
        if (this.open.length > 1) return this.offer();
        index = this.open[0];
        speaker = KARSTEN;
      }
      if (this.speak(index, speaker) || run !== this.run) return true;
    }
    return false;
  }

  private offer(): boolean {
    this.host.event(DIALOG_EVENT.PAGE_BEGIN, -1);
    this.options = this.open.map((n) => this.textOf(splitPages(this.segments[n].stream)[0]));
    this.state = STATE.CHOICE;
    this.host.event(DIALOG_EVENT.PAGE_READY, -1);
    this.host.event(DIALOG_EVENT.CHOICE, 0);
    return true;
  }
}
