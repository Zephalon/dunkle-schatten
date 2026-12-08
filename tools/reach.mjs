// Who can be reached when, and with what in Karsten's pockets? `npm run report:reach`
// plays the walkthrough (tools/_walkthrough.mjs) up to each of its steps, and from
// there goes to every place of the town map and talks to everybody present, each
// try in a game of its own (some 2000 of them, shared out over the processor's
// cores, a few minutes). Prints three tables as Markdown; the findings drawn from
// them are in tools/docs/belege/erreichbarkeit.md.
//
// The windows follow the order of the walkthrough: a player who does things in
// another order within a day may find some of them wider, never narrower.
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { engineDriver, loadEngine, play } from "./_story.mjs";
import WALKTHROUGH from "./_walkthrough.mjs";

/** `--part=i/n`: a worker surveys every n-th step from the i-th on and prints each as a line of JSON. */
const PART = process.argv.find((arg) => arg.startsWith("--part="))?.slice(7).split("/").map(Number);
const WORKERS = Math.min(8, availableParallelism());

const PEOPLE = new Set(["Mutter", "Vater", "Ralf", "Jörg", "Herr Hajem", "Tom", "Anja", "Frank", "Gast", "Gäste", "Mike", "Herr Becker", "Herr Strubick", "Krankenschwester", "Sefa", "Karl"]);
const PLACES = ["Küche", "Wohnzimmer", "Zimmer", "Ralf", "Straße", "JZ", "Laden", "Monopol", "Schule", "Werkstatt", "Bogenstraße", "Brand", "Krankenhaus", "Kiosk", "Ruine"];
const QUOTE = 60;

/** A new game played up to step `steps`; `look` then does what it likes with it. Null if that fails. */
async function from(steps, look) {
  const game = await loadEngine({ bundle: !PART });
  const { e, said, driver } = engineDriver(game);
  try {
    return await play(driver, game, [], { steps, after: (story) => look({ ...story, e, said }) });
  } catch {
    return null; // no way there, or the game does not come to rest
  }
}

const label = (k) => (k ? WALKTHROUGH[k - 1].filter((part) => typeof part !== "object").join(" ") : "start");
const cell = (text) => String(text).replace(/\|/g, "/");
const table = (title, head, rows) => console.log(`\n## ${title}\n\n| ${head.join(" | ")} |\n| ${head.map(() => "---").join(" | ")} |\n${rows.map((row) => `| ${row.map(cell).join(" | ")} |`).join("\n")}`);
/** Runs of steps with the same value: [first, last, value]. */
function runs(values, key = JSON.stringify) {
  const out = [];
  values.forEach((value, k) => {
    if (value === undefined) return;
    const last = out.at(-1);
    if (last && last[1] === k - 1 && key(last[2]) === key(value)) last[1] = k;
    else out.push([k, k, value]);
  });
  return out;
}
const span = ([first, last]) => (first === last ? `${first}` : `${first}–${last}`);

/** Everything about the state after step `k`: places, people, talks. Null if the walkthrough does not get there. */
async function survey(k) {
  const base = await from(k, ({ state }) => state());
  if (!base) return null;
  const step = { ...base, places: {}, talks: {} };
  for (const place of PLACES) {
    const seen = await from(k, async ({ STEPS, state, e, said }) => {
      const before = said.length;
      await STEPS.go(place);
      // Private in the engine's types, plain in the bundle: is the hotspot's object switched on?
      return { room: state().room, people: e.logic.hotspots.filter((h) => PEOPLE.has(h.name) && e.isPresent(h.id)).map((h) => h.name), lines: said.length - before };
    });
    if (!seen) continue;
    step.places[place] = seen;
    if (seen.room !== place) continue; // sent on, or the place is closed
    for (const who of seen.people) {
      step.talks[`${place}: ${who}`] = await from(k, async ({ STEPS, state, said }) => {
        await STEPS.go(place);
        const before = said.length;
        const items = state().items;
        await STEPS.talk(who);
        const after = state();
        return { first: said.slice(before, before + 2).map((line) => line.slice(0, QUOTE)).join(" / "), lines: said.length - before, leaves: after.room !== place, gives: after.items !== items };
      }) ?? { first: "(the game does not come to rest with the first answers)", lines: 0 };
    }
  }
  return step;
}

if (PART) {
  for (let k = PART[0]; k < WALKTHROUGH.length; k += PART[1]) console.log(JSON.stringify({ k, step: await survey(k) }));
  process.exit();
}

await loadEngine(); // writes the bundle the workers read
const steps = [];
let done = 0;
await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise((resolve, reject) => {
  const worker = spawn(process.execPath, [fileURLToPath(import.meta.url), `--part=${i}/${WORKERS}`], { stdio: ["ignore", "pipe", "inherit"] });
  createInterface(worker.stdout).on("line", (line) => {
    const { k, step } = JSON.parse(line);
    if (step) steps[k] = step;
    process.stderr.write(`\rstep ${++done}/${WALKTHROUGH.length}`);
  });
  worker.on("exit", (code) => (code ? reject(new Error(`worker ${i} ended with code ${code}`)) : resolve()));
})));
process.stderr.write("\n");

console.log("# Reach\n\nSteps are counted as in tools/_walkthrough.mjs; step n is the state after its n-th line.");

const items = [...new Set(steps.flatMap((s) => (s?.items ? s.items.split(", ") : [])))];
table("Items", ["Item", "Steps", "From", "People within reach meanwhile"], items.flatMap((item) =>
  runs(steps.map((s) => (s?.items.split(", ").includes(item) ? true : undefined))).map((run) => {
    const people = new Set();
    for (let k = run[0]; k <= run[1]; k++) Object.keys(steps[k].talks).forEach((who) => people.add(who.split(": ")[1]));
    return [item, span(run), `day ${steps[run[0]].day}, ${label(run[0])}`, [...people].join(", ") || "nobody"];
  })));

const talks = [...new Set(steps.flatMap((s) => Object.keys(s?.talks ?? {})))].sort();
table("People", ["Where: who", "Steps", "Day", "Lines", "Talking to them starts with"], talks.flatMap((who) =>
  runs(steps.map((s) => s?.talks[who] && { ...s.talks[who], day: s.day })).map((run) => {
    const talk = run[2];
    return [who, span(run), talk.day, `${talk.lines}${talk.leaves ? ", leaves" : ""}${talk.gives ? ", items change" : ""}`, talk.first];
  })));

table("Places", ["Place", "Steps", "Going there"], PLACES.flatMap((place) =>
  runs(steps.map((s) => {
    const seen = s?.places[place];
    return !s ? undefined : !seen ? "no way" : seen.room === place ? "open" : `leads to ${seen.room} after ${seen.lines} lines`;
  })).map((run) => [place, span(run), run[2]])));
