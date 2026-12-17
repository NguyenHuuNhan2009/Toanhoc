// node chup-anh.js
// Ảnh xem trước của trang mô phỏng (thẻ chia sẻ og:image và ảnh trong mục Dự án): ../rem-kinh-mo-phong.jpg, 1280 × 800.
// Mở ../index.html?anh (chế độ chụp: chỉ khung 3D, rèm che đúng một nửa ô kính, tô phần che / phần hở) qua máy chủ tĩnh
// ở gốc repo (may-chu.js). three.js, KaTeX và phông chữ lấy từ node_modules nên chụp không cần mạng.
const { chromium } = require('playwright');
const path = require('path');
const { serve, routeCDN } = require('./may-chu.js');

const OUT = path.join(__dirname, '..', 'rem-kinh-mo-phong.jpg');

(async () => {
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await routeCDN(ctx, srv);
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/rem-kinh/?anh`);
    await page.waitForFunction(() => window.SIM && document.fonts.status === 'loaded', null, { timeout: 240000 });
    await page.waitForTimeout(1500);
    // góc ghế sau, rèm dừng đúng t ≈ 1,65 s (che 1600 / 3200 cm²); hiện nhãn h, đã che, còn hở
    await page.evaluate(() => {
      SIM.stopDemo(); SIM.hold(true);
      SIM.setLayer('math', true); SIM.setLayer('fill', true); SIM.setLayer('dims', false);
      SIM.setT(SIM.T_HALF, true); SIM.setView('ghe', true);
    });
    await page.waitForTimeout(3000);                      // để bóng nắng, bụi trong tia nắng và nhãn ổn định
    await page.screenshot({ path: OUT, type: 'jpeg', quality: 90 });
    console.log('ảnh xem trước →', OUT);
  } finally {
    await browser.close(); srv.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
