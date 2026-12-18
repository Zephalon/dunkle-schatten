// Headless check of the engine core against the extracted original data.
// Bundles src/engine with esbuild and plays Karstens Zimmer through the
// public Engine API. Needs `npm run extract:logic` and extract_code_tables.py.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;
const outfile = ROOT + "tools/_engine.bundle.mjs";
const LOGIC = ROOT + "public/assets/extracted/logic/";

await build({
  stdin: {
    contents: `export * from "./src/engine/engine"; export * from "./src/engine/data";
      export * from "./src/engine/globals"; export * from "./src/engine/rooms"; export * from "./src/engine/memory";
      export * from "./src/ui/fixes"; export * from "./src/ui/settings";
      export * from "./src/engine/plus/load"; export * from "./src/engine/plus/patch"; export * from "./src/engine/plus/variants"; export * from "./src/engine/plus/conditions"; export * from "./src/engine/plus/scenes"; export * from "./src/engine/plus/tasks";`,
    resolveDir: ROOT,
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile,
  logLevel: "silent",
});
const E = await import(pathToFileURL(outfile).href);

const data = await E.loadGameData(async (file) => JSON.parse(await readFile(new URL(file, "file://" + LOGIC), "utf8")));
/**
 * Most scenes are played with the comfort switch that keeps Karsten in the
 * room after a talk; the original sends him out (text codes 120..129).
 */
const newEngine = (stayAfterTalk = true) => {
  const e = new E.Engine(data, E.ROOM_MODULES, E.GLOBAL_HANDLERS);
  e.comfort.stayAfterTalk = stayAfterTalk;
  return e;
};
const engine = newEngine(false);

const assert = (cond, msg) => {
  if (cond) console.log("ok:", msg);
  else {
    console.error("FAIL:", msg);
    process.exitCode = 1;
  }
};
// Runs a verb and lets Karsten walk there first.
const act = (verb, target) => {
  engine.execute(verb, target);
  engine.settle();
};
const pages = () => engine.drain().filter((o) => o.kind === "page").map((o) => o.text);
const id = (name) => engine.logic.hotspots.find((h) => h.name === name).id;
const { VERB, ADDR } = E;

// Day 0: Karsten lies in bed, the opening dialog wakes him and starts day 1.
engine.enterRoom(E.START_ROOM);

// Speech runs on the game clock: one page at a time, events fire when their page comes up.
const bed = id("Bett");
assert(!engine.karstenVisible && engine.drawList().some((o) => o.id === bed) && engine.speakerObject(0) === bed, "Karsten lies in bed: he is part of its picture and his text hangs over it");
assert(engine.talking && engine.speech === null, "what the sleeper says is held back");
engine.tick(120);
assert(engine.speech === null, "for a second");
engine.tick(2);
const first = engine.speech;
assert(first?.text === "* Schnarch! *" && first.slot === 0, "then the first page is on screen");
assert(first.ticks === 120 + 8 * 13 + ((10 * 13) >> 5), `page time follows the original formula (${first.ticks} ticks)`);
assert(engine.mem.get(ADDR.DAY) === 0, "the new day has not started while he still snores");
engine.execute(VERB.LOOK, id("Schrank"));
assert(!engine.busy, "no verbs while somebody speaks");
engine.tick(first.ticks - 4); // its time runs from the pass of the clock that showed it
assert(engine.speech === first, "the page stays for its time");
engine.tick(2);
assert(engine.speech === null && engine.talking, "the next page is held back again");
engine.tick(122);
const second = engine.speech;
assert(second?.text === "* Gähn! *", "then it comes up");
engine.click();
engine.tick(38);
assert(engine.speech === second, "a click leaves the page 40 ticks");
engine.tick(2);
assert(engine.speech !== second, "and then it is gone");
// The last line carries text code 120: Karsten is sent through the door (exit 100) once he has spoken.
const untilSilent = (e) => {
  for (let t = 0; e.talking && !e.options && t < 60000; t += 2) e.tick(2);
};
/** Takes back an order the game gave Karsten himself, as a player's click elsewhere would. */
const stay = (e) => {
  e.sentence.reset();
  e.completion = null;
  e.settle();
};
untilSilent(engine);
engine.tick(4);
assert(!engine.talking && engine.speech === null, "the dialog ends by itself");
assert(engine.busy && engine.sentence.verb === VERB.WALK_THROUGH && engine.sentence.object === 100, "then Karsten sets out for the door by himself");
stay(engine);
engine.comfort.stayAfterTalk = true;
let text = pages();
assert(text[0] === "* Schnarch! *", "opening starts with the snore");
assert(text.some((t) => t.startsWith("Mist, ich hab total verpennt.")), "opening reaches the wake-up line");
assert(engine.mem.get(ADDR.DAY) === 1, "first wake-up makes it day 1");
assert(engine.mem.get(ADDR.BED) === 0, "Karsten is out of bed");
assert(engine.karstenVisible && !engine.drawList().some((o) => o.id === bed) && engine.speakerObject(0) === null, "the bed is empty and he stands in the room");

// Walking: Karsten starts on the bed's waypoint and reaches the cupboard in about two seconds.
assert(engine.walker.at === id("Bett") || engine.walker.at > 0, "Karsten stands on a waypoint");
engine.execute(VERB.LOOK, id("Schrank"));
assert(engine.busy && pages().length === 0, "the answer waits until he has walked there");
engine.defaultVerb(id("Tür")); // the pointer wanders over other hotspots meanwhile
let ticks = 0;
for (; engine.walker.moving; ticks += 2) engine.tick(2);
engine.tick(2); // the main loop notices that he stands and runs the handlers
assert(engine.walker.at === id("Schrank") && engine.walker.scale === 404, "he arrives at the cupboard, scaled for the foreground");
assert(ticks > 60 && ticks < 600, `the walk takes a plausible time (${(ticks / 120).toFixed(2)} s)`);
assert(pages()[0] === "Da sind meine\nKlamotten drin.", "then the answer comes");
engine.settle();

// Hover proposes the verb the original shows in the sentence line.
assert(engine.defaultVerb(id("Schrank")) === VERB.LOOK, "plain hotspot proposes Betrachte");
assert(engine.defaultVerb(id("Tür")) === VERB.WALK_THROUGH, "door proposes Gehe durch");

// Default answers come from the hotspot record.
act(VERB.LOOK, id("Schrank"));
assert(pages()[0] === "Da sind meine\nKlamotten drin.", "Betrachte Schrank uses reply slot 2");
act(VERB.USE, id("Schrank"));
assert(pages()[0] === "Nee, den laß ich\nmal lieber zu.", "Benutze Schrank uses reply slot 1");
act(VERB.TAKE, id("Poster"));
assert(pages()[0] === "Das bleibt hängen!", "Nimm Poster uses reply slot 4");
act(VERB.TALK, id("Spiegel"));
assert(pages()[0].startsWith('"Spieglein, Spieglein'), "Sprich mit Spiegel uses reply slot 3");

// Room handlers override the defaults.
act(VERB.USE, id("Bett"));
assert(pages()[0] === "Was soll ich denn\njetzt schon in der Falle?", "Benutze Bett while awake");

// The drawer has to be opened before its content shows.
act(VERB.LOOK, id("Schublade"));
assert(pages()[0] === "Eine Schublade von\nmeinem Schreibtisch.", "closed drawer: default answer");
act(VERB.OPEN, id("Schublade"));
act(VERB.LOOK, id("Schublade"));
assert(pages()[0] === "Mann, da ist ja\nmeine Taschenlampe!", "first look into the open drawer finds the torch");
assert(engine.hasItem(2), "torch is in the inventory");
act(VERB.LOOK, id("Schublade"));
assert(pages()[0] === "Die Schublade ist leer!", "second look: drawer is empty");

act(VERB.TAKE, id("Werkzeugkasten"));
assert(pages()[0] === "Mein Werkzeugkasten!", "Nimm Werkzeugkasten plays its dialog");
assert(engine.hasItem(1) && engine.hotspot(1) === null, "toolbox is taken and gone from the room");
assert(engine.inventory.join() === "1,2,19", "inventory stays sorted like the original");
assert(!engine.drawList().some((o) => o.id === 1), "taken toolbox is no longer drawn");
assert(engine.drawList().some((o) => o.id === id("Schublade")), "open drawer is drawn");

// Through the door into the kitchen: the closed door is opened on the way.
assert(engine.objectState(id("Tür")) === 0, "door starts closed");
// Doors run their animation script (interpreter of segment 0883): hidden, half open, open, 10 ticks each.
const door = id("Tür");
const doorSprite = () => engine.drawList().find((o) => o.id === door)?.sprite ?? null;
const doorBase = engine.logic.scene.layers.flatMap((l) => l.objects).find((o) => o.id === door).spriteB;
engine.execute(VERB.OPEN, door);
for (let t = 0; engine.awaitedEvent === 0 && t < 2000; t += 2) engine.tick(2); // he walks to the door first
assert(engine.objectState(door) === 0 && doorSprite() === null, "Öffne starts with the door still closed");
const seen = [{ t: 0, sprite: null }];
for (let t = 0; engine.awaitedEvent !== 0 && t < 200; t += 2) {
  engine.tick(2);
  if (seen.at(-1)?.sprite !== doorSprite()) seen.push({ t, sprite: doorSprite() });
}
assert(seen.map((s) => s.sprite).join() === [null, doorBase, doorBase + 1].join(), "the door swings open over its two frames");
assert(seen[2].t - seen[1].t === 10, "each frame of the door stays 10 ticks");
assert(engine.objectState(door) === 1, "then the door counts as open");
assert(engine.drain().some((o) => o.kind === "sound" && o.sound === 3), "its script asks for the door sound");
act(VERB.LOOK, id("Schrank"));
assert(engine.objectState(door) === 0 && doorSprite() === null, "the door closes by itself once Karsten walks away");
pages();
act(VERB.WALK_THROUGH, id("Tür"));
engine.settle();
assert(engine.room.name === "Küche", "Gehe durch Tür leads to the kitchen");
assert(engine.walker.at === id("Mutter"), "he comes in through the stairs exit and walks over to mother");
text = pages();
assert(text[0] === "Moin, Mutter!", "kitchen opens with the first talk to mother");
assert(engine.options?.length === 3, "mother's reproach offers three answers");
assert(engine.mem.get(ADDR.STORY) === 1, "story step advanced on entering");
act(VERB.LOOK, id("Herd"));
assert(pages().length === 0, "no verbs while a choice is open");
engine.choose(0);
assert(engine.speech?.slot === 0, "Karsten says the picked answer himself");
engine.settle();
text = pages();
assert(text[0].startsWith("Ich hab den Wecker total überh"), "picked answer is spoken");
assert(engine.options === null || engine.options.length > 0, "dialog continues after the choice");
while (engine.options) {
  engine.choose(0);
  engine.settle();
}
assert(!engine.talking, "the talk with mother comes to an end");
pages();

act(VERB.WALK_THROUGH, id("Treppenhaus"));
assert(engine.room.name === "Küche" && pages()[0].startsWith("Da komm ich doch her!"), "stairs are refused before the trip to town");
act(VERB.LOOK, id("Spüle"));
assert(engine.hasItem(4) && pages().some((t) => t.includes("Gummihandschuhe")), "sink yields the rubber gloves");
act(VERB.WALK_THROUGH, id("Tür"));
assert(engine.room.name === "Küche" && pages()[0].startsWith("Keinen Bock, jetzt ins"), "living room is refused on day 1");

// Shared dialogs from DIALOG.DAT.
act(VERB.LOOK, 1);
assert(pages()[0] === "Mein alter Werkzeugkasten.", "Betrachte on an inventory item plays its description");
act(VERB.TAKE, id("Herd"));
assert(pages().length > 0, "Nimm without an own answer gets one from the game");

// Karsten's talk gestures (shared scripts in DIALOG.DAT, driven by the text codes 100..112).
const visit = newEngine(); // a first visit of the kitchen
visit.enterRoom(3);
assert(visit.talking && visit.speech === null, "in the kitchen the first line waits until Karsten has walked over");
for (let t = 0; visit.walker.moving && t < 2000; t += 2) visit.tick(2);
visit.tick(2);
assert(visit.speech?.text === "Moin, Mutter!", "then it comes up");
const cels = { own: new Set(), listening: new Set() };
for (let t = 0; t < 3000 && !visit.options; t += 2) {
  visit.tick(2);
  if (visit.speech) cels[visit.speech.slot === 0 ? "own" : "listening"].add(visit.karstenPose.cel);
}
const gestureCels = (set) => [...set].every((c) => c === 13 || (c >= 28 && c <= 30)) && set.size > 1;
assert(gestureCels(cels.own) && gestureCels(cels.listening), "he gestures to the right with cels 28..30 while talking and listening");
while (visit.options) {
  visit.choose(0);
  visit.settle();
}
assert(visit.karstenPose.cel === 13 && !visit.karstenPose.mirrored, "after the talk he stands normally, still facing mother");

// Mother is a figure of two objects: the script moves her upper half, the lower half hangs below it.
engine.enterRoom(3);
engine.settle();
while (engine.options) {
  engine.choose(0);
  engine.settle();
}
const draw = (objectId) => engine.drawList().find((o) => o.id === objectId);
const upper = engine.logic.scene.layers.flatMap((l) => l.objects).find((o) => o.id === 200);
const framesSeen = new Set();
let attached = true;
for (let t = 0; t < 3000; t += 2) {
  engine.tick(2);
  const top = draw(200);
  framesSeen.add(top.sprite - upper.spriteB);
  attached &&= draw(201).y === top.y + engine.logic.sprites[top.sprite].h && draw(201).x === top.x;
}
assert(attached, "mother's lower half always sits right below her upper half");
assert([...framesSeen].every((f) => f >= 6 && f <= 11) && framesSeen.size > 2, `at work she moves through frames 6..11 (${[...framesSeen].sort((a, b) => a - b)})`);
engine.execute(VERB.TALK, 200);
const talking = new Set();
for (let t = 0; t < 6000 && (engine.busy || engine.talking) && !engine.options; t += 2) {
  engine.tick(2);
  if (engine.speech?.slot === 1) talking.add(draw(200).sprite - upper.spriteB);
}
assert(talking.size > 1 && [...talking].some((f) => f <= 4), `while she speaks her talking frames 0..4 play (${[...talking].sort((a, b) => a - b)})`);
while (engine.options) {
  engine.choose(0);
  engine.settle();
}
engine.settle();

// Objects that animate by themselves without a script (f_0883_012a, random mode): chunk 14, object 211.
engine.enterRoom(data.rooms.find((r) => r.chunk === 14).index);
const flicker = engine.logic.scene.layers.flatMap((l) => l.objects).find((o) => o.id === 211);
engine.showObject(211);
assert(engine.animating, "the room reports a self-running animation");
const flickerFrames = new Set();
for (let t = 0; t < 2000; t += 2) {
  engine.tick(2);
  flickerFrames.add(draw(211).sprite - flicker.spriteB);
}
assert(flickerFrames.size > 2 && [...flickerFrames].every((f) => f >= 0 && f < flicker.frames), "its frames wander at random inside its range");

// The town map (room 1): places are objects, shown by their state bytes; "Gehe zu" changes the room.
const town = newEngine();
town.enterRoom(E.START_ROOM);
town.settle(); // day 1 puts the first places on the map
town.enterRoom(3);
town.settle();
while (town.options) {
  town.choose(0);
  town.settle();
}
town.execute(VERB.WALK_THROUGH, town.logic.hotspots.find((h) => h.name === "Haustür").id);
town.settle();
assert(town.room.name === "Karte", "the front door leads to the map");
assert(town.walker.at === 203, "Karsten stands on the place of the room he left");
const places = town.drawList().map((o) => o.id).filter((o) => o >= 200 && o < 224 && o !== 202);
assert(places.join() === "203,208", `day 1 shows home and one more place (${places})`);
const daySign = town.logic.scene.layers.flatMap((l) => l.objects).find((o) => o.id === 202);
assert(town.drawList().find((o) => o.id === 202).sprite === daySign.spriteB, "the day sign shows day 1");
town.pointAt({ id: 203 });
assert(town.sentenceLine.startsWith("Gehe zu "), `places propose "Gehe zu" (${town.sentenceLine})`);
town.clickThing(203);
town.settle();
assert(town.room.name === "Küche" && town.walker.at === 109, "going to the home place enters the kitchen by the front door");

// Wohnzimmer (room 4): father, and the phone that rings while he is out.
const home = newEngine();
home.mem.set(ADDR.LIVING_ROOM, 1);
home.enterRoom(4, 101);
home.settle();
assert(home.drawList().some((o) => o.id === 200), "father sits in the living room");
home.execute(VERB.TALK, 200);
home.settle();
while (home.options) {
  home.choose(0);
  home.settle();
}
assert(home.mem.get(ADDR.STORY) === 2 && home.mem.get(ADDR.MOTHER) === 1, "the first talk with father moves the story on");
const said = home.drain().filter((o) => o.kind === "page");
assert(said.some((p) => p.slot === 1) && said.some((p) => p.slot === 0), "father and Karsten both speak");
home.mem.setAll([[ADDR.LIVING_ROOM, 0x80], [0x2714, 0]]);
const calls = [];
for (let visit = 0; visit < 300 && !calls.some((t) => t.includes("bestimmt nicht")); visit++) {
  home.mem.set(0x2714, 0);
  home.enterRoom(4, 101);
  home.settle();
  calls.push(...home.drain().filter((o) => o.kind === "page").map((p) => p.text));
}
assert(!home.drawList().some((o) => o.id === 200), "father is out");
assert(calls[0] === "* Rassel! *", "now and then the phone rings when Karsten comes in");
const wrongNumber = calls.find((t) => t.includes("bestimmt nicht")) ?? "";
assert(data.tables.phoneCallers.some((name) => wrongNumber.endsWith(`\n${name}!`)), `the caller's name is put into the text (${wrongNumber.replace("\n", " ")})`);

// Bei Ralf (room 5): the first talk sets the story bytes, later he has nothing new.
const visit5 = newEngine();
visit5.enterRoom(5, 109);
visit5.settle();
assert(visit5.drawList().some((o) => o.id === 128), "Ralf is there");
const talkToRalf = () => {
  visit5.drain();
  visit5.execute(VERB.TALK, 128);
  visit5.settle();
  while (visit5.options) {
    visit5.choose(0);
    visit5.settle();
  }
  return visit5.drain().filter((o) => o.kind === "page");
};
const firstTalk = talkToRalf();
assert(firstTalk.some((p) => p.slot === 1) && visit5.mem.get(0x2718) === 2 && visit5.mem.get(0x2719) === 1, "the first talk with Ralf moves the story on");
const secondTalk = talkToRalf();
assert(secondTalk.length > 0 && secondTalk.every((p) => p.slot === 0), "after that Karsten gets the game's standard answer");

// The sentence as the player builds it (input state machine of segment 0eb9).
const play = newEngine();
play.enterRoom(E.START_ROOM);
play.settle();
const zimmer = (name) => play.logic.hotspots.find((h) => h.name === name).id;
play.pointAt({ id: zimmer("Schrank") });
assert(play.sentenceLine === "Betrachte Schrank", "pointing at a thing proposes its default verb");
const runs = (e) => e.sentenceRuns.map((r) => `${r.colour}:${r.text.trim()}`).join("|");
assert(runs(play) === "pointed:Betrachte|pointed:Schrank", `a proposed sentence has the colour of what the pointer is on (${runs(play)})`);
play.pointAt({});
assert(play.sentenceLine === "", "pointing at nothing clears the line");
play.pointAt({ verb: VERB.USE });
assert(runs(play) === "pointed:Benutze|missing:???", `a verb button shows its verb and "???" for the thing (${runs(play)})`);
play.clickVerb(VERB.USE);
assert(runs(play) === "set:Benutze|missing:???", "a picked verb changes its colour");
play.pointAt({ id: zimmer("Schublade") });
assert(runs(play) === "set:Öffne|pointed:Schublade", `Benutze turns into Öffne on the closed drawer (${runs(play)})`);
play.pointAt({ id: zimmer("Schrank") });
assert(play.sentenceLine === "Benutze Schrank", "and back into Benutze on the next thing");
play.clickThing(zimmer("Schublade"));
play.settle();
assert(play.objectState(zimmer("Schublade")) === 1 && play.sentenceLine === "", "the click opens the drawer and the sentence is used up");
play.clickVerb(VERB.LOOK);
play.clickThing(zimmer("Schublade"));
play.settle();
assert(play.hasItem(2), "Betrachte Schublade finds the torch");

// Two objects: "Benutze ... mit" and "Gib ... an" ask for a second thing.
play.clickVerb(VERB.USE_WITH);
play.clickThing(2);
assert(runs(play) === "set:Benutze|set:Lampe|set:mit|missing:???", `Benutze ... mit waits for the second object (${runs(play)})`);
play.pointAt({ id: zimmer("Bett") });
assert(runs(play) === "set:Benutze|set:Lampe|set:mit|pointed:Bett", "the second object joins the line");
play.drain();
play.clickThing(zimmer("Bett"));
assert(play.busy, "Karsten walks to the second object");
play.settle();
assert(play.drain().some((o) => o.kind === "page"), "the game answers the combination");
assert(play.sentenceLine === "", "and the sentence is over");
play.clickVerb(VERB.TAKE_OR_GIVE);
play.pointAt({ id: 2 });
assert(play.sentenceLine === "Gib Lampe an ???", "Nimm/Gib on an own thing becomes Gib ... an");
play.pointAt({ id: zimmer("Poster") });
assert(play.sentenceLine === "Nimm Poster", "and Nimm on a thing in the room");
play.clickThing(zimmer("Poster"));
play.tick(2);
play.clickThing(zimmer("Poster"));
assert(!play.sentence.acting && play.sentenceLine === "Nimm Poster", "a second click on the same thing takes the order back");

// Straße (room 6): a second walk graph for the man looking for his keys, a walking side figure.
const street = () => {
  const e = newEngine();
  const talkThrough = () => {
    e.settle();
    while (e.options) {
      e.choose(0);
      e.settle();
    }
    return e.drain().filter((o) => o.kind === "page");
  };
  const ring = () => {
    e.drain();
    e.execute(VERB.USE, 100);
    return talkThrough();
  };
  return { e, ring, talkThrough };
};
const quiet = street();
quiet.e.enterRoom(6, 109);
quiet.e.settle();
assert(quiet.e.logic.walk.length === 2 && quiet.e.logic.walk[1].nodes.map((n) => n.id).join() === "300,301,302", "the street has a graph of its own for the side figure");
assert(quiet.e.actorList().length === 0, "the man is not in the picture at first");
assert(quiet.ring().some((p) => p.text === "* Ring! *") && quiet.e.room.name === "Straße", "nobody answers the bell");
assert(quiet.ring()[0].text.includes("jetzt") && quiet.ring().length === 2, "ringing again plays the next answers and stays on the last");

const invited = street();
invited.e.enterRoom(6, 109);
invited.e.settle();
invited.e.mem.set(0x2717, 3);
invited.e.execute(VERB.USE, 100);
for (let t = 0; !invited.e.drawList().some((o) => o.id === 100 && o.sprite !== 7) && t < 6000; t += 2) invited.e.tick(2);
assert(invited.e.talking && invited.e.drawList().some((o) => o.id === 100), "Frau Tauber opens the door and talks");
invited.e.settle();
assert(invited.e.room.name === "Jörg", "asked in, Karsten walks through the door by himself");

const helper = street();
helper.e.enterRoom(6, 109);
helper.e.settle();
helper.e.mem.set(0x2717, 1);
helper.e.execute(VERB.USE, 100);
for (let t = 0; helper.e.actorList().length === 0 && t < 20000; t += 2) helper.e.tick(2);
const man = () => helper.e.actorList()[0];
assert(man()?.id === 128 && helper.e.actorAt(128) === -1 && man().mirrored, "the man comes walking in from the right, mirrored to face left");
const cameIn = { x: man().x, scale: man().scale };
for (let t = 0; helper.e.actorAt(128) !== 301 && t < 6000; t += 2) helper.e.tick(2);
assert(man().x < cameIn.x && man().scale > cameIn.scale && man().sprite === 1, "he walks on his own graph, grows towards the front and stops on his first frame");
const helping = helper.talkThrough();
assert(helping.some((p) => p.slot === 1 && p.text.includes("Haustürschlüssel")), "the queued dialog with him follows the one at the door");
assert(helper.e.mem.get(0x2729) === 3 && helper.e.mem.get(0x26fe) === 2, "the story moves on");
for (let t = 0; helper.e.actorAt(128) !== 300 && t < 6000; t += 2) helper.e.tick(2);
assert(helper.e.actorAt(128) === 300 && !man().mirrored, "afterwards he walks off to the right");

const finder = street();
finder.e.addItem(5);
finder.e.enterRoom(6, 109);
assert(finder.e.actorAt(128) === -1 && finder.e.talking && finder.e.speech === null, "with the keys the man is waiting; the greeting waits for Karsten to walk over");
const thanks = finder.talkThrough();
assert(thanks.some((p) => p.text.includes("Riesendusel")) && !finder.e.hasItem(5) && finder.e.walker.at === 3000, "Karsten walks over and hands him the keys");

// Karsten's hand gestures (text codes 94..99 and 105..107), with their sounds.
/** Cels Karsten shows while pages containing `part` are on screen, and the sounds played from the first of them on. */
const celsDuring = (e, part) => {
  const cels = new Set();
  let sounds = [];
  for (let t = 0; t < 20000 && (e.busy || e.talking); t += 2) {
    e.tick(2);
    if (e.options) e.choose(0);
    const calls = e.drain().flatMap((o) => (o.kind === "sound" ? [o.sound] : []));
    if (e.speech?.text.includes(part)) cels.add(e.karstenPose.cel);
    sounds = cels.size || e.speech?.text.includes(part) ? [...sounds, ...calls] : calls;
  }
  return { cels: [...cels], sounds };
};
const HANDLE_CELS = [6, 21, 22, 23, 24];
const ringer = street();
ringer.e.enterRoom(6, 109);
ringer.e.settle();
ringer.e.execute(VERB.USE, 100);
const ringing = celsDuring(ringer.e, "Ring!");
assert(HANDLE_CELS.every((c) => ringing.cels.includes(c)), "ringing the bell Karsten turns his back and handles it once (cels 21..24, text code 96)");
assert(ringing.sounds.includes(18) && ringing.sounds.includes(2), "the page plays the bell (sound 18) and the gesture its own sound (2)");
assert([6, 13, 20].includes(ringer.e.karstenPose.cel), "after the talk he stands normally again");

const giver = street();
giver.e.addItem(5);
giver.e.enterRoom(6, 109);
const giving = celsDuring(giver.e, "Klar.");
assert(giving.cels.includes(31) && giving.sounds.includes(8), "handing over the keys he reaches out (cel 31, text code 107) with sound 8");

// A page held by text code 1 stays until an animation releases it: father's slap.
const slap = newEngine();
slap.mem.set(ADDR.LIVING_ROOM, 2);
slap.enterRoom(4, 101);
slap.settle();
slap.execute(VERB.TALK, 200);
const slapPage = { shown: 0, own: 0, clicked: false };
for (let t = 0; t < 120000 && (slap.busy || slap.talking); t += 2) {
  slap.tick(2);
  if (slap.options) slap.choose(slap.options.length - 1);
  if (!slap.speech?.text.includes("Klatsch")) continue;
  slapPage.own ||= slap.speech.ticks;
  if (!slapPage.clicked) slapPage.clicked = slap.click();
  slapPage.shown += 2;
}
// The page comes up with the blow (event 100) and goes when father's arm is back: six frames of 20 ticks.
assert(slapPage.clicked && Math.abs(slapPage.shown - 120) <= 4 && slapPage.own > slapPage.shown, `the slap's page ignores clicks and goes when the animation releases it (${slapPage.shown} of its ${slapPage.own} ticks)`);

// Bei Jörg (room 7): reached through the street door; the talk depends on what the bell led to.
const atJoerg = street();
atJoerg.e.enterRoom(6, 109);
atJoerg.e.settle();
atJoerg.e.mem.set(0x2717, 5);
atJoerg.ring();
assert(atJoerg.e.room.name === "Jörg" && atJoerg.e.drawList().some((o) => o.id === 129), "Jörg is in his room");
atJoerg.e.drain();
atJoerg.e.execute(VERB.TALK, 129);
const cdTalk = atJoerg.talkThrough();
assert(cdTalk.some((p) => p.slot === 1 && p.text.includes("Lehrstelle")) && atJoerg.e.mem.get(0x2717) === 6 && atJoerg.e.mem.get(0x272d) === 4, "the long talk with Jörg moves the story on");
assert(atJoerg.e.walker.at === 129, "Karsten walks to the stereo and back to Jörg during the talk");
atJoerg.e.execute(VERB.WALK_THROUGH, 100);
atJoerg.e.settle();
assert(atJoerg.e.room.name === "Straße" && atJoerg.e.mem.get(0x2720) === 0, "back on the street the bell answers start anew");
for (let t = 0; atJoerg.e.objectState(100) !== 0 && t < 2000; t += 2) atJoerg.e.tick(2);
assert(atJoerg.e.walker.at === 100 && atJoerg.e.objectState(100) === 0, "the door falls shut while he still stands in front of it");

// Jugendzentrum (rooms 8, 24, 25, 26 share one module): what happens on entering depends on the stage.
const centre = (room, stage, items = []) => {
  const e = newEngine();
  e.mem.set(0x271c, stage);
  items.forEach((item) => e.addItem(item));
  e.enterRoom(room, 109);
  const sawVisitor = { yes: false };
  for (let guard = 0; guard < 200 && (e.busy || e.talking); guard++) {
    e.settle(400);
    sawVisitor.yes ||= e.actorAt(202) !== null;
    if (e.options) e.choose(0);
  }
  return { e, sawVisitor: sawVisitor.yes, said: e.drain().filter((o) => o.kind === "page") };
};
const firstDay = centre(8, 0);
assert(firstDay.said[0].text === "Moin, Klaus!" && firstDay.said.some((p) => p.slot === 1), "at the youth centre Karsten walks straight into a talk with Klaus");
assert(firstDay.e.mem.get(0x271c) === 1 && firstDay.e.mem.get(ADDR.STORY) === 9, "which moves the story on");
assert(firstDay.sawVisitor && firstDay.e.actorAt(202) === 301, "a visitor walks in during the talk");
assert([203, 205, 206].every((o) => firstDay.e.drawList().some((d) => d.id === o)), "the regulars are there");
const errand = centre(24, 1, [1]);
assert(errand.said[0].text === "Good News!" && !errand.e.hasItem(1) && errand.e.mem.get(0x271c) === 3, "coming back with the wanted thing, Karsten hands it over");
const later = centre(26, 6);
const smallTalkStarts = [9, 10, 11, 12, 19, 20, 21, 22].map((n) => later.e.logic.dialogs[n].segments[0].stream.find((t) => "text" in t).text);
assert(smallTalkStarts.includes(later.said[0].text) && later.e.mem.get(0x272a) === 1, "without news there is small talk, and the visits are counted");
assert(!later.e.drawList().some((d) => d.id === 217 || d.id === 218 || d.id === 219), "the room has emptied");

// Laden (room 9): talks with Herr Hajem, and the scene in which Frank makes trouble.
const shop = (stage, option = 0) => {
  const e = newEngine();
  e.mem.set(0x2728, stage);
  e.enterRoom(9, 109);
  const seen = { walking: false, standing: false, doorOpen: false };
  const run = () => {
    for (let guard = 0; guard < 4000 && (e.busy || e.talking); guard++) {
      e.settle(60);
      seen.walking ||= e.actorAt(131) !== null;
      seen.standing ||= e.drawList().some((o) => o.id === 202);
      seen.doorOpen ||= e.objectState(109) === 1;
      if (e.options) e.choose(Math.min(option, e.options.length - 1));
    }
    return e.drain().filter((o) => o.kind === "page");
  };
  return { e, seen, run };
};
const nails = shop(0);
nails.run();
nails.e.execute(VERB.TALK, 200);
assert(nails.run().some((p) => p.slot === 1 && p.text.includes("Nägel")) && nails.e.mem.get(0x271c) === 2, "Herr Hajem orders the nails");
const trouble = shop(3, 2);
assert(trouble.e.walker.at === 2108 || trouble.e.walker.at === 108 || trouble.e.walker.at === -1, "for the scene with Frank Karsten comes in by the side door");
const scene = trouble.run();
assert(scene.some((p) => p.slot === 2 && p.text.includes("Kaufen?")), "Frank threatens Herr Hajem");
assert(trouble.seen.standing && trouble.seen.walking && trouble.seen.doorOpen, "Frank stands at the counter, walks off as a side figure and leaves through the door");
assert(trouble.e.actorAt(131) === null && !trouble.e.drawList().some((o) => o.id === 202) && trouble.e.objectState(109) === 0, "then he is gone and the door is shut");
assert(trouble.e.hasItem(12) && trouble.e.mem.get(0x2728) === 1 && !trouble.e.talking, "telling the truth gets Karsten the nails");
const sweets = shop(4);
sweets.run();
sweets.e.execute(VERB.TALK, 200);
sweets.run();
assert(sweets.e.hasItem(22) && sweets.e.mem.get(0x2728) === 5, "later he buys sweets for Sefa");

// Monopol (room 10): who sits at the table depends on the story, and that figure gets speaker slot 2.
const pub = (stage, items = [], option = 0) => {
  const e = newEngine();
  e.mem.set(0x272d, stage);
  items.forEach((item) => e.addItem(item));
  e.enterRoom(10, 109);
  const run = () => {
    for (let guard = 0; guard < 400 && (e.busy || e.talking); guard++) {
      e.settle(400);
      if (e.options) e.choose(Math.min(option, e.options.length - 1));
    }
    return e.drain().filter((o) => o.kind === "page");
  };
  const give = (item, to) => {
    e.clickVerb(VERB.TAKE_OR_GIVE);
    e.clickThing(item);
    e.clickThing(to);
    return run();
  };
  return { e, run, give };
};
const withTom = pub(2);
withTom.run();
assert(withTom.e.speakers[1] === 200 && withTom.e.drawList().some((o) => o.id === 200) && withTom.e.drawList().some((o) => o.id === 201), "Tom sits in the pub, Anja is behind the bar");
withTom.e.execute(VERB.TALK, 200);
assert(withTom.run()[0].text === "Hi, Tom!" && withTom.e.mem.get(0x272d) === 1 && withTom.e.mem.get(0x271b) === 1, "the talk with Tom moves the story on");
const evening = pub(4, [], 2);
const row = evening.run();
assert(evening.e.speakers[1] === 131 && new Set(row.map((p) => p.slot)).size > 4, "on the evening with Frank's friends many people speak");
assert(evening.e.mem.get(0x272d) === 1 && evening.e.mem.get(0x2717) === 7, "which ends with Anja knowing more");
const map = pub(7, [16, 21]);
map.run();
assert(map.give(21, 131).some((p) => p.text.includes("Fetzen Papier")) && !map.e.hasItem(21) && map.e.hasItem(16), "Frank takes the pen and asks for paper");
const drawing = map.give(16, 131);
assert(drawing.some((p) => p.text === "* Kritzel! *") && !map.e.hasItem(16) && map.e.hasItem(17) && map.e.mem.get(0x272d) === 1, "given the note as well, he draws the map");
assert(withTom.e.speakers[1] === 200 && data.rooms.find((r) => r.index === 10).objects[1] === 200, "who sits at the table is the game's own business: other games and the loaded data keep theirs");

// Mauer (room 12) and Schule (room 11): Karsten paints over the slogans, then Herr Becker comes out.
const wall = newEngine();
const wallRun = () => {
  for (let guard = 0; guard < 400 && (wall.busy || wall.talking); guard++) {
    wall.settle(400);
    if (wall.options) wall.choose(0);
  }
  return wall.drain().filter((o) => o.kind === "page");
};
wall.addItem(14);
wall.enterRoom(12, 100);
wall.execute(VERB.LOOK, 201);
assert(wallRun()[0].text.startsWith("Ziemlich beschissene Sprüche") && wall.speakerPlace(0)?.x === 160, "at the wall Karsten's text hangs at a fixed place");
wall.execute(VERB.USE, 14);
assert(wall.mem.get(0x2713) === 2 && wall.drawList().some((o) => o.id === 201), "using the spray cans starts the painting");
wall.execute(VERB.LOOK, 201);
wall.tick(236);
assert(wall.mem.get(0x2713) === 2 && wall.drain().every((o) => o.kind !== "page"), "for two seconds he sprays and the player can only watch");
wall.tick(8);
assert(wall.mem.get(0x2713) === 3, "the wait is counted on the 100 Hz clock");
wall.settle();
assert(wall.mem.get(0x2713) === 1 && wall.mem.get(ADDR.STORY) === 7 && [200, 203].every((o) => wall.drawList().some((d) => d.id === o)), "then the new picture is on the wall and the story moves on");
wall.execute(VERB.LOOK, 201);
assert(wallRun()[0].text.startsWith("Sieht doch schon besser aus"), "and the pointer is back");
wall.execute(VERB.LOOK, 200);
for (let t = 0; t < 600 && (wall.room.name !== "Schule" || wall.transition); t += 2) wall.tick(2); // the pictures change
assert(wall.room.name === "Schule" && wall.talking, "back in the yard Karsten is content with his work");
let beckerWalked = false;
for (let guard = 0; guard < 400 && (wall.busy || wall.talking); guard++) {
  wall.settle(100);
  beckerWalked ||= wall.actorAt(204) !== null;
}
assert(beckerWalked && wall.actorAt(204) === null && wall.drawList().some((o) => o.id === 202), "Herr Becker walks out of the entrance and then stands in the yard");
assert(wall.hasItem(7) && wall.mem.get(0x271b) === 3 && wall.mem.get(ADDR.STORY) === 9, "he gives Karsten the amplifier");

// Werkstatt (room 13): Jörg at work, Herr Strubick walks in during the first talk.
const garage = (stage, step = 0) => {
  const e = newEngine();
  e.mem.setAll([[0x272b, stage], [0x272c, step]]);
  e.enterRoom(13, 109);
  const seen = { walking: false, standing: false };
  let room = e.room.name;
  for (let guard = 0; guard < 2000 && (e.busy || e.talking) && e.room.name === room; guard++) {
    e.settle(100);
    seen.walking ||= e.actorAt(201) !== null;
    seen.standing ||= e.drawList().some((o) => o.id === 202);
    if (e.options) e.choose(0);
  }
  return { e, seen, said: e.drain().filter((o) => o.kind === "page") };
};
const firstVisit = garage(0);
assert(firstVisit.said[0].text === "Hallo, Jörg!" && firstVisit.said.some((p) => p.slot === 3), "at the garage Karsten talks with Jörg and his boss");
assert(firstVisit.seen.walking && firstVisit.seen.standing, "Herr Strubick walks in and then stands there");
assert(firstVisit.e.mem.get(0x272b) === 1 && firstVisit.e.mem.get(0x271b) === 4, "the story moves on");
assert(firstVisit.e.walker.at === 109 && firstVisit.e.room.name === "Werkstatt", "at the end Karsten has walked to the exit");
const cans = garage(2, 2);
assert(cans.said[0].text.startsWith("Tag, Herr Strubick!") && cans.e.hasItem(14) && cans.e.mem.get(0x272b) === 1, "on the third errand Herr Strubick hands over the spray cans");

// Bogenstraße (room 14): Sefa comes out and throws something that Karsten catches.
const sefa = newEngine();
sefa.mem.set(0x2719, 1);
sefa.enterRoom(14, 109);
sefa.settle();
sefa.execute(VERB.USE, 200);
const catching = { hidden: false, object: false };
for (let guard = 0; guard < 3000 && (sefa.busy || sefa.talking); guard++) {
  sefa.settle(40);
  catching.hidden ||= !sefa.karstenVisible;
  catching.object ||= sefa.drawList().some((o) => o.id === 202);
  if (sefa.options) sefa.choose(0);
}
const sefaSaid = sefa.drain().filter((o) => o.kind === "page");
assert(sefaSaid[0].text === "* Ding-Dong! *" && sefaSaid.some((p) => p.slot === 2), "ringing at Sefa's brings him out for a talk");
assert(catching.hidden && catching.object && sefa.karstenVisible && !sefa.drawList().some((o) => o.id === 202), "for the catch an object stands in for Karsten's figure, then he is back");
assert(sefa.hasItem(8) && sefa.mem.get(0x2719) === 2 && !sefa.talking, "Karsten gets what Sefa threw and the bell has new answers");

// Brand (room 15): the scene of the fire plays once.
const fire = newEngine();
fire.enterRoom(15, 109);
assert(fire.talking && [200, 207, 211].every((o) => fire.drawList().some((d) => d.id === o)), "on the evening of the fire the street is full");
for (let guard = 0; guard < 400 && (fire.busy || fire.talking); guard++) {
  fire.settle(400);
  if (fire.options) fire.choose(0);
}
assert(fire.drain().some((o) => o.kind === "page" && o.slot === 2) && fire.mem.get(0x2719) === 4 && fire.mem.get(0x2729) === 9 && fire.walker.at === 3000, "Karsten walks over and talks; the story moves to the evening");

// Krankenhaus (room 16) and Kiosk (room 17).
const visitRoom = (room, state, items = []) => {
  const e = newEngine();
  e.mem.setAll(state);
  items.forEach((item) => e.addItem(item));
  e.enterRoom(room, 109);
  const run = () => {
    for (let guard = 0; guard < 400 && (e.busy || e.talking); guard++) {
      e.settle(400);
      if (e.options) e.choose(0);
    }
    return e.drain().filter((o) => o.kind === "page");
  };
  run();
  const talkTo = (id) => {
    e.execute(VERB.TALK, id);
    return run();
  };
  return { e, talkTo };
};
const ward = visitRoom(16, [[0x2719, 4]]);
assert(ward.e.drawList().some((o) => o.id === 200) && !ward.e.drawList().some((o) => o.id === 132), "at first the nurse keeps watch at the hospital");
assert(ward.talkTo(200)[0].text === "* Flüster! *" && ward.e.mem.get(0x270f) === 1, "talking to her gets Karsten nowhere, but he may go to bed afterwards");
const bedside = visitRoom(16, [[0x2719, 5]], [18, 22]);
const withSefa = bedside.talkTo(132);
assert(withSefa.some((p) => p.slot === 1) && !bedside.e.hasItem(18) && !bedside.e.hasItem(22) && bedside.e.hasItem(6), "Sefa gets magazine and sweets and gives Karsten a key ring");
assert(bedside.e.mem.get(0x2719) === 7 && bedside.e.mem.get(0x2706) === 0x14, "which moves the story on");
const stand = visitRoom(17, [[0x2729, 3]]);
assert(stand.talkTo(201).some((p) => p.text.includes("Schlüsselbund")) && stand.e.hasItem(5) && stand.e.mem.get(0x2729) === 4, "Karl at the kiosk has found the keys");
const magazine = visitRoom(17, [[0x2729, 6]], [11]);
magazine.talkTo(201);
assert(magazine.e.hasItem(18) && magazine.e.mem.get(0x2729) === 7, "later Karsten buys the football magazine there");
const shut = visitRoom(17, [[0x2729, 9]]);
assert(shut.e.drawList().some((o) => o.id === 200) && !shut.e.drawList().some((o) => o.id === 201), "in the end the kiosk is closed");

// Ruine (rooms 18 and 19): voices on the background channel, then the crate inside.
const ruin = visitRoom(18, [[0x271d, 2]]);
assert(ruin.e.backgroundSpeech !== null && !ruin.e.talking && !ruin.e.busy, "voices come from the ruin without stopping the game");
const voiceSlots = new Set();
for (let t = 0; t < 12000; t += 20) {
  ruin.e.tick(20);
  if (ruin.e.backgroundSpeech) voiceSlots.add(ruin.e.backgroundSpeech.slot);
}
const voices = ruin.e.drain().filter((o) => o.kind === "background");
assert(voices.length > 12 && voiceSlots.size >= 2 && ruin.e.speakerPlace(3)?.x === 165, `the talk goes on and on, at fixed places over the ruin (${voices.length} pages)`);
ruin.e.execute(VERB.WALK_THROUGH, 103);
for (let guard = 0; guard < 400 && (ruin.e.busy || ruin.e.talking); guard++) ruin.e.settle(400);
assert(ruin.e.room.name === "Ruine" && ruin.e.drain().some((o) => o.kind === "page" && o.text.includes("irgendwelche Typen")), "Karsten does not go in while they are there");
const emptyRuin = visitRoom(18, [[0x271d, 1]]);
emptyRuin.e.execute(VERB.WALK_THROUGH, 103);
emptyRuin.e.settle();
assert(emptyRuin.e.room.name === "In der Ruine" && emptyRuin.e.backgroundSpeech === null, "once they are gone he can enter");
emptyRuin.e.execute(VERB.TAKE, 20);
emptyRuin.e.settle();
assert(emptyRuin.e.hasItem(20) && emptyRuin.e.mem.get(0x2729) === 9 && emptyRuin.e.mem.get(0x271b) === 6, "taking the crate there moves the story on");

// Schuppen (room 21): the torch needs batteries, then the jar shows and can be taken with gloves.
const shed = visitRoom(21, [], [2, 3, 4]);
const useWith = (v, item, target) => {
  v.e.clickVerb(VERB.USE_WITH);
  v.e.clickThing(item);
  v.e.clickThing(target);
  for (let guard = 0; guard < 400 && (v.e.busy || v.e.talking); guard++) v.e.settle(400);
  return v.e.drain().filter((o) => o.kind === "page");
};
assert(useWith(shed, 2, 200).some((p) => p.text.includes("Blödlampe")) && shed.e.mem.get(0x2729) === 8 && !shed.e.drawList().some((o) => o.id === 10), "the torch without batteries stays dark");
assert(useWith(shed, 3, 200).length > 0 && shed.e.drawList().some((o) => o.id === 10) && shed.e.mem.get(0x2711) === 3, "with the working torch Karsten finds the jar");
useWith(shed, 4, 10);
assert(shed.e.hasItem(10) && !shed.e.drawList().some((o) => o.id === 10) && shed.e.mem.get(0x271d) === 1 && shed.e.mem.get(0x271c) === 8, "with the gloves he takes the acid, which changes the whole town");

// Stammtisch (room 22): a scene without Karsten.
const table = newEngine();
table.enterRoom(22, 105);
assert(table.talking && table.walker === null && table.speech.slot === 1, "at the regulars' table the men talk and Karsten is not in the picture");
table.settle();
assert(!table.talking && new Set(table.drain().filter((o) => o.kind === "page").map((p) => p.slot)).size === 3, "three of them have their say, then the scene is over");

// The wood: room 23 and the maze (rooms 30..59) are built from one shared chunk.
const wood = newEngine(false);
const woodRun = () => {
  for (let guard = 0; guard < 200 && (wood.busy || wood.talking); guard++) wood.settle(400);
  return wood.drain().filter((o) => o.kind === "page");
};
wood.mem.set(0x271d, 1);
wood.addItem(17);
wood.enterRoom(18, 109);
woodRun();
const room30 = data.rooms.find((r) => r.index === 30);
assert(room30.baseChunk === 19 && room30.name === "" && room30.exitSlots.map((x) => x.room).slice(0, 5).join() === "35,33,32,31,18", "the maze rooms are in the room table, without names");
assert(data.logic.get(30).hotspots.map((h) => h.id).join() === "100,103,104,101,102", "their exits are the shared picture's ways, renumbered per room");
const mapped = [18];
for (let step = 0; step < 20 && wood.room.index !== 23; step++) {
  wood.execute(VERB.USE, 17);
  woodRun();
  mapped.push(wood.room.index);
}
assert(mapped.join() === "18,40,46,45,44,50,54,57,23", `with Frank's map Karsten finds the way through the maze (${mapped.join(" > ")})`);
assert(wood.logic.hotspots.some((h) => h.id === 105 && h.name === "Tür") && wood.objectState(105) === 0, "at the edge of the wood stands the shed, its door shut");
wood.execute(VERB.USE, 17);
woodRun();
assert(wood.walker.at === 105, "there the map leads him to the door");
wood.execute(VERB.OPEN, 105);
assert(woodRun()[0].text.includes("Vorhängeschloß") && wood.room.index === 23, "which is padlocked");
wood.addItem(13);
wood.clickVerb(VERB.USE_WITH);
wood.clickThing(13);
wood.clickThing(105);
woodRun();
assert(wood.mem.get(0x270b) === 1 && wood.room.name === "Schuppen", "the key opens it and Karsten goes in by himself (text code 125)");
const lost = newEngine();
lost.enterRoom(30, 100);
let complaint = null;
for (let rooms = 0; rooms < 14 && !complaint; rooms++) {
  lost.enterRoom(30 + (rooms % 2), 100);
  lost.settle();
  complaint = lost.drain().find((o) => o.kind === "page")?.text ?? null;
}
assert(complaint?.includes("Karte") && lost.mem.get(0x2733) === 12 && lost.mem.get(0x2732) === 0, "without a map Karsten complains after a dozen rooms, and takes longer the next time");
lost.drain();
lost.tick(600);
assert(lost.drain().every((o) => o.kind !== "call" && (o.kind !== "sound" || (o.sound >= 15 && o.sound <= 17))), "now and then the wood makes a sound");

// Text codes 120..129 send Karsten out once a talk is over.
const regulars = newEngine(false);
regulars.enterRoom(22, 105);
regulars.settle();
assert(regulars.room.name === "Wohnzimmer", "after the scene at the regulars' table the game returns to the living room");

// The finale (rooms 27 to 29) plays by itself: the three rooms hand over to each other until the game ends.
const finale = newEngine(false);
finale.mem.set(ADDR.STORY_SUB, 0);
finale.enterRoom(27, 109);
const trail = [finale.room.name];
const finalePages = [];
let klausWalked = false;
/** Colours the stage light of F3 has had (palette entry 66). */
const lights = new Set();
for (let guard = 0; guard < 30000 && !finale.ended; guard++) {
  finale.settle(40);
  finale.tick(2); // the rooms' own waits (a figure walking, applause) are not "busy"
  if (finale.options) finale.choose(0);
  klausWalked ||= finale.actorAt(200) === -1;
  for (const { to } of finale.room.name === "F3" ? finale.recolours : []) lights.add(to.join());
  if (trail.at(-1) !== finale.room.name) trail.push(finale.room.name);
  finalePages.push(...finale.drain().filter((o) => o.kind === "page"));
}
assert(finale.ended, "the finale runs to the end of the game without the player");
assert(trail.join(" ") === "F1 F2 F1 F2 F1 F2 F1 F3 F1 F2 F1", `party, gang at the door and the speech take turns (${trail.join(" ")})`);
assert(klausWalked, "Klaus walks to the stage as a side figure");
assert(lights.size > 8 && finale.recolours.length === 0, `the stage light of F3 runs through the colours of the room's palette (${lights.size}) and is gone with the room`);
assert(finalePages[0].ticks === 103 + 7 * finalePages[0].text.length + ((10 * finalePages[0].text.length) >> 5), "text runs faster during the finale");
assert(finalePages.at(-1).text.startsWith("DU HAST ES GESCHAFFT!") && finalePages.at(-1).text.includes("heißt FAIRSTÄNDNIS."), "the last page congratulates and names the solution word");
assert(newEngine().speech === null && data.tables.textTiming.min === 120, "the faster text stays with that game");

// ---- sound: what the engine asks of the sound driver (src/audio plays it) ----
const soundKinds = (e) => e.drain().filter((o) => ["sound", "silence", "music", "musicFade", "musicStop"].includes(o.kind));
const music = (song, fadeMs = 0) => ({ kind: "music", song, repeats: 0xffff, fadeMs });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const heard = newEngine();
heard.enterRoom(E.START_ROOM);
assert(same(soundKinds(heard), [music(data.tables.sound.songs[E.START_ROOM])]), "the first room starts its song, to play for ever");
heard.enterRoom(3, 100);
assert(same(soundKinds(heard), [{ kind: "silence" }, { kind: "musicStop" }, music(10)]), "a room change stops sounds and music, then the kitchen's song starts");
heard.sound(2);
heard.sound(18);
assert(same(soundKinds(heard), [{ kind: "sound", sound: 2, sample: 2 }]), "sounds below 12 play everywhere, the bell (18) is not loaded in the kitchen");
heard.enterRoom(6);
heard.drain();
heard.sound(18);
assert(same(soundKinds(heard), [{ kind: "sound", sound: 18, sample: 18 }]), "in the street it is");
heard.enterRoom(12);
assert(same(soundKinds(heard), [{ kind: "silence" }, { kind: "musicStop" }]), "at the wall there is no music");
heard.enterRoom(23);
assert(same(soundKinds(heard), [{ kind: "silence" }, { kind: "musicStop" }, music(7)]), "the wood has one song for all its rooms");
heard.enterRoom(30, 100);
heard.enterRoom(31, 100);
assert(same(soundKinds(heard), []), "which plays on from room to room");
heard.sound(15);
assert(soundKinds(heard).length === 1, "and its sounds are loaded in each of them");
const walking = newEngine();
walking.enterRoom(3, 100); // he comes in through the door
walking.drain();
const steps = [];
for (let t = 0; t < 2000 && walking.walker.moving; t += 2) {
  walking.tick(2);
  steps.push(...soundKinds(walking).flatMap((o) => (o.kind === "sound" && o.sound < 2 ? [o.sound] : [])));
}
assert(steps.length >= 4 && steps.every((sound, i) => sound === (steps[0] + i) % 2), `walking, his feet are heard in turn (${steps.join(" ")})`);
// ---- Karsten goes to bed (Zimmer, text codes 13, 11, 12, 10) ----
const night = newEngine();
night.enterRoom(E.START_ROOM);
night.settle();
stay(night);
night.drain();
night.walkTo(night.logic.hotspots.find((h) => h.name === "Schrank").id);
night.settle();
night.mem.setAll([[ADDR.BED, 1], [ADDR.DAY, 2]]);
night.execute(VERB.USE, bed);
const nightLog = [];
for (let t = 0; t < 12000 && (night.talking || night.busy); t += 2) {
  night.tick(2);
  const now = `${night.transition?.kind ?? "-"} ${night.karstenVisible ? "up" : "in bed"} ${night.walker.moving ? "walking" : "still"}`;
  if (nightLog.at(-1) !== now) nightLog.push(now);
}
assert(
  nightLog.join(", ") === "- up walking, - up still, blind in bed still, - in bed still, blind up still, - up still",
  `he walks to the bed, the picture rolls over to him asleep and again to the next morning (${nightLog.join(", ")})`,
);
assert(night.mem.get(ADDR.DAY) === 3 && night.mem.get(ADDR.BED) === 0 && night.walker.at === bed, "it is the next day and he stands at the bed");

// ---- mouse pointer: which one shows (f_0cfd_06af, f_0cfd_06cd) ----
const POINTER = { ARROW: 0, QUESTION: 1, HAND: 2, LISTENING: 4, TALKING: 5 };
const IN_PICTURE = 60;
const ON_PANEL = 150;
const pointing = newEngine();
pointing.enterRoom(3, 100); // mother greets him and a choice opens
const faces = new Set();
for (let t = 0; t < 6000 && !pointing.options; t += 2) {
  pointing.tick(2);
  if (pointing.speech) faces.add(`${pointing.speech.slot === 0 ? "Karsten" : "mother"} ${pointing.pointerAt(IN_PICTURE)}`);
  if (pointing.dialogs.waitingForClick) pointing.click();
}
assert(faces.has(`mother ${POINTER.LISTENING}`) && [...faces].every((f) => !f.startsWith("mother") || f.endsWith(POINTER.LISTENING)), `while his mother speaks the pointer is a listening face (${[...faces].join(", ")})`);
assert(pointing.options && pointing.pointerAt(ON_PANEL) === POINTER.QUESTION && pointing.pointerAt(IN_PICTURE) !== POINTER.QUESTION, "over an open choice it is a question mark");
pointing.choose(0);
assert(pointing.speech?.slot === 0 && pointing.pointerAt(ON_PANEL) === POINTER.TALKING, "while Karsten speaks it is a talking face");
pointing.settle();
if (pointing.options) pointing.enterRoom(3);
assert(!pointing.talking && pointing.pointerAt(IN_PICTURE) === POINTER.ARROW, "otherwise, where Karsten walks, it is an arrow");
pointing.enterRoom(12);
assert(pointing.pointerAt(IN_PICTURE) === POINTER.HAND, "at the wall, where nobody walks, it is a pointing hand");
pointing.enterRoom(3);
pointing.goToRoom(4, 101);
pointing.tick(2);
assert(pointing.transition && pointing.pointerAt(IN_PICTURE) === null, "while the pictures change there is no pointer");
pointing.enterRoom(22);
assert(pointing.pointerAt(IN_PICTURE) === null, "nor at the regulars' table, a scene that plays by itself");
assert(data.tables.pointers[POINTER.TALKING].frames === 8 && data.tables.pointers[POINTER.HAND].x === -5, "the talking face has eight frames, the hand points with its finger tip");

// ---- options menu (f_11a0_0451) ----
const { MENU } = E;
const opts = newEngine();
opts.enterRoom(3, 100);
opts.settle();
opts.choose?.(0);
opts.settle();
opts.drain();
const shownMenu = () => data.tables.menu.items.map((item, i) => item.choices[opts.menu.choices[i]]);
opts.clickVerb(VERB.OPTIONS);
for (let t = 0; t < 40 && !opts.menu; t += 2) opts.tick(2);
assert(opts.menu && opts.transition?.kind === "dissolve", "the options verb needs no object: the menu comes up at once, pixel by pixel");
for (let t = 0; t < 200 && opts.transition; t += 2) opts.tick(2);
assert(
  shownMenu().join(" | ") === "Musik ein | Maus normal | Textanzeige normal | Spielerbewegung langsam | Spielstand speichern | Spielstand laden | Spiel beenden | Zum Spiel",
  `it shows the settings in force; Karsten's start speed lies between slow and normal and counts as slow (${shownMenu().join(" | ")})`,
);
assert(opts.pointerAt(60) === POINTER.HAND, "the pointer is the hand");
const frozen = opts.timer100;
opts.tick(240);
assert(opts.menu && opts.walker.moving === false && opts.timer100 !== frozen, "the game stands still while the menu is open");
opts.clickMenu(MENU.TEXT);
opts.clickMenu(MENU.SPEED);
opts.clickMenu(MENU.SPEED);
opts.clickMenu(MENU.SPEED);
opts.clickMenu(MENU.SOUND);
assert(shownMenu().slice(0, 4).join(" | ") === "Musik aus | Maus normal | Textanzeige schnell | Spielerbewegung langsam", `a click moves an entry on to its next choice; the walking speed has three (${shownMenu().slice(0, 4).join(" | ")})`);
assert(same(soundKinds(opts), [{ kind: "musicStop" }]), "with the sound off the room's song stops");
opts.clickMenu(MENU.SPEED);
opts.clickMenu(MENU.SPEED);
opts.clickMenu(MENU.BACK);
assert(opts.menu === null, "Zum Spiel closes the menu");
opts.sound(2);
opts.enterRoom(4, 101);
assert(same(soundKinds(opts), [{ kind: "silence" }, { kind: "musicStop" }]), "now neither sounds nor a new room's song are played");
opts.execute(VERB.LOOK, opts.logic.hotspots[0].id);
opts.settle();
const quick = opts.drain().find((o) => o.kind === "page");
assert(quick && quick.ticks === Math.min(800, 100 + 4 * quick.text.length + ((6 * quick.text.length) >> 5)), `text pages now take the times of the fast setting (${quick?.ticks} ticks)`);
opts.clickVerb(VERB.OPTIONS);
for (let t = 0; t < 400 && (!opts.menu || opts.transition); t += 2) opts.tick(2);
assert(shownMenu()[MENU.SPEED] === "Spielerbewegung schnell", "the walking speed set before is the one shown");
opts.clickMenu(MENU.SOUND);
assert(same(soundKinds(opts), [music(2)]), "with the sound back on the room's song starts");

// ---- saved game (f_147a_044e, f_147a_0518) ----
const { QUESTION } = E;
const saver = newEngine();
saver.enterRoom(2);
saver.settle();
stay(saver);
const openMenu = (e) => {
  e.clickVerb(VERB.OPTIONS);
  for (let t = 0; t < 400 && (!e.menu || e.transition); t += 2) e.tick(2);
};
const kinds = (e) => e.drain().map((o) => o.kind).filter((k) => ["saved", "quit", "room"].includes(k));
saver.addItem(2);
saver.walkTo(saver.logic.hotspots.find((h) => h.name === "Schrank").id);
saver.settle();
saver.drain();
const savedAt = { node: saver.walker.at, day: saver.mem.get(ADDR.DAY), story: saver.mem.get(ADDR.STORY) };
openMenu(saver);
saver.clickMenu(MENU.SAVE);
assert(saver.menu.question === QUESTION.SAVE && data.tables.menu.questions[QUESTION.SAVE].text === "Wirklich abspeichern?", "saving asks first");
saver.clickMenu(MENU.BACK);
assert(saver.menu?.question === QUESTION.SAVE, "the menu waits for the answer");
saver.answerMenu(false);
assert(saver.menu && saver.menu.question === null && saver.savedGame === null, "no: back to the menu, nothing saved");
saver.clickMenu(MENU.SAVE);
saver.answerMenu(true);
assert(saver.menu === null && same(kinds(saver), ["saved"]) && saver.savedGame.room === 2 && same(saver.savedGame.inventory, [2, 19]), "yes: the game is saved and the menu closes");
// The game goes on: another room, another item, another day.
saver.addItem(5);
saver.removeItem?.(2);
saver.mem.set(ADDR.DAY, 4);
saver.enterRoom(3, 100);
saver.settle();
if (saver.options) saver.choose(0);
saver.settle();
saver.drain();
openMenu(saver);
saver.clickMenu(MENU.LOAD);
saver.answerMenu(true);
const loadEffects = [];
for (let t = 0; t < 800 && (saver.busy || t < 4); t += 2) {
  saver.tick(2);
  const k = saver.transition?.kind;
  if (k && loadEffects.at(-1) !== k) loadEffects.push(k);
  if (!saver.transition && loadEffects.length === 2) break;
}
assert(loadEffects.join(" ") === "out in" && saver.room.index === 2, `loading leaves the room and brings the saved one back (${loadEffects.join(" ")}, ${saver.room.name})`);
assert(same([...saver.inventory], [2, 19]) && saver.mem.get(ADDR.DAY) === savedAt.day && saver.mem.get(ADDR.STORY) === savedAt.story, "with the items and the state of the saved game");
assert(saver.walker.at === savedAt.node, "and Karsten where he stood");
const fresh = newEngine();
fresh.savedGame = JSON.parse(JSON.stringify(saver.savedGame));
fresh.enterRoom(6);
fresh.settle();
openMenu(fresh);
fresh.clickMenu(MENU.LOAD);
fresh.answerMenu(true);
for (let t = 0; t < 800 && (fresh.busy || t < 4); t += 2) fresh.tick(2);
assert(fresh.room.index === 2 && same([...fresh.inventory], [2, 19]), "a saved game handed to a new engine loads there too (the page was left in between)");
fresh.settle();
stay(fresh);
openMenu(fresh);
fresh.drain();
fresh.clickMenu(MENU.QUIT);
fresh.answerMenu(true);
assert(fresh.menu.question === QUESTION.SAVE_FIRST, "quitting asks twice: really, and whether to save first");
fresh.answerMenu(false);
assert(fresh.menu === null && fresh.screen?.picture === 0 && fresh.screen.brightness === 0, "then, here without saving, the game makes way for the closing picture");
// ---- after the game (segment 12d3) ----
const fadeTicks = (step) => Math.ceil(((256 / step) * 120) / 70 / 2) * 2;
fresh.tick(fadeTicks(8) - 2);
assert(fresh.screen.brightness > 200 && fresh.screen.brightness < 256, "its palette fades in");
fresh.tick(2);
fresh.tick(600);
assert(fresh.screen.brightness === 256 && fresh.pointerAt(60) === null, "and it stays until a click");
fresh.click();
fresh.tick(2);
fresh.tick(fadeTicks(8));
assert(fresh.screen.picture === 2 && fresh.screen.scroll === null, "then the campaign's banner, without the credits");
fresh.tick(fadeTicks(8));
fresh.click();
fresh.tick(2);
fresh.tick(fadeTicks(8) + 2);
assert(same(kinds(fresh), ["quit"]), "and after another click the program ends");
// The finale played through further up has ended the game: the credits run.
assert(finale.screen?.picture === 2 && finale.credits.lines[0].text === "Herausgeber" && finale.credits.lines.length === 37, "after the finale the credits come, over the banner");
finale.drain();
finale.tick(fadeTicks(4) + 2);
assert(finale.screen.brightness === 256 && finale.screen.scroll !== null && same(soundKinds(finale), [music(4)]), "once the picture is there a song starts and the lines begin to scroll");
const scrolledAt = finale.screen.scroll;
finale.tick(360);
assert(finale.screen.scroll - scrolledAt === 100, "a line every 3 hundredths of a second");
finale.tick(Math.ceil((finale.credits.height * 3.6) / 2) * 2);
assert(Math.abs(finale.screen.scroll - (scrolledAt + 100)) <= 1, `after ${finale.credits.height} lines they start again`);
finale.click();
finale.tick(2);
assert(finale.screen.scroll === null && same(soundKinds(finale).map((o) => o.kind), ["musicFade"]), "a click ends them: the music fades with the picture");
finale.tick(fadeTicks(4) + 2);
assert(finale.screen.picture === 0 && soundKinds(finale).some((o) => o.kind === "musicStop"), "then the closing picture");
finale.tick(fadeTicks(8) + 2);
finale.click();
finale.tick(2);
finale.tick(fadeTicks(8) + 2);
assert(same(kinds(finale), ["quit"]), "and a click on it ends the program");

// ---- the intro (XP00.EXE, f_0323_08f5) ----
const opening = newEngine();
opening.start(E.START_ROOM, true);
const seenPictures = [];
const watch = (e, ticks) => {
  for (let t = 0; t < ticks; t += 2) {
    e.tick(2);
    const p = e.screen?.picture ?? "game";
    if (seenPictures.at(-1) !== p) seenPictures.push(p);
  }
};
assert(opening.screen?.file === "intros" && opening.screen.picture === 4 && opening.pointerAt(60) === null, "the game starts behind the intro: first a logo, no pointer");
watch(opening, fadeTicks(4) + 180 + fadeTicks(4) + 4);
assert(opening.screen.logo?.x > 300 && opening.screen.logo.frame === 0 && opening.screen.brightness === 0x70, "after a second and a half and its fades the second logo slides in from the right, dim");
const logoLog = [];
for (let t = 0; t < 700 && opening.screen.logo; t += 2) {
  opening.tick(2);
  const { logo, brightness } = opening.screen;
  const now = !logo ? "gone" : logo.x > 16 ? "sliding" : logo.frame < 7 ? "shaping" : brightness < 256 ? (logoLog.includes("full") ? "fading" : "rising") : "full";
  if (logoLog.at(-1) !== now) logoLog.push(now);
}
assert(logoLog.join(" ") === "sliding shaping rising full fading gone" && opening.screen.picture === 8, `it takes its shape, brightens, stays and fades (${logoLog.join(" ")})`);
const skipped = newEngine();
skipped.start(E.START_ROOM, true);
skipped.tick(40);
skipped.click();
skipped.tick(4);
assert(skipped.screen.picture === 8 && !skipped.screen.logo, "a click during the first logo skips both");
soundKinds(opening);
opening.click();
watch(opening, 4);
assert(opening.screen.picture === 8 && opening.screen.brightness > 0, "the title is fading in");
watch(opening, fadeTicks(4) + 2);
assert(same(opening.screen.menu, { disabled: [1] }) && opening.pointerAt(170) === POINTER.ARROW, "then the start menu; without a saved game the old one cannot be continued");
opening.clickStart(1);
watch(opening, 20);
assert(opening.screen.menu, "a click on that entry does nothing");
opening.clickStart(0);
watch(opening, fadeTicks(4) + 4);
assert(opening.screen.picture === 10 && soundKinds(opening).map((o) => o.kind).join() === "musicFade,musicStop", "a new game: the music fades with the title, Karsten's portrait comes");
watch(opening, fadeTicks(4) + 2);
const pagesSeen = [];
for (let i = 0; i < 6; i++) {
  pagesSeen.push(opening.screen.page);
  opening.click();
  watch(opening, 4);
}
assert(pagesSeen.join() === "0,1,2,3,4,5" && data.tables.intro.pages[5][0] === "Aber laß Dich nicht unterkriegen!", "six pages of text, each until a click");
// The widest line of the intro only fits with the letter spacing the programs set (tools/docs/re/PROGRAMM.md, "Schrift und Sprechtext").
const font = JSON.parse(await readFile(new URL("../images/font.json", "file://" + LOGIC), "utf8"));
const widthOf = (line) => [...line].reduce((sum, ch) => sum + (font.glyphs[ch]?.w ?? 0) + font.spacing, -font.spacing);
const widest = Math.max(...data.tables.intro.pages.flat().map(widthOf));
assert(font.spacing === -1 && widest === 273, `every line of the intro fits on the screen (the widest has ${widest} of 320 pixels)`);
watch(opening, fadeTicks(4) + 4);
assert(opening.screen === null && opening.dark && opening.menu && opening.transition?.kind === "dissolve" && seenPictures.join() === "4,8,10,game", `then XP01 starts: its options menu comes up on the black picture (${seenPictures.join()})`);
/** Closes the options menu XP01 opens before the first room. */
const closeStartMenu = (e) => {
  while (e.transition) e.tick(2);
  e.clickMenu(E.MENU.BACK);
};
opening.drain();
closeStartMenu(opening);
assert(!opening.dark && opening.menu === null && opening.room.index === E.START_ROOM && opening.walker && opening.transition?.kind === "in", "closing it begins the game in Karsten's room");
assert(opening.drain().some((o) => o.kind === "config" && o.config.speed === data.tables.menu.speeds[0]), "and hands the settings out to be kept, as the original writes SAVEGAME.CFG");
const configured = newEngine();
configured.config = { mouse: 4, text: data.tables.menu.textTimings[2], speed: data.tables.menu.speeds[2] };
configured.enterRoom(E.START_ROOM);
configured.openMenu();
assert(same(configured.menu.choices.slice(E.MENU.MOUSE, E.MENU.SPEED + 1), [4, 2, 2]), "kept settings are in force at the next start");
const resumed = newEngine();
resumed.savedGame = JSON.parse(JSON.stringify(saver.savedGame));
resumed.start(E.START_ROOM, true);
resumed.click();
resumed.tick(4);
resumed.tick(fadeTicks(4) + 2);
assert(same(resumed.screen.menu, { disabled: [] }), "with a saved game all three entries can be picked");
resumed.clickStart(1);
resumed.tick(fadeTicks(4) + 6);
assert(resumed.screen === null && resumed.dark && same([...resumed.inventory], [2, 19]), "the old game is back before the menu of the start");
closeStartMenu(resumed);
assert(resumed.room.index === saver.savedGame.room && resumed.walker.at === savedAt.node, "and goes on where it was saved");
const left = newEngine();
left.start(E.START_ROOM, true);
left.click();
left.tick(4);
left.tick(fadeTicks(4) + 2);
left.clickStart(0);
for (let i = 0; i < 12 && left.screen; i++) {
  left.tick(fadeTicks(4) + 4);
  left.click();
}
while (left.transition) left.tick(2);
left.clickMenu(E.MENU.QUIT);
left.answerMenu(true);
left.answerMenu(false);
assert(!left.dark && left.menu === null && left.walker === null && left.screen, "leaving from the menu of the start ends the game before it has begun");
const anew = newEngine();
anew.savedGame = JSON.parse(JSON.stringify(saver.savedGame));
anew.start(E.START_ROOM, true);
anew.click();
anew.tick(4);
anew.tick(fadeTicks(4) + 2);
anew.drain();
anew.clickStart(0);
for (let i = 0; i < 12 && anew.screen; i++) {
  anew.tick(fadeTicks(4) + 4);
  anew.click();
}
anew.tick(fadeTicks(4) + 4);
assert(anew.screen === null && anew.savedGame === null && anew.drain().some((o) => o.kind === "saved" && o.game === null), "a new game gives the saved one up, as the original deletes its file");

// ---- variables of the room modules belong to their game ----
const [one, other] = [newEngine(), newEngine()];
one.enterRoom(E.START_ROOM); // Karsten asleep: the room's "asleep" is set
other.enterRoom(3, 100);
other.settle();
other.enterRoom(E.START_ROOM);
other.mem.set(ADDR.STORY, 9);
other.enterRoom(E.START_ROOM); // a morning without the opening: "asleep" is clear there
one.tick(124);
assert(one.speech?.text === "* Schnarch! *", "a second game in the same room does not wake the first one's sleeper");
assert(one.vars("probe", () => ({ n: 1 })) === one.vars("probe", () => ({ n: 2 })) && one.vars("probe", () => ({ n: 3 })) !== other.vars("probe", () => ({ n: 3 })), "each game has its own variables, made once");
assert(saver.savedGame.version === E.SAVE_VERSION, "a saved game carries the version of its shape");

// ---- dialog choice: the list it is shown in (f_1269_0504) ----
const { choice } = data.tables;
assert(same([choice.lines, choice.x, choice.y, choice.width, choice.lineHeight], [5, 5, 132, 310, 13]), "a choice is a list of five lines of 13 pixels from (5, 132), wrapped at 310 pixels");
assert(same(choice.text, data.tables.speakerColours[0]) && same(choice.pointed, choice.text), "its options have Karsten's colour, and so has the one under the pointer");

// ---- room change: the picture effects (segment 10b8) ----
const change = newEngine();
change.enterRoom(3, 100);
change.settle();
change.drain();
change.goToRoom(4, 101);
const effects = [];
let changeTicks = 0;
for (; changeTicks < 600 && (change.busy || changeTicks === 0); changeTicks += 2) {
  change.tick(2);
  const t = change.transition;
  if (t && effects.at(-1)?.kind !== t.kind) effects.push({ kind: t.kind, tint: t.tint, room: change.room.name, at: changeTicks });
  if (!t && change.room.name === "Wohnzimmer") break;
}
assert(effects.map((e) => `${e.kind} ${e.room}`).join(", ") === "out Küche, in Wohnzimmer", `leaving, the old picture goes, then the new one comes (${effects.map((e) => `${e.kind} ${e.room}`).join(", ")})`);
assert(effects[0].tint >= 1 && effects[0].tint <= 6, "the old picture goes in one of six tints");
assert(effects[1].at - effects[0].at === Math.ceil((32 * 3 * 120) / 100 / 2) * 2 && changeTicks - effects[1].at === Math.ceil((32 * 2 * 120) / 100 / 2) * 2, `0.96 s out and 0.64 s in (${effects[1].at - effects[0].at} and ${changeTicks - effects[1].at} ticks)`);
assert(same(soundKinds(change).map((o) => o.kind), ["musicFade", "silence", "musicStop", "music"]), "the music fades with the old picture and the new song starts with the new one");
const stroll = newEngine();
stroll.enterRoom(30, 100);
stroll.drain();
stroll.goToRoom(31, 100);
stroll.tick(2);
stroll.tick(2);
assert(stroll.room.index === 31 && stroll.transition?.kind === "blind", "between rooms of the wood the new picture rolls down over the old one");
heard.fadeInRoomSong(2000);
assert(same(soundKinds(heard), [music(7, 2000)]), "a room's song can be brought back with a fade (Jörg's stereo)");

// Hint text at the pointer (f_0cfd_1810): the label of the hotspot the pointer gets onto.
const hints = newEngine();
hints.enterRoom(E.START_ROOM);
hints.settle();
hints.drain();
const thing = (name) => hints.logic.hotspots.find((h) => h.name === name);
hints.pointAt({ id: thing("Tür").id, at: { x: 40, y: 60 } });
assert(hints.hint?.text === "In die Küche" && hints.hint.x === 40 && hints.hint.y === 60, "an exit's hint says where it leads, at the pointer");
hints.pointAt({ id: thing("Tür").id, at: { x: 44, y: 62 } });
assert(hints.hint.x === 40, "the hint stays where it came up while the pointer is on the same thing");
hints.pointAt({ id: thing("Schrank").id, at: { x: 200, y: 70 } });
assert(hints.hint?.text === "Schrank" && hints.hint.x === 200, "the next thing brings its own hint");
hints.pointAt({ id: thing("Schrank").id });
assert(hints.hint === null, "a thing of the panel has no hint");
hints.pointAt({ id: thing("Schrank").id, at: { x: 200, y: 70 } });
hints.pointAt({});
assert(hints.hint === null, "the hint goes when the pointer leaves the thing");
hints.pointAt({ id: thing("Schrank").id, at: { x: 200, y: 70 } });
hints.clickVerb(VERB.LOOK);
hints.clickThing(thing("Schrank").id);
hints.tick(2);
while (!hints.talking && hints.busy) hints.tick(2);
assert(hints.talking && hints.hint === null, "a text takes the hint off");
hints.settle();
assert(hints.hint === null, "and it does not come back while the pointer stays on the thing");
hints.pointAt({ id: thing("Bett").id, at: { x: 150, y: 90 } });
assert(hints.hint?.text === "Bett", "until the pointer gets onto another one");
hints.lockInput(true);
hints.tick(2);
assert(hints.hint === null, "a scene that plays by itself takes the hint off");

// Keys of the main loop (f_0eb9_0fce): Tab sends the pointer round the hotspots, Esc opens the options menu.
const keys = newEngine();
keys.enterRoom(E.START_ROOM);
keys.settle();
const round = [];
for (let at = 0, i = 0; i < 20; i++) {
  const next = keys.nextThing(at);
  if (!next || round.includes(next.id)) break;
  assert(keys.hotspotAt(next.x, next.y).id === next.id, `Tab puts the pointer on ${keys.nameOf(next.id)}`);
  round.push((at = next.id));
}
const roomExits = keys.room.exits.map((x) => x.hotspot).filter((id) => round.includes(id));
assert(round.length > 4 && same(round.slice(0, roomExits.length), roomExits), `Tab goes to the exits first, then to the other things (${round.join()})`);
assert(keys.nextThing(round.at(-1)).id === round[0], "and round again");
keys.clickVerb(VERB.LOOK);
keys.clickThing(round.at(-1));
keys.pressEscape();
for (let i = 0; i < 2000 && !keys.menu; i++) keys.tick(2);
assert(keys.menu && keys.sentence.verb === 0, "Esc breaks off what is under way and opens the options menu");
for (let i = 0; i < 2000 && keys.transition; i++) keys.tick(2);
keys.pressEscape();
assert(keys.menu === null, "Esc in the menu is the way back");

// The remake's own backup: capture() reads the game with the variables of the room modules, loadGame() brings it back.
const backup = newEngine();
backup.enterRoom(E.START_ROOM);
backup.settle();
backup.drain();
backup.addItem(2);
backup.vars("probe", () => ({ n: 1 }));
const STORY_BYTE = 0x2725;
const kept = JSON.parse(JSON.stringify(backup.capture()));
assert(backup.savedGame === null && backup.drain().every((o) => o.kind !== "saved"), "capture leaves the one saved game of the options menu alone");
assert(kept.version === E.SAVE_VERSION && same(kept.vars.find(([module]) => module === "probe")[1], { n: 1 }), "it carries the variables of the room modules");
backup.vars("probe", () => ({ n: 0 })).n = 7;
backup.mem.set(STORY_BYTE, 99);
backup.addItem(5);
assert(backup.canLoad && backup.loadGame(kept), "a captured game can be loaded while the game waits for the player");
assert(!backup.loadGame(kept), "but not again while that one is on its way");
for (let i = 0; i < 4000 && (backup.busy || backup.transition); i++) backup.tick(2);
assert(backup.drain().some((o) => o.kind === "restored"), "the shell is told that another game has come back");
assert(backup.mem.get(STORY_BYTE) === kept.memory[STORY_BYTE - 0x26f6] && same(backup.inventory, kept.inventory) && backup.room.index === kept.room, "state bytes, inventory and room are those of the captured game");
assert(backup.vars("probe", () => ({ n: 0 })).n === 1, "and so are the variables of the room modules");
assert(!backup.loadGame({ ...kept, version: E.SAVE_VERSION + 1 }), "a game of another shape is not loaded");
// A plain start with comfort goes on in the game of the last visit: resume() begins there, without intro and start menu.
const again = newEngine();
assert(!again.resume({ ...kept, version: E.SAVE_VERSION + 1 }), "a game of another shape is not gone on with");
assert(again.resume(kept) && !again.screen && !again.menu && !again.dark, "a captured game begins the game, with neither intro nor menu");
assert(again.drain().some((o) => o.kind === "restored") && again.room.index === kept.room && same(again.inventory, kept.inventory), "in its room, with its inventory");
assert(again.vars("probe", () => ({ n: 0 })).n === 1, "and with the variables of the room modules");
// The shell backs up the morning of each day in Karsten's room. Story steps as the room's new day leaves them (zimmer.ts, NEW_DAY).
// The game captured above was at story step 0: entered again, the room plays the first morning, which has to end first.
backup.settle();
for (const [day, story] of [[2, 4], [3, 9], [4, 9], [5, 9]]) {
  backup.mem.setAll([[ADDR.DAY, day], [ADDR.STORY, story], [ADDR.BED, 0]]);
  assert(backup.loadGame(backup.capture()), `the morning of day ${day} can be loaded`);
  for (let i = 0; i < 4000 && (backup.busy || backup.transition); i++) backup.tick(2);
  backup.settle();
  assert(backup.mem.get(ADDR.DAY) === day && backup.mem.get(ADDR.STORY) === story && !backup.talking, `the morning of day ${day} comes back as it was`);
}

// Comfort of the remake: the markers' list of hotspots, and Karsten arriving at once where he was sent.
const throughDoor = (atOnce) => {
  const e = newEngine();
  e.enterRoom(E.START_ROOM);
  e.settle();
  const spots = e.activeSpots();
  const door = e.hotspotAt(264, 60).id;
  e.clickThing(door);
  e.tick(2);
  const talking = e.activeSpots().length;
  const arrived = atOnce && e.arriveNow();
  let ticks = 0;
  for (; ticks < 20000 && e.room.index === E.START_ROOM; ticks += 2) e.tick(2);
  return { e, spots, door, arrived, ticks, state: [e.room.index, ...e.mem.read(0x26f6, 0x45), ...e.inventory] };
};
const walked = throughDoor(false);
const jumped = throughDoor(true);
const doorSpot = walked.spots.find((spot) => spot.id === walked.door);
assert(doorSpot?.kind === "exit" && doorSpot.name === "In die Küche" && walked.e.constructor && walked.spots.some((spot) => spot.kind === "thing"), "the markers know exits by where they lead, and things by their name");
assert(walked.spots.every((spot) => { const e = newEngine(); e.enterRoom(E.START_ROOM); e.settle(); return e.hotspotAt(spot.x, spot.y)?.id === spot.id; }), "each marker stands on a point that belongs to its hotspot");
assert(!walked.arrived && walked.e.arriveNow() === false, "arriveNow does nothing while Karsten is not on a way the player sent him");
// What follows the arrival takes its time as ever: the door opens and Karsten goes through it.
assert(jumped.arrived && jumped.ticks < walked.ticks, `arriving at once saves the way to the door (${jumped.ticks} of ${walked.ticks} ticks)`);
assert(same(jumped.state, walked.state), "and leads to the same room and state as walking");

// The typing errors put right (public/assets/extras/fixes.json): every piece stands in the original's texts, and a corrected text stays as it is.
const fixes = JSON.parse(await readFile(new URL("../public/assets/extras/fixes.json", import.meta.url), "utf8"));
const fix = E.fixer(fixes);
const texts = [];
const gather = (value) => {
  if (typeof value === "string") texts.push(value);
  else if (value && typeof value === "object") Object.values(value).forEach(gather);
};
gather([...data.logic.values()]);
gather(data.dialogs);
const changed = texts.filter((text) => fix(text) !== text);
for (const piece of Object.keys(fixes)) assert(texts.some((text) => text.includes(piece)), `"${piece}" stands in the original's texts`);
assert(changed.every((text) => fix(fix(text)) === fix(text)), "a corrected text is not corrected again");
assert(changed.length === 17, `the corrections reach the 17 texts that have a typing error (${changed.length})`);

// Spiel+ (src/engine/plus/): which stage of a text is due.
{
  const stage = (text) => ({ segments: [{ kind: 1, next: [], stream: [{ text }, { page: true }] }] });
  const stages = ["b", "c"].map(stage);
  const spot = { hotspot: 5, verb: "look" };
  const entry = (more) => ({ ...spot, mode: "escalate", perDay: false, original: { source: "reply" }, stages, ...more });
  /** What the place says on each of these days: "=" for the original's own text. */
  const said = (entries, days, holds = () => false, state = E.newPlusState()) => days.map((day) => E.nextStage(entries, spot, day, holds, state)?.segments[0].stream[0].text ?? "=").join("");
  assert(said([entry()], [1, 1, 1, 1, 2]) === "=bccc", "escalate: the original first, then each new stage, and it stays on the last");
  assert(said([entry({ mode: "cycle" })], [1, 1, 1, 1, 1]) === "=bc=b", "cycle: around and around, the original with them");
  assert(said([entry({ perDay: true })], [1, 1, 2, 2, 2]) === "=b=bc", "perDay: the count begins anew with the day");
  assert(said([entry({ original: { source: "none" } })], [1, 1, 1]) === "bcc", "a place the original has no text for speaks its new stages only");
  const drawn = said([entry({ mode: "random" })], Array(60).fill(1));
  assert(["=", "b", "c"].every((text) => drawn.includes(text)) && !/(.)\1/.test(drawn), "random: every text comes up, none twice in a row");
  const blocks = [entry(), entry({ days: [3, 4], original: { source: "none" }, stages: [stage("d")] }), entry({ days: [3], original: { source: "none" }, stages: [stage("e")] }), entry({ days: [3], when: "x", original: { source: "none" }, stages: [stage("w")] })];
  assert(said(blocks, [2, 4, 3, 2]) === "=deb", "a block for fewer days goes before one for more, and that before the block without days; each counts for itself");
  assert(said(blocks, [3, 3], (when) => when === "x") === "ww", "a block with a condition goes first while the condition holds");
  assert(E.nextStage([entry()], { hotspot: 5, verb: "use" }, 1, () => false, E.newPlusState()) === null && E.nextStage([entry()], { dialog: 5 }, 1, () => false, E.newPlusState()) === null, "other places are left alone");
}

// Spiel+ in the game: the data of public/assets/plus/, read like the game's.
const plus = await E.loadPlus(async (file) => JSON.parse(await readFile(new URL(file, "file://" + LOGIC), "utf8")), data);
{
  const index = JSON.parse(await readFile(new URL("../public/assets/plus/index.json", import.meta.url), "utf8"));
  // A room may have variants at its things, questions added to its conversations, or both.
  const bare = Object.keys(index.sources).filter((key) => !plus.replies.has(key) && !plus.dialogs.has(key));
  assert(plus.replies.size > 0 && !bare.length, `every source of Spiel+ has variants or added questions (${plus.replies.size} and ${plus.dialogs.size} files${bare.length ? ", none for " + bare : ""})`);
  assert(index.when.every((when) => E.CONDITIONS[when]), "every condition the texts name is known to the engine");
  const stray = [];
  for (const [key, entries] of plus.replies) {
    const logic = data.logic.get(data.rooms.find((room) => E.roomName(room) === key)?.index);
    for (const entry of entries) {
      if (entry.when && !index.when.includes(entry.when)) stray.push(`${key}: unknown condition "${entry.when}"`);
      // Blocks with another verb ("Gehe durch", "Klingle bei") have no place in the engine; it asks at "Öffne" and "Schließe" for things that open (class 4), not for doors.
      const opens = E.ACT_VERBS.includes(entry.verb) && logic?.hotspots.find((h) => h.id === entry.hotspot)?.class === 4;
      const verbs = entry.item === undefined ? [...E.REPLY_VERBS.slice(1), ...(opens ? E.ACT_VERBS : [])] : ["give", "useWith"];
      const shared = key === E.GLOBAL_KEY && (entry.verb === "look" || (entry.verb === "useWith" && entry.other !== undefined));
      if (entry.hotspot === undefined && entry.item !== undefined && !shared) stray.push(`${key}: item ${entry.item} / ${entry.verb}`);
      if (entry.hotspot !== undefined && !(verbs.includes(entry.verb) && logic?.hotspots.some((h) => h.id === entry.hotspot))) stray.push(`${key}: hotspot ${entry.hotspot} / ${entry.verb}`);
      if (entry.dialog !== undefined && !logic?.dialogs[entry.dialog]) stray.push(`${key}: dialog ${entry.dialog}`);
      if (entry.global !== undefined && !data.dialogs.global[entry.global]) stray.push(`${key}: global ${entry.global}`);
    }
  }
  assert(stray.length === 0, `every variant stands at a place the engine asks (${stray.slice(0, 3).join("; ") || "all"})`);

  const room = () => {
    const e = newEngine();
    e.enterRoom(E.START_ROOM);
    e.settle();
    e.drain();
    return e;
  };
  const settled = (e) => {
    for (let i = 0; i < 4000 && (e.busy || e.transition); i++) e.tick(2);
    e.settle();
    e.drain();
  };
  const look = (e, times) => Array.from({ length: times }, () => {
    e.execute(VERB.LOOK, e.logic.hotspots.find((h) => h.name === "Schrank").id);
    e.settle();
    return e.drain().filter((o) => o.kind === "page").map((o) => o.text).join("|");
  });
  const plain = look(room(), 3);
  assert(plain[0] && new Set(plain).size === 1, "without Spiel+ a thing says the same every time");
  const more = room();
  E.applySettings(more, E.presetSettings("standard"), plus);
  // A later morning: loaded at story step 0, the room would play the first one again.
  more.mem.setAll([[ADDR.DAY, 2], [ADDR.STORY, 4], [ADDR.BED, 0]]);
  const first = look(more, 2);
  assert(first[0] === plain[0] && first[1] && first[1] !== plain[0], `with Spiel+ the original comes first, then a new sentence ("${first[1].replace(/\n/g, " ")}")`);
  const kept = JSON.parse(JSON.stringify(more.capture()));
  const [third] = look(more, 1);
  assert(third !== first[1] && more.loadGame(kept) && (settled(more), look(more, 1)[0] === third), "what Spiel+ has counted is saved with the game");
  E.applySettings(more, E.presetSettings("original"), plus);
  assert(more.plus === null && look(more, 1)[0] === plain[0], "switched off, the original speaks again");
  E.applySettings(more, E.presetSettings("1994"), plus);
  assert(more.plus === null, "\"Wie 1994\" plays without Spiel+");
}

// Spiel+, what the next packages of texts bring: written as an author would, compiled by the text tool, played by the engine.
{
  const T = await import("./_texts.mjs");
  const originals = await T.loadOriginals();
  const KITCHEN = 3;
  const compiled = (file, ...edits) => {
    const room = originals.files.get(file);
    const report = new T.Report();
    let source = T.freshFile(room, originals);
    for (const [from, to] of edits) {
      if (from && !source.includes(from)) report.error(file, `"${from}" is not in the file`);
      source = from ? source.replace(from, to) : `${source}\n${to}\n`;
    }
    const result = T.compile(source, room, originals, report);
    assert(report.errors.length === 0, `the sample for ${file}.txt compiles (${report.errors[0] ?? "no errors"})`);
    return { key: room.key, result };
  };
  const kitchen = compiled(
    "02-kueche",
    ["0 Karsten: Äh, Mutti?\n", "0 Karsten: Äh, Mutti?\n  ? Hast Du mal 'ne Mark?\n  ! mark-gefragt\n  Mutter: Nee.\n  ? Und morgen?\n  ~ Tag 2\n  Mutter: Auch nicht.\n  ?> Schon gut.\n"],
    ["= Der bleibt zu!", "= Der bleibt aber zu!"],
    [null, "[Mutter / Gib Werkzeugkasten]\n- Mutter: Was soll ich denn damit?"],
  );
  const shared = compiled("global", ["= Genau das, was die Kumpels im Jugenzentrum brauchen, was?\n", "= Genau das, was die Kumpels im Jugenzentrum brauchen, was?\n- Schwer ist er auch.\n"], [null, "[Gegenstand Werkzeugkasten / Benutze Geld]\n- Werkzeug kauft man nicht, das hat man."]);
  const sample = () => {
    const files = { replies: {}, dialogs: {}, texts: {} };
    for (const { key, result } of [kitchen, shared]) {
      files.replies[key] = result.replies;
      files.dialogs[key] = result.dialogs;
      files.texts[key] = result.texts;
    }
    return E.assemble(files, data);
  };
  const asked = Number(Object.keys(kitchen.result.dialogs.blocks)[0]);
  const inKitchen = (day, withPlus = true) => {
    const e = newEngine();
    if (withPlus) e.plus = sample();
    e.enterRoom(KITCHEN);
    for (let i = 0; i < 400 && (e.busy || e.talking || e.options); i++) {
      if (e.options) e.choose(0);
      e.settle(200);
    }
    e.mem.set(ADDR.DAY, day);
    e.drain();
    return e;
  };
  const spoken = (e) => {
    e.settle();
    return e.drain().filter((o) => o.kind === "page").map((o) => o.text.replace(/\n/g, " "));
  };
  const day1 = inKitchen(1);
  day1.runDialog(asked);
  day1.settle();
  assert(same(day1.options, ["Hast Du mal 'ne Mark?", "Schon gut."]), "a question added to a conversation is on offer beside the way on; one for another day is not");
  assert(!day1.plusFlag("mark-gefragt"), "its marker is not set before it is asked");
  day1.choose(0);
  const answer = spoken(day1);
  assert(answer.includes("Nee.") && answer.includes("Schon gut.") && day1.plusFlag("mark-gefragt") && !day1.options, `asked, it is answered, sets its marker, and the talk goes on as in the original (${answer.slice(0, 4).join(" / ")})`);
  const day2 = inKitchen(2);
  day2.runDialog(asked);
  day2.settle();
  assert(day2.options?.length === 3 && day2.options[1] === "Und morgen?", "on its day the other question is on offer too");
  const plain = inKitchen(1, false);
  plain.runDialog(asked);
  assert(!spoken(plain).includes("Schon gut.") && !plain.options, "without Spiel+ the conversation has no choice there");

  const fridge = (e) => (e.execute(VERB.USE, e.logic.hotspots.find((h) => h.name === "Kühlschrank").id), spoken(e).join(" / "));
  assert(fridge(inKitchen(1)) === "Der bleibt aber zu!" && fridge(plain) === "Der bleibt zu!", "a page of the original that reads otherwise is spoken so with Spiel+ only");

  const TOOLBOX = data.tables.items.find((item) => item.name === "Werkzeugkasten").id;
  const give = (e) => {
    e.addItem(TOOLBOX);
    e.execute(VERB.GIVE, TOOLBOX, e.logic.hotspots.find((h) => h.name === "Mutter").id);
    return spoken(e).join(" / ");
  };
  const given = give(inKitchen(1));
  assert(given === "Was soll ich denn damit?" && give(plain) !== given, `given an item, a figure answers with her new text ("${given}")`);
  const looks = inKitchen(1);
  looks.addItem(TOOLBOX);
  const looked = [0, 1].map(() => (looks.execute(VERB.LOOK, TOOLBOX), spoken(looks).join(" / ")));
  assert(looked[0].startsWith("Mein alter Werkzeugkasten.") && looked[1] === "Schwer ist er auch.", "an item of the inventory has its stages when looked at");
  const MONEY = data.tables.items.find((item) => item.name === "Geld").id;
  const together = (e, first, second) => {
    e.addItem(TOOLBOX);
    e.addItem(MONEY);
    e.execute(VERB.USE_WITH, first, second);
    return spoken(e).join(" / ");
  };
  const pair = [together(inKitchen(1), MONEY, TOOLBOX), together(inKitchen(1), TOOLBOX, MONEY), together(inKitchen(1, false), MONEY, TOOLBOX)];
  assert(pair[0] === "Werkzeug kauft man nicht, das hat man." && pair[1] === pair[0] && pair[2] !== pair[0], `two items used together answer in either order, with Spiel+ only ("${pair[0]}")`);
}

// Spiel+: the scenes of the texts come in at dialogs of their rooms (src/engine/plus/scenes.ts).
{
  const index = JSON.parse(await readFile(new URL("../public/assets/plus/index.json", import.meta.url), "utf8"));
  const missing = E.SCENE_HOOKS.filter((hook) => !plus.scenes.get(hook.room)?.has(hook.scene)).map((hook) => hook.scene);
  const loose = Object.entries(index.scenes).flatMap(([room, names]) => names.filter((name) => !E.SCENE_HOOKS.some((hook) => hook.room === room && hook.scene === name)));
  assert(!missing.length && !loose.length, `every scene of the texts has its place in the game and every place its scene (${[...missing, ...loose].join(", ") || "all"})`);

  const LIVING_ROOM = 4, SCHOOL = 11, BECKER_TOPIC = 0x271b;
  const spoken = (e) => {
    for (let i = 0; i < 400 && (e.busy || e.talking || e.options); i++) {
      if (e.options) e.choose(0);
      e.settle(200);
    }
    return e.drain().filter((o) => o.kind === "page").map((o) => o.text.replace(/\n/g, " "));
  };
  const inRoom = (room, day, flags, withPlus = true) => {
    const e = newEngine();
    if (withPlus) E.applySettings(e, E.presetSettings("standard"), plus);
    e.mem.setAll([[ADDR.DAY, day], [ADDR.LIVING_ROOM, 0x80], [BECKER_TOPIC, 2]]);
    e.enterRoom(room);
    spoken(e);
    e.plusState.flags.push(...flags);
    return e;
  };
  const phone = (e) => (e.execute(VERB.USE, e.logic.hotspots.find((h) => h.name === "Telefon").id), spoken(e));
  const waiting = inRoom(LIVING_ROOM, 3, ["tom-versprochen"]);
  const call = phone(waiting);
  assert(call.includes("Hallo, Tom? Hier ist Karsten.") && waiting.plusFlag("tom-angerufen"), `Karsten has promised Tom a call: at the phone he rings him up (${call.length} pages)`);
  const again = phone(waiting);
  assert(again.length === 1 && !again[0].includes("Tom"), `once called, the phone is the original's again ("${again[0]}")`);
  assert(phone(inRoom(LIVING_ROOM, 3, [])).length === 1 && phone(inRoom(LIVING_ROOM, 3, ["tom-versprochen"], false)).length === 1, "without the promise or without Spiel+ there is nobody to call");

  const evening = (withPlus) => {
    const e = inRoom(LIVING_ROOM, 4, [], withPlus);
    e.runDialog(14);
    return { e, pages: spoken(e) };
  };
  const slap = evening(true);
  const plainEvening = evening(false);
  const tail = slap.pages.slice(plainEvening.pages.length);
  assert(same(slap.pages.slice(0, plainEvening.pages.length), plainEvening.pages) && tail[0] === "Karsten. Noch was." && slap.e.plusFlag("ohrfeige-angenommen") && !slap.e.plusFlag("ohrfeige-offen"),
    `after the evening with Mike father speaks of the slap, and Karsten's answer is kept (${tail.join(" / ")})`);

  const becker = (flags, withPlus = true) => {
    const e = inRoom(SCHOOL, 4, flags, withPlus);
    e.runDialog(4);
    return { e, pages: spoken(e) };
  };
  const told = becker(["tom-angerufen"]);
  const untold = becker([]).pages;
  assert(told.pages.includes("Dein Freund Tom war übrigens hier.") && told.e.plusFlag("tom-bei-becker") && !untold.some((page) => page.includes("Tom")),
    `after the call Herr Becker tells of Tom's visit at the end of his talk (${told.pages.slice(untold.length).join(" / ")})`);
  told.e.runDialog(11);
  assert(!spoken(told.e).some((page) => page.includes("Tom war")), "he tells it once");

  // The call has three versions: by day, on the evening of the fire, and on day 4, when it is too late for Tom to go that day.
  const EVENING = 0x270e;
  const shaken = inRoom(LIVING_ROOM, 3, ["tom-versprochen"]);
  shaken.mem.set(EVENING, 1);
  const late = inRoom(LIVING_ROOM, 4, ["tom-versprochen"]);
  const calls = [phone(shaken), phone(late)];
  assert(calls[0].some((page) => page.includes("Haus gebrannt")) && !call.some((page) => page.includes("Haus gebrannt")) && shaken.plusFlag("tom-angerufen") && !shaken.plusFlag("tom-spaet"),
    `on the evening of the fire Karsten tells Tom of it (${calls[0].length} pages)`);
  assert(calls[1].some((page) => page.startsWith("Morgen?")) && late.plusFlag("tom-angerufen") && late.plusFlag("tom-spaet") && !becker(["tom-angerufen", "tom-spaet"]).pages.some((page) => page.includes("Tom")),
    "called on day 4, Tom goes the day after: Herr Becker has nothing to tell yet");

  // The finale: back from the stage Karsten meets those he has invited, before the crowd calls for the band.
  const PARTY = 27, BACK_FROM_STAGE = 4;
  const party = (flags, withPlus = true) => {
    const e = newEngine();
    if (withPlus) E.applySettings(e, E.presetSettings("standard"), plus);
    e.mem.setAll([[ADDR.DAY, 5], [ADDR.STORY_SUB, BACK_FROM_STAGE]]);
    e.plusState.flags.push(...flags);
    e.enterRoom(PARTY);
    const pages = spoken(e);
    return pages.slice(0, pages.indexOf("5-2-12"));
  };
  const guests = [party([]), party(["gruppe-eingeladen", "joerg-hakan"]), party([], false)];
  assert(guests[0].length === 9 && guests[0][0] === "Sefa! Du bist ja echt gekommen!" && guests[0].some((page) => page.includes("Röhre")) && guests[0].some((page) => page.includes("Dann bist Du Hakan")) && guests[0].at(-1).startsWith("Frank!"),
    `at the party Sefa, Ralf, Hakan and Frank are there (${guests[0].join(" / ")})`);
  assert(guests[1].length === 9 && guests[1].some((page) => page.includes("Wir sind zu neunt")) && guests[1].some((page) => page.includes("Sehr witzig, Hakan")) && !guests[1].some((page) => page.includes("Röhre")),
    "who was invited and who made up shows there");
  assert(guests[2].length === 0, "without Spiel+ the crowd calls for the band at once");

  // Verbs that are silent in the original: opening and shutting the drawer gets a remark, a thing spoken to answers in its own way.
  const OPEN = 7, CLOSE = 8, TALK = 2;
  const drawer = (withPlus) => {
    const e = newEngine();
    if (withPlus) E.applySettings(e, E.presetSettings("standard"), plus);
    // He stays in his room once the opening talk has woken him.
    e.comfort.stayAfterTalk = true;
    e.enterRoom(E.START_ROOM);
    spoken(e);
    const at = (name) => e.logic.hotspots.find((h) => h.name === name).id;
    const act = (verb, name) => (e.execute(verb, at(name)), spoken(e));
    return { opened: act(OPEN, "Schublade"), open: e.objectState(at("Schublade")) !== 0, shut: act(CLOSE, "Schublade"), again: act(OPEN, "Schublade"), bed: act(TALK, "Bett") };
  };
  const remarks = drawer(true);
  const silent = drawer(false);
  assert(remarks.open && remarks.opened.length === 1 && remarks.shut.length === 1 && remarks.again.length === 1 && remarks.again[0] !== remarks.opened[0], `with Spiel+ Karsten remarks on opening and shutting the drawer, each time anew (${[...remarks.opened, ...remarks.shut, ...remarks.again].join(" / ")})`);
  assert(silent.open && !silent.opened.length && !silent.shut.length, "without Spiel+ the drawer opens and shuts without a word");
  assert(remarks.bed[0]?.startsWith("Fünf Minuten noch?") && silent.bed.length === 1 && silent.bed[0] !== remarks.bed[0], `spoken to, the bed gets an answer of its own (${remarks.bed[0]})`);

  // Heike's two follow-ups (tools/texte/25-jz-3.txt, room 26): the one about Ralf's group needs the invitation.
  const JZ_3 = 26, JZ_STAGE = 0x271c, FRANK_ASKED = 0x2714;
  const heike = (flags) => {
    // The room starts her talk itself on day 5 (stage 7), as long as Frank's message waits (DS:0x2714 is 4).
    const e = newEngine();
    E.applySettings(e, E.presetSettings("standard"), plus);
    e.mem.setAll([[ADDR.DAY, 5], [JZ_STAGE, 7], [FRANK_ASKED, 4]]);
    e.plusState.flags.push(...flags);
    e.enterRoom(JZ_3, 109);
    const offered = [], pages = [], wanted = ["Und was läuft hier", "Kommt Ralfs Gruppe"];
    for (let i = 0; i < 400 && (e.busy || e.talking || e.options); i++) {
      if (e.options) {
        offered.push(...e.options.map((o) => o.replace(/\n/g, " ")));
        const at = e.options.findIndex((o) => wanted.some((w, k) => o.replace(/\n/g, " ").startsWith(w) && wanted.splice(k, 1)));
        e.choose(Math.max(at, 0));
      }
      e.settle(200);
      pages.push(...e.drain().filter((out) => out.kind === "page").map((out) => out.text.replace(/\n/g, " ")));
    }
    return { offered, pages };
  };
  const invited = heike(["gruppe-eingeladen"]);
  const uninvited = heike([]);
  assert(invited.pages.some((page) => page.startsWith("Ich will nachmittags Hausaufgabenhilfe")) && invited.pages.some((page) => page.startsWith("Die mit den Rollstühlen?")) && invited.pages.includes("Ein gewisser Frank Stauf, der dich \"unheimlich dringend\" sprechen will!"),
    `Heike answers both follow-ups and comes back to Frank's message (${invited.pages.length} pages)`);
  assert(uninvited.offered.some((o) => o.startsWith("Und was läuft hier")) && !uninvited.offered.some((o) => o.startsWith("Kommt Ralfs Gruppe")), "without the invitation nobody asks Heike about Ralf's group");
}

// Spiel+: the notebook and the epilogue (src/engine/plus/tasks.ts, texts of tools/texte/rahmen.txt).
{
  const TOOLBOX = 1, KIOSK_PLACE = 0x26f6 + 17;
  const rest = (e) => {
    for (let i = 0; i < 400 && (e.busy || e.talking || e.options); i++) {
      if (e.options) e.choose(0);
      e.settle(200);
    }
    e.tick(2);
  };
  const e = newEngine();
  e.enterRoom(E.START_ROOM);
  rest(e);
  const start = e.task;
  e.mem.set(KIOSK_PLACE, 1);
  rest(e);
  const sent = e.task;
  e.addItem(TOOLBOX);
  rest(e);
  assert(start === "klaus" && sent === "werkzeug" && e.task === "werkzeug-bringen", `the notebook moves on as the game does (${start}, ${sent}, ${e.task})`);
  // That the state of Spiel+ comes back with a loaded game is checked above ("what Spiel+ has counted ...").
  assert(E.TASKS[e.capture().plus.task][0] === "werkzeug-bringen", "the task that is due is saved with the game");
  e.mem.set(ADDR.DAY, 3);
  rest(e);
  assert(e.task === "joerg-besuch", `what belonged to a day gone by is passed (${e.task})`);
  assert(e.notebook === null && !e.epilogue().length, "without Spiel+ there is neither notebook nor epilogue");

  const boards = [{ title: "A", versions: [{ when: "x", paragraphs: ["x"] }, { when: "y", paragraphs: ["y"] }, { paragraphs: ["plain"] }] }];
  const told = (...holding) => E.epilogueFor(boards, (when) => holding.includes(when))[0].paragraphs[0];
  assert(told() === "plain" && told("y") === "y" && told("x", "y") === "x", "a board of the epilogue takes its first version that holds, else the one without a condition");

  // The texts themselves come with `npm run texts:build`, after their approval.
  const index = JSON.parse(await readFile(new URL("../public/assets/plus/index.json", import.meta.url), "utf8"));
  if (!plus.frame) console.log("note: the texts of the notebook and the epilogue are not built yet");
  else {
    assert(same(index.tasks, E.TASKS.map(([name]) => name)) && same(plus.frame.tasks.map((task) => [task.name, task.day]), E.TASKS.map(([name, day]) => [name, day])),
      `the tasks of the texts are those the engine knows, in their order and on their days (${index.tasks.length})`);
    E.applySettings(e, E.presetSettings("standard"), plus);
    assert(e.notebook?.name === "joerg-besuch" && e.notebook.hints.length === 1, `with Spiel+ the notebook has Karsten's note and one hint ("${e.notebook?.note}")`);
    const plain = e.epilogue();
    e.plusState.flags.push("tom-angerufen");
    const tom = (boards) => boards.find((board) => board.title === "Tom").paragraphs[0];
    assert(plain.length === plus.frame.epilogue.length && tom(plain) !== tom(e.epilogue()), `the epilogue tells what this game has changed (${tom(e.epilogue())})`);
  }
}

// For the shell: the verb whose panel button is picked (it marks the button).
{
  const e = newEngine();
  e.enterRoom(3);
  for (let i = 0; i < 400 && (e.busy || e.talking || e.options); i++) {
    if (e.options) e.choose(0);
    e.settle(200);
  }
  const before = e.chosenVerb;
  e.clickVerb(VERB.LOOK);
  const picked = e.chosenVerb;
  e.clickVerb(VERB.LOOK);
  assert(before === 0 && picked === VERB.LOOK && e.chosenVerb === 0, `a click on a verb button picks the verb, a second one lays it down (${before}, ${picked}, ${e.chosenVerb})`);
}

console.log(process.exitCode ? "\nSELFCHECK FAILED" : "\nSELFCHECK PASSED");
