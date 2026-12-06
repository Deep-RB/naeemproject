// Network first. Only the app shell is cached; the prototype keeps its data in the browser, never here.
const SHELL = ["./", "app.js", "app.css", "logo-nav-light.png", "logo-nav-dark.png"].map(p => new URL(p, self.registration.scope).href);
self.addEventListener("install", e => e.waitUntil(caches.open("makron-v5").then(c => c.addAll(SHELL))));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !SHELL.includes(e.request.url.split("#")[0])) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open("makron-v5").then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
