// The texts of the game as files to read and to write in (tools/texte/README.md).
// A file per room holds every text of the original at its place; what an
// author changes there, or adds below, is found by comparing with the extracted
// data and compiled into public/assets/plus/. The extracted data stays as it is.
// The command line is tools/texts.mjs.
import { readFile, readdir } from "node:fs/promises";

export const ROOT = new URL("..", import.meta.url).pathname;
const LOGIC = ROOT + "public/assets/extracted/logic/";
export const DIRS = { texts: ROOT + "tools/texte/", out: ROOT + "public/assets/plus/", extras: ROOT + "public/assets/extras/" };
export const GLOBAL = "global";
export const GAME = "spiel";
export const OVERVIEW = "UEBERSICHT.md";
const SPEAKER_NAMES = DIRS.texts + "sprecher.json";

/** The formal rules (tools/docs/remake/SPIELPLUS.md, "Formale Regeln"). */
export const LIMITS = { line: 36, lineMax: 40, lines: 3, options: 4, pixels: 312, optionPixels: 310 };
const KARSTEN = 1;
const SPEAKER_MASK = 0xf;
/** Header word of an option that is gone once picked (src/engine/dialog.ts). */
const ONCE_ONLY = 0x1ff0;
export const MODES = ["escalate", "cycle", "random"];
const DAYS = [1, 5];

/** Verbs an author may name. `reply`: the hotspot's place for an answer of its own. */
const VERBS = [
  { name: "Betrachte", key: "look", id: 1, reply: 2 },
  { name: "Benutze", key: "use", id: 4, reply: 1 },
  { name: "Nimm", key: "take", id: 12, reply: 4 },
  { name: "Sprich mit", key: "talk", id: 2, reply: 3 },
  { name: "Öffne", key: "open", id: 7 },
  { name: "Schließe", key: "close", id: 8 },
  { name: "Gehe durch", key: "walkThrough", id: 10 },
  { name: "Drücke", key: "press", id: 11 },
  { name: "Gehe zu", key: "walkTo", id: 13 },
  { name: "Klingle bei", key: "ring", id: 14 },
];
/** Verbs with a thing from the inventory: "Gib Bohrmaschine", "Benutze Schlüssel". */
const ITEM_VERBS = [
  { name: "Gib", key: "give", id: 9 },
  { name: "Benutze", key: "useWith", id: 5 },
];
/** The verbs a file lists for every thing, gaps included. */
const LISTED = VERBS.filter((verb) => verb.reply);
/** Hotspot classes that are ways out; they count as no gap (tools/docs/remake/SPIELPLUS.md, "Dinge und Gegenstände"). */
const EXIT_CLASSES = [1, 3];

/** The texts outside the rooms, by where they stand in game.json. A `*` stands for every entry. */
const TABLES = [
  { head: "Verben", path: ["verbs", "*"] },
  { head: "Gegenstände", path: ["items", "*", "name"] },
  { head: "Einsetzbare Wörter", path: ["textArguments", "*"] },
  { head: "Anrufer", path: ["phoneCallers", "*"] },
  { head: "Startmenü", path: ["intro", "menu", "*"] },
  { head: "Intro", path: ["intro", "pages", "*", "*"] },
  { head: "Optionsmenü Titel", path: ["menu", "title"] },
  { head: "Optionsmenü", path: ["menu", "items", "*", "choices", "*"] },
  { head: "Rückfragen", path: ["menu", "questions", "*", "*"] },
  { head: "Abspann", path: ["credits", "lines", "*"] },
];
const NAMES_HEAD = "Namen";

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const pad = (n) => String(n).padStart(2, "0");
const flat = (text) => text.replace(/\s+/g, " ").trim();
const slug = (name) =>
  name.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** A line break inside a table text is written out, so that a line of the file stays a text. */
const encode = (text) => text.replace(/\n/g, "\\n");
const decode = (text) => text.replace(/\\n/g, "\n");

/** The pages of a text stream as the player reads them; a text argument (`0x02 n`) shows as {n}. */
export function pagesOf(stream) {
  const pages = [];
  let text = "";
  for (const token of stream ?? []) {
    if ("text" in token) text += token.text;
    else if (token.op === 2) text += `{${token.arg}}`;
    else if (token.page) {
      if (text.trim()) pages.push(text);
      text = "";
    }
  }
  return text.trim() ? [...pages, text] : pages;
}

const speakerOf = (segment) => segment.kind & SPEAKER_MASK;
const isOption = (segment) => speakerOf(segment) === 0;
/** A block only Karsten speaks, one segment after the other: what a handler says about a thing. */
const isMonologue = (block) => block.segments.every((s, i) => s.kind === KARSTEN && s.next.every((n) => n === i + 1));
/** The pages of a whole block with the place of each. */
const blockPages = (block) => block.segments.flatMap((s, segment) => pagesOf(s.stream).map((text, page) => ({ text, segment, page })));

/** Labels that tell apart things of the same name: "Schrank#64". */
function labels(entries, nameOf, idOf) {
  const count = new Map();
  for (const entry of entries) count.set(nameOf(entry), (count.get(nameOf(entry)) ?? 0) + 1);
  return new Map(entries.map((entry) => [count.get(nameOf(entry)) > 1 ? `${nameOf(entry)}#${idOf(entry)}` : nameOf(entry), entry]));
}

/** Every string a table path leads to, with its full path. */
function tableEntries(value, path, at = []) {
  if (!path.length) return typeof value === "string" ? [{ path: at, text: value }] : [];
  const [step, ...rest] = path;
  if (step !== "*") return value?.[step] === undefined ? [] : tableEntries(value[step], rest, [...at, step]);
  return Object.entries(value ?? {}).flatMap(([key, entry]) => tableEntries(entry, rest, [...at, Array.isArray(value) ? Number(key) : key]));
}

/**
 * Everything the original says. Rooms that say the same (the paths of the
 * wood) are twins and share one file.
 */
