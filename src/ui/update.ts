// Offline play and the notice of a new version (tools/docs/remake/KONZEPT.md,
// "Offline und neue Versionen"): registers the service worker of the build
// (src/sw.js, only in the built game) and tells the frame when a new version
// waits, with what is new in it (CHANGELOG.md). The first visit fills the
// cache without a word; only a page that runs on an older version is offered
// the newer one.
import { useSyncExternalStore } from "react";
import { UPDATE_CHECK_MS } from "./keys";

const WORKER_URL = "/sw.js";
/** The messages src/sw.js answers. */
const ASK = { activate: "activate", news: "news" } as const;

/** The newest section of CHANGELOG.md, if it belongs to the waiting version. */
export type News = { version: string; items: string[] };
/** `apply` loads the new version. */
export type Update = { apply: () => void; news: News | null };

let update: Update | null = null;
const listeners = new Set<() => void>();
const set = (next: Update) => {
  update = next;
  for (const listener of listeners) listener();
};
const reload = () => window.location.reload();

/** What `worker` says is new; null if it says nothing. */
function newsOf(worker: ServiceWorker): Promise<News | null> {
  const { port1, port2 } = new MessageChannel();
  const answer = new Promise<News | null>((done) => (port1.onmessage = (event: MessageEvent<News | null>) => done(event.data ?? null)));
  worker.postMessage(ASK.news, [port2]);
  return answer;
}
/** Offers `apply`, and the news of `worker` as soon as it has given them. */
function offer(apply: () => void, worker: ServiceWorker | null) {
  set({ apply, news: null });
  worker && void newsOf(worker).then((news) => update?.apply === apply && set({ apply, news }));
}

export function registerWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;
  const hadWorker = Boolean(serviceWorker.controller);
  let asked = false;
  serviceWorker.addEventListener("controllerchange", () => {
    if (!hadWorker) return;
    // Another tab took the new version: this one still runs the old code, so it offers a plain reload.
    if (asked) reload();
    else offer(reload, serviceWorker.controller);
  });
  window.addEventListener("load", () => {
    serviceWorker.register(WORKER_URL).then((registration) => {
      const waits = (worker: ServiceWorker) => {
        const apply = () => {
          asked = true;
          worker.postMessage(ASK.activate);
        };
        offer(apply, worker);
      };
      if (registration.waiting && hadWorker) waits(registration.waiting);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && serviceWorker.controller) waits(worker);
        });
      });
      // A long game looks again now and then, and when the page comes back into view; offline it tries later.
      const check = () => void registration.update().catch(() => undefined);
      window.setInterval(check, UPDATE_CHECK_MS);
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
    }, (error: Error) => console.warn(`Offline-Modus nicht verfügbar: ${error.message}`));
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** The waiting version, or null. */
export const useUpdate = () => useSyncExternalStore(subscribe, () => update);
