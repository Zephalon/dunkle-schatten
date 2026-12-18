// Drives the built app in headless Chrome over the DevTools protocol and
// reports what is on screen. No dependency: Node's WebSocket and fetch.
//
//   npm run build && node tools/ui_smoke.mjs          (built app)
//   node tools/ui_smoke.mjs --dev                     (dev server, React StrictMode)
//
// Scenario: click through the opening text, send Karsten through the door of
// his room and check that the kitchen is drawn.
import { setTimeout as sleep } from "node:timers/promises";
import { SCREEN, launch } from "./_chrome.mjs";

// `DS_PORT` moves the server, for a machine where another run of this test is under way.
const PORT = Number(process.env.DS_PORT) || 5197;
const { send, evaluate, errors, stop, shot, clientPoint, mouse } = await launch({ dev: process.argv.includes("--dev"), port: PORT });

/** Pointer events at a logical 320x200 position of the game screen. */
const point = (type, x, y) => evaluate(`(() => {
  const el = document.querySelector(".ds-screen"); const r = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(${JSON.stringify(type)}, { bubbles: true,
    clientX: r.left + r.width * ${x / SCREEN.w}, clientY: r.top + r.height * ${y / SCREEN.h} }));
})()`);
const click = async (x, y) => { await point("pointermove", x, y); await point("pointerdown", x, y); await point("pointerup", x, y); };
const state = () => evaluate(`JSON.stringify({
  header: (({ room, day }) => room + " · Tag " + day)(document.querySelector(".ds-stage")?.dataset ?? {}),
  text: document.querySelector(".ds-speech")?.getAttribute("aria-label") ?? null,
  talking: !!document.querySelector(".ds-screen[data-talking]"),
  choice: !!document.querySelector(".ds-option"),
  busy: !!document.querySelector(".ds-screen[data-busy]"),
  sentence: document.querySelector(".ds-sentence")?.getAttribute("aria-label") ?? "",
  images: [...document.querySelectorAll(".ds-screen img")].map((i) => i.getAttribute("src").split("/").slice(-2).join("/") + (i.naturalWidth ? "" : " (NOT LOADED)")),
  karsten: !!document.querySelector(".ds-karsten"),
  items: [...document.querySelectorAll(".ds-item")].map((i) => i.title),
})`).then(JSON.parse);
// `stay` keeps Karsten in the room after a talk; the original sends him out by himself.
await send("Page.navigate", { url: `http://localhost:${PORT}/?stay=1&debug` });
await sleep(2500);

// A click leaves a page 40 ticks (a third of a second), so clicking through takes time.
const CLICK_REST_MS = 380;
/** Clicks pages away until nobody speaks or a choice is open. Returns the state reached. */
const skipSpeech = async () => {
  let t = await state();
  for (let i = 0; i < 80 && t.talking && !t.choice; i++) {
    await click(160, 20);
    await sleep(CLICK_REST_MS);
    t = await state();
  }
  return t;
};

/** Waits until Karsten has arrived and nothing is being said. */
const settle = async () => {
  for (let i = 0; i < 100; i++) {
    const t = await skipSpeech();
    if (!t.busy && !t.talking) return t;
    if (t.choice) return t;
    await sleep(200);
  }
  return state();
};

let s = await state();
await shot("0-opening");
console.log("opening:", JSON.stringify(s));
await skipSpeech();
s = await state();
await shot("1-zimmer");
console.log("zimmer:", JSON.stringify(s));

// Hint text: the label of the hotspot under the pointer, above the pointer, gone when the pointer leaves the picture.
const hint = () => evaluate(`document.querySelector(".ds-hint")?.getAttribute("aria-label") ?? null`);
const door = JSON.parse(await evaluate(`(() => {
  const e = window.__ds.engine; const id = e.logic.hotspots.find((h) => h.label === "In die Küche").id;
  for (let y = 0; y < 128; y++) for (let x = 0; x < ${SCREEN.w}; x++) if (e.hotspotAt(x, y)?.id === id && e.hotspotAt(x + 4, y + 4)?.id === id) return JSON.stringify({ x: x + 4, y: y + 4 });
})()`));
await mouse(await clientPoint(door.x, door.y), false);
await sleep(200);
await shot("1a-hint");
const shown = await hint();
await mouse(await clientPoint(160, 190), false);
await sleep(200);
console.log(shown === "In die Küche" && (await hint()) === null ? "hint: ok" : `HINT WRONG: ${shown}, then ${await hint()}`);
if (shown !== "In die Küche") errors.push("the hint text of the door did not come up");

// Panel: "Benutze" on the drawer opens it, the look into it finds the torch, which shows up in the inventory.
await click(96, 157); // Benutze
await point("pointermove", 190, 75);
await sleep(100);
console.log("panel verb:", (await state()).sentence);
await click(190, 75); // Schublade
await settle();
await click(159, 184); // Betrachte
await click(190, 75);
await sleep(300);
await settle();
await point("pointermove", 212, 158); // first inventory slot
await sleep(200);
s = await state();
await shot("1b-inventory");
console.log("inventory:", JSON.stringify({ sentence: s.sentence, items: s.items }));

await click(264, 60); // the door of Karstens Zimmer
// A real player keeps moving the mouse while Karsten walks.
await sleep(400);
await point("pointermove", 150, 120);
await sleep(400);
await point("pointermove", 297, 56);
await sleep(5200);
s = await state();
await shot("2-after-door");
// Skip to the choice mother's reproach offers.
await skipSpeech();
await point("pointermove", 160, 20);
await sleep(200);
await shot("2b-choice");
console.log("after door:", JSON.stringify(s));
// On through the front door to the town map.
const finishDialog = async () => {
  for (let i = 0; i < 12 && (await skipSpeech()).choice; i++) {
    await evaluate(`document.querySelector(".ds-option").click()`);
    await sleep(CLICK_REST_MS);
  }
};
await finishDialog();
// The talk so far stands in the history of the frame and, as plain text, in the region for screen readers.
const history = JSON.parse(await evaluate(`(() => {
  for (const panel of document.querySelectorAll(".ds-panel")) panel.open = true;
  document.querySelector(".ds-history").scrollIntoView({ block: "center" });
  return JSON.stringify({ lines: document.querySelectorAll(".ds-history li").length,
    read: [...document.querySelectorAll('.ds-sr[role="log"] p')].map((p) => p.textContent).slice(-2) });
})()`));
await sleep(200);
await shot("2c-history");
console.log("history:", JSON.stringify(history));
if (!history.lines || !history.read.length) errors.push("the history of the talk stayed empty");
await evaluate(`window.scrollTo(0, 0)`);
await click(80, 66); // Haustür
await sleep(7000);
await finishDialog();
s = await state();
await shot("3-after-front-door");
console.log("after front door:", JSON.stringify(s));

