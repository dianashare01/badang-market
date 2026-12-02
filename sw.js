/* 한 번 열린 뒤에는 통신이 끊겨도 화면 이동과 도장 적립이 되게 담아 둡니다 (전달서 11쪽).
   고친 내용을 바로 내보내려면 아래 CACHE 의 숫자를 올리세요. */

var CACHE = 'badang-v2';

/* 미리 담아 두는 것 — 뼈대와 설정 */
var CORE = [
  './',
  './assets/app.css',
  './assets/app.js',
  './config/content.json'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 통신이 되면 새것을 쓰고, 안 되면 담아 둔 것을 씁니다.
   도장 주소(/s/…)도 한 번 열린 적이 있으면 통신 없이 다시 열립니다. */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      })
      .catch(function () {
        return caches.match(e.request).then(function (hit) {
          return hit || caches.match('./');
        });
      })
  );
});
