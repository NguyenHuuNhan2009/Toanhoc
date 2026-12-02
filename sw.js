/* Service worker cho "cài trang như ứng dụng":
   - Trang chính: lấy bản mới từ mạng trước, mất mạng thì dùng bản đã lưu (không bao giờ kẹt bản cũ)
   - Ảnh/biểu tượng/bản đồ nhịp nhỏ: dùng bản lưu, cập nhật ngầm
   - Nhạc, video, thư viện CDN: KHÔNG can thiệp (giữ nguyên khả năng tua & phát trực tiếp) */
const CACHE = 'huunhan-v20261202c';
const CORE = ['./', './manifest.webmanifest', './media/icon-192.png', './media/icon-512.png', './media/beats.json', './media/eye-video-ngang-poster.jpg'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (req.mode === 'navigate') {
        // Chỉ trang chủ mới được lưu vào khoá './'; trang con (vd. cau2/ trong khung nhúng) lưu riêng theo địa chỉ của nó
        const home = new URL('./', self.registration.scope).pathname;
        const isHome = url.pathname === home || url.pathname === home + 'index.html';
        event.respondWith(
            // cache: 'no-cache' = luôn hỏi lại máy chủ (ETag), không dùng bản cũ trong bộ đệm HTTP 10 phút của GitHub Pages
            fetch(req, { cache: 'no-cache' })
                .then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE).then((cache) => cache.put(isHome ? './' : req, copy));
                    }
                    return res;
                })
                .catch(() => caches.match(isHome ? './' : req).then((r) => r || caches.match('./')))
        );
        return;
    }
    if (/\.(png|jpg|jpeg|webp|json|webmanifest)$/i.test(url.pathname)) {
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
