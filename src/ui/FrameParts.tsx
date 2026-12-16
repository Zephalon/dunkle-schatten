// The parts the panels of the remake's frame are built from (Frame.tsx and
// the panels with a file of their own): text in the game's font, a folding
// box, keys and rows of keys.
import { useRef, useState } from "react";
import { TICKS_PER_SECOND } from "../engine/walk";
import { BitmapText, measure, type Font } from "./BitmapText";

/** Width of a line of running text in a panel, in pixels of the font: what fits into the narrowest rail. */
export const RAIL_WIDTH = 128;
/** Colours of the frame's texts, taken from the palette of the original panel. */
export const INK = { title: "#dcd8d8", text: "#fcfcfc", muted: "#a09c94" } as const;

/** A line in the game's own font; its size is `--px` CSS pixels per font pixel (src/index.css). */
export function FrameText({ font, text, colour = INK.text, align }: { font: Font; text: string; colour?: string; align?: "centre" | "left" }) {
  const { w, h } = measure(font, text);
  return (
    <BitmapText font={font} text={text} colour={colour} align={align} className="ds-text ds-frame-text" style={{ "--w": w, "--h": h } as React.CSSProperties} />
  );
}

/** A box of the frame; its head folds it. */
export function Panel({ font, title, open = true, id, children }: { font: Font; title: string; open?: boolean; id?: string; children: React.ReactNode }) {
  return (
    <details className="ds-panel" id={id} open={open || undefined}>
      <summary className="ds-panel__head">
        <FrameText font={font} text={title} colour={INK.title} />
      </summary>
      <div className="ds-panel__body">{children}</div>
    </details>
  );
}

/** A page of an overlay: its entry in the list, and what it shows. `fresh` marks one not opened yet. */
/** `content` as a function gets `go`, which shows another page of the overlay. */
export type OverlayPage = { id: string; title: string; fresh?: boolean; content: React.ReactNode | ((go: (id: string) => void) => React.ReactNode) };

/**
 * A key of the rail that opens a window over the page, for everything the
 * rail is too narrow for: either `children`, or `pages` with a list to pick
 * from. Esc, its key "Schließen" and a click beside it close it. Its content
 * stays in the page while it is closed. `onShow` names each page shown.
 */
export function Overlay({ font, label, hint, title = label, id, pages, onShow, children }: {
  font: Font;
  label: string;
  hint?: string;
  title?: string;
  id?: string;
  pages?: readonly OverlayPage[];
  onShow?: (page: string) => void;
  children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const page = pages?.find((entry) => entry.id === picked) ?? pages?.[0];
  const show = (entry: OverlayPage) => {
    setPicked(entry.id);
    onShow?.(entry.id);
  };
  const go = (id: string) => {
    const entry = pages?.find((other) => other.id === id);
    if (entry) show(entry);
  };
  const open = () => {
    dialog.current?.showModal();
    // What is new comes first.
    const first = pages?.find((entry) => entry.fresh) ?? page;
    if (first) show(first);
  };
  return (
    <>
      <Key font={font} label={`${label} ...`} hint={hint} onClick={open} />
      <dialog ref={dialog} id={id} className="ds-overlay" data-pages={pages ? "" : undefined} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
        <header className="ds-overlay__head">
          <FrameText font={font} text={title} colour={INK.title} />
          <Key font={font} label="Schließen" onClick={() => dialog.current?.close()} />
        </header>
        {pages && page ? (
          <div className="ds-overlay__pages">
            <nav className="ds-overlay__list">
              {pages.map((entry) => (
                <button key={entry.id} type="button" className="ds-overlay__entry" aria-current={entry.id === page.id || undefined} data-fresh={entry.fresh || undefined} onClick={() => show(entry)}>
                  <FrameText font={font} text={entry.title} colour={entry.id === page.id ? INK.text : INK.muted} align="left" />
                </button>
              ))}
            </nav>
            <article className="ds-overlay__page" data-page={page.id}>
              <FrameText font={font} text={page.title} colour={INK.title} align="left" />
              {typeof page.content === "function" ? page.content(go) : page.content}
            </article>
          </div>
        ) : (
          <div className="ds-overlay__body">{children}</div>
        )}
      </dialog>
    </>
  );
}

/** A button in the manner of the panel's verb buttons; with `pressed` given it is a switch with a lamp. */
export function Key({ font, label, hint, pressed, disabled, onClick }: { font: Font; label: string; hint?: string; pressed?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="ds-key" aria-pressed={pressed} disabled={disabled} title={hint} onClick={onClick}>
      {pressed !== undefined && <span className="ds-key__lamp" />}
      <FrameText font={font} text={label} />
    </button>
  );
}

/** Keys a row can take with their lamps; a longer row marks the pressed key with a bar instead (src/index.css). */
const WITH_LAMPS = 3;
/** A row of keys of which one is pressed: a value picked from a few. */
export function Steps<T extends number>({ font, label, hint, values, value, format, onPick }: {
  font: Font;
  label: string;
  hint: string;
  values: readonly T[];
  value: number;
  format: (value: T) => string;
  onPick: (value: T) => void;
}) {
  return (
    <div className="ds-row">
      <FrameText font={font} text={label} colour={INK.muted} />
      <div className="ds-keys" data-tight={values.length > WITH_LAMPS || undefined} title={hint}>
        {values.map((v) => (
          <Key key={v} font={font} label={format(v)} pressed={value === v} onClick={() => onPick(v)} />
        ))}
      </div>
    </div>
  );
}

export type Fact = [name: string, value: string];
/** Names with their values, one pair a row. */
export function Facts({ font, facts }: { font: Font; facts: readonly Fact[] }) {
  return (
    <dl className="ds-facts">
      {facts.map(([name, value]) => (
        <div key={name} className="ds-row">
          <dt><FrameText font={font} text={name} colour={INK.muted} /></dt>
          <dd><FrameText font={font} text={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Asks before the page is loaded again; false if the player says no. */
export const confirmReload = (question: string) => window.confirm(`${question} Was nicht gespeichert ist, geht verloren.`);

const two = (n: number) => String(n).padStart(2, "0");
/** Game ticks as h:mm:ss. */
export function clock(ticks: number): string {
  const seconds = Math.floor(ticks / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}