// Straße with the keys: the man rides up on his own walk graph and Karsten goes over to him.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=6&items=5` });
await sleep(2500);
await shot("4-strasse-man-arrives");
for (let i = 0; i < 40 && !(await state()).text; i++) await sleep(200);
s = await state();
await shot("4b-strasse-greeting");
console.log("strasse:", JSON.stringify(s));
await finishDialog();
await settle();
await shot("4c-strasse-after");
console.log("strasse after:", JSON.stringify({ items: (await state()).items }));

// Jugendzentrum: figures made of parts, and a visitor who walks in during the first talk.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=8` });
await sleep(2500);
for (let i = 0; i < 60 && !(await state()).images.some((src) => /room-07\/sprite-[1-6]\.png/.test(src)); i++) {
  await click(160, 20);
  await sleep(CLICK_REST_MS);
  if ((await state()).choice) await evaluate(`document.querySelector(".ds-option").click()`);
}
s = await state();
await shot("5-jz-visitor");
console.log("jz:", JSON.stringify({ text: s.text, images: s.images }));

// Laden: Frank at the counter, then walking off as a side figure.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=9&set=2728:3` });
await sleep(4000);
await shot("6-laden-frank");
const walkingFrank = (t) => t.images.some((src) => /room-08\/sprite-[1-6]\.png/.test(src));
for (let i = 0; i < 150 && !walkingFrank(await state()); i++) {
  await click(160, 20);
  await sleep(CLICK_REST_MS);
  if ((await state()).choice) await evaluate(`document.querySelector(".ds-option").click()`);
}
s = await state();
await shot("6b-laden-frank-walks");
console.log("laden:", JSON.stringify({ walking: walkingFrank(s), images: s.images }));

// Monopol on the evening with Frank's friends: many figures made of parts.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=10&set=272d:4` });
await sleep(6000);
s = await state();
await shot("7-monopol");
console.log("monopol:", JSON.stringify({ text: s.text, images: s.images.length }));

// Mauer (close view without Karsten) and Schule with Herr Becker walking out.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=12&items=14` });
await sleep(2500);
await shot("8-mauer");
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=11&set=2725:7,2713:1` });
await sleep(2500);
for (let i = 0; i < 40 && !(await state()).images.some((src) => /room-10\/sprite-[1-7]\.png/.test(src)); i++) {
  await click(160, 20);
  await sleep(CLICK_REST_MS);
}
s = await state();
await shot("9-schule-becker");
console.log("schule:", JSON.stringify({ text: s.text, images: s.images }));

// Brand: the street on the evening of the fire.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=15` });
await sleep(5000);
s = await state();
await shot("10-brand");
console.log("brand:", JSON.stringify({ text: s.text, images: s.images.length }));

// Ruine: voices on the background channel while the game stays playable.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=18&set=271d:2` });
await sleep(3000);
s = await state();
await shot("11-ruine-voices");
console.log("ruine:", JSON.stringify({ text: s.text, talking: s.talking, images: s.images.length }));

// The wood: the edge with the shed, and a room of the maze built from the same pictures.
for (const [name, room] of [["12-wald", 23], ["12b-labyrinth-30", 30], ["12c-labyrinth-44", 44]]) {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?room=${room}` });
  await sleep(2500);
  await shot(name);
  s = await state();
  console.log(`${name}:`, JSON.stringify({ header: s.header, images: s.images.length, broken: s.images.filter((src) => src.includes("NOT LOADED")) }));
}

// The finale: party, gang at the door, speech.
for (const [name, query] of [["13-f1-party", "room=27"], ["13b-f2-door", "room=28&set=2726:1"], ["13c-f3-speech", "room=29"]]) {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?${query}` });
  await sleep(3500);
  await shot(name);
  s = await state();
  console.log(`${name}:`, JSON.stringify({ header: s.header, text: s.text, images: s.images.length, broken: s.images.filter((src) => src.includes("NOT LOADED")) }));
}
// Karsten's hand gesture: ringing the bell he turns his back to the viewer.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=6&stay=1&debug` });
await sleep(2500);
await evaluate(`window.__ds.engine.execute(4, 100)`);
const HANDLE_CELS = [21, 22, 23, 24];
let ringCel = -1;
for (let i = 0; i < 400 && !HANDLE_CELS.includes(ringCel); i++) {
  await sleep(25);
  ringCel = await evaluate(`window.__ds.engine.speech?.text.includes("Ring") ? window.__ds.engine.karstenPose.cel : -1`);
}
await shot("14-strasse-bell-gesture");
console.log("bell gesture:", JSON.stringify({ cel: ringCel, text: (await state()).text }));
// Sound: starts with the first real click; the room's music and the bell reach the audio thread.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=6&stay=1&debug` });
await sleep(2500);
await mouse(await clientPoint(193, 137));
/** Waits until the audio thread reports a level, at most `seconds`. */
const heard = async (what, seconds = 5) => {
  let sound = {};
  for (let i = 0; i < seconds * 40 && !(sound.status === "running" && sound.peak > 0.01); i++) {
    await sleep(25);
    sound = JSON.parse(await evaluate(`JSON.stringify((({ status, peak }) => ({ status, peak }))(window.__ds.sound))`));
  }
  console.log(`sound, ${what}:`, JSON.stringify(sound));
};
await heard("music of the street");
// The volume controls of the frame: with the music at 0 nothing is heard while only music plays, at full it is back.
const level = () => evaluate(`window.__ds.sound.peak`);
const setMusic = (step) => evaluate(`document.querySelectorAll('.ds-keys[title="Lautstärke der Musik"] .ds-key')[${step}].click()`);
await setMusic(0);
await sleep(1200);
const muted = await level();
await setMusic(4);
await sleep(1200);
const loud = await level();
console.log("music volume:", JSON.stringify({ muted, loud }));
if (muted > 0.001 || loud < 0.01) errors.push("the volume of the music does not follow its control");
await evaluate(`(window.__ds.engine.stopMusic(), window.__ds.engine.execute(4, 100))`);
await sleep(600);
await heard("the bell without music", 15);

