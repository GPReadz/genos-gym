// Keeps Geno's Gym opening when the gym's signal is bad.
// Always tries the network first (so updates show up right away) and falls back to the saved copy.
const CACHE = "genos-gym-v2";
const SHELL = ["./", "index.html", "config.js", "vendor/supabase-2.116.0.js", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png", "widget/genos-gym-scripting.tsx"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if(e.request.method !== "GET" || url.origin !== location.origin) return;
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : undefined));
  e.respondWith(new Promise(resolve => {
    let settled = false;
    const finish = r => { if(!settled && r){ settled = true; resolve(r); } };
    // On a weak connection, show the saved copy after 3.5 seconds instead of waiting.
    const timer = setTimeout(() => cached().then(finish), 3500);
    fetch(e.request).then(r => {
      clearTimeout(timer);
      if(r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      finish(r);
    }).catch(() => {
      clearTimeout(timer);
      cached().then(r => { if(!settled){ settled = true; resolve(r || Response.error()); } });
    });
  }));
});
