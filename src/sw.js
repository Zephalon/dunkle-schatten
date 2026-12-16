// The service worker of the built game; tools/offline.mjs puts VERSION, PACK
// and NEWS in front of it. It keeps every file of the build in a cache of its
// version, so that the game runs offline, and answers from there. The files
// come in one request, as the pack the build writes: a server may lock out a
// client that asks for a thousand files at once. A new version waits beside
// the running one until the page asks for it (src/ui/update.ts).
// tools/docs/remake/KONZEPT.md, "Offline und neue Versionen".
/* global VERSION, PACK, NEWS */
const PREFIX = "dunkle-schatten-";
const CACHE = PREFIX + VERSION;
/** Every address of the game is this one page; it reads its parameters itself. */
const PAGE = "/index.html";
/** What the page sends: the player wants the waiting version, or asks what is new in it (answered on the port sent along). */
const ASK = { activate: "activate", news: "news" };

/** Fetches the pack and puts its files into the cache; the format is described in tools/offline.mjs. */
async function fill() {
  // Past the browser's HTTP cache: the pack keeps its name between versions.
  const response = await fetch(PACK, { cache: "reload" });
  if (!response.ok) throw new Error(`${PACK}: ${response.status}`);
  const pack = await response.arrayBuffer();
  const indexLength = new DataView(pack).getUint32(0, true);
  const { version, files } = JSON.parse(new TextDecoder().decode(new Uint8Array(pack, 4, indexLength)));
  // A release that came between this worker and its pack: the next visit installs the newer worker.
  if (version !== VERSION) throw new Error(`${PACK} is version ${version}, not ${VERSION}`);
  const cache = await caches.open(CACHE);
  let at = 4 + indexLength;
  for (const [url, type, size] of files) {
    await cache.put(url, new Response(pack.slice(at, at + size), { headers: { "Content-Type": type, "Content-Length": String(size) } }));
    at += size;
  }
}

self.addEventListener("install", (event) => {
  // A cache filled half is no version: it goes, and the next visit tries again.
  event.waitUntil(fill().catch((error) => caches.delete(CACHE).then(() => Promise.reject(error))));
});

self.addEventListener("activate", (event) => {
  const stale = (key) => key.startsWith(PREFIX) && key !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter(stale).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === ASK.activate) self.skipWaiting();
  if (event.data === ASK.news) event.ports[0]?.postMessage(NEWS);
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const key = request.mode === "navigate" ? PAGE : url.pathname;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key))
      .then((hit) => hit ?? fetch(request)),
  );
});