// The stage light of F3: a palette entry takes another colour and the pictures painted with it follow.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=29&debug` });
await sleep(2500);
await evaluate(`(window.__ds.engine.copyColour(0x42, 15), document.querySelector(".ds-screen").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 5, clientY: 5 })))`);
await sleep(800);
await evaluate(`document.querySelector(".ds-screen").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 6, clientY: 5 }))`);
await sleep(200);
await shot("14b-stage-light");
const repainted = await evaluate(`[...document.querySelectorAll(".ds-screen img.ds-layer")].filter((i) => i.src.startsWith("data:")).length`);
console.log("stage light: repainted pictures", repainted);
if (!repainted) errors.push("the stage light did not repaint the pictures of F3");

// The backup of the beginning of the day: made once the first day has begun, and the way back to it from the kitchen.
await send("Page.navigate", { url: `http://localhost:${PORT}/?stay=1&debug&speed=4` });
await sleep(2500);
await settle();
const stored = () => evaluate(`window.localStorage.getItem("dunkle-schatten.slots")`).then((slots) => JSON.parse(slots)?.day ?? null);
let daySave = null;
for (let i = 0; i < 50 && !(daySave = await stored()); i++) await sleep(200);
await click(264, 60);
for (let i = 0; i < 60 && (await state()).header.startsWith(daySave?.room ?? ""); i++) await sleep(200);
await finishDialog();
const away = (await settle()).header;
await evaluate(`(() => {
  window.confirm = () => true;
  document.querySelector('.ds-key[title="Tagesbeginn laden"]').click();
})()`);
// The beginning of day 1 is the new game: the first morning plays again.
await sleep(3000);
const back = (await settle()).header;
console.log("day save:", JSON.stringify({ day: daySave?.day, room: daySave?.room, vars: daySave?.game.vars?.length }), "from", away, "back to", back);
if (!daySave || away === back || back !== `${daySave.room} · Tag ${daySave.day}`) errors.push("the backup of the beginning of the day was not made or did not bring the game back");

// The backup as a file: what the key hands to the browser brings a cleared storage back.
// The switches are the proof: the game writes them only when one is changed (the volume above).
const switches = () => evaluate(`window.localStorage.getItem("dunkle-schatten.settings")`);
const kept = await switches();
const { result: handed } = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `(async () => {
  let blob = null;
  const make = URL.createObjectURL;
  URL.createObjectURL = (b) => ((blob = b), make.call(URL, b));
  HTMLAnchorElement.prototype.click = () => {};
  [...document.querySelectorAll(".ds-key")].find((key) => key.title.startsWith("Alle Spielstände")).click();
  return blob.text();
})()` });
const file = handed.value;
// A file the game refuses is answered with a dialog, which would hold the page.
await evaluate(`window.alert = (text) => console.error("alert: " + text)`);
await evaluate(`(() => {
  window.localStorage.clear();
  window.confirm = () => true;
  const input = document.querySelector('.ds-panel input[type="file"]');
  const files = new DataTransfer();
  files.items.add(new File([${JSON.stringify(file)}], "backup.json", { type: "application/json" }));
  input.files = files.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
})()`);
await sleep(2500);
const again = await switches();
console.log("backup file:", JSON.stringify({ bytes: file.length, switches: again === kept && !!kept }));
if (!kept || again !== kept) errors.push("the backup file did not bring the storage back");

