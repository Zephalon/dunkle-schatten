// Provisional shell around the engine core. It makes the ported logic visible
// and clickable. Original already: room layers, objects, Karsten, panel bar,
// font, speech colours, speech position and duration, verb buttons and
// inventory on the panel. Still stand-ins: the mouse pointer, the look of a
// picked verb and the dialog choice. The frame around the screen is the
// remake's own (Frame.tsx).

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { SoundPlayer } from "../audio/player";
import type { Speech as Page } from "../engine/dialog";
import { Engine, VERB, type SaveGame } from "../engine/engine";
import { LOGIC_BASE, loadGameData, type GameData } from "../engine/data";
import { loadPlus } from "../engine/plus/load";
import type { PlusData } from "../engine/plus/variants";
import { ADDR } from "../engine/memory";
import { GLOBAL_HANDLERS } from "../engine/globals";
import { ROOM_MODULES, START_ROOM } from "../engine/rooms";
import { TICKS_PER_SECOND } from "../engine/walk";
import { BitmapText, MARGIN, lineWidth, measure, type Font } from "./BitmapText";
import { Choice, optionAt, optionPoints } from "./Choice";
import { FixContext, useFix } from "./FixContext";
import { FIXES_FILE, fixer, unfixed, type Fixes } from "./fixes";
import { CONTEXT_FILE, loadUnlocked, storeUnlocked, unlockedBy, type ContextData } from "./context";
import { FullScreen, startItemAt } from "./FullScreen";
import { Frame } from "./Frame";
import { HISTORY_ID, type Said } from "./History";
import { useGamepad } from "./gamepad";
import { DOUBLE_CLICK_MS, DRAG_START, FAST_FACTOR, KEYS, LONG_PRESS_MS, RECAP_MS, SPOTS_FLASH_MS } from "./keys";
import { thumbnail } from "./picture";
import { karstenCel, scenePieces, type Piece } from "./pieces";
import { SLOTS, loadConfig, loadResume, loadSavedGame, loadSlots, storeConfig, storeResume, storeSavedGame, storeSlots, type Slot, type SlotId } from "./savegame";
import { Menu, clickMenu, nextMenuPoint } from "./Menu";
import { Notice, noticeSeen } from "./Notice";
import { COVERED, EpilogueScreen, type Uncovered } from "./Notebook";
import { Pointer } from "./Pointer";
import { Recap, type Recalled } from "./Recap";
import { effective, applySettings, loadSettings, presetSettings, saveSettings, type Settings } from "./settings";
import { recoloured } from "./recolour";
import { IMAGES, cut, itemIcon, type UiAtlas } from "./sheet";
import { Spots } from "./Spots";
import { TransitionLayer } from "./Transition";

const SCREEN = { w: 320, h: 200, view: 128 } as const;
const FULL_SCALE = 256;
const LOG_LINES = 12;
/** Pages of speech the history keeps of a day. */
const HISTORY_LINES = 500;
/** Pages of speech a saved game keeps for the recap after loading. */
const RECAP_LINES = 3;
/** Hotspot class of a person (see `Hotspot.class`). */
const CLASS_PERSON = 2;
/** 320×200 stretched to 4:3 as a CRT showed mode 13h, or with square pixels. */
const ASPECT = { crt: "4 / 3", square: "8 / 5" } as const;
/** DS address of the day the story is in. */
const DAY = ADDR.DAY;
/** Speech box of the original (f_1269_0082): text plus padding, 10 px away from the speaker. */
const SPEECH = { padY: 6, gap: 10 } as const;
const KARSTEN_SLOT = 0;
const KARSTEN = "Karsten";
const QUERY = new URLSearchParams(window.location.search);
/** The intro plays at a plain start; any parameter in the address goes straight into the game unless `intro` is among them. */
const PLAIN_START = [...QUERY.keys()].length === 0;
const WITH_INTRO = QUERY.has("intro") || PLAIN_START;
/** One screen frame at 60 Hz; the clock is fed in these slices so that a faster clock plays the same game. */
const TICK_SLICE = 2;
/** `?debug` hands the engine to the page's scripts as `window.__ds` and keeps what was said and how long the game ran. */
type Debug = { engine: Engine; sound: SoundPlayer; said: string[]; ticks: number };

/** What the pointer rests on: a hotspot or item (`id`), a verb button, or a scroll arrow of the inventory. */
type Point = { x: number; y: number };
type Target = { id?: number; verb?: number; scroll?: "up" | "down"; at?: Point };
/** How the game screen was pressed: which mouse button, by a finger or not, and when. */
type Press = { button?: number; touch?: boolean; time?: number };
const NOTHING: Target = {};
/** The sign of loading the page brings along (index.html); it goes once the game's data is there. */
const LOADER_ID = "ds-loader";
/** `plus`: the texts of Spiel+, null where they were not built. */
type Assets = { data: GameData; ui: UiAtlas; font: Font; fixes: Fixes; context: ContextData; plus: PlusData | null };

const percent = (value: number, of: number) => `${(value / of) * 100}%`;
const rgb = (c: readonly number[]) => `rgb(${c.join(",")})`;
/** Places an element given in logical screen pixels. */
const box = (x: number, y: number, w: number, h: number): React.CSSProperties => ({
  left: percent(x, SCREEN.w),
  top: percent(y, SCREEN.h),
  width: percent(w, SCREEN.w),
  height: percent(h, SCREEN.h),
});

