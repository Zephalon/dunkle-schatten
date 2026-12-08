// Compares the sound driver port (src/audio/) with what the original drivers
// did in the emulator: tools/re/sound_reference.py writes the reference,
// `npm run check:sound` runs both.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const outfile = ROOT + "tools/_debug/sound/audio.bundle.mjs";
await build({
  stdin: {
    contents: `export * from "./src/audio/fm"; export * from "./src/audio/drums"; export * from "./src/audio/mixer"; export * from "./src/audio/driver";`,
    resolveDir: ROOT, loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", outfile, logLevel: "silent",
});
const A = await import(pathToFileURL(outfile).href);
const SOUND = ROOT + "public/assets/extracted/sound/";
const data = JSON.parse(await readFile(SOUND + "sound.json", "utf8"));
const bin = new Uint8Array(await readFile(SOUND + "sound.bin"));
const ref = JSON.parse(await readFile(ROOT + "tools/_debug/sound/reference.json", "utf8"));
const bytes = (r) => bin.subarray(r.at, r.at + r.length);
const EVENT = { write: 0, start: 1, step: 2, stop: 3, volume: 4 };
const TICK_LIMIT = 60000;

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + detail}`);
  if (!ok) failed++;
};
/** Index and both values of the first difference of two lists. */
const firstDifference = (a, b) => {
  const at = a.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b[i]));
  const i = at < 0 && a.length !== b.length ? Math.min(a.length, b.length) : at;
  return i < 0 ? "" : `at ${i} of ${a.length}/${b.length}: port ${JSON.stringify(a.slice(i, i + 4))} original ${JSON.stringify(b.slice(i, i + 4))}`;
};

// ---- FM driver ----------------------------------------------------------------
/** An FM player whose chip and follower write down what they are told, like the stubs of the reference. */
const recorder = () => {
  const events = [];
  let tick = 0;
  const log = (kind, a = 0, b = 0) => events.push([tick, EVENT[kind], a, b]);
  const fm = new A.FmPlayer(
    data.fm,
    { write: (register, value) => log("write", register, value) },
    {
      start: (volume) => (log("start", volume), 1),
      step: () => (log("step"), ref.followerSteps),
      stop: () => log("stop"),
      setVolume: (volume) => log("volume", volume),
    },
  );
  events.length = 0; // the chip's start values are not part of the reference
  return {
    fm, events,
    run(ticks, untilStarts = 0) {
      for (let i = 0; i < ticks; i++) {
        fm.tick();
        tick++;
        if (untilStarts && events.filter((e) => e[1] === EVENT.start).length >= untilStarts) return;
        if (!fm.playing) return;
      }
    },
    take() {
      tick = 0;
      return events.splice(0);
    },
  };
};

const r = recorder();
ref.fm.songs.forEach((original, song) => {
  r.fm.setSong(bytes(data.songs[song].fm));
  r.fm.play(0xffff);
  r.run(TICK_LIMIT, 2);
  r.fm.stop();
  const port = r.take();
  check(`FM song ${song}: ${original.length} events into the second run`, !firstDifference(port, original), firstDifference(port, original));
});
{
  const { song, events } = ref.fm.once;
  r.fm.setSong(bytes(data.songs[song].fm));
  r.fm.play(0);
  r.run(TICK_LIMIT);
  const port = r.take();
  check(`FM song ${song} played once, to its end`, !firstDifference(port, events), firstDifference(port, events));
}
{
  const { song, events, in: fadeIn, out: fadeOut, cut } = ref.fm.fade;
  r.fm.setSong(bytes(data.songs[song].fm));
  r.fm.fadeIn(fadeIn[0], 0xffff);
  r.run(fadeIn[1]);
  r.fm.fadeOut(fadeOut[0]);
  r.run(fadeOut[1]);
  r.fm.fadeOut(0);
  r.run(cut);
  r.fm.stop();
  const port = r.take();
  check(`FM fade in and out: ${events.length} events`, !firstDifference(port, events), firstDifference(port, events));
}

// ---- mixer ----------------------------------------------------------------------
const samples = data.samples.map((s) => ({ data: bytes(s), period: s.period }));
const hex = (list) => Buffer.from(list).toString("hex");
let mixed = 0;
for (const { sample, volume, bytes: original } of ref.mix) {
  const mixer = new A.Mixer();
  mixer.play(samples[sample], volume);
  const out = [];
  const block = new Uint8Array(A.BLOCK);
  while (out.length < original.length / 2) {
    mixer.mix(block);
    out.push(...block);
  }
  mixer.mix(block);
  const silentAfter = block.every((b) => b === 0x80);
  const same = hex(out) === original && silentAfter;
  if (same) mixed++;
  else check(`mixer: sample ${sample} (period ${samples[sample].period})`, false, firstDifference(out, [...Buffer.from(original, "hex")]) || "does not end with the original");
}
check(`mixer: ${mixed} of ${ref.mix.length} samples mixed like the original`, mixed === ref.mix.length);
check("sound volume", ref.mix.every((m) => m.volume === ref.effectsVolume));

// ---- drums ----------------------------------------------------------------------
ref.drums.forEach((original, song) => {
  const hits = [];
  const mixer = {
    start: (channel, sample, volume) => hits.push([channel - A.FIRST_DRUM_CHANNEL, volume, samples.indexOf(sample)]),
    silence() {}, setVolume() {},
  };
  const { channels, stream } = data.songs[song].drums;
  const drums = new A.Drums(mixer, samples, data.fadeCurve);
  drums.setTrack({ channels, stream: bytes(stream) });
  const port = [];
  for (let wait = drums.start(0x100); wait && port.length < 20000; ) {
    hits.length = 0;
    wait = drums.step();
    port.push([wait, hits.slice().sort((a, b) => a[0] - b[0])]);
  }
  check(`drums of song ${song}: ${original.length} steps`, !firstDifference(port, original), firstDifference(port, original));
});

// ---- the whole driver -----------------------------------------------------------
{
  const driver = new A.SoundDriver(data, bin);
  const RATE = 44100;
  const out = new Float32Array(RATE * 2);
  driver.playSong(0, 0xffff);
  driver.playSample(0);
  const started = performance.now();
  driver.render(out, RATE);
  const ms = performance.now() - started;
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  check(`two seconds of song 0: peak ${peak.toFixed(2)}, rendered in ${ms.toFixed(0)} ms`, peak > 0.05 && peak <= 1 && ms < 1000);
}

console.log(failed ? `\nSOUND CHECK FAILED (${failed})` : "\nSOUND CHECK PASSED");
process.exitCode = failed ? 1 : 0;
