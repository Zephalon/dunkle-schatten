// Command line of the game's texts (tools/texte/README.md):
//   node tools/texts.mjs export    writes the file of every room that has none yet, and the overview
//   node tools/texts.mjs build     compiles tools/texte/*.txt into public/assets/plus/
//   node tools/texts.mjs check     compiles without writing and says what is wrong; also checks that
//                                  the compiled data is current, the keys of extras/fixes.json, and the tool itself
//   node tools/texts.mjs changes   lists what reads otherwise than in the original
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { DIRS, FRAME, GAME, LIMITS, OVERVIEW, Report, compile, compileFrame, demands, freshFile, loadOriginals, originalStrings, overview } from "./_texts.mjs";

const pretty = (value) => JSON.stringify(value, null, 1) + "\n";
const read = (path) => readFile(path, "utf8").catch(() => null);

/** Compiled files as path → content, written or compared with what is there. */
async function settle(files, write) {
  const stale = [];
  const there = (await readdir(DIRS.out, { recursive: true }).catch(() => [])).filter((name) => name.endsWith(".json"));
  for (const name of there.filter((name) => !files.has(name))) {
    if (write) await rm(DIRS.out + name);
    else stale.push(`${name} ist übrig`);
  }
  for (const [name, content] of files) {
    if (write) {
      await mkdir(dirname(DIRS.out + name), { recursive: true });
      await writeFile(DIRS.out + name, content);
    } else if ((await read(DIRS.out + name)) !== content) stale.push(`${name} ist nicht aktuell`);
  }
  return stale;
}

/** Every file compiled: the data for the game, and what was changed and added, for the summary. */
async function compileAll(originals, report) {
  const files = new Map();
  const texts = {};
  const index = { sources: {}, when: new Set(), flags: new Set(), scenes: {}, tasks: [] };
  const changes = [];
  const count = { stages: 0, questions: 0, scenes: 0, boards: 0, tasks: 0 };
  let tables = { tables: [], names: {} };
  for (const name of (await readdir(DIRS.texts)).filter((file) => file.endsWith(".txt") && file !== `${FRAME}.txt` && !originals.files.has(file.slice(0, -4)))) report.error(name, "Zu dieser Datei gibt es keinen Raum");
  for (const room of originals.files.values()) {
    const name = `${room.file}.txt`;
    const source = await read(DIRS.texts + name);
    if (source === null) {
      report.error(name, "Die Datei fehlt (npm run texts:export legt sie an)");
      continue;
    }
    // Twins differ in the numbers of their things only; what is wrong shows at the first.
    for (const twin of room.twins) {
      const { key } = twin;
      const own = twin === room ? report : new Report();
      const compiled = compile(source, twin, originals, own);
      if (own !== report && !report.errors.length) own.errors.forEach((line) => report.error(key, `Die Datei gilt auch für diesen Raum, dort aber: ${line}`));
      const needs = demands(compiled);
      needs.when.forEach((when) => index.when.add(when));
      needs.flags.forEach((flag) => index.flags.add(flag));
      const added = Object.keys(compiled.dialogs.blocks).length || needs.scenes.length;
      if (needs.scenes.length) index.scenes[key] = needs.scenes;
      if (compiled.replies.length) files.set(`replies/${key}.json`, pretty({ entries: compiled.replies }));
      if (added) files.set(`dialogs/${key}.json`, pretty(compiled.dialogs));
      if (compiled.texts.length) texts[key] = compiled.texts;
      if (key === GAME) tables = { tables: compiled.tables, names: compiled.names };
      if (compiled.replies.length || added || compiled.texts.length) index.sources[key] = name;
      if (twin !== room) continue;
      const moved = [...compiled.texts, ...compiled.tables, ...Object.entries(compiled.names).map(([original, text]) => ({ original, text }))];
      changes.push(...moved.map(({ original, text }) => `${name}: „${original.replace(/\s+/g, " ").trim()}“ → „${text.replace(/\s+/g, " ").trim()}“`));
      count.stages += compiled.replies.length;
      count.questions += Object.values(compiled.dialogs.blocks).reduce((sum, block) => sum + block.segments.filter((s) => (s.kind & 0xf) === 0).length, 0);
      count.scenes += needs.scenes.length;
    }
  }
  const frameSource = await read(`${DIRS.texts}${FRAME}.txt`);
  if (frameSource !== null) {
    const frame = compileFrame(frameSource, originals, report);
    frame.epilogue.forEach((board) => board.versions.forEach(({ when }) => when && index.when.add(when)));
    index.tasks = frame.tasks.map((task) => task.name);
    count.boards = frame.epilogue.length;
    count.tasks = frame.tasks.length;
    files.set("frame.json", pretty(frame));
  }
  files.set("texts.json", pretty(texts));
  files.set("tables.json", pretty(tables));
  files.set("index.json", pretty({ ...index, when: [...index.when].sort(), flags: [...index.flags].sort() }));
  return { files, changes, count };
}

