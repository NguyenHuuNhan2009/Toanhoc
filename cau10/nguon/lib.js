'use strict';
/* =====================================================================
   Câu 10 – thư viện dựng hình: hình học, máy cày, chữ, công thức, thẻ
   ===================================================================== */
const W = 1080, H = 1920;
const FONT = '"Be Vietnam Pro", Inter, "DejaVu Sans", sans-serif';
const INTER = 'Inter, "DejaVu Sans", sans-serif';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';
const OSDF = '"DejaVu Sans Mono", monospace';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const mkc = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const off = mkc(), offx = off.getContext('2d');
const chR = mkc(), chRx = chR.getContext('2d');
const chB = mkc(), chBx = chB.getContext('2d');

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eio = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const eOut = t => 1 - Math.pow(1 - t, 3);
const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const prog = (t, a, b) => clamp((t - a) / (b - a));
const vis = (t, a, b = 1e9, fi = .4, fo = .4) => clamp((t - a) / fi) * clamp((b - t) / fo);
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }
const fmt = (x, n = 2) => x.toFixed(n).replace('.', ',').replace('-', '−');
const DEG = Math.PI / 180;
const pulse = (t, t0, dur = 1.6) => (t < t0 || t > t0 + dur) ? 0 : Math.sin(Math.PI * (t - t0) / dur) * (.6 + .4 * Math.cos((t - t0) * 9));

/* ---------- Hình học: A là gốc, trục y hướng lên ---------- */
const R10 = Math.sqrt(10);
const U = [-3 / R10, -1 / R10], V = [3 / R10, -1 / R10];   // hướng A→B, A→C (cũng là K→I, K→J)
const N1 = [-1 / R10, 3 / R10], N2 = [1 / R10, 3 / R10];   // pháp tuyến hướng ra ngoài tam giác
const R1 = 100, R2 = 180, LEN = 700, ABL = 1000;
const ANG2 = Math.atan2(3, 1), ANG1 = Math.atan2(3, -1), DANG = ANG1 - ANG2;
const PB = [ABL * U[0], ABL * U[1]], PC = [ABL * V[0], ABL * V[1]];
const BETA = Math.atan(1 / 3), PHI = Math.PI - 2 * BETA;
const KP = [40 * R10, 140 * R10 / 3];
const TH_LO = Math.asin(1 / 7) - BETA, TH_HI = BETA + Math.asin(11 / 175);
const dTh = th => 140 * R10 / 3 * Math.cos(th) - 40 * R10 * Math.sin(th) + 3500 / 3 * Math.sin(th) ** 2 - 350 / 3;
const dadTh = th => 140 * R10 / 3 * Math.cos(th) - 40 * R10 * Math.sin(th);
const hTh = th => 350 / 3 - 3500 / 3 * Math.sin(th) ** 2;
const KIof = th => 3500 / 3 * Math.sin(BETA + th), KJof = th => 3500 / 3 * Math.sin(BETA - th);
const P_TOP = R1 * DANG;                                   // bánh trước vừa lên đỉnh (M ≡ A)
const p1Of = th => P_TOP + KIof(th) - 500 / 3;             // quãng đường bánh trước ứng với góc θ
let TH_MIN; { let a = 0, b = 10 * DEG; for (let i = 0; i < 120; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (dTh(m1) < dTh(m2)) b = m2; else a = m1; } TH_MIN = (a + b) / 2; }
const D_MIN = dTh(TH_MIN);