export async function loadOriginals() {
  const [table, shared, tables, font, named] = await Promise.all([
    json(LOGIC + "rooms.json"),
    json(LOGIC + "dialog.json"),
    json(LOGIC + "game.json"),
    json(ROOT + "public/assets/extracted/images/font.json"),
    json(SPEAKER_NAMES).catch(() => ({})),
  ]);
  const items = labels(tables.items.filter((item) => item.name), (item) => item.name, (item) => item.id);
  const originals = { rooms: [], items, font };
  const twins = new Map();
  const seen = new Set();
  const names = new Set();
  for (const entry of [...table].sort((a, b) => a.chunk - b.chunk)) {
    const key = `room-${pad(entry.chunk)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const logic = await json(`${LOGIC}${key}.json`);
    for (const hotspot of logic.hotspots) [hotspot.name, hotspot.label].forEach((name) => name && names.add(name));
    const name = entry.name || "Labyrinth";
    const file = `${pad(entry.chunk)}-${slug(name)}`;
    const figures = entry.objects.map((id, i) => ({ kind: i + 2, name: named[file]?.[i + 2] ?? logic.hotspots.find((h) => h.id === id)?.name ?? "Figur" }));
    const speakers = new Map([["Karsten", KARSTEN], ...[...labels(figures, (f) => f.name, (f) => f.kind)].map(([label, f]) => [label.replace(/^Figur$/, `Figur#${f.kind}`), f.kind])]);
    // Voices without a figure of their own (the crowd of the finale) speak in the dialogs only: new lines may use them too.
    for (const kind of new Set(logic.dialogs.flatMap((dialog) => (dialog?.segments ?? []).map(speakerOf)))) if (kind > KARSTEN && ![...speakers.values()].includes(kind)) speakers.set(`Figur#${kind}`, kind);
    const room = {
      key,
      file,
      name,
      hotspots: labels(logic.hotspots.filter((h) => h.name), (h) => h.name, (h) => h.id),
      dialogs: logic.dialogs,
      speakers,
      handlers: entry.handlers,
    };
    const said = sections(room, originals).map(({ lines }) => lines.join("\n")).join("\n");
    const first = twins.get(said) ?? room;
    twins.set(said, first);
    (first.twins ??= []).push(room);
    room.file = first.file;
    if (first === room) originals.rooms.push(room);
  }
  const lone = (key, more) => {
    const room = { key, file: key, hotspots: new Map(), dialogs: [], speakers: new Map([["Karsten", KARSTEN]]), handlers: [], ...more };
    return (room.twins = [room]), room;
  };
  originals.global = lone(GLOBAL, { name: "Standardsätze und Gegenstände", dialogs: shared.global, itemTexts: shared.items });
  originals.game = lone(GAME, {
    name: "Texte außerhalb der Räume",
    tables: TABLES.map(({ head, path }) => ({ head, entries: tableEntries(tables, path) })),
    names: [...names].sort((a, b) => a.localeCompare(b, "de")),
  });
  originals.files = new Map([...originals.rooms, originals.global, originals.game].map((room) => [room.file, room]));
  return originals;
}