/** Where an event of the mouse or a finger is on the game screen `el`, in its logical pixels. */
const screenPoint = (el: Element, e: { clientX: number; clientY: number }) => {
  const rect = el.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * SCREEN.w, y: ((e.clientY - rect.top) / rect.height) * SCREEN.h };
};
/** Real time between two steps of the mouse wheel: a touchpad sends many events for one movement. */
const WHEEL_REST_MS = 80;

const fetchJson = (file: string) =>
  fetch(LOGIC_BASE + file).then((res) => {
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res.json();
  });

export function Game() {
  const [assets, setAssets] = useState<Assets | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noticed, setNoticed] = useState(() => !PLAIN_START || noticeSeen());

  useEffect(() => {
    // Spiel+ is worked into copies of the game's own texts, so it needs them; without its files the game is the port.
    const game = loadGameData(fetchJson);
    const texts = game.then((data) => loadPlus(fetchJson, data).catch(() => null));
    Promise.all([game, fetchJson("../images/ui.json"), fetchJson("../images/font.json"), fetchJson(FIXES_FILE), fetchJson(CONTEXT_FILE), texts])
      .then(
        ([data, ui, font, fixes, context, plus]) => setAssets({ data, ui, font, fixes, context, plus }),
        (e: Error) => setError(e.message),
      )
      .finally(() => document.getElementById(LOADER_ID)?.remove());
  }, []);

  if (error) {
    return <p className="ds-note">Extrahierte Daten fehlen ({error}). Erst `npm run extract` ausführen.</p>;
  }
  // Until then the page shows its own sign of loading (index.html).
  if (!assets) return null;
  // The way in (the game, the remake, content note, version) comes before the first plain start; an address with parameters goes straight to the game, as it skips the intro.
  return noticed ? <Play {...assets} /> : <Notice font={assets.font} onDone={(preset) => (saveSettings(presetSettings(preset, loadSettings())), setNoticed(true))} />;
}

/** The pieces of the room picture as elements, back to front. */
function Scene({ pieces }: { pieces: Piece[] }) {
  return (
    <>
      {pieces.map((p) => {
        const transform = p.mirrored ? "scaleX(-1)" : undefined;
        if (p.layer) return <img key={p.key} className="ds-layer ds-layer--room" src={p.url} alt="" draggable={false} />;
        if (p.cut) return <div key={p.key} className="ds-layer ds-karsten" style={{ ...box(p.x, p.y, p.w, p.h), ...cut(p.cut.sheet, p.cut.frame), transform }} />;
        return <img key={p.key} className="ds-layer" src={p.url} alt="" draggable={false} style={{ ...box(p.x, p.y, p.w, p.h), transform }} />;
      })}
    </>
  );
}

/** Top centre of the speaker's sprite, where the original hangs the speech text. */
function speakerAnchor(engine: Engine, ui: UiAtlas, slot: number): { x: number; y: number } {
  const w = engine.walker;
  if (slot === KARSTEN_SLOT && w && engine.speakerObject(slot) === null) {
    const { cel } = karstenCel(engine, ui.player);
    return { x: w.shown.x, y: w.shown.y - ((cel?.h ?? 0) * w.shown.scale) / FULL_SCALE };
  }
  const speaker = engine.speakerObject(slot) ?? engine.speakers[slot - 1];
  const actor = engine.actorList().find((a) => a.id === speaker);
  const actorSize = actor && engine.logic.sprites[actor.sprite];
  if (actor && actorSize) return { x: actor.x, y: actor.y - (actorSize.h * actor.scale) / FULL_SCALE };
  const drawn = engine.drawList().find((o) => o.id === speaker);
  const size = drawn && engine.logic.sprites[drawn.sprite];
  if (drawn && size) return { x: drawn.x + size.w / 2, y: drawn.y };
  return { x: SCREEN.w / 2, y: SCREEN.view / 2 };
}

/**
 * Where a text box goes (f_1269_0082, then cut to the picture by f_1269_0008):
 * centred on the anchor, "auto" above it if there is room and else below,
 * "above" always above, "centre" with its middle on the anchor.
 */
type TextBoxProps = { font: Font; text: string; colour: readonly number[]; anchor: { x: number; y: number }; place: "auto" | "above" | "centre"; kind: "speech" | "hint" };
function TextBox({ font, text: original, colour, anchor, place, kind }: TextBoxProps) {
  const text = useFix()(original);
  const size = measure(font, text);
  const height = size.h + SPEECH.padY;
  const above = anchor.y - height - SPEECH.gap;
  const top = place === "centre" ? anchor.y - height / 2 : place === "above" || above >= 0 ? above : anchor.y + SPEECH.gap;
  const x = Math.max(0, Math.min(SCREEN.w - size.w, anchor.x - size.w / 2));
  const y = Math.max(0, Math.min(SCREEN.view - size.h, top));
  return <BitmapText font={font} text={text} colour={rgb(colour)} className={`ds-layer ds-text ds-${kind}`} style={box(Math.round(x), Math.round(y), size.w, size.h)} />;
}

/** The sentence line (f_0c3f_0312): centred, each stretch in its colour. */
function Sentence({ engine, font }: { engine: Engine; font: Font }) {
  const runs = engine.sentenceRuns;
  const { y, colours } = engine.data.tables.sentence;
  // f_0c3f_0b3e measures the line as one text; f_0c3f_0312 then advances by width and letter spacing after every character, across the stretches too.
  let x = (SCREEN.w - lineWidth(font, runs.map((run) => run.text).join(""))) >> 1;
  return (
    <div className="ds-sentence" style={{ display: "contents" }} role="img" aria-label={engine.sentenceLine}>
      {runs.map((run, i) => {
        const size = measure(font, run.text);
        const at = x;
        if (run.text) x += lineWidth(font, run.text) + font.spacing;
        return <BitmapText key={i} font={font} text={run.text} colour={rgb(colours[run.colour])} className="ds-layer ds-text" style={box(at - MARGIN, y - MARGIN, size.w, size.h)} />;
      })}
    </div>
  );
}

