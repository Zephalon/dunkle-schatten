// After a saved game has come back: the last pages of speech before it was
// saved, for a moment over the picture
// (tools/docs/remake/KONZEPT.md, "Wiedereinstieg").
import { BitmapText, measure, wrap, type Font } from "./BitmapText";
import { useFix } from "./FixContext";

const VIEW = { w: 320, h: 128 } as const;
const WIDTH = 300;
const PAD = 3;
const TITLE = "Zuletzt:";
const COLOUR = { title: "rgb(168,168,168)", text: "rgb(252,252,252)" } as const;
export type Recalled = { speaker: string; text: string };
type Place = (x: number, y: number, w: number, h: number) => React.CSSProperties;

export function Recap({ font, lines, box }: { font: Font; lines: readonly Recalled[]; box: Place }) {
  const fix = useFix();
  const said = lines.flatMap(({ speaker, text }) => wrap(font, `${speaker ? `${speaker}: ` : ""}${fix(text).replace(/\s+/g, " ")}`, WIDTH));
  const rows = [TITLE, ...said];
  const sizes = rows.map((row) => measure(font, row));
  const height = rows.length * font.lineHeight + 2 * PAD;
  const top = Math.max(0, (VIEW.h - height) >> 1);
  const left = (VIEW.w - WIDTH) >> 1;
  return (
    <div className="ds-recap-rows" style={{ display: "contents" }} role="status" aria-label={rows.join(" ")}>
      <div className="ds-layer ds-recap" style={box(left - PAD, top, WIDTH + 2 * PAD, height)} />
      {rows.map((row, i) => (
        <BitmapText key={i} font={font} text={row} colour={i ? COLOUR.text : COLOUR.title} className="ds-layer ds-text" style={box(left, top + PAD + i * font.lineHeight, sizes[i].w, sizes[i].h)} />
      ))}
    </div>
  );
}
