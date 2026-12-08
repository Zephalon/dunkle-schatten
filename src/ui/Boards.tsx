// The boards "Damals – heute" and the glossary (tools/docs/KONZEPT.md,
// "Einordnung") as one overlay of the frame: a page per board the game has
// unlocked, and one for the glossary. The player opens it, it never
// interrupts the game. The running text is plain text of the page, not the
// game's font: the font has no "§" and no typographic quotes, and long text
// reads better.
import { memo } from "react";
import type { Font } from "./BitmapText";
import { FrameText, INK, Overlay, type OverlayPage } from "./FrameParts";
import { GAME_YEAR, explained, timeline, written, type Board, type ContextData } from "./context";

/** The parts of a board below the quote from the game. */
const PARTS = [
  { key: "then", label: "Damals" },
  { key: "now", label: "Heute" },
  { key: "source", label: "Quelle" },
  { key: "unproven", label: "Ohne Beleg" },
] as const satisfies readonly { key: keyof Board; label: string }[];

export const CONTEXT_ID = "ds-context";
const GLOSSARY = "glossar";
const TIMELINE = "zeitstrahl";

export const Boards = memo(function Boards({ font, data, unlocked, fresh, drafts, onSeen }: {
  font: Font;
  data: ContextData;
  /** Ids of the boards the game has unlocked, and of those not opened since. */
  unlocked: readonly string[];
  fresh: readonly string[];
  /** Also boards and terms whose text is not written yet (`?debug`). */
  drafts: boolean;
  onSeen: (id: string) => void;
}) {
  const boards = data.boards.filter((board) => drafts || written(board));
  const terms = data.glossary.filter((term) => drafts || explained(term));
  const open = boards.filter((board) => unlocked.includes(board.id));
  if (!boards.length && !terms.length) return null;
  const pages: OverlayPage[] = open.map((board) => ({
    id: board.id,
    title: board.title,
    fresh: fresh.includes(board.id),
    content: (
      <div className="ds-board">
        <blockquote>
          {board.quote} <cite>{board.speaker}</cite>
        </blockquote>
        {PARTS.filter(({ key }) => board[key]).map(({ key, label }) => (
          <section key={key}>
            <FrameText font={font} text={label} colour={INK.muted} align="left" />
            <p>{board[key]}</p>
            {key === "source" && Boolean(board.links?.length) && (
              <ul className="ds-links">
                {board.links!.map(({ title, url }) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noreferrer">{title}</a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    ),
  }));
  // The timeline grows with the boards: it shows the events of those the game has unlocked.
  const events = drafts || data.timeline?.approved ? timeline(open) : [];
  if (events.length) {
    const before = events.filter((event) => event.year < GAME_YEAR).length;
    const row = (event: (typeof events)[number], index: number) => (
      <li key={`${event.board.id}-${index}`}>
        <time>{event.year}</time>
        <p>
          {event.text} <a href={`#${event.board.id}`} data-board={event.board.id}>{event.board.title}</a>
        </p>
      </li>
    );
    pages.push({
      id: TIMELINE,
      title: `Zeitstrahl (${events.length})`,
      content: (go) => (
        <ol
          className="ds-timeline"
          onClick={(event) => {
            const board = (event.target as HTMLElement).closest<HTMLElement>("[data-board]")?.dataset.board;
            if (!board) return;
            event.preventDefault();
            go(board);
          }}
        >
          {events.slice(0, before).map(row)}
          <li className="ds-timeline__game">
            <time>{GAME_YEAR}</time>
            <p>Hier spielt „Dunkle Schatten“.</p>
          </li>
          {events.slice(before).map((event, index) => row(event, before + index))}
        </ol>
      ),
    });
  }
  if (boards.length > open.length) {
    const left = boards.length - open.length;
    pages.push({ id: "offen", title: `Noch offen (${left})`, content: <p className="ds-note">Das Spiel schaltet die Tafeln an ihren Stellen frei: {left} {left === 1 ? "wartet" : "warten"} noch.</p> });
  }
  if (terms.length) {
    pages.push({
      id: GLOSSARY,
      title: `Glossar (${terms.length})`,
      content: (
        <dl className="ds-glossary">
          {terms.map(({ term, text }) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }
  const label = `Einordnung (${open.length}/${boards.length})${fresh.length ? " neu" : ""}`;
  return <Overlay font={font} id={CONTEXT_ID} label={label} title="Einordnung" hint="Tafeln „Damals – heute“ und das Glossar" pages={pages} onShow={(id) => fresh.includes(id) && onSeen(id)} />;
});
