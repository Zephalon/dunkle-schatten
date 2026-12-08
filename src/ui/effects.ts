// Picture effects of a room change, ported from segment 10b8 of XP01. They
// work on the room picture as RGBA bytes, 320x128; the original does the same
// on palette indices in video memory. See `Transition` in the engine.

export const VIEW = { w: 320, h: 128 } as const;
const RGBA = 4;
const at = (x: number, y: number) => (y * VIEW.w + x) * RGBA;

// ---- out: f_10b8_0210 ---------------------------------------------------------
const MOSAIC = 4;
const LEVELS = 16;
/** Brightness of the first step, of 256, and what each further step takes off. */
const BRIGHTNESS = { FIRST: 0xfc, STEP: 4 } as const;
/** The first frame around the centre; each step adds a ring of 5 x 2 pixels. */
const FRAME = { x: 155, y: 62, w: 10, h: 4, dx: 5, dy: 2 } as const;
const TINT = { RED: 1, GREEN: 2, BLUE: 4 } as const;

/**
 * f_1373_015e and f_1373_01bd: every pixel becomes one of 16 brightness
 * levels, (5 r + 9 g + 2 b) / 64 of its 6-bit colour, then each block of 4 x 4
 * pixels takes the mean of its levels.
 */
export function mosaicLevels(picture: Uint8ClampedArray): Uint8Array {
  const levels = new Uint8Array(VIEW.w * VIEW.h);
  for (let i = 0; i < levels.length; i++) {
    const [r, g, b] = [picture[i * RGBA] >> 2, picture[i * RGBA + 1] >> 2, picture[i * RGBA + 2] >> 2];
    levels[i] = ((b * 2 + r * 5 + g * 9) * 4) >> 8;
  }
  for (let y = 0; y < VIEW.h; y += MOSAIC) {
    for (let x = 0; x < VIEW.w; x += MOSAIC) {
      let sum = 0;
      for (let j = 0; j < MOSAIC; j++) for (let i = 0; i < MOSAIC; i++) sum += levels[(y + j) * VIEW.w + x + i];
      const mean = Math.floor(sum / (MOSAIC * MOSAIC));
      for (let j = 0; j < MOSAIC; j++) levels.fill(mean, (y + j) * VIEW.w + x, (y + j) * VIEW.w + x + MOSAIC);
    }
  }
  return levels;
}

/** f_0563_002b: a 6-bit colour value at a brightness of 256ths, rounded. */
const dimmed = (value: number, brightness: number) => Math.min(0x3f, ((value * brightness) >> 8) + (((value * brightness) >> 7) & 1));

/**
 * Step `k` (0..31): the mosaic covers a frame grown from the centre and shows
 * in shades of the tint, a little darker with every step.
 */
export function drawOut(screen: Uint8ClampedArray, levels: Uint8Array, tint: number, k: number): void {
  const brightness = BRIGHTNESS.FIRST - BRIGHTNESS.STEP * k;
  const shades = Array.from({ length: LEVELS }, (_, level) => dimmed(level * 4, brightness) << 2);
  const [x0, y0, w, h] = [FRAME.x - FRAME.dx * k, FRAME.y - FRAME.dy * k, FRAME.w + 2 * FRAME.dx * k, FRAME.h + 2 * FRAME.dy * k];
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const shade = shades[levels[y * VIEW.w + x]];
      const p = at(x, y);
      screen[p] = tint & TINT.RED ? shade : 0;
      screen[p + 1] = tint & TINT.GREEN ? shade : 0;
      screen[p + 2] = tint & TINT.BLUE ? shade : 0;
      screen[p + 3] = 0xff;
    }
  }
}

const copyRow = (to: Uint8ClampedArray, toX: number, from: Uint8ClampedArray, fromX: number, y: number, width: number) =>
  to.set(from.subarray(at(fromX, y), at(fromX + width, y)), at(toX, y));

// ---- in: f_10b8_0cab ----------------------------------------------------------
const SLIDE = 10;

/** After `steps` steps (1..32): even lines of the new picture have come in from the left, odd ones from the right. */
export function drawIn(screen: Uint8ClampedArray, old: Uint8ClampedArray, picture: Uint8ClampedArray, steps: number): void {
  const width = SLIDE * steps;
  screen.set(old);
  for (let y = 0; y < VIEW.h; y++) {
    if (y % 2 === 0) copyRow(screen, 0, picture, VIEW.w - width, y, width);
    else copyRow(screen, VIEW.w - width, picture, 0, y, width);
  }
}

// ---- dissolve: f_11a0_0451 ------------------------------------------------------
/**
 * The options menu comes up over a second: again and again a random pixel of
 * the upper half and its mirror image in the lower half are taken over. The
 * original does that as often as the machine manages; assumption: so often
 * that most of the picture has changed by the end. Here the old picture lies
 * over the menu and the pixels are made transparent.
 */
const DISSOLVE_PAIRS_PER_STEP = 400;

export function dissolveStep(screen: Uint8ClampedArray): void {
  const pixels = VIEW.w * VIEW.h;
  for (let i = 0; i < DISSOLVE_PAIRS_PER_STEP; i++) {
    const p = Math.floor(Math.random() * (pixels / 2));
    screen[p * RGBA + 3] = 0;
    screen[(pixels - 1 - p) * RGBA + 3] = 0;
  }
}

// ---- blind: f_10b8_03ba -------------------------------------------------------
const BAND = 8;
/** Bands in motion at a time, and where the topmost starts. */
const BLIND = { BANDS: 9, FIRST_ROW: -64, HALF_WIDTH: 160, NARROWER: 20 } as const;

const blackLine = (screen: Uint8ClampedArray, x: number, y: number, width: number) => {
  // Assumption: the original's line routine is taken to stop at the edge of the picture.
  if (y >= VIEW.h || width <= 0) return;
  for (let p = at(x, y); p < at(x + width, y); p += RGBA) screen.set([0, 0, 0, 0xff], p);
};

/**
 * Step `k` (0..23), applied to the screen in order: a front of nine bands of
 * 8 lines moves down. Band j shows the lower 8 - j lines of its part of the
 * new picture, with black lines under them that get shorter towards the front.
 */
export function blindStep(screen: Uint8ClampedArray, picture: Uint8ClampedArray, k: number): void {
  for (let j = 0; j < BLIND.BANDS; j++) {
    const y = BLIND.FIRST_ROW + BAND * (k + j);
    if (y >= VIEW.h) break;
    if (y < 0) continue;
    const shown = BAND - j;
    const half = BLIND.HALF_WIDTH - BLIND.NARROWER * j;
    if (shown < BAND) blackLine(screen, BLIND.HALF_WIDTH - half, y + shown, half * 2);
    if (shown < BAND - 1) blackLine(screen, BLIND.HALF_WIDTH - (half >> 1), y + shown + 1, half);
    for (let row = 0; row < shown; row++) screen.set(picture.subarray(at(0, y + j + row), at(0, y + j + row + 1)), at(0, y + row));
  }
}
