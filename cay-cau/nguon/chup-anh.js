// node chup-anh.js
// Ảnh xem trước của trang mô phỏng (thẻ chia sẻ og:image và ảnh trong mục Dự án): ../cay-cau-mo-phong.jpg, 1280 × 800.
// Mở ../index.html?anh (chế độ chụp: chỉ khung 3D, chân cầu ở chỗ ngắn nhất, góc nhìn rộng) qua một máy chủ tĩnh nhỏ ở gốc repo,
// lắp xong cây cầu và đặt anh Shiper giữa cầu. three.js và KaTeX lấy từ node_modules; phông chữ tải từ Google Fonts.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const NM = path.join(__dirname, 'node_modules');
const OUT = path.join(__dirname, '..', 'cay-cau-mo-phong.jpg');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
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
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    // https://cdn.jsdelivr.net/npm/three@0.160.0/… và …/katex@0.16.11/… → node_modules
    await ctx.route(/cdn\.jsdelivr\.net\/npm\/(three@0\.160\.0|katex@0\.16\.11)\//, async (route, req) => {
      const m = req.url().match(/npm\/(three|katex)@[\d.]+\/([^?#]*)/), f = m && path.join(NM, m[1], m[2]);
      if (!f || !fs.existsSync(f)) return route.continue();
      route.fulfill({ status: 200, headers: { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(f) });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/cay-cau/?anh`);
    await page.waitForFunction(() => window.SIM && document.fonts.status === 'loaded', null, { timeout: 180000 });
    await page.waitForTimeout(1500);
    // cầu lắp xong, anh Shiper đang ở giữa cầu (cùng cách tính với chup-web.js)
    await page.evaluate(() => {
      const f = x => -2 * x ** 3 + 6 * x ** 2, xp = SIM.cur.xp, S1 = SIM.world.PATH_S1;
      const P = [10 * xp, -10 * f(xp)], Q = [10 * (2 - xp), -10 * (10 - f(xp))], d = Math.hypot(P[0] - Q[0], P[1] - Q[1]);
      const toQ = 9 + Math.hypot(S1[0] - Q[0], S1[1] - Q[1]);
      SIM.stopDemo(); SIM.hold(true); SIM.startBuild(); SIM.seekBuild(2.6 + 0.4 + (toQ + (d + 0.6) * 0.5) / 3.4);
      SIM.look({ tx: 10, ty: 0.6, tz: -50.4, az: -0.45, el: 0.42, d: 30 });  // cận cảnh cây cầu từ phía tây nam (vườn rau ở gần), K ở giữa khung
    });
    await page.waitForTimeout(4000);                      // để mặt nước, bóng và nhãn ổn định
    await page.screenshot({ path: OUT, type: 'jpeg', quality: 90 });
    console.log('ảnh xem trước →', OUT);
  } finally {
    await browser.close(); srv.close();
  }
});
