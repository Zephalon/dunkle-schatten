// The options menu of the original (f_11a0_0002) and the question it asks
// before saving, loading and quitting (f_11a0_00d2). It takes the place of
// the room picture. What it shows comes from the engine; clicks go back to it.
import type { Engine } from "../engine/engine";
import { BitmapText, lineWidth, measure, type Font } from "./BitmapText";

const VIEW = { w: 320, h: 128 } as const;
/** The panel inside the frame: lines 15..112 of the picture. */
const PANEL = { y: 15, h: 98 } as const;
const TITLE_Y = 2;
/** The question box: 60 lines high, 16 pixels wider than its longest text, three rows of 20 lines. */
const BOX = { h: 60, pad: 16, row: 20 } as const;
/** The frame around the answer pointed at, relative to its row. */
const MARKER = { x: 3, y: 3, inset: 6, h: 14 } as const;
const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
type Place = (x: number, y: number, w: number, h: number) => React.CSSProperties;

/** The entry on screen line `y`, -1 for none: an entry is as high as a line of text (regions of f_11a0_0451). */
const itemAt = (engine: Engine, font: Font, y: number): number =>
  engine.data.tables.menu.items.findIndex((item) => y >= item.y && y < item.y + font.lineHeight);

function questionBox(engine: Engine, font: Font) {
  const question = engine.data.tables.menu.questions[engine.menu?.question ?? -1];
  if (!question) return null;
  const w = Math.max(...[question.text, question.yes, question.no].map((text) => lineWidth(font, text))) + BOX.pad;
  return { question, x: (VIEW.w - w) >> 1, y: (VIEW.h - BOX.h) >> 1, w };
}

/** The answer at a point of the screen: 1 yes, 2 no, 0 neither. */
const answerAt = (engine: Engine, font: Font, at: { x: number; y: number }): number => {
  const box = questionBox(engine, font);
  if (!box || at.x < box.x || at.x >= box.x + box.w) return 0;
  const row = Math.floor((at.y - box.y) / BOX.row);
  return row === 1 || row === 2 ? row : 0;
};

/** Key Tab in the menu (11a0:0a31): the pointer jumps to the middle of the entry after the one it is on, from the last one and from anywhere else to the first. */
export function nextMenuPoint(engine: Engine, font: Font, at: { x: number; y: number } | null): { x: number; y: number } {
  const { items } = engine.data.tables.menu;
  const next = items[(at ? itemAt(engine, font, at.y) : -1) + 1] ?? items[0];
  return { x: VIEW.w >> 1, y: next.y + (font.lineHeight >> 1) };
}

/** A click at a point of the screen while the menu is open. */
export function clickMenu(engine: Engine, font: Font, at: { x: number; y: number }): void {
  if (engine.menu?.question == null) return engine.clickMenu(itemAt(engine, font, at.y));
  const answer = answerAt(engine, font, at);
  if (answer) engine.answerMenu(answer === 1);
}

export function Menu({ engine, font, box, mouse }: { engine: Engine; font: Font; box: Place; mouse: { x: number; y: number } | null }) {
  const { menu } = engine;
  if (!menu) return null;
  const { title, titleColour, highlight, backgrounds, items, questionColours } = engine.data.tables.menu;
  const fill = (key: string, x: number, y: number, w: number, h: number, colour: readonly number[]) => (
    <div key={key} className="ds-layer" style={{ ...box(x, y, w, h), background: rgb(colour) }} />
  );
  /** f_10b8_059b: a line of text centred in the picture, its top at `y`. */
  const line = (key: string, text: string, y: number, colour: readonly number[]) => {
    const size = measure(font, text);
    const margin = (size.h - font.lineHeight) / 2;
    return <BitmapText key={key} font={font} text={text} colour={rgb(colour)} className="ds-layer ds-text" style={box((VIEW.w - size.w) >> 1, y - margin, size.w, size.h)} />;
  };
  /** f_10b8_05c7: the same with the middle of the line at `y`. */
  const centred = (key: string, text: string, y: number, colour: readonly number[]) => line(key, text, y - (font.lineHeight >> 1), colour);
  const pointed = mouse && menu.question === null ? itemAt(engine, font, mouse.y) : -1;
  const asked = questionBox(engine, font);
  const answer = mouse ? answerAt(engine, font, mouse) : 0;
  return (
    <>
      {fill("frame", 0, 0, VIEW.w, VIEW.h, backgrounds[1])}
      {fill("panel", 0, PANEL.y, VIEW.w, PANEL.h, backgrounds[0])}
      {line("title", title, TITLE_Y, titleColour)}
      {items.map((item, i) => line(`${i}-${menu.choices[i]}`, item.choices[menu.choices[i]], item.y, i === pointed ? highlight : item.colour))}
      {asked && (
        <>
          {fill("q-outer", asked.x - 2, asked.y - 2, asked.w + 4, BOX.h + 4, questionColours.border[0])}
          {fill("q-inner", asked.x - 1, asked.y - 1, asked.w + 2, BOX.h + 2, questionColours.border[1])}
          {fill("q-head", asked.x, asked.y, asked.w, BOX.row, backgrounds[1])}
          {fill("q-body", asked.x, asked.y + BOX.row, asked.w, BOX.h - BOX.row, backgrounds[0])}
          {answer > 0 && (
            <div
              className="ds-layer ds-menu__marker"
              style={{ ...box(asked.x + MARKER.x, asked.y + BOX.row * answer + MARKER.y, asked.w - MARKER.inset, MARKER.h), borderColor: rgb(questionColours.marker) }}
            />
          )}
          {centred("q-text", asked.question.text, asked.y + BOX.row / 2, highlight)}
          {centred("q-yes", asked.question.yes, asked.y + BOX.row * 1.5, questionColours.yes)}
          {centred("q-no", asked.question.no, asked.y + BOX.row * 2.5, questionColours.no)}
        </>
      )}
    </>
  );
}
