// The typing errors of the original put right (tools/docs/remake/KONZEPT.md, "Tippfehler").
// `public/assets/extras/fixes.json` maps a piece of the original's text,
// exactly as it stands there, to what it should read. The game data stays as
// it is: the shell corrects a text when it shows it, unless "Wie 1994" is on.
// Plain functions, so that the tests can bundle them (tools/_story.mjs).

export type Fixes = Record<string, string>;
export type Fix = (text: string) => string;
/** Relative to the logic directory, like every file the shell fetches. */
export const FIXES_FILE = "../../extras/fixes.json";

export const unfixed: Fix = (text) => text;

/** The function that corrects a text. Texts come again with every picture drawn, so what was corrected once is kept. */
export function fixer(fixes: Fixes): Fix {
  const wrong = Object.keys(fixes);
  if (!wrong.length) return unfixed;
  const pattern = new RegExp(wrong.map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const done = new Map<string, string>();
  return (text) => {
    let fixed = done.get(text);
    if (fixed === undefined) done.set(text, (fixed = text.replace(pattern, (piece) => fixes[piece])));
    return fixed;
  };
}