/** Every string of the extracted game logic, for keys that must be original text. */
export async function originalStrings() {
  const strings = [];
  const walk = (value) => {
    if (typeof value === "string") strings.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  for (const file of (await readdir(LOGIC)).filter((name) => name.endsWith(".json"))) walk(await json(LOGIC + file));
  return strings;
}

// ---- the original as a file --------------------------------------------------

const speakerLabel = (room, kind) => [...room.speakers].find(([, k]) => k === kind)?.[0] ?? `Figur#${kind}`;
const originalLines = (pages) => pages.map(({ text }) => `= ${flat(text)}`);

function conversation(room, block) {
  const lines = [];
  const width = String(block.segments.length - 1).length;
  block.segments.forEach((segment, i) => {
    const [first = "", ...more] = pagesOf(segment.stream).map(flat);
    const who = isOption(segment) ? "?" : `${speakerLabel(room, speakerOf(segment))}:`;
    lines.push(`${String(i).padStart(width)} ${who} ${first}`.trimEnd(), ...more.map((page) => `${" ".repeat(width)} + ${page}`));
    const next = segment.next;
    const choice = next.length > 1 || (next.length === 1 && isOption(block.segments[next[0]] ?? { kind: KARSTEN }) && !isOption(segment));
    const note = [
      choice ? `Auswahl ${next.join(", ")}` : next.length === 0 ? "Ende" : next[0] !== i + 1 ? `weiter bei ${next[0]}` : "",
      segment.kind === ONCE_ONLY ? "einmalig" : "",
    ].filter(Boolean);
    if (note.length) lines.push(`${" ".repeat(width)} # ${note.join(", ")}`);
  });
  return lines;
}

/**
 * What a room says as titled sections of blocks; a block is its head line
 * and the lines below. The same list tells which blocks a file must have.
 */
function sections(room, originals) {
  const found = [];
  const section = (title, blocks) => blocks.length && found.push({ title, lines: blocks.flatMap((lines) => ["", ...lines]), heads: blocks.map((lines) => lines[0]) });
  const handled = (hotspot, verb) => room.handlers.some((h) => h.target === hotspot.id && (h.verb === verb.id || (verb.key === "take" && h.verb === 3)));
  const blocks = room.dialogs.map((block, n) => ({ block, n })).filter(({ block }) => block);
  const talks = (head) => blocks.filter(({ block }) => !isMonologue(block)).map(({ block, n }) => [`[${head} ${n}]`, ...conversation(room, block)]);
  const lone = (head) => blocks.filter(({ block }) => isMonologue(block)).map(({ block, n }) => [`[${head} ${n}]`, ...originalLines(blockPages(block))]);

  if (room.key === GAME) {
    for (const { head, entries } of room.tables) section(head, [[`[${head}]`, ...entries.map(({ text }) => `= ${encode(text)}`.trimEnd())]]);
    section("Namen von Dingen, Figuren und Wegen", [[`[${NAMES_HEAD}]`, ...room.names.map((name) => `= ${name}`)]]);
    return found;
  }
  if (room.key === GLOBAL) {
    section("Standardsätze", [...lone("Standard"), ...talks("Standard")]);
    section("Gegenstände", [...originals.items].map(([label, item]) => {
      const block = room.itemTexts[item.id - 1];
      return [`[Gegenstand ${label} / Betrachte]`, ...(block ? originalLines(blockPages(block)) : ["# kein Text"])];
    }));
    return found;
  }
  section("Dinge", [...room.hotspots].flatMap(([label, hotspot]) =>
    LISTED.flatMap((verb) => {
      const pages = pagesOf(hotspot.replies[verb.reply]);
      if (!pages.length && EXIT_CLASSES.includes(hotspot.class)) return [];
      return [[
        `[${label} / ${verb.name}]`,
        ...(pages.length ? pages.map((page) => `= ${flat(page)}`) : ["# kein eigener Text"]),
        ...(handled(hotspot, verb) ? ["# Der Raum hat hierfür einen eigenen Ablauf; was Karsten sagt, steht dann unter Einzeltexte oder Gespräche."] : []),
      ]];
    }),
  ));
  section("Einzeltexte", lone("Text"));
  section("Gespräche", talks("Gespräch"));
  return found;
}

/** The file of a room as it is before anyone writes in it. */
export function freshFile(room, originals) {
  return [
    `# ${room.name} (${room.twins.map((twin) => twin.key).join(", ")})`,
    "# Alle Texte des Originals an ihrem Platz. Ändern: Zeile überschreiben. Ergänzen: darunter schreiben.",
    "# Anleitung: tools/texte/README.md",
    ...(room.dialogs.length ? [`# Sprecher: ${[...room.speakers.keys()].join(", ")}`] : []),
    ...sections(room, originals).flatMap(({ title, lines }) => ["", `## ${title}`, ...lines]),
    "",
  ].join("\n");
}

/** Counts per room for the overview: things, gaps per verb, points of choice. */
export function overview(originals) {
  const rows = originals.rooms.map((room) => {
    const things = [...room.hotspots.values()].filter((h) => !EXIT_CLASSES.includes(h.class));
    const gaps = LISTED.map((verb) => things.filter((h) => !pagesOf(h.replies[verb.reply]).length).length);
    const blocks = room.dialogs.filter(Boolean);
    const choices = blocks.reduce((sum, block) => sum + new Set(block.segments.filter((s) => s.next.length > 1).map((s) => s.next.join())).size, 0);
    return `| [${room.name}](${room.file}.txt) | ${things.length} | ${gaps.join(" | ")} | ${blocks.filter(isMonologue).length} | ${blocks.filter((b) => !isMonologue(b)).length} | ${choices} |`;
  });
  return [
    "# Texte des Originals: Übersicht",
    "",
    "Erzeugt von `npm run texts:export`, gezählt im Original. Dinge zählen ohne Ausgänge; eine Lücke ist ein Ding ohne eigenen Text für das Verb.",
    "",
    `| Raum | Dinge | ${LISTED.map((verb) => `Lücken ${verb.name}`).join(" | ")} | Einzeltexte | Gespräche | Auswahlpunkte |`,
    `| --- | ${"--- | ".repeat(LISTED.length + 4)}`.trim(),
    ...rows,
    "",
    `Dazu [Standardsätze und Gegenstände](${GLOBAL}.txt) und die [Texte außerhalb der Räume](${GAME}.txt).`,
    "",
  ].join("\n");
}

// ---- reading a file ----------------------------------------------------------

/** Collects what is wrong with the files instead of stopping at the first. */
export class Report {
  errors = [];
  /** Every condition in words with the place it stands at, so that one condition keeps one wording. */
  conditions = [];
  error(at, message) {
    this.errors.push(`${at}: ${message}`);
    return null;
  }
}

const MARKS = /^(--|=|-|\+|~|\?>|\?|!)(?:\s+(.*))?$/;
/** A line of the original in a conversation: its number, then "?" or "Name:" and the text. */
const NUMBERED = /^(\d+) (\?|[^:]+:)(?: (.*))?$/;

/** A file as blocks: `[field / field]`, then lines with a mark (= - + ~ ? ?> ! --), a number, or `Name: text`. */
export function parse(source, file, report) {
  const blocks = [];
  let block = null;
  source.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const at = `${file}:${i + 1}`;
    if (!line || line.startsWith("#")) return;
    if (line.startsWith("[")) {
      if (!line.endsWith("]")) return report.error(at, "Die Kopfzeile endet nicht mit ]");
      block = { at, fields: line.slice(1, -1).split(" / ").map((field) => field.trim()), lines: [] };
      return blocks.push(block);
    }
    if (!block) return report.error(at, "Text vor der ersten Kopfzeile [ … ]");
    const marked = MARKS.exec(line);
    block.lines.push(marked ? { at, mark: marked[1], text: marked[2] ?? "" } : { at, mark: ":", text: line });
  });
  return blocks;
}

/** Breaks a page into lines of even length; null and an error if it cannot be done within the rules. */
export function fit(text, at, { font, report }, { option = false } = {}) {
  const clean = flat(text);
  if (!clean) return report.error(at, "leerer Text");
  const missing = [...new Set(clean)].filter((ch) => !font.glyphs[ch]);
  if (missing.length) return report.error(at, `Zeichen fehlen in der Schrift des Spiels: ${missing.join(" ")}`);
  const pixels = (line) => [...line].reduce((sum, ch) => sum + font.glyphs[ch].w + font.spacing, line ? -font.spacing : 0);
  if (option) {
    if (clean.length > LIMITS.lineMax || pixels(clean) > LIMITS.optionPixels) return report.error(at, `Eine Antwort zur Auswahl hat eine Zeile mit höchstens ${LIMITS.lineMax} Zeichen (hier ${clean.length})`);
    return clean;
  }
  const words = clean.split(" ");
  // Every way to cut the words into n lines; n is small, so are the pages.
  const cuts = (from, n) => (n === 1 ? [[words.slice(from).join(" ")]] : words.slice(from + 1).flatMap((_, k) => cuts(from + k + 1, n - 1).map((rest) => [words.slice(from, from + k + 1).join(" "), ...rest])));
  const longest = (lines) => Math.max(...lines.map((line) => line.length));
  const spread = (lines) => longest(lines) - Math.min(...lines.map((line) => line.length));
  for (const limit of [LIMITS.line, LIMITS.lineMax]) {
    for (let n = 1; n <= Math.min(LIMITS.lines, words.length); n++) {
      const best = cuts(0, n).filter((lines) => longest(lines) <= limit && lines.every((line) => pixels(line) <= LIMITS.pixels)).sort((a, b) => longest(a) - longest(b) || spread(a) - spread(b))[0];
      if (best) return best.join("\n");
    }
  }
  return report.error(at, `Die Seite passt nicht in ${LIMITS.lines} Zeilen zu ${LIMITS.lineMax} Zeichen (${clean.length} Zeichen). Kürzen oder mit + auf zwei Seiten verteilen.`);
}

