// Dựng tài liệu "Tổng hợp công thức Thống kê THPT" thành PDF A4.
// Biên soạn: Nguyễn Hữu Nhân
//
// Cách chạy (trong thư mục này):
//   npm install
//   node build.mjs
// Cần Node 18+ và Playwright (Chromium) đã cài sẵn trên máy.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import katex from 'katex';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, 'tai-lieu.html');
const BUILD = path.join(HERE, 'build');
const OUT_HTML = path.join(HERE, 'tai-lieu.built.html'); // cùng cấp để đường dẫn node_modules/ đúng
const OUT_PDF = path.resolve(HERE, '..', 'Cong-thuc-Thong-ke-THPT-Nguyen-Huu-Nhan.pdf');
const OUT_LOGO = path.resolve(HERE, '..', 'logo-nhn-thong-ke.svg');

const tex = (s, display = false) =>
  katex.renderToString(s, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' });

// Số trang bắt đầu mỗi phần (cập nhật nếu nội dung thay đổi số trang).
const PAGES = { A: 2, B: 6, C: 9, D: 11 };

/* ------------------------------------------------------------------ */
/* LOGO: hành tinh có vành đai (nhận diện NHN) + biểu đồ tần số + đường */
/* cong chuẩn, tượng trưng cho Thống kê.                                */
/* ------------------------------------------------------------------ */
function logo(id, { width = 200, height = 200, stars = true } = {}) {
  const base = 124, peak = 50, mu = 100, sig = 19;
  const g = (x) => base - peak * Math.exp(-((x - mu) ** 2) / (2 * sig * sig));
  const pts = [];
  for (let x = 38; x <= 162; x += 2) pts.push(`${x} ${g(x).toFixed(2)}`);
  const curve = 'M' + pts.join(' L');
  const bars = [[63, 13], [78, 32], [93, 45], [108, 35], [123, 14]]
    .map(([x, h]) => `<rect x="${x}" y="${base - h}" width="13" height="${h}" rx="2" fill="url(#${id}-bar)"/>`).join('');
  const starDots = stars
    ? [[72, 58, 1.3], [131, 54, 1.0], [146, 80, .9], [60, 84, .8], [118, 46, .7], [86, 48, .9]]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".75"/>`).join('')
    : '';
  const sparkle = (x, y, s) =>
    `<path d="M${x} ${y - s} Q${x + s * .18} ${y - s * .18} ${x + s} ${y} Q${x + s * .18} ${y + s * .18} ${x} ${y + s} Q${x - s * .18} ${y + s * .18} ${x - s} ${y} Q${x - s * .18} ${y - s * .18} ${x} ${y - s}Z" fill="url(#${id}-gold)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${width}" height="${height}" role="img" aria-label="Logo NHN Thống kê">
<defs>
  <radialGradient id="${id}-disc" cx="36%" cy="28%" r="78%">
    <stop offset="0" stop-color="#3a64a3"/><stop offset=".45" stop-color="#16305a"/><stop offset="1" stop-color="#070f22"/>
  </radialGradient>
  <radialGradient id="${id}-shine" cx="34%" cy="24%" r="40%">
    <stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f8e6b4"/><stop offset=".5" stop-color="#d6b97c"/><stop offset="1" stop-color="#a77c35"/>
  </linearGradient>
  <linearGradient id="${id}-bar" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f3d99c"/><stop offset="1" stop-color="#b8893a" stop-opacity=".85"/>
  </linearGradient>
  <linearGradient id="${id}-ring" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#a77c35"/><stop offset=".5" stop-color="#f6e0a8"/><stop offset="1" stop-color="#a77c35"/>
  </linearGradient>
  <clipPath id="${id}-clip"><circle cx="100" cy="100" r="59.5"/></clipPath>
</defs>
<ellipse cx="100" cy="124" rx="90" ry="17" transform="rotate(-9 100 124)" fill="none" stroke="url(#${id}-ring)" stroke-width="3" opacity=".5"/>
<circle cx="100" cy="100" r="62" fill="url(#${id}-disc)"/>
<circle cx="100" cy="100" r="62" fill="url(#${id}-shine)"/>
<g clip-path="url(#${id}-clip)">
  ${starDots}
  <line x1="44" y1="${base}" x2="156" y2="${base}" stroke="#f7ecd2" stroke-opacity=".45" stroke-width="1.2"/>
  ${bars}
  <line x1="100" y1="${g(100) + 6}" x2="100" y2="${base}" stroke="#fff6df" stroke-opacity=".55" stroke-width="1.1" stroke-dasharray="2.5 2.5"/>
  <path d="${curve}" fill="none" stroke="#fff6df" stroke-opacity=".25" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${curve}" fill="none" stroke="#fff6df" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="100" cy="${g(100)}" r="5.6" fill="none" stroke="#f3d99c" stroke-width="1.4"/>
  <circle cx="100" cy="${g(100)}" r="2.8" fill="#fff"/>
</g>
<circle cx="100" cy="100" r="62" fill="none" stroke="url(#${id}-gold)" stroke-width="2.6"/>
<path d="M10 124 A90 17 0 0 0 190 124" transform="rotate(-9 100 124)" fill="none" stroke="url(#${id}-ring)" stroke-width="3.6" stroke-linecap="round"/>
${sparkle(170, 64, 7)}${sparkle(30, 150, 4.5)}
</svg>`;
}

/* ------------------------------------------------------------------ */
/* HÌNH 1: Biểu đồ hộp minh họa Q1, Me, Q3, ΔQ và giá trị ngoại lệ      */
/* ------------------------------------------------------------------ */
function figBox() {
  const W = 680, H = 190;
  const y0 = 92, bh = 46; // tâm hộp, chiều cao hộp
  const xs = { lf: 20, mn: 120, q1: 230, me: 300, q3: 370, mx: 470, uf: 580, out: 640 };
  const lab = (x, y, html, cls = '') =>
    `<div class="fl ${cls}" style="left:${(x / W) * 100}%;top:${(y / H) * 100}%">${html}</div>`;
  const svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8eed8"/><stop offset="1" stop-color="#efdfbb"/></linearGradient>
    <marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#13294b"/></marker>
  </defs>
  <!-- trục -->
  <line x1="8" y1="150" x2="672" y2="150" stroke="#9aa3b2" stroke-width="1"/>
  <!-- rào ngoại lệ -->
  <line x1="${xs.lf}" y1="44" x2="${xs.lf}" y2="150" stroke="#b4441c" stroke-width="1.3" stroke-dasharray="5 4"/>
  <line x1="${xs.uf}" y1="44" x2="${xs.uf}" y2="150" stroke="#b4441c" stroke-width="1.3" stroke-dasharray="5 4"/>
  <!-- râu -->
  <line x1="${xs.mn}" y1="${y0}" x2="${xs.q1}" y2="${y0}" stroke="#13294b" stroke-width="2"/>
  <line x1="${xs.q3}" y1="${y0}" x2="${xs.mx}" y2="${y0}" stroke="#13294b" stroke-width="2"/>
  <line x1="${xs.mn}" y1="${y0 - 14}" x2="${xs.mn}" y2="${y0 + 14}" stroke="#13294b" stroke-width="2"/>
  <line x1="${xs.mx}" y1="${y0 - 14}" x2="${xs.mx}" y2="${y0 + 14}" stroke="#13294b" stroke-width="2"/>
  <!-- hộp -->
  <rect x="${xs.q1}" y="${y0 - bh / 2}" width="${xs.q3 - xs.q1}" height="${bh}" rx="4" fill="url(#bx)" stroke="#13294b" stroke-width="2"/>
  <line x1="${xs.me}" y1="${y0 - bh / 2}" x2="${xs.me}" y2="${y0 + bh / 2}" stroke="#b8893a" stroke-width="3"/>
  <!-- ngoại lệ -->
  <circle cx="${xs.out}" cy="${y0}" r="6.5" fill="#b4441c"/>
  <circle cx="${xs.out}" cy="${y0}" r="11" fill="none" stroke="#b4441c" stroke-opacity=".35" stroke-width="2"/>
  <!-- dấu trên trục -->
  ${Object.values(xs).map((x) => `<line x1="${x}" y1="146" x2="${x}" y2="154" stroke="#9aa3b2" stroke-width="1"/>`).join('')}
  <!-- ΔQ -->
  <line x1="${xs.q1 + 3}" y1="132" x2="${xs.q3 - 3}" y2="132" stroke="#13294b" stroke-width="1.2" marker-start="url(#ar)" marker-end="url(#ar)"/>
  <!-- 1,5ΔQ -->
  <line x1="${xs.lf + 3}" y1="132" x2="${xs.q1 - 3}" y2="132" stroke="#b4441c" stroke-width="1" stroke-dasharray="3 3"/>
  <line x1="${xs.q3 + 3}" y1="132" x2="${xs.uf - 3}" y2="132" stroke="#b4441c" stroke-width="1" stroke-dasharray="3 3"/>
  <!-- 4 phần 25% -->
  ${[[xs.mn, xs.q1], [xs.q1, xs.me], [xs.me, xs.q3], [xs.q3, xs.mx]].map(([a, b]) =>
    `<path d="M${a + 4} 30 Q${a + 4} 24 ${a + 10} 24 L${b - 10} 24 Q${b - 4} 24 ${b - 4} 30" fill="none" stroke="#b8893a" stroke-width="1.2"/>`).join('')}
</svg>`;
  return `<figure class="fig fig-box">
  <div class="fig-in">${svg}
    ${lab((xs.mn + xs.q1) / 2, 13, '≈ 25%', 'pc')}${lab((xs.q1 + xs.me) / 2, 13, '≈ 25%', 'pc')}
    ${lab((xs.me + xs.q3) / 2, 13, '≈ 25%', 'pc')}${lab((xs.q3 + xs.mx) / 2, 13, '≈ 25%', 'pc')}
    ${lab(xs.q1, 168, tex('Q_1'))}${lab(xs.me, 168, tex('Q_2 = M_e'), 'gold')}${lab(xs.q3, 168, tex('Q_3'))}
    ${lab(xs.mn, 168, tex('x_{\\min}'))}${lab(xs.mx, 168, 'giá trị lớn nhất<br>không ngoại lệ', 'sm')}
    ${lab(xs.lf + 2, 36, tex('Q_1 - 1{,}5\\,\\Delta_Q'), 'rust left')}${lab(xs.uf - 2, 36, tex('Q_3 + 1{,}5\\,\\Delta_Q'), 'rust right')}
    ${lab((xs.q1 + xs.q3) / 2, 132, tex('\\Delta_Q'), 'sm2 bgw')}
    ${lab(xs.out, 168, 'ngoại lệ', 'rust')}
  </div>
  <figcaption><b>Hình 1.</b> Minh họa trực quan (biểu đồ hộp): ba tứ phân vị chia mẫu thành 4 phần, hộp chứa 50% số liệu chính giữa (dài ${tex('\\Delta_Q')}); điểm nằm ngoài hai “rào” ${tex('Q_1 - 1{,}5\\Delta_Q')} và ${tex('Q_3 + 1{,}5\\Delta_Q')} là giá trị ngoại lệ.</figcaption>
</figure>`;
}

/* ------------------------------------------------------------------ */
/* HÌNH 2: Biểu đồ tần số ghép nhóm (Ví dụ 2) + dựng hình mốt           */
/* ------------------------------------------------------------------ */
function figHist() {
  const W = 680, H = 330;
  const X0 = 80, X1 = 620, base = 262, unit = 15; // 1 đơn vị tần số = 15px
  const u = [0, 20, 40, 60, 80, 100], f = [5, 9, 12, 10, 4];
  const X = (v) => X0 + ((X1 - X0) * v) / 100;
  const Y = (n) => base - n * unit;
  const lab = (x, y, html, cls = '') =>
    `<div class="fl ${cls}" style="left:${(x / W) * 100}%;top:${(y / H) * 100}%">${html}</div>`;
  const bars = f.map((n, i) => {
    const modal = i === 2;
    return `<rect x="${X(u[i])}" y="${Y(n)}" width="${X(u[i + 1]) - X(u[i])}" height="${n * unit}" fill="${modal ? 'url(#hm)' : 'url(#hb)'}" stroke="${modal ? '#a77c35' : '#3d5a87'}" stroke-width="1.3"/>`;
  }).join('');
  // dựng hình mốt
  const A = [X(40), Y(9)], B = [X(60), Y(12)], Cc = [X(40), Y(12)], D = [X(60), Y(10)];
  const mo = 40 + ((12 - 9) / ((12 - 9) + (12 - 10))) * 20; // 52
  const t = (mo - 40) / 20, Iy = A[1] + t * (B[1] - A[1]);
  const yTicks = [0, 2, 4, 6, 8, 10, 12];
  const svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe5f3"/><stop offset="1" stop-color="#c3d2e8"/></linearGradient>
    <linearGradient id="hm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8ebcb"/><stop offset="1" stop-color="#ecd49f"/></linearGradient>
  </defs>
  ${yTicks.map((n) => `<line x1="${X0}" y1="${Y(n)}" x2="${X1 + 10}" y2="${Y(n)}" stroke="#e6e9ef" stroke-width="1"/>`).join('')}
  ${bars}
  <line x1="${X0}" y1="${base}" x2="${X1 + 22}" y2="${base}" stroke="#13294b" stroke-width="1.4"/>
  <line x1="${X0}" y1="${base}" x2="${X0}" y2="${Y(13.6)}" stroke="#13294b" stroke-width="1.4"/>
  <path d="M${X1 + 22} ${base - 4}L${X1 + 30} ${base}L${X1 + 22} ${base + 4}z" fill="#13294b"/>
  <path d="M${X0 - 4} ${Y(13.6)}L${X0} ${Y(13.6) - 8}L${X0 + 4} ${Y(13.6)}z" fill="#13294b"/>
  ${yTicks.map((n) => `<line x1="${X0 - 4}" y1="${Y(n)}" x2="${X0}" y2="${Y(n)}" stroke="#13294b"/>`).join('')}
  ${u.map((v) => `<line x1="${X(v)}" y1="${base}" x2="${X(v)}" y2="${base + 5}" stroke="#13294b"/>`).join('')}
  <!-- dựng hình mốt -->
  <line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#b4441c" stroke-width="1.6"/>
  <line x1="${Cc[0]}" y1="${Cc[1]}" x2="${D[0]}" y2="${D[1]}" stroke="#b4441c" stroke-width="1.6"/>
  <line x1="${X(mo)}" y1="${Iy}" x2="${X(mo)}" y2="${base}" stroke="#b4441c" stroke-width="1.3" stroke-dasharray="4 3"/>
  <circle cx="${X(mo)}" cy="${Iy}" r="4" fill="#b4441c"/>
  <circle cx="${X(mo)}" cy="${base}" r="3.2" fill="#b4441c"/>
  <!-- giá trị đại diện c1 -->
  <circle cx="${X(10)}" cy="${base}" r="3.2" fill="#13294b"/>
  <!-- độ dài nhóm h -->
  <line x1="${X(40) + 2}" y1="${base + 52}" x2="${X(60) - 2}" y2="${base + 52}" stroke="#a77c35" stroke-width="1.2"/>
  <line x1="${X(40)}" y1="${base + 46}" x2="${X(40)}" y2="${base + 58}" stroke="#a77c35" stroke-width="1.2"/>
  <line x1="${X(60)}" y1="${base + 46}" x2="${X(60)}" y2="${base + 58}" stroke="#a77c35" stroke-width="1.2"/>
</svg>`;
  const nLab = ['5', tex('n_{m-1} = 9'), tex('n_m = 12'), tex('n_{m+1} = 10'), '4'];
  return `<figure class="fig fig-hist">
  <div class="fig-in">${svg}
    ${f.map((n, i) => lab((X(u[i]) + X(u[i + 1])) / 2, Y(n) - 13, nLab[i], i === 2 ? 'gold b' : 'b')).join('')}
    ${u.map((v) => lab(X(v), base + 16, String(v), 'tick')).join('')}
    ${yTicks.map((n) => lab(X0 - 16, Y(n), String(n), 'tick')).join('')}
    ${lab(X(40), base + 34, tex('u_m'), 'gold')}${lab(X(60), base + 34, tex('u_{m+1}'), 'gold')}
    ${lab(X(50), base + 62, tex('h = u_{m+1} - u_m = 20'), 'gold sm2')}
    ${lab(X(10), base - 16, tex('c_1 = 10'), 'navy sm2')}
    ${lab(X(mo) - 5, base - 14, tex('M_o = 52'), 'rust b right sm2')}
    ${lab(X1 + 30, base + 36, 'Thời gian (phút)', 'axis right')}
    ${lab(X0 + 8, Y(13.6) - 6, 'Tần số', 'axis left')}
  </div>
  <figcaption><b>Hình 2.</b> Biểu đồ tần số ghép nhóm của Ví dụ 2. Nối các góc trên của cột cao nhất với góc trên của hai cột kề nó; hai đoạn chéo cắt nhau tại điểm có hoành độ đúng bằng ${tex('M_o')} — đây là ý nghĩa hình học của công thức mốt.</figcaption>
</figure>`;
}

/* ------------------------------------------------------------------ */
function renderMath(html) {
  html = html.replace(/\$\$([\s\S]+?)\$\$/g, (_, s) => tex(s.trim(), true));
  html = html.replace(/\$([^$\n]+?)\$/g, (_, s) => tex(s.trim(), false));
  return html;
}

async function main() {
  fs.mkdirSync(BUILD, { recursive: true });
  const headerLogo = Buffer.from(logo('h', { width: 15, height: 15, stars: false })).toString('base64');
  let html = fs.readFileSync(SRC, 'utf8')
    .replaceAll('{{LOGO_COVER}}', logo('lc', { width: 250, height: 250 }))
    .replaceAll('{{LOGO_END}}', logo('le', { width: 70, height: 70 }))
    .replaceAll('{{HEADER_LOGO}}', `data:image/svg+xml;base64,${headerLogo}`)
    .replaceAll('{{FIG_BOX}}', figBox())
    .replaceAll('{{FIG_HIST}}', figHist())
    .replace(/\{\{P_([A-D])\}\}/g, (_, k) => `Trang ${PAGES[k]}`);
  html = renderMath(html);
  if (/\$/.test(html.replace(/data:image[^"')]+/g, ''))) console.warn('Cảnh báo: còn kí tự $ chưa được dựng công thức.');
  fs.writeFileSync(OUT_HTML, html);
  fs.writeFileSync(OUT_LOGO, logo('nhn', { width: 512, height: 512 }) + '\n');

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(OUT_HTML).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: OUT_PDF, preferCSSPageSize: true, printBackground: true });
  await browser.close();
  fs.rmSync(OUT_HTML);
  console.log('Đã xuất:', OUT_PDF);
}

main().catch((e) => { console.error(e); process.exit(1); });
