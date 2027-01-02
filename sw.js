/**
 * ILK 설비·공무 관리 PWA Service Worker (v34 — 레벨별 완전 개별 구동·Lv.2 동파 기록 슬림·TTL 캐시·이력 탭 제거)
 *
 *  - CACHE_NAME = 'ilk-facility-pwa-v34'
 *  - install 시 HTTP 캐시 무시(cache: 'reload')로 최신 파일만 저장
 *  - activate 시 v34 이외의 모든 구버전 캐시(v1~v33) 자동 삭제
 *  - navigate 및 index.html / manifest.json 은 항상 네트워크 우선
 */
var CACHE_NAME = 'ilk-facility-pwa-v34';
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
      return Promise.all(
        SHELL_ASSETS.map(function (asset) {
          return fetch(new Request(asset, { cache: 'reload' })).then(function (res) {
            if (res && res.ok) return cache.put(asset, res);
          }).catch(function () {});
        })
      );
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

  // Supabase API / Storage / 날씨 API / 업데이트 상태(status.json)는 절대 캐시하지 않음
  if (url.indexOf('supabase.co') !== -1 || url.indexOf('/functions/v1/') !== -1 || url.indexOf('open-meteo.com') !== -1 || url.indexOf('status.json') !== -1) {
    return;
  }

  // HTML / manifest / navigate 요청은 항상 네트워크 우선 (캐시 찌꺼기 방지)
  if (req.mode === 'navigate' || url.indexOf('index.html') !== -1 || url.indexOf('manifest.json') !== -1) {
    event.respondWith(
      fetch(new Request(req.url, { cache: 'no-cache' })).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req.mode === 'navigate' ? './index.html' : req, copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match(req.mode === 'navigate' ? './index.html' : req);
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