function wheelC(p, r) {
  if (p < 0) { const s = -p; return [s * V[0] + r * N2[0], s * V[1] + r * N2[1]]; }
  if (p <= r * DANG) { const a = ANG2 + p / r; return [r * Math.cos(a), r * Math.sin(a)]; }
  const t = p - r * DANG; return [t * U[0] + r * N1[0], t * U[1] + r * N1[1]];
}
function wheelT(p, r) {
  if (p < 0) { const s = -p; return [s * V[0], s * V[1]]; }
  if (p <= r * DANG) return [0, 0];
  const t = p - r * DANG; return [t * U[0], t * U[1]];
}
const dst = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1]);
const add = (P, Q, s = 1) => [P[0] + s * Q[0], P[1] + s * Q[1]];
const dot2 = (P, Q) => P[0] * Q[0] + P[1] * Q[1];
const cache = new Map();
function pose(p1) {
  const key = Math.round(p1 * 1000);
  if (cache.has(key)) return cache.get(key);
  const I = wheelC(p1, R1);
  let lo = p1 - 1000;
  while (dst(wheelC(lo, R2), I) < LEN) lo -= 300;
  let hi = lo; while (dst(wheelC(hi, R2), I) > LEN) hi += 5;
  lo = hi - 5;
  for (let k = 0; k < 44; k++) { const m = (lo + hi) / 2; if (dst(wheelC(m, R2), I) > LEN) lo = m; else hi = m; }
  const p2 = (lo + hi) / 2, J = wheelC(p2, R2);
  const e = [(J[0] - I[0]) / LEN, (J[1] - I[1]) / LEN], f = [-e[1], e[0]];
  const clear = I[0] * f[0] + I[1] * f[1];
  const fx = -(I[0] * e[0] + I[1] * e[1]);
  const foot = [I[0] + fx * e[0], I[1] + fx * e[1]];
  const P = { p1, p2, I, J, e, f, clear, fx, foot, M: wheelT(p1, R1), N: wheelT(p2, R2), onAB: p1 > R1 * DANG - 1e-6, onAC: p2 < 1e-6, th: Math.atan2(e[1], e[0]) };
  if (cache.size > 60000) cache.clear();
  cache.set(key, P); return P;
}
function bisect(fn, target, a, b) { for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (fn(m) > target) a = m; else b = m; } return (a + b) / 2; }

/* ---------- Camera ---------- */
const S = (cam, P) => [cam.cx + cam.k * (P[0] - cam.camX) + (cam.sx || 0), cam.cy - cam.k * (P[1] - cam.camY) + (cam.sy || 0)];
function setWorld(g, cam) { g.setTransform(cam.k, 0, 0, -cam.k, cam.cx - cam.k * cam.camX + (cam.sx || 0), cam.cy + cam.k * cam.camY + (cam.sy || 0)); }
function setLocal(g, cam, P) { setWorld(g, cam); g.transform(P.e[0], P.e[1], P.f[0], P.f[1], P.I[0], P.I[1]); }
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
function ring(g, cx, cy, r0, r1, a0, a1) { g.beginPath(); g.arc(cx, cy, r1, a0, a1); g.arc(cx, cy, r0, a1, a0, true); g.closePath(); }
function track(init, moves) {           // giá trị chuyển dần qua các mốc [t0, thời lượng, đích, hàm nội suy]
  return t => { let v = init; for (const [t0, d, val, ef] of moves) { if (t < t0) break; v = lerp(v, val, (ef || ease)(prog(t, t0, t0 + d))); } return v; };
}

