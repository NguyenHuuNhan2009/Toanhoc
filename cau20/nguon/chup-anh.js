// node chup-anh.js
// Ảnh xem trước của trang mô phỏng (thẻ chia sẻ og:image và ảnh trong mục Dự án): ../cau20-mo-phong.jpg, 1280 × 800.
// Mở ../index.html?anh (chế độ chụp: chỉ khung 3D, điểm rẽ tối ưu, góc nhìn đẹp) qua một máy chủ tĩnh nhỏ ở gốc repo.
// Cần mạng: trang nạp three.js, KaTeX và phông chữ từ CDN.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, '..', 'cau20-mo-phong.jpg');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const srv = http.createServer((req, rsp) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
  rsp.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(rsp);
});

srv.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/cau20/?anh`);
    await page.waitForFunction(() => window.SIM && document.fonts.status === 'loaded', null, { timeout: 180000 });
    await page.waitForTimeout(5000);                      // để cát, bóng và nhãn ổn định
    await page.screenshot({ path: OUT, type: 'jpeg', quality: 90 });
    console.log('ảnh xem trước →', OUT);
  } finally {
    await browser.close(); srv.close();
  }
});