// A finger and the mouse wheel: a tap on a verb and on a thing makes the sentence a click makes, the wheel scrolls the inventory.
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=3&debug&stay=1&items=1,2,3,4,5,6,7,8,9,10` });
await sleep(2500);
// Mother's reproach and its choice come first.
await finishDialog();
await settle();
// "Komfort": the keys, the second mouse button, the double click and the quick save.
const eng = (expression) => evaluate(`(() => { const e = window.__ds.engine; return JSON.stringify(${expression}); })()`).then(JSON.parse);
const KEY_CODES = { " ": 32, Tab: 9, Enter: 13 };
const SHIFT = 8;
const key = async (name, code, type = "keyDown", modifiers = 0) => send("Input.dispatchKeyEvent", { type, key: name, code, modifiers, windowsVirtualKeyCode: KEY_CODES[name] ?? (/^F\d/.test(name) ? 111 + Number(name.slice(1)) : name.toUpperCase().charCodeAt(0)) });
const press = async (name, code, modifiers = 0) => { await key(name, code, "keyDown", modifiers); await key(name, code, "keyUp", modifiers); await sleep(150); };
await evaluate(`document.querySelector(".ds-screen").focus()`);
const signs = () => evaluate(`document.querySelectorAll(".ds-spot__sign").length`);
await key(" ", "Space");
await sleep(200);
await shot("5c-spots");
const spotsHeld = await signs();
await key(" ", "Space", "keyUp");
await sleep(200);
const spotsReleased = await signs();
// A click on nothing in the picture shows the signs alone for a moment.
const nothing = await eng(`(() => { for (let y = 124; y > 90; y -= 4) for (let x = 24; x < 300; x += 8) if (!e.hotspotAt(x, y)) return { x, y }; return null; })()`);
await click(nothing.x, nothing.y);
await sleep(250);
const flashed = JSON.parse(await evaluate(`JSON.stringify({ signs: document.querySelectorAll(".ds-spot__sign").length, names: document.querySelectorAll(".ds-spot__name").length })`));
await shot("5f-spots-flash");
await sleep(2200);
const flashGone = await signs();
await settle();
console.log("spots after a click on nothing:", JSON.stringify({ nothing, flashed, flashGone }));
if (!flashed.signs || flashed.names || flashGone) errors.push("a click on nothing did not show the signs of the hotspots without names for a moment");
await press("6", "Digit6");
const verbByKey = await eng(`e.sentence.verb`);
await eng(`(e.sentence.reset(), 0)`);
const spotOf = (name) => eng(`e.activeSpots().find((spot) => spot.name === ${JSON.stringify(name)})`);
const rightClick = async (at) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: at.x, y: at.y, button: "right", buttons: 2, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: at.x, y: at.y, button: "right", clickCount: 1 });
};
const table = await spotOf("Tisch");
await rightClick(await clientPoint(table.x + 0.5, table.y + 0.5));
const looking = await eng(`{ verb: e.sentence.verb, busy: e.busy }`);
await settle();
// Two clicks on the fridge at the far end: Karsten is there at once.
const fridge = await spotOf("Kühlschrank");
const far = await clientPoint(fridge.x + 0.5, fridge.y + 0.5);
await mouse(far);
await sleep(120);
const underWay = await eng(`e.walker.moving`);
await mouse(far);
await sleep(120);
const arrived = await eng(`!e.walker.moving`);
await settle();
await press("F5", "F5");
const quick = await evaluate(`window.localStorage.getItem("dunkle-schatten.slots")`).then((slots) => JSON.parse(slots)?.quick ?? null);
await press("F9", "F9");
const loading = await eng(`!!e.transition || e.busy`);
await sleep(2500);
// What the saved game recalls: the last pages of speech over the picture, and the table as looked at.
const recap = await evaluate(`document.querySelector(".ds-recap-rows")?.getAttribute("aria-label") ?? null`);
await shot("5d-recap");
await settle();
await evaluate(`document.querySelector(".ds-screen").focus()`);
await key(" ", "Space");
await sleep(200);
const seenSpots = await evaluate(`document.querySelectorAll(".ds-spot[data-seen]").length`);
await key(" ", "Space", "keyUp");
console.log("comfort:", JSON.stringify({ spotsHeld, spotsReleased, verbByKey, looking, underWay, arrived, quick: quick && { room: quick.room, shot: quick.shot?.slice(0, 22), looked: quick.looked, last: quick.last?.length }, loading, recap, seenSpots }));
if (!recap?.startsWith("Zuletzt:") || recap.length < 12) errors.push("loading did not recall the last pages of speech");
if (!seenSpots || seenSpots !== quick?.looked?.length) errors.push(`the markers of the things looked at were not dimmed (${seenSpots})`);
if (!spotsHeld || spotsReleased) errors.push("the hotspots did not show while the space bar was held, or stayed");
if (verbByKey !== 1) errors.push("key 6 did not pick the sixth verb of the panel");
if (looking.verb !== 1 || !looking.busy) errors.push("the second mouse button did not look at the table");
if (!underWay || !arrived) errors.push("a double click did not let Karsten arrive at once");
if (!quick?.shot?.startsWith("data:image/png") || !loading) errors.push("F5 and F9 did not save and load the quick slot");

const tap = async (x, y) => {
  const at = await clientPoint(x, y);
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(150);
};
const { look, slot } = await eng(`{ look: e.data.tables.panel.buttons.find((b) => b.verb === 1), slot: e.data.tables.panel.slots[0] }`);
await tap(look.x + look.w / 2, look.y + look.h / 2);
const tapped = await eng(`{ verb: e.sentence.verb, line: e.sentenceLine }`);
// With comfort the first tap on a thing points at it, the second carries the sentence out.
await tap(slot.x + slot.w / 2, slot.y + slot.h / 2);
const pointedOnly = await eng(`{ line: e.sentenceLine, quiet: !e.busy && !e.talking }`);
await tap(slot.x + slot.w / 2, slot.y + slot.h / 2);
const sentence = await eng(`e.sentenceLine`);
await sleep(300);
const spoken = (await state()).talking;
// What Karsten says about the toolbox, page by page.
let toolbox = "";
for (let i = 0, t = await state(); i < 10 && t.talking; i++, t = await state()) {
  if (t.text && !toolbox.includes(t.text)) toolbox += t.text + " ";
  await click(160, 20);
  await sleep(CLICK_REST_MS);
}
await settle();
const wheel = async (deltaY) => {
  const at = await clientPoint(slot.x + slot.w / 2, slot.y + slot.h / 2);
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: at.x, y: at.y, deltaX: 0, deltaY });
  await sleep(200);
  return eng(`e.inventoryFirst`);
};
const scrolled = [await wheel(100), await wheel(100), await wheel(-100)];
console.log("touch and wheel:", JSON.stringify({ tapped, pointedOnly, sentence, spoken, toolbox, scrolled }));
if (!pointedOnly.quiet || pointedOnly.line === tapped.line) errors.push("the first tap on a thing did not only point at it");
// The page runs with the standard switches: the toolbox's "Jugenzentrum" of the original is put right.
if (!toolbox?.includes("Jugendzentrum")) errors.push("the typing error in the text about the toolbox was not put right");
if (tapped.verb !== 1 || sentence === tapped.line || !spoken) errors.push("tapping a verb and a thing did not make the sentence and Karsten speak");
if (scrolled.join() !== "1,2,1") errors.push(`the mouse wheel did not scroll the inventory (${scrolled})`);

// "Komfort", second part: a finger that rests, two fingers, Tab and Enter, fast forward, dragging an item, the gamepad.
const fingersDown = async (...points) => send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: await Promise.all(points.map(({ x, y }, id) => clientPoint(x, y).then((at) => ({ ...at, id })))) });
const fingersUp = () => send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
const pan = await spotOf("Pfannen");
await fingersDown(pan);
await sleep(800);
const rested = await eng(`{ verb: e.sentence.verb, busy: e.busy || e.talking }`);
await fingersUp();
await settle();
// Two fingers as pointer events of their own: the browser of the test hands on only one touch point.
const finger = (type, pointerId, { x, y }) => evaluate(`(() => {
  const el = document.querySelector(".ds-screen"); const r = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(${JSON.stringify(type)}, { bubbles: true, pointerType: "touch", pointerId: ${pointerId},
    clientX: r.left + r.width * ${x / SCREEN.w}, clientY: r.top + r.height * ${y / SCREEN.h} }));
})()`);
const beside = { x: pan.x + 40, y: pan.y };
await finger("pointerdown", 21, pan);
await finger("pointerdown", 22, beside);
await sleep(250);
const twoFingers = await signs();
const twoFingersQuiet = await eng(`!e.busy && !e.talking`);
await finger("pointerup", 22, beside);
await finger("pointerup", 21, pan);
await sleep(250);
const fingersGone = await signs();

await evaluate(`document.querySelector(".ds-screen").focus()`);
const pointerAt = () => evaluate(`(() => { const p = document.querySelector(".ds-pointer"); return p ? p.style.left + "/" + p.style.top : null; })()`);
await press("Tab", "Tab");
const stopA = { line: await eng(`e.sentenceLine`), at: await pointerAt() };
await press("Tab", "Tab");
const stopB = { line: await eng(`e.sentenceLine`), at: await pointerAt() };
await press("Tab", "Tab", SHIFT);
const stopBack = { line: await eng(`e.sentenceLine`), at: await pointerAt() };
await press("Enter", "Enter");
const entered = await eng(`e.busy || e.talking`);
await settle();

const ticksIn = async (ms) => {
  const from = await evaluate(`window.__ds.ticks`);
  await sleep(ms);
  return (await evaluate(`window.__ds.ticks`)) - from;
};
const plainTicks = await ticksIn(500);
await key("v", "KeyV");
const fastTicks = await ticksIn(500);
await key("v", "KeyV", "keyUp");

// The first item of the panel dragged onto mother: it is given to her.
const mother = await spotOf("Mutter");
const from = await clientPoint(slot.x + slot.w / 2, slot.y + slot.h / 2);
const to = await clientPoint(mother.x + 0.5, mother.y + 0.5);
const dragItem = await eng(`e.shownInventory[0]`);
await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...from });
await send("Input.dispatchMouseEvent", { type: "mousePressed", ...from, button: "left", buttons: 1, clickCount: 1 });
for (const part of [0.3, 0.6, 1]) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, button: "left", buttons: 1 });
await sleep(100);
const dragging = await evaluate(`!!document.querySelector(".ds-dragged")`);
await shot("5e-drag");
await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...to, button: "left", clickCount: 1 });
await sleep(150);
const given = await eng(`{ verb: e.sentence.verb, object: e.sentence.object, second: e.sentence.second, busy: e.busy || e.talking }`);
await settle();

// A gamepad as the browser reports it: the stick moves the pointer, button A clicks.
await evaluate(`(() => {
  window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  navigator.getGamepads = () => [window.__pad];
})()`);
await mouse(await clientPoint(100, 100));
await settle();
const padFrom = await pointerAt();
await evaluate(`(window.__pad.axes[0] = 1, 0)`);
await sleep(400);
await evaluate(`(window.__pad.axes[0] = 0, 0)`);
const padTo = await pointerAt();
const plate = await evaluate(`document.querySelector(".ds-stage").hasAttribute("data-plate")`);
console.log("comfort 2:", JSON.stringify({ rested, twoFingers, twoFingersQuiet, fingersGone, stopA, stopB, stopBack, entered, plainTicks, fastTicks, dragging, dragItem, mother: mother.id, given, padFrom, padTo, plate }));
if (rested.verb !== 1 || !rested.busy) errors.push("a finger resting on the pans did not look at them");
if (!twoFingers || !twoFingersQuiet || fingersGone) errors.push("two fingers did not show the hotspots for as long as they were down");
if (!stopA.at || stopA.at === stopB.at || stopBack.at !== stopA.at || stopA.line === stopB.line || !entered) errors.push("Tab, Shift+Tab and Enter did not move the pointer from thing to thing and act");
if (fastTicks < plainTicks * 4) errors.push(`holding V did not make the clock run faster (${plainTicks} then ${fastTicks} ticks)`);
if (!dragging || given.verb !== 9 || given.object !== dragItem || given.second !== mother.id || !given.busy) errors.push("an item dragged onto mother was not given to her");
if (!padFrom || padFrom === padTo) errors.push("the stick of a gamepad did not move the pointer");
if (!plate) errors.push("speech has no plate behind it with comfort");

// Milder picture effects where the system asks for them: a room change fades over black instead of the mosaic.
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await send("Page.navigate", { url: `http://localhost:${PORT}/?stay=1&debug&speed=4` });
await sleep(2500);
await settle();
await click(264, 60);
let fade = null;
for (let i = 0; i < 300 && !fade; i++) {
  fade = await evaluate(`(() => { const t = document.querySelector(".ds-transition"); return t && t.tagName + " " + t.className.includes("--fade"); })()`);
  await sleep(20);
}
const reducedKey = await evaluate(`[...document.querySelectorAll(".ds-key")].find((key) => key.title.startsWith("Bildeffekte"))?.getAttribute("aria-pressed")`);
console.log("reduced motion:", JSON.stringify({ fade, reducedKey }));
if (fade !== "DIV true" || reducedKey !== "true") errors.push("the system's wish for less motion did not reach the room change");
await send("Emulation.setEmulatedMedia", { features: [] });