/* ---------- Máy cày (toạ độ riêng: X dọc IJ từ I sang J, Y vuông góc hướng lên) ---------- */
const SH = {
  exhaust: [[45, 185], [71, 185], [71, 360], [45, 360]],
  cap: [[40, 360], [76, 360], [82, 374], [36, 374]],
  hood: [[-140, 30], [-140, 150], [-112, 186], [440, 186], [440, 30]],
  cabLow: [[430, 186], [810, 186], [810, 302], [430, 302]],
  glass: [[446, 302], [478, 540], [794, 540], [794, 302]],
  roof: [[452, 540], [844, 540], [844, 574], [452, 574]],
};
const Y1 = '#f2b20f', Y2 = '#c98f00', YL = '#7a5300', DK = '#262b35';
function drawBody(g, cam, P, mode, a = 1, ch = 45) {
  if (a <= 0.003) return;
  setLocal(g, cam, P);
  const px = 1 / cam.k;
  g.save(); g.globalAlpha = a; g.lineJoin = 'round';
  if (mode === 'color') {
    g.fillStyle = '#3b414d'; poly(g, SH.exhaust); g.fill(); poly(g, SH.cap); g.fill();
    g.fillStyle = DK; poly(g, [[40, -ch], [600, -ch], [600, 40], [40, 40]]); g.fill();
    g.fillStyle = '#1c2028'; g.fillRect(40, -ch, 560, 10);
    g.fillStyle = Y1; poly(g, SH.hood); g.fill(); g.lineWidth = 5 * px; g.strokeStyle = YL; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-112, 174, 552, 12);
    g.fillStyle = '#1d2129'; g.fillRect(-140, 45, 22, 100);
    g.strokeStyle = '#3a414e'; g.lineWidth = 4 * px;
    for (let y = 60; y < 145; y += 18) { g.beginPath(); g.moveTo(-138, y); g.lineTo(-120, y); g.stroke(); }
    g.strokeStyle = YL; g.lineWidth = 7 * px;
    for (let i = 0; i < 6; i++) { const x = -40 + i * 26; g.beginPath(); g.moveTo(x, 108); g.lineTo(x + 16, 160); g.stroke(); }
    g.fillStyle = Y1; poly(g, SH.cabLow); g.fill(); g.lineWidth = 5 * px; g.strokeStyle = YL; g.stroke();
    g.fillStyle = 'rgba(140,200,255,.32)'; poly(g, SH.glass); g.fill();
    g.strokeStyle = '#1d222b'; g.lineWidth = 11 * px; g.stroke();
    g.beginPath(); g.moveTo(626, 302); g.lineTo(626, 540); g.stroke();
    g.fillStyle = 'rgba(10,14,22,.78)'; g.beginPath(); g.arc(705, 448, 30, 0, 7); g.fill(); g.fillRect(660, 330, 92, 84);
    g.fillStyle = Y2; poly(g, SH.roof); g.fill(); g.lineWidth = 5 * px; g.strokeStyle = YL; g.stroke();
    g.strokeStyle = DK; g.lineWidth = 8 * px; g.strokeRect(565, 45, 40, 140);
    for (const y of [80, 115, 150]) { g.beginPath(); g.moveTo(565, y); g.lineTo(605, y); g.stroke(); }
  } else {
    g.strokeStyle = 'rgba(148,210,255,.55)'; g.fillStyle = 'rgba(56,189,248,.05)'; g.lineWidth = 2.5 * px;
    for (const k of ['exhaust', 'cap', 'hood', 'cabLow', 'glass', 'roof']) { poly(g, SH[k]); g.fill(); g.stroke(); }
    g.beginPath(); g.moveTo(626, 302); g.lineTo(626, 540); g.stroke();
  }
  g.restore();
}
function drawFenders(g, cam, P, mode, a = 1) {
  if (a <= 0.003) return;
  setLocal(g, cam, P);
  g.save(); g.globalAlpha = a;
  const px = 1 / cam.k;
  if (mode === 'color') {
    g.fillStyle = Y2; g.strokeStyle = YL; g.lineWidth = 5 * px;
    ring(g, 700, 0, 196, 224, 10 * DEG, 170 * DEG); g.fill(); g.stroke();
    ring(g, 0, 0, 110, 126, 28 * DEG, 152 * DEG); g.fill(); g.stroke();
    g.save(); g.shadowColor = 'rgba(255,240,180,1)'; g.shadowBlur = 34; g.fillStyle = '#fff6cc';
    g.beginPath(); g.arc(-127, 166, 12, 0, 7); g.fill(); g.restore();
  } else {
    g.strokeStyle = 'rgba(148,210,255,.45)'; g.lineWidth = 2.5 * px;
    ring(g, 700, 0, 196, 224, 10 * DEG, 170 * DEG); g.stroke();
  }
  g.restore();
}
function drawWheel(g, cam, C, r, ang, mode, col, a = 1) {
  if (a <= 0.003) return;
  setWorld(g, cam);
  const px = 1 / cam.k;
  g.save(); g.globalAlpha = a; g.translate(C[0], C[1]); g.rotate(ang);
  if (mode === 'color') {
    const n = r > 150 ? 22 : 15;
    g.fillStyle = '#14171d';
    for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 2 * Math.PI / n); g.fillRect(r - 12, -r * .07, 20, r * .14); g.restore(); }
    g.fillStyle = '#1b1f27'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = '#2f3541'; g.lineWidth = .05 * r; g.beginPath(); g.arc(0, 0, .8 * r, 0, 7); g.stroke();
    g.fillStyle = Y1; g.beginPath(); g.arc(0, 0, .56 * r, 0, 7); g.fill(); g.strokeStyle = YL; g.lineWidth = 5 * px; g.stroke();
    g.fillStyle = Y2; g.beginPath(); g.arc(0, 0, .40 * r, 0, 7); g.fill();
    g.fillStyle = '#1b1f27';
    for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; g.beginPath(); g.arc(Math.cos(q) * .29 * r, Math.sin(q) * .29 * r, .06 * r, 0, 7); g.fill(); }
    g.fillStyle = '#2a303b'; g.beginPath(); g.arc(0, 0, .13 * r, 0, 7); g.fill();
  } else {
    g.fillStyle = col.replace('1)', '.10)'); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = 5 * px; g.stroke();
    g.strokeStyle = col.replace('1)', '.30)'); g.lineWidth = 2 * px;
    for (let i = 0; i < 3; i++) { const q = i * 2 * Math.PI / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * r, Math.sin(q) * r); g.stroke(); }
  }
  g.restore();
}