/** The tool tried on small changes to the files of the original: what must compile, and what must be turned down. */
function selfTest(originals) {
  const failures = [];
  const expect = (label, ok) => ok || failures.push(`Selbsttest: ${label}`);
  // A change replaces a piece of the untouched file, or (no `from`) adds to its end.
  const run = (file, ...edits) => {
    const room = originals.files.get(file);
    const report = new Report();
    let source = freshFile(room, originals);
    for (const [from, to] of edits) {
      if (from && !source.includes(from)) failures.push(`Selbsttest: „${from}“ steht nicht in ${file}.txt`);
      source = from ? source.replace(from, to) : `${source}\n${to}\n`;
    }
    return { compiled: compile(source, room, originals, report), report, room };
  };
  const fine = (label, result) => expect(`${label}: ${result.report.errors.join("; ")}`, !result.report.errors.length);
  const turnedDown = (label, file, ...edits) => expect(`${label} wird abgelehnt`, run(file, ...edits).report.errors.length > 0);
  const KITCHEN = "02-kueche";

  for (const room of originals.files.values()) {
    const { compiled, report } = run(room.file);
    const empty = !compiled.texts.length && !compiled.replies.length && !compiled.tables.length && !Object.keys(compiled.names).length && !Object.keys(compiled.dialogs.blocks).length;
    expect(`${room.file}.txt ergibt unverändert nichts: ${report.errors[0] ?? ""}`, !report.errors.length && empty);
  }

  const things = run(KITCHEN,
    ["[Kühlschrank / Benutze]\n= Der bleibt zu!", "[Kühlschrank / Benutze / cycle]\n= Der bleibt fest zu!\n- Der bleibt immer noch zu. Da wartet nur die Erbsensuppe.\n+ Mutter: Finger weg!\n- Mutti sagt immer: Wer dreimal reinguckt, kauft ein."],
    ["[Tisch / Sprich mit]\n# kein eigener Text", "[Tisch / Sprich mit]\n- Hallo, Tisch."],
    [null, "[Mutter / Gib Bohrmaschine / Tag 2 / wenn Mutter ist da]\n- Mutter: Wo hast Du die denn her?\n! bohrmaschine-gezeigt\n\n[Spüle / Betrachte / Tag 3-4]\n- Da stapelt sich was."],
    ["[Text 12]\n= Ich will Mutter jetzt lieber nicht beim Arbeiten stören.", "[Text 12]\n= Ich will Mutter jetzt lieber nicht beim Arbeiten stören.\n- Wirklich nicht."],
  );
  fine("Dinge", things);
  const [table, fridge, lone, drill, sink] = things.compiled.replies;
  expect("geänderte Seite", things.compiled.texts.length === 1 && things.compiled.texts[0].hotspot === 69 && things.compiled.texts[0].original === "Der bleibt zu!" && things.compiled.texts[0].text === "Der bleibt fest zu!");
  expect("Stufen", fridge?.mode === "cycle" && fridge.original.source === "reply" && fridge.stages.length === 2 && fridge.stages[0].segments[1].kind === 2);
  expect("Umbruch", fridge?.stages[0].segments[0].stream[0].text.split("\n").every((line) => line.length <= LIMITS.line));
  expect("Lücke", table?.original.source === "none" && table.stages.length === 1);
  expect("Einzeltext", lone?.dialog === 12 && lone.original.index === 12);
  expect("Gegenstand, Tag, Bedingung, Merker", drill?.item === 8 && drill.verb === "give" && drill.days?.join() === "2" && drill.when === "Mutter ist da" && drill.stages[0].segments[0].flag === "bohrmaschine-gezeigt" && sink?.days?.join() === "3,4");

  const talk = run(KITCHEN,
    [" 4 ? Guter Spruch für dein Alter, Mutti!\n", " 4 ? Guter Spruch für dein Alter, Mutti!\n   ? Was gibts denn zu essen?\n   ! essen-gefragt\n   ~ Tag 1\n   Mutter: Erbsensuppe.\n   + Wie jeden Dienstag.\n   Karsten: Na super.\n"],
    [" 5 Mutter: Wecker?\n   + Junge, wir haben Mittag.", " 5 Mutter: Wecker?\n   + Junge, es ist Mittag."],
    ["0 Karsten: Äh, Mutti?\n", "0 Karsten: Äh, Mutti?\n  ? Hast Du mal 'ne Mark?\n  Mutter: Nee.\n  ?> Schon gut.\n"],
  );
  fine("Gespräche", talk);
  const first = talk.compiled.dialogs.blocks[0];
  const base = talk.room.dialogs[0].segments.length;
  expect("Nachfrage an vorhandener Auswahl", first?.next[1]?.join() === `2,3,4,${base}` && first.segments[0].kind === 0x1ff0 && first.segments[0].flag === "essen-gefragt" && first.segments[0].days?.join() === "1" && first.segments.at(-1).next.join() === `2,3,4,${base}`);
  const second = talk.compiled.dialogs.blocks[3];
  const base3 = talk.room.dialogs[3].segments.length;
  expect("neue Auswahl", second?.next[0]?.join() === `${base3},${base3 + 2}` && second.segments[2].next.join() === "1" && second.segments[1].next.join() === `${base3},${base3 + 2}`);
  const page = talk.compiled.texts[0];
  expect("geänderte Seite im Gespräch", talk.compiled.texts.length === 1 && page.dialog === 0 && page.segment === 5 && page.page === 1 && page.text === "Junge, es ist Mittag.");

  const scene = run(KITCHEN, [null, "[Szene probe / Tag 4]\nKarsten: Hallo?\n? Ja.\nMutter: Gut.\n? Nein.\n! probe-nein\n--\nKarsten: Tschüß."]);
  const segments = scene.compiled.dialogs.scenes.probe?.segments ?? [];
  fine("Szene", scene);
  expect("Zweige der Szene", segments[0]?.next.join() === "1,3" && segments[2].next.join() === "4" && segments[3].next.join() === "4" && segments[3].flag === "probe-nein");

  const pool = run("global", ["= Das nutzt nichts.", "= Das nutzt nichts.\n- Das bringt's nicht."]);
  fine("Pool", pool);
  expect("Pool am Standardsatz", pool.compiled.replies[0]?.original.source === "global" && pool.compiled.replies[0].global === pool.compiled.replies[0].original.index);
  const game = run(GAME, ["= Werkzeugkasten", "= Werkzeugkiste"], ["= Kühlschrank", "= Eisschrank"]);
  fine("Tabellen", game);
  expect("Tabelle und Name", game.compiled.tables[0]?.path.join() === "items,0,name" && game.compiled.tables[0].text === "Werkzeugkiste" && game.compiled.names["Kühlschrank"] === "Eisschrank");

  turnedDown("gelöschte Seite", KITCHEN, ["= (Kleiner Scherz!)\n", ""]);
  turnedDown("gelöschter Block", KITCHEN, ["[Herd / Nimm]", "[Herd / Öffne]"]);
  turnedDown("gelöschte Gesprächszeile", KITCHEN, [" 8 Karsten: Hey, hör mal...\n", ""]);
  turnedDown("neue Seite in einer Zeile des Originals", KITCHEN, [" 8 Karsten: Hey, hör mal...\n", " 8 Karsten: Hey, hör mal...\n   + Echt jetzt.\n"]);
  turnedDown("unbekanntes Ding", KITCHEN, [null, "[Toaster / Benutze]\n- Na gut."]);
  turnedDown("typografisches Zeichen", KITCHEN, ["= Der bleibt zu!", "= „Der bleibt zu!“"]);
  turnedDown("zu lange Seite", KITCHEN, ["= Der bleibt zu!", `= ${"Erbsensuppe ".repeat(12)}`]);
  turnedDown("fünfte Antwort", KITCHEN, [" 4 ? Guter Spruch für dein Alter, Mutti!\n", " 4 ? Guter Spruch für dein Alter, Mutti!\n ? Eins?\n Mutter: Ja.\n ? Zwei?\n Mutter: Ja.\n"]);
  turnedDown("neue Auswahl ohne ?>", KITCHEN, ["0 Karsten: Äh, Mutti?\n", "0 Karsten: Äh, Mutti?\n ? Hast Du mal 'ne Mark?\n Mutter: Nee.\n"]);
  turnedDown("unbekannter Sprecher", KITCHEN, [null, "[Szene probe]\nVater: Hallo."]);
  turnedDown("gelöschte Tabellenzeile", GAME, ["= Werkzeugkasten\n", ""]);

  const frame = (source) => {
    const report = new Report();
    return { compiled: compileFrame(source, originals, report), report };
  };
  const BOARD = "[Epilog Karl]\n- Karl sitzt im Kiosk.\n";
  const TASK = "[Aufgabe probe / Tag 2]\n- Eine Notiz.\n? Ein Hinweis.\n";
  const framed = frame(`${BOARD}[Epilog Karl / wenn es ist Abend]\n- Karl schließt ab.\n${TASK}`);
  fine("Rahmen", framed);
  expect("Fassungen einer Tafel", framed.compiled.epilogue[0]?.versions.map((version) => version.when ?? "").join() === "es ist Abend," && framed.report.conditions.length === 1);
  expect("Aufgabe", framed.compiled.tasks[0]?.day === 2 && framed.compiled.tasks[0].hints.length === 1 && framed.compiled.tasks[0].note === "Eine Notiz.");
  const frameDown = (label, source) => expect(`${label} wird abgelehnt`, frame(source).report.errors.length > 0);
  frameDown("Tafel nur mit Bedingung", "[Epilog Karl / wenn es ist Abend]\n- Karl schließt ab.");
  frameDown("zwei Hinweise", TASK + "? Noch einer.\n");
  frameDown("Aufgabe doppelt", TASK + TASK);
  frameDown("Aufgabe ohne Tag", TASK.replace(" / Tag 2", ""));
  frameDown("Aufgaben gegen die Reihenfolge", TASK + TASK.replace("probe / Tag 2", "frueher / Tag 1"));
  return failures;
}

