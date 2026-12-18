// The remake's own frame around the game screen: title, state of the game,
// inventory list, with Spiel+ Karsten's notebook and after the game the
// epilogue, and the settings: the few that are used often in the rail. What
// needs room opens as an overlay (`Overlay` in FrameParts.tsx): the other
// settings, the boards with the glossary, the epilogue, the notes about the game. The call log
// shows with `?debug`. It sits beside the screen on wide
// viewports and below it on narrow ones (src/index.css). Its look borrows the
// stone greys of the original panel and the game's font.

import type { Engine } from "../engine/engine";
import type { Font } from "./BitmapText";
import {
  Facts,
  FrameText,
  type Fact,
  INK,
  Key,
  Overlay,
  Panel,
  Steps,
  clock,
  confirmReload,
} from "./FrameParts";
import { Boards } from "./Boards";
import { explained, written, type ContextData } from "./context";
import { History, type Said } from "./History";
import { Saves } from "./Saves";
import { forgetResumes, type SlotId, type Slots } from "./savegame";
import { KEY_HELP } from "./keys";
import { Epilogue, Notebook, type Uncovered } from "./Notebook";
import { aboutPages, pickVersionAgain } from "./Notice";
import {
  OVERRIDDEN,
  VERSION_NAMES,
  effective,
  versionOf,
  type Settings,
} from "./settings";
import { cut, itemIcon, type UiAtlas } from "./sheet";
import { NewVersion } from "./NewVersion";

type Flag = {
  [K in keyof Settings]-?: Settings[K] extends boolean ? K : never;
}[keyof Settings];
type Switch = { key: Flag; label: string; hint: string };
/** "Einordnung" has its key once there is a board to show. */
const CONTEXT_SWITCH: Switch = {
  key: "context",
  label: "Einordnung",
  hint: "Tafeln „Damals – heute“ und Glossar im Rahmen; das Spiel schaltet sie an ihren Stellen frei",
};
const GAME_SWITCHES: readonly Switch[] = [
  {
    key: "comfort",
    label: "Komfort",
    hint: [
      "Bedienhilfen: Ein Klick beendet eine Textseite sofort.",
      ...KEY_HELP.map(([keys, does]) => `${keys}: ${does}`),
    ].join("\n"),
  },
  {
    key: "hotspotsAlways",
    label: "Hotspots zeigen",
    hint: "Die Marker der Hotspots bleiben stehen, auch ohne Leertaste; nur mit Komfort",
  },
  {
    key: "stayAfterTalk",
    label: "Im Raum bleiben",
    hint: "Karsten geht nach Gesprächen nicht von selbst hinaus",
  },
];
const PICTURE_SWITCHES: readonly Switch[] = [
  {
    key: "square",
    label: "Quadratische Pixel",
    hint: "Bild in 8:5 mit quadratischen Pixeln statt in 4:3 wie auf einem Röhrenmonitor",
  },
  {
    key: "scanlines",
    label: "Bildzeilen",
    hint: "Dunkle Zeilen zwischen den Bildzeilen wie auf einem Röhrenmonitor",
  },
];
const SOUND_SWITCHES: readonly Switch[] = [
  {
    key: "sound",
    label: "Ton",
    hint: "Geräusche und Musik; der Browser lässt sie erst nach dem ersten Klick zu",
  },
];
const TITLE = "Dunkle Schatten";
const SPEEDS = [1, 2, 4] as const;
/** Steps of the volume controls and what each control is called. */
const LEVELS = [0, 0.25, 0.5, 0.75, 1] as const;
const VOLUMES = [
  { key: "music", label: "Musik", hint: "Lautstärke der Musik" },
  { key: "effects", label: "Geräusche", hint: "Lautstärke der Geräusche" },
  {
    key: "master",
    label: "Gesamt",
    hint: "Lautstärke von Musik und Geräuschen zusammen",
  },
] as const;
const held: readonly string[] = OVERRIDDEN;
export const SETTINGS_ID = "ds-settings";
export const ABOUT_ID = "ds-about";