/* ---------- Cảnh màu (đêm, bờ dốc) ---------- */
function drawSky(g, st) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#030716'); gr.addColorStop(.6, '#0b1d3f'); gr.addColorStop(1, '#14315a');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) {
    const x = hash(i * 3.1) * W, y = hash(i * 7.7) * 1200;
    g.globalAlpha = (.2 + .7 * hash(i * 1.3)) * (.55 + .45 * Math.sin(st * 4 + i));
    g.fillStyle = '#e8f0ff'; g.beginPath(); g.arc(x, y, .8 + 1.7 * hash(i * 5.3), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.save(); g.shadowColor = 'rgba(255,244,205,.9)'; g.shadowBlur = 80; g.fillStyle = '#f5efd2';
  g.beginPath(); g.arc(118, 820, 40, 0, 7); g.fill(); g.restore();
  g.fillStyle = 'rgba(180,170,140,.35)';
  for (const [dx, dy, r] of [[-11, -7, 8], [13, 9, 5], [5, -16, 4]]) { g.beginPath(); g.arc(118 + dx, 820 + dy, r, 0, 7); g.fill(); }
  for (const [base, amp, col, ph] of [[1235, 34, '#0a1730', 0], [1290, 26, '#0c1d38', 2]]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, base - amp * Math.sin(x * .006 + ph) - amp * .5 * Math.sin(x * .017 + ph * 2));
    g.lineTo(W, H); g.closePath(); g.fill();
  }
}
function drawGround(g, cam) {
  setWorld(g, cam);
  const px = 1 / cam.k;
  const gr = g.createLinearGradient(0, 0, 0, -900);
  gr.addColorStop(0, '#2c4a2b'); gr.addColorStop(1, '#0f1a10');
  g.fillStyle = gr; poly(g, [[-3600, -1200], [0, 0], [3600, -1200], [3600, -5000], [-3600, -5000]]); g.fill();
  g.strokeStyle = '#4d7d36'; g.lineWidth = 2.5 * px;
  for (let i = 0; i < 140; i++) {
    const x = -2600 + i * 37 + hash(i) * 20, y = -Math.abs(x) / 3;
    const h = 12 + 16 * hash(i * 2.3), lean = (hash(i * 4.4) - .5) * 14;
    g.beginPath(); g.moveTo(x - 6, y - 2); g.lineTo(x + lean, y + h); g.moveTo(x + 6, y - 2); g.lineTo(x + lean * .5 + 8, y + h * .8); g.stroke();
  }
  g.save(); g.shadowColor = 'rgba(140,220,110,.5)'; g.shadowBlur = 10;
  g.strokeStyle = '#7bb661'; g.lineWidth = 5 * px;
  g.beginPath(); g.moveTo(-3600, -1200); g.lineTo(0, 0); g.lineTo(3600, -1200); g.stroke(); g.restore();
}
function drawBeam(g, cam, P) {
  setLocal(g, cam, P);
  const gr = g.createLinearGradient(-140, 166, -1150, 166);
  gr.addColorStop(0, 'rgba(255,236,170,.40)'); gr.addColorStop(1, 'rgba(255,236,170,0)');
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr;
  poly(g, [[-130, 178], [-1150, 360], [-1150, -60], [-130, 152]]); g.fill(); g.restore();
}
function drawSmoke(g, cam, st, p1At, tHit) {          // p1At(b): vị trí xe ở thời điểm b
  setWorld(g, cam);
  const per = .07;
  for (let j = Math.floor((st - 1.1) / per); j * per <= st; j++) {
    const b = j * per, age = st - b; if (age < 0 || age > 1.1 || b < 0) continue;
    const pp = pose(p1At(b));
    const hard = tHit !== undefined && b > tHit;
    const bx = pp.I[0] + 58 * pp.e[0] + 374 * pp.f[0], by = pp.I[1] + 58 * pp.e[1] + 374 * pp.f[1];
    const x = bx + age * (150 + 80 * hash(j)), y = by + age * (250 + 90 * hash(j + 3));
    const r = 14 + age * (hard ? 110 : 70);
    const a = (hard ? .55 : .30) * (1 - age / 1.1);
    g.fillStyle = hard ? `rgba(30,32,38,${a})` : `rgba(150,160,175,${a})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}
function drawSparks(g, cam, st, tHit) {
  if (st < tHit) return;
  setWorld(g, cam);
  const k = cam.k;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const gl = clamp(1 - (st - tHit) / .5);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 160);
  rg.addColorStop(0, `rgba(255,190,90,${.85 * gl})`); rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 160, 0, 7); g.fill();
  for (let i = 0; i < 80; i++) {
    const b = tHit + .28 * hash(i * 1.7), age = st - b, life = .25 + .35 * hash(i * 2.9);
    if (age < 0 || age > life) continue;
    const dir = hash(i * 4.1) < .5 ? -1 : 1;
    const an = (8 + 70 * hash(i * 5.3)) * DEG, sp = 500 + 950 * hash(i * 6.7);
    const vx = dir * Math.cos(an) * sp, vy = Math.sin(an) * sp, G = -2300, dt = .028;
    const x = vx * age, y = vy * age + .5 * G * age * age;
    const a0 = Math.max(0, age - dt), x0 = vx * a0, y0 = vy * a0 + .5 * G * a0 * a0;
    const fade = 1 - age / life;
    g.strokeStyle = `hsla(${32 + 22 * hash(i)},100%,${58 + 30 * fade}%,${fade})`;
    g.lineWidth = (3 + 3.5 * hash(i * 8.8)) / k;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
  }
  g.restore();
}
function vignette(g, a = .55) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const vg = g.createRadialGradient(W / 2, H * .55, H * .25, W / 2, H * .55, H * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

/* ---------- Nền kiểu Câu 2 (xanh đêm + vòng tròn mờ) ---------- */
function drawNavy(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.fillStyle = '#0b0e20'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0d172b'; g.beginPath(); g.arc(610, 120, 590, 0, 7); g.fill();
  g.fillStyle = '#0e1528'; g.beginPath(); g.arc(-60, 1180, 430, 0, 7); g.fill();
  g.fillStyle = '#121529'; g.beginPath(); g.arc(1120, 1760, 720, 0, 7); g.fill();
}
function drawGrid(g, cam, a) {
  if (a <= 0.003) return;
  setWorld(g, cam);
  const px = 1 / cam.k;
  const x0 = cam.camX - (cam.cx + 60) / cam.k, x1 = cam.camX + (W - cam.cx + 60) / cam.k;
  const y0 = cam.camY - (H - cam.cy + 60) / cam.k, y1 = cam.camY + (cam.cy + 60) / cam.k;
  g.save(); g.globalAlpha = a; g.lineWidth = px;
  for (let x = Math.floor(x0 / 50) * 50; x <= x1; x += 50) { g.strokeStyle = (Math.round(x) % 250 === 0) ? 'rgba(96,165,250,.13)' : 'rgba(96,165,250,.05)'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  for (let y = Math.floor(y0 / 50) * 50; y <= y1; y += 50) { g.strokeStyle = (Math.round(y) % 250 === 0) ? 'rgba(96,165,250,.13)' : 'rgba(96,165,250,.05)'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  g.restore();
}

/* ---------- Chữ ---------- */
const CYAN = 'rgba(56,189,248,1)', AMBER = 'rgba(251,191,36,1)';
const COL = { I: '#38bdf8', J: '#fbbf24', d: '#f87171', h: '#4ade80', D: '#a78bfa', th: '#f472b6', K: '#f8fafc', A: '#fca5a5', gold: '#fbd069' };
const DCOL = { I: '#0b6aa2', J: '#b45309', d: '#c0262d', h: '#15803d', D: '#6d28d9', th: '#be185d' };   // trên nền thẻ sáng
function text(g, s, x, y, o = {}) {
  if ((o.a ?? 1) <= 0.003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = `${o.w || 700} ${o.size || 48}px ${o.font || FONT}`;
  g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle';
  if (o.ls) g.letterSpacing = o.ls;
  g.globalAlpha = o.a ?? 1;
  g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sc !== undefined) g.scale(o.sc, o.sc);
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur || 24; }
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || 8; g.strokeStyle = o.stroke; g.strokeText(s, 0, 0); }
  g.fillStyle = o.color || '#fff'; g.fillText(s, 0, 0);
  g.restore();
}
function rich(g, parts, x, y, o = {}) {
  if ((o.a ?? 1) <= 0.003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = `${o.w || 800} ${o.size || 60}px ${o.font || FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.globalAlpha = o.a ?? 1;
  const tw = parts.reduce((s, p) => s + g.measureText(p[0]).width, 0);
  let cx = x - tw / 2;
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur || 18; }
  for (const [s, c] of parts) { g.fillStyle = c; g.fillText(s, cx, y + (o.dy || 0)); cx += g.measureText(s).width; }
  g.restore();
}
function pill(g, s, x, y, o = {}) {
  if ((o.a ?? 1) <= 0.003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  const size = o.size || 34;
  g.font = `${o.w || 700} ${size}px ${o.font || FONT}`;
  const pw = g.measureText(s).width + 2 * (o.pad || 22), ph = size * 1.55;
  g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sc !== undefined) g.scale(o.sc, o.sc);
  g.globalAlpha = o.a ?? 1;
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = 26; }
  g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
  g.fillStyle = o.bg || 'rgba(5,14,34,.9)'; g.fill(); g.shadowBlur = 0;
  g.lineWidth = 3; g.strokeStyle = o.border || '#38bdf8'; g.stroke();
  g.fillStyle = o.color || '#e2e8f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s, 0, 2);
  g.restore();
}
function popA(t, t0, dur = .3) { const p = prog(t, t0, t0 + dur); return { a: clamp(p * 3), sc: p <= 0 ? .55 : lerp(.55, 1, eBack(p)) }; }

