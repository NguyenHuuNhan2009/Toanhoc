/* Service worker của NOVA MUSIC (phạm vi: thư mục nova-music/) — cho phép cài như ứng dụng và mở khi mất mạng.
   - Trang HTML: lấy bản mới từ mạng trước, mất mạng thì dùng bản đã lưu.
   - assets/ (tên file có mã băm, không bao giờ đổi nội dung): dùng bản đã lưu, chỉ tải một lần.
   - Ảnh, biểu tượng, manifest: dùng bản đã lưu, cập nhật ngầm.
   - Nhạc (yêu cầu theo đoạn / Range), YouTube, Spotify, mọi máy chủ khác: không can thiệp. */
const SHELL = 'nova-shell-v1';
const ASSETS = 'nova-assets-v1';
const MAX_ASSETS = 80;

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(SHELL)
            .then((c) => Promise.all(['./', './manifest.webmanifest', './icons/icon-192.png', './favicon.svg'].map((u) => c.add(u).catch(() => null))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nova-') && k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

async function trim(cache) {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - MAX_ASSETS; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    const scope = new URL(self.registration.scope);
    if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
    if (req.headers.has('range') || req.destination === 'audio' || req.destination === 'video') return;

    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req, { cache: 'no-cache' })
                .then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(SHELL).then((c) => c.put('./', copy));
                    }
                    return res;
                })
                .catch(() => caches.open(SHELL).then((c) => c.match('./')).then((r) => r || Response.error()))
        );
        return;
    }

    const rel = url.pathname.slice(scope.pathname.length);
    if (rel.startsWith('assets/')) {
        event.respondWith(
            caches.open(ASSETS).then((cache) =>
                cache.match(req).then(
                    (hit) =>
                        hit ||
                        fetch(req).then((res) => {
                            if (res.ok) cache.put(req, res.clone()).then(() => trim(cache));
                            return res;
                        })
                )
            )
        );
        return;
    }

    if (/\.(png|jpe?g|webp|svg|webmanifest|json|woff2?)$/i.test(rel)) {
        event.respondWith(
            caches.open(SHELL).then((cache) =>
                cache.match(req).then((hit) => {
                    const net = fetch(req)
                        .then((res) => {
                            if (res.ok) cache.put(req, res.clone());
                            return res;
                        })
                        .catch(() => hit);
                    return hit || net;
                })
            )
        );
    }
});
