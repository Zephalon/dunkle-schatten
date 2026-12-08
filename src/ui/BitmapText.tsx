// Text in the game's own bitmap font (extract_font.py). Rendered into a small
// canvas in logical pixels and scaled up by CSS like everything on the screen.

import { useEffect, useRef, useState } from "react";
import { IMAGES } from "./sheet";

export type Font = {
  file: string;
  /** The glyphs' black rims, same layout as `file`. */
  rim: string;
  lineHeight: number;
  spacing: number;
  glyphs: Record<string, { x: number; y: number; w: number; h: number }>;
};

/** Empty pixels around the text on its canvas. */
export const MARGIN = 1;

/** Ink and rim of the glyphs. The rim is part of the original's font: pixels a glyph stores as 0 come out black (extract_font.py). */
let sheet: HTMLImageElement | null = null;
let rims: HTMLImageElement | null = null;
const loadImage = (file: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = IMAGES + file;
  });
async function loadSheet(font: Font): Promise<void> {
  if (sheet && rims) return;
  [sheet, rims] = await Promise.all([loadImage(font.file), loadImage(font.rim)]);
}

export function lineWidth(font: Font, line: string): number {
  let width = 0;
  let count = 0;
  for (const ch of line) {
    const g = font.glyphs[ch];
    if (!g) continue;
    width += g.w;
    count++;
  }
  return width + Math.max(0, count - 1) * font.spacing;
}

export function measure(font: Font, text: string): { w: number; h: number; lines: string[] } {
  const lines = text.split("\n");
  return {
    lines,
    w: Math.max(...lines.map((l) => lineWidth(font, l))) + 2 * MARGIN,
    h: lines.length * font.lineHeight + 2 * MARGIN,
  };
}

/** f_1269_05d1: `text` in lines of as many words as fit into `width`; a word fits while it leaves at least a pixel. */
export function wrap(font: Font, text: string, width: number): string[] {
  const space = lineWidth(font, " ") + font.spacing;
  const lines: string[] = [];
  let line: string[] = [];
  let left = width;
  for (const word of text.split(" ")) {
    const w = lineWidth(font, word);
    if (line.length && left - w < 1) {
      lines.push(line.join(" "));
      line = [];
      left = width;
    }
    line.push(word);
    left -= w + space;
  }
  return [...lines, line.join(" ")];
}

/** Draws the lines centred as the game does (or from the left), tinted with `colour`, on a transparent canvas of exactly the text size. */
export function BitmapText({ font, text, colour, style, className, align = "centre" }: {
  font: Font;
  text: string;
  colour: string;
  align?: "centre" | "left";
  style?: React.CSSProperties;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(sheet !== null && rims !== null);
  const { w, h, lines } = measure(font, text);

  useEffect(() => {
    if (!ready) void loadSheet(font).then(() => setReady(true));
  }, [font, ready]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !sheet || !rims || !ready) return;
    /** The text from one of the two sheets. */
    const layer = (from: HTMLImageElement) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cx = c.getContext("2d")!;
      lines.forEach((line, row) => {
        let x = MARGIN + (align === "left" ? 0 : Math.floor((w - 2 * MARGIN - lineWidth(font, line)) / 2));
        for (const ch of line) {
          const g = font.glyphs[ch];
          if (!g) continue;
          cx.drawImage(from, g.x, g.y, g.w, g.h, x, MARGIN + row * font.lineHeight, g.w, g.h);
          x += g.w + font.spacing;
        }
      });
      return { c, cx };
    };
    // The ink is tinted in one go.
    const ink = layer(sheet);
    ink.cx.globalCompositeOperation = "source-in";
    ink.cx.fillStyle = colour;
    ink.cx.fillRect(0, 0, w, h);
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(layer(rims).c, 0, 0);
    ctx.drawImage(ink.c, 0, 0);
  }, [font, text, colour, align, ready, w, h]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} width={w} height={h} className={className} style={style} role="img" aria-label={text} />;
}
