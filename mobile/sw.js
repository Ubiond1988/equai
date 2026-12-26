const CACHE_PREFIX = "equai-mobile-";
const CACHE = "equai-mobile-v6";
const appAsset = (path) => new URL(path, self.registration.scope).href;
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=android-layout-3",
  "./app.js",
  "./avatar.js",
  "./avatar-3d.js",
  "./doctor.js",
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
  // Cache only known app-shell paths. Never cache same-origin API or user data.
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
