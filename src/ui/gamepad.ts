// Playing with a gamepad (tools/docs/remake/KONZEPT.md, "Gamepad"): the stick or
// the pad moves the game's pointer, the buttons do what mouse and keys do.
// Standard mapping of the browser's Gamepad API.
import { useEffect, useRef } from "react";

/** Pixels of the game screen the pointer moves in a second with the stick fully pushed. */
const POINTER_SPEED = 140;
/** A stick at rest is rarely at zero. */
const DEAD_ZONE = 0.2;
const BUTTON = { click: 0, look: 1, spots: 2, menu: 3, previous: 4, next: 5, fast: 7, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;

export type PadActions = {
  /** The pointer moves by this many pixels of the game screen. */
  move(dx: number, dy: number): void;
  click(): void;
  look(): void;
  /** To the next thing (1) or the one before (-1). */
  step(direction: 1 | -1): void;
  menu(): void;
  /** Held or let go. */
  spots(held: boolean): void;
  fast(held: boolean): void;
};

/** Reads the first gamepad once per frame while `enabled`; `actions` may be new on every render. */
export function useGamepad(enabled: boolean, actions: PadActions): void {
  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => {
    if (!enabled || typeof navigator.getGamepads !== "function") return;
    let frame = 0;
    let last = performance.now();
    let held: boolean[] = [];
    const loop = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      const pad = [...navigator.getGamepads()].find((p) => p?.connected);
      if (pad) {
        const down = pad.buttons.map((button) => button.pressed);
        const went = (button: number) => down[button] && !held[button];
        const changed = (button: number) => Boolean(down[button]) !== Boolean(held[button]);
        const act = latest.current;
        const axis = (value = 0) => (Math.abs(value) < DEAD_ZONE ? 0 : value);
        const dx = axis(pad.axes[0]) + (down[BUTTON.right] ? 1 : 0) - (down[BUTTON.left] ? 1 : 0);
        const dy = axis(pad.axes[1]) + (down[BUTTON.down] ? 1 : 0) - (down[BUTTON.up] ? 1 : 0);
        if (dx || dy) act.move(dx * POINTER_SPEED * seconds, dy * POINTER_SPEED * seconds);
        if (went(BUTTON.click)) act.click();
        if (went(BUTTON.look)) act.look();
        if (went(BUTTON.menu) || went(BUTTON.start)) act.menu();
        if (went(BUTTON.next)) act.step(1);
        if (went(BUTTON.previous)) act.step(-1);
        if (changed(BUTTON.spots)) act.spots(Boolean(down[BUTTON.spots]));
        if (changed(BUTTON.fast)) act.fast(Boolean(down[BUTTON.fast]));
        held = down;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [enabled]);
}
