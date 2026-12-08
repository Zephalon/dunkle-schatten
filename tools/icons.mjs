// Draws the remake's icon from one 16x16 pixel grid and writes it as SVG and as PNGs
// for favicon, touch icon and web manifest. No dependencies: the PNGs are encoded here.
// The motif: a "D" in the frame's paper colour, lit by the lamp in the top left corner,
// casts a long shadow towards the bottom right. Colours are the frame's (src/index.css).
//   node tools/icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = new URL("../public/assets/icons/", import.meta.url);
const SIZE = 16;
const COLOURS = {
  ink: "#0b0a09",     // --ink
  near: "#2c2824",    // --stone-800, shadow close to the letter
  far: "#1a1815",     // --stone-900, shadow further out
  paper: "#dcd8d8",   // --paper
  lamp: "#a8c800",    // --lamp
  glow: "#3a4500",    // lamp at a quarter
};

// The letter; "o" is its counter, which is no shadow caster but keeps the ink.
const LETTER = ["#####..", "######.", "##oo###", "##ooo##", "##ooo##", "##ooo##", "##oo###", "######.", "#####.."];
const AT = { x: 4, y: 4 };
const LAMP = [[1, 1], [2, 1], [1, 2], [2, 2]];
const GLOW = [[1, 0], [2, 0], [0, 1], [3, 1], [0, 2], [3, 2], [1, 3], [2, 3]];
// Shadow pixels up to this many steps from the letter are the near tone.
const NEAR = 4;

/** The 16x16 grid as rows of colour names. */
function draw() {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill("ink"));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) grid[y][x] = c; };
  const solid = new Set();
  LETTER.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== ".") solid.add(`${AT.x + dx},${AT.y + dy}`); }));
  // Shadow: every solid pixel projected diagonally to the edge; the nearest step wins.
  const steps = new Map();
  for (const key of solid) {
    const [x0, y0] = key.split(",").map(Number);
    for (let d = 1; x0 + d < SIZE && y0 + d < SIZE; d++) {
      const k = `${x0 + d},${y0 + d}`;
      if (!solid.has(k) && !(steps.get(k) <= d)) steps.set(k, d);
    }
  }
  for (const [k, d] of steps) { const [x, y] = k.split(",").map(Number); set(x, y, d <= NEAR ? "near" : "far"); }
  LETTER.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch === "#") set(AT.x + dx, AT.y + dy, "paper"); }));
  GLOW.forEach(([x, y]) => set(x, y, "glow"));
  LAMP.forEach(([x, y]) => set(x, y, "lamp"));
  return grid;
}

function svg(grid) {
  // One path per colour, a unit square per pixel; crispEdges keeps the pixels hard.
  const paths = Object.keys(COLOURS).filter((c) => c !== "ink").map((c) => {
    const d = grid.flatMap((row, y) => row.flatMap((v, x) => (v === c ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
    return d ? `  <path fill="${COLOURS[c]}" d="${d}"/>\n` : "";
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" shape-rendering="crispEdges">\n  <rect width="${SIZE}" height="${SIZE}" fill="${COLOURS.ink}"/>\n${paths}</svg>\n`;
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** The grid scaled by whole pixels and centred on an ink square of `size`. */
function png(grid, size) {
  const scale = Math.floor(size / SIZE);
  const off = Math.floor((size - SIZE * scale) / 2);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const ink = rgb(COLOURS.ink);
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - off) / scale), gy = Math.floor((y - off) / scale);
      const inside = x >= off && y >= off && gx < SIZE && gy < SIZE;
      const [r, g, b] = inside ? rgb(COLOURS[grid[gy][gx]]) : ink;
      raw.set([r, g, b], y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4);
  head[8] = 8; head[9] = 2; // 8 bit, truecolour
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const grid = draw();
mkdirSync(OUT, { recursive: true });
writeFileSync(new URL("favicon.svg", OUT), svg(grid));
for (const [name, size] of [["favicon-32.png", 32], ["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
  writeFileSync(new URL(name, OUT), png(grid, size));
}
console.log(grid.map((row) => row.map((c) => ({ ink: " ", near: "+", far: ".", paper: "#", lamp: "@", glow: "o" })[c]).join("")).join("\n"));
