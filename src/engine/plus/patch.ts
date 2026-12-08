// Spiel+: what the texts change in the original's own blocks. Pages that read
// otherwise (`texts.json`) and questions added to conversations
// (`dialogs/<room>.json`) are worked into copies of the blocks they belong
// to; the extracted data stays as it is, and the engine takes the copy only
// while Spiel+ is on.
import { roomName, type DialogBlock, type DialogSegment, type GameData, type Token } from "../data";
import type { Scene } from "./scenes";
import type { FrameTexts } from "./tasks";
import { GLOBAL_KEY, type PlusData, type Variants } from "./variants";

/** A page of the original that reads otherwise, with the place it stands at. `page` counts the pages that have text. */
export type Change = Partial<{ dialog: number; global: number; itemText: number; segment: number; hotspot: number; reply: number }> & { page: number; original: string; text: string };
/** New segments behind a block's own, and the branch lists of its own segments that change. */
export type BlockPatch = { segments: DialogSegment[]; next: Record<string, number[]> };
/** The files of `public/assets/plus/` as they are, by the name of the room's files. */
export type PlusFiles = {
  replies: Record<string, Variants[]>;
  dialogs: Record<string, { blocks: Record<string, BlockPatch>; scenes?: Record<string, Scene> }>;
  texts: Record<string, Change[]>;
  frame?: FrameTexts | null;
};

/** A text as tokens: `{2}` stands for text argument 2. */
const tokensOf = (text: string): Token[] =>
  text.split(/(\{\d+\})/).flatMap((piece): Token[] => (/^\{\d+\}$/.test(piece) ? [{ op: 2, arg: Number(piece.slice(1, -1)) }] : piece ? [{ text: piece }] : []));
const isText = (token: Token) => "text" in token || ("op" in token && token.op === 2);

/** The stream with one of its pages reading `text`; the page's codes stay. Pages without text do not count, as in the text files. */
export function withPage(stream: readonly Token[], page: number, text: string): Token[] {
  const pages: Token[][] = [[]];
  for (const token of stream) {
    pages[pages.length - 1].push(token);
    if ("page" in token) pages.push([]);
  }
  const spoken = pages.filter((tokens) => tokens.some((token) => "text" in token && token.text.trim()));
  const target = spoken[page];
  if (!target) return [...stream];
  const end = target.findIndex((token) => "page" in token);
  const kept = target.filter((token) => !isText(token) && !("page" in token));
  target.splice(0, target.length, ...kept, ...tokensOf(text), ...(end < 0 ? [] : [{ page: true } as const]));
  return pages.flat();
}

const copy = (block: DialogBlock): DialogSegment[] => (block?.segments ?? []).map((segment) => ({ ...segment, next: [...segment.next] }));

/** The data of Spiel+ ready for the engine: the variants as they are, the changed blocks and answers worked out. */
export function assemble(files: PlusFiles, data: GameData): PlusData {
  const plus: PlusData = { replies: new Map(Object.entries(files.replies)), dialogs: new Map(), items: new Map(), streams: new Map(), scenes: new Map(), frame: files.frame ?? null };
  for (const [key, file] of Object.entries(files.dialogs)) if (file.scenes) plus.scenes.set(key, new Map(Object.entries(file.scenes)));
  const keys = new Set([...Object.keys(files.dialogs), ...Object.keys(files.texts)]);
  for (const key of keys) {
    const room = data.rooms.find((entry) => roomName(entry) === key);
    const logic = room && data.logic.get(room.index);
    const own = key === GLOBAL_KEY ? data.dialogs.global : logic?.dialogs;
    if (!own) continue;
    const blocks = new Map<number, DialogSegment[]>();
    const block = (from: readonly DialogBlock[], into: Map<number, DialogSegment[]>, n: number) => into.get(n) ?? into.set(n, copy(from[n])).get(n)!;
    for (const change of files.texts[key] ?? []) {
      if (change.hotspot !== undefined && change.reply !== undefined) {
        const hotspot = logic?.hotspots.find((h) => h.id === change.hotspot);
        const stream = hotspot?.replies[change.reply];
        if (!hotspot || !stream) continue;
        const rooms = plus.streams.get(key) ?? plus.streams.set(key, new Map()).get(key)!;
        const replies = rooms.get(hotspot.id) ?? rooms.set(hotspot.id, [...hotspot.replies]).get(hotspot.id)!;
        replies[change.reply] = withPage(replies[change.reply] ?? stream, change.page, change.text);
        continue;
      }
      const segments =
        change.itemText !== undefined ? block(data.dialogs.items, plus.items, change.itemText - 1) : block(own, blocks, (change.dialog ?? change.global)!);
      const segment = segments[change.segment ?? 0];
      if (segment) segment.stream = withPage(segment.stream, change.page, change.text);
    }
    for (const [n, patch] of Object.entries(files.dialogs[key]?.blocks ?? {})) {
      const segments = block(own, blocks, Number(n));
      for (const [index, next] of Object.entries(patch.next)) if (segments[Number(index)]) segments[Number(index)].next = [...next];
      segments.push(...patch.segments);
    }
    plus.dialogs.set(key, blocks);
  }
  return plus;
}
