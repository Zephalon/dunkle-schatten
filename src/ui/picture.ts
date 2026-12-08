// The room picture as pixels, painted from the pieces of the scene: for the
// picture effects of a room change (Transition.tsx) and for the small
// pictures of the saved games.
import { VIEW } from "./effects";
import type { Piece } from "./pieces";

export type Pixels = Uint8ClampedArray<ArrayBuffer>;
const images = new Map<string, HTMLImageElement>();
/** The image of a URL; loading starts with the first call. */
export const image = (url: string): HTMLImageElement => {
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    images.set(url, img);
  }
  return img;
};
export const loaded = (pieces: Piece[]) => pieces.every((p) => image(p.url).complete && image(p.url).naturalWidth > 0);

/** The pieces painted into a picture of the room view. Pieces whose image is missing are left out. */
export function paint(pieces: Piece[]): Pixels {
  const canvas = document.createElement("canvas");
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (const p of pieces) {
    const img = image(p.url);
    if (!img.complete || !img.naturalWidth) continue;
    if (p.layer) {
      ctx.drawImage(img, 0, 0);
      continue;
    }
    const [x, y, w, h] = [p.x, p.y, p.w, p.h].map(Math.round);
    const source = p.cut?.frame ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
    ctx.save();
    if (p.mirrored) {
      ctx.translate(2 * x + w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, source.x, source.y, source.w, source.h, x, y, w, h);
    ctx.restore();
  }
  return new Uint8ClampedArray(ctx.getImageData(0, 0, VIEW.w, VIEW.h).data);
}

/** The room picture at a quarter of its size, as a data URL; null where no canvas can be had. */
export function thumbnail(pieces: Piece[]): string | null {
  const full = document.createElement("canvas");
  full.width = VIEW.w;
  full.height = VIEW.h;
  full.getContext("2d")?.putImageData(new ImageData(paint(pieces), VIEW.w, VIEW.h), 0, 0);
  const small = document.createElement("canvas");
  small.width = VIEW.w / THUMBNAIL_SCALE;
  small.height = VIEW.h / THUMBNAIL_SCALE;
  const ctx = small.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(full, 0, 0, small.width, small.height);
  return small.toDataURL("image/png");
}
const THUMBNAIL_SCALE = 4;
