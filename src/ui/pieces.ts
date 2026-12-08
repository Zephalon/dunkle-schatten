// What the room picture is made of at this moment, back to front. The screen
// shows the pieces as elements; the effects of a room change paint them into
// a picture.
import { layerImageUrl, spriteImageUrl } from "../engine/data";
import type { DrawnActor, Engine } from "../engine/engine";
import { IMAGES, type Frame, type Sheet, type UiAtlas } from "./sheet";

const FULL_SCALE = 256;
/** Resource number of Karsten's first cel in PLAY00 (resource 0 is the palette). */
const FIRST_CEL = 1;

export type Piece = {
  key: string;
  url: string;
  /** Top left corner and size in screen pixels; a layer fills the picture. */
  x: number;
  y: number;
  w: number;
  h: number;
  mirrored: boolean;
  layer?: true;
  /** The piece is one frame of a sprite sheet. */
  cut?: { sheet: Sheet; frame: Frame };
};

export function karstenCel(engine: Engine, sheet: Sheet) {
  const { cel, mirrored } = engine.karstenPose;
  return { mirrored, cel: sheet.frames.find((f) => f.i === FIRST_CEL + cel) };
}

/** A figure stands on the bottom centre of its scaled sprite. */
const standing = (at: { x: number; y: number; scale: number }, size: { w: number; h: number }) => {
  const zoom = at.scale / FULL_SCALE;
  return { x: at.x - (size.w * zoom) / 2, y: at.y - size.h * zoom, w: size.w * zoom, h: size.h * zoom };
};

/**
 * Layers back to front, each followed by its visible objects, side figures
 * and Karsten. His x/y is the point between his feet: the original anchors
 * his speech text at y minus sprite height (f_0cfd_02c0). Cels: up, right,
 * down, each six walk frames and a standing frame; left is the mirrored right group.
 */
export function scenePieces(engine: Engine, ui: UiAtlas): Piece[] {
  const sizes = engine.logic.sprites;
  const objects = engine.drawList();
  const actors = engine.actorList();
  const sprite = (key: string, o: { sprite: number; mirrored: boolean }, place: { x: number; y: number; w: number; h: number }): Piece => ({
    key, url: spriteImageUrl(engine.room, o.sprite), ...place, mirrored: o.mirrored,
  });
  return (engine.logic.scene?.layers ?? []).flatMap((_, layer) => {
    const pieces: Piece[] = [{ key: `${engine.room.index}-${layer}`, url: layerImageUrl(engine.room, layer), x: 0, y: 0, w: 0, h: 0, mirrored: false, layer: true }];
    for (const o of objects) if (o.layer === layer && sizes[o.sprite]) pieces.push(sprite(`${layer}-${o.id}`, o, { x: o.x, y: o.y, ...sizes[o.sprite] }));
    for (const a of actors as DrawnActor[]) if (a.layer === layer && sizes[a.sprite]) pieces.push(sprite(`${layer}-actor-${a.id}`, a, standing(a, sizes[a.sprite])));
    const walker = engine.walker;
    if (engine.karstenVisible && walker?.layer === layer) {
      const { mirrored, cel } = karstenCel(engine, ui.player);
      if (cel) pieces.push({ key: `${layer}-karsten`, url: IMAGES + ui.player.file, ...standing(walker.shown, cel), mirrored, cut: { sheet: ui.player, frame: cel } });
    }
    return pieces;
  });
}
