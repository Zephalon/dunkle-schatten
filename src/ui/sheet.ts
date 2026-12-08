// Sprite sheets written by extract_ui.py, shared by the game screen and the frame around it.

export const IMAGES = "/assets/extracted/images/";

/** A frame's `i` is its resource number in the original file. */
export type Sheet = { file: string; w: number; h: number; frames: { i: number; x: number; y: number; w: number; h: number }[] };
export type Frame = Sheet["frames"][number];
export type UiAtlas = { player: Sheet; cursors: Sheet; icons: Sheet; panel: { file: string } };

/** Background styles that show one frame of a sprite sheet in an element of any size. */
export const cut = (sheet: Sheet, frame: Frame): React.CSSProperties => ({
  backgroundImage: `url(${IMAGES}${sheet.file})`,
  backgroundSize: `${(sheet.w / frame.w) * 100}% ${(sheet.h / frame.h) * 100}%`,
  backgroundPosition: `${(frame.x / (sheet.w - frame.w || 1)) * 100}% ${(frame.y / (sheet.h - frame.h || 1)) * 100}%`,
});

/** The picture of an inventory item on the icon sheet. */
export const itemIcon = (ui: UiAtlas, items: readonly { id: number; icon: number }[], id: number): Frame | undefined =>
  ui.icons.frames.find((f) => f.i === items.find((item) => item.id === id)?.icon);
