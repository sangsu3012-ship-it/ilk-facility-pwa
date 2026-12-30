/**
 * ILK 설비·공무 관리 PWA Service Worker (v14 — Supabase + Cloud Vision API)
 *
 *  - CACHE_NAME = 'ilk-facility-pwa-v14'  (새 버전을 올리면 이 이름을 바꾸면 이전 캐시가 자동 삭제됨)
 *  - navigate 요청은 네트워크 우선. 단, res.ok 일 때만 index.html 캐시를 갱신한다.
 *    (오프라인/오류 응답 404·500 을 캐시에 덮어쓰지 않음)
 *  - Supabase API(…supabase.co / functions/v1) 요청은 캐시하지 않는다(항상 최신 데이터).
 */
var CACHE_NAME = 'ilk-facility-pwa-v14';
var SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = req.url || '';

  // Supabase Edge Function / Storage(서명 URL) 요청은 캐시하지 않는다.
  if (url.indexOf('supabase.co') !== -1 || url.indexOf('/functions/v1/') !== -1 || url.indexOf('open-meteo.com') !== -1) {
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put('./index.html', copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html');
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(req, copy);
        });
        return res;
      });
    })
  );
});
