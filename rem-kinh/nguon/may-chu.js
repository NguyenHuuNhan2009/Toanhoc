// Máy chủ tĩnh nhỏ ở thư mục gốc repo + chuyển hướng CDN về node_modules, dùng cho chup-web.js, chup-anh.js và trang thử.
// Trang nạp xe-3d.js bằng import nên phải mở qua http. three.js, KaTeX và phông chữ lấy từ node_modules
// (cùng phiên bản với trang) nên chụp không cần mạng.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const NM = path.join(__dirname, 'node_modules');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, path.normalize(p));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

// https://cdn.jsdelivr.net/npm/three@0.160.0/… và …/katex@0.16.11/… → node_modules/three/…, node_modules/katex/…
// https://fonts.googleapis.com/css2?… → @font-face của @fontsource (Be Vietnam Pro, Playfair Display nghiêng, JetBrains Mono)
async function routeCDN(ctx, srv) {
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/(three@0\.160\.0|katex@0\.16\.11)\//, async (route, req) => {
    const m = req.url().match(/npm\/(three|katex)@[\d.]+\/([^?#]*)/);
    const f = m && path.join(NM, m[1], m[2]);
    if (!f || !fs.existsSync(f)) return route.continue();
    route.fulfill({ status: 200, headers: { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(f) });
  });
  const base = `http://127.0.0.1:${srv.address().port}/rem-kinh/nguon/node_modules/@fontsource`;
  const css = [['be-vietnam-pro', ['300', '400', '500', '600', '800']], ['playfair-display', ['400-italic']], ['jetbrains-mono', ['400']]]
    .flatMap(([pkg, ws]) => ws.map(w => fs.readFileSync(path.join(NM, '@fontsource', pkg, w + '.css'), 'utf8').replace(/url\(\.\/files\//g, `url(${base}/${pkg}/files/`)))
    .join('\n');
  await ctx.route(/fonts\.googleapis\.com\//, route => route.fulfill({ status: 200, headers: { 'Content-Type': 'text/css', 'Access-Control-Allow-Origin': '*' }, body: css }));
  await ctx.route(/fonts\.gstatic\.com\//, route => route.abort());
}

module.exports = { serve, routeCDN, ROOT, NM, MIME };
