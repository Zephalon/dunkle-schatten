// What was said on this day of the game, as a panel of the frame
// (tools/docs/remake/KONZEPT.md, "Gesprächsverlauf"). It only shows what the engine
// reported as pages of speech. Beside the panel the same lines stand as
// plain text for screen readers (same file, "Screenreader"): the panel's own lines are pictures.
import { memo, useEffect, useRef } from "react";
import { wrap, type Font } from "./BitmapText";
import { useFix } from "./FixContext";
import { FrameText, INK, Panel, RAIL_WIDTH } from "./FrameParts";

/** A page of speech as the history keeps it. */
export type Said = { id: number; text: string; speaker: string; room: string; colour: string };

/** Entries drawn; older ones of the day are kept but not shown. */
const SHOWN = 200;
/** Entries a screen reader finds in its region. */
const READ = 20;

/** The panel's element, for the key that opens it. */
export const HISTORY_ID = "ds-history";
const oneLine = (text: string) => text.split("\n").join(" ");

export const History = memo(function History({ font, said }: { font: Font; said: readonly Said[] }) {
  const list = useRef<HTMLOListElement>(null);
  // The newest line stays in view.
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [said]);
  const fix = useFix();
  const shown = said.slice(-SHOWN);
  return (
    <>
      <Panel font={font} id={HISTORY_ID} title={`Verlauf (${said.length})`} open={false}>
        {said.length === 0 && <FrameText font={font} text="Noch nichts gesagt." colour={INK.muted} />}
        <ol className="ds-history" ref={list} aria-hidden="true">
          {shown.map((entry, i) => {
            const head = [entry.speaker, entry.room].filter(Boolean).join(", ");
            const before = shown[i - 1];
            const sameHead = before && before.speaker === entry.speaker && before.room === entry.room;
            return (
              <li key={entry.id}>
                {!sameHead && head && <FrameText font={font} text={head} colour={INK.muted} align="left" />}
                <FrameText font={font} text={wrap(font, fix(oneLine(entry.text)), RAIL_WIDTH).join("\n")} colour={entry.colour} align="left" />
              </li>
            );
          })}
        </ol>
      </Panel>
      <div className="ds-sr" role="log" aria-live="polite" aria-label="Gesprächsverlauf">
        {said.slice(-READ).map((entry) => (
          <p key={entry.id}>{(entry.speaker ? entry.speaker + ": " : "") + fix(oneLine(entry.text))}</p>
        ))}
      </div>
    </>
  );
});
