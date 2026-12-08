// The sentence the player builds with pointer and panel: verb, object and for
// some verbs a second object. Port of the input state machine in code segment
// 0eb9: f_0eb9_0a0d (pointing), f_0eb9_14c1 (verb buttons), f_0eb9_0c58
// (click on a thing), f_0eb9_087f (Karsten has arrived), f_0eb9_0965 (every
// pass of the main loop) and f_0eb9_0654 (completion).
// See tools/docs/re/PROGRAMM.md, "Panel, Inventar, Eingabe".

/** Handler phases, the bit a handler's `phases` mask is tested with (f_13d0_0141). */
export const PHASE = { HOVER: 1, PICK: 2, EXECUTE: 4, PICK_SECOND: 0x10, EXECUTE_SECOND: 0x20, UNREACHABLE: 0x80 } as const;

/** DS:0x288f */
export const STATE = {
  IDLE: 0,
  /** The pointer rests on a verb button. */
  VERB_SHOWN: 1,
  /** A verb is picked, the object is wanted. */
  VERB: 2,
  SECOND_OBJECT: 3,
  /** Karsten walks to the object: without a picked verb, with one, to the second object. */
  WALK: 4,
  WALK_VERB: 5,
  WALK_SECOND: 6,
  RAN: 7,
  WAIT: 8,
} as const;

/** DS:0x2899: what pointing at the current thing came to. */
export const POINTED = { NONE: 0, NOTHING_TO_DO: 1, DEFAULT_VERB: 2, READY: 3, VERB_CHANGED: 4, HELD: 5 } as const;

/** Handler results the state machine reads. Other values end the sentence. */
const RESULT = { NOTHING: 2, VERB_CHANGED: 5, SECOND_OBJECT: 6, HOLD: 7, WAIT_FIRST: 8, WAIT_LAST: 12 } as const;
/** DS:0x289b: what a handler's wait code 8..12 waits for. Code 8 is ended only by the player. */
const WAIT = { DIALOG: 0x10, TIMER: 0x20, PLAYER: 0x40, ARRIVAL: 0x80, ANIMATION: 0x100 } as const;
const WAIT_BY_RESULT = [WAIT.PLAYER, WAIT.ARRIVAL, WAIT.DIALOG, WAIT.TIMER, WAIT.ANIMATION];
const ENDS_BY_ITSELF = WAIT.DIALOG | WAIT.TIMER | WAIT.ARRIVAL | WAIT.ANIMATION;

const VERB_USE_WITH = 5;
const VERB_OPTIONS = 6;
const VERB_GIVE = 9;
/** Argument of a completion: 0 the wait is over, 1 and 2 the player did something else meanwhile. */
export const INTERRUPTED = { NO: 0, BY_CLICK: 1, WHILE_WAITING: 2 } as const;

export type SentenceHost = {
  /** f_13d0_009c: runs the handlers of a phase, returns the first result that is not 0. */
  dispatch(phase: number): number;
  /** The same search without calling: is there a handler for this phase? */
  handles(phase: number): boolean;
  /** Class of an item or hotspot, null if there is no such thing in the room or inventory. */
  classOf(id: number): number | null;
  /** f_0eb9_0698: sends Karsten to a thing. False if he does not have to walk. */
  walkTo(id: number): boolean;
  /** Karsten stands on a waypoint (DS:0x16bb != -1). */
  standing(): boolean;
  /** He has reached what he was sent to, or was not sent anywhere (DS:0x289f). */
  arrived(): boolean;
  talking(): boolean;
  animationAwaited(): boolean;
  /** f_0eb9_0654: runs the completion a handler left, if any. False while it wants to be called again. */
  complete(interrupted: number): boolean;
};

export class Sentence {
  /** DS:0x288d */
  verb = 0;
  state: number = STATE.IDLE;
  /** First object and its class (DS:0x2891, 0x2893). */
  object = 0;
  objectClass = 0;
  /** Second object of "Benutze ... mit" and "Gib ... an" (DS:0x2895, 0x2897). */
  second = 0;
  secondClass = 0;
  pointed: number = POINTED.NONE;
  /** Verb to return to when a handler replaced it for the thing pointed at (DS:0x289d). */
  private savedVerb = 0;
  private waits = 0;

  constructor(private readonly host: SentenceHost) {}

  /** Not in the original, for the remake's shell: the verb whose button was clicked and still holds, 0 for none. */
  get chosenVerb(): number {
    return this.state >= STATE.VERB ? this.savedVerb : 0;
  }

  /** True from the click on until the action and what it waits for are over. */
  get acting(): boolean {
    return this.state >= STATE.WALK;
  }

  /** f_0eb9_003f */
  reset(): void {
    this.state = STATE.IDLE;
    this.pointed = POINTED.NONE;
    this.waits = 0;
    this.verb = this.savedVerb = 0;
    this.object = this.objectClass = this.second = this.secondClass = 0;
  }

