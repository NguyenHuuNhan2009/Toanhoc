// node chup-web.js
// Chụp TRANG MÔ PHỎNG THẬT (../index.html) ở khổ điện thoại 390 px cho đoạn "Giới thiệu web" của video lời giải.
// Mỗi ảnh là đúng phần trang mà màn hình điện thoại thấy (cao VIEW px CSS, dưới thanh địa chỉ), hoặc một dải dài để cuộn.
// Ra: web/*.jpg + web/web.json (vùng cắt, vị trí ngón tay, giá trị a/h của từng khung) → loi-giai.js đọc.
// Cần mạng: trang nạp three.js, KaTeX và phông chữ từ CDN.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const VW = 390, VIEW = 750, DSF = 1.5;              // 390 × 750 px CSS → ảnh 585 × 1125
const OUT = path.join(__dirname, 'web');
const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');
const A_MIN = 2 * Math.SQRT2;

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // khung nhìn rất cao: cả trang nằm trong màn hình → khung 3D và đồ thị luôn được vẽ, cắt vùng nào cũng được
  const page = await browser.newPage({ viewport: { width: VW, height: 5600 }, deviceScaleFactor: DSF, reducedMotion: 'reduce' });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto(PAGE);
  await page.waitForFunction(() => window.SIM && window.katex && document.fonts.status === 'loaded', null, { timeout: 180000 });
  // giữ đúng bố cục điện thoại cao 844 px (khung 3D = 64vh = 540 px); tắt thông báo nổi cho ảnh ổn định
  await page.addStyleTag({ content: `.stage{height:540px!important;min-height:0!important}.aura{position:absolute!important;height:844px!important}.toast{display:none!important}.nostamp .stamp{display:none!important}` });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);

  const frames = (n = 4) => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const settle = async (cond, max = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await page.evaluate(cond)) break; await frames(2); } await frames(4); };
  // mọi giá trị làm mượt (cur) đã về đúng đích → số trên trang là số cuối, không còn đang trượt
  const steady = () => { const c = SIM.cur, S = SIM.S, d = (x, y, e) => Math.abs(x - y) < e;
    return d(c.a, S.a, 1e-6) && d(c.Hf, S.Hf, 1e-5) && d(c.rf, S.rf, 1e-5) && d(c.m, S.mode === 'free' ? 1 : 0, 1e-5) && (c.cutK < 1e-4 || c.cutK > 1 - 1e-4) && c.lift < 1e-4; };
  const rect = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom }; }, sel);
  const cardOf = sel => page.evaluate(s => { const r = document.querySelector(s).closest('.card').getBoundingClientRect(); return { y: r.top, b: r.bottom }; }, sel);
  const thumb = async sel => { const r = await rect(sel); const p = await page.evaluate(s => { const e = document.querySelector(s); return (e.value - e.min) / (e.max - e.min); }, sel); return { x: r.x + 10 + (r.w - 20) * p, y: r.y + r.h / 2 }; };
  const center = async sel => { const r = await rect(sel); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  const meta = { VW, VIEW, DSF, shots: {} };
  let nImg = 0;
  const shot = async (name, top, h = VIEW, extra = {}) => {
    const file = `${name}.jpg`;
    await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 90, clip: { x: 0, y: Math.round(top), width: VW, height: Math.round(h) } });
    meta.shots[name] = { file, top: Math.round(top), h: Math.round(h), ...extra }; nImg++;
  };
  const setA = a => page.evaluate(a => { SIM.setMode('tan'); SIM.setA(a, false); }, a);

  // vùng nhìn (tọa độ trang, px CSS)
  const stage = await rect('#stage');
  const V_STAGE = stage.y - 8;                                   // khung 3D + dải điều khiển
  const V_GRAPH = (await cardOf('#bigV')).y - 8;                 // thẻ thể tích + đồ thị V(a)
  const V_CUP = (await cardOf('#graph')).y - 8;                  // đồ thị + "Đổi chiếc cốc khác"
  const V_STEPS = (await rect('.dock')).y - 8;                   // dải điều khiển + "Xem theo từng bước giải"
  meta.views = { V_STAGE, V_GRAPH, V_CUP, V_STEPS };

  // 0. đầu trang (cuộn từ 0 xuống khung 3D)
  await setA(2); await frames(8);
  await shot('dau', 0, V_STAGE + VIEW);

  // 1. kéo điểm tiếp xúc: a = 1,15 → 3,70, bước 0,05 (video lấy khung gần a(t) nhất, hòa hai khung kề)
  const keo = [];
  for (let i = 0; i <= 51; i++) {
    const a = +(1.15 + 0.05 * i).toFixed(2);
    await setA(a); await frames(3);
    const th = await thumb('#aIn');
    await shot(`keo_${String(i).padStart(2, '0')}`, V_STAGE, VIEW, { a, finger: { x: th.x, y: th.y - V_STAGE } });
    keo.push(`keo_${String(i).padStart(2, '0')}`);
  }
  meta.keo = keo;

  // 2. cuộn xuống đồ thị (a = 2,5) rồi chạm đáy đồ thị: a lướt 2,5 → 2√2
  await setA(2.5); await frames(6);
  await shot('cuon1', V_STAGE, V_GRAPH + VIEW - V_STAGE);
  const gmin = await page.evaluate(() => {                        // tọa độ điểm đáy trên đồ thị (giống gMap trong trang)
    const c = document.getElementById('graph'), r = c.getBoundingClientRect(), W = c.clientWidth, H = c.clientHeight, pl = 46, pr = 14, pt = 14, pb = 30;
    const R = SIM.S.R, h = SIM.S.h, k = h / (R * R), aLo = .25 * R, aHi = R;
    const V = a => { const HH = h + k * a * a, rr = HH / (2 * k * a); return Math.PI * rr * rr * HH / 3; };
    const am = R / Math.SQRT2, vLo = V(am) * .9, vHi = V(aLo) * 1.04;
    return { x: r.left + pl + (am - aLo) / (aHi - aLo) * (W - pl - pr), y: r.top + pt + (1 - (V(am) - vLo) / (vHi - vLo)) * (H - pt - pb) };
  });
  const dothi = [];
  const AS = [2.5, 2.56, 2.62, 2.68, 2.73, 2.77, 2.8, 2.815, A_MIN];
  for (let i = 0; i < AS.length; i++) {
    await setA(AS[i]); await frames(4);
    await shot(`dothi_${i}`, V_GRAPH, VIEW, { a: AS[i] }); dothi.push(`dothi_${i}`);
  }
  meta.dothi = dothi; meta.gmin = { x: gmin.x, y: gmin.y - V_GRAPH };
  const bv = await rect('#sidePill'); meta.minPill = { x: bv.x, y: bv.y - V_GRAPH, w: bv.w, h: bv.h };   // viên "Nhỏ nhất!"

  // 3. bấm "Nón cao 10 cm": chế độ tự chọn, H = 10, r = 5 → thủng
  meta.goTen = await center('#goTen'); meta.goTen.y -= V_GRAPH;
  await page.evaluate(() => document.getElementById('goTen').click());
  await settle(steady);
  await shot('ten_dothi', V_GRAPH);
  await page.evaluate(() => document.body.classList.add('nostamp'));
  await shot('cuonP0', V_STAGE, V_CUP + VIEW - V_STAGE);          // dải dài, chưa có dấu "THỦNG NÓN!"
  await shot('ten_0', V_STAGE);
  await page.evaluate(() => document.body.classList.remove('nostamp')); await frames(3);
  await shot('ten_1', V_STAGE);
  await shot('cuonP1', V_STAGE, V_CUP + VIEW - V_STAGE);          // dải dài, có dấu

  // 4. đổi chiếc cốc: kéo h = 10 → 14 (bước 0,5 như thanh trượt thật)
  const coc = [];
  for (let i = 0; i <= 8; i++) {
    const h = 10 + 0.5 * i;
    await page.evaluate(h => { const e = document.getElementById('hIn'); e.value = h; e.dispatchEvent(new Event('input', { bubbles: true })); }, h);
    await frames(6);
    const th = await thumb('#hIn');
    await shot(`coc_${i}`, V_CUP, VIEW, { h, finger: { x: th.x, y: th.y - V_CUP } }); coc.push(`coc_${i}`);
  }
  meta.coc = coc;
  const wr = await rect('#cupWow'); meta.wow = { x: wr.x, y: wr.y - V_CUP, w: wr.w, h: wr.h };          // ô "tỉ số vẫn là 9/8"

  // 5. lên phần lời giải từng bước, chạm 3 thẻ: Bước 5, Casio, Bẫy
  await shot('cuon4', V_STEPS, V_CUP + VIEW - V_STEPS);
  const tabs = [];
  for (const i of [4, 6, 7]) {
    const sel = `#tabs > button:nth-child(${i + 1})`;
    await page.evaluate(s => { const b = document.querySelector(s), p = b.parentElement; p.scrollLeft = Math.max(0, b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2); }, sel);
    await frames(2);
    const c = await center(sel);
    await shot(`buoc_${i}_a`, V_STEPS);
    await page.evaluate(s => document.querySelector(s).click(), sel);
    await settle(steady); await frames(4);
    await shot(`buoc_${i}_b`, V_STEPS);
    tabs.push({ i, pre: `buoc_${i}_a`, post: `buoc_${i}_b`, finger: { x: c.x, y: c.y - V_STEPS }, label: await page.evaluate(s => document.querySelector(s).textContent, sel) });
  }
  meta.tabs = tabs;

  fs.writeFileSync(path.join(OUT, 'web.json'), JSON.stringify(meta, null, 1));
  fs.writeFileSync(path.join(__dirname, 'web-data.js'), '// Sinh tự động bởi chup-web.js — đừng sửa tay.\nwindow.WEB = ' + JSON.stringify(meta) + ';\n');
  console.log('xong', nImg, 'ảnh →', OUT, '| vùng', JSON.stringify(meta.views));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
