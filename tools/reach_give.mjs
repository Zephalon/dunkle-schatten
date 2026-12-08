// What happens when Karsten gives each thing he carries to everybody within reach?
// `node tools/reach_give.mjs` plays the walkthrough up to each of its steps, goes to
// every place and tries every item on every person there (as tools/reach.mjs does for
// talking). Prints, per person and item, the steps in which the pair is possible and
// what is said. `--verb=useWith` tries "Benutze <item> mit <person>" instead of giving.
// `--things` tries "Benutze <item> mit <thing>" on the things of the rooms instead of the
// people, named as in tools/texte/ (`Klingel#64` where a room has two of a name).
// `--items` tries "Benutze <item> mit <item>" on every two things Karsten carries, where he
// stands after the step; "Wo" is then the room.
// For the texts at giving or using (tools/docs/remake/SPIELPLUS.md, "Gegenstand zeigen
// oder geben (T3)"): a new answer shows only where the original's general refusal would come.
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { engineDriver, loadEngine, play } from "./_story.mjs";
import WALKTHROUGH from "./_walkthrough.mjs";

const PART = process.argv.find((arg) => arg.startsWith("--part="))?.slice(7).split("/").map(Number);
/** `--preset=standard` surveys the game with Spiel+: the new answers show where they come. */
const PRESET = process.argv.find((arg) => arg.startsWith("--preset="))?.slice(9) ?? "1994";
const WORKERS = Math.min(8, availableParallelism());
const PEOPLE = new Set(["Mutter", "Vater", "Ralf", "Jörg", "Herr Hajem", "Tom", "Anja", "Frank", "Gast", "Gäste", "Mike", "Herr Becker", "Herr Strubick", "Krankenschwester", "Sefa", "Karl"]);
const THINGS = process.argv.includes("--things");
const ITEMS = process.argv.includes("--items");
const PLACES = ITEMS ? [null] : THINGS
  ? ["Zimmer", "Küche", "Wohnzimmer", "Ralf", "Straße", "Laden", "Monopol", "Schule", "Mauer", "Werkstatt", "Bogenstraße", "Brand", "Krankenhaus", "Kiosk", "Ruine", "In der Ruine", "Schuppen"]
  : ["Küche", "Wohnzimmer", "Ralf", "Straße", "Laden", "Monopol", "Schule", "Werkstatt", "Krankenhaus", "Kiosk"];
/** `give` (Gib … an) or `useWith` (Benutze … mit), as STEPS names them. With things it is always `useWith`. */
const VERB = THINGS || ITEMS ? "useWith" : (process.argv.find((arg) => arg.startsWith("--verb="))?.slice(7) ?? "give");
/** The original's general refusal: global dialog 14 for giving, 12 for using a thing with a person, 8 for using it with a thing. */
const REFUSAL = THINGS || ITEMS ? "Das nutzt nichts." : { give: "Nee, nee - vielleicht kann ich das nochmal gebrauchen!", useWith: "Ich glaub nicht, daß das eine gute Idee ist." }[VERB];
if (!REFUSAL) throw new Error(`--verb=${VERB}: give or useWith`);

/** Whom or what to try the items on: the people present, or the things that are no exit, by the name the text files give them. */
function targets(e) {
  const exits = new Set((e.room.exits ?? []).map((x) => x.hotspot));
  const present = e.logic.hotspots.filter((h) => e.isPresent(h.id) && h.name && (THINGS ? !PEOPLE.has(h.name) && !exits.has(h.id) : PEOPLE.has(h.name)));
  const twice = (h) => e.logic.hotspots.filter((o) => o.name === h.name).length > 1;
  return present.map((h) => ({ id: h.id, name: twice(h) ? `${h.name}#${h.id}` : h.name }));
}

async function survey(k) {
  const found = [];
  for (const place of PLACES) {
    const game = await loadEngine({ bundle: false });
    const { e, said, driver } = engineDriver(game, { preset: PRESET });
    try {
      await play(driver, game, [], { steps: k, after: async ({ STEPS, state }) => {
        if (ITEMS) return tryPairs(STEPS, state, said, found);
        await STEPS.go(place);
        if (state().room !== place) return;
        for (const { id, name: who } of targets(e)) {
          for (const item of state().items.split(", ").filter(Boolean)) {
            const before = said.length;
            const had = state();
            await STEPS[VERB](item, id);
            const lines = said.slice(before);
            const moved = state().room !== place || state().items !== had.items || state().story !== had.story;
            found.push({ place, who, item, day: state().day, says: lines.length === 1 && lines[0] === REFUSAL ? "refusal" : `${moved ? "(game moves on) " : ""}${lines.slice(0, 2).join(" / ").slice(0, 90)}` });
            if (moved) return; // the state is another one now
          }
        }
      } });
    } catch { /* no way there, or the game does not come to rest */ }
  }
  return found;
}

/** Every two things Karsten carries, once each, in the order of the inventory. */
async function tryPairs(STEPS, state, said, found) {
  const start = state();
  const items = start.items.split(", ").filter(Boolean);
  for (const [i, item] of items.entries()) {
    for (const other of items.slice(i + 1)) {
      const before = said.length;
      await STEPS.useWith(item, other);
      const lines = said.slice(before);
      const moved = state().room !== start.room || state().items !== start.items || state().story !== start.story;
      found.push({ place: start.room, who: other, item, day: state().day, says: lines.length === 1 && lines[0] === REFUSAL ? "refusal" : `${moved ? "(game moves on) " : ""}${lines.slice(0, 2).join(" / ").slice(0, 90)}` });
      if (moved) return;
    }
  }
}

if (PART) {
  for (let k = PART[0]; k < WALKTHROUGH.length; k += PART[1]) console.log(JSON.stringify({ k, found: await survey(k) }));
  process.exit();
}

await loadEngine();
const rows = new Map();
await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise((resolve, reject) => {
  const worker = spawn(process.execPath, [fileURLToPath(import.meta.url), `--part=${i}/${WORKERS}`, `--preset=${PRESET}`, `--verb=${VERB}`, ...(THINGS ? ["--things"] : []), ...(ITEMS ? ["--items"] : [])], { stdio: ["ignore", "pipe", "inherit"] });
  createInterface(worker.stdout).on("line", (line) => {
    const { k, found } = JSON.parse(line);
    for (const { place, who, item, day, says } of found) {
      const key = `${ITEMS ? who : `${place}: ${who}`} | ${item} | ${says}`;
      const row = rows.get(key) ?? rows.set(key, { steps: [], days: new Set() }).get(key);
      row.steps.push(k);
      row.days.add(day);
    }
  });
  worker.on("exit", (code) => (code ? reject(new Error(`worker ${i} ended with code ${code}`)) : resolve()));
})));
console.log(`| Wo: ${ITEMS ? "mit Gegenstand" : THINGS ? "was" : "wer"} | Gegenstand | Was kommt | Tage | Schritte |\n| --- | --- | --- | --- | --- |`);
for (const [key, { steps, days }] of [...rows].sort(([a], [b]) => a.localeCompare(b, "de"))) {
  steps.sort((a, b) => a - b);
  console.log(`| ${key} | ${[...days].sort().join(", ")} | ${steps[0]}–${steps.at(-1)} (${steps.length}) |`);
}
