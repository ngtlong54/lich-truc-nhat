/* Service worker: ưu tiên mạng, mất mạng thì dùng bản đã lưu.
   - File cùng trang web: lưu để mở được khi mất mạng.
   - Thư viện CDN (Tailwind, Font Awesome, font, Firebase SDK): cũng được lưu để trang không mất giao diện khi offline.
   - Dữ liệu Firebase Database KHÔNG bị can thiệp (web tự lưu bản sao lịch trong localStorage). */
const CACHE = 'truc-nhat-12a1-v2';

const LOCAL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
const CDN = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
];

/* Chỉ lưu các nguồn tĩnh này (không đụng tới Firebase Database) */
const isStaticCdn = u =>
  u.hostname === 'cdn.tailwindcss.com' ||
  u.hostname === 'cdnjs.cloudflare.com' ||
  u.hostname === 'cdn.jsdelivr.net' ||
  u.hostname === 'fonts.googleapis.com' ||
  u.hostname === 'fonts.gstatic.com' ||
  u.hostname.endsWith('googleusercontent.com') ||
  (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'));

const cacheable = res => res && (res.ok || res.type === 'opaque');

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.all([
      ...LOCAL.map(u => c.add(u).catch(() => {})),
      ...CDN.map(u => c.add(new Request(u, { mode: 'no-cors' })).catch(() => {}))
    ])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !isStaticCdn(url)) return;   /* Firebase Database, YouTube... để nguyên */

  e.respondWith(
    fetch(req)
      .then(res => {
        if (cacheable(res)) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: same }).then(r =>
          r || (same && req.mode === 'navigate' ? caches.match('./index.html') : Response.error())
        )
      )
  );
});
