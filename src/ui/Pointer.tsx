// The game's own mouse pointer, drawn at the mouse position in place of the
// browser's. Which pointer shows is the engine's business (`pointerAt`); the
// pictures are the sprites of CMBMOU.DAT.
import { useEffect, useState } from "react";
import type { Engine } from "../engine/engine";
import { cut, type UiAtlas } from "./sheet";

/** Resource number of the first pointer in CMBMOU.DAT (resource 0 is the palette). */
const FIRST_SPRITE = 1;
/** The mouse code counts its delays in fiftieths of a second (timer slot 0, divisor DS:0x314 = 2). */
const DELAY_UNIT_MS = 20;

/**
 * Frame of a moving pointer. f_179e_0f4f and f_179e_0f18: after a random
 * delay it steps one frame on or back, as it happens (the talking face).
 */
function useRandomWalk(frames: number, [shortest, span]: readonly [number, number]): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (frames <= 1) return setFrame(0);
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => {
        setFrame((f) => (f + (Math.random() < 0.5 ? 1 : frames - 1)) % frames);
        wait();
      }, (shortest + Math.floor(Math.random() * span)) * DELAY_UNIT_MS);
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [frames, shortest, span]);
  return frames <= 1 ? 0 : frame;
}

export function Pointer({ engine, ui, at, box, lit }: {
  engine: Engine;
  ui: UiAtlas;
  /** A bright rim, where the remake shows that the pointer is on a hotspot. */
  lit?: boolean;
  /** Mouse position in screen pixels, null while the mouse is elsewhere. */
  at: { x: number; y: number } | null;
  box: (x: number, y: number, w: number, h: number) => React.CSSProperties;
}) {
  const kind = at ? engine.pointerAt(at.y) : null;
  const record = kind === null ? undefined : engine.data.tables.pointers[kind];
  const step = useRandomWalk(record?.frames ?? 1, record?.delay ?? [1, 0]);
  const sprite = record && ui.cursors.frames.find((f) => f.i === FIRST_SPRITE + record.frame + step);
  if (!at || !record || !sprite) return null;
  return <div className="ds-layer ds-pointer" data-pointer={kind} data-lit={lit || undefined} style={{ ...box(at.x + record.x, at.y + record.y, sprite.w, sprite.h), ...cut(ui.cursors, sprite) }} />;
}
