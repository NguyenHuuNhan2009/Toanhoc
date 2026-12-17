// node chup-web.js
// Chụp TRANG MÔ PHỎNG THẬT (../index.html) ở khổ điện thoại 390 px cho đoạn "Giới thiệu web" của video.
// Mỗi ảnh là đúng phần trang mà màn hình điện thoại thấy (cao VIEW px CSS, dưới thanh địa chỉ), hoặc một dải dài để cuộn.
// Ra: web/*.jpg + web/web.json (vùng cắt, vị trí ngón tay, chú thích của từng khung) và web-data.js → video.js đọc.
// Trang chạy ở chế độ HOLD (SIM.hold): thời gian đứng yên, rèm và máy quay chỉ đổi khi script bảo → từng khung chụp đúng ý.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve, routeCDN } = require('./may-chu.js');

const VW = 390, VIEW = 750, DSF = 1.5;              // 390 × 750 px CSS → ảnh 585 × 1125
const OUT = path.join(__dirname, 'web');
const T_HALF = 8 * (1 - 1 / Math.cbrt(2));
const fmt = (x, d) => x.toFixed(d).replace('.', ',');
const covOf = t => 100 * (1 - Math.pow(1 - t / 8, 3));

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // khung nhìn rất cao: cả trang nằm trong màn hình → khung 3D và đồ thị luôn được vẽ, cắt vùng nào cũng được
  const ctx = await browser.newContext({ viewport: { width: VW, height: 5600 }, deviceScaleFactor: DSF });
  await routeCDN(ctx, srv);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/rem-kinh/?q=0`);   // q=0: chất lượng cao nhất, không tự hạ
  await page.waitForFunction(() => window.SIM && window.katex && document.fonts.status === 'loaded', null, { timeout: 240000 });
  await page.evaluate(() => { SIM.stopDemo(); SIM.hold(true); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => SIM.stopDemo());
  // giữ đúng bố cục điện thoại cao 844 px (khung 3D = 64vh = 540 px); tắt hiệu ứng chuyển CSS và dòng gợi ý
  await page.addStyleTag({ content: `.stage{height:540px!important;min-height:0!important}.hint{display:none!important}*{transition:none!important}` });
  const hideFx = on => page.evaluate(on => {
    let s = document.getElementById('cw-fx'); if (!s) { s = document.createElement('style'); s.id = 'cw-fx'; document.head.appendChild(s); }
    s.textContent = on ? '.toast,.stamp{display:none!important}' : '';
  }, on);
  await hideFx(true);
  await page.evaluate(() => {
    SIM.setLayer('math', true); SIM.setLayer('fill', true); SIM.setLayer('dims', true); SIM.setLayer('grid', false);
    SIM.setT(0, true); SIM.setView('ghe', true); SIM.showStep(0, false);
    window.dispatchEvent(new Event('resize'));
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const frames = (n = 4) => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const rect = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom }; }, sel);
  const center = async sel => { const r = await rect(sel); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  const meta = { VW, VIEW, DSF, shots: {} };
  let nImg = 0;
  const shot = async (name, top, h = VIEW, extra = {}) => {
    const file = `${name}.jpg`;
    await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 90, clip: { x: 0, y: Math.round(top), width: VW, height: Math.round(h) } });
    meta.shots[name] = { file, top: Math.round(top), h: Math.round(h), ...extra }; nImg++;
  };

  // vùng nhìn (tọa độ trang, px CSS)
  const stage = await rect('#stage');
  const V_STAGE = stage.y - 8;                                   // khung 3D + dải điều khiển (nút rèm, thanh thời gian)
  const V_STEPS = (await rect('#stepsCard')).y - 8;              // thẻ "Xem theo từng bước giải"
  meta.views = { V_STAGE, V_STEPS };
  const slider = await rect('#tIn');
  if (slider.b > V_STAGE + VIEW - 10) console.log('CHÚ Ý: thanh thời gian nằm dưới màn hình', slider, V_STAGE + VIEW);

  // 0. đầu trang (cuộn từ 0 xuống khung 3D): góc ghế sau, rèm còn ở cạnh đáy
  await frames(8);
  await shot('dau', 0, V_STAGE + VIEW);

  // 1. kéo thanh thời gian 0 → 1,65 s: rèm trượt lên, ngón tay đặt đúng trên núm trượt
  const keo = [], NK = 36;
  for (let i = 0; i <= NK; i++) {
    const u = i / NK, x = T_HALF * (1 - Math.pow(1 - u, 1.6));
    await page.evaluate(x => SIM.setT(x, true), x); await frames(3);
    const name = `keo_${String(i).padStart(2, '0')}`;
    const fx = slider.x + 10 + (slider.w - 20) * x / 8, fy = slider.y + slider.h / 2;
    await shot(name, V_STAGE, VIEW, { x, L: `t = ${fmt(x, 2)} s · ${fmt(covOf(x), 1)}%`, finger: { x: fx, y: fy - V_STAGE } }); keo.push(name);
  }
  meta.keo = keo;
  meta.outro = last(keo);                                         // ảnh nhỏ ở phần kết: góc ghế sau, rèm che đúng nửa kính
  meta.shots[meta.outro].cy = 202;                                // tâm vùng cắt (px CSS, trong ảnh) — quanh ô kính
  // thả tay đúng 1,65 s: trang đóng dấu "ĐÚNG MỘT NỬA!" và hiện thông báo
  await hideFx(false);
  await page.evaluate(() => document.getElementById('tIn').dispatchEvent(new Event('change')));
  await frames(4);
  await shot('keo_dung', V_STAGE);
  await hideFx(true);

  // 2. mở bảng "Góc nhìn" (trên điện thoại bảng này thu gọn) rồi bấm "Nhìn thẳng kính": máy quay bay tới trước ô kính
  const hHead = await center('#views .fhead'); meta.tapHead = { x: hHead.x, y: hHead.y - V_STAGE };
  await page.evaluate(() => document.querySelector('#views .fhead').click()); await frames(3);
  await shot('goc', V_STAGE);
  const bV = await center('[data-view="thang"]'); meta.tapView = { x: bV.x, y: bV.y - V_STAGE };
  await page.evaluate(() => document.querySelector('[data-view="thang"]').click());
  const view = [], NV = 28;
  for (let i = 0; i <= NV; i++) {
    await page.evaluate(u => SIM.seekCam(u), i / NV); await frames(3);
    const name = `view_${String(i).padStart(2, '0')}`;
    await shot(name, V_STAGE); view.push(name);
  }
  await page.evaluate(() => SIM.seekCam(1)); await frames(4);
  meta.view = view;

  // 3. cuộn xuống phần lời giải từng bước, chạm thẻ Casio rồi thẻ Bẫy
  await shot('cuon_buoc', V_STAGE, V_STEPS + VIEW - V_STAGE);
  const tabs = [];
  for (const i of [5, 6]) {
    const sel = `#tabs > button:nth-child(${i + 1})`;
    await page.evaluate(s => { const b = document.querySelector(s), p = b.parentElement; p.scrollLeft = Math.max(0, b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2); }, sel);
    await frames(2);
    const c = await center(sel);
    await shot(`buoc_${i}_a`, V_STEPS);
    await page.evaluate(s => document.querySelector(s).click(), sel);
    await frames(6);
    await shot(`buoc_${i}_b`, V_STEPS);
    tabs.push({ i, pre: `buoc_${i}_a`, post: `buoc_${i}_b`, finger: { x: c.x, y: c.y - V_STEPS }, label: await page.evaluate(s => document.querySelector(s).textContent, sel) });
  }
  meta.tabs = tabs;

  fs.writeFileSync(path.join(OUT, 'web.json'), JSON.stringify(meta, null, 1));
  fs.writeFileSync(path.join(__dirname, 'web-data.js'), '// Sinh tự động bởi chup-web.js — đừng sửa tay.\nwindow.WEB = ' + JSON.stringify(meta) + ';\n');
  console.log('xong', nImg, 'ảnh →', OUT, '| vùng', JSON.stringify(meta.views), '| bấm', JSON.stringify([meta.tapHead, meta.tapView]), '| thẻ', tabs.map(b => b.label).join(', '));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

function last(a) { return a[a.length - 1]; }