// "Einordnung": a page of speech unlocks its board, the overlay lists it, and opening it takes the mark away.
const contextKey = `[...document.querySelectorAll(".ds-key")].find((key) => key.querySelector("canvas")?.getAttribute("aria-label")?.startsWith("Einordnung ("))`;
const boardsOf = () => evaluate(`JSON.stringify({
  head: ${contextKey}?.querySelector("canvas").getAttribute("aria-label") ?? null,
  boards: document.querySelectorAll("#ds-context .ds-overlay__entry").length - document.querySelectorAll('#ds-context .ds-overlay__entry canvas[aria-label^="Noch offen"], #ds-context .ds-overlay__entry canvas[aria-label^="Glossar"], #ds-context .ds-overlay__entry canvas[aria-label^="Zeitstrahl"]').length,
  timeline: document.querySelector('#ds-context .ds-overlay__entry canvas[aria-label^="Zeitstrahl"]')?.getAttribute("aria-label") ?? null,
  fresh: document.querySelectorAll("#ds-context .ds-overlay__entry[data-fresh]").length,
  page: document.querySelector("#ds-context .ds-overlay__page")?.dataset.page ?? null,
  links: [...document.querySelectorAll("#ds-context .ds-overlay__page .ds-links a")].filter((a) => a.href.startsWith("https://") && a.target === "_blank").length,
  key: [...document.querySelectorAll(".ds-key canvas")].some((c) => c.getAttribute("aria-label") === "Einordnung"),
  stored: window.localStorage.getItem("dunkle-schatten.context"),
})`).then(JSON.parse);
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=6&items=19&debug` });
await sleep(2500);
await evaluate(`window.localStorage.removeItem("dunkle-schatten.context")`);
const boardsBefore = await boardsOf();
await settle();
await eng(`(e.execute(1, 19), 0)`);
await sleep(600);
const boardsUnlocked = await boardsOf();
await settle();
await evaluate(`(${contextKey}.click(), 0)`);
await sleep(300);
const boardsSeen = await boardsOf();
// The timeline lists the events of the unlocked boards around the year of the game, and each leads to its board.
await evaluate(`(document.querySelector('#ds-context .ds-overlay__entry canvas[aria-label^="Zeitstrahl"]')?.closest("button").click(), 0)`);
await sleep(200);
const timelineShown = await evaluate(`JSON.stringify({ page: document.querySelector("#ds-context .ds-overlay__page")?.dataset.page ?? null, rows: document.querySelectorAll(".ds-timeline li").length, game: document.querySelectorAll(".ds-timeline__game").length })`).then(JSON.parse);
await shot("7-timeline");
await evaluate(`(document.querySelector(".ds-timeline a[data-board]")?.click(), 0)`);
await sleep(200);
const timelineLed = await evaluate(`document.querySelector("#ds-context .ds-overlay__page")?.dataset.page ?? null`);
await shot("7-boards");
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=3&debug&preset=1994` });
await sleep(2500);
const boards1994 = await boardsOf();
await send("Page.navigate", { url: `http://localhost:${PORT}/?room=3` });
await sleep(2500);
const boardsPlain = await boardsOf();
console.log("boards:", JSON.stringify({ boardsBefore, boardsUnlocked, boardsSeen, boards1994: boards1994.head, boardsPlain: boardsPlain.head }));
if (boardsBefore.boards !== 0 || !boardsBefore.key || boardsUnlocked.boards !== 1 || boardsUnlocked.fresh !== 1 || !boardsUnlocked.head?.includes(" neu") || boardsUnlocked.stored !== '["broschuere"]') errors.push("looking at the brochure did not unlock its board");
if (boardsSeen.fresh !== 0 || boardsSeen.boards !== 1 || boardsSeen.page !== "broschuere") errors.push("opening a board did not take its mark away");
if (!boardsSeen.links) errors.push("an open board does not link its sources");
console.log("timeline:", JSON.stringify({ entry: boardsUnlocked.timeline, timelineShown, timelineLed }));
if (timelineShown.page !== "zeitstrahl" || timelineShown.rows !== 2 || timelineShown.game !== 1 || timelineLed !== "broschuere") errors.push("the timeline does not list the events of the unlocked board or does not lead to it");
if (boards1994.head !== null) errors.push('the boards show with "Wie 1994"');
if (boardsPlain.timeline !== "Zeitstrahl (1)") errors.push("the timeline does not show in a plain game");
if (!boardsPlain.head?.startsWith("Einordnung (1/15)") || !boardsPlain.key) errors.push("the approved boards and their switch do not show in a plain game");

