// The way into the remake, in place of the game before the first start
// (tools/docs/remake/KONZEPT.md, "Einstieg und Inhaltshinweis"): first what
// the game is about and why it still matters, around its title picture, then
// why this remake exists, the content note and the choice between the
// extended game and the original. It is a page of its own, with running text
// of the page: the picture beside the text where the window is wide, above
// it on a phone; the texts can be read again in the frame. None of it is part
// of the game.
import { useState } from "react";
import type { Font } from "./BitmapText";
import { FrameText, INK, Key, type OverlayPage } from "./FrameParts";
import { IMAGES } from "./sheet";
import type { Preset } from "./settings";

/** Renamed with the choice of the version, so that it comes up once for everybody. */
const SEEN_KEY = "dunkle-schatten.entry";
/** What the key holds: the way in is done, or only the version is to be picked anew ("Neu starten"). */
const SEEN = { done: "1", pickAgain: "pick" } as const;
const NOTICE = {
  title: "Hinweis",
  text: "Dieses Spiel stammt von 1994. Es zeigt rassistische und behindertenfeindliche Beschimpfungen und einen Brandanschlag, um sich dagegenzustellen. Die Sprache der Figuren ist die ihrer Zeit.",
} as const;
/** The game's title picture from its intro (INTROS.DAT, picture 8). */
const TITLE_PICTURE = { file: `${IMAGES}screens/intros-8.png`, alt: "Titelbild des Spiels: ein Haus mit vernagelten Fenstern, davor lange Schatten" } as const;
/** The first page: the game itself. */
const GAME = {
  title: "Dunkle Schatten",
  kicker: "Ein Adventure von 1994",
  story: [
    "Sommerferien 1994. Karsten will mit seinen Freunden das Jugendzentrum fertig bauen, fünf Tage bleiben bis zur Einweihung.",
    "Er zieht durch die Stadt, um zu besorgen, was fehlt, und stößt dabei auf Fremdenhass: am Küchentisch, auf der Straße, in der Kneipe. Erst sind es Sprüche. Dann brennt ein Haus.",
  ],
  today: [
    "Das Spiel gehörte zur Kampagne FAIRSTÄNDNIS, mit der die Innenminister von Bund und Ländern gegen Fremdenhass warben. Es setzt auf Reden und Mut, nie auf Gewalt.",
    "Gut dreißig Jahre später klingen die Sprüche vertraut. Und die Frage ist dieselbe geblieben:",
  ],
  /** The question the page ends on, set apart in the game's font. */
  question: "Wer widerspricht?",
  go: "Weiter",
} as const;
/** The second page: the remake. */
const ABOUT = {
  title: "Warum dieses Remake?",
  text: [
    "Dunkle Schatten war eines der prägenden Spiele in meiner Jugend. Diese Fassung bringt das Spiel in den Browser, für alle, die 1994 noch nicht geboren waren.",
    "Die erweiterte Fassung lässt das Original stehen und legt Neues daneben: zusätzliche Gespräche, ein Notizbuch und Tafeln, die damals und heute nebeneinanderstellen.",
  ],
  /** The same at length, for the overlay of the frame. */
  more: [
    "Dunkle Schatten erschien 1994 und war eines der prägenden Spiele in meiner Jugend: ein Adventure, das von Rassismus und Ausgrenzung erzählt und davon, was es heißt zu widersprechen.",
    "Das Thema ist geblieben. Deshalb gibt es diese Fassung: Sie bringt das Spiel in den Browser, für alle, die 1994 noch nicht geboren waren.",
    "Die Fassung „Erweitert“ lässt das Original stehen und legt Neues daneben: zusätzliche Gespräche, ein Notizbuch und Tafeln, die damals und heute nebeneinanderstellen. So wird sichtbar, was sich seit den Neunzigern verändert hat und was nicht.",
    "Wer das Spiel so erleben will, wie es war, wählt „Original“.",
  ],
  back: "Zurück",
  contact: "hallo@dunkle-schatten.de",
} as const;
const IMPRINT = {
  name: "Fabian Prinz-Arnold",
  repo: "https://github.com/Zephalon/dunkle-schatten",
  origin: "Das Original: Dunkle Schatten, 1994.",
} as const;
/** The ways to play offered at the start, each a preset of the switches; the plain port stays behind `?preset=1994`. */
const VERSIONS: readonly { preset: Preset; label: string; hint: string }[] = [
  { preset: "standard", label: "Erweitert spielen", hint: "Neue Gespräche, Notizbuch mit Hinweisen, Tafeln „Damals – heute“" },
  { preset: "original", label: "Original spielen", hint: "Die Texte von 1994, mit Komfortfunktionen" },
];
const CHOICE_NOTE = "Die Wahl gilt für das ganze Spiel und seine Spielstände.";