/** "Mutter: Text" as speaker and text, if the room knows the speaker. */
function speech(text, room) {
  const colon = text.indexOf(": ");
  const kind = colon > 0 ? room.speakers.get(text.slice(0, colon)) : undefined;
  return kind === undefined ? null : { kind, text: text.slice(colon + 2) };
}

const streamOf = (pages) => pages.flatMap((text) => [{ text }, { page: true }]);

/** Conditions of a head line or a `~` line: mode, perDay, "Tag 3" or "Tag 3-4", "wenn …". */
function conditions(fields, at, report, { modes = false } = {}) {
  const found = { mode: null, perDay: false, days: null, when: null };
  for (const field of fields) {
    const days = /^Tag ([1-9])(?:-([1-9]))?$/.exec(field);
    if (modes && MODES.includes(field)) found.mode = field;
    else if (modes && field === "perDay") found.perDay = true;
    else if (days) {
      const [from, to] = [Number(days[1]), Number(days[2] ?? days[1])];
      if (from < DAYS[0] || to > DAYS[1] || from > to) report.error(at, `Tage gibt es von ${DAYS[0]} bis ${DAYS[1]}: „${field}“`);
      else found.days = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    } else if (field.startsWith("wenn ")) report.conditions.push({ at, when: (found.when = field.slice(5).trim()) });
    else report.error(at, `unbekannte Angabe „${field}“${modes ? ` (möglich: ${MODES.join(", ")}, perDay, Tag n, wenn …)` : " (möglich: Tag n, wenn …)"}`);
  }
  return found;
}
const limits = ({ days, when }) => ({ ...(days ? { days } : {}), ...(when ? { when } : {}) });

/**
 * A line at a place of the original. Reads it the same: nothing. Reads it
 * otherwise: a replacement of that page, noted in `ctx.changes`.
 */
function compare(line, where, original, ctx, { option = false } = {}) {
  if (flat(line.text) === flat(original)) return;
  const holes = (text) => (text.match(/\{\d+\}/g) ?? []).join();
  if (holes(line.text) !== holes(original)) return ctx.report.error(line.at, `Die eingesetzten Wörter des Originals (${holes(original)}) müssen bleiben`);
  const text = fit(line.text, line.at, ctx, { option });
  if (text) ctx.changes.push({ ...where, original, text });
}

/**
 * Lines of speech as items: { say } and, where `choices` are allowed,
 * { choice: [{ text, flag, body }] }. `--` ends a choice.
 */
function scriptItems(lines, room, ctx, { choices = false, defaultKarsten = false } = {}) {
  const top = [];
  let list = top;
  let branch = null;
  const last = () => list.at(-1);
  for (const { at, mark, text } of lines) {
    if (mark === ":" || (mark === "+" && speech(text, room))) {
      const said = speech(text, room);
      if (!said) ctx.report.error(at, `Zeile ohne Zeichen und ohne bekannten Sprecher. Sprecher hier: ${[...room.speakers.keys()].join(", ")}`);
      else list.push({ say: { kind: said.kind, pages: [fit(said.text, at, ctx)], at } });
    } else if (mark === "+") {
      if (last()?.say) last().say.pages.push(fit(text, at, ctx));
      else ctx.report.error(at, "+ setzt eine Zeile fort; davor steht keine");
    } else if (mark === "!") {
      const target = last()?.say ?? branch;
      if (!target || !/^[a-z0-9-]+$/.test(text)) ctx.report.error(at, "! setzt einen Merker (Kleinbuchstaben, Ziffern, Bindestrich) an der Zeile davor");
      else target.flag = text;
    } else if (mark === "?" && choices) {
      if (!branch) top.push({ choice: [], at });
      branch = { text: fit(text, at, ctx, { option: true }), body: [], at };
      top.at(-1).choice.push(branch);
      list = branch.body;
    } else if (mark === "--" && choices && branch) {
      list = top;
      branch = null;
    } else if (mark === "-" && defaultKarsten) {
      const said = speech(text, room) ?? { kind: KARSTEN, text };
      list.push({ say: { kind: said.kind, pages: [fit(said.text, at, ctx)], at } });
    } else ctx.report.error(at, `Die Zeile „${mark} ${text}“ gehört hier nicht hin`);
  }
  return top;
}

/**
 * Turns items into segments numbered from `base`. `setNext` writes a list of
 * followers, also for segments of the original (numbers below `base`).
 * Returns the segments that are last, for the caller to lead on.
 */
function build(items, segments, base, tails, setNext, ctx) {
  const add = (kind, pages, flag) => {
    segments.push({ kind, next: [], stream: streamOf(pages), ...(flag ? { flag } : {}) });
    return base + segments.length - 1;
  };
  for (const item of items) {
    if (item.say) {
      const index = add(item.say.kind, item.say.pages, item.say.flag);
      tails.forEach((tail) => setNext(tail, [index]));
      tails = [index];
    } else {
      if (!tails.length) ctx.report.error(item.at, "Vor einer Auswahl muß jemand etwas sagen");
      if (item.choice.length < 2) ctx.report.error(item.at, "Eine Auswahl braucht mindestens zwei Antworten");
      if (item.choice.length > LIMITS.options) ctx.report.error(item.at, `Eine Auswahl faßt höchstens ${LIMITS.options} Antworten`);
      const before = tails;
      const options = [];
      tails = [];
      for (const option of item.choice) {
        const index = add(0, [option.text], option.flag);
        options.push(index);
        tails.push(...build(option.body, segments, base, [index], setNext, ctx));
      }
      before.forEach((tail) => setNext(tail, options));
    }
  }
  return tails;
}

