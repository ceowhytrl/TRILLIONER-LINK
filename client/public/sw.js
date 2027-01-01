const SHELL_CACHE = "trillioner-link-shell-v5";
const SHELL_ROUTES = ["/", "/videos", "/shorts", "/offline-videos", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ROUTES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Pages/HTML: network first so a new deploy shows immediately;
  // the cached shell is only an offline fallback.
  if (event.request.mode === "navigate" || requestUrl.pathname === "/" || !requestUrl.pathname.includes(".")) {
    event.respondWith(fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        void caches.open(SHELL_CACHE).then((cache) => cache.put("/", copy));
      }
      return response;
    }).catch(() => caches.match("/")));
    return;
  }

  // Hashed build assets and static files: cache first.
  event.respondWith(caches.match(event.request).then((cached) => cached ?? fetch(event.request).then((response) => {
    if (response.ok && (requestUrl.pathname.startsWith("/assets/") || SHELL_ROUTES.includes(requestUrl.pathname))) {
      const copy = response.clone();
      void caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, copy));
    }
    return response;
  })));
});
