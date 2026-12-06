'use strict';
/* =====================================================================
   THẺ KẾT theo trang web mới — https://nguyenhuunhan2009.github.io/Toanhoc/
   Cùng ngôn ngữ thiết kế với trang: nền vũ trụ, quả cầu tối + vành đai bạc / vàng kim,
   "Nguyễn Hữu" chữ mảnh màu ngà + "Nhân" nghiêng vàng kim (Playfair Display),
   khẩu hiệu "Think logically. Create beautifully.", mã QR mới, nút theo dõi.
   drawOutro(g, t, a): vẽ thẻ kết ở giây t, phủ lên khung hiện tại với độ đậm a.
   ===================================================================== */
const OUT_XF = .6;                                   // hoà hình từ cảnh cuối sang thẻ kết
const OSANS = '"Be Vietnam Pro", Inter, sans-serif';
const OSERIF = '"Playfair Display", Georgia, serif';
const OMONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';
const OC = { ink: '#ece8e0', ink2: '#c3bfb7', ink3: '#908c85', gold: '#d6b97c', goldS: '#e6cf9c', plate: '#f1ede5', mod: '#0d0d0f' };
const G_INK = [[0, '#e6dfd2'], [.26, '#fffdf8'], [.44, '#efe6d3'], [.62, '#fffdf8'], [.82, '#ddd6c8'], [1, '#fbf8f1']];
const G_GOLD = [[0, '#bf9a56'], [.26, '#f7e8c3'], [.46, '#d8bb7e'], [.64, '#fff4d6'], [.82, '#c8a768'], [1, '#f1dcab']];
const G_METAL = [[0, '#b7b3ab'], [.17, '#f8f5ee'], [.31, '#c7c3bb'], [.45, '#fdfbf6'], [.53, '#e3cfa4'], [.66, '#b0aca4'], [.82, '#f3efe7'], [1, '#bcb8b0']];
const outCv = document.createElement('canvas'); outCv.width = W; outCv.height = H;
const ox = outCv.getContext('2d');

