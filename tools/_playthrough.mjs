// Plays the game from the first morning on through the public Engine API.
// `npm run check:story` runs the steps of tools/_walkthrough.mjs and fails at
// the first one that does not lead where the story should go (flags: see
// tools/_story.mjs). It plays once per preset of the frame's switches
// (src/ui/settings.ts); `--preset=1994` picks one. The same steps clicked in
// the browser: tools/ui_story.mjs.
import { engineDriver, loadEngine, play, presets } from "./_story.mjs";

for (const preset of presets(await loadEngine())) {
  console.log(`\n== preset ${preset} ==`);
  const game = await loadEngine();
  const ended = await play(engineDriver(game, { checked: true, preset }).driver, game);
  if (!ended) process.exitCode = 1;
}