/** A stage of a variant list as a dialog block of its own. */
function stage(lines, room, ctx) {
  const segments = [];
  build(scriptItems(lines, room, ctx, { defaultKarsten: true }), segments, 0, [], (i, next) => (segments[i].next = next), ctx);
  return { segments };
}

/** Splits lines at every line whose mark starts a new part. */
function parts(lines, starts) {
  const found = [];
  for (const line of lines) {
    if (starts.includes(line.mark) || !found.length) found.push([line]);
    else found.at(-1).push(line);
  }
  return found;
}

/**
 * A block of a text with stages: the lines of the original (`=`, at the
 * places `pages`), then new stages. Only the block without day and condition
 * holds the original; further ones for the same place hold stages only.
 */
function variants(block, room, ctx, { entry, fields, pages, source }) {
  const found = conditions(block.fields.slice(fields), block.at, ctx.report, { modes: true });
  const lead = block.lines.findIndex((line) => line.mark !== "=");
  const kept = block.lines.slice(0, lead < 0 ? block.lines.length : lead);
  const rest = block.lines.slice(kept.length);
  const base = !found.days && !found.when && pages;
  if (rest.some((line) => line.mark === "=")) ctx.report.error(block.at, "Die =-Zeilen des Originals stehen vor den neuen Texten");
  if (base && kept.length !== pages.length) ctx.report.error(block.at, `Das Original hat hier ${pages.length} Seite(n), je Seite eine =-Zeile; im Block stehen ${kept.length}. Mehr Text kommt als neue Stufe mit - darunter.`);
  else if (base) kept.forEach((line, i) => compare(line, pages[i].where, pages[i].text, ctx));
  else if (kept.length) ctx.report.error(kept[0].at, "=-Zeilen gibt es nur im Block des Originals, ohne Tag und Bedingung");
  if (rest.length && rest[0].mark !== "-") ctx.report.error(rest[0].at, "Eine neue Stufe beginnt mit -");
  const stages = parts(rest, ["-"]).map((lines) => stage(lines, room, ctx));
  if (!stages.length) {
    if (!base) ctx.report.error(block.at, "Der Block hat keinen neuen Text (- …)");
    return null;
  }
  return { ...entry, mode: found.mode ?? "escalate", perDay: found.perDay, ...limits(found), original: base && pages.length ? source : { source: "none" }, stages };
}

/** A conversation of the original: its numbered lines, and questions written below them. */
function talk(block, room, n, where, ctx) {
  const segments = room.dialogs[n].segments;
  const asked = [];
  let at = -1;
  let page = 0;
  let question = null;
  for (const line of block.lines) {
    const numbered = line.mark === ":" ? NUMBERED.exec(line.text) : null;
    if (numbered) {
      const [, number, who, text = ""] = numbered;
      const segment = segments[Number(number)];
      if (Number(number) !== at + 1 || !segment) {
        ctx.report.error(line.at, `Hier steht Zeile ${at + 1} des Originals; die Zeilen des Originals bleiben vollzählig und in ihrer Reihenfolge`);
        return [];
      }
      at += 1;
      page = 0;
      question = null;
      const label = isOption(segment) ? "?" : `${speakerLabel(room, speakerOf(segment))}:`;
      if (who !== label) ctx.report.error(line.at, `Diese Zeile spricht im Original „${label}“`);
      const pages = pagesOf(segment.stream);
      if (pages.length) compare({ ...line, text }, { ...where, segment: at, page: 0 }, pages[0], ctx, { option: isOption(segment) });
      else if (text) ctx.report.error(line.at, "Diese Zeile hat im Original keinen Text");
    } else if (line.mark === "+" && !question && at >= 0) {
      const pages = pagesOf(segments[at].stream);
      page += 1;
      if (page >= pages.length) ctx.report.error(line.at, `Zeile ${at} hat im Original ${pages.length} Seite(n). Neue Seiten gehören in eine Nachfrage (? …).`);
      else compare(line, { ...where, segment: at, page }, pages[page], ctx);
    } else if (["?", "?>"].includes(line.mark)) {
      if (at < 0) {
        ctx.report.error(line.at, "Eine Nachfrage steht unter der Zeile des Originals, an der sie hängt");
        continue;
      }
      if (page + 1 < pagesOf(segments[at].stream).length) ctx.report.error(line.at, `Davor fehlen Seiten von Zeile ${at} des Originals`);
      question = { block: n, index: at, head: line, body: [] };
      asked.push(question);
    } else if (question) question.body.push(line);
    else ctx.report.error(line.at, `Die Zeile „${line.text}“ gehört hier nicht hin (Zeilen des Originals tragen ihre Nummer)`);
  }
  if (at + 1 < segments.length) ctx.report.error(block.at, `Das Original hat ${segments.length} Zeilen (0 bis ${segments.length - 1}); ab Zeile ${at + 1} fehlen sie`);
  return asked;
}

