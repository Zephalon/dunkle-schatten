// Spiel+: reads `public/assets/plus/` (written by `npm run texts:build`).
import type { GameData } from "../data";
import { assemble, type PlusFiles } from "./patch";
import type { PlusData } from "./variants";

/** Relative to the logic directory, like every name passed to `read`. */
const PLUS = "../../plus/";
type Index = { sources: Record<string, string> };

/**
 * `read` is the one of `loadGameData`, `data` the game the texts belong to.
 * A room has a file of variants, one of added questions, both or neither;
 * which, the index does not say, so a missing one is no error.
 */
export async function loadPlus(read: (file: string) => Promise<unknown>, data: GameData): Promise<PlusData> {
  const { sources } = (await read(`${PLUS}index.json`)) as Index;
  const optional = (file: string) => read(PLUS + file).catch(() => null);
  const files: PlusFiles = { replies: {}, dialogs: {}, texts: ((await optional("texts.json")) ?? {}) as PlusFiles["texts"], frame: (await optional("frame.json")) as PlusFiles["frame"] };
  await Promise.all(
    Object.keys(sources).map(async (key) => {
      const [replies, dialogs] = (await Promise.all([optional(`replies/${key}.json`), optional(`dialogs/${key}.json`)])) as [{ entries: PlusFiles["replies"][string] } | null, PlusFiles["dialogs"][string] | null];
      if (replies) files.replies[key] = replies.entries;
      if (dialogs) files.dialogs[key] = dialogs;
    }),
  );
  return assemble(files, data);
}
