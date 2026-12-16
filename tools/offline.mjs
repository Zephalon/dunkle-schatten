// Vite plugin: writes the service worker of the build (src/sw.js) into the
// output, with the list of every file there, a hash over their contents as
// its version, and what is new in it from CHANGELOG.md. Any change to the
// build gives a new worker, and the browser offers the new version
// (tools/docs/remake/KONZEPT.md, "Offline und neue Versionen").
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const SOURCE = "src/sw.js";
const WORKER = "sw.js";
const CHANGELOG = "CHANGELOG.md";
/** Hex digits of the hash that name a version. */
const VERSION_LENGTH = 12;

/** The files below `dir`, relative to it and sorted; hidden ones (.DS_Store) left out. */
const filesIn = (dir) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((path) => !path.split(sep).some((part) => part.startsWith(".")) && statSync(join(dir, path)).isFile())
    .sort();

/**
 * The newest section of the changelog as `{ version, items }`: its heading
 * `## <version>` and its points `- ...` (an indented line goes on the point
 * above). Null if there is none.
 */
export function newestNews(text) {
  const [, section] = text.split(/^## /m);
  if (!section) return null;
  const [heading, ...lines] = section.split(/\r?\n/);
  const items = [];
  for (const line of lines) {
    if (line.startsWith("- ")) items.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line) && items.length) items[items.length - 1] += " " + line.trim();
  }
  return { version: heading.trim(), items };
}

export function offline() {
  let root = "";
  let outDir = "";
  return {
    name: "ds-offline",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = resolve(root, config.build.outDir);
    },
    closeBundle() {
      // What is new shows only for the version being built: a changelog not brought up to date says nothing rather than old news.
      const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
      const newest = newestNews(readFileSync(join(root, CHANGELOG), "utf8"));
      const news = newest?.version === version && newest.items.length ? newest : null;
      if (!news) this.warn(`${CHANGELOG} has no points for version ${version} (package.json): the update notice shows without "Was ist neu"`);

      const paths = filesIn(outDir).filter((path) => path !== WORKER);
      const hash = createHash("sha256").update(JSON.stringify(news));
      for (const path of paths) hash.update(path).update(readFileSync(join(outDir, path)));
      const head = [
        `const VERSION = ${JSON.stringify(hash.digest("hex").slice(0, VERSION_LENGTH))};`,
        `const FILES = ${JSON.stringify(paths.map((path) => "/" + path.split(sep).map(encodeURIComponent).join("/")))};`,
        `const NEWS = ${JSON.stringify(news)};`,
      ].join("\n");
      writeFileSync(join(outDir, WORKER), head + "\n" + readFileSync(join(root, SOURCE), "utf8"));
    },
  };
}
