// The boards "Damals – heute" and the glossary (tools/docs/remake/KONZEPT.md, "Einordnung").
// `public/assets/extras/context.json` holds them. A board is unlocked by a
// page of speech that contains one of its triggers, pieces of the original's
// text as they stand there. Plain functions, so that the tests can use them.

export type Link = { title: string; url: string };
export type Moment = { year: number; text: string };
export type Board = {
  id: string;
  title: string;
  /** Pieces of original text; a page of speech containing one unlocks the board. */
  triggers: string[];
  /** What the game says at this place, and who or what says it. */
  quote: string;
  speaker: string;
  /** The state of things in 1993/94 and today, and where the facts are from. Empty until the facts are checked. */
  then: string;
  now: string;
  source: string;
  /** What the board says without a source to back it; empty where everything is backed. */
  unproven: string;
  /** The pages behind `source`, as links below it. */
  links?: Link[];
  /** The board's dates for the timeline, each a statement of the board in short. */
  events?: Moment[];
  /** Set by hand once the user has approved the board's text. */
  approved: boolean;
};
/** A word of the game with its explanation. `triggers`: pieces of original text that show the game says it. `approved` is set by hand, like a board's. */
export type Term = { term: string; triggers: string[]; text: string; approved: boolean };
/** `timeline.approved` is set by hand like a board's, for the wording of all events together. */
export type ContextData = { boards: Board[]; glossary: Term[]; timeline?: { approved: boolean } };

/** The year the game is set in and came out; the timeline marks it. */
export const GAME_YEAR = 1994;
/** The events of the given boards in the order of time; within a year in the order of the boards. */
export const timeline = (boards: readonly Board[]): (Moment & { board: Board })[] =>
  boards.flatMap((board) => (board.events ?? []).map((event) => ({ ...event, board }))).sort((a, b) => a.year - b.year);

/** Relative to the logic directory, like every file the shell fetches. */
export const CONTEXT_FILE = "../../extras/context.json";
const UNLOCKED_KEY = "dunkle-schatten.context";

/** A text without the line breaks the game sets it in. */
export const flat = (text: string): string => text.replace(/\s+/g, " ").trim();

/** A placeholder in square brackets: a fact still to be looked up. */
const OPEN = /\[[^\]]*\]/;
/** A board is shown once its facts are written, with their source and nothing left to look up, and the user has approved it. */
export const written = (board: Board): boolean => board.approved && [board.then, board.now, board.source].every((text) => text && !OPEN.test(text));

/** A term is shown once its explanation is written and the user has approved it. */
export const explained = (term: Term): boolean => term.approved && Boolean(term.text);

/** The boards a page of speech unlocks. */
export function unlockedBy(boards: readonly Board[], page: string): string[] {
  const said = flat(page);
  return boards.filter((board) => board.triggers.some((trigger) => said.includes(trigger))).map((board) => board.id);
}

/** The boards unlocked so far; they stay across games, like an archive. */
export function loadUnlocked(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(UNLOCKED_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function storeUnlocked(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(UNLOCKED_KEY, JSON.stringify(ids));
  } catch {
    // not stored, the boards stay for this visit
  }
}
