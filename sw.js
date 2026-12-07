/* Bütçem: uygulama dosyalarını telefonda saklar, internet yokken de açılır.
   İnternet varken her açılışta güncel dosyaları alır. Kayıtlarına dokunmaz. */
const CACHE = "butcem-v3";
const DOSYALAR = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  /* cache: "reload" → tarayıcının eski kopyası değil, sitedeki en güncel dosyalar alınsın */
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(DOSYALAR.map(u => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const sureli = (p, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error("zaman aşımı")), ms);
  p.then(v => { clearTimeout(t); ok(v); }, err => { clearTimeout(t); no(err); });
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  /* Telefondaki kopya yazılıp bitene kadar beklenir; yoksa yazma yarıda kesilip eski sürüm kalabiliyordu. */
  let kayit = Promise.resolve();
  const ag = fetch(r).then(res => {
    if (res && res.ok) { const kopya = res.clone(); kayit = caches.open(CACHE).then(c => c.put(r, kopya)).catch(() => {}); }
    return res;
  });
  e.waitUntil(ag.then(() => kayit, () => {}));
  const kopyadan = async () => {
    const c = await caches.open(CACHE);
    return (await c.match(r, { ignoreSearch: true }))
      || (r.mode === "navigate" ? (await c.match("./index.html")) || (await c.match("./")) : null);
  };
  e.respondWith((async () => {
    try {
      const res = await sureli(ag, 3000);
      if (res.ok) return res;
      return (await kopyadan()) || res;   /* site kapalıysa telefondaki kopya açılır */
    } catch (err) {
      return (await kopyadan()) || ag;
    }
  })());
});
