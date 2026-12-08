// Palette changes at run time. The pictures are PNGs with fixed colours; when
// a room gives a palette entry another colour (Engine.copyColour), the shell
// repaints the pictures that use it. This works by colour value, so it is
// exact only while no other entry in use has the same colour as the one
// that changes; that holds for the one case of the game, the stage light.
import type { Rgb } from "../engine/engine";

type Change = { from: Rgb; to: Rgb };

/** Repainted pictures by source address and changes; null while one is being made. */
const made = new Map<string, string | null>();

function repaint(img: HTMLImageElement, changes: Change[]): string {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = picture.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const change = changes.find(({ from }) => from[0] === px[i] && from[1] === px[i + 1] && from[2] === px[i + 2]);
    if (change) px.set(change.to, i);
  }
  ctx.putImageData(picture, 0, 0);
  return canvas.toDataURL();
}

/**
 * Address of the picture at `url` with the changed colours. Until the
 * repainted picture is there it is the picture as it was; `ready` is called
 * when it can be shown.
 */
export function recoloured(url: string, changes: Change[], ready: () => void): string {
  if (!changes.length) return url;
  const key = `${url}|${changes.map(({ from, to }) => `${from}>${to}`).join("|")}`;
  if (!made.has(key)) {
    made.set(key, null);
    const img = new Image();
    img.onload = () => {
      made.set(key, repaint(img, changes));
      ready();
    };
    img.src = url;
  }
  return made.get(key) ?? url;
}