/** Questions added to conversations, gathered per point of choice, as what changes in each block. */
function followUps(asked, room, ctx) {
  const points = new Map();
  for (const { block, index, head, body } of asked) {
    const segments = room.dialogs[block].segments;
    // Below an option: the choice it is part of. Below a spoken line: the choice after it, or a new one.
    let list = segments[index].next;
    if (isOption(segments[index])) {
      const lists = [...new Set(segments.filter((s) => s.next.includes(index)).map((s) => JSON.stringify(s.next)))];
      if (lists.length !== 1) {
        ctx.report.error(head.at, "Diese Antwort gehört zu mehreren Auswahlpunkten. Die Nachfrage unter die Zeile schreiben, die zur Auswahl führt.");
        continue;
      }
      list = JSON.parse(lists[0]);
    }
    const existing = list.length > 0 && list.every((n) => segments[n] && isOption(segments[n]));
    const key = `${block}:${existing ? JSON.stringify(list) : `after ${index}`}`;
    const point = points.get(key) ?? { block, existing, list, after: index, questions: [], at: head.at };
    points.set(key, point);
    // Marker and conditions of the question itself come first, then who answers.
    const lead = body.findIndex((line) => !["!", "~"].includes(line.mark));
    const marks = body.slice(0, lead < 0 ? body.length : lead);
    const flag = marks.find((line) => line.mark === "!")?.text;
    const limit = marks.filter((line) => line.mark === "~").flatMap((line) => line.text.split(" / ").map((field) => field.trim()));
    const question = { leadsOn: head.mark === "?>", text: fit(head.text, head.at, ctx, { option: true }), flag, ...limits(conditions(limit, head.at, ctx.report)), items: scriptItems(body.slice(marks.length), room, ctx), at: head.at };
    if (question.leadsOn && question.items.length) ctx.report.error(head.at, "?> führt im Original weiter und hat keine eigenen Zeilen danach");
    if (!question.leadsOn && !question.items.length) ctx.report.error(head.at, "Auf eine Nachfrage muß jemand antworten");
    point.questions.push(question);
  }

  const patches = {};
  for (const point of points.values()) {
    const original = room.dialogs[point.block].segments;
    const patch = (patches[point.block] ??= { segments: [], next: {} });
    const base = original.length;
    const setNext = (i, next) => (i < base ? (patch.next[i] = next) : (patch.segments[i - base].next = next));
    const leadsOn = point.questions.filter((q) => q.leadsOn);
    if (point.existing && leadsOn.length) ctx.report.error(leadsOn[0].at, "?> braucht es nur an einer neuen Auswahl; hier gibt es schon eine");
    if (!point.existing && leadsOn.length !== 1) ctx.report.error(point.at, "Hier entsteht eine neue Auswahl. Sie braucht genau eine Antwort, mit der es wie im Original weitergeht: ?> …");
    const added = [];
    for (const { leadsOn: on, text, flag, days, when, items } of point.questions) {
      patch.segments.push({ kind: on ? 0 : ONCE_ONLY, next: [], stream: streamOf([text]), ...(flag ? { flag } : {}), ...limits({ days, when }) });
      const index = base + patch.segments.length - 1;
      added.push({ index, tails: on ? null : build(items, patch.segments, base, [index], setNext, ctx) });
    }
    // Questions come after the original's own answers and before the answer that leads on.
    const offered = [...(point.existing ? point.list : []), ...added.filter((a) => a.tails).map((a) => a.index), ...added.filter((a) => !a.tails).map((a) => a.index)];
    if (offered.length > LIMITS.options) ctx.report.error(point.at, `Die Auswahl hätte ${offered.length} Antworten; mehr als ${LIMITS.options} faßt sie nicht`);
    for (const { index, tails } of added) {
      if (tails) tails.forEach((tail) => setNext(tail, offered));
      else setNext(index, point.list);
    }
    if (point.existing) original.forEach((segment, i) => JSON.stringify(segment.next) === JSON.stringify(point.list) && setNext(i, offered));
    else setNext(point.after, offered);
  }
  return patches;
}

/** A scene of its own: lines of speech, with choices. The logic of Spiel+ starts it by its name. */
function scene(block, room, ctx) {
  const segments = [];
  build(scriptItems(block.lines, room, ctx, { choices: true }), segments, 0, [], (i, next) => (segments[i].next = next), ctx);
  if (!segments.length) ctx.report.error(block.at, "Die Szene hat keinen Text");
  return { ...limits(conditions(block.fields.slice(1), block.at, ctx.report)), segments };
}

/** Which thing and verb a head line names: "[Kühlschrank / Benutze]", "[Mutter / Gib Bohrmaschine]". */
function thing(block, room, originals, report) {
  const [label, verbField = ""] = block.fields;
  const hotspot = room.hotspots.get(label);
  if (!hotspot) return report.error(block.at, `„${label}“ gibt es in diesem Raum nicht. Es gibt: ${[...room.hotspots.keys()].join(", ")}`);
  const verb = VERBS.find((v) => v.name === verbField);
  if (verb) {
    const pages = verb.reply ? pagesOf(hotspot.replies[verb.reply]).map((text, page) => ({ text, where: { hotspot: hotspot.id, reply: verb.reply, page } })) : [];
    return { entry: { hotspot: hotspot.id, verb: verb.key }, fields: 2, pages, source: { source: "reply" } };
  }
  const withItem = ITEM_VERBS.find((v) => verbField.startsWith(v.name + " "));
  const item = withItem && originals.items.get(verbField.slice(withItem.name.length + 1));
  if (item) return { entry: { hotspot: hotspot.id, verb: withItem.key, item: item.id }, fields: 2, pages: [] };
  return report.error(block.at, `„${verbField}“ ist kein Verb. Möglich: ${VERBS.map((v) => v.name).join(", ")}, ${ITEM_VERBS.map((v) => `${v.name} <Gegenstand>`).join(", ")} (Gegenstände: ${[...originals.items.keys()].join(", ")})`);
}

/** A list of table texts: one `=` line per text, in the order of the original. */
function listed(block, entries, ctx, change) {
  if (block.lines.length !== entries.length || block.lines.some((line) => line.mark !== "=")) return ctx.report.error(block.at, `Hier stehen ${entries.length} Texte des Originals, jeder in seiner =-Zeile; die Zahl der Zeilen bleibt`);
  block.lines.forEach((line, i) => {
    const text = decode(line.text);
    if (text.trim() === entries[i].text.trim()) return;
    const missing = [...new Set(text)].filter((ch) => ch !== "\n" && !ctx.font.glyphs[ch]);
    if (missing.length) ctx.report.error(line.at, `Zeichen fehlen in der Schrift des Spiels: ${missing.join(" ")}`);
    else change(entries[i], text);
  });
}

