// The playthrough both story tests share: the steps of tools/_walkthrough.mjs
// turned into what a player does (travel over the map, talk, take, use,
// give). How that is done is up to a driver: _playthrough.mjs calls the
// engine, ui_story.mjs clicks in the browser.
//
// A driver has
//   snapshot(addrs)   { room: { index, name }, mem: { addr: byte }, inventory: [id], hotspots: [{ id, name }], ended, said, task }
//   act(verb, ...ids) picks a verb and one or two things
//   run(answers)      lets the game come to rest; a choice gets the next of `answers` (the first option otherwise)
//   lines(from)       what was said from line `from` on
//   failed(label)     optional, called before a failure ends the run
// Any of them may be async.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;
const MAP = 1;
const FIRST_PLACE = 200;
const PLACE_STATE = 0x26f6;
const ROOMS = 60;
const JZ_PLACE = 8;
const JZ_VARIANT = 0x2730;
const MAP_ITEM = "Landkarte";

let bundles = 0;

/** The presets a story test plays: all of them, or those of `--preset=a,b`. */
/**
 * The option to take at a choice. An answer given as text is kept until an
 * option begins with it and wins then, so it holds where Spiel+ adds options;
 * otherwise the next index of `answers` counts, the first option without one.
 */
export function pickAnswer(answers, options) {
  for (const [i, answer] of answers.entries()) {
    if (typeof answer !== "string") continue;
    const at = options.findIndex((o) => o.replace(/\n/g, " ").startsWith(answer));
    if (at < 0) continue;
    answers.splice(i, 1);
    return at;
  }
  const next = answers.findIndex((a) => typeof a === "number");
  return Math.min(next < 0 ? 0 : answers.splice(next, 1)[0], options.length - 1);
}

export function presets({ E }, flags = process.argv) {
  const wanted = flags.find((a) => a.startsWith("--preset="))?.split("=")[1].split(",");
  const unknown = wanted?.filter((name) => !E.PRESET_NAMES.includes(name)) ?? [];
  if (unknown.length) throw new Error(`unknown preset ${unknown.join(", ")}; there are ${E.PRESET_NAMES.join(", ")}`);
  return wanted ?? E.PRESET_NAMES;
}

/**
 * The engine modules bundled for Node, and the game data read from the extracted files.
 * Every call after the first imports the bundle anew: room modules keep state in module
 * variables and some rewrite the loaded data, so a second game needs its own copy of both.
 * `bundle: false` takes the bundle as another process has just written it.
 */
export async function loadEngine({ bundle = true } = {}) {
  const outfile = ROOT + "tools/_engine.bundle.mjs";
  if (!bundles && bundle) await build({
    stdin: {
      contents: `export * from "./src/engine/engine"; export * from "./src/engine/data";
        export * from "./src/engine/globals"; export * from "./src/engine/rooms"; export * from "./src/engine/memory";
        export * from "./src/ui/settings"; export * from "./src/ui/fixes";
        export * from "./src/engine/plus/load"; export * from "./src/engine/plus/patch"; export * from "./src/engine/plus/variants"; export * from "./src/engine/plus/conditions"; export * from "./src/engine/plus/scenes"; export * from "./src/engine/plus/tasks";`,
      resolveDir: ROOT,
      loader: "ts",
    },
    bundle: true, format: "esm", platform: "node", outfile, logLevel: "silent",
  });
  const E = await import(`${pathToFileURL(outfile).href}?game=${++bundles}`);
  const LOGIC = ROOT + "public/assets/extracted/logic/";
  const read = async (file) => JSON.parse(await readFile(new URL(file, "file://" + LOGIC), "utf8"));
  const data = await E.loadGameData(read);
  const plus = await E.loadPlus(read, data);
  return { E, data, plus };
}

/**
 * A driver that calls the engine: a new game, and what was said in it so far.
 * `checked` refuses to act on a hotspot another one covers completely; `preset` names the
 * switches the game is played with (src/ui/settings.ts).
 */
