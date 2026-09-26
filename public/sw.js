const CACHE_NAME = "smartstudy-v1";
const STATIC_ASSETS = ["/", "/offline", "/favicon.ico"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // CRITICAL SECURITY RULE: NEVER CACHE API REQUESTS OR NON-GET REQUESTS
  if (url.pathname.startsWith("/api/") || request.method !== "GET") {
    return;
  }

  // Network-First for HTML navigation requests
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match("/offline") || caches.match("/");
      })
    );
    return;
  }

  // Cache-First for static assets (scripts, styles, images, fonts)
  // Never cache webpack runtime chunks — they change on every recompilation
  // and a stale webpack.js causes "Cannot read properties of undefined (reading 'call')"
  if (url.pathname.startsWith("/_next/static/") && url.pathname.includes("webpack")) {
    return; // let the network handle webpack runtime chunks directly
  }
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".css") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("gstatic.com")
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }
});