/**
 * A file as the data of Spiel+:
 * texts (pages of the original that read otherwise), replies (stages per
 * thing and verb), dialogs (questions added to conversations, scenes),
 * tables and names (texts outside the rooms).
 */
export function compile(source, room, originals, report) {
  const ctx = { font: originals.font, report, changes: [] };
  const result = { texts: ctx.changes, replies: [], dialogs: { blocks: {}, scenes: {} }, tables: [], names: {} };
  const asked = [];
  const heads = new Set();
  const dialogPages = (block, where) => blockPages(block).map(({ text, segment, page }) => ({ text, where: { ...where, segment, page } }));
  const keep = (entry) => entry && result.replies.push(entry);

  const ranks = new Map();
  /** Pairs of items used together, by their ids in order, with the place of their block. */
  const pairs = new Map();
  for (const block of parse(source, `${room.file}.txt`, report)) {
    const head = block.fields[0];
    const numbered = /^(Text|Standard|Gespräch) (\d+)$/.exec(head);
    const item = /^Gegenstand (.+)$/.exec(head);
    const named = /^Szene ([a-z0-9-]+)$/.exec(head);
    const table = room.tables?.find((t) => t.head === head);
    const key = `[${block.fields.slice(0, numbered || table || named || head === NAMES_HEAD ? 1 : 2).join(" / ")}]`;
    const first = !block.fields.some((field) => /^(Tag |wenn )/.test(field));
    if (first && heads.has(key)) report.error(block.at, `Den Block ${key} gibt es schon`);
    if (first) heads.add(key);
    else if (!named) {
      // Which block counts when several hold: one with a condition before one without, then the shorter span of days.
      const days = block.fields.map((field) => /^Tag (\d)(?:-(\d))?$/.exec(field)).find(Boolean);
      const rank = { at: block.at, when: block.fields.find((field) => field.startsWith("wenn ")) ?? "", from: Number(days?.[1] ?? DAYS[0]), to: Number(days?.[2] ?? days?.[1] ?? DAYS[1]) };
      const rivals = ranks.get(key) ?? ranks.set(key, []).get(key);
      const rival = rivals.find((other) => other.when === rank.when && other.from <= rank.to && rank.from <= other.to && other.to - other.from === rank.to - rank.from);
      if (rival) report.error(block.at, `Dieser Block und der von ${rival.at} gelten am selben Tag, und keiner ist genauer: Tage trennen oder einem eine Bedingung geben`);
      rivals.push(rank);
    }

    if (table) listed(block, table.entries, ctx, ({ path, text: original }, text) => result.tables.push({ path, original, text }));
    else if (room.names && head === NAMES_HEAD) listed(block, room.names.map((text) => ({ text })), ctx, ({ text: original }, text) => (result.names[original] = text.trim()));
    else if (named) {
      if (result.dialogs.scenes[named[1]]) report.error(block.at, `Die Szene ${named[1]} gibt es schon`);
      result.dialogs.scenes[named[1]] = scene(block, room, ctx);
    } else if (head.startsWith("Szene")) report.error(block.at, "Eine Szene heißt in Kleinbuchstaben, Ziffern und Bindestrichen: [Szene tom-anruf]");
    else if (numbered) {
      const [, kind, number] = numbered;
      const n = Number(number);
      const dialog = (kind === "Standard") === (room.key === GLOBAL) ? room.dialogs[n] : null;
      const place = room.key === GLOBAL ? { global: n } : { dialog: n };
      if (!dialog) report.error(block.at, `${kind} ${n} gibt es hier nicht`);
      else if (kind !== "Standard" && isMonologue(dialog) !== (kind === "Text")) report.error(block.at, `${n} ist im Original ein ${isMonologue(dialog) ? "Einzeltext: [Text" : "Gespräch: [Gespräch"} ${n}]`);
      else if (isMonologue(dialog)) keep(variants(block, room, ctx, { entry: place, fields: 1, pages: dialogPages(dialog, place), source: { source: room.key === GLOBAL ? "global" : "dialog", index: n } }));
      else if (block.fields.length > 1) report.error(block.at, "Ein Gespräch trägt keine Angaben im Kopf; Tag und Bedingung stehen mit ~ unter der Nachfrage");
      else asked.push(...talk(block, room, n, place, ctx));
    } else if (item) {
      const found = room.key === GLOBAL && originals.items.get(item[1]);
      if (!found) report.error(block.at, room.key === GLOBAL ? `Den Gegenstand „${item[1]}“ gibt es nicht. Es gibt: ${[...originals.items.keys()].join(", ")}` : `Gegenstände stehen in ${GLOBAL}.txt`);
      else if (block.fields[1]?.startsWith("Benutze ")) {
        // Two items used together: one block holds for either order.
        const other = originals.items.get(block.fields[1].slice(8));
        const pair = other && [found.id, other.id].sort((a, b) => a - b).join();
        if (!other) report.error(block.at, `Den Gegenstand „${block.fields[1].slice(8)}“ gibt es nicht. Es gibt: ${[...originals.items.keys()].join(", ")}`);
        else if (other.id === found.id) report.error(block.at, "Ein Gegenstand mit sich selbst kommt im Spiel nicht vor");
        else if (/^Lampe/.test(item[1]) || /^Lampe/.test(block.fields[1].slice(8))) report.error(block.at, "Die Lampe antwortet mit jedem Gegenstand selbst");
        else if (pairs.has(pair)) report.error(block.at, `Das Paar steht schon in ${pairs.get(pair)}; ein Block gilt für beide Reihenfolgen`);
        else {
          pairs.set(pair, block.at);
          keep(variants(block, room, ctx, { entry: { item: found.id, verb: "useWith", other: other.id }, fields: 2, pages: [] }));
        }
      } else if (block.fields[1] !== "Betrachte") report.error(block.at, "Bei Gegenständen im Inventar gibt es nur Betrachte und Benutze <Gegenstand>");
      else keep(variants(block, room, ctx, { entry: { item: found.id, verb: "look" }, fields: 2, pages: room.itemTexts[found.id - 1] ? dialogPages(room.itemTexts[found.id - 1], { itemText: found.id }) : [], source: { source: "item" } }));
    } else {
      const target = thing(block, room, originals, report);
      if (target) keep(variants(block, room, ctx, target));
    }
  }
  for (const section of sections(room, originals)) for (const line of section.heads) if (!heads.has(line)) report.error(`${room.file}.txt`, `Der Block ${line} des Originals fehlt`);
  const seen = new Set();
  for (const { stages, mode, perDay, original, ...place } of result.replies) {
    const key = JSON.stringify(place);
    if (seen.has(key)) report.error(`${room.file}.txt`, `Zwei Blöcke mit neuen Stufen für dieselbe Stelle: ${key}`);
    seen.add(key);
  }
  result.dialogs.blocks = followUps(asked, room, ctx);
  return result;
}

