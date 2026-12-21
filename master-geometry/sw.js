// MASTER GEOMETRY 3D — bộ nhớ đệm ngoại tuyến đơn giản.
// Trang (index.html) đi mạng trước để luôn lấy bản mới; tệp tĩnh có băm tên dùng bộ nhớ đệm trước.
const CACHE = 'mg3d-v1';

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './favicon.svg', './manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (req.mode === 'navigate') {
        e.respondWith(
            fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put('./', copy));
                    return res;
                })
                .catch(() => caches.match('./'))
        );
        return;
    }
    e.respondWith(
        caches.match(req).then(
            (hit) =>
                hit ||
                fetch(req).then((res) => {
                    if (res.ok && (url.pathname.includes('/assets/') || /\.(svg|png|woff2?|webmanifest)$/.test(url.pathname))) {
                        const copy = res.clone();
                        caches.open(CACHE).then((c) => c.put(req, copy));
                    }
                    return res;
                })
        )
    );
});
