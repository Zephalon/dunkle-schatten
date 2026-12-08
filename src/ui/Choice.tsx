// A dialog choice as the original shows it (f_1269_0504, f_1269_03be): the
// panel makes way for the options, one below the other in Karsten's colour,
// long ones wrapped. The mouse picks the option whose line it is on.
import type { Engine } from "../engine/engine";
import { useFix } from "./FixContext";
import { BitmapText, measure, wrap, type Font } from "./BitmapText";

const SCREEN = { w: 320, h: 200, view: 128 } as const;
const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
const percent = (value: number, of: number) => `${(value / of) * 100}%`;
type Place = (x: number, y: number, w: number, h: number) => React.CSSProperties;

/** The lines of each option and the list line its first one stands on; what does not fit into the list is left out. */
function layout(engine: Engine, font: Font, options: readonly string[]) {
  const { lines: room, width } = engine.data.tables.choice;
  let at = 0;
  return options.map((text) => {
    // A text of several lines counts as one here: the list breaks it anew.
    const lines = wrap(font, text.split("\n").join(" "), width).slice(0, room - at);
    const placed = { first: at, lines };
    at += lines.length;
    return placed;
  });
}

/** The option whose lines the height `y` of the screen is on, -1 for none. `options` as shown, that is corrected. */
export function optionAt(engine: Engine, font: Font, options: readonly string[], y: number): number {
  const { y: top, lineHeight } = engine.data.tables.choice;
  const line = y >= top ? Math.floor((y - top) / lineHeight) : -1;
  return layout(engine, font, options).findIndex(({ first, lines }) => line >= first && line < first + lines.length);
}

/** A point on the first line of each option, for a pointer that is moved by keys. */
export function optionPoints(engine: Engine, font: Font, options: readonly string[]): { x: number; y: number }[] {
  const { y, lineHeight } = engine.data.tables.choice;
  return layout(engine, font, options).flatMap(({ first, lines }) => (lines.length ? [{ x: SCREEN.w >> 1, y: y + first * lineHeight + (lineHeight >> 1) }] : []));
}

export function Choice({ engine, font, box, mouse, highlight, onChoose }: {
  engine: Engine;
  font: Font;
  box: Place;
  /** Mouse position in screen pixels, for the option pointed at. */
  mouse: { x: number; y: number } | null;
  /** Colour of the option pointed at; the original's own is that of the others, so it marks nothing. */
  highlight?: readonly number[];
  onChoose: (option: number) => void;
}) {
  const fix = useFix();
  const options = engine.options?.map(fix);
  if (!options) return null;
  const { x, y, lineHeight, text, pointed } = engine.data.tables.choice;
  const pointedAt = mouse ? optionAt(engine, font, options, mouse.y) : -1;
  return (
    <>
      <div className="ds-layer ds-options" style={box(0, SCREEN.view, SCREEN.w, SCREEN.h - SCREEN.view)} onPointerDown={(e) => e.stopPropagation()} />
      {layout(engine, font, options).map(({ first, lines }, option) => {
        if (!lines.length) return null;
        const height = lines.length * lineHeight;
        const colour = rgb(option === pointedAt ? (highlight ?? pointed) : text);
        return (
          <button key={option} type="button" className="ds-layer ds-option" style={box(0, y + first * lineHeight, SCREEN.w, height)} onPointerDown={(e) => e.stopPropagation()} onClick={() => onChoose(option)}>
            {lines.map((content, i) => {
              const size = measure(font, content);
              const margin = (size.h - font.lineHeight) / 2;
              const style = { left: percent(x - margin, SCREEN.w), top: percent(i * lineHeight - margin, height), width: percent(size.w, SCREEN.w), height: percent(size.h, height) };
              return <BitmapText key={i} font={font} text={content} colour={colour} className="ds-layer ds-text" style={style} />;
            })}
          </button>
        );
      })}
    </>
  );
}
