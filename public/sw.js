const CACHE_NAME = "lakh-ki-chudhiya-public-v1";
const STATIC_URLS = ["/offline.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_URLS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/account") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname === "/cart" ||
    url.pathname.startsWith("/checkout") ||
    url.pathname.startsWith("/order/") ||
    request.headers.has("authorization") ||
    request.headers.has("cookie")
  ) {
    return;
  }

  if (url.pathname === "/offline.html") {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
  }
});