function lgrad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/* ---------- nền vũ trụ: tinh vân, sao, sao 4 cánh, khối đa diện khung dây ---------- */
const OSTARS = Array.from({ length: 340 }, (_, i) => ({
  x: hash(i * 1.37 + .11) * W, y: hash(i * 2.71 + .37) * H,
  r: .45 + 1.7 * Math.pow(hash(i * 3.31 + .71), 3), ph: hash(i * 5.13) * 6.283, sp: .5 + 1.7 * hash(i * 7.97),
}));
const OSPARK = [[160, 470, 1], [930, 360, .85], [990, 905, .7], [190, 1180, .65], [965, 1290, .9], [118, 1560, .75], [760, 150, .6], [300, 140, .55]];
function star4(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y - r); g.lineTo(x + .15 * r, y - .15 * r); g.lineTo(x + r, y); g.lineTo(x + .15 * r, y + .15 * r);
  g.lineTo(x, y + r); g.lineTo(x - .15 * r, y + .15 * r); g.lineTo(x - r, y); g.lineTo(x - .15 * r, y - .15 * r); g.closePath();
}
const PHI_ = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, PHI_, 0], [1, PHI_, 0], [-1, -PHI_, 0], [1, -PHI_, 0], [0, -1, PHI_], [0, 1, PHI_], [0, -1, -PHI_], [0, 1, -PHI_], [PHI_, 0, -1], [PHI_, 0, 1], [-PHI_, 0, -1], [-PHI_, 0, 1]].map(v => v.map(c => c / Math.hypot(1, PHI_)));
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const edgesOf = (V, d) => { const E = []; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (Math.abs(Math.hypot(...V[i].map((v, k) => v - V[j][k])) - d) < 1e-3) E.push([i, j]); return E; };
const ICO_E = edgesOf(ICO_V, 2 / Math.hypot(1, PHI_)), OCT_E = edgesOf(OCT_V, Math.SQRT2);
function rot3(p, ax, ay) {
  let [x, y, z] = p; let c = Math.cos(ax), s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay); s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
}
function wirePoly(g, V, E, cx, cy, r, ax, ay, a) {
  const P = V.map(v => rot3(v, ax, ay)).map(([x, y, z]) => [cx + x * r, cy + y * r, z]);
  g.save(); g.lineWidth = 1.4;
  for (const [i, j] of E) {
    const z = (P[i][2] + P[j][2]) / 2;
    g.strokeStyle = `rgba(236,232,224,${a * (.09 + .1 * (z + 1) / 2)})`;
    g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke();
  }
  g.fillStyle = `rgba(236,232,224,${a * .3})`;
  for (const p of P) { g.beginPath(); g.arc(p[0], p[1], 2.2, 0, 7); g.fill(); }
  g.restore();
}
function drawSpace(g, t, u) {
  g.fillStyle = '#07080c'; g.fillRect(0, 0, W, H);
  const neb = [[300 + 40 * Math.sin(t * .11), 520, 620, 'rgba(70,52,110,.30)'], [820, 980 + 30 * Math.sin(t * .09), 680, 'rgba(92,62,52,.22)'],
    [540, 640, 520, 'rgba(46,58,96,.34)'], [200, 1500, 560, 'rgba(48,40,78,.22)'], [900, 260, 420, 'rgba(60,48,90,.18)']];
  for (const [x, y, r, c] of neb) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  for (const s of OSTARS) {
    const tw = .55 + .45 * Math.sin(t * s.sp + s.ph);
    g.fillStyle = `rgba(236,232,224,${(.25 + .6 * tw) * Math.min(1, u * 1.6)})`;
    g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
  }
  for (let i = 0; i < OSPARK.length; i++) {
    const [x, y, k] = OSPARK[i], tw = Math.pow(.5 + .5 * Math.sin(t * 1.3 + i * 1.9), 3);
    g.save(); g.globalAlpha = clamp(u * 1.5) * (.25 + .75 * tw) * k;
    g.fillStyle = i % 2 ? '#f3e2b8' : '#ece8e0'; g.shadowColor = 'rgba(255,240,210,.9)'; g.shadowBlur = 10;
    star4(g, x, y, 9 + 9 * tw); g.fill(); g.restore();
  }
  const pa = clamp((u - .1) / .8);
  wirePoly(g, ICO_V, ICO_E, 170, 330, 115, .4 + t * .21, .3 + t * .17, pa);
  wirePoly(g, OCT_V, OCT_E, 975, 1660, 78, .7 + t * .19, .2 - t * .23, pa);
  const vg = g.createRadialGradient(W / 2, H * .46, H * .25, W / 2, H * .5, H * .78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

/* ---------- quả cầu + vành đai (đường tròn 3D chiếu xuống, phần sau bị quả cầu che) ---------- */
function ringPts(R, tilt, roll, n = 200, a0 = 0, a1 = Math.PI * 2) {
  const P = [], ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  for (let i = 0; i <= n; i++) {
    const th = a0 + (a1 - a0) * i / n;
    const x = R * Math.cos(th), z0 = R * Math.sin(th);
    const y = z0 * st, z = z0 * ct;                                     // nửa dưới (gần người xem) ở trước quả cầu
    P.push([x * cr - y * sr, x * sr + y * cr, z, th]);
  }
  return P;
}
function strokeRing(g, cx, cy, P, front, style, lw, a, glow) {
  if (a <= .003) return;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = style; g.lineWidth = lw; g.globalAlpha = a * (front ? 1 : .42);
  if (glow) { g.shadowColor = glow; g.shadowBlur = 12; }
  g.beginPath(); let pen = false;
  for (const [x, y, z] of P) {
    if ((z >= 0) === front) { if (!pen) { g.moveTo(cx + x, cy + y); pen = true; } else g.lineTo(cx + x, cy + y); }
    else pen = false;
  }
  g.stroke(); g.restore();
}
const DUST = Array.from({ length: 1500 }, (_, i) => ({ th: hash(i * 4.17 + .2) * 6.283, r: 440 + 110 * Math.pow(hash(i * 9.31 + .5), .8), w: .018 + .03 * hash(i * 2.9), jy: (hash(i * 6.6) - .5) * 14, s: .6 + 1.3 * hash(i * 8.8), b: hash(i * 3.7) }));
function dustPass(g, cx, cy, t, front, a) {
  const roll = -.07, cr = Math.cos(roll), sr = Math.sin(roll);         // vành bụi sao: elip dẹt, quay chậm
  g.save();
  for (const d of DUST) {
    const th = d.th + d.w * t, x = d.r * Math.cos(th), z = d.r * Math.sin(th);
    const y = z * .2 + d.jy;
    if ((z >= 0) !== front) continue;
    const X = x * cr - y * sr, Y = x * sr + y * cr;
    g.globalAlpha = a * (front ? 1 : .5) * (.25 + .55 * d.b);
    g.fillStyle = d.b > .85 ? '#f1dcab' : '#e9e4da';
    g.fillRect(cx + X, cy + Y, d.s, d.s);
  }
  g.restore();
}
function drawSphere(g, cx, cy, R, a) {
  if (a <= .003) return;
  g.save(); g.globalAlpha = a;
  let gr = g.createRadialGradient(cx, cy, R * .85, cx, cy, R * 2);
  gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 2, 0, 7); g.fill();
  gr = g.createRadialGradient(cx - .26 * R, cy - .34 * R, R * .04, cx, cy, R * 1.05);
  gr.addColorStop(0, '#eceef2'); gr.addColorStop(.16, '#9a9ba2'); gr.addColorStop(.48, '#34353b'); gr.addColorStop(1, '#0c0c10');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
  gr = g.createRadialGradient(cx + .58 * R, cy + .62 * R, R * .05, cx + .58 * R, cy + .62 * R, R * 1.05);
  gr.addColorStop(0, 'rgba(226,182,255,.62)'); gr.addColorStop(.45, 'rgba(168,118,226,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  gr = g.createLinearGradient(cx - R, cy, cx + R, cy);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(cx - R, cy - .08 * R, 2 * R, .16 * R);
  g.restore();
  g.strokeStyle = 'rgba(214,185,124,.32)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R - 1, 0, 7); g.stroke();
  gr = g.createRadialGradient(cx - .4 * R, cy - .48 * R, 0, cx - .4 * R, cy - .48 * R, R * .3);
  gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx - .4 * R, cy - .48 * R, R * .3, 0, 7); g.fill();
  g.restore();
}
function emblem(g, t, u, cx, cy, pass) {
  // pass 0: phần sau (bị che), pass 1: phần trước
  const rv = ease(clamp((u - .15) / 1.45));                // vành đai "vẽ dần" lúc mở
  const front = pass === 1;
  const mt = lgrad(g, cx - 430, cy - 200, cx + 430, cy + 200, G_METAL), gd = lgrad(g, cx - 260, cy, cx + 260, cy, G_GOLD);
  const RA = ringPts(430, .40, -.42 + .03 * Math.sin(t * .3), 220, -1.2, -1.2 + 6.283 * rv);
  const RB = ringPts(300, .9, .62 + .025 * Math.sin(t * .27 + 1), 200, 2.1, 2.1 + 6.283 * rv);
  const RG = ringPts(265, .22, -.12 + .02 * Math.sin(t * .4), 200, .4, .4 + 6.283 * rv);
  dustPass(g, cx, cy, t, front, clamp((u - .2) / 1.2) * .9);
  strokeRing(g, cx, cy, RB, front, mt, 2.6, .9, 'rgba(255,255,255,.25)');
  strokeRing(g, cx, cy, RA, front, mt, 3.6, 1, 'rgba(255,255,255,.3)');
  strokeRing(g, cx, cy, RG, front, gd, 3, 1, 'rgba(214,185,124,.55)');
  // vạch chia độ trên vành A + hạt vàng chạy quanh
  if (rv > .99) {
    g.save();
    for (let k = 0; k < 48; k++) {
      const th = k / 48 * 6.283, P = ringPts(430, .40, -.42 + .03 * Math.sin(t * .3), 1, th, th + .001)[0];
      if ((P[2] >= 0) !== front) continue;
      const Q = ringPts(k % 4 ? 446 : 458, .40, -.42 + .03 * Math.sin(t * .3), 1, th, th + .001)[0];
      g.strokeStyle = `rgba(236,232,224,${(front ? .55 : .2) * (k % 4 ? .6 : 1)})`; g.lineWidth = k % 4 ? 1.5 : 2.2;
      g.beginPath(); g.moveTo(cx + P[0], cy + P[1]); g.lineTo(cx + Q[0], cy + Q[1]); g.stroke();
    }
    const b = ringPts(430, .40, -.42 + .03 * Math.sin(t * .3), 1, .9 + t * .55, .9 + t * .55 + .001)[0];
    if ((b[2] >= 0) === front) {
      const r = 9 + 3 * b[2] / 430, gr = g.createRadialGradient(cx + b[0] - 3, cy + b[1] - 3, 1, cx + b[0], cy + b[1], r);
      gr.addColorStop(0, '#fff4d6'); gr.addColorStop(.5, '#d8bb7e'); gr.addColorStop(1, '#6b5124');
      g.shadowColor = 'rgba(230,207,156,.9)'; g.shadowBlur = 18; g.fillStyle = gr;
      g.beginPath(); g.arc(cx + b[0], cy + b[1], r, 0, 7); g.fill();
    }
    g.restore();
  }
}

/* ---------- chữ ---------- */
const EYEBROW = 'PORTFOLIO · WEB DEVELOPMENT & MATHEMATICS';
function scramble(s, p, t) {
  const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return [...s].map((ch, i) => {
    if (ch === ' ' || ch === '·' || ch === '&') return ch;
    const done = p * (s.length + 8) - 8 > i;
    return done ? ch : pool[Math.floor(hash(i * 3.1 + Math.floor(t * 24) * .77) * pool.length)];
  }).join('');
}
function nameLine(g, s, cx, y, font, stops, t, a, dy) {
  if (a <= .003) return;
  g.save(); g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const w = g.measureText(s).width, sh = (Math.sin(t * .45) * .5 + .5) * w * 1.2;
  g.globalAlpha = a;
  g.fillStyle = lgrad(g, cx - 1.3 * w + sh, y - 80, cx + 1.1 * w + sh, y + 20, stops);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.shadowOffsetY = 14; g.fillText(s, cx, y + dy);
  g.shadowColor = 'rgba(130,160,255,.30)'; g.shadowBlur = 20; g.shadowOffsetY = 0; g.fillText(s, cx, y + dy);
  g.restore();
}

/* ---------- mã QR (bảng ngà, mô-đun đen, logo quỹ đạo ở giữa) ---------- */
const QM = window.QRDATA.rows.map(r => [...r].map(Number));
function orbitLogo(g, cx, cy, s) {               // giống favicon của trang: cầu tối + quỹ đạo vàng nghiêng
  g.save(); g.translate(cx, cy); g.scale(s / 64, s / 64); g.translate(-32, -32);
  g.fillStyle = '#0a0a0b'; g.beginPath(); g.roundRect(0, 0, 64, 64, 14); g.fill();
  g.save(); g.translate(32, 32); g.rotate(-18 * Math.PI / 180);
  g.strokeStyle = 'rgba(214,185,124,.55)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 25, 9, 0, 0, 7); g.stroke();
  g.restore();
  const gr = g.createRadialGradient(28, 25.5, 0, 32, 32, 13); gr.addColorStop(0, '#cfd1d6'); gr.addColorStop(.5, '#3a3b40'); gr.addColorStop(1, '#111114');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 10.5, 0, 7); g.fill();
  g.save(); g.translate(32, 32); g.rotate(-18 * Math.PI / 180);
  g.strokeStyle = '#d6b97c'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 0, 25, 9, 0, 0, Math.PI); g.stroke();
  g.restore(); g.restore();
}
function drawQR(g, x, y, size, logo = true, roundF = false) {
  const n = QM.length, qz = 3, m = size / (n + 2 * qz), x0 = x + qz * m, y0 = y + qz * m;
  g.save();
  g.fillStyle = OC.plate; g.beginPath(); g.roundRect(x, y, size, size, size * .06); g.fill();
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const lc = (n - 1) / 2, lh = logo ? 3.6 : -1;
  g.fillStyle = OC.mod;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!QM[r][c] || finder(r, c) || (Math.abs(r - lc) <= lh && Math.abs(c - lc) <= lh)) continue;
    g.fillRect(x0 + c * m, y0 + r * m, m + .6, m + .6);
  }
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {             // mắt định vị bo tròn
    const fx = x0 + c * m, fy = y0 + r * m;
    const k = roundF ? 1 : 0;
    g.fillStyle = OC.mod; g.beginPath(); g.roundRect(fx, fy, 7 * m, 7 * m, 1.7 * m * k); g.fill();
    g.fillStyle = OC.plate; g.beginPath(); g.roundRect(fx + m, fy + m, 5 * m, 5 * m, 1.15 * m * k); g.fill();
    g.fillStyle = OC.mod; g.beginPath(); g.roundRect(fx + 2 * m, fy + 2 * m, 3 * m, 3 * m, .9 * m * k); g.fill();
  }
  if (logo) {
    const s = 6.6 * m, cx = x0 + (lc + .5) * m, cy = y0 + (lc + .5) * m;
    g.fillStyle = OC.plate; g.beginPath(); g.roundRect(cx - s / 2 - .5 * m, cy - s / 2 - .5 * m, s + m, s + m, 1.6 * m); g.fill();
    orbitLogo(g, cx, cy, s);
  }
  g.restore();
}
window.renderQRImage = (size = 1200, logo = true, roundF = false) => {          // ảnh QR riêng (để in / đăng lại)
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  const g = cv.getContext('2d'); g.fillStyle = OC.plate; g.fillRect(0, 0, size, size);
  drawQR(g, 0, 0, size, logo, roundF);
  return cv.toDataURL('image/png');
};