const command = process.argv[2];
const originals = await loadOriginals();
const report = new Report();

if (command === "export") {
  await mkdir(DIRS.texts, { recursive: true });
  const made = [];
  for (const room of originals.files.values()) {
    const path = `${DIRS.texts}${room.file}.txt`;
    if ((await read(path)) !== null) continue;
    await writeFile(path, freshFile(room, originals));
    made.push(`${room.file}.txt`);
  }
  await writeFile(DIRS.texts + OVERVIEW, overview(originals));
  console.log(made.length ? `angelegt: ${made.join(", ")}` : "Alle Dateien sind da; vorhandene bleiben, wie sie sind.");
} else if (["build", "check", "changes"].includes(command)) {
  const write = command === "build";
  const { files, changes, count } = await compileAll(originals, report);
  if (command === "check") {
    if ((await read(DIRS.texts + OVERVIEW)) !== overview(originals)) report.error(OVERVIEW, "ist nicht aktuell (npm run texts:export)");
    const strings = await originalStrings();
    const fixes = JSON.parse(await readFile(DIRS.extras + "fixes.json", "utf8"));
    for (const piece of Object.keys(fixes)) if (!strings.some((text) => text.includes(piece))) report.error("extras/fixes.json", `„${piece}“ steht in keinem Originaltext`);
    // The boards "Damals – heute" are unlocked by pieces of original text: each has to stand on one page, as the game says it.
    const flatStrings = strings.map((text) => text.replace(/\s+/g, " "));
    const context = JSON.parse(await readFile(DIRS.extras + "context.json", "utf8"));
    for (const board of context.boards) {
      // The title stands in the game's font, the running text in the page's.
      const missing = [...new Set(board.title)].filter((char) => !(char in originals.font.glyphs));
      if (missing.length) report.error("extras/context.json", `Titel der Tafel ${board.id}: Zeichen fehlen in der Schrift des Spiels: ${missing.join(" ")}`);
      if (!board.triggers.length) report.error("extras/context.json", `Die Tafel ${board.id} hat keinen Auslöser`);
      for (const piece of board.triggers) if (!flatStrings.some((text) => text.includes(piece))) report.error("extras/context.json", `„${piece}“ (Tafel ${board.id}) steht in keinem Originaltext`);
      if (board.approved && [board.then, board.now, board.source].some((text) => !text || /\[[^\]]*\]/.test(text))) report.error("extras/context.json", `Die Tafel ${board.id} ist freigegeben, hat aber leere Teile oder Platzhalter`);
      for (const link of board.links ?? []) if (!link.title || !/^https:\/\/\S+$/.test(link.url ?? "")) report.error("extras/context.json", `Die Tafel ${board.id} hat einen Link ohne Titel oder ohne https-Adresse`);
      for (const event of board.events ?? []) if (!Number.isInteger(event.year) || !event.text) report.error("extras/context.json", `Die Tafel ${board.id} hat ein Ereignis ohne Jahr oder ohne Text`);
      if (!board.then !== !board.now || ((board.then || board.now) && !board.source)) report.error("extras/context.json", `Die Tafel ${board.id} braucht „Damals“, „Heute“ und eine Quelle zusammen`);
    }
    // A term of the glossary is a word of the game: each trigger stands in an original text.
    for (const term of context.glossary) {
      if (!term.triggers?.length) report.error("extras/context.json", `Der Begriff „${term.term}“ hat keinen Auslöser`);
      for (const piece of term.triggers ?? []) if (!flatStrings.some((text) => text.includes(piece))) report.error("extras/context.json", `„${piece}“ (Begriff ${term.term}) steht in keinem Originaltext`);
      if (term.approved && (!term.text || /\[[^\]]*\]/.test(term.text))) report.error("extras/context.json", `Der Begriff „${term.term}“ ist freigegeben, hat aber keinen Text oder Platzhalter`);
    }
    selfTest(originals).forEach((failure) => report.error("tools/texts.mjs", failure));
  }
  // Before the approval the sources are ahead of what is built: a note, and an error only where the built state is asked for.
  const built = process.argv.includes("--gebaut");
  const stale = command !== "changes" && !report.errors.length ? await settle(files, write) : [];
  if (built) stale.forEach((problem) => report.error("public/assets/plus", `${problem} (npm run texts:build)`));
  report.errors.forEach((line) => console.error(`Fehler   ${line}`));
  if (report.errors.length) {
    console.error(`${report.errors.length} Fehler${write ? ", nichts geschrieben" : ""}`);
    process.exit(1);
  }
  if (command === "changes") {
    changes.forEach((line) => console.log(line));
    const places = Map.groupBy(report.conditions, ({ when }) => when);
    for (const when of [...places.keys()].sort()) console.log(`Bedingung „${when}“: ${places.get(when).map(({ at }) => at).join(", ")}`);
  }
  if (stale.length && !built) console.log(`Hinweis  public/assets/plus ist nicht auf dem Stand der Quellen (${stale.length} Dateien); bauen mit npm run texts:build`);
  console.log(`${write ? "geschrieben" : "in Ordnung"}: ${changes.length} Texte des Originals geändert, ${count.stages} Stellen mit neuen Stufen, ${count.questions} neue Antworten in Gesprächen, ${count.scenes} Szenen, ${count.boards} Tafeln im Epilog, ${count.tasks} Aufgaben im Notizbuch`);
} else {
  console.error("Aufruf: node tools/texts.mjs export | build | check [--gebaut] | changes");
  process.exit(1);
}
