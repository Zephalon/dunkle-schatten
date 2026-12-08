// Spiel+ in the frame: Karsten's notebook with his note and the hint for the
// task that is due, and after the game the boards "Was wurde aus ...?" (texts of
// tools/texte/rahmen.txt, logic in src/engine/plus/tasks.ts): on the game
// screen behind the credits, and to read again in an overlay. The notebook
// never interrupts the game, and its running text is plain text of the page.
import { useState } from "react";
import type { TaskText } from "../engine/plus/tasks";
import { wrap, type Font } from "./BitmapText";
import { FrameText, INK, Key, Overlay, Panel } from "./FrameParts";
import { read, write } from "./savegame";

export const NOTEBOOK_ID = "ds-notebook";
export const EPILOGUE_ID = "ds-epilogue";
const EPILOGUE_TITLE = "Ein Jahr später";
/** What the key that uncovers the hint says, and what stands above the hint. */
const HINT = { ask: "Was soll ich tun?", title: "Hinweis" } as const;
/** Where the hints uncovered for the task that is due are kept across visits. */
const HINTS_KEY = "dunkle-schatten.hints";
type Uncovered = { task: string; hints: number };

/** `task`: the one that is due, null when nothing is left to do. */
export function Notebook({ font, task }: { font: Font; task: TaskText | null }) {
  // The hint is uncovered by its key, and covered again with the next task.
  const [uncovered, setUncovered] = useState<Uncovered>(() => read<Uncovered>(HINTS_KEY) ?? { task: "", hints: 0 });
  const uncover = (next: Uncovered) => (write(HINTS_KEY, next), setUncovered(next));
  const hints = task && uncovered.task === task.name ? uncovered.hints : 0;
  return (
    <Panel font={font} id={NOTEBOOK_ID} title="Notizbuch">
      {!task && <FrameText font={font} text="Alles erledigt." colour={INK.muted} />}
      {task && (
        <div className="ds-note">
          <p>{task.note}</p>
          {task.hints.slice(0, hints).map((hint, i) => (
            <section key={i}>
              <FrameText font={font} text={HINT.title} colour={INK.muted} align="left" />
              <p>{hint}</p>
            </section>
          ))}
          {hints < task.hints.length && <Key font={font} label={HINT.ask} hint="Zeigt, was als Nächstes zu tun ist" onClick={() => uncover({ task: task.name, hints: hints + 1 })} />}
        </div>
      )}
    </Panel>
  );
}

type Told = readonly { title: string; paragraphs: string[] }[];

/** The boards of the epilogue as this game has turned out, to read again in an overlay of the frame. */
export function Epilogue({ font, boards }: { font: Font; boards: Told }) {
  if (!boards.length) return null;
  const pages = boards.map(({ title, paragraphs }) => ({
    id: title,
    title,
    content: (
      <div className="ds-note">
        {paragraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    ),
  }));
  return <Overlay font={font} id={EPILOGUE_ID} label={EPILOGUE_TITLE} hint="Was aus allen wurde" pages={pages} />;
}

/** Width of the epilogue's lines on the game screen, in its pixels. */
const SCREEN_WIDTH = 288;

/**
 * The epilogue on the game screen, after the credits: a board per page in
 * the game's font. `onDone` behind the last one.
 */
export function EpilogueScreen({ font, boards, onDone }: { font: Font; boards: Told; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const board = boards[at];
  const last = at === boards.length - 1;
  return (
    // Its clicks are its own: the game below is over.
    <div className="ds-layer ds-epilogue" onPointerDown={(event) => event.stopPropagation()}>
      <FrameText font={font} text={`${EPILOGUE_TITLE}: ${board.title}`} colour={INK.muted} />
      {board.paragraphs.map((paragraph, i) => (
        <FrameText key={i} font={font} text={wrap(font, paragraph, SCREEN_WIDTH).join("\n")} align="centre" />
      ))}
      <div className="ds-row">
        {at > 0 && <Key font={font} label="Zurück" onClick={() => setAt(at - 1)} />}
        <Key font={font} label={last ? "Ende" : `Weiter ${at + 1}/${boards.length}`} onClick={() => (last ? onDone() : setAt(at + 1))} />
      </div>
    </div>
  );
}