/** The file of the texts outside the picture: the epilogue and the notebook with its hints. */
export const FRAME = "rahmen";
/** Running text of the frame breaks by itself; these lengths keep a note a note and a board readable. */
export const FRAME_LIMITS = { note: 120, hint: 160, paragraph: 180, hints: 1 };

/**
 * `rahmen.txt`: `[Epilog Titel]` and `[Epilog Titel / wenn …]` with `-` paragraphs,
 * `[Aufgabe name / Tag n]` with one `-` note and one `?` hint.
 * Returns the boards with their versions (those with a condition first, as the game asks them) and the tasks in their order.
 */
export function compileFrame(source, originals, report) {
  const file = `${FRAME}.txt`;
  const boards = new Map();
  const tasks = [];
  const text = (line, limit, what) => {
    const clean = flat(line.text);
    const missing = [...new Set(clean)].filter((ch) => !originals.font.glyphs[ch]);
    if (!clean) report.error(line.at, "leerer Text");
    else if (missing.length) report.error(line.at, `Zeichen fehlen in der Schrift des Spiels: ${missing.join(" ")}`);
    else if (clean.length > limit) report.error(line.at, `${what} hat höchstens ${limit} Zeichen (hier ${clean.length})`);
    return clean;
  };
  for (const block of parse(source, file, report)) {
    const [head, ...fields] = block.fields;
    const [kind, name] = [head.split(" ")[0], head.slice(head.indexOf(" ") + 1).trim()];
    const marked = (mark) => block.lines.filter((line) => line.mark === mark);
    if (kind === "Epilog" && name !== head) {
      const when = fields.length === 1 && fields[0].startsWith("wenn ") ? fields[0].slice(5).trim() : null;
      if (fields.length && !when) report.error(block.at, "Eine Tafel des Epilogs trägt höchstens eine Bedingung (wenn …)");
      if (when) report.conditions.push({ at: block.at, when });
      const versions = boards.get(name) ?? [];
      if (!versions.length && when) report.error(block.at, `Die erste Fassung von „${name}“ steht ohne Bedingung`);
      if (versions.length && !when) report.error(block.at, `„${name}“ hat schon eine Fassung ohne Bedingung`);
      if (versions.some((version) => version.when === when)) report.error(block.at, `Zwei Fassungen von „${name}“ mit derselben Bedingung`);
      if (marked("-").length !== block.lines.length || !block.lines.length) report.error(block.at, "Eine Tafel des Epilogs besteht aus Absätzen (-)");
      text({ at: block.at, text: name }, LIMITS.lineMax, "Der Titel");
      boards.set(name, [...versions, { ...(when ? { when } : {}), paragraphs: marked("-").map((line) => text(line, FRAME_LIMITS.paragraph, "Ein Absatz")) }]);
    } else if (kind === "Aufgabe" && name !== head) {
      const day = /^Tag ([1-9])$/.exec(fields[0] ?? "");
      if (fields.length !== 1 || !day || Number(day[1]) < DAYS[0] || Number(day[1]) > DAYS[1]) report.error(block.at, `Eine Aufgabe trägt genau ihren Tag (Tag ${DAYS[0]} bis Tag ${DAYS[1]})`);
      if (!/^[a-z][a-z-]*$/.test(name)) report.error(block.at, `Der Name einer Aufgabe besteht aus Kleinbuchstaben und Bindestrichen („${name}“)`);
      if (tasks.some((task) => task.name === name)) report.error(block.at, `Die Aufgabe „${name}“ gibt es schon`);
      if (day && tasks.length && tasks.at(-1).day > Number(day[1])) report.error(block.at, "Die Aufgaben stehen in der Reihenfolge des Spiels; diese gehört zu einem früheren Tag");
      if (marked("-").length !== 1 || marked("?").length !== FRAME_LIMITS.hints || block.lines.length !== 1 + FRAME_LIMITS.hints) report.error(block.at, "Eine Aufgabe hat eine Notiz (-) und einen Hinweis (?)");
      tasks.push({ name, day: Number(day?.[1] ?? 0), note: marked("-").map((line) => text(line, FRAME_LIMITS.note, "Eine Notiz"))[0] ?? "", hints: marked("?").map((line) => text(line, FRAME_LIMITS.hint, "Ein Hinweis")) });
    } else report.error(block.at, `unbekannter Block „${head}“ (möglich: Epilog Titel, Aufgabe name)`);
  }
  // The game takes the first version whose condition holds; the one without comes last.
  const epilogue = [...boards].map(([title, versions]) => ({ title, versions: [...versions.slice(1), versions[0]] }));
  return { epilogue, tasks };
}

/** What the logic of Spiel+ has to supply for the texts: conditions in words, markers set. */
export function demands(compiled) {
  const found = { when: new Set(), flags: new Set(), scenes: Object.keys(compiled.dialogs.scenes) };
  const walk = (value) => {
    if (!value || typeof value !== "object") return;
    if (typeof value.when === "string") found.when.add(value.when);
    if (typeof value.flag === "string") found.flags.add(value.flag);
    Object.values(value).forEach(walk);
  };
  walk([compiled.replies, compiled.dialogs]);
  return found;
}