// Spiel+: looked at again, a thing says something new; with the switch off, and with "Wie 1994", it says what it always said.
const CUPBOARD = 64;
const lookedTwice = async (query) => {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?room=4&debug&speed=20${query}` });
  await sleep(2500);
  await settle();
  const texts = [];
  for (let i = 0; i < 2; i++) {
    const from = await evaluate(`window.__ds.said.length`);
    await eng(`(e.execute(1, ${CUPBOARD}), 0)`);
    await sleep(400);
    await settle();
    texts.push(await evaluate(`window.__ds.said.slice(${from}).join(" / ")`));
  }
  // The version is picked at the start and shown under "Stand"; no key changes it in a running game.
  const key = await evaluate(`(() => { const has = (label) => !!document.querySelector('canvas[aria-label="' + label + '"]'); return ["Erweitert", "Original", "Wie 1994"].filter(has).join() + "/" + !!document.querySelector('.ds-key canvas[aria-label="Spiel+"], .ds-key canvas[aria-label="Wie 1994"]'); })()`);
  return { texts, key, loaded: await eng(`e.plus !== null`) };
};
const plusOn = await lookedTwice("");
const plusOff = await lookedTwice("&preset=original");
const plus1994 = await lookedTwice("&preset=1994");
console.log("Spiel+:", JSON.stringify({ plusOn, plusOff, plus1994 }));
if (!plusOn.loaded || !plusOn.texts[0] || plusOn.texts[0] === plusOn.texts[1] || plusOn.key !== "Erweitert/false") errors.push("with Spiel+ a thing looked at twice did not say something new");

// Spiel+ in the frame: the notebook uncovers its hint, and after the game the epilogue tells how it turned out.
const notebookOf = () => evaluate(`JSON.stringify((() => {
  const panel = document.querySelector("#ds-notebook");
  return panel && { note: panel.querySelector("p")?.textContent ?? "", hints: panel.querySelectorAll("section").length, key: panel.querySelector(".ds-key canvas")?.getAttribute("aria-label") ?? null };
})())`).then(JSON.parse);
const openGame = async (query, room = 4) => {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?room=${room}&debug&speed=20${query}` });
  await sleep(2500);
  await settle();
};
await openGame("&preset=1994");
const notebook1994 = await notebookOf();
await openGame("&preset=standard");
const notebookFresh = await notebookOf();
await evaluate(`document.querySelector("#ds-notebook .ds-key")?.click()`);
await sleep(150);
const notebookOpen = await notebookOf();
await evaluate(`document.querySelector("#ds-notebook").scrollIntoView()`);
await shot("8-notebook");
// Uncovered hints belong to the game: another one begins with them covered.
await openGame("&preset=standard");
const notebookKept = await notebookOf();
await eng(`(e.plusState.flags.push("tom-angerufen"), e.endGame(), 0)`);
await sleep(600);
// In the frame the epilogue is an overlay with a page per board; behind the credits it stands on the game screen.
await evaluate(`([...document.querySelectorAll("#ds-epilogue .ds-overlay__entry")].find((entry) => entry.querySelector('canvas[aria-label="Tom"]'))?.click(), 0)`);
await sleep(200);
const epilogue = JSON.parse(await evaluate(`JSON.stringify({
  boards: document.querySelectorAll("#ds-epilogue .ds-overlay__entry").length,
  tom: document.querySelector("#ds-epilogue .ds-overlay__page p")?.textContent ?? "",
  notebook: Boolean(document.querySelector("#ds-notebook")),
  screenBefore: Boolean(document.querySelector(".ds-epilogue")),
})`));
await eng(`(e.out.push({ kind: "quit" }), 0)`);
await sleep(600);
epilogue.screen = await evaluate(`[...document.querySelectorAll(".ds-epilogue canvas")].map((c) => c.getAttribute("aria-label")).filter((t) => t.startsWith("Ein Jahr") || t.startsWith("Weiter")).join(" | ")`);
await shot("9-epilogue");
console.log("notebook and epilogue:", JSON.stringify({ notebook1994, notebookFresh, notebookOpen, notebookKept, epilogue }));
if (notebook1994 !== null) errors.push('the notebook shows with "Wie 1994"');
if (!notebookFresh?.note || notebookFresh.hints !== 0 || notebookFresh.key !== "Was soll ich tun?") errors.push("with Spiel+ the notebook does not show the note of the task with its hint covered");
if (notebookOpen?.hints !== 1 || notebookOpen.key !== null) errors.push("the key of the notebook did not uncover its hint");
if (notebookKept?.hints !== 0) errors.push("a hint uncovered in one game shows in the next");
if (epilogue.screenBefore || !epilogue.screen.startsWith("Ein Jahr später: ") || !epilogue.screen.endsWith("Weiter 1/8")) errors.push("the epilogue does not come on the screen behind the credits");
if (epilogue.boards !== 8 || !epilogue.tom.includes("Gymnasium") || epilogue.notebook) errors.push("after the game the epilogue does not tell how it turned out");
if (plusOff.loaded || plusOff.texts[0] !== plusOn.texts[0] || plusOff.texts[1] !== plusOn.texts[0]) errors.push("without Spiel+ a thing does not say the original's text each time");
if (plus1994.loaded || plus1994.texts[1] !== plusOn.texts[0] || plus1994.key !== "Wie 1994/false") errors.push('"Wie 1994" does not hold Spiel+ off');

