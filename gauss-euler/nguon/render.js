// Dựng lớp hiệu ứng toán và bản dựng thô bằng Chromium (Playwright, WebGL; không có GPU thì dùng SwiftShader) → ffmpeg.
//   node render.js plate P1 ../lop-toan/P1-....mp4          một lớp (nền đen, 1920×1080, 24 khung/giây)
//   node render.js guide <ra.mp4> <khung đầu> <khung cuối>   một đoạn bản dựng thô (1280×720)
//   node render.js shots <thư mục> <chế độ> t1,t2,...         ảnh PNG ở các thời điểm (chế độ: guide hoặc P1…P6)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const TL = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8'));
(async () => {
  const [mode, a2, a3, a4, a5] = process.argv.slice(2);
  const plate = mode === 'plate' ? a2 : mode === 'shots' ? a3 : null;
  const isPlate = plate && plate !== 'guide';
  const W = isPlate ? 1920 : 1280, H = isPlate ? 1080 : 720;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', m => { if (!/GL Driver|GPU stall|swiftshader/i.test(m.text())) console.log('PAGE:', m.text()); });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.addInitScript(tl => { window.TL = tl; }, TL);
  const q = `?mode=${isPlate ? 'plate' : 'guide'}&id=${isPlate ? plate : ''}&w=${W}&h=${H}`;
  await page.goto('file://' + path.join(__dirname, 'lop-toan.html') + q);
  await page.waitForFunction(() => window.READY === true, null, { timeout: 300000, polling: 250 });
  const grab = (t, type) => page.evaluate(([t, type]) => { window.render(t); return document.getElementById('c').toDataURL(type); }, [t, type]);
  const fps = TL.fps;
  const encode = async (out, f0, f1) => {
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      ...(isPlate ? ['-vf', 'colorlevels=rimin=0.02:gimin=0.02:bimin=0.02'] : []),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', isPlate ? '16' : '20', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      const d = await grab(f / fps, 'image/png');
      const buf = Buffer.from(d.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 48 === 0) console.log(`[${path.basename(out)}] khung ${f}/${f1} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log(`[${path.basename(out)}] xong ${f1 - f0} khung trong ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  };
  if (mode === 'plate') {
    const dur = TL.lop_toan_mo_ta[plate].dai;
    await encode(a3, 0, Math.round(dur * fps));
  } else if (mode === 'guide') {
    await encode(a2, +a3, +a4);
  } else if (mode === 'shots') {
    fs.mkdirSync(a2, { recursive: true });
    for (const t of a4.split(',').map(Number)) {
      const d = await grab(t, 'image/png');
      fs.writeFileSync(path.join(a2, `${plate}_${t.toFixed(2)}.png`), Buffer.from(d.split(',')[1], 'base64'));
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
