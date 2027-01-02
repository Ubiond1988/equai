const CACHE_PREFIX = "equai-mobile-";
const CACHE = "equai-mobile-v29";
const appAsset = (path) => new URL(path, self.registration.scope).href;
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=device-media-hub-2",
  "./visual-lab.css?v=matrix-cinematic-1",
  "./app.js",
  "./analytics.js",
  "./core.mjs",
  "./math-engine.mjs",
  "./project-memory.mjs",
  "./local-provider.mjs",
  "./sse.mjs",
  "./web-search.mjs",
  "./web-search-outcome.mjs",
  "./p2p.mjs",
  "./device-capabilities.mjs?v=device-capabilities-1",
  "./native-device.mjs?v=android-native-1",
  "./native-device-facade.mjs",
  "./device-hub.mjs?v=device-media-hub-4",
  "./avatar.js",
  "./native-voice.js",
  "./avatar-3d.js",
  "./doctor.js",
  "./project-manager.js",
  "./project-manager.css",
  "./avatar-face.svg",
  "./icon.svg",
  "./manifest.webmanifest"
].map(appAsset);
const STATIC_ASSET_PATHS = new Set(APP_SHELL.map(asset => new URL(asset).pathname));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  // Never intercept third-party requests or paths outside EquaAI mobile scope.
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  // Only cache the declared app shell. Never cache API or authenticated responses.
  if (!STATIC_ASSET_PATHS.has(url.pathname) || request.headers.has("Authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(appAsset("./index.html"), response.clone());
        }
        return response;
      } catch {
        return (await caches.match(appAsset("./index.html"))) ||
          new Response("EquaAI non è disponibile offline.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return new Response("Risorsa non disponibile offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
