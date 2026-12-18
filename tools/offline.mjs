// Vite plugin for offline play (tools/docs/remake/KONZEPT.md, "Offline und neue Versionen"):
// after the build it packs every file of the output into one file, and writes
// the service worker (src/sw.js) with a hash over the contents as its version
// and what is new in it from CHANGELOG.md. The worker fetches the pack with a
// single request: a server may lock out a client that asks for a thousand
// files at once. Any change to the build gives a new worker, and the browser
// offers the new version.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";

const SOURCE = "src/sw.js";
const WORKER = "sw.js";
/** Every file of the build in one: a uint32 (little endian) with the length of the index, the index as JSON (`{ version, files: [url, type, size][] }`), then the files one after another. */
const PACK = "offline.pack";
const CHANGELOG = "CHANGELOG.md";
/** Hex digits of the hash that name a version. */
const VERSION_LENGTH = 12;
/** What the worker answers as Content-Type, by extension. */
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".bin": "application/octet-stream",
};

/** The files below `dir`, relative to it and sorted; hidden ones (.htaccess, .DS_Store) left out. */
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
      const { version: release } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
      const newest = newestNews(readFileSync(join(root, CHANGELOG), "utf8"));
      const news = newest?.version === release && newest.items.length ? newest : null;
      if (!news) this.warn(`${CHANGELOG} has no points for version ${release} (package.json): the update notice shows without "Was ist neu"`);

      const paths = filesIn(outDir).filter((path) => path !== WORKER && path !== PACK);
      const worker = readFileSync(join(root, SOURCE), "utf8");
      // The worker and the news belong to the version as the files do.
      const hash = createHash("sha256").update(worker).update(JSON.stringify(news));
      const files = [];
      const bodies = [];
      for (const path of paths) {
        const type = TYPES[extname(path)];
        if (!type) this.error(`${path}: no Content-Type for this kind of file in tools/offline.mjs`);
        const body = readFileSync(join(outDir, path));
        hash.update(path).update(body);
        files.push(["/" + path.split(sep).map(encodeURIComponent).join("/"), type, body.length]);
        bodies.push(body);
      }
      const version = hash.digest("hex").slice(0, VERSION_LENGTH);
      const index = Buffer.from(JSON.stringify({ version, files }));
      const length = Buffer.alloc(4);
      length.writeUInt32LE(index.length);
      writeFileSync(join(outDir, PACK), Buffer.concat([length, index, ...bodies]));
      const head = `const VERSION = ${JSON.stringify(version)};\nconst PACK = ${JSON.stringify("/" + PACK)};\nconst NEWS = ${JSON.stringify(news)};\n`;
      writeFileSync(join(outDir, WORKER), head + worker);
    },
  };
}
