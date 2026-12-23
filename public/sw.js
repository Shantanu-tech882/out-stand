const CACHE_NAME = "outstand-v8";

const STATIC_PRECACHE_ASSETS = [
  "/offline",
  "/icon.svg?v=4",
  "/manifest.webmanifest",
  "/apple-touch-icon.png?v=4",
  "/icon-192.png?v=4",
  "/icon-512.png?v=4",
  "/icon-maskable-512.png?v=4",
];

const BYPASS_ROUTE_PREFIXES = [
  "/api",
  "/__/auth",
  "/__/firebase",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
];

function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isStaticAssetRequest(pathname) {
  // Never cache webpack runtime chunks — they change on every compilation.
  if (pathname.startsWith("/_next/static/") && pathname.includes("webpack")) {
    return false;
  }

  if (pathname.startsWith("/_next/static/")) {
    return true;
  }

  return (
    pathname === "/offline" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/icon.svg" ||
    pathname === "/favicon.ico" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/icon-192.png" ||
    pathname === "/icon-512.png" ||
    pathname === "/icon-maskable-512.png"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // 1. Bypass all non-GET requests
  if (request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // 2. Bypass all cross-origin requests (Google OAuth, Firebase Identity/Token endpoints, etc.)
  if (url.origin !== self.location.origin) {
    return;
  }

  // 3. Bypass /api/*, /__/auth/*, and auth/account routes
  if (BYPASS_ROUTE_PREFIXES.some((prefix) => matchesPrefix(url.pathname, prefix))) {
    return;
  }

  // 4. Network-first for document navigations; never cache dynamic HTML pages
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlineFallback = await caches.match("/offline");
        return offlineFallback || Response.error();
      })
    );
    return;
  }

  // 5. Cache-first strictly for same-origin static assets (/_next/static/*, /offline, icons, manifest)
  if (isStaticAssetRequest(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === "basic"
          ) {
            const responseToCache = networkResponse.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, responseToCache))
              .catch(() => {});
          }
          return networkResponse;
        });
      })
    );
    return;
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            "focus" in client &&
            client.url &&
            client.url.startsWith(self.location.origin)
          ) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow("/focus");
        }
        return undefined;
      })
  );
});