/** One page of speech at its speaker. A speaker with a fixed place has the text centred on it. */
function Speech({ engine, ui, font, page }: { engine: Engine; ui: UiAtlas; font: Font; page: Page }) {
  const fixed = engine.speakerPlace(page.slot);
  const colours = engine.data.tables.speakerColours;
  return (
    <TextBox
      font={font}
      text={page.text}
      colour={colours[page.slot] ?? colours[KARSTEN_SLOT]}
      anchor={fixed ?? speakerAnchor(engine, ui, page.slot)}
      place={fixed ? "centre" : "auto"}
      kind="speech"
    />
  );
}

/** Who speaks in a slot, by name: Karsten, or the figure or thing of the room the slot stands for. */
function speakerName(engine: Engine, slot: number): string {
  const object = engine.speakerObject(slot) ?? (slot === KARSTEN_SLOT ? null : engine.speakers[slot - 1]);
  return object == null ? KARSTEN : (engine.logic.hotspots.find((h) => h.id === object)?.name ?? "");
}

/** Optional comfort: `?room=3` starts in that room, like the original's built-in room chooser. */
function startRoom(data: GameData): number {
  const wanted = Number(QUERY.get("room"));
  return data.rooms.some((r) => r.index === wanted) ? wanted : START_ROOM;
}

/** For trying out a scene: `?items=5,15` puts these things into the inventory first. */
function startItems(data: GameData): number[] {
  const wanted = (QUERY.get("items") ?? "").split(",").map(Number);
  return wanted.filter((id) => data.tables.items.some((item) => item.id === id));
}

/** For trying out a scene: `?set=2728:3,271c:2` writes state bytes (hex address, decimal value) first. */
function startState(): [number, number][] {
  const wanted = (QUERY.get("set") ?? "").split(",").filter(Boolean);
  return wanted.flatMap((pair) => {
    const [addr, value] = pair.split(":");
    const parsed: [number, number] = [parseInt(addr, 16), Number(value)];
    return parsed.every(Number.isInteger) ? [parsed] : [];
  });
}

/**
 * The game before its first morning, as a saved game. It stands for the game
 * of the first morning, until Karsten has left his room: the room of the start
 * plays the first morning whenever it is entered at story step 0, and that
 * begins the next day. A game saved there as it stands would come back a day late.
 */
function newGame(data: GameData, config: Engine["config"]): SaveGame {
  const fresh = new Engine(data, ROOM_MODULES, GLOBAL_HANDLERS);
  fresh.config = config;
  fresh.start(START_ROOM, true);
  return fresh.capture();
}
const FIRST_DAY = 1;

/** Key L: the history of the frame opens, or closes, and comes into view. */
function toggleHistory(): void {
  const panel = document.getElementById(HISTORY_ID) as HTMLDetailsElement | null;
  if (!panel) return;
  panel.open = !panel.open;
  if (panel.open) panel.scrollIntoView({ block: "nearest" });
}