export function Frame({
  font,
  ui,
  engine,
  day,
  ticks,
  said,
  context,
  slots,
  onSave,
  onLoad,
  hints,
  onHint,
  log,
  settings,
  onChange,
  onFullscreen,
}: {
  font: Font;
  ui: UiAtlas;
  engine: Engine;
  day: number;
  /** Game ticks played so far. */
  ticks: number;
  /** What was said on this day. */
  said: readonly Said[];
  /** The boards "Damals – heute": their data, what is unlocked, and whether unwritten ones show. */
  context: {
    data: ContextData;
    unlocked: readonly string[];
    fresh: readonly string[];
    drafts: boolean;
    onSeen: (id: string) => void;
  };
  /** The remake's saved games, and what the keys of a slot do. */
  slots: Slots;
  onSave: (id: SlotId) => void;
  onLoad: (id: SlotId) => void;
  /** The hints of the notebook that are uncovered, and what its key does. */
  hints: Uncovered;
  onHint: (next: Uncovered) => void;
  /** Last engine calls that are not simulated; given with `?debug` only. */
  log?: readonly string[];
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  /** Missing where the browser has no fullscreen. */
  onFullscreen?: () => void;
}) {
  const facts: Fact[] = [["Ort", engine.room.name]];
  if (day > 0) facts.push(["Tag", String(day)]);
  facts.push(["Spielzeit", clock(ticks)]);
  if (engine.ended) facts.push(["Stand", "Ende"]);

  const switches = (list: readonly Switch[]) =>
    list.map(({ key, label, hint }) => (
      // "Wie 1994" holds these off; the lamp keeps showing what they are set to.
      <Key
        key={key}
        font={font}
        label={label}
        hint={hint}
        pressed={settings[key]}
        disabled={
          (settings.asIn1994 && held.includes(key)) ||
          (key === "hotspotsAlways" && !settings.comfort)
        }
        onClick={() => onChange({ [key]: !settings[key] })}
      />
    ));
  const reduced = effective(settings).reducedMotion;
  const hasContext =
    context.drafts ||
    context.data.boards.some(written) ||
    context.data.glossary.some(explained);
  const gameSwitches = hasContext
    ? [...GAME_SWITCHES, CONTEXT_SWITCH]
    : GAME_SWITCHES;
  const volume = (key: (typeof VOLUMES)[number]["key"]) => {
    const { label, hint } = VOLUMES.find((control) => control.key === key)!;
    return (
      <Steps
        key={key}
        font={font}
        label={label}
        hint={hint}
        values={LEVELS}
        value={settings.volume[key]}
        format={(level) => String(level * 4)}
        onPick={(level) =>
          onChange({ volume: { ...settings.volume, [key]: level } })
        }
      />
    );
  };
  const restart = () => {
    if (!confirmReload("Das Spiel von vorn beginnen?")) return;
    pickVersionAgain();
    forgetResumes();
    window.location.reload();
  };

  return (
    <div className="ds-rail">
      <header className="ds-title">
        <FrameText font={font} text={TITLE} colour={INK.title} />
        {/* The version is picked at the start and fixed for the game (src/ui/Notice.tsx). */}
        <span className="ds-title__sub" title="Die Fassung dieses Spiels; „Neu starten“ lässt sie neu wählen">
          <FrameText font={font} text={VERSION_NAMES[versionOf(settings)]} colour={INK.muted} />
        </span>
      </header>

      <div className="ds-group ds-group--info">
        <NewVersion font={font} />
        <Panel font={font} title="Stand">
          <Facts font={font} facts={facts} />
        </Panel>
        {effective(settings).plus && engine.plus?.frame && !engine.ended && (
          <Notebook font={font} task={engine.notebook} uncovered={hints} onUncover={onHint} />
        )}
        <Panel font={font} title={`Inventar (${engine.inventory.length})`}>
          {engine.inventory.length === 0 && (
            <FrameText font={font} text="leer" colour={INK.muted} />
          )}
          <ul className="ds-inventory">
            {engine.inventory.map((id) => {
              const icon = itemIcon(ui, engine.data.tables.items, id);
              return (
                <li key={id} className="ds-row ds-row--start">
                  <span
                    className="ds-inventory__icon"
                    style={
                      icon && {
                        ...cut(ui.icons, icon),
                        aspectRatio: `${icon.w} / ${icon.h}`,
                      }
                    }
                  />
                  <FrameText font={font} text={engine.nameOf(id)} />
                </li>
              );
            })}
          </ul>
        </Panel>
        <Saves
          font={font}
          slots={slots}
          comfort={effective(settings).comfort}
          ready={engine.canLoad && !engine.busy}
          onSave={onSave}
          onLoad={onLoad}
        />
        <History font={font} said={said} />
        <Panel font={font} title="Mehr">
          {engine.ended && <Epilogue font={font} boards={engine.epilogue()} />}
          {effective(settings).context && <Boards font={font} {...context} />}
          <Overlay font={font} label="Über das Spiel" id={ABOUT_ID} hint="Beweggrund, Inhaltshinweis, Impressum und Kontakt" pages={aboutPages()} />
        </Panel>
      </div>

      <div className="ds-group ds-group--options">
        <Panel font={font} title="Einstellungen">
          {switches(SOUND_SWITCHES)}
          {volume("master")}
          <Steps
            font={font}
            label="Tempo"
            hint="Die Spieluhr läuft schneller"
            values={SPEEDS}
            value={settings.speed}
            format={(speed) => `${speed}x`}
            onPick={(speed) => onChange({ speed })}
          />
          {onFullscreen && (
            <Key
              font={font}
              label="Vollbild"
              hint="Nur das Spielbild, zurück mit Esc"
              onClick={onFullscreen}
            />
          )}
          <Overlay
            font={font}
            label="Erweitert"
            title="Einstellungen"
            id={SETTINGS_ID}
            hint="Alle Schalter für Spiel, Ton und Bild"
          >
            <Panel font={font} title="Spiel">
              {switches(gameSwitches)}
            </Panel>
            <Panel font={font} title="Ton">
              {VOLUMES.filter(({ key }) => key !== "master").map(({ key }) =>
                volume(key),
              )}
            </Panel>
            <Panel font={font} title="Bild">
              {switches(PICTURE_SWITCHES)}
              <Key
                font={font}
                label="Effekte reduzieren"
                hint="Bildeffekte beim Raumwechsel als ruhige Blende; folgt der Einstellung des Systems, bis der Schalter benutzt wird"
                pressed={reduced}
                onClick={() => onChange({ reducedMotion: !reduced })}
              />
            </Panel>
          </Overlay>
          <Key
            font={font}
            label="Neu starten"
            hint="Das Spiel von vorn beginnen und die Fassung neu wählen"
            onClick={restart}
          />
        </Panel>
        {log && (
          <Panel
            font={font}
            title={`Engine-Aufrufe (${log.length})`}
            open={false}
          >
            <pre className="ds-log">
              {log.length ? log.join("\n") : "Noch keine."}
            </pre>
          </Panel>
        )}
      </div>
    </div>
  );
}