// Comfort: the verb button under the pointer lights up; with "Wie 1994" the panel stays as it was.
const verbHover = async (query) => {
  // Karsten's room: nothing speaks there that a click would cut short instead of reaching the panel.
  await openGame(query);
  // First the place of the screen in the window, then the point on it.
  await evaluate(`document.querySelector(".ds-screen").scrollIntoView()`);
  const at = JSON.parse(await evaluate(`JSON.stringify((() => {
    const screen = document.querySelector(".ds-screen").getBoundingClientRect();
    const b = window.__ds.engine.data.tables.panel.buttons[0];
    return { x: screen.left + ((b.x + b.w / 2) / 320) * screen.width, y: screen.top + ((b.y + b.h / 2) / 200) * screen.height };
  })())`));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
  await sleep(200);
  const lit = await evaluate(`document.querySelectorAll(".ds-verb-hover").length`);
  // A click picks the verb: its button keeps a frame, also with the pointer elsewhere, until the same button lays it down.
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: at.x, y: at.y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: at.x, y: at.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x + 200, y: at.y });
  await sleep(200);
  const chosen = await evaluate(`document.querySelectorAll(".ds-verb-chosen").length`);
  const picked = await eng(`e.chosenVerb`);
  if (query.includes("standard")) await shot("10-verb-hover");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: at.x, y: at.y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: at.x, y: at.y, button: "left", clickCount: 1 });
  await sleep(200);
  const laidDown = await evaluate(`document.querySelectorAll(".ds-verb-chosen").length`);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y - 150 });
  await sleep(200);
  return { lit, chosen, picked, laidDown, away: await evaluate(`document.querySelectorAll(".ds-verb-hover").length`) };
};
const hoverStandard = await verbHover("&preset=standard");
const hover1994 = await verbHover("&preset=1994");
console.log("verb hover:", JSON.stringify({ hoverStandard, hover1994 }));
if (hoverStandard.lit !== 1 || hoverStandard.away !== 0) errors.push("the verb button under the pointer does not light up, or stays lit");
if (hoverStandard.chosen !== 1 || hoverStandard.picked !== 3 || hoverStandard.laidDown !== 0) errors.push("the button of the picked verb is not marked, or stays marked once the verb is laid down");
if (hover1994.lit !== 0 || hover1994.chosen !== 0) errors.push('a verb button lights up or is marked with "Wie 1994"');

// Saved games belong to their version: each keeps its own slots. And the rail's settings: the rest waits in a window.
const slotKeys = () => evaluate(`JSON.stringify(Object.keys(window.localStorage).filter((key) => key.startsWith("dunkle-schatten.slots")).sort())`).then(JSON.parse);
await evaluate(`window.localStorage.clear()`);
// Started at the beginning, each game saves its first day by itself.
const beginIn = async (preset, slots) => {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?stay=1&debug&speed=4&preset=${preset}` });
  await sleep(2500);
  await settle();
  for (let i = 0; i < 50 && (await slotKeys()).length < slots; i++) await sleep(200);
  return slotKeys();
};
const slotsStandard = await beginIn("standard", 1);
const slotsBoth = await beginIn("original", 2);
const dayOriginal = await evaluate(`!!JSON.parse(window.localStorage.getItem("dunkle-schatten.slots.original") ?? "{}").day`);
await evaluate(`[...document.querySelectorAll(".ds-key")].find((key) => key.querySelector('canvas[aria-label="Erweitert ..."]')).click()`);
await sleep(300);
const popup = JSON.parse(await evaluate(`JSON.stringify({ open: document.querySelector("#ds-settings").open, keys: document.querySelectorAll("#ds-settings .ds-key").length, log: !!document.querySelector(".ds-log") })`));
await shot("15-settings");
await evaluate(`document.querySelector("#ds-settings .ds-overlay__head .ds-key").click()`);
const popupClosed = !(await evaluate(`document.querySelector("#ds-settings").open`));
console.log("versions and settings:", JSON.stringify({ slotsStandard, slotsBoth, dayOriginal, popup, popupClosed }));
if (slotsStandard.join() !== "dunkle-schatten.slots" || slotsBoth.join() !== "dunkle-schatten.slots,dunkle-schatten.slots.original" || !dayOriginal) errors.push("the saved games are not kept apart by version");
if (!popup.open || popup.keys < 8 || !popupClosed) errors.push('the window "Erweitert" does not open with the settings, or does not close');

// The way in: before the first start without parameters, once. First the game around its title picture, then the remake with the content note and the choice of the version.
const entry = () => evaluate(`JSON.stringify({
  page: document.querySelector(".ds-entry")?.dataset.page ?? null,
  text: document.querySelector(".ds-entry")?.textContent ?? "",
  picture: document.querySelector(".ds-entry__picture img")?.naturalWidth ?? 0,
  keys: [...document.querySelectorAll(".ds-entry .ds-key canvas")].map((c) => c.getAttribute("aria-label")),
  game: !!document.querySelector(".ds-fullscreen"),
  plus: JSON.parse(window.localStorage.getItem("dunkle-schatten.settings") ?? "{}").plus ?? null,
})`).then(JSON.parse);
const plain = async () => {
  await send("Page.navigate", { url: `http://localhost:${PORT}/` });
  await sleep(2500);
  return entry();
};
await evaluate(`window.localStorage.clear()`);
const about = await plain();
await shot("14-about");
await evaluate(`document.querySelector(".ds-entry__foot .ds-key").click()`);
await sleep(300);
const first = await entry();
await shot("14-notice");
await evaluate(`document.querySelector('.ds-entry__version[data-preset="original"] .ds-key').click()`);
await sleep(800);
const picked = await entry();
const title = await evaluate(`document.querySelector(".ds-title__sub canvas")?.getAttribute("aria-label") ?? null`);
const second = await plain();
console.log("way in:", JSON.stringify({ about: { ...about, text: about.text.length }, first: { ...first, text: first.text.length }, picked: { keys: picked.keys, game: picked.game, plus: picked.plus }, title, second: { keys: second.keys, game: second.game } }));
if (about.page !== "game" || !about.text.includes("Jugendzentrum") || about.picture !== 320 || about.keys.join() !== "Weiter" || about.game) errors.push("the way in does not begin with what the game is about, around its title picture");
if (first.page !== "remake" || !first.text.includes("in den Browser") || !first.text.includes("stammt von 1994") || first.keys.join() !== "Erweitert spielen,Original spielen,Zurück" || first.game) errors.push("why the remake exists, the content note and the two versions did not follow");
if (picked.keys.length || !picked.game || picked.plus !== false) errors.push('"Original spielen" did not start the game without Spiel+');
if (title !== "Original") errors.push(`the title of the frame does not name the version (${title})`);
if (second.keys.length || !second.game) errors.push("the way in came up a second time");
// "Neu starten" leaves a mark: the next plain start asks for the version again, without the first page.
await evaluate(`window.localStorage.setItem("dunkle-schatten.entry", "pick")`);
const askedAgain = await plain();
console.log("version again:", JSON.stringify({ page: askedAgain.page, keys: askedAgain.keys, game: askedAgain.game }));
if (askedAgain.page !== "remake" || askedAgain.keys.length !== 3 || askedAgain.game) errors.push("after a restart the version is not asked for again");
await evaluate(`document.querySelector('.ds-entry__version[data-preset="standard"] .ds-key').click()`);
await sleep(800);

