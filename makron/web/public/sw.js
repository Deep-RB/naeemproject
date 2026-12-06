// Network first. Only the app shell is cached; API data and private files are never stored.
const SHELL = ["/", "/app.js", "/app.css", "/logo-nav-light.png", "/logo-nav-dark.png"];
self.addEventListener("install", e => e.waitUntil(caches.open("makron-v4").then(c => c.addAll(SHELL))));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !SHELL.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open("makron-v4").then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