export function engineDriver({ E, data, plus }, { checked = false, preset = "1994" } = {}) {
  const e = new E.Engine(data, E.ROOM_MODULES, E.GLOBAL_HANDLERS);
  E.applySettings(e, E.presetSettings(preset), plus);
  const said = [];
  e.enterRoom(E.START_ROOM);

  /** Lets the game run until nothing is under way; answers choices on the way. */
  const run = (answers, depth = 0) => {
    if (depth > 3) throw new Error(`the game does not come to rest (sentence state ${e.sentence.state}, verb ${e.sentence.verb}, object ${e.sentence.object}, talking ${e.talking}, walking ${e.walker?.moving})`);
    for (let guard = 0; guard < 4000; guard++) {
      e.settle(200);
      e.tick(2); // waits of the rooms themselves are not "busy"
      said.push(...e.drain().filter((o) => o.kind === "page").map((o) => o.text.replace(/\n/g, " ")));
      if (e.options) e.choose(pickAnswer(answers, e.options));
      else if (!e.busy && !e.talking) break;
    }
    // A few more passes: a room's own wait may still be running.
    for (let t = 0; t < 600 && !e.busy && !e.talking; t += 2) e.tick(2);
    if (e.busy || e.talking) return run(answers, depth + 1);
  };

  /** A hotspot can be clicked where no later one lies on top; things in the inventory always. */
  const reachable = (id) => {
    const rect = e.logic.hotspots.find((h) => h.id === id)?.rect;
    if (e.hasItem(id) || !rect) return true;
    for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) if (e.hotspotAt(x, y)?.id === id) return true;
    return false;
  };

  const driver = {
    snapshot: (addrs) => ({
      room: { index: e.room.index, name: e.room.name },
      mem: Object.fromEntries(addrs.map((addr) => [addr, e.mem.get(addr)])),
      inventory: [...e.inventory],
      hotspots: e.logic.hotspots.map(({ id, name }) => ({ id, name })),
      ended: e.ended,
      said: said.length,
      task: e.task,
    }),
    act(verb, first, second) {
      if (checked) for (const id of [first, second]) if (id !== undefined && !reachable(id)) throw new Error(`"${e.nameOf(id)}" (${id}) is covered by another hotspot`);
      if (second === undefined) return e.execute(verb, first);
      e.clickVerb(verb);
      e.clickThing(first);
      e.clickThing(second);
    },
    run,
    lines: (from) => said.slice(from),
  };
  return { e, said, driver };
}

/**
 * Plays the walkthrough with `driver`. Flags: `--trace` prints the state after each step, `--last` everything said in the last one.
 * With `probe` it plays only the first `probe.steps` steps, throws instead of ending the process and
 * returns what `probe.after({ STEPS, state })` returns: for tools that look around from a point of the story (tools/reach.mjs).
 */
