// Full-screen pictures shown in place of the game: the intro before it
// (intro.ts) and what follows it (ending.ts). Both show a picture of
// INTROS.DAT or EXTROS.DAT with its palette faded in and out.

/** Brightness of a faded palette: 0 black, 256 its own colours (f_0563_002b). */
export const FULL = 0x100;
/** The palette changes once per picture frame. Assumption: the wait in the fade loop is for the frame, 70 a second in this picture mode. */
const FRAMES_PER_SECOND = 70;

/**
 * What the shell shows: a picture (`file` and resource number) at a
 * brightness, and on it one of: the credits scrolled by `scroll` lines, the
 * title menu (`disabled`: entries that cannot be picked), a page of the
 * intro's text. With `logo` there is no picture: the animated logo stands
 * with its left edge on screen column `x`, drawn in the shape of `frame`.
 */
export type Screen = {
  file: "intros" | "extros";
  picture: number;
  brightness: number;
  scroll: number | null;
  menu: { disabled: number[] } | null;
  page: number | null;
  logo: { x: number; frame: number } | null;
};

export const blankScreen = (file: Screen["file"], picture: number): Screen => ({ file, picture, brightness: 0, scroll: null, menu: null, page: null, logo: null });

/** Brightness after `ticks` of a fade that changes it by `by` per frame, and whether the fade is over. */
/** Whole picture frames in `ticks`. */
export const framesIn = (ticks: number, ticksPerSecond: number) => Math.floor((ticks * FRAMES_PER_SECOND) / ticksPerSecond);

export function fade(ticks: number, by: number, ticksPerSecond: number): { brightness: number; done: boolean } {
  const frames = framesIn(ticks, ticksPerSecond);
  const brightness = Math.max(0, Math.min(FULL, (by > 0 ? 0 : FULL) + frames * by));
  return { brightness, done: brightness === (by > 0 ? FULL : 0) };
}
