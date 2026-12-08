// Markers on the hotspots of the picture
// (tools/docs/remake/KONZEPT.md, "Hotspots sehen und finden"): a sign on a point that belongs to the hotspot and its name in the
// game's font, an exit with where it leads. Which hotspots there are is the
// engine's to say (`Engine.activeSpots`).
import type { Engine, Spot } from "../engine/engine";
import { BitmapText, measure, type Font } from "./BitmapText";

const VIEW = { w: 320, h: 128 } as const;
/** Size of a sign and the gap between it and its name, in pixels of the picture. */
const SIGN = 7;
const GAP = 1;
const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
type Place = (x: number, y: number, w: number, h: number) => React.CSSProperties;

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where the names stand: each right beside its sign, to the right, the left,
 * below or above it, or half a row off to a side, on the first of these
 * places that lies inside the picture and touches neither another sign nor a
 * name placed before. A name without such a place is left out (null): its
 * sign stays, and pointing at the thing names it as ever.
 */
function placeNames(font: Font, spots: readonly Spot[]): (Box | null)[] {
  const half = SIGN >> 1;
  const signs = spots.map((spot): Box => ({ x: spot.x - half, y: spot.y - half, w: SIGN, h: SIGN }));
  const names: Box[] = [];
  return spots.map((spot, i) => {
    const { w, h } = measure(font, spot.name);
    const right = spot.x + half + 1 + GAP;
    const left = spot.x - half - GAP - w;
    const centred = Math.max(0, Math.min(VIEW.w - w, spot.x - (w >> 1)));
    const level = spot.y - (h >> 1);
    const shift = h >> 1;
    const places = [
      [right, level], [left, level], [centred, spot.y + half + 1 + GAP], [centred, spot.y - half - GAP - h],
      [right, level + shift], [right, level - shift], [left, level + shift], [left, level - shift],
    ].map(([x, y]): Box => ({ x, y, w, h }));
    const free = (at: Box) => at.x >= 0 && at.y >= 0 && at.x + w <= VIEW.w && at.y + h <= VIEW.h && !names.some((other) => overlap(at, other)) && !signs.some((sign, other) => other !== i && overlap(at, sign));
    const placed = places.find(free) ?? null;
    if (placed) names.push(placed);
    return placed;
  });
}

export function Spots({ engine, font, box, seen, named = true }: {
  engine: Engine;
  font: Font;
  box: Place;
  /** True for a hotspot the player has looked at; its marker is dimmed. */
  seen: (id: number) => boolean;
  /** False: the signs alone, as a click on nothing shows them. */
  named?: boolean;
}) {
  const { sentence, hintColour } = engine.data.tables;
  // Colours of the original: the hint's for things, those of the sentence line for exits and people.
  const colours: Record<Spot["kind"], string> = { thing: rgb(hintColour), exit: rgb(sentence.colours.set), person: rgb(sentence.colours.pointed) };
  const spots = engine.activeSpots();
  const names = named ? placeNames(font, spots) : [];
  const half = SIGN >> 1;
  return (
    <>
      {spots.map((spot, i) => (
        <div key={spot.id} className="ds-spot" data-seen={seen(spot.id) || undefined} style={{ display: "contents" }}>
          <div className={`ds-layer ds-spot__sign ds-spot__sign--${spot.kind}`} style={{ ...box(spot.x - half, spot.y - half, SIGN, SIGN), background: colours[spot.kind] }} />
          {names[i] && <BitmapText font={font} text={spot.name} colour={colours[spot.kind]} className="ds-layer ds-text ds-spot__name" style={box(names[i].x, names[i].y, names[i].w, names[i].h)} />}
        </div>
      ))}
    </>
  );
}
