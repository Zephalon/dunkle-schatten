// Draws the remake's icon from one 16x16 pixel grid and writes it as SVG and as PNGs
// for favicon, touch icon and web manifest, and as favicon.ico at the root of the site for
// what asks /favicon.ico itself. No dependencies: PNGs and ICO are encoded here.
// The motif: Karsten, head and shoulders, as the game draws him standing and facing the
// player (cel 21 of public/assets/extracted/images/play00.png, its columns 5 to 20 and
// rows 0 to 15), in the game's own colours on a stone of the frame (src/index.css).
//   node tools/icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = new URL("../public/assets/icons/", import.meta.url);
const ROOT = new URL("../public/", import.meta.url);
/** Sizes held by favicon.ico, each a PNG of whole pixels of the grid. */
const ICO_SIZES = [16, 32, 48];
const SIZE = 16;
/** The letters of `PORTRAIT` and their colours; "." is the ground. */
const COLOURS = {
  ".": "#48443c", // --stone-700
  a: "#000000",
  b: "#985448",
  c: "#c07060",
  d: "#ec9080",
  e: "#74443c",
  f: "#707070",
  g: "#a4a4a4",
  h: "#482820",
  i: "#740000",
  j: "#b80000",
};
const GROUND = ".";
const PORTRAIT = [
  "................",
  ".....aaaaa......",
  "....aaaaaaa.....",
  "....abcccba.....",
  "....addddda.....",
  "....ecadade.....",
  "....cdbcddc.....",
  ".....cdddc......",
  ".....bdcdb......",
  "....ffcdbfgh....",
  "...hhgbbdghhh...",
  "..hhiiffhjjjjh..",
  "..hijjfgfjjjjhh.",
  ".hijjjgjgjjjjih.",
  ".hhjjjgjgjjjjih.",
  ".hhjjjgjgjjjjih.",
];

/** The 16x16 grid as rows of colour letters. */
const draw = () => PORTRAIT.map((row) => [...row]);

function svg(grid) {
  // One path per colour, a unit square per pixel; crispEdges keeps the pixels hard.
  const paths = Object.keys(COLOURS).filter((c) => c !== GROUND).map((c) => {
    const d = grid.flatMap((row, y) => row.flatMap((v, x) => (v === c ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
    return d ? `  <path fill="${COLOURS[c]}" d="${d}"/>\n` : "";
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" shape-rendering="crispEdges">\n  <rect width="${SIZE}" height="${SIZE}" fill="${COLOURS[GROUND]}"/>\n${paths}</svg>\n`;
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** The grid scaled by whole pixels and centred on a square of `size` in the colour of the ground. */
function png(grid, size) {
  const scale = Math.floor(size / SIZE);
  const off = Math.floor((size - SIZE * scale) / 2);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const ground = rgb(COLOURS[GROUND]);
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - off) / scale), gy = Math.floor((y - off) / scale);
      const inside = x >= off && y >= off && gx < SIZE && gy < SIZE;
      const [r, g, b] = inside ? rgb(COLOURS[grid[gy][gx]]) : ground;
      raw.set([r, g, b], y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4);
  head[8] = 8; head[9] = 2; // 8 bit, truecolour
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** An ICO file holding PNG images (read so by every browser since 2007): a directory, then the images. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    head[entry] = size % 256; head[entry + 1] = size % 256; // 0 stands for 256
    head.writeUInt16LE(1, entry + 4); head.writeUInt16LE(32, entry + 6); // planes, bits per pixel
    head.writeUInt32LE(data.length, entry + 8); head.writeUInt32LE(at, entry + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...images.map(({ data }) => data)]);
}

const grid = draw();
mkdirSync(OUT, { recursive: true });
writeFileSync(new URL("favicon.svg", OUT), svg(grid));
for (const [name, size] of [["favicon-32.png", 32], ["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
  writeFileSync(new URL(name, OUT), png(grid, size));
}
writeFileSync(new URL("favicon.ico", ROOT), ico(ICO_SIZES.map((size) => ({ size, data: png(grid, size) }))));
console.log(PORTRAIT.join("\n"));