function Play({ data, ui, font, fixes, context, plus }: Assets) {
  // The engine enters the start room at once, so every render sees a room.
  // Comfort: a plain start goes on where the last visit stopped, without intro and start menu; only such a start is kept for the next.
  const [engine, resumed] = useMemo(() => {
    const e = new Engine(data, ROOM_MODULES, GLOBAL_HANDLERS);
    e.savedGame = loadSavedGame();
    const config = loadConfig();
    if (config) e.config = config;
    applySettings(e, loadSettings(), plus);
    for (const item of startItems(data)) e.addItem(item);
    for (const [addr, value] of startState()) e.mem.set(addr, value);
    const last = PLAIN_START && effective(loadSettings()).comfort ? loadResume() : null;
    if (last && e.resume(last.game)) return [e, last] as const;
    e.start(startRoom(data), WITH_INTRO);
    return [e, null] as const;
  }, [data, plus]);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [log, setLog] = useState<string[]>([]);
  /** The credits are over and the epilogue of Spiel+ stands on the screen. */
  const [epilogue, setEpilogue] = useState(false);
  const [said, setSaid] = useState<Said[]>([]);
  /** The day `said` belongs to, and the number the next entry gets. */
  const history = useRef({ day: -1, next: 0 });
  const [slots, setSlots] = useState(loadSlots);
  const latestSlots = useRef(slots);
  /** Hotspots the player has looked at, as `room:id`; their markers are dimmed. */
  const [looked, setLooked] = useState<ReadonlySet<string>>(() => new Set());
  const latestLooked = useRef(looked);
  /** The hints of the notebook uncovered in this game. */
  const [hints, setHints] = useState(COVERED);
  const latestHints = useRef(hints);
  /** What a saved game recalls after loading, until the player goes on. */
  const [recap, setRecap] = useState<Recalled[] | null>(null);
  const latestSaid = useRef<Said[]>([]);
  /** The boards "Damals – heute" the game has unlocked, and those not opened since. */
  const [boards, setBoards] = useState(() => ({ unlocked: loadUnlocked(), fresh: [] as string[] }));
  const latestBoards = useRef(boards);
  latestBoards.current = boards;
  const seenBoard = useCallback((id: string) => setBoards((b) => (b.fresh.includes(id) ? { ...b, fresh: b.fresh.filter((other) => other !== id) } : b)), []);
  /** The picture as last drawn, for the small pictures of the saved games. */
  const drawn = useRef<Piece[]>([]);
  /** The day that was seen to begin, and which of the slots the shell fills by itself are still to be filled. */
  const dayBegun = useRef({ day: engine.mem.get(DAY), owed: false, roomOwed: false });
  /** True where the game can be saved and can take a saved game. */
  const ready = () => engine.canLoad && !engine.busy;
  /** The game as it stands, as a slot keeps it; `shot`: with its small picture. */
  const snapshot = (shot: boolean): Slot => {
    const firstMorning = engine.mem.get(DAY) === FIRST_DAY && engine.mem.get(ADDR.STORY) === 0 && engine.room.index === START_ROOM;
    return {
      game: firstMorning ? newGame(data, engine.config) : engine.capture(),
      day: engine.mem.get(DAY),
      room: engine.room.name,
      ticks: firstMorning ? 0 : played.current,
      shot: shot ? thumbnail(drawn.current) : null,
      looked: firstMorning ? [] : [...latestLooked.current],
      last: firstMorning ? [] : latestSaid.current.slice(-RECAP_LINES).map(({ speaker, text }) => ({ speaker, text })),
      hints: latestHints.current,
    };
  };
  /** The game as it stands goes into a slot. */
  const saveTo = (id: SlotId) => {
    latestSlots.current = { ...latestSlots.current, [id]: snapshot(true) };
    storeSlots(latestSlots.current);
    setSlots(latestSlots.current);
  };
  /** What a slot holds beside its game takes effect: time played, things looked at, the recap. */
  const adopt = (slot: Slot) => {
    played.current = slot.ticks;
    latestLooked.current = new Set(slot.looked);
    setLooked(latestLooked.current);
    showHints(slot.hints ?? COVERED);
    setRecap(slot.last?.length && effective(latest.current).comfort ? slot.last : null);
  };
  const showHints = (next: Uncovered) => {
    latestHints.current = next;
    setHints(next);
  };
  /** The game of a slot comes back. False if there is none or the game cannot take one now. */
  const loadFrom = (id: SlotId): boolean => {
    const slot = latestSlots.current[id];
    if (!slot || !ready() || !engine.loadGame(slot.game)) return false;
    adopt(slot);
    return true;
  };
  /** Comfort: the game as it stands is what the next visit goes on with; `owed` once something has happened since it was kept. */
  const resume = useRef({ owed: false });
  const keepResume = () => {
    if (!PLAIN_START || !ready() || !effective(latest.current).comfort) return;
    storeResume(snapshot(false));
    resume.current.owed = false;
  };
  const [settings, setSettings] = useState(loadSettings);
  const sound = useMemo(() => new SoundPlayer(loadSettings().sound, loadSettings().volume), [engine]);
  useEffect(() => sound.setOn(settings.sound), [sound, settings.sound]);
  useEffect(() => sound.setVolumes(settings.volume), [sound, settings.volume]);
  // The browser allows sound from the first click or key press on.
  useEffect(() => {
    const unlock = () => sound.unlock();
    const events = ["pointerdown", "keydown"] as const;
    events.forEach((type) => window.addEventListener(type, unlock));
    return () => events.forEach((type) => window.removeEventListener(type, unlock));
  }, [sound]);
  const debug = useMemo<Debug | null>(() => {
    if (!QUERY.has("debug")) return null;
    const hook: Debug = { engine, sound, said: [], ticks: 0 };
    Object.assign(window, { __ds: hook });
    return hook;
  }, [engine, sound]);
  // The latest switches, so that two changes before a redraw both count.
  const latest = useRef(settings);
  const change = (patch: Partial<Settings>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setSettings(next);
    saveSettings(next);
    applySettings(engine, next, plus);
  };
  const now = effective(settings);
  const speed = useRef(settings.speed);
  speed.current = settings.speed;
  /** Comfort: a key or button held makes the clock run faster. */
  const fast = useRef(false);
  useEffect(() => {
    if (!recap) return;
    const timer = window.setTimeout(() => setRecap(null), RECAP_MS);
    return () => window.clearTimeout(timer);
  }, [recap]);
  /** Game ticks played so far. */
  const played = useRef(0);
  // Fullscreen shows the monitor alone; the screen keeps its aspect ratio there (src/index.css).
  const monitor = useRef<HTMLDivElement>(null);
  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : monitor.current?.requestFullscreen());

  // Moves what the engine reported into the call log and redraws.
  const collect = () => {
    const out = engine.drain();
    sound.handle(out);
    for (const o of out) {
      if (o.kind === "saved") storeSavedGame(o.game);
      else if (o.kind === "config") storeConfig(o.config);
      // Leaving the game is starting it anew; the saved game stays, the game to go on with does not.
      // Behind the credits of a game played through, Spiel+ tells what became of everybody; the original ends here.
      else if (o.kind === "quit") {
        storeResume(null);
        if (engine.ended && engine.epilogue().length) setEpilogue(true);
        else window.location.reload();
      }
    }
    const calls = out.flatMap((o) => (o.kind === "call" ? [`${o.fn}(${o.args.join(", ")})`] : []));
    debug?.said.push(...out.flatMap((o) => (o.kind === "page" ? [o.text.replace(/\n/g, " ")] : [])));
    const colours = data.tables.speakerColours;
    const pages = out.flatMap((o): Said[] =>
      o.kind === "page" || o.kind === "background"
        ? [{ id: history.current.next++, text: o.text, speaker: speakerName(engine, o.slot), room: engine.room.name, colour: rgb(colours[o.slot] ?? colours[KARSTEN_SLOT]) }]
        : [],
    );
    // A page of speech may unlock a board; the archive is the shell's and no part of the game.
    const found = pages.flatMap((page) => unlockedBy(context.boards, page.text)).filter((id, i, all) => !latestBoards.current.unlocked.includes(id) && all.indexOf(id) === i);
    if (found.length) {
      const next = { unlocked: [...latestBoards.current.unlocked, ...found], fresh: [...latestBoards.current.fresh, ...found] };
      latestBoards.current = next;
      storeUnlocked(next.unlocked);
      setBoards(next);
    }
    const today = engine.mem.get(DAY);
    const restored = out.some((o) => o.kind === "restored");
    // The history is that of the day: a new day begins it anew, and so does another game.
    const sameDay = history.current.day === today && !restored;
    history.current.day = today;
    // A day that begins is saved as soon as the game waits for the player, and with comfort every room entered; what a saved game brought is neither.
    const begun = dayBegun.current;
    if (restored || begun.day !== today) Object.assign(begun, { day: today, owed: !restored && today > 0 });
    if (out.some((o) => o.kind === "room")) begun.roomOwed = !restored && today > 0;
    if ((begun.owed || begun.roomOwed) && ready()) {
      if (begun.owed) saveTo("day");
      if (begun.roomOwed && effective(latest.current).comfort) saveTo("room");
      Object.assign(begun, { owed: false, roomOwed: false });
    }
    // Whatever the player does keeps the game busy for a while; once it waits again, that is where the next visit goes on.
    if (!ready()) resume.current.owed = true;
    else if (resume.current.owed) keepResume();
    if (pages.length || !sameDay) {
      latestSaid.current = [...(sameDay ? latestSaid.current : []), ...pages].slice(-HISTORY_LINES);
      setSaid(latestSaid.current);
    }
    // A hotspot Karsten is looking at counts as looked at from here on.
    const doing = engine.acting;
    const seen = doing?.verb === VERB.LOOK && engine.hotspot(doing.object) ? `${engine.room.index}:${doing.object}` : null;
    if (seen && !latestLooked.current.has(seen)) {
      latestLooked.current = new Set(latestLooked.current).add(seen);
      setLooked(latestLooked.current);
    }
    if (calls.length) setLog((l) => [...l, ...calls].slice(-LOG_LINES));
    refresh();
  };

  // Show what entering the start room produced.
  useEffect(() => {
    if (resumed) adopt(resumed);
    collect();
  }, [engine]);
  // A page that is put away keeps the game once more, for the time played.
  useEffect(() => {
    const keep = () => document.hidden && keepResume();
    document.addEventListener("visibilitychange", keep);
    return () => document.removeEventListener("visibilitychange", keep);
  }, [engine]);

  // Game clock: real time is turned into whole game ticks.
  const live = useRef(collect);
  live.current = collect;
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const loop = (now: number) => {
      carry += ((now - last) * TICKS_PER_SECOND * speed.current * (fast.current ? FAST_FACTOR : 1)) / 1000;
      last = now;
      const ticks = Math.min(Math.floor(carry), TICKS_PER_SECOND);
      carry -= Math.floor(carry);
      // Time always passes: rooms wait on the clock while nothing else is under way.
      for (let rest = ticks; rest > 0; rest -= TICK_SLICE) engine.tick(Math.min(TICK_SLICE, rest));
      played.current += ticks;
      if (debug) debug.ticks += ticks;
      if (ticks > 0) live.current();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [engine, debug]);

  const { panel, items } = data.tables;
  // Before and after the game a full-screen picture covers the room; before it and under the menu of the start the room is not entered yet.
  const changes = engine.recolours;
  // Karsten's colours are not the room's: his sheet stays as it is.
  const pieces = (engine.screen || engine.dark ? [] : scenePieces(engine, ui)).map((p) => (p.cut ? p : { ...p, url: recoloured(p.url, changes, refresh) }));
  const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  /** Hotspots in the picture; on the panel the regions of the original (f_0c3f_0002). */
  const targetAt = ({ x, y }: Point): Target => {
    if (y < SCREEN.view) return { id: engine.hotspotAt(x, y)?.id, at: { x: Math.floor(x), y: Math.floor(y) } };
    const button = panel.buttons.find((r) => inside(r, x, y));
    if (button) return { verb: button.verb };
    const slot = panel.slots.find((r) => inside(r, x, y));
    if (slot) return { id: engine.shownInventory[slot.slot] };
    if (inside(panel.scroll.up, x, y)) return { scroll: "up" };
    if (inside(panel.scroll.down, x, y)) return { scroll: "down" };
    return NOTHING;
  };

  const { speech, options } = engine;
  const fix = useMemo(() => fixer(fixes), [fixes]);
  /** The options of a choice as the screen shows them. */
  const shownOptions = () => (engine.options ?? []).map(now.asIn1994 ? unfixed : fix);

  /** Where the game's pointer is on the screen, in its pixels; a finger has none. `at` is the same for what moves it without the mouse. */
  const [mouse, setMouse] = useState<Point | null>(null);
  const at = useRef<Point | null>(null);
  /** The pointer goes to a point and the engine learns what it is on; the menu has the screen to itself. */
  const pointTo = (point: Point, shown = true) => {
    at.current = point;
    setMouse(shown ? { x: Math.floor(point.x), y: Math.floor(point.y) } : null);
    engine.pointAt(engine.menu ? NOTHING : targetAt(point));
    refresh();
  };

  /** The thing of the picture last clicked and when, for the double click. */
  const lastClick = useRef({ id: 0, time: 0 });
  /** Comfort, fingers: the thing a tap has pointed at; the next tap on it carries the sentence out. */
  const tapped = useRef(0);
  /** A press on the game screen at a point of it: what a click of the original does, and the gestures of comfort around it. */
  /** Comfort: the signs of the hotspots, without names, after a click on nothing. */
  const [spotsFlashed, setSpotsFlashed] = useState(false);
  const flash = useRef(0);
  const flashSpots = () => {
    window.clearTimeout(flash.current);
    setSpotsFlashed(true);
    flash.current = window.setTimeout(() => setSpotsFlashed(false), SPOTS_FLASH_MS);
  };
  const press = (point: Point, { button = 0, touch = false, time = performance.now() }: Press = {}) => {
    setRecap(null);
    if (engine.screen) {
      if (engine.screen.menu) engine.clickStart(startItemAt(engine, font, point));
      else engine.click();
      return collect();
    }
    if (engine.menu) {
      clickMenu(engine, font, point);
      return collect();
    }
    if (engine.options) {
      // The mouse picks an option on the list itself (Choice.tsx); this is the way of keys and gamepad.
      const option = optionAt(engine, font, shownOptions(), point.y);
      if (option >= 0) engine.choose(option);
      return collect();
    }
    if (engine.click()) return; // a click shortens the page on screen
    const target = targetAt(point);
    // Comfort: a click on nothing in the picture shows for a moment where the things are.
    if (now.comfort && target.at && target.id === undefined) flashSpots();
    if (now.comfort && target.id) {
      // Comfort: a finger first points at a thing, as the mouse does on its way; the second tap is the click.
      if (touch && tapped.current !== target.id) {
        tapped.current = target.id;
        engine.pointAt(target);
        return collect();
      }
      // The second mouse button looks at a thing, and a second click on a thing of the picture lets Karsten arrive at once.
      if (button === 2) {
        engine.execute(VERB.LOOK, target.id);
        return collect();
      }
      const before = lastClick.current;
      lastClick.current = { id: target.at ? target.id : 0, time };
      // The second click is the hurry, not a click of its own: while the first one is still at work the original would take it for an interruption.
      const double = target.at && before.id === target.id && time - before.time < DOUBLE_CLICK_MS;
      if (double && (engine.arriveNow() || engine.busy)) return collect();
    }
    tapped.current = 0;
    // A finger taps without having pointed first: the engine learns here what the click is on, as the mouse has told it on its way.
    if (touch) engine.pointAt(target);
    if (target.verb) engine.clickVerb(target.verb);
    else if (target.scroll) engine.scrollInventory(target.scroll === "down", button === 2);
    else if (target.id) engine.clickThing(target.id);
    collect();
  };

  /** Comfort: an item of the panel that is held down (a click when let go, or dragged onto a thing), and where it is while dragged. */
  const heldItem = useRef<{ id: number; from: Point } | null>(null);
  const [dragged, setDragged] = useState<{ id: number; at: Point } | null>(null);
  /** Fingers on the screen, and the timer of the one that rests on a thing. */
  const fingers = useRef(new Set<number>());
  const longPress = useRef(0);
  const [spotsHeld, setSpotsHeld] = useState(false);
  const letGo = () => {
    window.clearTimeout(longPress.current);
    heldItem.current = null;
    setDragged(null);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const point = screenPoint(e.currentTarget, e);
    const held = heldItem.current;
    const moved = held && Math.hypot(point.x - held.from.x, point.y - held.from.y) > DRAG_START;
    if (moved) window.clearTimeout(longPress.current);
    if (held && (moved || dragged)) setDragged({ id: held.id, at: point });
    pointTo(point, e.pointerType === "mouse");
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const point = screenPoint(e.currentTarget, e);
    const touch = e.pointerType === "touch";
    if (touch) fingers.current.add(e.pointerId);
    // Comfort: two fingers show the hotspots, and neither of them clicks.
    if (fingers.current.size > 1) {
      letGo();
      return setSpotsHeld(now.comfort);
    }
    const target = targetAt(point);
    const waiting = now.comfort && !engine.screen && !engine.menu && !engine.options && !engine.talking && target.id !== undefined;
    // Comfort: a finger that rests on a thing looks at it.
    if (waiting && touch) {
      const id = target.id as number;
      longPress.current = window.setTimeout(() => {
        heldItem.current = null;
        tapped.current = 0;
        engine.execute(VERB.LOOK, id);
        live.current();
      }, LONG_PRESS_MS);
    }
    // Comfort: an item of the panel waits for the button to come up, as it may be dragged.
    if (waiting && !target.at && e.button === 0) {
      // The capture keeps the drag alive outside the screen; an event made by a script has no pointer to capture.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      heldItem.current = { id: target.id as number, from: point };
      return;
    }
    press(point, { button: e.button, touch, time: e.timeStamp });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const touch = e.pointerType === "touch";
    if (fingers.current.delete(e.pointerId)) setSpotsHeld(false);
    const held = heldItem.current;
    const wasDragged = dragged;
    letGo();
    if (!held) return;
    if (!wasDragged) return press(held.from, { touch, time: e.timeStamp });
    // Dropped on a figure the item is given, on anything else it is used with it.
    const target = targetAt(screenPoint(e.currentTarget, e));
    if (target.id && target.id !== held.id) engine.execute(engine.hotspot(target.id)?.class === CLASS_PERSON ? VERB.TAKE_OR_GIVE : VERB.USE_WITH, held.id, target.id);
    collect();
  };

  // The mouse wheel over the inventory of the panel scrolls it like the arrows beside it, one item a step.
  const screen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    let last = 0;
    const inventory = Math.min(...panel.slots.map((slot) => slot.x));
    const onWheel = (e: WheelEvent) => {
      const { x, y } = screenPoint(el, e);
      if (y < SCREEN.view || x < inventory || e.deltaY === 0 || engine.screen || engine.menu || engine.options || engine.talking) return;
      // The page does not scroll while the wheel is over the inventory. React's own wheel handler could not prevent that.
      e.preventDefault();
      if (e.timeStamp - last < WHEEL_REST_MS) return;
      last = e.timeStamp;
      engine.scrollInventory(e.deltaY > 0);
      live.current();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [engine, panel]);

  /** Where Tab goes with comfort: the options of a choice, else the things of the picture in the original's order, the verbs and the items of the panel. */
  const stops = (): { target: Target; at: Point }[] => {
    if (engine.options) return optionPoints(engine, font, shownOptions()).map((point) => ({ target: NOTHING, at: point }));
    const centre = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
    const things: { target: Target; at: Point }[] = [];
    for (let next = engine.nextThing(0); next && !things.some((stop) => stop.target.id === next?.id); next = engine.nextThing(next.id)) {
      things.push({ target: { id: next.id, at: { x: next.x, y: next.y } }, at: { x: next.x, y: next.y } });
    }
    return [
      ...things,
      ...verbButtons.map((button) => ({ target: { verb: button.verb }, at: centre(button) })),
      ...engine.shownInventory.map((id, slot) => ({ target: { id }, at: centre(panel.slots[slot]) })),
    ];
  };
  /** The pointer jumps to the next stop, or the one before. */
  const step = (direction: 1 | -1) => {
    const all = stops();
    if (!all.length) return;
    const here = at.current;
    const current = all.findIndex((stop) => here && Math.floor(here.x) === stop.at.x && Math.floor(here.y) === stop.at.y);
    pointTo(all[current < 0 ? (direction > 0 ? 0 : all.length - 1) : (current + direction + all.length) % all.length].at);
  };

  /** The two keys of the original's main loop: Esc for the options menu, Tab to send the pointer to the next hotspot. */
  /** The panel's verb buttons row by row, as the keys 1 to 6 count them. */
  /** Comfort, not in the original: the verb button under the pointer lights up while the panel takes clicks, and the button of the picked verb stays marked. */
  const panelShows = now.comfort && !options && !engine.menu && !engine.screen;
  const hoveredVerb = panelShows && mouse && !engine.talking ? panel.buttons.find((r) => inside(r, mouse.x, mouse.y)) : undefined;
  const chosenVerb = panelShows ? panel.buttons.find((r) => r.verb === engine.chosenVerb) : undefined;
  const verbButtons = useMemo(() => [...panel.buttons].sort((a, b) => a.y - b.y || a.x - b.x), [panel]);
  /** The keys of "Komfort" (keys.ts). True if the key was one of them. */
  const comfortKey = (e: React.KeyboardEvent<HTMLDivElement>): boolean => {
    if (!now.comfort || engine.screen || e.ctrlKey || e.metaKey || e.altKey) return false;
    const verb = verbButtons[(KEYS.verbs as readonly string[]).indexOf(e.key)];
    if (e.key === KEYS.spots) setSpotsHeld(true);
    else if (e.key.toLowerCase() === KEYS.fast) fast.current = true;
    else if (e.key === KEYS.act && at.current) press(at.current);
    else if (e.key === "Tab" && !engine.menu) step(e.shiftKey ? -1 : 1);
    else if (e.key.toLowerCase() === KEYS.history) toggleHistory();
    else if (e.key === KEYS.quickSave) {
      if (ready()) saveTo("quick");
    } else if (e.key === KEYS.quickLoad) loadFrom("quick");
    else if (verb && !engine.menu && !engine.options) engine.clickVerb(verb.verb);
    else return false;
    return true;
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (recap) setRecap(null);
    if (comfortKey(e)) {
      e.preventDefault();
      return collect();
    }
    if (engine.screen || (e.key !== "Escape" && e.key !== "Tab") || e.shiftKey) return;
    e.preventDefault();
    if (e.key === "Escape") engine.pressEscape();
    else if (engine.menu) {
      if (engine.menu.question === null) pointTo(nextMenuPoint(engine, font, mouse));
    } else {
      const next = engine.nextThing((mouse && mouse.y < SCREEN.view && engine.hotspotAt(mouse.x, mouse.y)?.id) || 0);
      if (next) pointTo(next);
    }
    collect();
  };
  const onKeyUp = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === KEYS.spots) setSpotsHeld(false);
    if (e.key.toLowerCase() === KEYS.fast) fast.current = false;
  };
  const onBlur = () => {
    setSpotsHeld(false);
    fast.current = false;
  };

  useGamepad(now.comfort, {
    move: (dx, dy) => {
      const from = at.current ?? { x: SCREEN.w / 2, y: SCREEN.view / 2 };
      pointTo({ x: Math.max(0, Math.min(SCREEN.w - 1, from.x + dx)), y: Math.max(0, Math.min(SCREEN.h - 1, from.y + dy)) });
    },
    click: () => at.current && press(at.current),
    look: () => at.current && press(at.current, { button: 2 }),
    step,
    menu: () => {
      if (!engine.screen) engine.pressEscape();
      collect();
    },
    spots: setSpotsHeld,
    fast: (held) => (fast.current = held),
  });

  const day = engine.mem.get(DAY);
  const draggedIcon = dragged && itemIcon(ui, items, dragged.id);
  drawn.current = pieces;
  const loadSlot = (id: SlotId) => {
    const slot = slots[id];
    const name = SLOTS.find((s) => s.id === id)?.name;
    if (slot && window.confirm(`${name} laden (Tag ${slot.day}, ${slot.room})? Was nicht gespeichert ist, geht verloren.`) && loadFrom(id)) collect();
  };

  return (
    // The typing errors of the original stay only with "Wie 1994".
    <FixContext.Provider value={now.asIn1994 ? unfixed : fix}>
    <div
      className="ds-stage"
      style={{ "--aspect": settings.square ? ASPECT.square : ASPECT.crt } as React.CSSProperties}
      data-room={engine.room.name}
      data-day={day}
      data-scanlines={settings.scanlines || undefined}
      data-reduced={now.reducedMotion || undefined}
      data-plate={now.comfort || undefined}
    >
      <div className="ds-monitor" ref={monitor}>
        <div className="ds-screen" ref={screen} tabIndex={0} onKeyDown={onKeyDown} onKeyUp={onKeyUp} onBlur={onBlur} data-talking={engine.talking || undefined} data-busy={engine.busy || undefined} onPointerMove={onPointerMove}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={(e) => {
            fingers.current.delete(e.pointerId);
            letGo();
          }}
          onPointerLeave={() => setMouse(null)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Scene pieces={pieces} />
          <img className="ds-layer ds-layer--panel" src={IMAGES + ui.panel.file} alt="" draggable={false} />
          {chosenVerb && <div className="ds-layer ds-verb-chosen" style={box(chosenVerb.x, chosenVerb.y, chosenVerb.w, chosenVerb.h)} />}
          {hoveredVerb && <div className="ds-layer ds-verb-hover" style={box(hoveredVerb.x, hoveredVerb.y, hoveredVerb.w, hoveredVerb.h)} />}
          {!engine.talking && !engine.menu && <Sentence engine={engine} font={font} />}
          <div className="ds-sr" aria-live="polite">{engine.talking || engine.menu || engine.screen ? "" : engine.sentenceLine}</div>
          {!options &&
            engine.shownInventory.map((id, slot) => {
              const icon = itemIcon(ui, items, id);
              const at = panel.slots[slot];
              return icon && <div key={id} className="ds-layer ds-item" title={engine.nameOf(id)} style={{ ...box(at.x, at.y, icon.w, icon.h), ...cut(ui.icons, icon) }} />;
            })}
          {now.comfort && (spotsHeld || spotsFlashed || now.hotspotsAlways) && <Spots engine={engine} font={font} box={box} named={spotsHeld || now.hotspotsAlways} seen={(id) => looked.has(`${engine.room.index}:${id}`)} />}
          {engine.backgroundSpeech && <Speech engine={engine} ui={ui} font={font} page={engine.backgroundSpeech} />}
          {speech && <Speech engine={engine} ui={ui} font={font} page={speech} />}
          {engine.hint && <TextBox font={font} text={engine.hint.text} colour={engine.data.tables.hintColour} anchor={engine.hint} place="above" kind="hint" />}
          <Menu engine={engine} font={font} box={box} mouse={mouse} />
          <TransitionLayer engine={engine} pieces={pieces} reduced={now.reducedMotion} />
          <Choice engine={engine} font={font} box={box} mouse={mouse} highlight={now.comfort ? engine.data.tables.hintColour : undefined} onChoose={(option) => {
            engine.choose(option);
            collect();
          }} />
          {recap && !engine.screen && <Recap font={font} lines={recap} box={box} />}
          <FullScreen engine={engine} font={font} mouse={mouse} />
          {epilogue && <EpilogueScreen font={font} boards={engine.epilogue()} onDone={() => window.location.reload()} />}
          {dragged && draggedIcon && <div className="ds-layer ds-dragged" style={{ ...box(dragged.at.x - draggedIcon.w / 2, dragged.at.y - draggedIcon.h / 2, draggedIcon.w, draggedIcon.h), ...cut(ui.icons, draggedIcon) }} />}
          <Pointer engine={engine} ui={ui} at={mouse} box={box} lit={now.hotspotsAlways && !engine.menu && !engine.screen && Boolean(mouse && mouse.y < SCREEN.view && engine.hotspotAt(mouse.x, mouse.y))} />
        </div>
      </div>
      <Frame
        font={font}
        ui={ui}
        engine={engine}
        day={day}
        ticks={played.current}
        said={said}
        context={{ data: context, ...boards, drafts: QUERY.has("debug"), onSeen: seenBoard }}
        hints={hints}
        onHint={(next) => (showHints(next), keepResume())}
        slots={slots}
        onSave={saveTo}
        onLoad={loadSlot}
        log={QUERY.has("debug") ? log : undefined}
        settings={settings}
        onChange={change}
        onFullscreen={document.fullscreenEnabled ? fullscreen : undefined}
      />
    </div>
    </FixContext.Provider>
  );
}
