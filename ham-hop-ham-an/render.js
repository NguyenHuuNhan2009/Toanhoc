// Kết xuất HTML → PDF bằng Chromium (Playwright), công thức bằng KaTeX.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [,, htmlPath, pdfPath, withHeader] = process.argv;
const katexJs = fs.readFileSync(require.resolve('katex/dist/katex.min.js'), 'utf8');
const autoJs = fs.readFileSync(require.resolve('katex/dist/contrib/auto-render.min.js'), 'utf8');
const arrowJs = fs.readFileSync(path.join(__dirname, 'arrows.js'), 'utf8');
const miniLogo = `<svg width="18" height="18" viewBox="0 0 200 200" style="vertical-align:middle"><circle cx="100" cy="100" r="97" fill="#0b1f4d"/><circle cx="100" cy="100" r="88" fill="none" stroke="#f2b705" stroke-width="8"/><path d="M50,140 C70,30 95,35 100,95 C106,160 130,160 152,55" fill="none" stroke="#f2b705" stroke-width="16" stroke-linecap="round"/></svg>`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(htmlPath), { waitUntil: 'load' });
  await page.addScriptTag({ content: katexJs });
  await page.addScriptTag({ content: autoJs });
  const errs = await page.evaluate(() => {
    const errs = [];
    renderMathInElement(document.body, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      throwOnError: false, strict: false,
      macros: { '\\R': '\\mathbb{R}', '\\dx': '\\,\\mathrm{d}x' },
      errorCallback: (m, e) => errs.push(m + ' ' + e)
    });
    document.querySelectorAll('.katex-error').forEach(e => errs.push('ERR: ' + e.getAttribute('title') + ' :: ' + e.textContent.slice(0, 80)));
    return errs;
  });
  if (errs.length) console.error('KaTeX errors:\n' + errs.join('\n'));
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ content: arrowJs });
  const opts = { path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true };
  if (withHeader === '1') {
    opts.displayHeaderFooter = true;
    opts.headerTemplate = `<div style="width:100%;margin:0 15mm;padding-bottom:3px;border-bottom:0.6px solid #9fb3d9;font-family:'DejaVu Sans',sans-serif;font-size:7.5px;color:#0b1f4d;display:flex;justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact"><span>${miniLogo}&nbsp; <b>TOÀN TẬP HÀM HỢP – HÀM ẨN</b> · Vận dụng cao lớp 12</span><span>Biên soạn: <b>Nguyễn Hữu Nhân</b></span></div>`;
    opts.footerTemplate = `<div style="width:100%;margin:0 15mm;font-family:'DejaVu Sans',sans-serif;font-size:7.5px;color:#5b6478;display:flex;justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact"><span>Sơ đồ V · Ép lõi · Tương giao — Định hướng &amp; lời giải chi tiết</span><span style="background:#0b1f4d;color:#fff;border-radius:10px;padding:1px 8px;font-weight:bold">Trang <span class="pageNumber"></span></span></div>`;
  }
  await page.pdf(opts);
  await browser.close();
})();