export async function play(driver, { E, data }, flags = process.argv, probe = null) {
  const { VERB, ADDR } = E;
  const TRACE = flags.includes("--trace");
  const WALKTHROUGH = (await import("./_walkthrough.mjs")).default.slice(0, probe?.steps);
  const ADDRS = [ADDR.DAY, ADDR.STORY, ADDR.STORY_SUB, ADDR.BED, JZ_VARIANT, ...Array.from({ length: ROOMS }, (_, room) => PLACE_STATE + room)];
  const itemName = (id) => data.tables.items.find((i) => i.id === id)?.name ?? `#${id}`;
  /** Rooms that have a place on the town map. */
  const onMap = (room) => data.logic.get(MAP).hotspots.some((h) => h.id === FIRST_PLACE + room);

  /** The game as last seen; renewed whenever it has come to rest. */
  let now;
  let answers = [];
  const place = (room) => now.mem[PLACE_STATE + room];
  const rest = async () => {
    await driver.run(answers);
    now = await driver.snapshot(ADDRS);
  };
  const act = async (verb, ...ids) => {
    await driver.act(verb, ...ids);
    await rest();
  };

  const state = () => ({
    room: now.room.name || `#${now.room.index}`,
    day: now.mem[ADDR.DAY],
    story: `${now.mem[ADDR.STORY]}.${now.mem[ADDR.STORY_SUB]}`,
    bed: now.mem[ADDR.BED],
    task: now.task,
    items: now.inventory.map(itemName).join(", "),
    places: data.rooms.filter((r) => r.index > 2 && onMap(r.index) && place(r.index)).map((r) => `${r.name}${place(r.index) > 1 ? `(${place(r.index)})` : ""}`).join(" "),
  });

  const fail = async (step, why) => {
    if (probe) throw new Error(`"${step}": ${why}`);
    await driver.failed?.(step);
    console.error(`FAIL at "${step}": ${why}`);
    if (now) console.error(JSON.stringify(state()));
    console.error("last lines:", (await driver.lines(Math.max(0, (now?.said ?? 0) - 4))).slice(-4));
    process.exit(1);
  };

  /** Id of a hotspot of the room or of an item Karsten holds, by name. */
  const thing = (name) => {
    if (typeof name === "number") return name;
    const id = now.hotspots.find((h) => h.name === name)?.id ?? data.tables.items.find((i) => i.name === name && now.inventory.includes(i.id))?.id;
    if (id === undefined) throw new Error(`nothing called "${name}" here or in the inventory`);
    return id;
  };

  /** First step of the shortest way between two rooms: an exit to walk through, or on the map the room to go to. */
  const route = (from, to) => {
    const seen = new Set([from]);
    const queue = [[from, []]];
    while (queue.length) {
      const [room, path] = queue.shift();
      if (room === to) return path;
      const steps = room === MAP
        ? data.rooms.filter((r) => (onMap(r.index) && place(r.index) === 1) || (r.index === to && to >= 24)).map((r) => [r.index, r.index])
        : (data.rooms.find((r) => r.index === room)?.exits ?? []).map((x) => [x.room, { exit: x.hotspot }]);
      for (const [next, step] of steps) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push([next, [...path, step]]);
      }
    }
    return null;
  };

  const single = (verb) => (what) => act(verb, thing(what));
  const double = (verb) => (item, target) => act(verb, thing(item), thing(target));
  const STEPS = {
    /** Goes to a room the way a player would: through doors, and over the map from place to place. */
    async go(name) {
      const target = name === "JZ" ? now.mem[JZ_VARIANT] + JZ_PLACE : data.rooms.find((r) => r.name === name).index;
      for (let hops = 0; hops < 12 && now.room.index !== target; hops++) {
        const from = now.room.index;
        // Places can open at the moment the map comes up: without a known way, look at the map first.
        const next = (route(from, target) ?? (from === MAP ? null : route(from, MAP)))?.[0];
        if (!next) throw new Error(`no way from ${now.room.name} to ${name}`);
        // A talk on arrival may send Karsten straight on.
        if (from === MAP) await act(VERB.WALK_TO, FIRST_PLACE + (next === target && name === "JZ" ? JZ_PLACE : next));
        else await act(VERB.WALK_THROUGH, next.exit);
        if (now.room.index === from) break;
      }
    },
    through: single(VERB.WALK_THROUGH),
    talk: single(VERB.TALK),
    look: single(VERB.LOOK),
    use: single(VERB.USE),
    open: single(VERB.OPEN),
    take: single(VERB.TAKE),
    useWith: double(VERB.USE_WITH),
    give: double(VERB.TAKE_OR_GIVE),
    /** Uses Frank's map room after room until it has led Karsten to `name`. */
    async followMap(name) {
      for (let rooms = 0; rooms < 20 && now.room.name !== name; rooms++) {
        const from = now.room.index;
        await act(VERB.USE, thing(MAP_ITEM));
        if (now.room.index === from) throw new Error(`the map leads nowhere from room ${from}`);
      }
    },
    wait: rest,
  };

  let lastStepAt = 0;
  await rest();
  for (const [index, step] of WALKTHROUGH.entries()) {
    const [action, ...args] = step;
    const last = args.at(-1);
    const expect = typeof last === "object" && last !== null ? args.pop() : {};
    const label = `${index + 1}. ${action} ${args.join(" ")}`;
    answers = [...(expect.answers ?? [])];
    const before = (lastStepAt = now.said);
    try {
      await STEPS[action](...args);
    } catch (error) {
      await fail(label, error.message);
    }
    const said = await driver.lines(before);
    const seen = state();
    if (TRACE) console.log(label, "\n   ", JSON.stringify(seen), "\n    said:", said.slice(0, 2).join(" | ").slice(0, 160), said.length > 2 ? `(+${said.length - 2})` : "");
    const wrong = Object.entries(expect).flatMap(([key, want]) =>
      key === "has" && !want.every((name) => seen.items.split(", ").includes(name)) ? [`expected to have ${want}`]
      : key === "room" && seen.room !== want ? [`expected to be in ${want}`]
      : key === "day" && seen.day !== want ? [`expected day ${want}`]
      : key === "says" && !said.some((line) => line.includes(want)) ? [`expected a line with "${want}"`]
      : key === "task" && seen.task !== want ? [`expected the notebook at "${want}", it is at "${seen.task}"`]
      : key === "ended" && now.ended !== want ? [`expected the game to ${want ? "end" : "go on"}`]
      : []);
    if (wrong.length) await fail(label, wrong[0]);
  }
  if (probe) return probe.after({ STEPS, state });
  if (flags.includes("--last")) console.log("\nlast step said:\n  " + (await driver.lines(lastStepAt)).join("\n  "));
  console.log(`\n${now.ended ? "PLAYTHROUGH PASSED" : "PLAYTHROUGH INCOMPLETE"}: ${WALKTHROUGH.length} steps, day ${now.mem[ADDR.DAY]}, ${now.said} lines spoken`);
  if (!now.ended) console.log("stopped at", JSON.stringify(state()));
  return now.ended;
}
