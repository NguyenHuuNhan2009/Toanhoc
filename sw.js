/* Service worker — cài trang như ứng dụng:
   - Trang HTML, CSS, JS: lấy bản mới từ mạng trước (luôn hỏi lại máy chủ), mất mạng thì dùng bản đã lưu
   - Ảnh / biểu tượng / JSON: dùng bản đã lưu, cập nhật ngầm
   - Nhạc, video, thư viện CDN (Three.js, phông chữ): không can thiệp */
const CACHE = 'nhn-portfolio-v20261204b';
const CORE = [
    './',
    './assets/css/style.css',
    './assets/js/main.js',
    './assets/js/data.js',
    './assets/js/icons.js',
    './assets/js/orbital.js',
    './assets/js/math3d.js',
    './assets/js/fourier.js',
    './manifest.webmanifest',
    './assets/img/favicon.svg',
    './assets/img/icon-192.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

function networkFirst(req, key) {
    return fetch(req, { cache: 'no-cache' })
        .then((res) => {
            if (res.ok) {
                const copy = res.clone();
                caches.open(CACHE).then((cache) => cache.put(key || req, copy));
            }
            return res;
        })
        .catch(() => caches.match(key || req, { ignoreSearch: !key }).then((r) => r || caches.match('./')));
}

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    if (req.mode === 'navigate') {
        // Chỉ trang chủ được lưu dưới khoá './'; trang con (cau2/, khao-sat/, cyber-midnight.html) lưu theo địa chỉ riêng
        const home = new URL('./', self.registration.scope).pathname;
        const isHome = url.pathname === home || url.pathname === home + 'index.html';
        event.respondWith(networkFirst(req, isHome ? './' : null));
        return;
    }

    if (/\.(css|js)$/i.test(url.pathname)) {
        event.respondWith(networkFirst(req));
        return;
    }

    if (/\.(png|jpg|jpeg|webp|svg|json|webmanifest)$/i.test(url.pathname)) {
        event.respondWith(
            caches.open(CACHE).then((cache) =>
                cache.match(req).then((cached) => {
                    const network = fetch(req)
                        .then((res) => {
                            if (res.ok) cache.put(req, res.clone());
                            return res;
                        })
                        .catch(() => cached);
                    return cached || network;
                })
            )
        );
    }
});
