// node chup-web.js
// Chụp TRANG MÔ PHỎNG THẬT (../index.html) ở khổ điện thoại 390 px cho đoạn "Giới thiệu web" của video.
// Mỗi ảnh là đúng phần trang mà màn hình điện thoại thấy (cao VIEW px CSS, dưới thanh địa chỉ), hoặc một dải dài để cuộn.
// Ra: web/*.jpg + web/web.json (vùng cắt, vị trí ngón tay, độ dài cầu của từng khung) và web-data.js → video.js đọc.
// Trang nạp song-3d.js bằng import nên phải mở qua http: script tự dựng một máy chủ tĩnh nhỏ ở thư mục gốc repo.
// three.js và KaTeX lấy từ node_modules (cùng phiên bản với trang) nên không cần CDN; phông chữ vẫn tải từ Google Fonts.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const VW = 390, VIEW = 750, DSF = 1.5;              // 390 × 750 px CSS → ảnh 585 × 1125
const OUT = path.join(__dirname, 'web');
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
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}
// https://cdn.jsdelivr.net/npm/three@0.160.0/… và …/katex@0.16.11/… → node_modules/three/…, node_modules/katex/…
async function routeCDN(ctx) {
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/(three@0\.160\.0|katex@0\.16\.11)\//, async (route, req) => {
    const m = req.url().match(/npm\/(three|katex)@[\d.]+\/([^?#]*)/);
    const f = m && path.join(NM, m[1], m[2]);
    if (!f || !fs.existsSync(f)) return route.continue();
    route.fulfill({ status: 200, headers: { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(f) });
  });
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const PAGE = `http://127.0.0.1:${srv.address().port}/cay-cau/?q=0`;   // q=0: chất lượng cao nhất, không tự hạ
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // khung nhìn rất cao: cả trang nằm trong màn hình → khung 3D và đồ thị luôn được vẽ, cắt vùng nào cũng được
  const ctx = await browser.newContext({ viewport: { width: VW, height: 5600 }, deviceScaleFactor: DSF });
  await routeCDN(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(PAGE);
  await page.waitForFunction(() => window.SIM && window.katex && document.fonts.status === 'loaded', null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  // giữ đúng bố cục điện thoại cao 844 px (khung 3D = 64vh = 540 px); tắt hiệu ứng chuyển CSS, thông báo nổi, gợi ý
  await page.addStyleTag({ content: `.stage{height:540px!important;min-height:0!important}.toast,.hint{display:none!important}*{transition:none!important}` });
  await page.evaluate(() => { SIM.stopDemo(); SIM.hold(true); window.dispatchEvent(new Event('resize')); });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const frames = (n = 4) => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const rect = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom }; }, sel);
  const center = async sel => { const r = await rect(sel); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  // vị trí màn hình (px CSS của trang) của vòng vàng P: chiếu điểm 3D bằng ma trận của máy quay trang
  const pScreen = () => page.evaluate(() => {
    const c = SIM.camera, xp = SIM.cur.xp, f = x => -2 * x ** 3 + 6 * x ** 2;
    c.updateMatrixWorld(); const v = c.matrixWorldInverse.elements, p = c.projectionMatrix.elements;
    const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w];
    const e = mul(v, 10 * xp, 0.18, -10 * f(xp), 1), q = mul(p, ...e);
    const r = document.getElementById('gl').getBoundingClientRect();
    return { x: r.left + (q[0] / q[3] * 0.5 + 0.5) * r.width, y: r.top + (-q[1] / q[3] * 0.5 + 0.5) * r.height };
  });
  const meta = { VW, VIEW, DSF, shots: {} };
  let nImg = 0;
  const shot = async (name, top, h = VIEW, extra = {}) => {
    const file = `${name}.jpg`;
    await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 90, clip: { x: 0, y: Math.round(top), width: VW, height: Math.round(h) } });
    meta.shots[name] = { file, top: Math.round(top), h: Math.round(h), ...extra }; nImg++;
  };
  const hudL = () => page.evaluate(() => document.getElementById('hudL').textContent.trim());

  // vùng nhìn (tọa độ trang, px CSS)
  const stage = await rect('#stage');
  const V_STAGE = stage.y - 8;                                   // khung 3D + dải điều khiển
  const V_STEPS = (await rect('#stepsCard')).y - 8;              // thẻ "Xem theo từng bước giải"
  meta.views = { V_STAGE, V_STEPS };

  // 0. đầu trang (cuộn từ 0 xuống khung 3D): góc nhìn 3D, chân cầu P ở xa chỗ ngắn nhất
  const XA = 1.74;
  await page.evaluate(x => { SIM.setView('3d', true); SIM.setXp(x, true); }, XA);
  await frames(8);
  await shot('dau', 0, V_STAGE + VIEW);

  // 1. kéo chân cầu P dọc bờ: xP = 1,74 → x₀ (cầu ngắn nhất); ngón tay đặt đúng trên vòng vàng P
  const X_OPT = await page.evaluate(() => SIM.X_OPT), keo = [], NK = 36;
  for (let i = 0; i <= NK; i++) {
    const u = i / NK, x = XA + (X_OPT - XA) * (1 - Math.pow(1 - u, 1.7));
    await page.evaluate(x => SIM.setXp(x, true), x); await frames(3);
    const pp = await pScreen();
    const name = `keo_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { x, L: await hudL(), finger: { x: pp.x, y: pp.y - V_STAGE } }); keo.push(name);
  }
  meta.keo = keo;

  // 2. bấm "Xoay 180° quanh K": hai bờ xoay quanh tâm K, trùng khít lên nhau (tua từng nấc)
  const bR = await center('#rotBtn'); meta.tapRot = { x: bR.x, y: bR.y - V_STAGE };
  await page.evaluate(() => document.getElementById('rotBtn').click());
  const rot = [], NR = 32;
  for (let i = 0; i <= NR; i++) {
    await page.evaluate(u => SIM.seekRot(u), 1.24 * i / NR); await frames(3);
    const name = `rot_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { u: 1.24 * i / NR }); rot.push(name);
  }
  meta.rot = rot;
  await page.evaluate(() => SIM.seekRot(2)); await frames(3);

  // 3. bấm "Xây cầu & chạy qua": máy quay bay tới cận cảnh cầu, ván lắp dần, anh Shiper chạy xe qua
  //    nửa đầu: lắp cầu (0 → 3 s của trang); nửa sau: đoạn xe tới đầu cầu Q → qua cầu → sang vườn S₂
  const bB = await center('#buildBtn'); meta.tapBuild = { x: bB.x, y: bB.y - V_STAGE };
  await page.evaluate(() => document.getElementById('buildBtn').click());
  const geo = await page.evaluate(() => {
    const f = x => -2 * x ** 3 + 6 * x ** 2, xp = SIM.cur.xp, S1 = SIM.world.PATH_S1;
    // chân cầu Q đối xứng với P qua K(1; 5) → Q(2 − xp; 10 − f(xp))
    const P = [10 * xp, -10 * f(xp)], Q = [10 * (2 - xp), -10 * (10 - f(xp))], d = Math.hypot(P[0] - Q[0], P[1] - Q[1]);
    const gate = [S1[0], S1[1]], toQ = 9 + Math.hypot(gate[0] - Q[0], gate[1] - Q[1]);
    return { toQ, toP: toQ + d + 0.6 };
  });
  const B0 = 3.0, RV = 3.4, s0 = geo.toQ - 6, s1 = geo.toP + 4.5;
  const xay = [], NB = 40;
  for (let i = 0; i <= NB; i++) {
    const u = i / NB, tt = u < 0.5 ? B0 * u / 0.5 : B0 + 0.4 + (s0 + (s1 - s0) * (u - 0.5) / 0.5) / RV;
    await page.evaluate(([tt, uc]) => { SIM.seekCam(uc); SIM.seekBuild(tt); }, [tt, Math.min(1, tt / 1.5)]); await frames(3);
    const name = `xay_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { tt }); xay.push(name);
  }
  meta.xay = xay;
  meta.outro = xay[Math.round(NB * 0.86)];                        // ảnh nhỏ ở phần kết: cầu xong, xe đang qua
  meta.shots[meta.outro].cy = 270;                                // tâm vùng cắt (px CSS, trong ảnh) — giữa khung 3D
  await page.evaluate(() => SIM.seekBuild(1e3)); await frames(4);

  // 4. cuộn xuống phần lời giải từng bước, chạm thẻ Casio rồi thẻ Bẫy
  await shot('cuon_buoc', V_STAGE, V_STEPS + VIEW - V_STAGE);
  const tabs = [];
  for (const i of [6, 7]) {
    const sel = `#tabs > button:nth-child(${i + 1})`;
    await page.evaluate(s => { const b = document.querySelector(s), p = b.parentElement; p.scrollLeft = Math.max(0, b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2); }, sel);
    await frames(2);
    const c = await center(sel);
    await shot(`buoc_${i}_a`, V_STEPS);
    await page.evaluate(s => document.querySelector(s).click(), sel);
    await page.evaluate(() => SIM.seekCam(1)); await frames(6);
    await shot(`buoc_${i}_b`, V_STEPS);
    tabs.push({ i, pre: `buoc_${i}_a`, post: `buoc_${i}_b`, finger: { x: c.x, y: c.y - V_STEPS }, label: await page.evaluate(s => document.querySelector(s).textContent, sel) });
  }
  meta.tabs = tabs;

  fs.writeFileSync(path.join(OUT, 'web.json'), JSON.stringify(meta, null, 1));
  fs.writeFileSync(path.join(__dirname, 'web-data.js'), '// Sinh tự động bởi chup-web.js — đừng sửa tay.\nwindow.WEB = ' + JSON.stringify(meta) + ';\n');
  console.log('xong', nImg, 'ảnh →', OUT, '| vùng', JSON.stringify(meta.views), '| bấm', JSON.stringify([meta.tapRot, meta.tapBuild]));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
