// node chup-web.js
// Chụp TRANG MÔ PHỎNG THẬT (../index.html) ở khổ điện thoại 390 px cho đoạn "Giới thiệu web" của video lời giải.
// Mỗi ảnh là đúng phần trang mà màn hình điện thoại thấy (cao VIEW px CSS, dưới thanh địa chỉ), hoặc một dải dài để cuộn.
// Ra: web/*.jpg + web/web.json (vùng cắt, vị trí ngón tay, giá trị của từng khung) và web-data.js → loi-giai.js đọc.
// Trang nạp nui-cat-3d.js bằng import nên phải mở qua http: script tự dựng một máy chủ tĩnh nhỏ ở thư mục gốc repo.
// Cần mạng: trang nạp three.js, KaTeX và phông chữ từ CDN.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const VW = 390, VIEW = 750, DSF = 1.5;              // 390 × 750 px CSS → ảnh 585 × 1125
const OUT = path.join(__dirname, 'web');
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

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

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const PAGE = `http://127.0.0.1:${srv.address().port}/cau20/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // khung nhìn rất cao: cả trang nằm trong màn hình → khung 3D và đồ thị luôn được vẽ, cắt vùng nào cũng được
  const page = await browser.newPage({ viewport: { width: VW, height: 5600 }, deviceScaleFactor: DSF });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(PAGE);
  await page.waitForFunction(() => window.SIM && window.katex && document.fonts.status === 'loaded', null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  // giữ đúng bố cục điện thoại cao 844 px (khung 3D = 64vh = 540 px); tắt hiệu ứng chuyển CSS và thông báo nổi cho ảnh ổn định
  await page.addStyleTag({ content: `.stage{height:540px!important;min-height:0!important}.aura{position:absolute!important;height:844px!important}.toast{display:none!important}*{transition:none!important}` });
  await page.evaluate(() => { SIM.stopDemo(); SIM.endRace(); SIM.hold(true); window.dispatchEvent(new Event('resize')); });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const frames = (n = 4) => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const rect = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom }; }, sel);
  const thumb = async sel => { const r = await rect(sel); const p = await page.evaluate(s => { const e = document.querySelector(s); return (e.value - e.min) / (e.max - e.min); }, sel); return { x: r.x + 10 + (r.w - 20) * p, y: r.y + r.h / 2 }; };
  const center = async sel => { const r = await rect(sel); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  const meta = { VW, VIEW, DSF, shots: {} };
  let nImg = 0;
  const shot = async (name, top, h = VIEW, extra = {}) => {
    const file = `${name}.jpg`;
    await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 90, clip: { x: 0, y: Math.round(top), width: VW, height: Math.round(h) } });
    meta.shots[name] = { file, top: Math.round(top), h: Math.round(h), ...extra }; nImg++;
  };
  const vals = () => page.evaluate(() => ({ g: SIM.cur.g, T: document.getElementById('hudT').textContent }));

  // vùng nhìn (tọa độ trang, px CSS)
  const stage = await rect('#stage');
  const V_STAGE = stage.y - 8;                                   // khung 3D + dải điều khiển
  const V_STEPS = (await rect('#stepsCard')).y - 8;              // thẻ "Xem theo từng bước giải"
  meta.views = { V_STAGE, V_STEPS };

  // 0. đầu trang (cuộn từ 0 xuống khung 3D), điểm rẽ đang ở γ = 1,4 rad
  await page.evaluate(() => { SIM.setK(0, true); SIM.setView('3d', true); SIM.setG(1.4, true); });
  await frames(8);
  await shot('dau', 0, V_STAGE + VIEW);

  // 1. kéo điểm rẽ: γ = 1,40 → γ₀ ≈ 0,5158 (video lấy khung gần nhất theo thời gian, hòa hai khung kề)
  const G0 = await page.evaluate(() => SIM.G0), keo = [], NK = 34;
  for (let i = 0; i <= NK; i++) {
    const u = i / NK, g = 1.4 + (G0 - 1.4) * (1 - Math.pow(1 - u, 1.6));
    await page.evaluate(g => SIM.setG(g, true), g); await frames(3);
    const th = await thumb('#gIn');
    const name = `keo_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { g, ...(await vals()), finger: { x: th.x, y: th.y - V_STAGE } }); keo.push(name);
  }
  meta.keo = keo;

  // 2. bấm "Trải phẳng": núi mở ra thành hình quạt, camera bay lên nhìn từ trên xuống (tua từng nấc)
  const bP = await center('#mPhang'); meta.tapPhang = { x: bP.x, y: bP.y - V_STAGE };
  await page.evaluate(() => document.getElementById('mPhang').click());
  const trai = [], NT = 30;
  for (let i = 0; i <= NT; i++) {
    await page.evaluate(u => SIM.seek(u), i / NT); await frames(3);
    const name = `trai_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { u: i / NT }); trai.push(name);
  }
  meta.trai = trai;

  // 3. bấm "Đua 3 shipper": về lại ngọn núi, ba người cùng xuất phát (tua theo thời gian đua τ)
  await page.evaluate(() => { SIM.setK(0, true); SIM.setView('3d', true); });
  await frames(6);
  await shot('dua_pre', V_STAGE);
  const bR = await center('#raceBtn'); meta.tapRace = { x: bR.x, y: bR.y - V_STAGE };
  const dua = [], ND = 36, TAU_END = 33.5;
  for (let i = 0; i <= ND; i++) {
    const tau = TAU_END * i / ND;
    await page.evaluate(t => SIM.raceAt(t), tau); await frames(4);
    const name = `dua_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE, VIEW, { tau }); dua.push(name);
  }
  meta.dua = dua;
  await page.evaluate(() => SIM.endRace()); await frames(4);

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
    await page.evaluate(() => SIM.seek(1)); await frames(6);
    await shot(`buoc_${i}_b`, V_STEPS);
    tabs.push({ i, pre: `buoc_${i}_a`, post: `buoc_${i}_b`, finger: { x: c.x, y: c.y - V_STEPS }, label: await page.evaluate(s => document.querySelector(s).textContent, sel) });
  }
  meta.tabs = tabs;

  fs.writeFileSync(path.join(OUT, 'web.json'), JSON.stringify(meta, null, 1));
  fs.writeFileSync(path.join(__dirname, 'web-data.js'), '// Sinh tự động bởi chup-web.js — đừng sửa tay.\nwindow.WEB = ' + JSON.stringify(meta) + ';\n');
  console.log('xong', nImg, 'ảnh →', OUT, '| vùng', JSON.stringify(meta.views));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
