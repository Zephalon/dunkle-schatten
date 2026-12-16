// The service worker of the built game; tools/offline.mjs puts VERSION,
// FILES and NEWS in front of it. It keeps every file of the build in a cache of its
// version, so that the game runs offline, and answers from there. A new version
// waits beside the running one until the page asks for it (src/ui/update.ts).
// tools/docs/remake/KONZEPT.md, "Offline und neue Versionen".
/* global VERSION, FILES, NEWS */
const PREFIX = "dunkle-schatten-";
const CACHE = PREFIX + VERSION;
/** Every address of the game is this one page; it reads its parameters itself. */
const PAGE = "/index.html";
/** What the page sends: the player wants the waiting version, or asks what is new in it (answered on the port sent along). */
const ASK = { activate: "activate", news: "news" };

self.addEventListener("install", (event) => {
  // Past the browser's HTTP cache: the extracted assets keep their names between versions.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" })))));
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