  /** f_0eb9_0a0d: the pointer is on a hotspot or item. */
  point(id: number): void {
    const cls = this.host.classOf(id);
    if (cls === null) return;
    const outcome = (result: number): number =>
      result === RESULT.NOTHING ? POINTED.NOTHING_TO_DO
      : result === RESULT.VERB_CHANGED ? POINTED.VERB_CHANGED
      : result === RESULT.HOLD ? POINTED.HELD
      : POINTED.READY;
    if (this.state === STATE.IDLE) {
      if (this.object === id) return;
      this.object = id;
      this.objectClass = cls;
      const result = this.host.dispatch(PHASE.HOVER);
      this.pointed = result === -1 || result === RESULT.NOTHING ? POINTED.NOTHING_TO_DO : POINTED.DEFAULT_VERB;
      if (this.pointed === POINTED.NOTHING_TO_DO) this.objectClass = 0;
    } else if (this.state === STATE.VERB) {
      if (this.pointed === POINTED.VERB_CHANGED && this.object !== id) this.restoreVerb();
      if (this.object === id) return;
      this.savedVerb = this.verb;
      this.object = id;
      this.objectClass = cls;
      this.pointed = outcome(this.host.dispatch(PHASE.PICK));
      if (this.pointed === POINTED.NOTHING_TO_DO) this.objectClass = 0;
    } else if (this.state === STATE.SECOND_OBJECT) {
      if (this.object === id && this.second !== id) {
        // An object cannot be used with itself.
        this.pointed = POINTED.NOTHING_TO_DO;
        this.second = id;
        this.secondClass = 0;
      }
      if ((this.pointed === POINTED.VERB_CHANGED || this.pointed === POINTED.HELD) && this.second !== id) this.restoreVerb();
      if (this.second === id) return;
      this.savedVerb = this.verb;
      this.second = id;
      this.secondClass = cls;
      this.pointed = outcome(this.host.dispatch(PHASE.PICK_SECOND));
      if (this.pointed === POINTED.NOTHING_TO_DO) this.secondClass = 0;
    }
  }

  /** Part of f_0eb9_0fce: the pointer is on nothing. */
  pointAtNothing(): void {
    if (this.state < STATE.VERB) this.reset();
    if (this.pointed === POINTED.VERB_CHANGED) this.restoreVerb();
    if (this.state === STATE.IDLE || this.state === STATE.VERB) this.object = this.objectClass = 0;
    else if (this.state === STATE.SECOND_OBJECT) this.second = this.secondClass = 0;
  }

  /** Part of f_0eb9_0fce: the pointer is on a verb button of the panel. */
  pointAtVerb(verb: number): void {
    if (this.verb === verb || this.state >= STATE.VERB) return;
    this.reset();
    this.verb = verb;
    this.state = STATE.VERB_SHOWN;
  }

  /** End of f_0eb9_0fce: click on a verb button. */
  clickVerb(verb: number): void {
    switch (this.state) {
      case STATE.WALK:
      case STATE.WALK_VERB:
      case STATE.WALK_SECOND:
      case STATE.WAIT:
        if (this.finish(this.state === STATE.WAIT ? INTERRUPTED.WHILE_WAITING : INTERRUPTED.BY_CLICK)) {
          this.state = STATE.VERB_SHOWN;
          this.verb = this.savedVerb = verb;
        }
        return;
      case STATE.RAN:
        return;
      case STATE.VERB:
        if (this.verb === verb) {
          // The same button again lays the verb down.
          this.state = STATE.VERB_SHOWN;
          this.object = this.objectClass = 0;
          this.pointed = POINTED.NONE;
          return;
        }
        break;
      default:
        this.state = STATE.VERB;
    }
    this.object = this.objectClass = 0;
    this.pointed = POINTED.NONE;
    this.verb = this.savedVerb = verb;
    if (verb === VERB_OPTIONS) {
      // No object: the verb runs at once.
      this.pointed = POINTED.READY;
      this.state = STATE.WALK_VERB;
    }
  }

  /**
   * Key Esc in f_0eb9_0fce: what is under way is broken off, if it lets
   * itself (f_0eb9_0654), and the options menu verb runs.
   */
  escape(): void {
    if (this.state > STATE.SECOND_OBJECT ? !this.finish(INTERRUPTED.BY_CLICK) : false) return;
    this.reset();
    this.clickVerb(VERB_OPTIONS);
  }

  /** f_0eb9_0c58: click on a hotspot or item. */
  click(id: number): void {
    if (this.acting) {
      if (this.state === STATE.WALK && id === this.object) this.state = STATE.IDLE;
      else if (this.state === STATE.WALK_VERB && id === this.object) this.state = STATE.VERB;
      else if (this.state === STATE.WALK_SECOND && id === this.second) this.state = STATE.SECOND_OBJECT;
      else if (this.state !== STATE.WAIT) {
        if (this.finish(this.state === STATE.RAN ? INTERRUPTED.WHILE_WAITING : INTERRUPTED.BY_CLICK)) this.point(id);
      }
      return;
    }
    this.point(id);
    if (this.host.classOf(id) === null || this.pointed < POINTED.DEFAULT_VERB) return;
    let target: number;
    if (this.state === STATE.IDLE || this.state === STATE.VERB) {
      if (!this.wantSecond()) this.setOut();
      target = this.object;
    } else if (this.state === STATE.SECOND_OBJECT) {
      this.setOut();
      target = this.second;
    } else return;
    if (!this.host.walkTo(target)) this.arrive();
  }

