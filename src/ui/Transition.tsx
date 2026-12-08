// Draws the picture effect of a room change over the room picture. The engine
// says which effect runs and how far it is (`engine.transition`); the pixels
// are made here from the pieces of the scene.
import { useLayoutEffect, useRef } from "react";
import { layerImageUrl, spriteImageUrl } from "../engine/data";
import type { Engine, Transition } from "../engine/engine";
import { VIEW, blindStep, dissolveStep, drawIn, drawOut, mosaicLevels } from "./effects";
import { image, loaded, paint, type Pixels } from "./picture";
import type { Piece } from "./pieces";

const LAST_OUT_STEP = 31;
type State = {
  effect: Transition | null;
  /** Steps of the effect drawn so far. */
  drawn: number;
  /** What the original has in video memory, and that at the start of the effect. */
  screen: Pixels;
  before: Pixels;
  /** The new room's picture, once its images are there. */
  picture: Pixels | null;
  levels: Uint8Array | null;
  tint: number;
  /** The scene as last shown without an effect. */
  shown: Piece[];
};
const blank = () => new Uint8ClampedArray(VIEW.w * VIEW.h * 4);

/**
 * `reduced`: instead of the original's effects the old picture fades to
 * black and the new one comes out of it, in the time the effect takes. A
 * picture that rolls over another one and the menu simply appear.
 */
export function TransitionLayer({ engine, pieces, reduced = false }: { engine: Engine; pieces: Piece[]; reduced?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<State>({ effect: null, drawn: 0, screen: blank(), before: blank(), picture: null, levels: null, tint: 0, shown: [] });
  const effect = engine.transition;

  useLayoutEffect(() => {
    const s = state.current;
    pieces.forEach((p) => image(p.url));
    if (!effect || reduced) {
      s.effect = null;
      s.levels = null;
      s.shown = pieces;
      return;
    }
    if (effect.kind === "out") {
      // The next room's images can load while the old picture goes.
      const next = engine.data.rooms.find((r) => r.index === effect.to);
      const logic = engine.data.logic.get(effect.to);
      if (next && logic) {
        logic.scene?.layers.forEach((_, layer) => image(layerImageUrl(next, layer)));
        Object.keys(logic.sprites).forEach((sprite) => image(spriteImageUrl(next, Number(sprite))));
      }
    }
    if (s.effect !== effect) {
      s.effect = effect;
      s.drawn = 0;
      s.picture = null;
      if (effect.kind === "dissolve") s.screen = paint(pieces);
      else if (effect.kind === "out") {
        s.screen = paint(pieces);
        s.levels = mosaicLevels(s.screen);
        s.tint = effect.tint;
      } else if (s.levels) {
        // The old picture went before: its mosaic is what stands on the screen.
        drawOut(s.screen, s.levels, s.tint, LAST_OUT_STEP);
        s.levels = null;
      } else s.screen = paint(s.shown);
      s.before = s.screen.slice();
    }
    if (effect.kind === "out") drawOut(s.screen, s.levels!, effect.tint, effect.step - 1);
    else if (effect.kind === "dissolve") for (; s.drawn < effect.step; s.drawn++) dissolveStep(s.screen);
    else {
      if (!s.picture && loaded(pieces)) s.picture = paint(pieces);
      if (s.picture && effect.kind === "in") drawIn(s.screen, s.before, s.picture, effect.step);
      if (s.picture && effect.kind === "blind") for (; s.drawn < effect.step; s.drawn++) blindStep(s.screen, s.picture, s.drawn);
    }
    canvas.current?.getContext("2d")?.putImageData(new ImageData(s.screen, VIEW.w, VIEW.h), 0, 0);
  });

  if (reduced) {
    if (!effect || effect.kind === "blind" || effect.kind === "dissolve") return null;
    const done = effect.step / effect.steps;
    return <div className="ds-layer ds-layer--room ds-transition ds-transition--fade" style={{ opacity: effect.kind === "out" ? done : 1 - done }} />;
  }
  return effect ? <canvas ref={canvas} className="ds-layer ds-layer--room ds-transition" width={VIEW.w} height={VIEW.h} /> : null;
}
