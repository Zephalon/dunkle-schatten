// The pictures before and after the game (`engine.screen`): a full screen of
// INTROS.DAT or EXTROS.DAT at the brightness of its faded palette, and on it
// the start menu (f_0323_0555), a page of the intro's text (f_0323_013e) or
// the credits scrolling in their window (f_12d3_02d2).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Engine } from "../engine/engine";
import { BitmapText, lineWidth, measure, type Font } from "./BitmapText";
import { IMAGES } from "./sheet";

const SCREEN = { w: 320, h: 200 } as const;
/** The window the credits scroll in; a line at scroll height 0 stands at its top. */
const WINDOW = { x: 60, y: 20, w: 200, h: 160 } as const;
/** Entries of the start menu and lines of a page: top of the first, distance to the next. */
const MENU = { y: 160, step: 13 } as const;
const PAGE = { y: 167, step: 15 } as const;
const FULL = 0x100;
const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
const percent = (value: number, of: number) => `${(value / of) * 100}%`;
type Point = { x: number; y: number };

/** The entry of the start menu at a point of the screen, -1 for none: as wide as its text and two pixels, as high as a line. */
export function startItemAt(engine: Engine, font: Font, at: Point): number {
  if (!engine.screen?.menu) return -1;
  return engine.data.tables.intro.menu.findIndex((text, i) => {
    const w = lineWidth(font, text) + 2;
    const x = (SCREEN.w - w) >> 1;
    return at.x >= x && at.x < x + w && at.y >= MENU.y + MENU.step * i && at.y < MENU.y + MENU.step * i + font.lineHeight;
  });
}

/** The animated logo as extract_screens.py writes it: its picture, and per frame and screen column [top, height]. */
type Logo = { file: string; w: number; h: number; frames: [number, number][][] };
const SCREENS = `${IMAGES}screens/`;
let logoData: Promise<{ logo: Logo; picture: HTMLImageElement }> | null = null;
const loadLogo = () =>
  (logoData ??= fetch(SCREENS + "screens.json")
    .then((r) => r.json() as Promise<{ logo: Logo }>)
    .then(({ logo }) => {
      const picture = new Image();
      picture.src = SCREENS + logo.file;
      return picture.decode().then(() => ({ logo, picture }));
    }));

/**
 * f_03b5_0584: every column of the logo is drawn one pixel wide at the height
 * its screen column has in the frame. Assumption: the original's scaler picks
 * source lines evenly, as the canvas does.
 */
function AnimatedLogo({ x, frame, style }: { x: number; frame: number; style: React.CSSProperties }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLogo>> | null>(null);
  useEffect(() => void loadLogo().then(setData, () => undefined), []);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !data) return;
    const { logo, picture } = data;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, SCREEN.w, SCREEN.h);
    for (let column = 0; column < logo.w && x + column < SCREEN.w; column++) {
      const [top, height] = logo.frames[frame]?.[x + column] ?? [0, 0];
      if (height > 0) ctx.drawImage(picture, column, 0, 1, logo.h, x + column, top, 1, height);
    }
  }, [data, x, frame]);
  return <canvas ref={canvas} className="ds-layer ds-fullscreen__picture" width={SCREEN.w} height={SCREEN.h} style={style} />;
}

export function FullScreen({ engine, font, mouse }: { engine: Engine; font: Font; mouse: Point | null }) {
  const { screen, credits } = engine;
  if (!screen) return null;
  const { intro } = engine.data.tables;
  /** A line of text centred in an area `width` wide, its top at `y`; the area is the element the percentages refer to. */
  const line = (key: string | number, text: string, y: number, colour: readonly number[], area: { w: number; h: number } = SCREEN) => {
    const size = measure(font, text);
    const margin = (size.h - font.lineHeight) / 2;
    const style = { left: percent((area.w - size.w) / 2, area.w), top: percent(y - margin, area.h), width: percent(size.w, area.w), height: percent(size.h, area.h) };
    return <BitmapText key={key} font={font} text={text} colour={rgb(colour)} className="ds-layer ds-text" style={style} />;
  };
  const pointed = mouse ? startItemAt(engine, font, mouse) : -1;
  const { scroll, menu, page } = screen;
  const dimmed = { filter: `brightness(${screen.brightness / FULL})` };
  return (
    <div className="ds-layer ds-fullscreen">
      {screen.logo ? (
        <AnimatedLogo {...screen.logo} style={dimmed} />
      ) : (
        <img className="ds-layer ds-fullscreen__picture" src={`${SCREENS}${screen.file}-${screen.picture}.png`} alt="" draggable={false} style={dimmed} />
      )}
      {menu &&
        intro.menu.map((text, i) => {
          const colour = menu.disabled.includes(i) ? intro.colours.disabled : i === pointed ? intro.colours.pointed : intro.colours.menu;
          return line(`${i}-${colour}`, text, MENU.y + MENU.step * i, colour);
        })}
      {page !== null && intro.pages[page]?.map((text, i) => line(`${page}-${i}`, text, PAGE.y + PAGE.step * i, intro.colours.text))}
      {scroll !== null && (
        <div className="ds-layer ds-fullscreen__credits" style={{ left: percent(WINDOW.x, SCREEN.w), top: percent(WINDOW.y, SCREEN.h), width: percent(WINDOW.w, SCREEN.w), height: percent(WINDOW.h, SCREEN.h) }}>
          {credits.lines
            .filter((l) => l.y - scroll > -font.lineHeight && l.y - scroll < WINDOW.h)
            .map((l) => line(l.y, l.text, l.y - scroll, engine.data.tables.credits.colours[l.kind], WINDOW))}
        </div>
      )}
    </div>
  );
}
