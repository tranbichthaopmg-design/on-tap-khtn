// Service worker: app shell precached; videos/posters cached on first view and served with Range support.
const V = "202612010401";
const SHELL = ["./", "index.html", "app.js", "data.js", "fonts.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
const SC = "shell-" + V, MC = "media-v1";
self.addEventListener("install", e => { e.waitUntil(caches.open(SC).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("shell-") && k !== SC).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function media(req) {
  const url = req.url.split("#")[0], c = await caches.open(MC);
  let r = await c.match(url);
  if (!r) {
    const full = await fetch(url);
    if (!full.ok) return full;
    // cache in background, answer now
    c.put(url, full.clone()).catch(() => {});
    r = full;
    if (!req.headers.get("range")) return r;
    r = await new Response(await r.blob(), {headers: r.headers});
  }
  const range = req.headers.get("range");
  if (!range) return r;
  const buf = await r.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let s = m && m[1] ? +m[1] : 0, en = m && m[2] ? +m[2] : size - 1;
  en = Math.min(en, size - 1);
  return new Response(buf.slice(s, en + 1), {status: 206, headers: {
    "Content-Type": r.headers.get("Content-Type") || "video/mp4", "Content-Range": `bytes ${s}-${en}/${size}`,
    "Content-Length": String(en - s + 1), "Accept-Ranges": "bytes"}});
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/v/")) { e.respondWith(media(e.request)); return; }
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request).catch(() => e.request.mode === "navigate" ? caches.match("index.html") : Response.error())));
});
