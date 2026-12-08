// Plays the whole game in headless Chrome with the mouse: the steps of
// tools/_walkthrough.mjs, clicked on verb buttons, hotspots, inventory slots
// and dialog options. Fails where a step cannot be done by mouse or does not
// lead where the story should go, and reports what the console said.
//
//   npm run check:story:ui            (builds first)
//   node tools/ui_story.mjs --dev     (dev server)
//
// Flags of tools/_story.mjs apply; `--speed=N` sets how much faster than the
// original the game clock runs (20 by default; 1 takes about half an hour).
// One run per preset of the frame's switches, `--preset=1994` picks one.
import { setTimeout as sleep } from "node:timers/promises";
import { SCREEN, launch } from "./_chrome.mjs";
import { loadEngine, pickAnswer, play, presets } from "./_story.mjs";

const SPEED = Number(process.argv.find((a) => a.startsWith("--speed="))?.split("=")[1]) || 20;
/** Height of the picture; the panel lies below it. */
const VIEW = 128;
/**
 * A point of the panel that is neither button nor slot: clicks there only turn pages. It lies above the
 * first line of a dialog choice (y 132), so a choice that comes up between the look and the click is not answered by it.
 */
const NEUTRAL = { x: 193, y: 130 };
/** Game ticks without anything under way after which the game counts as at rest (a room's own wait may still run). */
const REST_TICKS = 600;
const POLL_MS = 15;
/** Real time one `run` may take before the game counts as stuck. */
const RUN_LIMIT_MS = 180_000;