/* ---------- toàn cảnh thẻ kết ---------- */
const EMB = { x: 540, y: 585, R: 168 };
const QRP = { x: 175, y: 968, w: 730, h: 585, qs: 400 };
function drawOutroFull(g, t) {
  const u = t - OUT0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  drawSpace(g, t, clamp(u / .8));
  // nhãn trên cùng (chữ chạy ngẫu nhiên rồi hiện ra, như trên trang)
  const ea = clamp((u - .25) / .4);
  if (ea > 0) {
    const s = scramble(EYEBROW, clamp((u - .25) / 1.1), t);
    g.save(); g.globalAlpha = ea; g.font = `600 25px ${OSANS}`; g.letterSpacing = '3.5px'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const w = g.measureText(EYEBROW).width, x = W / 2 - (w + 30) / 2;
    g.fillStyle = OC.gold; g.beginPath(); g.arc(x + 6, 205, 6, 0, 7); g.fill();
    const pr = (u * .38) % 1; g.globalAlpha = ea * .55 * (1 - pr); g.beginPath(); g.arc(x + 6, 205, 6 * (1 + 1.8 * pr), 0, 7); g.fill();
    g.globalAlpha = ea; g.fillStyle = OC.ink2; g.fillText(s, x + 30, 206);
    g.restore();
  }
  // quầng tối nhẹ sau tên (vẽ trước quả cầu để cầu vẫn bóng, rõ)
  const na = clamp((u - .4) / .7);
  if (na > 0) {
    const gr = g.createRadialGradient(540, 640, 60, 540, 640, 470);
    gr.addColorStop(0, `rgba(5,6,11,${.42 * na})`); gr.addColorStop(.6, `rgba(5,6,11,${.2 * na})`); gr.addColorStop(1, 'rgba(5,6,11,0)');
    g.fillStyle = gr; g.fillRect(0, 150, W, 940);
  }
  // quả cầu + vành đai
  const sa = ease(clamp((u - .05) / .9));
  emblem(g, t, u, EMB.x, EMB.y, 0);
  drawSphere(g, EMB.x, EMB.y, EMB.R * (.9 + .1 * sa), sa);
  emblem(g, t, u, EMB.x, EMB.y, 1);
  const p1 = eOut(clamp((u - .45) / .9)), p2 = eOut(clamp((u - .72) / .9));
  nameLine(g, 'Nguyễn Hữu', 540, 575, `300 128px ${OSANS}`, G_INK, t, p1, (1 - p1) * 70);
  nameLine(g, 'Nhân', 548, 755, `italic 400 178px ${OSERIF}`, G_GOLD, t + 2, p2, (1 - p2) * 80);
  // đường phân cách ✦
  const dv = eOut(clamp((u - 1.15) / .7));
  if (dv > 0) {
    g.save(); g.globalAlpha = dv;
    for (const sgn of [-1, 1]) {
      const gr = g.createLinearGradient(540 + sgn * 30, 0, 540 + sgn * 190, 0);
      gr.addColorStop(0, 'rgba(214,185,124,.85)'); gr.addColorStop(1, 'rgba(214,185,124,0)');
      g.strokeStyle = gr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(540 + sgn * 30, 852); g.lineTo(540 + sgn * (30 + 160 * dv), 852); g.stroke();
    }
    g.fillStyle = OC.gold; g.shadowColor = 'rgba(214,185,124,.8)'; g.shadowBlur = 10;
    star4(g, 540, 852, 13 + 2 * Math.sin(t * 2)); g.fill(); g.restore();
  }
  // khẩu hiệu
  const ta = eOut(clamp((u - 1.4) / .7));
  rich(g, [['Think logically.', OC.ink], [' ', OC.ink], ['Create beautifully.', OC.gold]], 540, 912 + (1 - ta) * 18, { size: 50, w: 'italic 400', font: OSERIF, a: ta });
  // bảng mã QR (kính mờ, viền mảnh)
  const qa = eOut(clamp((u - 1.75) / .8));
  if (qa > 0) {
    const dy = (1 - qa) * 60, { x, w, h, qs } = QRP, y = QRP.y + dy;
    g.save(); g.globalAlpha = qa;
    g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 70; g.shadowOffsetY = 34;
    g.fillStyle = 'rgba(20,20,23,.74)'; g.beginPath(); g.roundRect(x, y, w, h, 40); g.fill();
    g.shadowColor = 'transparent';
    const gl = g.createLinearGradient(0, y, 0, y + h); gl.addColorStop(0, 'rgba(255,255,255,.07)'); gl.addColorStop(1, 'rgba(255,255,255,.012)');
    g.fillStyle = gl; g.fill();
    g.strokeStyle = 'rgba(236,232,224,.17)'; g.lineWidth = 1.6; g.stroke();
    const hl = g.createLinearGradient(x + 60, 0, x + w - 60, 0);
    hl.addColorStop(0, 'rgba(214,185,124,0)'); hl.addColorStop(.5, 'rgba(230,207,156,.75)'); hl.addColorStop(1, 'rgba(214,185,124,0)');
    g.strokeStyle = hl; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 60, y + 1); g.lineTo(x + w - 60, y + 1); g.stroke();
    const qx = 540 - qs / 2, qy = y + 38;
    drawQR(g, qx, qy, qs, true);
    // khung góc vàng + vệt quét lúc nhắc "quét mã"
    const sc = clamp((t - CO.qr) / 1.3), pulse = .55 + .45 * Math.sin(t * 3) * (t > CO.qr ? 1 : 0), o = 20, L = 50;
    g.strokeStyle = OC.goldS; g.lineWidth = 4; g.lineCap = 'round'; g.globalAlpha = qa * (.6 + .4 * pulse);
    for (const [cx, cy, sx, sy] of [[qx - o, qy - o, 1, 1], [qx + qs + o, qy - o, -1, 1], [qx - o, qy + qs + o, 1, -1], [qx + qs + o, qy + qs + o, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + sx * L, cy); g.lineTo(cx + sx * 12, cy); g.quadraticCurveTo(cx, cy, cx, cy + sy * 12); g.lineTo(cx, cy + sy * L); g.stroke();
    }
    if (sc > 0 && sc < 1) {
      const ly = qy + qs * ease(sc);
      g.save(); g.beginPath(); g.roundRect(qx, qy, qs, qs, qs * .06); g.clip();
      const tr = g.createLinearGradient(0, ly - 90, 0, ly); tr.addColorStop(0, 'rgba(214,185,124,0)'); tr.addColorStop(1, 'rgba(214,185,124,.28)');
      g.globalAlpha = qa * Math.sin(Math.PI * sc); g.fillStyle = tr; g.fillRect(qx, ly - 90, qs, 90);
      g.fillStyle = '#e6cf9c'; g.shadowColor = 'rgba(230,207,156,1)'; g.shadowBlur = 18; g.fillRect(qx - 4, ly - 2, qs + 8, 4);
      g.restore();
    }
    g.globalAlpha = qa;
    g.restore();
    text(g, 'Quét mã để vào trang web', 540, y + h - 92, { size: 39, w: 500, font: OSANS, color: OC.ink, a: qa });
    text(g, 'nguyenhuunhan2009.github.io/Toanhoc', 540, y + h - 42, { size: 27, w: 400, font: OMONO, color: OC.gold, a: qa, ls: '.5px' });
  }
  // nút theo dõi (nút ngà như "Khám phá về tôi" trên trang) + vệt sáng lướt qua
  const fa = clamp((t - CO.follow + .15) / .4);
  if (fa > 0) {
    const sc = lerp(.82, 1, eBack(fa)), bw = 470, bh = 100, bx = 540, by = 1662;
    g.save(); g.globalAlpha = fa; g.translate(bx, by); g.scale(sc, sc);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
    g.fillStyle = '#ece8e0'; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill();
    g.shadowColor = 'transparent';
    g.save(); g.clip();
    const bp = ((t - CO.follow) % 2.6) / 1.1;
    if (bp > 0 && bp < 1) {
      const bxp = lerp(-bw / 2 - 120, bw / 2 + 120, bp), gr = g.createLinearGradient(bxp - 80, 0, bxp + 80, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    }
    g.restore();
    g.strokeStyle = '#0d0d0f'; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.arc(-150, 0, 20, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-160, 0); g.lineTo(-140, 0); g.moveTo(-150, -10); g.lineTo(-150, 10); g.stroke();
    g.font = `600 40px ${OSANS}`; g.fillStyle = '#0d0d0f'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('Theo dõi kênh', -112, 2);
    g.restore();
    const la = clamp((t - CO.follow - .35) / .4);
    if (la > 0) {
      g.save(); g.globalAlpha = la; g.fillStyle = OC.gold; star4(g, 540 - 262, 1764, 8); g.fill(); star4(g, 540 + 262, 1764, 8); g.fill(); g.restore();
      text(g, 'Thêm nhiều mẹo giải Toán hay', 540, 1765, { size: 32, w: 400, font: OSANS, color: OC.ink2, a: la });
    }
  }
}
function drawOutro(g, t, a) {
  drawOutroFull(ox, t);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = 'source-over';
  g.drawImage(outCv, 0, 0); g.restore();
}
