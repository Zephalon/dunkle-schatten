// Serves the app and drives it in headless Chrome over the DevTools protocol.
// No dependency: Node's WebSocket and fetch. Shared by ui_smoke.mjs and
// ui_story.mjs.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const OUT = "tools/_debug/ui";
export const SCREEN = { w: 320, h: 200 };

/**
 * Starts the server (`dev`: the dev server, else the built app) and Chrome.
 * Every run gets a browser profile of its own that is thrown away afterwards:
 * a profile kept between runs hands on saved switches and a saved game, and
 * Chrome restores the session of a browser that was killed, loading the page
 * a second time.
 */
/** Resolves once nothing answers on a local port any more: the server or browser of an earlier run has gone. */
async function portFree(port) {
  for (let i = 0; i < 100; i++) {
    const taken = await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(500) }).then(() => true, (e) => e.name === "TimeoutError");
    if (!taken) return;
    await sleep(200);
  }
  throw new Error(`port ${port} is still taken by an earlier run`);
}

/** `DS_DEBUG_PORT` moves Chrome's debugging port, for a machine where something else attaches to the usual one. */
export async function launch({ dev = false, port = 5197, debugPort = Number(process.env.DS_DEBUG_PORT) || 9333 } = {}) {
  mkdirSync(OUT, { recursive: true });
  // A run started right after another must not meet that one's browser: it would attach to the old page.
  await Promise.all([portFree(port), portFree(debugPort)]);
  const profile = mkdtempSync(join(tmpdir(), "ds-chrome-"));
  // Each in a process group of its own, so that stopping takes their children along (vite below npx, Chrome's helpers).
  const start = (command, args) => spawn(command, args, { stdio: "ignore", detached: true });
  const server = start("npx", ["vite", ...(dev ? ["--no-open"] : ["preview"]), "--port", String(port), "--strictPort"]);
  const chrome = start(CHROME, [
    "--headless=new", "--disable-gpu", "--mute-audio", `--remote-debugging-port=${debugPort}`, "--window-size=900,760",
    `--user-data-dir=${profile}`,
    // The page must stay visible: a hidden page gets no animation frames and the game clock stands still.
    "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
    "--disable-features=MacWebContentsOcclusion,CalculateNativeWinOcclusion", "about:blank",
  ]);
  const stop = () => {
    for (const child of [server, chrome]) {
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* already gone */ }
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  process.on("exit", stop);

  let ws;
  for (let i = 0; i < 50 && !ws; i++) {
    try {
      const tabs = await (await fetch(`http://localhost:${debugPort}/json`)).json();
      const tab = tabs.find((t) => t.type === "page");
      if (tab) ws = new WebSocket(tab.webSocketDebuggerUrl);
    } catch { /* not up yet */ }
    if (!ws) await sleep(200);
  }
  if (!ws) throw new Error(`Chrome did not start (is port ${debugPort} or ${port} still taken by an earlier run?)`);
  await new Promise((ok) => ws.addEventListener("open", ok));

  let nextId = 1;
  const waiting = new Map();
  /** Exceptions, console errors and console warnings of the page. */
  const errors = [];
  /** Every navigation of the page with its time, for the message when the page is not what a test expects. */
  const navigations = [];
  const started = Date.now();
  ws.addEventListener("message", (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) { waiting.get(msg.id)?.(msg.result ?? msg.error); waiting.delete(msg.id); }
    if (msg.method === "Page.frameNavigated" && !msg.params.frame.parentId) navigations.push(`${Date.now() - started} ms ${msg.params.frame.url}`);
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description ?? "exception");
    if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) {
      errors.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
    }
  });
  const send = (method, params = {}) =>
    new Promise((ok) => { const id = nextId++; waiting.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (exceptionDetails) {
      throw new Error(`in the page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}\n  at ${Date.now() - started} ms; navigations: ${navigations.join(", ")}`);
    }
    return result?.value;
  };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });

  return {
    send, evaluate, errors, stop,
    /** Opens the app with a query string and waits until the game screen is there. */
    async open(query = "") {
      const url = `http://localhost:${port}/${query ? "?" + query : ""}`;
      // Marks the document that is there now: the screen must come up in a new one.
      await evaluate(`window.__left = true`).catch(() => undefined);
      await send("Page.navigate", { url });
      for (let i = 0; i < 100; i++) {
        // The document must also stay: now and then Chrome loads a freshly opened page a second time.
        if (await evaluate(`!window.__left && location.href === ${JSON.stringify(url)} && !!document.querySelector(".ds-screen") && (window.__seen || !(window.__seen = true))`).catch(() => false)) return;
        await sleep(400);
      }
      throw new Error("the game screen did not come up" + (errors.length ? ":\n  " + errors.join("\n  ") : ""));
    },
    async shot(name) {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, "base64"));
    },
    /** Client position of a logical 320x200 point of the game screen. */
    async clientPoint(x, y) {
      return JSON.parse(await evaluate(`(() => { const r = document.querySelector(".ds-screen").getBoundingClientRect();
        return JSON.stringify({ x: r.left + r.width * ${x / SCREEN.w}, y: r.top + r.height * ${y / SCREEN.h} }); })()`));
    },
    /** A real mouse move, or click, at a client position: Chrome does the hit testing, so anything lying on top gets it. */
    async mouse(at, click = true) {
      const event = (type, extra = {}) => send("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, ...extra });
      await event("mouseMoved");
      if (!click) return;
      await event("mousePressed", { button: "left", buttons: 1, clickCount: 1 });
      await event("mouseReleased", { button: "left", clickCount: 1 });
    },
  };
}
