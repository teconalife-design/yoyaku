// オフライン用：アプリの画面を端末に保存し、通信がなくても開けるようにする
var CACHE = "salon-yoyaku-v15";
var FILES = ["./", "index.html", "manifest.json", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // 一時保存された古い版ではなく、必ず最新を取りに行く
      return Promise.all(FILES.map(function (f) {
        return fetch(new Request(f, { cache: "reload" })).then(function (res) { if (res.ok) return c.put(f, res); });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  var isPage = req.mode === "navigate" || /\/(index\.html)?$/.test(new URL(req.url).pathname);

  if (isPage) {
    // アプリ本体：電波があれば最新版（3秒以内）、なければ保存した版
    e.respondWith(caches.open(CACHE).then(function (c) {
      var net = fetch(req, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) c.put("index.html", res.clone());
        return res;
      });
      var timeout = new Promise(function (resolve) { setTimeout(resolve, 3000); });
      return Promise.race([net, timeout]).then(function (res) {
        if (res && res.ok) return res;
        return c.match("index.html").then(function (hit) { return hit || net; });
      }).catch(function () { return c.match("index.html"); });
    }));
    return;
  }

  // アイコンなど：保存した版をすぐ使い、裏で最新に入れ替える
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