/** True once the note has been confirmed; storage can be missing, then it comes up at every plain start. */
export function noticeSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === SEEN.done;
  } catch {
    return false;
  }
}

const mark = (value: string): void => {
  try {
    window.localStorage.setItem(SEEN_KEY, value);
  } catch {
    // shown again next time
  }
};

/** The next plain start asks for the version again, without telling the motive a second time. */
export const pickVersionAgain = (): void => mark(SEEN.pickAgain);

const motiveTold = (): boolean => {
  try {
    return window.localStorage.getItem(SEEN_KEY) === SEEN.pickAgain;
  } catch {
    return false;
  }
};

/** The overlay "Über das Spiel": the motive at length, the content note and the imprint. */
export function aboutPages(): OverlayPage[] {
  const mail = <a href={`mailto:${ABOUT.contact}`}>{ABOUT.contact}</a>;
  return [
    {
      id: "projekt",
      title: "Über das Projekt",
      content: (
        <div className="ds-note">
          {ABOUT.more.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>Fragen, Hinweise, Erinnerungen an das Spiel: {mail}</p>
        </div>
      ),
    },
    { id: "hinweis", title: NOTICE.title, content: <p className="ds-note">{NOTICE.text}</p> },
    {
      id: "impressum",
      title: "Impressum",
      content: (
        <div className="ds-note">
          <p>{IMPRINT.name}</p>
          <p>E-Mail: {mail}</p>
          <p>
            Quelltext: <a href={IMPRINT.repo} target="_blank" rel="noreferrer">{IMPRINT.repo.replace("https://", "")}</a>
          </p>
          <p>{IMPRINT.origin}</p>
        </div>
      ),
    },
  ];
}

/** The way in; `onDone` with the version picked, once the note has been read. */
const PAGES = ["game", "remake"] as const;

export function Notice({ font, onDone }: { font: Font; onDone: (preset: Preset) => void }) {
  const [told, setTold] = useState(motiveTold);
  const done = (preset: Preset) => {
    mark(SEEN.done);
    onDone(preset);
  };
  const turn = (to: boolean) => {
    setTold(to);
    window.scrollTo(0, 0);
  };
  const page = PAGES[Number(told)];
  const paragraphs = (texts: readonly string[], lead = false) => (
    <div className="ds-note" data-lead={lead || undefined}>
      {texts.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
  /** The keys that turn the page, and which of the two pages this is. */
  const foot = (keys: React.ReactNode) => (
    <footer className="ds-entry__foot">
      {keys}
      <span className="ds-entry__steps" aria-label={`Seite ${PAGES.indexOf(page) + 1} von ${PAGES.length}`}>
        {PAGES.map((name) => (
          <i key={name} data-current={name === page || undefined} />
        ))}
      </span>
    </footer>
  );
  return (
    <main className="ds-entry" data-page={page}>
      <figure className="ds-monitor ds-entry__picture">
        <img src={TITLE_PICTURE.file} alt={TITLE_PICTURE.alt} draggable={false} />
      </figure>
      {/* The key makes the text come in anew with each page. */}
      <div className="ds-entry__text" key={page}>
        {!told && (
          <>
            <header className="ds-entry__head">
              <FrameText font={font} text={GAME.kicker} colour={INK.muted} align="left" />
              <h1 className="ds-entry__title">
                <FrameText font={font} text={GAME.title} colour={INK.title} align="left" />
              </h1>
            </header>
            {paragraphs(GAME.story, true)}
            {paragraphs(GAME.today)}
            <p className="ds-entry__question">
              <FrameText font={font} text={GAME.question} colour={INK.text} align="left" />
            </p>
            {foot(<Key font={font} label={GAME.go} onClick={() => turn(true)} />)}
          </>
        )}
        {told && (
          <>
            <header className="ds-entry__head">
              <h1 className="ds-entry__title ds-entry__title--small">
                <FrameText font={font} text={ABOUT.title} colour={INK.title} align="left" />
              </h1>
            </header>
            {paragraphs(ABOUT.text, true)}
            <section className="ds-entry__notice">
              <FrameText font={font} text={NOTICE.title} colour={INK.muted} align="left" />
              {paragraphs([NOTICE.text])}
            </section>
            <div className="ds-entry__versions">
              {VERSIONS.map(({ preset, label, hint }) => (
                <div key={preset} className="ds-entry__version" data-preset={preset}>
                  <Key font={font} label={label} onClick={() => done(preset)} />
                  <p className="ds-note">{hint}</p>
                </div>
              ))}
            </div>
            <p className="ds-note ds-entry__aside">{CHOICE_NOTE}</p>
            {foot(<Key font={font} label={ABOUT.back} onClick={() => turn(false)} />)}
          </>
        )}
      </div>
    </main>
  );
}