const game = await loadEngine();
const { VERB } = game.E;
const { panel, items } = game.data.tables;
/** Panel button a player presses for a verb; walking needs none, and the panel's verbs turn into "Öffne" and "Nimm" by themselves. */
const BUTTON = {
  [VERB.LOOK]: VERB.LOOK, [VERB.TALK]: VERB.TALK, [VERB.USE]: VERB.USE, [VERB.OPEN]: VERB.USE,
  [VERB.TAKE]: VERB.TAKE_OR_GIVE, [VERB.TAKE_OR_GIVE]: VERB.TAKE_OR_GIVE, [VERB.USE_WITH]: VERB.USE_WITH,
};
const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Plays the story once with the switches of `preset`; true if it came to its end without a word from the console. */
async function playPreset(preset) {
  console.log(`\n== preset ${preset} ==`);
  const chrome = await launch({ dev: process.argv.includes("--dev"), port: 5198, debugPort: 9334 });
  const { evaluate, mouse, clientPoint } = chrome;
  await chrome.open(`debug&speed=${SPEED}&preset=${preset}`);

  /** Evaluates an expression over the page's debug hook (`e` engine, `said`, `ticks`). */
  const game$ = async (expression) => JSON.parse(await evaluate(`(() => { const { engine: e, said, ticks } = window.__ds; return JSON.stringify(${expression}); })()`));
  const click = async (logical) => mouse(await clientPoint(logical.x, logical.y));

  /** Where to click for a thing: its inventory slot (scrolled into view) or the middle-most point where its hotspot is on top. */
  const pointOf = async (id) => {
    for (let scrolls = 0; scrolls < 40; scrolls++) {
      const inv = await game$(`{ at: e.inventory.indexOf(${id}), first: e.inventoryFirst, slot: e.shownInventory.indexOf(${id}) }`);
      if (inv.at < 0) break;
      if (inv.slot >= 0) return centre(panel.slots[inv.slot]);
      await click(centre(inv.at < inv.first ? panel.scroll.up : panel.scroll.down));
    }
    const at = await game$(`(() => {
      const hit = [];
      for (let y = 0; y < ${VIEW}; y++) for (let x = 0; x < ${SCREEN.w}; x++) if (e.hotspotAt(x, y)?.id === ${id}) hit.push({ x, y });
      if (!hit.length) return null;
      const mid = { x: hit.reduce((s, p) => s + p.x, 0) / hit.length, y: hit.reduce((s, p) => s + p.y, 0) / hit.length };
      const far = (p) => (p.x - mid.x) ** 2 + (p.y - mid.y) ** 2;
      return hit.reduce((best, p) => (far(p) < far(best) ? p : best));
    })()`);
    if (!at) throw new Error(`"${(await game$(`e.nameOf(${id})`))}" (${id}) cannot be reached with the mouse: no point of the picture belongs to it`);
    return { x: at.x + 0.5, y: at.y + 0.5 };
  };

  /** Lines of the sentence line as the steps were clicked, for `--trace`. */
  const sentences = [];
  const viewBottom = (await clientPoint(0, VIEW)).y;
  const driver = {
    snapshot: (addrs) => game$(`{
      room: { index: e.room.index, name: e.room.name },
      mem: Object.fromEntries(${JSON.stringify(addrs)}.map((addr) => [addr, e.mem.get(addr)])),
      inventory: e.inventory, hotspots: e.logic.hotspots.map(({ id, name }) => ({ id, name })), ended: e.ended, said: said.length, task: e.task }`),
    async act(verb, ...ids) {
      const button = panel.buttons.find((b) => b.verb === BUTTON[verb]);
      if (button) await click(centre(button));
      for (const id of ids) {
        const at = await clientPoint(...Object.values(await pointOf(id)));
        await mouse(at, false);
        sentences.push(await evaluate(`document.querySelector(".ds-sentence")?.getAttribute("aria-label") ?? ""`));
        await mouse(at);
        // With the standard switches the things of the picture get a double click: Karsten arrives at once, and the story must stay the same.
        if (preset === "standard" && at.y < viewBottom) await mouse(at);
      }
    },
    async run(answers) {
      const started = Date.now();
      for (let restSince = null; ;) {
        const p = await game$(`{ busy: e.busy, talking: e.talking, options: e.options, ticks, over: !!e.screen,
          state: "sentence state " + e.sentence.state + ", verb " + e.sentence.verb + ", object " + e.sentence.object + ", walking " + !!e.walker?.moving }`);
        // The credits have come: a click now would end them and, after the closing picture, start the page anew.
        if (p.over) return;
        if (Date.now() - started > RUN_LIMIT_MS) {
          // Tells a stalled page (the clock stands still) from a stuck game.
          await sleep(1000);
          const later = await game$(`{ ticks, visible: document.visibilityState, walker: e.walker && { ...e.walker, graph: undefined, best: undefined, dist: undefined },
            transition: e.transition ?? null, room: e.room.index }`);
          throw new Error(`the game does not come to rest (busy ${p.busy}, talking ${p.talking}, ${p.state}); ${later.ticks - p.ticks} ticks in the last second, ${JSON.stringify(later)}`);
        }
        if (p.options) {
          const pick = pickAnswer(answers, p.options);
          const at = JSON.parse(await evaluate(`(() => { const o = document.querySelectorAll(".ds-option")[${pick}]?.getBoundingClientRect();
            const s = document.querySelector(".ds-screen").getBoundingClientRect();
            return JSON.stringify(o && o.bottom <= s.bottom + 1 && o.width > 0 ? { x: o.left + Math.min(o.width, 40) / 2, y: o.top + o.height / 2 } : null); })()`));
          if (!at) throw new Error(`option ${pick + 1} of ${p.options.length} is not on screen`);
          await mouse(at);
        } else if (p.talking) await click(NEUTRAL);
        if (p.options || p.talking || p.busy) restSince = null;
        else if (p.ticks - (restSince ??= p.ticks) >= REST_TICKS) return;
        await sleep(POLL_MS);
      }
    },
    lines: (from) => game$(`said.slice(${from})`),
    failed: (label) => chrome.shot(`story-fail-${preset}-` + label.split(".")[0]),
  };

  const ended = await play(driver, game);
  await chrome.shot(`story-end-${preset}`);
  if (process.argv.includes("--trace")) console.log("\nsentences clicked:\n  " + sentences.join("\n  "));
  console.log(chrome.errors.length ? "console:\n  " + [...new Set(chrome.errors)].join("\n  ") : "console: no errors or warnings");
  chrome.stop();
  return ended && !chrome.errors.length;
}

let passed = true;
for (const preset of presets(game)) passed = (await playPreset(preset)) && passed;
process.exit(passed ? 0 : 1);