  /** f_0eb9_0965: one pass of the main loop. */
  tick(): void {
    if (this.state === STATE.RAN) this.state = STATE.WAIT;
    else if (this.state === STATE.WAIT) {
      const { host, waits } = this;
      const over =
        ((waits & WAIT.DIALOG) !== 0 && !host.talking()) ||
        ((waits & WAIT.ANIMATION) !== 0 && !host.animationAwaited()) ||
        ((waits & WAIT.ARRIVAL) !== 0 && host.standing()) ||
        // WAIT.TIMER counts on DS:0x37af, which nothing ported sets yet.
        (waits & WAIT.TIMER) !== 0 ||
        (waits & (ENDS_BY_ITSELF | WAIT.PLAYER)) === 0;
      if (over) this.finish(INTERRUPTED.NO);
    } else if (this.acting && this.host.standing() && !this.host.talking()) this.arrive();
  }

  /**
   * f_1586_05e1: the game itself picks an object for Karsten, e.g. an exit he
   * is sent through. The completion the caller leaves runs once nobody talks.
   */
  send(object: number, objectClass: number): void {
    this.waits = WAIT.DIALOG;
    this.object = object;
    this.objectClass = objectClass;
    if (this.state < STATE.RAN) this.state = STATE.RAN;
  }

  /** Part of f_1586_059f: Karsten is on his way to the object, to do `verb` there. */
  walkWith(verb: number): void {
    this.verb = this.savedVerb = verb;
    this.state = STATE.WALK;
  }

  /** A completion asks to be called again after another wait (as f_1586_0000 does for the walk through an exit). */
  waitForArrival(): void {
    this.waits = WAIT.ARRIVAL;
  }

  private restoreVerb(): void {
    this.pointed = POINTED.NONE;
    this.verb = this.savedVerb;
  }

  /** f_0eb9_0776: verbs with two objects go on to ask for the second one. */
  private wantSecond(): boolean {
    if (this.verb !== VERB_USE_WITH && this.verb !== VERB_GIVE) return false;
    this.askForSecond();
    return true;
  }

  private askForSecond(): void {
    this.state = STATE.SECOND_OBJECT;
    this.pointed = POINTED.NONE;
    this.savedVerb = this.verb;
    this.second = this.secondClass = 0;
  }

  /** f_0eb9_07c7: if a handler exists for the sentence, Karsten sets out. */
  private setOut(): void {
    if (this.pointed < POINTED.DEFAULT_VERB) return;
    const second = this.state === STATE.SECOND_OBJECT;
    if (!this.host.handles(second ? PHASE.EXECUTE_SECOND : PHASE.EXECUTE)) return;
    this.state = second ? STATE.WALK_SECOND : this.state === STATE.IDLE ? STATE.WALK : STATE.WALK_VERB;
    if (this.pointed === POINTED.VERB_CHANGED) this.pointed = POINTED.READY;
    this.savedVerb = this.verb;
  }

  /** f_0eb9_087f: Karsten stands. At the thing he runs the handlers; stopped short of it, those for "cannot get there". */
  private arrive(): void {
    const { host } = this;
    if (!host.arrived()) {
      if (!host.standing()) return;
      this.state = STATE.RAN;
      this.waits = 0;
      if (!host.handles(PHASE.UNREACHABLE)) return this.reset();
      return this.after(host.dispatch(PHASE.UNREACHABLE));
    }
    if (this.state === STATE.WALK || this.state === STATE.WALK_VERB) {
      this.state = STATE.RAN;
      this.waits = 0;
      const result = host.dispatch(PHASE.EXECUTE);
      if (result === RESULT.SECOND_OBJECT) this.askForSecond();
      else if (result !== RESULT.HOLD) this.after(result);
    } else if (this.state === STATE.WALK_SECOND) {
      this.state = STATE.RAN;
      this.waits = 0;
      this.after(host.dispatch(PHASE.EXECUTE_SECOND));
    }
  }

  /** f_0eb9_0836 */
  private after(result: number): void {
    if (result >= RESULT.WAIT_FIRST && result <= RESULT.WAIT_LAST) this.waits |= WAIT_BY_RESULT[result - RESULT.WAIT_FIRST];
    else this.reset();
  }

  /** f_0eb9_0654 */
  private finish(interrupted: number): boolean {
    if (!this.host.complete(interrupted)) return false;
    this.reset();
    return true;
  }
}