/* ---------- Công thức: MathJax → SVG → ảnh vẽ lên canvas ---------- */
const MATH = new Map();
const MATH_PENDING = [];
function needMath(tex, col, fs) {
  const k = tex + '§' + col + '§' + fs;
  if (!MATH.has(k)) { MATH.set(k, null); MATH_PENDING.push([k, tex, col, fs]); }
  return MATH.get(k);
}
async function buildMath() {
  await MathJax.startup.promise;
  const jobs = MATH_PENDING.splice(0).map(([k, tex, col, fs]) => new Promise(res => {
    let node;
    try { node = MathJax.tex2svg(tex, { display: false }); } catch (e) { console.log('MATH ERR', tex, e.message); res(); return; }
    const svg = node.querySelector('svg');
    if (node.querySelector('[data-mjx-error]') || node.querySelector('merror')) console.log('MATH ERROR in', tex);
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    const w = vb[2] / 1000 * fs, h = vb[3] / 1000 * fs, asc = -vb[1] / 1000 * fs;
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    svg.setAttribute('style', 'color:' + col);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const str = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => { MATH.set(k, { img, w, h, asc }); res(); };
    img.onerror = () => { console.log('MATH IMG ERR', tex); res(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  }));
  await Promise.all(jobs);
}
// dòng chữ trộn công thức: "chữ $tex$ chữ [[nhấn]]"
function mlayout(g, s, o = {}) {
  const size = o.size || 40, ms = o.ms || Math.round(size * 1.1), col = o.color || '#fff', mc = o.mc || col;
  const segs = []; let tw = 0, asc = size * .78, desc = size * .26;
  s.split('$').forEach((p, i) => {
    if (!p) return;
    if (i % 2) {
      const M = needMath(p, mc, ms);
      const w = M ? M.w : p.length * ms * .42;
      segs.push({ M, w }); tw += w;
      if (M) { asc = Math.max(asc, M.asc); desc = Math.max(desc, M.h - M.asc); }
    } else {
      for (const q of p.split(/(\[\[.*?\]\])/)) {
        if (!q) continue;
        const hl = q.startsWith('[[');
        const str = hl ? q.slice(2, -2) : q;
        const font = `${hl ? 800 : (o.w || 600)} ${size}px ${FONT}`;
        g.font = font;
        const w = g.measureText(str).width;
        segs.push({ s: str, font, hl, w }); tw += w;
      }
    }
  });
  return { segs, tw, asc, desc, o };
}
function mdraw(g, L, x, y, o = {}) {            // y = đường chân chữ
  const a = o.a ?? 1; if (a <= 0.003) return;
  const align = o.align || 'center';
  let cx = align === 'center' ? x - L.tw / 2 : align === 'right' ? x - L.tw : x;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  if (o.sc !== undefined && o.sc !== 1) { g.translate(x, y); g.scale(o.sc, o.sc); g.translate(-x, -y); }
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur || 14; }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  for (const sg of L.segs) {
    if (sg.M !== undefined) { if (sg.M) g.drawImage(sg.M.img, cx, y - sg.M.asc, sg.M.w, sg.M.h); }
    else { g.font = sg.font; g.fillStyle = sg.hl ? (L.o.hl || '#fde68a') : (L.o.color || '#fff'); g.fillText(sg.s, cx, y); }
    cx += sg.w;
  }
  g.restore();
}
function mtext(g, s, x, y, o = {}) {            // y = tâm dọc của dòng
  const L = mlayout(g, s, o);
  mdraw(g, L, x, y + (L.asc - L.desc) / 2, o);
  return L;
}

/* ---------- Tiêu đề, thẻ, chú thích, huy hiệu (phong cách Câu 2) ---------- */
function drawTitle(g, lines, a, u, dy = 0) {
  if (a <= 0.003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  const two = lines.length > 1, size = 54;
  const ys = two ? [146, 210] : [168];
  g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const top = ys[0] - 34 + dy, bot = ys[ys.length - 1] + 34 + dy;
  const gr = g.createLinearGradient(0, top, 0, bot);
  gr.addColorStop(0, '#5ea6f2'); gr.addColorStop(1, two ? '#2ec4d6' : '#3fb4e6');
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14;
  let mw = 0;
  lines.forEach((s, i) => { g.fillStyle = gr; g.fillText(s, W / 2, ys[i] + dy); mw = Math.max(mw, g.measureText(s).width); });
  g.shadowBlur = 0;
  const uy = (two ? 252 : 214) + dy, uw = (mw + 10) * eOut(clamp(u));
  g.fillStyle = '#d4b86a'; g.fillRect(W / 2 - uw / 2, uy - 2.5, uw, 5);
  g.restore();
}
function cardFrame(g, x, y, w, h, a, sc = 1) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-x - w / 2, -y - h / 2);
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 34; g.shadowOffsetY = 8;
  g.fillStyle = '#22252e'; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.lineWidth = 2; g.strokeStyle = '#3b4150'; g.stroke();
  g.fillStyle = '#cdd7c1'; g.beginPath(); g.roundRect(x + 16, y + 16, w - 32, h - 32, 18); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.stroke();
  g.restore();
}
// thẻ công thức: C = {t0, t1, top, w, lines:[{t, s, size, ms, gap, items:[{t,s}], note}]}
function drawCard(g, C, t) {
  const a = vis(t, C.t0, C.t1, .35, .35);
  const lay = C.lines.map(l => {
    const o = { size: l.size || 36, ms: l.ms || 42, color: l.color || '#1f2937', mc: l.mc || '#111827', w: l.w || 600, hl: l.hl || '#b45309' };
    if (l.items) {
      const Ls = l.items.map(it => mlayout(g, it.s, o));
      const gap = l.gap || 56;
      const tw = Ls.reduce((s, L) => s + L.tw, 0) + gap * (Ls.length - 1);
      return { l, o, Ls, tw, gap, asc: Math.max(...Ls.map(L => L.asc)), desc: Math.max(...Ls.map(L => L.desc)) };
    }
    const L = mlayout(g, l.s, o);
    return { l, o, L, tw: L.tw, asc: L.asc, desc: L.desc };
  });
  if (a <= 0.003) return;
  const padY = C.padY || 38, gapY = C.gapY || 20, w = C.w || 940, x = (W - w) / 2;
  let hsum = 0; lay.forEach((r, i) => { hsum += r.asc + r.desc + (i ? (r.l.gap ?? gapY) : 0); });
  const h = hsum + 2 * padY + 32;
  const sc = lerp(.96, 1, eOut(prog(t, C.t0, C.t0 + .35)));
  cardFrame(g, x, C.top, w, h, a, sc);
  let y = C.top + 16 + padY, latest = -1;
  lay.forEach((r, i) => { const ti = r.l.items ? r.l.items[0].t : r.l.t; if (t >= ti) latest = i; });
  lay.forEach((r, i) => {
    if (i) y += (r.l.gap ?? gapY);
    const base = y + r.asc;
    const ti = r.l.items ? r.l.items[0].t : r.l.t;
    const tOut = r.l.tOut ?? 1e9;
    const la = a * clamp((t - ti) / .35) * clamp((tOut - t) / .3);
    // dải nhấn cho dòng đang được nói tới
    const nextT = (lay[i + 1] && (lay[i + 1].l.items ? lay[i + 1].l.items[0].t : lay[i + 1].l.t)) || 1e9;
    const hlA = la * (C.noBand ? 0 : 1) * clamp((nextT + .2 - t) / .4) * (i === latest ? 1 : 0);
    if (hlA > 0.003 && !r.l.noBand) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .55 * hlA;
      g.fillStyle = '#f6e7a8'; g.beginPath(); g.roundRect(x + 34, y - 8, w - 68, r.asc + r.desc + 16, 12); g.fill(); g.restore();
    }
    const dy = (1 - eOut(clamp((t - ti) / .35))) * 14;
    if (r.l.items) {
      let cx = W / 2 - r.tw / 2;
      r.Ls.forEach((L, j) => {
        const tj = r.l.items[j].t;
        const ja = a * clamp((t - tj) / .35) * clamp((tOut - t) / .3);
        mdraw(g, L, cx, base + (1 - eOut(clamp((t - tj) / .35))) * 14, { a: ja, align: 'left' });
        cx += L.tw + r.gap;
      });
    } else mdraw(g, r.L, W / 2, base + dy, { a: la });
    y += r.asc + r.desc;
  });
  C._h = h;
}
function drawCaption(g, s, a, t0, t) {          // hộp chú thích có vạch vàng (giữa dưới)
  if (a <= 0.003) return;
  const lines = s.split('\n');
  const Ls = lines.map(l => mlayout(g, l, { size: 40, ms: 44, color: '#f1f5f9', mc: '#ffffff', w: 600, hl: '#fde68a' }));
  const tw = Math.max(...Ls.map(L => L.tw));
  const lh = 58, bh = lines.length * lh + 34, bw = tw + 90;
  const cy = 1600 + (1 - eOut(prog(t, t0, t0 + .3))) * 18;
  const x = W / 2 - bw / 2, y = cy - bh / 2;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.fillStyle = 'rgba(10,16,30,.78)'; g.beginPath(); g.roundRect(x, y, bw, bh, 16); g.fill();
  g.fillStyle = '#fbd069'; g.beginPath(); g.roundRect(x + 14, y + 14, 9, bh - 28, 4.5); g.fill();
  g.restore();
  Ls.forEach((L, i) => mdraw(g, L, W / 2 + 18, y + 17 + i * lh + lh / 2 + (L.asc - L.desc) / 2, { a }));
}
const AVATAR = new Image();
function drawBadge(g, cx, cy, sc, a) {          // cx, cy: tâm ảnh đại diện
  if (a <= 0.003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  const R = 71 * sc, ph = 150 * sc, fs = 44 * sc;
  g.font = `700 ${fs}px ${FONT}`;
  const name = 'Nguyễn Hữu Nhân', tw = g.measureText(name).width;
  const x0 = cx - R - 6 * sc, x1 = cx + R + 26 * sc + tw + 40 * sc;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20 * sc;
  g.beginPath(); g.roundRect(x0, cy - ph / 2, x1 - x0, ph, ph / 2);
  g.fillStyle = 'rgba(12,16,34,.94)'; g.fill(); g.shadowBlur = 0;
  g.lineWidth = Math.max(2, 3.2 * sc); g.strokeStyle = '#d6a93e'; g.stroke();
  const gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  gr.addColorStop(0, '#f7b733'); gr.addColorStop(1, '#e5484d');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R - 7 * sc, 0, 7); g.clip();
  if (AVATAR.complete && AVATAR.naturalWidth) g.drawImage(AVATAR, cx - R + 7 * sc, cy - R + 7 * sc, 2 * (R - 7 * sc), 2 * (R - 7 * sc));
  g.restore();
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6;
  g.fillText(name, cx + R + 26 * sc, cy + 2 * sc);
  g.restore();
}
function flash(g, t, t0, dur, col, amax) {
  const p = prog(t, t0, t0 + dur); if (t < t0 || p >= 1) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = col; g.globalAlpha = amax * (1 - p); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
}
function stamp(g, s, x, y, t, t0, t1, o = {}) {  // chữ đóng dấu bật mạnh
  if (t < t0 || t > t1) return;
  const inP = prog(t, t0, t0 + .22), outP = prog(t, t1 - .25, t1);
  const sc = lerp(1.9, 1, eBack(inP)) * (1 - .4 * eOut(outP));
  text(g, s, x, y, { size: o.size || 150, w: 900, font: INTER, color: o.color || '#ff3b3b', stroke: '#ffffff', sw: o.sw || 13, rot: o.rot ?? -.1, sc, a: clamp(inP * 4) * (1 - outP), shadow: 'rgba(0,0,0,.7)', blur: 30 });
}