// Comfort: a plain start goes on where the last one stopped, without the intro, and keeps that game as it goes; a hint uncovered there stays so.
const resumeOf = () => evaluate(`window.localStorage.getItem("dunkle-schatten.resume")`).then(JSON.parse);
await beginIn("standard", 1);
await evaluate(`document.querySelector("#ds-notebook .ds-key")?.click()`);
const notKept = await resumeOf();
await evaluate(`window.localStorage.setItem("dunkle-schatten.resume", JSON.stringify(JSON.parse(window.localStorage.getItem("dunkle-schatten.slots")).day))`);
const goOn = async () => ({ ...(await plain()), loader: await evaluate(`!!document.querySelector("#ds-loader")`), room: (await state()).header, notebook: await notebookOf() });
const resumed = await goOn();
// The game kept was that of the first morning: it plays again and leads into the talk in the kitchen, which has to end before the game is kept anew.
for (let i = 0; i < 20 && (await resumeOf())?.shot !== null; i++) {
  await settle();
  await finishDialog();
  await sleep(500);
}
const resumedAt = (await state()).header;
await evaluate(`document.querySelector("#ds-notebook .ds-key")?.click()`);
await sleep(300);
const keptAgain = await resumeOf();
const resumedAgain = await goOn();
await shot("17-resumed");
console.log("go on:", JSON.stringify({ notKept: !!notKept, resumed: { game: resumed.game, loader: resumed.loader, room: resumed.room, hints: resumed.notebook?.hints }, resumedAt, kept: { shot: keptAgain?.shot?.length, hints: keptAgain?.hints }, again: { game: resumedAgain.game, room: resumedAgain.room, hints: resumedAgain.notebook?.hints } }));
if (notKept) errors.push("a start with parameters in the address is kept as the game to go on with");
if (resumed.game || resumed.keys.length || resumed.loader || !resumed.room.startsWith("Zimmer") || resumed.notebook?.hints !== 0) errors.push("a plain start does not go on in the game of the last visit");
if (keptAgain?.shot !== null || keptAgain.hints?.hints !== 1 || resumedAgain.game || resumedAgain.notebook?.hints !== 1) errors.push("the game gone on with is not kept as it stands, with its uncovered hint");
await evaluate(`window.localStorage.removeItem("dunkle-schatten.resume")`);

// Behind the intro: "Wie 1994" opens the options menu on the black picture as XP01 does, and "Zum Spiel" begins the game; the other versions begin at once.
const start = (expression) => evaluate(`(() => { const e = window.__ds.engine; return JSON.stringify(${expression}); })()`).then(JSON.parse);
const behindIntro = async (preset) => {
  await send("Page.navigate", { url: `http://localhost:${PORT}/?intro&debug&speed=20&preset=${preset}` });
  await sleep(2500);
  for (let i = 0; i < 200 && (await start(`!!e.screen`)); i++) {
    await start(`(e.screen?.menu ? e.clickStart(0) : e.click(), 0)`);
    await sleep(50);
  }
  for (let i = 0; i < 100 && (await start(`!!e.transition`)); i++) await sleep(50);
  await sleep(200);
  return start(`{ dark: e.dark, menu: !!e.menu, room: e.room.name, pieces: document.querySelectorAll(".ds-screen img.ds-layer").length }`);
};
const direct = await behindIntro("standard");
await shot("16-start-direct");
const atMenu = await behindIntro("1994");
await shot("15-start-menu");
await start(`(e.clickMenu(7), 0)`);
await sleep(1500);
await shot("16-start-game");
const begun = await start(`{ dark: e.dark, menu: !!e.menu, room: e.room.name, config: !!window.localStorage.getItem("dunkle-schatten.config") }`);
console.log("start:", JSON.stringify({ direct, atMenu, begun }));
if (direct.dark || direct.menu) errors.push("behind the intro the game did not begin at once");
if (!atMenu.dark || !atMenu.menu || begun.dark || begun.menu || !begun.config) errors.push('with "Wie 1994" the menu of the start did not open or did not begin the game');
console.log(errors.length ? "page errors:\n  " + errors.join("\n  ") : "no page errors");
stop();
process.exit(0);
