// node render.js shots <thư mục> t1,t2,...           → ảnh PNG tại các thời điểm
// node render.js chunk <ra.mp4> <khung đầu> <khung cuối> [fps]  → dựng một đoạn, đẩy thẳng vào ffmpeg
// node render.js info <events.json>                  → xuất sự kiện âm thanh + mốc thời gian
// node render.js qrimg <ra.png> [cỡ] [logo 0/1]       → ảnh mã QR riêng (mặc định 1200 px, có biểu tượng)
// Mặc định dựng đoạn mở đầu (mo-dau.html); PAGE=loi-giai.html node render.js ... → video lời giải.
// Cần Chromium có WebGL (Playwright). Không có GPU vẫn chạy được nhờ SwiftShader (chậm hơn).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
(async () => {
  const [mode, out, a3, a4, a5] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (!/GL Driver|GPU stall/.test(m.text())) console.log('PAGE:', m.text()); });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('file://' + path.join(__dirname, process.env.PAGE || 'mo-dau.html'));
  await page.waitForFunction(() => window.READY === true, null, { timeout: 300000, polling: 250 });
  const grab = (t, type) => page.evaluate(([t, type]) => { window.render(t); return document.getElementById('c').toDataURL(type); }, [t, type]);
  if (mode === 'info') {
    const info = await page.evaluate(() => ({ INFO: window.INFO, EV: window.EV }));
    fs.writeFileSync(out, JSON.stringify(info, null, 1));
    console.log(JSON.stringify(info.INFO.T_END), info.EV.length, 'sự kiện');
  } else if (mode === 'shots') {
    fs.mkdirSync(out, { recursive: true });
    for (const t of a3.split(',').map(Number)) {
      const d = await grab(t, 'image/png');
      fs.writeFileSync(path.join(out, `t_${t.toFixed(2)}.png`), Buffer.from(d.split(',')[1], 'base64'));
    }
  } else if (mode === 'qrimg') {
    const d = await page.evaluate(([n, lg]) => window.renderQRImage(n, lg), [+(a3 || 1200), a4 !== '0']);
    fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64'));
    console.log('ảnh mã QR', out);
  } else if (mode === 'chunk') {
    const f0 = +a3, f1 = +a4, fps = +(a5 || 30);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      const d = await grab(f / fps, 'image/png');
      const buf = Buffer.from(d.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 60 === 0) console.log(`[${path.basename(out)}] khung ${f}/${f1} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log(`[${path.basename(out)}] xong ${f1 - f0} khung trong ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
