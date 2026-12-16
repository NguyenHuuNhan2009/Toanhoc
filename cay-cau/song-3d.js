/* =====================================================================
   CÂU 6 · CÂY CẦU QUA SÔNG — THẾ GIỚI 3D DÙNG CHUNG
   Đề: Skill Toán Thực Tế · Hàm số và Vecto (tác giả Lê Văn Chiến — Anh Shiper Toán).
   Dùng cho trang mô phỏng (cay-cau/index.html) và video 9:16 (cay-cau/nguon/video.js),
   nên con sông, hai mảnh vườn, cây cầu và màu sắc ở web và video là một.

   Đơn vị: mét. Trục Y hướng lên. 1 đơn vị trên hệ trục Oxy của đề = 10 m.
   Điểm (x; y) của đề  ↔  điểm thế giới (X; Y; Z) = (10x; 0; −10y):
   Ox hướng đông (+X), Oy hướng bắc (−Z). Nhìn từ trên xuống (máy quay hướng −Y, đầu hướng −Z) thấy đúng hình trong sách.
     bờ dưới  y = f(x) = −2x³ + 6x² = −2x²(x − 3)
     bờ trên  y = g(x) = f(x) + 2            (B(2; 10) là điểm cực đại của g)
     vườn S₁ = {0 ≤ x ≤ 2, g(x) ≤ y ≤ 10}    (giữa trục Oy, hàng rào AB và bờ trên)
     vườn S₂ = {0 ≤ x ≤ 3, 0 ≤ y ≤ f(x)}     (giữa đường làng Ox và bờ dưới)
   Cầu ngắn nhất: P(1 + t; f(1 + t)) và Q(1 − t; g(1 − t)) đối xứng qua tâm K(1; 5), t ≈ 0,1635, PQ ≈ 0,33167 → 3,32 m.
   Mặt đất ở Y = 0; lòng sông khoét xuống theo khoảng cách có dấu tới hai bờ; mặt nước ở Y = WATER_Y.
   ===================================================================== */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';

/* =====================================================================
   1. TOÁN
   ===================================================================== */
export const PI = Math.PI, U = 10;
export const f = x => x * x * (6 - 2 * x);
export const g = x => f(x) + 2;
export const fp = x => 12 * x - 6 * x * x;
export const fpp = x => 12 - 12 * x;
export const PT = { O: [0, 0], X3: [3, 0], A: [0, 10], B: [2, 10], I: [1, 4], J: [1, 6], K: [1, 5] };
// M(1 + t; f(1 + t)) trên bờ dưới: KM² = t² + (2t³ − 6t + 1)²; cầu đối xứng qua K dài 2·KM
export const kmOf = t => Math.hypot(t, 2 * t * t * t - 6 * t + 1);
export const lenOf = t => 2 * kmOf(t);
// (KM²)′ = 0 ⇔ 12t⁵ − 48t³ + 6t² + 37t − 6 = 0, nghiệm trong (0,1; 0,25)
export const T_OPT = (() => {
  const h = t => 12 * t ** 5 - 48 * t ** 3 + 6 * t * t + 37 * t - 6;
  let a = .1, b = .25; for (let i = 0; i < 90; i++) { const m = (a + b) / 2; if (h(a) * h(m) <= 0) b = m; else a = m; }
  return (a + b) / 2;
})();
export const L_OPT = lenOf(T_OPT);                 // ≈ 0,331673 đơn vị
export const L_OPT_M = L_OPT * U;                  // ≈ 3,3167 m
export const L_TAN_M = 20 / Math.sqrt(37);         // ≈ 3,2880 m: khoảng cách hai tiếp tuyến tại I, J (bẫy "coi bờ là đường thẳng")
export const P_OPT = [1 + T_OPT, f(1 + T_OPT)], Q_OPT = [1 - T_OPT, g(1 - T_OPT)];
export const W3 = (x, y, h = 0, o = new THREE.Vector3()) => o.set(U * x, h, -U * y);
export const M2 = (X, Z) => [X / U, -Z / U];
export const WATER_Y = -0.34;

// điểm trên bờ trên (x ∈ [lo; hi], mặc định bờ của vườn S₁) gần (px; py) nhất
export function nearestOnG(px, py, lo = 0, hi = 2) {
  const d2 = x => (x - px) ** 2 + (g(x) - py) ** 2, N = 360;
  let best = lo, bd = Infinity;
  for (let i = 0; i <= N; i++) { const x = lo + (hi - lo) * i / N, d = d2(x); if (d < bd) { bd = d; best = x; } }
  let a = Math.max(lo, best - (hi - lo) / N), b = Math.min(hi, best + (hi - lo) / N);
  for (let i = 0; i < 50; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (d2(m1) < d2(m2)) b = m2; else a = m1; }
  return (a + b) / 2;
}
// cây cầu đặt từ P(xp; f(xp)) trên bờ vườn S₂, vuông góc với bờ bên kia (tới điểm gần nhất của bờ vườn S₁)
export function bridgeFromP(xp) {
  const py = f(xp), qx = nearestOnG(xp, py), qy = g(qx);
  return { P: [xp, py], Q: [qx, qy], L: Math.hypot(xp - qx, py - qy) };
}

/* =====================================================================
   2. TIỆN ÍCH
   ===================================================================== */
function mulberry(a) { return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const COL = h => new THREE.Color(h);
function radialTex(stops, n = 128) {
  const c = canvasOf(n, n), g2 = c.getContext('2d'), gr = g2.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  stops.forEach(([p, col]) => gr.addColorStop(p, col)); g2.fillStyle = gr; g2.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// nhiễu giá trị 2D (JS) — dùng cho độ cao, rải cây
function vnoise(seed) {
  const r = mulberry(seed), P = new Float32Array(512); for (let i = 0; i < 512; i++) P[i] = r();
  const hh = (i, j) => P[((i * 73 + j * 151) % 512 + 512) % 512];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hh(i, j), b = hh(i + 1, j), c = hh(i, j + 1), d = hh(i + 1, j + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
}
// độ lệch theo VỊ TRÍ đỉnh: đỉnh trùng nhau lệch như nhau nên khối không hở
function hash3(x, y, z, s) {
  const r = mulberry((Math.round(x * 997) * 73856093) ^ (Math.round(y * 991) * 19349663) ^ (Math.round(z * 983) * 83492791) ^ (s * 2654435761));
  return [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
}
function jitterGeo(g2, amt, seed) {
  const p = g2.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = hash3(x, y, z, seed); p.setXYZ(i, x + h[0] * amt, y + h[1] * amt * .6, z + h[2] * amt); }
  return g2;
}
// gộp các khối thành một lưới low-poly: mặt phẳng, màu theo từng tam giác, mặt hướng lên sáng hơn
function bakeParts(parts) {
  const P = [], N = [], Cc = [], col = new THREE.Color();
  for (const q of parts) {
    let g2 = q.geo; if (g2.index) g2 = g2.toNonIndexed(); g2.computeVertexNormals();
    const p = g2.attributes.position.array, n = g2.attributes.normal.array, r = mulberry(q.seed ?? 1);
    const vc = g2.attributes.color ? g2.attributes.color.array : null;
    for (let i = 0; i < p.length; i += 9) {
      const ny = (n[i + 1] + n[i + 4] + n[i + 7]) / 3;
      if (vc) col.setRGB(vc[i], vc[i + 1], vc[i + 2]); else col.copy(q.color);
      col.multiplyScalar((1 + (r() - .5) * 2 * (q.vary ?? .1)) * (1 + (q.top ?? 0) * ny));
      for (let k = 0; k < 9; k += 3) { P.push(p[i + k], p[i + k + 1], p[i + k + 2]); N.push(n[i + k], n[i + k + 1], n[i + k + 2]); Cc.push(col.r, col.g, col.b); }
    }
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g2.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g2.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g2.computeBoundingSphere();
  return g2;
}
// dải băng cong (lá dừa, lá chuối): tâm theo đường cong, gập chữ V dọc gân giữa
function ribbon(path, widthAt, fold, colA, colB, n) {
  const P = [], Cc = [], up = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
  const pts = []; for (let i = 0; i <= n; i++) pts.push(path(i / n));
  const ca = COL(colA), cb = COL(colB), cc = new THREE.Color();
  const row = [];
  for (let i = 0; i <= n; i++) {
    const p = pts[i], q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)];
    t.subVectors(q, o).normalize(); up.set(0, 1, 0);
    side.crossVectors(t, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    nrm.crossVectors(side, t).normalize();
    const w = widthAt(i / n), fz = fold * w;
    row.push([p.clone().addScaledVector(side, -w).addScaledVector(nrm, -fz), p.clone().addScaledVector(nrm, fz * .3), p.clone().addScaledVector(side, w).addScaledVector(nrm, -fz)]);
  }
  for (let i = 0; i < n; i++) {
    cc.copy(ca).lerp(cb, (i + .5) / n);
    for (const [a, b] of [[0, 1], [1, 2]]) {
      const A = row[i][a], B = row[i][b], C2 = row[i + 1][a], D = row[i + 1][b];
      P.push(A.x, A.y, A.z, C2.x, C2.y, C2.z, B.x, B.y, B.z, B.x, B.y, B.z, C2.x, C2.y, C2.z, D.x, D.y, D.z);
      for (let k = 0; k < 6; k++) Cc.push(cc.r, cc.g, cc.b);
    }
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g2.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return g2;
}
function tube(pts, r0, r1, seg = 6) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g2 = new THREE.TubeGeometry(curve, Math.max(4, pts.length * 3), 1, seg, false);
  const p = g2.attributes.position, uv = g2.attributes.uv, tmp = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), at = curve.getPointAt(Math.min(1, u)); tmp.set(p.getX(i), p.getY(i), p.getZ(i));
    c.subVectors(tmp, at).multiplyScalar(r0 + (r1 - r0) * u); p.setXYZ(i, at.x + c.x, at.y + c.y, at.z + c.z);
  }
  return g2;
}

/* =====================================================================
   3. CÂY CỐI, RAU, CỎ — hình học low-poly gộp sẵn (một lưới mỗi loại)
   ===================================================================== */
function palmGeo(seed) {                               // dừa: thân cong có đốt, 10 tàu lá gập chữ V, chùm trái
  const r = mulberry(seed), parts = [];
  const H = 8.5 + r() * 4, lean = .25 + r() * .35, la = r() * 2 * PI;
  const trunk = []; for (let i = 0; i <= 8; i++) { const u = i / 8; trunk.push(new THREE.Vector3(Math.cos(la) * lean * H * u * u * .55, H * u, Math.sin(la) * lean * H * u * u * .55)); }
  const tg = tube(trunk, .26, .16, 7);
  const tc = tg.attributes.position, cols = [];
  for (let i = 0; i < tc.count; i++) { const k = Math.floor(tc.getY(i) / .55) % 2; const c = COL(k ? 0x7a6650 : 0x8e7a60); cols.push(c.r, c.g, c.b); }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  parts.push({ geo: tg, vary: .05, seed });
  const top = trunk[8];
  const nF = 10 + Math.floor(r() * 3);
  for (let k = 0; k < nF; k++) {
    const az = k / nF * 2 * PI + r() * .4, up0 = .55 + r() * .5, len = 4.2 + r() * 1.3, droop = 1.6 + r() * 1.2;
    const dx = Math.cos(az), dz = Math.sin(az);
    const path = u => new THREE.Vector3(top.x + dx * len * u, top.y + up0 * len * u * (1 - u) * 1.2 - droop * u * u * u * 1.4, top.z + dz * len * u);
    parts.push({ geo: ribbon(path, u => .62 * Math.sin(PI * Math.min(1, u * 1.08)) * (1 - .35 * u) + .04, .55, 0x7da13c, 0x3f6b2a, 10), vary: .08, top: .25, seed: seed * 7 + k });
  }
  for (let k = 0; k < 4; k++) {
    const s = new THREE.IcosahedronGeometry(.2, 0); const az = k / 4 * 2 * PI + r();
    s.translate(top.x + Math.cos(az) * .28, top.y - .35 - r() * .1, top.z + Math.sin(az) * .28);
    parts.push({ geo: s, color: COL(k % 2 ? 0x8a8a2c : 0x6f7a2a), vary: .1, seed: seed + 50 + k });
  }
  return { geo: bakeParts(parts), H: H + 1.5, R: 4.5 };
}
function bananaGeo(seed) {                             // chuối: thân giả, 7 lá to cong
  const r = mulberry(seed), parts = [];
  const H = 2.2 + r() * .8;
  const tg = new THREE.CylinderGeometry(.13, .2, H, 7); tg.translate(0, H / 2, 0);
  parts.push({ geo: tg, color: COL(0x7d8a45), vary: .06, seed });
  for (let k = 0; k < 7; k++) {
    const az = k / 7 * 2 * PI + r() * .5, len = 1.9 + r() * .8, up = .9 + r() * .7, dx = Math.cos(az), dz = Math.sin(az);
    const path = u => new THREE.Vector3(dx * len * u * .95, H - .1 + up * Math.sin(PI * u * .8) * 1.1 - u * u * 1.1, dz * len * u * .95);
    parts.push({ geo: ribbon(path, u => .34 * Math.sin(PI * Math.min(1, .08 + u)) + .02, .18, 0x8cbf3f, 0x5e9a33, 8), vary: .08, top: .2, seed: seed * 5 + k });
  }
  return { geo: bakeParts(parts), H: H + 1.6, R: 2.2 };
}
function bambooGeo(seed) {                             // bụi tre: thân mảnh nghiêng ra, tán lá dài
  const r = mulberry(seed), parts = [];
  const n = 11 + Math.floor(r() * 6);
  for (let k = 0; k < n; k++) {
    const az = r() * 2 * PI, rad = r() * .9, H = 8 + r() * 5, lean = .15 + r() * .35;
    const pts = []; for (let i = 0; i <= 5; i++) { const u = i / 5; pts.push(new THREE.Vector3(Math.cos(az) * (rad + lean * H * u * u * .6), H * u, Math.sin(az) * (rad + lean * H * u * u * .6))); }
    parts.push({ geo: tube(pts, .07, .035, 5), color: COL(k % 3 ? 0x7f9a4a : 0x9aa55a), vary: .1, seed: seed + k });
    for (let j = 0; j < 4; j++) {
      const u = .45 + j * .15 + r() * .05, p = new THREE.CatmullRomCurve3(pts).getPointAt(Math.min(1, u));
      const ig = new THREE.IcosahedronGeometry(1.05 + r() * .6, 0); ig.scale(1.25, .55, 1.25); jitterGeo(ig, .25, seed * 13 + k * 7 + j);
      ig.translate(p.x + (r() - .5) * .8, p.y, p.z + (r() - .5) * .8);
      parts.push({ geo: ig, color: COL([0x6f9a3c, 0x7aa443, 0x5f8c35, 0x86ad4a][j]), vary: .12, top: .3, seed: seed * 17 + k * 5 + j });
    }
  }
  return { geo: bakeParts(parts), H: 13, R: 3.5 };
}
function broadTreeGeo(seed, detail = 0) {               // cây lá rộng (bàng, gạo…): thân, chạc, vài khối tán
  const r = mulberry(seed), parts = [];
  const tg = new THREE.CylinderGeometry(.26, .45, 4.6, 6); tg.translate(0, 2.3, 0);
  parts.push({ geo: tg, color: COL(0x5e4430), vary: .08, seed });
  for (let b = 0; b < 2; b++) {
    const bg = new THREE.CylinderGeometry(.11, .2, 2.4, 5); bg.translate(0, 1.2, 0); bg.rotateZ((b ? 1 : -1) * (.55 + r() * .3)); bg.rotateY(r() * PI); bg.translate(0, 3.6, 0);
    parts.push({ geo: bg, color: COL(0x5e4430), vary: .08, seed: seed + b });
  }
  const blobs = [[0, 7.2, 0, 2.9], [1.8, 6.2, .6, 2.2], [-1.6, 6.4, -.8, 2.3], [.3, 8.6, -.4, 2.0], [-.6, 5.8, 1.5, 1.9]];
  const cols = [0x4f7d32, 0x588838, 0x62913c, 0x6a983e, 0x537f34];
  blobs.forEach(([x, y, z, rad], i) => {
    const ig = new THREE.IcosahedronGeometry(rad * (.9 + r() * .22), detail); jitterGeo(ig, rad * .17, seed * 11 + i); ig.rotateY(r() * PI); ig.translate(x, y, z);
    parts.push({ geo: ig, color: COL(cols[i]), vary: .12, top: .32, seed: seed * 17 + i });
  });
  return { geo: bakeParts(parts), H: 10.5, R: 3.9 };
}
function fruitTreeGeo(seed, kind) {                    // cây ăn trái (xoài: tán sẫm, cam: tán tròn có trái)
  const r = mulberry(seed), parts = [];
  const tg = new THREE.CylinderGeometry(.13, .22, 1.6, 6); tg.translate(0, .8, 0);
  parts.push({ geo: tg, color: COL(0x5a4230), vary: .08, seed });
  const big = kind === 0, R0 = big ? 1.9 : 1.45, y0 = big ? 2.9 : 2.35;
  const blobs = big ? [[0, y0, 0, R0], [1.1, y0 - .4, .4, R0 * .7], [-1.0, y0 - .3, -.5, R0 * .72], [.2, y0 + .9, -.2, R0 * .66]]
    : [[0, y0, 0, R0], [.7, y0 - .35, .5, R0 * .65], [-.6, y0 - .2, -.5, R0 * .68]];
  const cols = big ? [0x2f5b28, 0x36632c, 0x2c5526, 0x3a6a2e] : [0x467a2e, 0x4f8433, 0x447430];
  blobs.forEach(([x, y, z, rad], i) => {
    const ig = new THREE.IcosahedronGeometry(rad, 1); jitterGeo(ig, rad * .12, seed * 11 + i); ig.translate(x, y, z);
    parts.push({ geo: ig, color: COL(cols[i]), vary: .1, top: .3, seed: seed * 17 + i });
  });
  const nf = big ? 7 : 14, fc = big ? [0xd9b43a, 0xb9c24a] : [0xf09a2a, 0xf4b23c];
  for (let k = 0; k < nf; k++) {
    const th = r() * 2 * PI, ph = .25 + r() * 1.05, rr = R0 * 1.0;
    const s = new THREE.IcosahedronGeometry(big ? .16 : .13, 0); s.scale(1, big ? 1.4 : 1, 1);
    s.translate(Math.cos(th) * Math.sin(ph) * rr, y0 + Math.cos(ph) * rr * .9, Math.sin(th) * Math.sin(ph) * rr);
    parts.push({ geo: s, color: COL(fc[k % 2]), vary: .08, seed: seed * 23 + k });
  }
  return { geo: bakeParts(parts), H: big ? 5 : 4, R: R0 + .6 };
}
function bushGeo(seed) {
  const parts = [];
  [[0, .7, 0, .95], [.75, .55, .3, .72], [-.7, .5, -.35, .7], [.1, 1.0, -.5, .62]].forEach(([x, y, z, rad], i) => {
    const ig = new THREE.IcosahedronGeometry(rad, 0); jitterGeo(ig, rad * .18, seed * 5 + i); ig.translate(x, y, z);
    parts.push({ geo: ig, color: COL([0x4e7a32, 0x588536, 0x46702d, 0x628c3a][i]), vary: .12, top: .32, seed: seed * 3 + i });
  });
  return { geo: bakeParts(parts), H: 1.7, R: 1.5 };
}
function vegGeo(kind, seed) {                          // 0 rau cải (hoa thị), 1 bắp cải, 2 cà chua (bụi có trái đỏ, cọc)
  const r = mulberry(seed), parts = [];
  if (kind === 0) {
    for (let k = 0; k < 7; k++) {
      const az = k / 7 * 2 * PI + r() * .3, len = .26 + r() * .1, dx = Math.cos(az), dz = Math.sin(az);
      const path = u => new THREE.Vector3(dx * len * u, .02 + .22 * Math.sin(PI * u * .7) * (1 - u * .3), dz * len * u);
      parts.push({ geo: ribbon(path, u => .09 * Math.sin(PI * Math.min(1, .1 + u)) + .01, .2, 0x7fbf4a, 0x5f9f37, 3), vary: .1, top: .2, seed: seed * 3 + k });
    }
  } else if (kind === 1) {
    const ig = new THREE.IcosahedronGeometry(.2, 1); ig.scale(1, .8, 1); ig.translate(0, .17, 0); jitterGeo(ig, .02, seed);
    parts.push({ geo: ig, color: COL(0xa9d07e), vary: .06, top: .2, seed });
    for (let k = 0; k < 5; k++) {
      const az = k / 5 * 2 * PI + r() * .4, dx = Math.cos(az), dz = Math.sin(az);
      const path = u => new THREE.Vector3(dx * (.08 + .3 * u), .05 + .22 * Math.sin(PI * u * .8), dz * (.08 + .3 * u));
      parts.push({ geo: ribbon(path, u => .13 * Math.sin(PI * Math.min(1, .15 + u)) + .02, .3, 0x7fae5a, 0x5f8f45, 3), vary: .08, seed: seed * 5 + k });
    }
  } else {
    const st = new THREE.CylinderGeometry(.015, .015, .95, 4); st.translate(.05, .47, 0); parts.push({ geo: st, color: COL(0x8a6b45), seed });
    [[0, .45, 0, .28], [.12, .68, .05, .22], [-.1, .62, -.08, .2]].forEach(([x, y, z, rad], i) => {
      const ig = new THREE.IcosahedronGeometry(rad, 0); jitterGeo(ig, rad * .2, seed * 7 + i); ig.translate(x, y, z);
      parts.push({ geo: ig, color: COL([0x4f8a35, 0x5a9439, 0x478030][i]), vary: .12, top: .25, seed: seed * 9 + i });
    });
    for (let k = 0; k < 6; k++) {
      const s = new THREE.IcosahedronGeometry(.055, 0), az = r() * 2 * PI; s.translate(Math.cos(az) * .22, .35 + r() * .4, Math.sin(az) * .22);
      parts.push({ geo: s, color: COL(k % 3 ? 0xe5432c : 0xf0b03a), vary: .06, seed: seed * 13 + k });
    }
  }
  return bakeParts(parts);
}
function tuftGeo(seed, h0 = .5, tall = 0) {           // khóm cỏ / lau sậy ven sông: lá mảnh, gốc sẫm ngọn vàng
  const r = mulberry(seed), P = [], Cc = [], base = COL(tall ? 0x55703a : 0x4b6a2a), tip = COL(tall ? 0xc8c27a : 0xa8a64c);
  const nb = tall ? 9 : 6;
  for (let b = 0; b < nb; b++) {
    const a = b / nb * 2 * PI + r() * .8, lean = .12 + r() * .35, h = h0 * (.7 + r() * .7) * (tall ? 2.6 : 1), w = .05 + r() * .04;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w;
    P.push(-px, 0, -pz, px, 0, pz, dx * lean * h, h, dz * lean * h);
    Cc.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  if (tall) for (let b = 0; b < 3; b++) {               // bông lau
    const a = r() * 2 * PI, h = h0 * 2.9 + r() * .3, x = Math.cos(a) * .2, z = Math.sin(a) * .2;
    P.push(x - .05, h - .4, z, x + .05, h - .4, z, x, h + .05, z); const c = COL(0xe8dcc0); Cc.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g2.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g2.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return g2;
}
function flowerGeo(seed) {                             // khóm hoa vạn thọ / cúc: thân + đốm màu
  const r = mulberry(seed), parts = [];
  const ig = new THREE.IcosahedronGeometry(.2, 0); ig.scale(1.3, .7, 1.3); ig.translate(0, .16, 0); jitterGeo(ig, .04, seed);
  parts.push({ geo: ig, color: COL(0x4f7f33), vary: .1, seed });
  const pal = [[0xf4b13a, 0xf08a24], [0xf2d24a, 0xe9b93a], [0xe85a7a, 0xf08aa0], [0xf6f0e0, 0xe8dcc8]][Math.floor(r() * 4)];
  for (let k = 0; k < 7; k++) {
    const s = new THREE.IcosahedronGeometry(.06, 0), az = r() * 2 * PI, rr = r() * .22; s.translate(Math.cos(az) * rr, .27 + r() * .08, Math.sin(az) * rr);
    parts.push({ geo: s, color: COL(pal[k % 2]), vary: .05, seed: seed * 7 + k });
  }
  return bakeParts(parts);
}
function farTreeGeo() {                                // cây xa (rẻ, vẽ hàng nghìn cây)
  const tg = new THREE.CylinderGeometry(.3, .45, 2.4, 5, 1, true); tg.translate(0, 1.2, 0);
  const cg = new THREE.IcosahedronGeometry(3.4, 0); cg.scale(1, 1.25, 1); cg.translate(0, 5.2, 0);
  return bakeParts([{ geo: tg, color: COL(0x4a3628) }, { geo: cg, color: COL(0x3d6a32), vary: .12, top: .25 }]);
}
function birdGeo() {                                   // cò trắng: thân thoi, cổ, đuôi, hai cánh (đoạn trong/ngoài); đầu hướng +z
  const Nn = [0, 0, .55], T = [0, 0, -.45], Uu = [0, .075, .02], D = [0, -.06, .04], Lb = [-.07, 0, .02], Rb = [.07, 0, .02];
  const tri = [Nn, Uu, Rb, Nn, Rb, D, Nn, D, Lb, Nn, Lb, Uu, T, Rb, Uu, T, D, Rb, T, Lb, D, T, Uu, Lb, [0, 0, -.4], [-.15, 0, -.7], [.15, 0, -.7],
    [0, .03, .5], [0, .02, .86], [.03, 0, .5], [0, .02, .86], [0, 0, 1.02], [.012, .01, .86]];   // cổ + mỏ
  for (const s of [1, -1]) {
    const Wf = [.08 * s, 0, .17], Wb = [.08 * s, 0, -.13], Ef = [.55 * s, 0, .15], Eb = [.55 * s, 0, -.17], Tp = [1.15 * s, 0, -.06];
    tri.push(Wf, Ef, Eb, Wf, Eb, Wb, Ef, Tp, Eb);
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  g2.computeVertexNormals();
  return g2;
}
// núi đá vôi (karst): tròn trĩnh, vách dốc, đỉnh bo, nhiễu lồi lõm; màu: rêu xanh ở chỗ thoải, đá xám ở vách
function karstGeo(seed, H, R) {
  const r = mulberry(seed), nz = vnoise(seed * 3 + 1);
  const prof = []; const n = 22;
  const p1 = 1.6 + r() * 1.6, sq = .78 + r() * .35;
  for (let i = 0; i <= n; i++) { const u = i / n; prof.push(new THREE.Vector2(Math.max(.001, R * Math.pow(Math.max(0, 1 - Math.pow(u, p1)), .5) * (1 + .25 * (1 - u) * (1 - u))), H * u)); }
  const g2 = new THREE.LatheGeometry(prof, 30); g2.scale(1, 1, sq);
  const p = g2.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + .22 * (nz(a * 2.1 + 9, y / H * 3.2) - .5) * 2 + .1 * (nz(a * 6.3, y / H * 9) - .5) * 2;
    p.setXYZ(i, x * k, y * (1 + .06 * (nz(a * 3, 4.5) - .5)), z * k);
  }
  const ng = g2.toNonIndexed(); ng.computeVertexNormals();
  const pp = ng.attributes.position.array, nn = ng.attributes.normal.array, Cc = [], c = new THREE.Color();
  const moss = COL(0x4c6a3c), moss2 = COL(0x5d7d45), rock = COL(0x8b8a80), rock2 = COL(0x6e6d66);
  for (let i = 0; i < pp.length; i += 9) {
    const ny = (nn[i + 1] + nn[i + 4] + nn[i + 7]) / 3, yy = (pp[i + 1] + pp[i + 4] + pp[i + 7]) / 3 / H, rr = r();
    const steep = smooth(.25, .6, ny);
    c.copy(rr > .5 ? rock : rock2).lerp(rr > .3 ? moss : moss2, Math.min(1, steep + .25 + (yy > .85 ? .4 : 0)));
    c.multiplyScalar(.82 + .3 * yy);
    for (let k = 0; k < 3; k++) Cc.push(c.r, c.g, c.b);
  }
  ng.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return ng;
}

/* =====================================================================
   4. ĐƯỜNG NÉT DÀY (Line2) có quầng sáng — dùng cho cây cầu đo, đường bờ khi cần nét 3D
   ===================================================================== */
let STENCIL_ID = 0;
export function fatLine(color, width, o = {}) {
  const mats = [];
  const mk = (w, op, add) => {
    const m = new LineMaterial({ color, linewidth: w, transparent: true, opacity: op, depthTest: o.depthTest ?? true, depthWrite: false, toneMapped: false, dashed: !!o.dash });
    if (o.dash) { m.dashSize = o.dash[0]; m.gapSize = o.dash[1]; }
    if (add) m.blending = THREE.AdditiveBlending;
    m.stencilWrite = true; m.stencilRef = (STENCIL_ID++ % 255) + 1; m.stencilFunc = THREE.NotEqualStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp;
    mats.push(m); return m;
  };
  const grp = new THREE.Group();
  const core = new Line2(new LineGeometry(), mk(width, o.opacity ?? 1, false));
  const glow = o.glow ? new Line2(new LineGeometry(), mk(width * o.glow, .22, true)) : null;
  for (const l of [glow, core]) if (l) { l.frustumCulled = false; l.renderOrder = (o.order ?? 6) - (l === glow ? .01 : 0); grp.add(l); }
  const fill = (pts, seg) => {
    let g2 = core.geometry, st = g2.attributes.instanceStart;
    if (!st || st.data.count < seg) {
      const cap = Math.max(8, Math.ceil(seg * 1.25));
      g2.dispose(); g2 = new LineGeometry();
      const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 6), 6, 1).setUsage(THREE.DynamicDrawUsage);
      g2.setAttribute('instanceStart', new THREE.InterleavedBufferAttribute(ib, 3, 0));
      g2.setAttribute('instanceEnd', new THREE.InterleavedBufferAttribute(ib, 3, 3));
      if (o.dash) {
        const db = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 2), 2, 1).setUsage(THREE.DynamicDrawUsage);
        g2.setAttribute('instanceDistanceStart', new THREE.InterleavedBufferAttribute(db, 1, 0));
        g2.setAttribute('instanceDistanceEnd', new THREE.InterleavedBufferAttribute(db, 1, 1));
      }
      core.geometry = g2; if (glow) glow.geometry = g2; st = g2.attributes.instanceStart;
    }
    const A = st.data.array, Dd = o.dash ? g2.attributes.instanceDistanceStart.data : null;
    let d = 0;
    for (let i = 0; i < seg; i++) {
      const p = pts[i], q = pts[i + 1], j = 6 * i;
      A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = q.x; A[j + 4] = q.y; A[j + 5] = q.z;
      if (Dd) { Dd.array[2 * i] = d; d += p.distanceTo(q); Dd.array[2 * i + 1] = d; }
    }
    st.data.needsUpdate = true; if (Dd) Dd.needsUpdate = true;
    g2.instanceCount = seg;
  };
  const api = {
    obj: grp, mats, n: 0,
    set(pts) { if (!pts || pts.length < 2) { grp.visible = false; return api; } grp.visible = true; fill(pts, pts.length - 1); api.n = pts.length; return api; },
    opacity(a) { core.material.opacity = (o.opacity ?? 1) * a; if (glow) glow.material.opacity = .22 * a; grp.visible = a > .003 && api.n > 1; return api; },
    width(w) { core.material.linewidth = w; if (glow) glow.material.linewidth = w * o.glow; return api; },
    color(c) { for (const m of mats) m.color.set(c); return api; },
    resolution(w, h) { for (const m of mats) m.resolution.set(w, h); return api; }
  };
  return api;
}

/* =====================================================================
   5. NHÂN VẬT: ANH SHIPER CƯỠI XE MÁY (khối cơ bản; gốc ở giữa hai bánh, đầu xe hướng +z)
   ===================================================================== */
export function makeRider(o = {}) {
  const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...extra });
  const mBody = M(o.bike ?? 0x2f7d5b, { roughness: .35, metalness: .15 }), mDark = M(0x1a1b1f, { roughness: .55 }), mChrome = M(0xcfd3d8, { roughness: .25, metalness: .8 });
  const mTire = M(0x141414, { roughness: .9 }), mSeat = M(0x2a2420, { roughness: .7 }), mLight = M(0xfff4d6, { emissive: 0xfff0c8, emissiveIntensity: .8 });
  const mJacket = M(o.jacket ?? 0xf0a33a, { roughness: .55 }), mPants = M(0x2a2e38, { roughness: .8 }), mSkin = M(0xe6b08a, { roughness: .7 });
  const mHelmet = M(o.helmet ?? 0x2f8a5c, { roughness: .3, metalness: .05 }), mVisor = M(0x161a22, { roughness: .12, metalness: .6 }), mShoe = M(0x18181c);
  const boxTex = (() => {                               // thùng hàng: biểu tượng cây cầu qua sông
    const c = canvasOf(256, 256), g2 = c.getContext('2d');
    g2.fillStyle = o.boxColor ?? '#d6b97c'; g2.fillRect(0, 0, 256, 256);
    g2.fillStyle = 'rgba(0,0,0,.12)'; g2.fillRect(0, 0, 256, 14); g2.fillRect(0, 242, 256, 14);
    g2.strokeStyle = '#1b1712'; g2.lineWidth = 11; g2.lineCap = 'round';
    g2.beginPath(); g2.moveTo(40, 150); g2.quadraticCurveTo(128, 92, 216, 150); g2.stroke();
    g2.lineWidth = 7; for (const x of [76, 128, 180]) { g2.beginPath(); g2.moveTo(x, x === 128 ? 121 : 133); g2.lineTo(x, 170); g2.stroke(); }
    g2.strokeStyle = '#2f6f8f'; g2.lineWidth = 8; g2.beginPath(); g2.moveTo(30, 196); g2.bezierCurveTo(80, 182, 120, 210, 160, 196); g2.bezierCurveTo(190, 186, 210, 200, 228, 194); g2.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const mBox = M(0xffffff, { map: boxTex, roughness: .5 }), mBoxSide = M(0xb89a5e, { roughness: .55 });
  const sh = m => { m.castShadow = true; return m; };
  const root = new THREE.Group(), bike = new THREE.Group(); root.add(bike);
  // khung xe tay ga
  const body = sh(new THREE.Mesh(new THREE.BoxGeometry(.34, .32, 1.0), mBody)); body.position.set(0, .48, -.2); bike.add(body);
  const floor = sh(new THREE.Mesh(new THREE.BoxGeometry(.32, .08, .55), mDark)); floor.position.set(0, .32, .22); bike.add(floor);
  const shield = sh(new THREE.Mesh(new THREE.BoxGeometry(.4, .78, .14), mBody)); shield.position.set(0, .7, .55); shield.rotation.x = -.22; bike.add(shield);
  const seat = sh(new THREE.Mesh(new THREE.BoxGeometry(.3, .1, .62), mSeat)); seat.position.set(0, .7, -.22); bike.add(seat);
  const stem = sh(new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .55, 8), mChrome)); stem.position.set(0, .95, .6); stem.rotation.x = -.25; bike.add(stem);
  const bar = sh(new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .64, 8), mDark)); bar.rotation.z = PI / 2; bar.position.set(0, 1.18, .54); bike.add(bar);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.08, 12, 8), mLight); head.position.set(0, 1.08, .66); bike.add(head);
  const fender = sh(new THREE.Mesh(new THREE.BoxGeometry(.16, .06, .4), mBody)); fender.position.set(0, .48, .72); bike.add(fender);
  const wheels = [];
  for (const z of [.66, -.62]) {
    const w = new THREE.Group(); w.position.set(0, .26, z); bike.add(w);
    const tire = sh(new THREE.Mesh(new THREE.TorusGeometry(.2, .065, 8, 18), mTire)); tire.rotation.y = PI / 2; w.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .09, 12), mChrome); hub.rotation.z = PI / 2; w.add(hub);
    wheels.push(w);
  }
  // thùng hàng sau xe
  const box = new THREE.Group(); box.position.set(0, .98, -.58); bike.add(box);
  const boxM = sh(new THREE.Mesh(new THREE.BoxGeometry(.5, .44, .42), [mBoxSide, mBoxSide, mBoxSide, mBoxSide, mBoxSide, mBox]));
  boxM.rotation.y = PI; box.add(boxM);
  // người lái (ngồi)
  const fig = new THREE.Group(); fig.position.set(0, .72, -.2); bike.add(fig);
  const cap = (r, len, mat) => sh(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat));
  const hipL = [], torso = new THREE.Group(); torso.position.y = .06; fig.add(torso);
  const chest = cap(.17, .34, mJacket); chest.position.y = .32; chest.scale.set(1, 1, .78); torso.add(chest);
  torso.rotation.x = .18;
  const neck = new THREE.Group(); neck.position.y = .62; torso.add(neck);
  const headM = sh(new THREE.Mesh(new THREE.SphereGeometry(.112, 18, 14), mSkin)); headM.position.y = .1; neck.add(headM);
  const helmet = sh(new THREE.Mesh(new THREE.SphereGeometry(.135, 20, 12, 0, PI * 2, 0, PI * .56), mHelmet)); helmet.position.y = .13; neck.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(.139, 16, 8, -PI * .32, PI * .64, PI * .36, PI * .2), mVisor); visor.position.y = .13; neck.add(visor);
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * .11, .04, .02); fig.add(hip); hip.rotation.x = -1.45;
    const th = cap(.075, .3, mPants); th.position.y = -.2; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -.42; hip.add(knee); knee.rotation.x = 1.5;
    const shin = cap(.062, .3, mPants); shin.position.y = -.19; knee.add(shin);
    const foot = sh(new THREE.Mesh(new THREE.BoxGeometry(.11, .07, .24), mShoe)); foot.position.set(0, -.4, .05); knee.add(foot);
    hipL.push(hip);
    const sho = new THREE.Group(); sho.position.set(sd * .22, .52, 0); torso.add(sho); sho.rotation.x = -1.05; sho.rotation.z = sd * .12;
    const up = cap(.055, .22, mJacket); up.position.y = -.14; sho.add(up);
    const el = new THREE.Group(); el.position.y = -.29; sho.add(el); el.rotation.x = -.35;
    const lo = cap(.048, .2, mJacket); lo.position.y = -.13; el.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.052, 10, 8), mSkin); hand.position.y = -.27; el.add(hand);
  }
  const halo = new THREE.Mesh(new THREE.RingGeometry(.85, 1.15, 40), new THREE.MeshBasicMaterial({ color: o.ring ?? 0xf1dcab, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  halo.rotation.x = -PI / 2; halo.position.y = .03; root.add(halo);
  const mats = [mBody, mDark, mChrome, mTire, mSeat, mLight, mJacket, mPants, mSkin, mHelmet, mVisor, mShoe, mBox, mBoxSide];
  return {
    root, bike, halo, neck, mats,
    // dist: quãng đã chạy (m) để quay bánh; look: quay đầu (rad); lean: nghiêng xe
    pose(dist = 0, look = 0, lean = 0, bump = 0) {
      for (const w of wheels) w.rotation.x = dist / .27;
      neck.rotation.y = look; bike.rotation.z = lean; bike.position.y = bump;
    },
    setOpacity(a) { for (const m of mats) { m.transparent = a < .999; m.opacity = a; m.depthWrite = a > .5; } root.visible = a > .01; }
  };
}

/* =====================================================================
   6. CÂY CẦU GỖ (dựng theo P, Q trên mặt bờ; build ∈ [0; 1]: ván lắp dần rồi tới lan can)
   ===================================================================== */
export function makeBridge(o = {}) {
  const wood = new THREE.MeshStandardMaterial({ color: o.wood ?? 0x9a6b42, roughness: .8 });
  const wood2 = new THREE.MeshStandardMaterial({ color: 0x7b5233, roughness: .85 });
  const rail = new THREE.MeshStandardMaterial({ color: 0xb9895a, roughness: .7 });
  const NP = 26, WIDTH = o.width ?? 1.9;
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .07, 1), wood, NP); planks.castShadow = true; planks.receiveShadow = true;
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood2, 2); beams.castShadow = true;
  const NPOST = 6, posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.075, 1, .075), rail, NPOST * 2); posts.castShadow = true;
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .07, .07), rail, 4); rails.castShadow = true;
  const root = new THREE.Group(); root.add(planks, beams, posts, rails);
  for (const m of [planks, beams, posts, rails]) m.frustumCulled = false;
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let P0 = new THREE.Vector3(), Q0 = new THREE.Vector3(), lastKey = '';
  const hide = (m, i) => { mtx.makeScale(0, 0, 0); m.setMatrixAt(i, mtx); };
  return {
    root, mats: [wood, wood2, rail],
    // P, Q: Vector3 trên mặt bờ (đầu cầu); build: 0 → 1
    set(P, Q, build = 1) {
      const key = P.x.toFixed(3) + P.z.toFixed(3) + Q.x.toFixed(3) + Q.z.toFixed(3) + build.toFixed(3);
      if (key === lastKey) return; lastKey = key; P0.copy(P); Q0.copy(Q);
      const dx = Q.x - P.x, dz = Q.z - P.z, L = Math.hypot(dx, dz), ang = Math.atan2(-dz, dx);
      const ext = .7, Ltot = L + 2 * ext, arch = Math.min(.35, .06 * L + .08);
      const at = u => {                                  // u ∈ [0;1] dọc cầu (kể cả phần gác lên bờ)
        const d = -ext + Ltot * u, uu = clamp(d / L), y = .14 + arch * Math.sin(PI * uu) * (d >= 0 && d <= L ? 1 : 0);
        return p.set(P.x + dx / L * d, y, P.z + dz / L * d);
      };
      const bPl = clamp(build / .72), bRl = clamp((build - .62) / .38);
      for (let i = 0; i < NP; i++) {
        const u = (i + .5) / NP, k = clamp(bPl * NP * 1.05 - i);  // ván thứ i rơi xuống đúng chỗ
        if (k <= 0) { hide(planks, i); continue; }
        at(u); const drop = (1 - k * k) * 1.6;
        e.set(0, ang, (i % 3 - 1) * .012); q.setFromEuler(e); s.set(Ltot / NP * .86, 1, WIDTH * (.97 + (i % 2) * .03));
        mtx.compose(p.setY(p.y + drop), q, s); planks.setMatrixAt(i, mtx);
      }
      planks.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < 2; j++) {
        if (bPl <= .02) { hide(beams, j); continue; }
        const side = (j ? 1 : -1) * WIDTH * .36, ux = -dz / L, uz = dx / L;
        e.set(0, ang, 0); q.setFromEuler(e); s.set(Ltot * bPl, .16, .14);
        // dầm chạy từ đầu cầu P tới phần đã lắp
        const c0 = at(0).clone(); c0.x += ux * side; c0.z += uz * side;
        const c1 = at(bPl).clone(); c1.x += ux * side; c1.z += uz * side;
        p.lerpVectors(c0, c1, .5); p.y -= .12;
        mtx.compose(p, q, s); beams.setMatrixAt(j, mtx);
      }
      beams.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < NPOST * 2; j++) {
        const sideI = j % 2, i = j >> 1, u = .1 + .8 * i / (NPOST - 1), kk = clamp(bRl * (NPOST + 1) - i * .9);
        if (kk <= 0) { hide(posts, j); continue; }
        const side = (sideI ? 1 : -1) * WIDTH * .47, ux = -dz / L, uz = dx / L;
        at(u); p.x += ux * side; p.z += uz * side; const hh = .95 * kk; p.y += hh / 2;
        q.identity(); s.set(1, hh, 1); mtx.compose(p, q, s); posts.setMatrixAt(j, mtx);
      }
      posts.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < 4; j++) {
        const sideI = j % 2, lvl = j >> 1, kk = clamp(bRl * 1.6 - .6 - lvl * .2);
        if (kk <= 0) { hide(rails, j); continue; }
        const side = (sideI ? 1 : -1) * WIDTH * .47, ux = -dz / L, uz = dx / L;
        const c0 = at(.1).clone(), c1 = at(.1 + .8 * kk).clone();
        p.lerpVectors(c0, c1, .5); p.x += ux * side; p.z += uz * side; p.y += (lvl ? .55 : .93) + arch * .3;
        e.set(0, ang, 0); q.setFromEuler(e); s.set(c0.distanceTo(c1), 1, 1); mtx.compose(p, q, s); rails.setMatrixAt(j, mtx);
      }
      rails.instanceMatrix.needsUpdate = true;
      root.visible = build > .001;
    },
    // điểm trên mặt cầu ở u ∈ [0;1] (0 = đầu P, 1 = đầu Q) — cho xe chạy qua
    deckAt(u, out = new THREE.Vector3()) {
      const dx = Q0.x - P0.x, dz = Q0.z - P0.z, L = Math.hypot(dx, dz), arch = Math.min(.35, .06 * L + .08);
      return out.set(P0.x + dx * u, .18 + arch * Math.sin(PI * clamp(u)), P0.z + dz * u);
    }
  };
}

/* =====================================================================
   7. THẾ GIỚI: trời bình minh, đồng quê, con sông, hai mảnh vườn, núi đá vôi, sương, chim
   ===================================================================== */
const SKY_GLSL = `
uniform vec3 uSun, uZen, uMid, uHor, uGlow, uLow;
vec3 skyCol(vec3 d){
  float h = d.y, s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.2, h)); c = mix(c, uZen, smoothstep(0.16, 0.75, h));
  c = mix(c, uLow, smoothstep(0.02, -0.08, h));
  float band = exp(-abs(h - 0.02) * 16.0) * (0.3 + 0.7 * pow(s, 3.0));
  c += uGlow * band * 0.5 + uGlow * pow(s, 12.0) * 0.55 + uGlow * pow(s, 60.0) * 0.6;
  return c;
}`;
const NOISE_GLSL = `
float hs(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), u.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; } return s; }`;
const MATH_GLSL = `
float fX(float x){ return x * x * (6.0 - 2.0 * x); }
float fpX(float x){ return 12.0 * x - 6.0 * x * x; }`;

export function createWorld(renderer, o = {}) {
  const T0 = performance.now();
  const hi = o.hi ?? true;
  const scene = new THREE.Scene();
  const SUN = new THREE.Vector3(...(o.sun ?? [.7, .3, -.62])).normalize();
  const HAZE = new THREE.Color(o.haze ?? 0xe9c9a3);
  scene.fog = new THREE.Fog(HAZE, o.fogNear ?? 260, o.fogFar ?? 2300);
  const skyU = {
    uSun: { value: SUN }, uZen: { value: COL(o.zenith ?? 0x3f659c) }, uMid: { value: COL(o.mid ?? 0x9ab8d6) },
    uHor: { value: COL(o.horizon ?? 0xf7cf9c) }, uGlow: { value: COL(o.glow ?? 0xffd8a0) }, uLow: { value: HAZE }, uTime: { value: 0 }
  };
  // trời: dải màu + quầng mặt trời + mây mỏng
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: SKY_GLSL + NOISE_GLSL + `uniform float uTime; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); vec3 c = skyCol(d); float s = max(dot(d, uSun), 0.0);
        if (d.y > 0.0) {
          vec2 q = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.004, 0.0);
          float cl = smoothstep(0.52, 0.78, fbm(q * 1.3)) * smoothstep(0.0, 0.08, d.y) * (1.0 - smoothstep(0.35, 0.8, d.y));
          vec3 cc = mix(vec3(1.0, 0.86, 0.78), vec3(1.0, 0.78, 0.55), pow(s, 4.0));
          c = mix(c, cc * (0.9 + 0.25 * pow(s, 8.0)), cl * 0.55);
        }
        c += vec3(1.0, 0.95, 0.82) * pow(s, 2200.0) * 6.0 + vec3(1.0, 0.9, 0.7) * pow(s, 300.0) * 0.8;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // ánh sáng
  const hemi = new THREE.HemisphereLight(o.skyLight ?? 0xc3d6ee, o.groundLight ?? 0x5c5a38, o.hemiI ?? 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sunColor ?? 0xffd6a4, o.sunI ?? 2.6);
  const CEN = new THREE.Vector3(15, 0, -50);
  sun.position.copy(SUN).multiplyScalar(300).add(CEN); sun.target.position.copy(CEN); scene.add(sun, sun.target);
  if (o.shadow !== 0) {
    sun.castShadow = true; const ms = o.shadow ?? 2048; sun.shadow.mapSize.set(ms, ms);
    const sc = sun.shadow.camera, ss = o.shadowSize ?? 100; Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 120, far: 520 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = .3; sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight(o.fillColor ?? 0xa9bfff, o.fillI ?? .45); fill.position.set(-120, 80, 60); scene.add(fill);

  /* ---------- khoảng cách có dấu tới dòng sông (dương: trong lòng sông), mét ---------- */
  const XA = -1.42, XB = 3.42;                          // vùng x của đề có bờ sông (y từ ≈ −7 tới ≈ 17)
  const polyF = [], polyG = [];
  for (let x = XA; x <= XB;) { polyF.push(x, f(x)); polyG.push(x, g(x)); x += Math.min(.008, .014 / Math.sqrt(1 + fp(x) ** 2)); }
  const CS = .2, cells = new Map(), key = (i, j) => i * 73856 + j;
  for (const [arr, id] of [[polyF, 0], [polyG, 1]]) {
    for (let k = 0; k + 3 < arr.length; k += 2) {
      const i0 = Math.floor(Math.min(arr[k], arr[k + 2]) / CS), i1 = Math.floor(Math.max(arr[k], arr[k + 2]) / CS);
      const j0 = Math.floor(Math.min(arr[k + 1], arr[k + 3]) / CS), j1 = Math.floor(Math.max(arr[k + 1], arr[k + 3]) / CS);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const kk = key(i, j); let c = cells.get(kk); if (!c) cells.set(kk, c = []); c.push(id, k); }
    }
  }
  const segD2 = (arr, k, x, y) => {
    const ax = arr[k], ay = arr[k + 1], bx = arr[k + 2], by = arr[k + 3], vx = bx - ax, vy = by - ay;
    const t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1));
    const dx = ax + vx * t - x, dy = ay + vy * t - y; return dx * dx + dy * dy;
  };
  const RMAX = 1.0;                                      // đơn vị (10 m): xa hơn thì coi như "xa sông"
  function bankDist(x, y) {                              // khoảng cách (đơn vị) tới bờ gần nhất, [dF, dG]
    const ci = Math.floor(x / CS), cj = Math.floor(y / CS);
    let dF = RMAX * RMAX, dG = RMAX * RMAX;
    for (let r = 0; r <= 5; r++) {
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        const c = cells.get(key(i, j)); if (!c) continue;
        for (let n = 0; n < c.length; n += 2) { const d = segD2(c[n] ? polyG : polyF, c[n + 1], x, y); if (c[n]) { if (d < dG) dG = d; } else if (d < dF) dF = d; }
      }
      const found = Math.min(dF, dG); if (found < (r * CS) * (r * CS)) break;
    }
    return [Math.sqrt(dF), Math.sqrt(dG)];
  }
  const inBand = (x, y) => x > XA && x < XB && y > f(x) && y < g(x);
  function sdAt(X, Z) {                                  // mét; > 0 trong lòng sông
    const [x, y] = M2(X, Z); const [dF, dG] = bankDist(x, y), d = Math.min(dF, dG) * U;
    return inBand(x, y) ? d : -d;
  }
  // vùng đất: vườn, đường, nhà
  const inS1 = (x, y) => x >= 0 && x <= 2 && y >= g(x) && y <= 10;
  const inS2 = (x, y) => x >= 0 && x <= 3 && y >= 0 && y <= f(x);
  const PATH_OY = { X: -.9, w: .8, z0: -126, z1: -27 };                // lối đi dọc Oy (sát mép tây vườn S₁)
  const ROAD_OX = { Z: 1.3, w: 1.35, x0: -40, x1: 29 };                 // đường làng dọc Ox (sát mép nam vườn S₂)
  let onPath = (X, Z) => (Math.abs(X - PATH_OY.X) < PATH_OY.w && Z > PATH_OY.z0 && Z < PATH_OY.z1) || (Math.abs(Z - ROAD_OX.Z) < ROAD_OX.w && X > ROAD_OX.x0 && X < ROAD_OX.x1);
  const HOME = { x0: -48, x1: 78, z0: -170, z1: 52 };                   // khu vườn nhà; ngoài nữa là đồng lúa
  // lối mòn tới chỗ bắc cầu: từ lối Oy qua cổng rào vào vườn S₁ tới Q; từ P qua vườn S₂ xuống đường làng
  const uPQ = [(P_OPT[0] - Q_OPT[0]) / L_OPT, (P_OPT[1] - Q_OPT[1]) / L_OPT];         // hướng Q → P (hệ trục đề)
  const Qw = [U * Q_OPT[0] - uPQ[0] * 1.0, -U * Q_OPT[1] + uPQ[1] * 1.0], Pw = [U * P_OPT[0] + uPQ[0] * 1.0, -U * P_OPT[1] - uPQ[1] * 1.0];
  const GATE_Z = Qw[1] - 2.6;
  const PATH_S1 = [PATH_OY.X, GATE_Z, Qw[0], Qw[1]], PATH_S2 = [Pw[0], Pw[1], Pw[0] + 3.2, ROAD_OX.Z - .3];
  const segDist = (X, Z, s4) => { const [ax, az, bx, bz] = s4, vx = bx - ax, vz = bz - az, t = clamp(((X - ax) * vx + (Z - az) * vz) / (vx * vx + vz * vz));
    return Math.hypot(ax + vx * t - X, az + vz * t - Z); };

  /* ---------- địa hình: lưới mịn quanh sông, giãn dần ra xa ---------- */
  const FX0 = -32, FX1 = 62, FZ0 = -160, FZ1 = 44, DX = hi ? .34 : .5, DZ = hi ? .38 : .56;
  const axis = (a0, a1, d, far, grow) => {
    const out = []; for (let v = a0; v <= a1 + 1e-6; v += d) out.push(v);
    let s = d, v = a0; const lo = []; while (v > -far) { s *= grow; v -= s; lo.push(v); }
    s = d; v = out[out.length - 1]; const up = []; while (v < far) { s *= grow; v += s; up.push(v); }
    return lo.reverse().concat(out, up);
  };
  const xs = axis(FX0, FX1, DX, 2600, 1.22), zs = axis(FZ0, FZ1, DZ, 2600, 1.22);
  const NXg = xs.length, NZg = zs.length;
  const hN = vnoise(11), hN2 = vnoise(29);
  const tpos = new Float32Array(NXg * NZg * 3), tcol = new Float32Array(NXg * NZg * 3), tsd = new Float32Array(NXg * NZg);
  const cBank = COL(0x5d5636), cMud = COL(0x3f3a28), cGrass = COL(0x5e8a3c), tmpC = new THREE.Color();
  for (let j = 0; j < NZg; j++) for (let i = 0; i < NXg; i++) {
    const X = xs[i], Z = zs[j], v = j * NXg + i;
    const fine = X >= FX0 - .01 && X <= FX1 + .01 && Z >= FZ0 - .01 && Z <= FZ1 + .01;
    const sd = fine ? sdAt(X, Z) : -RMAX * U;
    tsd[v] = sd;
    let h = 0;
    if (sd > 0) h = -.62 * smooth(0, .34, sd) - .95 * smooth(.3, 3.0, sd);   // lòng sông: bờ dốc, giữa sâu
    else h = .07 * Math.exp(-((sd + .55) ** 2) / .18);                    // bờ đất hơi gồ lên
    const r = Math.hypot(X - 15, (Z + 50) * .8);
    if (r > 140) h += (hN(X / 90, Z / 90) - .5) * 1.4 * smooth(140, 400, r);    // đồng xa gợn nhẹ
    if (r > 700) h += 14 * smooth(700, 1600, r) * hN2(X / 260, Z / 260);       // đồi thấp ở chân trời
    tpos[3 * v] = X; tpos[3 * v + 1] = h; tpos[3 * v + 2] = Z;
    // màu đỉnh: cỏ (biến thiên), bờ bùn, lòng sông
    const n1 = hN(X / 7, Z / 7), n2 = hN2(X / 23, Z / 23);
    tmpC.copy(cGrass).multiplyScalar(.86 + .28 * n1).lerp(COL(0x7c8f45), .35 * n2);
    if (sd > -1.3) tmpC.lerp(cBank, smooth(-1.3, -.1, sd));
    if (sd > 0) tmpC.lerp(cMud, smooth(0, .6, sd));
    tcol[3 * v] = tmpC.r; tcol[3 * v + 1] = tmpC.g; tcol[3 * v + 2] = tmpC.b;
  }
  const tidx = new Uint32Array((NXg - 1) * (NZg - 1) * 6); let q6 = 0;
  for (let j = 0; j < NZg - 1; j++) for (let i = 0; i < NXg - 1; i++) {
    const a = j * NXg + i, b = a + 1, c = a + NXg, d = c + 1;
    tidx[q6++] = a; tidx[q6++] = c; tidx[q6++] = b; tidx[q6++] = b; tidx[q6++] = c; tidx[q6++] = d;
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
  tg.setAttribute('aSd', new THREE.BufferAttribute(tsd, 1));
  tg.setIndex(new THREE.BufferAttribute(tidx, 1)); tg.computeVertexNormals();
  const heightAt = (X, Z) => {                           // nội suy song tuyến trên lưới
    let i = 0, j = 0, lo = 0, hi2 = NXg - 1; while (hi2 - lo > 1) { const m = (lo + hi2) >> 1; if (xs[m] <= X) lo = m; else hi2 = m; } i = lo;
    lo = 0; hi2 = NZg - 1; while (hi2 - lo > 1) { const m = (lo + hi2) >> 1; if (zs[m] <= Z) lo = m; else hi2 = m; } j = lo;
    const fx = clamp((X - xs[i]) / (xs[i + 1] - xs[i])), fz = clamp((Z - zs[j]) / (zs[j + 1] - zs[j]));
    const y = (ii, jj) => tpos[3 * (jj * NXg + ii) + 1];
    return (y(i, j) * (1 - fx) + y(i + 1, j) * fx) * (1 - fz) + (y(i, j + 1) * (1 - fx) + y(i + 1, j + 1) * fx) * fz;
  };
  // vật liệu đất: màu đỉnh + hoa văn tính theo từng điểm ảnh (luống rau S₁, cỏ vườn S₂, lối đi, đồng lúa xa có ruộng nước)
  const terrU = { uTime: { value: 0 } };
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
  terrMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, terrU, skyU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSd; varying float vSd; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSd = aSd; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSd; varying vec3 vWP;\n' + NOISE_GLSL + MATH_GLSL + SKY_GLSL + `
      vec3 L3(vec3 c){ return pow(c, vec3(2.2)); }          // màu viết theo sRGB → tuyến tính
      // ruộng lúa xa: ô ruộng, bờ ruộng, loại ruộng (nước / mạ non / lúa xanh / lúa chín)
      vec4 paddy(vec2 p){
        vec2 cell = vec2(26.0, 17.0), q = p / cell; vec2 id = floor(q), fq = fract(q);
        float rnd = hs(id + 3.7);
        vec2 e = min(fq, 1.0 - fq) * cell; float dike = 1.0 - smoothstep(0.35, 0.9 + length(fwidth(p)) * 0.6, min(e.x, e.y));
        vec3 c; float wet = 0.0;
        if (rnd < 0.2) { c = L3(vec3(0.33, 0.36, 0.30)); wet = 0.8; }
        else if (rnd < 0.58) { float row = 0.5 + 0.5 * sin(p.x * 3.4 + rnd * 9.0); c = L3(mix(vec3(0.45, 0.62, 0.26), vec3(0.52, 0.68, 0.30), row)); wet = 0.15 * (1.0 - row); }
        else if (rnd < 0.86) { c = L3(vec3(0.38, 0.55, 0.22) * (0.9 + 0.2 * vn(p * 0.4))); }
        else { c = L3(vec3(0.74, 0.66, 0.34) * (0.9 + 0.2 * vn(p * 0.5))); }
        c = mix(c, L3(vec3(0.46, 0.50, 0.30)), dike); wet *= 1.0 - dike;
        return vec4(c, wet);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 m = vec2(vWP.x, -vWP.z) / 10.0;
      float gn = vn(vWP.xz * 0.35) * 0.6 + vn(vWP.xz * 1.9) * 0.4;
      diffuseColor.rgb *= 0.82 + 0.36 * gn;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.7), smoothstep(0.55, 0.8, vn(vWP.xz * 0.06 + 5.0)) * 0.6);
      float sl = sqrt(1.0 + fpX(m.x) * fpX(m.x));
      float dG = (m.y - fX(m.x) - 2.0) * 10.0 / sl, dF = (fX(m.x) - m.y) * 10.0 / sl;   // mét: phía trên bờ trên / dưới bờ dưới
      float land = smoothstep(-0.2, -0.75, vSd);
      // vườn S₁: luống rau theo hàng đông – tây
      float s1 = smoothstep(0.0, 0.25, vWP.x) * smoothstep(20.0, 19.75, vWP.x) * smoothstep(0.15, 0.6, dG) * smoothstep(-100.0, -99.75, vWP.z) * land;
      float rowp = fract(vWP.z / 0.9), bed = smoothstep(0.08, 0.2, rowp) * (1.0 - smoothstep(0.62, 0.74, rowp));
      vec3 soil = L3(mix(vec3(0.36, 0.25, 0.17), vec3(0.50, 0.37, 0.25), bed) * (0.9 + 0.2 * vn(vWP.xz * 1.7)));
      soil = mix(soil, L3(vec3(0.33, 0.42, 0.2)), bed * 0.25 * vn(vWP.xz * 0.6 + 3.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, soil, s1);
      // vườn S₂: cỏ vườn cắt sọc chéo, đất quanh gốc cây
      float s2 = smoothstep(0.0, 0.25, vWP.x) * smoothstep(30.0, 29.75, vWP.x) * smoothstep(0.0, -0.25, vWP.z) * smoothstep(0.15, 0.6, dF) * land;
      float stripe = 0.5 + 0.5 * sin((vWP.x + vWP.z) * 0.9);
      vec3 lawn = L3(mix(vec3(0.34, 0.50, 0.20), vec3(0.40, 0.56, 0.23), stripe) * (0.9 + 0.18 * vn(vWP.xz * 0.9)));
      diffuseColor.rgb = mix(diffuseColor.rgb, lawn, s2);
      // lối đi dọc Oy, đường làng dọc Ox, lối vào chỗ xây cầu
      float pOy = (1.0 - smoothstep(0.55, 0.85, abs(vWP.x + 0.9))) * step(-126.0, vWP.z) * step(vWP.z, -27.0);
      float pOx = (1.0 - smoothstep(1.05, 1.4, abs(vWP.z - 1.3))) * step(-40.0, vWP.x) * step(vWP.x, 29.0);
      vec2 a1 = vec2(${PATH_S1[0].toFixed(3)}, ${PATH_S1[1].toFixed(3)}), b1 = vec2(${PATH_S1[2].toFixed(3)}, ${PATH_S1[3].toFixed(3)}), pa = vWP.xz - a1, ba = b1 - a1;
      float pS1 = (1.0 - smoothstep(0.45, 0.75, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)))) * land;
      vec2 a2 = vec2(${PATH_S2[0].toFixed(3)}, ${PATH_S2[1].toFixed(3)}), b2 = vec2(${PATH_S2[2].toFixed(3)}, ${PATH_S2[3].toFixed(3)}); pa = vWP.xz - a2; ba = b2 - a2;
      float pS2 = (1.0 - smoothstep(0.45, 0.75, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)))) * land;
      float path = max(max(pOy, pOx), max(pS1, pS2));
      vec3 dirt = L3(mix(vec3(0.58, 0.47, 0.34), vec3(0.68, 0.57, 0.42), vn(vWP.xz * 2.3)) * (0.92 + 0.1 * vn(vWP.xz * 9.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, dirt, path);
      // đồng lúa ngoài khu vườn nhà
      float out1 = max(max(smoothstep(-48.0, -60.0, vWP.x), smoothstep(78.0, 90.0, vWP.x)), max(smoothstep(-170.0, -182.0, vWP.z), smoothstep(52.0, 64.0, vWP.z)));
      float farHill = smoothstep(650.0, 1100.0, length(vWP.xz - vec2(15.0, -50.0)));
      vec4 pd = paddy(vWP.xz + vec2(7.0, 3.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, pd.rgb, out1 * (1.0 - farHill));
      diffuseColor.rgb = mix(diffuseColor.rgb, L3(vec3(0.30, 0.42, 0.24) * (0.85 + 0.3 * vn(vWP.xz * 0.02))), farHill);
      float wetMask = pd.a * out1 * (1.0 - farHill);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, wetMask);')
      .replace('#include <opaque_fragment>', `
      { vec3 V = normalize(cameraPosition - vWP); vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0)); R.y = abs(R.y);
        float fr = 0.1 + 0.6 * pow(1.0 - max(V.y, 0.0), 4.0);
        vec3 refl = skyCol(R) * 0.75 + vec3(1.0, 0.85, 0.6) * pow(max(dot(R, uSun), 0.0), 220.0) * 4.0;
        outgoingLight = mix(outgoingLight, refl, wetMask * fr); }
      #include <opaque_fragment>`);
  };
  const terrain = new THREE.Mesh(tg, terrMat); terrain.receiveShadow = true; scene.add(terrain);

  /* ---------- mặt nước: màu theo độ sâu, gợn sóng trôi theo dòng, phản chiếu trời, lấp lánh nắng ---------- */
  const waterU = { uTime: { value: 0 }, uFogCol: { value: HAZE }, uFog: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) },
    uDeep: { value: COL(0x16403c) }, uShallow: { value: COL(0x4f6b45) }, uSunCol: { value: COL(0xffe0b0) }, uFlow: { value: 1 } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(FX1 - FX0, FZ1 - FZ0, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...skyU, ...waterU },
    vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE_GLSL + MATH_GLSL + SKY_GLSL + `
      uniform float uTime, uFlow; uniform vec3 uFogCol, uDeep, uShallow, uSunCol; uniform vec2 uFog; varying vec3 vWP;
      float waves(vec2 p){ return vn(p * 0.9) * 0.22 + vn(p * 2.1 + 7.0) * 0.36 + vn(p * 4.6 + 3.0) * 0.28 + vn(p * 9.5 + 11.0) * 0.14; }
      void main(){
        vec2 m = vec2(vWP.x, -vWP.z) / 10.0;
        float sl = sqrt(1.0 + fpX(m.x) * fpX(m.x));
        float sd = min(m.y - fX(m.x), fX(m.x) + 2.0 - m.y) * 10.0 / sl;   // mét tới bờ gần nhất (xấp xỉ bậc 1)
        if (sd < -0.05) discard;
        vec2 dir = normalize(vec2(1.0, -fpX(m.x)));                            // dòng chảy dọc sông (theo x tăng)
        float ph0 = fract(uTime * 0.18), ph1 = fract(uTime * 0.18 + 0.5), w0 = 1.0 - abs(1.0 - 2.0 * ph0);
        vec2 p = vWP.xz, o0 = dir * ph0 * 3.6 * uFlow, o1 = dir * ph1 * 3.6 * uFlow;
        vec2 e = vec2(0.09, 0.0);
        float h0 = w0 * waves(p - o0) + (1.0 - w0) * waves(p - o1 + 17.0);
        float hx = w0 * waves(p + e.xy - o0) + (1.0 - w0) * waves(p + e.xy - o1 + 17.0);
        float hz = w0 * waves(p + e.yx - o0) + (1.0 - w0) * waves(p + e.yx - o1 + 17.0);
        float rip = vn(p * 2.2 + vec2(uTime * 0.7, -uTime * 0.5)) * 0.35;
        vec3 V = normalize(cameraPosition - vWP);
        float nk = 1.3 * mix(0.35, 1.0, smoothstep(0.05, 0.5, V.y)) / (1.0 + length(cameraPosition - vWP) * 0.02);
        vec3 n = normalize(vec3(-(hx - h0) * nk - rip * 0.08, 1.0, -(hz - h0) * nk));
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        float depth = smoothstep(0.0, 2.6, sd);
        vec3 base = mix(uShallow, uDeep, depth);
        float lit = 0.55 + 0.45 * max(dot(n, uSun), 0.0);
        vec3 refl = skyCol(R);
        refl = mix(refl * vec3(0.42, 0.55, 0.38), refl, smoothstep(0.4, 3.2, sd));           // bờ cây in bóng xuống nước
        float glint = pow(max(dot(R, uSun), 0.0), 380.0) * 9.0 + pow(max(dot(R, uSun), 0.0), 40.0) * 0.35;
        vec3 col = mix(base * lit, refl, fres * 0.85) + uSunCol * glint;
        float foam = (1.0 - smoothstep(0.08, 0.38, sd)) * (0.55 + 0.45 * vn(p * 5.0 + dir * uTime * 0.8));
        col = mix(col, vec3(0.86, 0.86, 0.78), foam * 0.45);
        float a = smoothstep(-0.05, 0.22, sd);
        float fd = smoothstep(uFog.x, uFog.y, length(cameraPosition - vWP));
        col = mix(col, uFogCol, fd);
        gl_FragColor = vec4(col, a * 0.97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  water.rotation.x = -PI / 2; water.position.set((FX0 + FX1) / 2, WATER_Y, (FZ0 + FZ1) / 2); water.renderOrder = 2; scene.add(water);

  /* ---------- rải cây, rau, cỏ ---------- */
  const rnd = mulberry(o.seed ?? 4242);
  const swayU = { uTime: { value: 0 }, uWind: { value: o.motion === false ? 0 : 1 } };
  const SWAY = `
    #ifdef USE_INSTANCING
      vec2 swP = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
    #else
      vec2 swP = vec2(0.0);
    #endif
    float swH = max(0.0, transformed.y - uSwayY0), swA = swH * swH * uSway * uWind, swT = uTime * 1.1 + swP.x * .071 + swP.y * .053;
    transformed.x += swA * (sin(swT) + .35 * sin(swT * 2.3 + 1.7));
    transformed.z += swA * .6 * cos(swT * .83 + .4);`;
  const mkMat = (sway, y0 = 0, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, flatShading: true, ...extra });
    if (sway > 0) m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, swayU, { uSway: { value: sway }, uSwayY0: { value: y0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind, uSway, uSwayY0;').replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY);
    };
    return m;
  };
  const groups = {};
  const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), tp = new THREE.Vector3(), ey = new THREE.Euler();
  function inst(name, geo, mat, list, o2 = {}) {          // list: [X, Z, rotY, scale, (dy)]
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([X, Z, ry, sc, dy = 0], i) => {
      ey.set(0, ry, 0); tq.setFromEuler(ey); ts.setScalar(sc); tp.set(X, heightAt(X, Z) + dy, Z);
      tmpM.compose(tp, tq, ts); m.setMatrixAt(i, tmpM);
    });
    m.castShadow = o2.cast ?? false; m.receiveShadow = o2.receive ?? true;
    m.computeBoundingSphere(); scene.add(m); groups[name] = m; return m;
  }
  { const base = onPath; onPath = (X, Z) => base(X, Z) || segDist(X, Z, PATH_S1) < .8 || segDist(X, Z, PATH_S2) < .8; }
  const CLEAR = o.clear ?? [[U * PT.K[0], -U * PT.K[1], 9], [8, -37, 6], [12.6, -63, 6]];   // quanh chỗ bắc cầu và dọc sông hai phía: chỉ cây thấp
  const inClear = (X, Z, pad = 0) => CLEAR.some(([cx, cz, r]) => Math.hypot(X - cx, Z - cz) < r + pad);
  const free = (X, Z, rad = 1) => {                      // chỗ trống trên đất (không sông, không lối đi)
    if (sdAt(X, Z) > -rad) return false;
    for (const [dx, dz] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad]]) if (onPath(X + dx, Z + dz)) return false;
    return !onPath(X, Z);
  };
  const lists = { palm: [], banana: [], bamboo: [], broad: [], mango: [], orange: [], bush: [], veg0: [], veg1: [], veg2: [], tuft: [], reed: [], flower: [], far: [] };
  // vườn S₁: hàng rau đông – tây, mỗi luống một loại
  for (let Z = -99.4; Z < -20; Z += .9) {
    const y = -Z / U, row = Math.round(-Z / .9);
    const kind = Math.floor(row / 6) % 3;
    for (let X = .5; X < 20; X += kind === 2 ? .62 : .5) {
      const x = X / U; if (!inS1(x, y)) continue;
      if (segDist(X, Z, PATH_S1) < 1.0) continue;                                // lối vào chỗ xây cầu
      if (sdAt(X, Z) > -.9) continue;
      lists['veg' + kind].push([X + (rnd() - .5) * .08, Z - .25 + (rnd() - .5) * .06, rnd() * 2 * PI, .9 + rnd() * .3]);
    }
  }
  // vườn S₂: cây ăn trái theo lưới, chuối ở góc
  for (let X = 3; X < 30; X += 4.6) for (let Z = -2.5; Z > -80; Z -= 4.4) {
    const XX = X + ((Math.round(-Z / 4.4)) % 2) * 2.3 + (rnd() - .5) * .6, ZZ = Z + (rnd() - .5) * .6, x = XX / U, y = -ZZ / U;
    if (!inS2(x, y) || sdAt(XX, ZZ) > -2.4) continue;
    if (segDist(XX, ZZ, PATH_S2) < 1.7) continue;                                   // chừa lối đi
    (rnd() < .55 ? lists.mango : lists.orange).push([XX, ZZ, rnd() * 2 * PI, .85 + rnd() * .3]);
  }
  for (let k = 0; k < 9; k++) { const X = 23 + rnd() * 5, Z = -3 - rnd() * 9; if (inS2(X / U, -Z / U) && free(X, Z, 2)) lists.banana.push([X, Z, rnd() * 2 * PI, .9 + rnd() * .3]); }
  // dừa ven sông và quanh nhà; cỏ lau dọc hai bờ
  for (let k = 0; k < 3200; k++) {
    const X = FX0 + rnd() * (FX1 - FX0), Z = FZ0 + rnd() * (FZ1 - FZ0), sd = sdAt(X, Z), [x, y] = M2(X, Z);
    if (sd > -.25 || sd < -4) continue;
    if (onPath(X, Z)) continue;
    const garden = inS1(x, y) || inS2(x, y);
    if (sd > -1.6 && rnd() < .8) { (rnd() < .3 && !garden ? lists.reed : lists.tuft).push([X, Z, rnd() * 2 * PI, .8 + rnd() * .6]); continue; }
    if (!garden && sd < -2.5 && rnd() < .05) lists.palm.push([X, Z, rnd() * 2 * PI, .9 + rnd() * .25]);
  }
  // cây ngoài vườn: dừa, cây lá rộng, chuối, bụi; tre ở hai đầu sông và dọc rìa khu vườn
  const placeOut = (n, list, rad, test) => { let k = 0, tries = 0; while (k < n && tries < n * 60) { tries++;
    const X = HOME.x0 + rnd() * (HOME.x1 - HOME.x0), Z = HOME.z0 + rnd() * (HOME.z1 - HOME.z0), [x, y] = M2(X, Z);
    if (inS1(x, y) || inS2(x, y) || !free(X, Z, rad) || (test && !test(X, Z))) continue;
    list.push([X, Z, rnd() * 2 * PI, .85 + rnd() * .35]); k++; } };
  const nearRiver = (X, Z) => sdAt(X, Z) > -9;
  placeOut(26, lists.palm, 3, nearRiver);
  placeOut(16, lists.palm, 3, (X, Z) => X < -20 || X > 45);
  placeOut(30, lists.broad, 4.5, (X, Z) => Math.abs(X - 15) > 26 || Z < -128 || Z > 20);
  placeOut(30, lists.banana, 2, (X, Z) => (X < -4 && Z < -95) || (X > 34 && Z < -30) || nearRiver(X, Z));
  placeOut(50, lists.bush, 1.8);
  placeOut(90, lists.tuft, .4);
  for (let k = 0; k < 7; k++) lists.bamboo.push([-15.5 + k * 2.6 + (rnd() - .5) * 1.5, -158 + (rnd() - .5) * 4, rnd() * 6.28, .9 + rnd() * .3]);
  for (let k = 0; k < 6; k++) lists.bamboo.push([30.5 + k * 2.8 + (rnd() - .5) * 1.5, 40 + (rnd() - .5) * 4, rnd() * 6.28, .9 + rnd() * .3]);
  for (let k = 0; k < 26; k++) { const t2 = k / 26, side = k % 4; const X = side < 2 ? HOME.x0 + 4 + (HOME.x1 - HOME.x0 - 8) * ((t2 * 4) % 1) : (side === 2 ? HOME.x0 + 3 : HOME.x1 - 3), Z = side < 2 ? (side ? HOME.z1 - 4 : HOME.z0 + 4) : HOME.z0 + (HOME.z1 - HOME.z0) * ((t2 * 4) % 1); if (free(X, Z, 3)) lists.bamboo.push([X, Z, rnd() * 6.28, .8 + rnd() * .35]); }
  // hoa dọc hàng rào vườn S₁ và lối đi
  for (let Z = -99; Z < -30; Z += .55) if (rnd() < .85) lists.flower.push([.35 + rnd() * .2, Z + (rnd() - .5) * .2, rnd() * 6.28, .8 + rnd() * .4]);
  for (let X = .8; X < 19.6; X += .55) if (rnd() < .85) lists.flower.push([X, -99.55 + (rnd() - .5) * .15, rnd() * 6.28, .8 + rnd() * .4]);
  // cây xa: hàng cây quanh làng giữa đồng
  { const fr = mulberry(77);
    for (let k = 0; k < 700; k++) {
      const a = fr() * 2 * PI, r = 180 + Math.pow(fr(), .7) * 900, X = 15 + Math.cos(a) * r, Z = -50 + Math.sin(a) * r * 1.1;
      const cl = vnoise(5)(X / 120, Z / 120); if (cl < .52) continue;
      lists.far.push([X, Z, fr() * 6.28, .8 + fr() * .6]);
      if (fr() < .2) lists.palm.push([X + 6, Z + 4, fr() * 6.28, 1 + fr() * .3]);
    }
  }
  const geoms = {
    palm: [palmGeo(3), palmGeo(8), palmGeo(15)], banana: [bananaGeo(4), bananaGeo(9)], bamboo: [bambooGeo(5), bambooGeo(12)], broad: [broadTreeGeo(6), broadTreeGeo(13)],
    mango: [fruitTreeGeo(7, 0)], orange: [fruitTreeGeo(11, 1)], bush: [bushGeo(5)], veg0: [vegGeo(0, 3)], veg1: [vegGeo(1, 4)], veg2: [vegGeo(2, 5)],
    tuft: [tuftGeo(3), tuftGeo(9)], reed: [tuftGeo(5, .55, 1)], flower: [flowerGeo(3), flowerGeo(8), flowerGeo(13), flowerGeo(21)], far: [farTreeGeo()]
  };
  const mats = {
    palm: mkMat(.0016, 3), banana: mkMat(.006, .8), bamboo: mkMat(.0011, 2), broad: mkMat(.0012, 3.5), mango: mkMat(.002, 1.2), orange: mkMat(.002, 1.2),
    bush: mkMat(.004, .3), veg0: mkMat(.05, .05), veg1: mkMat(0), veg2: mkMat(.04, .2), tuft: mkMat(.18, 0, { side: THREE.DoubleSide }), reed: mkMat(.05, 0, { side: THREE.DoubleSide }),
    flower: mkMat(.05, .1), far: mkMat(0)
  };
  for (const k of ['palm', 'banana', 'bamboo', 'broad', 'mango', 'orange', 'veg0', 'veg1', 'veg2', 'tuft', 'reed', 'flower']) mats[k].side = THREE.DoubleSide;
  const nearR = 150, TALL = ['palm', 'banana', 'bamboo', 'broad', 'mango', 'orange', 'bush'];
  if ((o.density ?? 1) < 1) { const dr = mulberry(99); for (const k of ['veg0', 'veg1', 'veg2', 'tuft', 'reed', 'flower', 'far', 'bamboo', 'bush']) lists[k] = lists[k].filter(() => dr() < o.density); }
  for (const k of TALL) lists[k] = lists[k].filter(it => !inClear(it[0], it[1], k === 'palm' || k === 'broad' || k === 'bamboo' ? 3 : 1.5));
  for (const [k, L] of Object.entries(lists)) {
    const gs = (geoms[k] || []).map(x => x.isBufferGeometry ? x : x.geo); if (!gs.length || !L.length) continue;
    gs.forEach((geo, gi) => {
      const sub = L.filter((_, i) => i % gs.length === gi);
      const near = sub.filter(it => Math.hypot(it[0] - 15, it[1] + 50) < nearR), farL = sub.filter(it => Math.hypot(it[0] - 15, it[1] + 50) >= nearR);
      const castable = !['tuft', 'reed', 'veg0', 'veg1', 'veg2', 'flower', 'far'].includes(k);
      inst(k + gi, geo, mats[k], near, { cast: castable && hi });
      inst(k + gi + 'far', geo, mats[k], farL, { cast: false });
    });
  }

  /* ---------- hàng rào tre (trục Oy và AB), nhà ngói, giếng ---------- */
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xb99a62, roughness: .85 });
  // hàng rào tre dọc trục Oy (từ bờ sông tới A) và dọc AB; chừa cổng ở lối vào chỗ bắc cầu
  const fenceRuns = [], fz0 = -U * g(0) - 6.5;
  { const zs2 = []; for (let Z = fz0; Z >= -100 + .01; Z -= 1.5) zs2.push(Z); zs2.push(-100);
    let run = []; for (const Z of zs2) { if (Math.abs(Z - GATE_Z) < 1.1) { if (run.length > 1) fenceRuns.push(run); run = []; continue; } run.push([0, Z]); }
    const ab = []; for (let X = 0; X <= 19.2; X += 1.6) ab.push([X, -100]); ab.push([19.6, -100]);
    fenceRuns.push(run.concat(ab.slice(1))); }
  const fPts = fenceRuns.flat(), fSeg = []; for (const r of fenceRuns) for (let i = 0; i + 1 < r.length; i++) fSeg.push([r[i], r[i + 1]]);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .06, 1.1, 6), fenceMat, fPts.length);
  fPts.forEach(([X, Z], i) => { tmpM.makeTranslation(X, heightAt(X, Z) + .5, Z); posts.setMatrixAt(i, tmpM); });
  posts.castShadow = true; posts.receiveShadow = true; scene.add(posts);
  const railsF = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .045, .045), fenceMat, fSeg.length * 2);
  fSeg.forEach(([a, b], i) => { for (const [k, yy] of [[0, .42], [1, .86]]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); ey.set(0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0); tq.setFromEuler(ey); ts.set(L, 1, 1);
    tp.set((a[0] + b[0]) / 2, heightAt(a[0], a[1]) + yy, (a[1] + b[1]) / 2); tmpM.compose(tp, tq, ts); railsF.setMatrixAt(2 * i + k, tmpM); } });
  railsF.castShadow = true; scene.add(railsF);
  function house(X, Z, ry, s = 1) {                    // nhà ngói ba gian: tường vàng nhạt, mái ngói đỏ, hiên cột
    const gH = new THREE.Group(); gH.position.set(X, heightAt(X, Z), Z); gH.rotation.y = ry; gH.scale.setScalar(s); scene.add(gH);
    const wall = new THREE.MeshStandardMaterial({ color: 0xf0e2bd, roughness: .9 }), roofM = new THREE.MeshStandardMaterial({ color: 0xb2512f, roughness: .7, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: .8 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 5.2), wall); b.position.y = 1.6; b.castShadow = b.receiveShadow = true; gH.add(b);
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, .4, 7.2), new THREE.MeshStandardMaterial({ color: 0x9c8f7a, roughness: .95 })); base.position.set(0, .2, .9); base.receiveShadow = true; gH.add(base);
    const roofG = new THREE.CylinderGeometry(.01, 4.4, 2.4, 4, 1); roofG.rotateY(PI / 4); roofG.scale(1.58, 1, 1.05);
    const roof = new THREE.Mesh(roofG, roofM); roof.position.y = 4.4; roof.castShadow = true; gH.add(roof);
    for (const x of [-3, 0, 3]) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.1, .1), dark); d.position.set(x, 1.25, 2.62); gH.add(d); }
    for (const x of [-4.6, -1.5, 1.5, 4.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 3.1, 8), dark); c.position.set(x, 1.75, 3.9); c.castShadow = true; gH.add(c); }
    return gH;
  }
  house(-12, -120, .12, 1);
  house(46, -112, -.3, .9);
  house(-30, 30, .5, .85);

  /* ---------- núi đá vôi ba lớp (gần, giữa, xa) + sương giữa các lớp ---------- */
  const karstMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true });
  const karst = new THREE.Group(); scene.add(karst);
  { const kr = mulberry(91), layers = [[5, 420, 620, 70, 140], [9, 700, 1100, 120, 230], [14, 1200, 1900, 170, 330]];
    let id = 0;
    for (const [n, r0, r1, h0, h1] of layers) for (let k = 0; k < n; k++) {
      const a = -PI * .5 + (k / n - .5) * PI * 1.5 + (kr() - .5) * .25, r = r0 + kr() * (r1 - r0), H = h0 + kr() * (h1 - h0);
      const m = new THREE.Mesh(karstGeo(++id * 17, H, H * (.32 + kr() * .22)), karstMat);
      m.position.set(15 + Math.cos(a) * r, -2, -50 + Math.sin(a) * r); m.rotation.y = kr() * 6.28; karst.add(m);
    }
  }
  const mistTex = radialTex([[0, 'rgba(255,250,242,1)'], [.45, 'rgba(255,246,232,.55)'], [1, 'rgba(255,240,225,0)']]);
  const mist = new THREE.Group(); scene.add(mist);
  const mistItems = [];
  { const mr = mulberry(55);
    for (let k = 0; k < 26; k++) {           // sương xa: dải dài giữa các lớp núi
      const a = -PI * .5 + (mr() - .5) * PI * 1.6, r = 350 + mr() * 1300;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: .32 + mr() * .2, depthWrite: false, fog: true }));
      sp.scale.set(260 + mr() * 380, 26 + mr() * 30, 1); sp.position.set(15 + Math.cos(a) * r, 8 + mr() * 30, -50 + Math.sin(a) * r);
      mist.add(sp); mistItems.push({ sp, base: sp.position.clone(), sp0: mr() * 6, far: true, a0: sp.material.opacity });
    }
    for (let k = 0; k < 22; k++) {           // sương sớm là là trên mặt sông
      const xx = -.9 + mr() * 3.8, y = f(xx) + 1, X = U * xx, Z = -U * y; if (Z < FZ0 + 10 || Z > FZ1 - 4) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: .16 + mr() * .12, depthWrite: false, fog: true }));
      sp.scale.set(10 + mr() * 14, 2.2 + mr() * 1.6, 1); sp.position.set(X, .9 + mr() * .8, Z);
      mist.add(sp); mistItems.push({ sp, base: sp.position.clone(), sp0: mr() * 6, far: false, a0: sp.material.opacity });
    }
  }

  /* ---------- đàn cò trắng (cánh vỗ bằng shader) ---------- */
  const NB = 14;
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .7, side: THREE.DoubleSide, emissive: 0x2a2620 });
  const birdT = { value: 0 };
  birdMat.onBeforeCompile = sh => {
    sh.uniforms.uBT = birdT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBT; attribute vec2 aPh;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float bTh = (0.55 * sin(uBT * aPh.y * 6.2832 + aPh.x)) * step(0.0, sin(uBT * 0.45 + aPh.x * 3.0) + 0.35) + 0.08;
        float bAx = abs(transformed.x), bSx = sign(transformed.x);
        if (bAx > .081) {
          if (bAx <= .55) { float l = bAx - .08; transformed.x = bSx * (.08 + l * cos(bTh)); transformed.y += l * sin(bTh); }
          else { float l = bAx - .55, t2 = bTh * 1.45; vec2 e = vec2(.08 + .47 * cos(bTh), .47 * sin(bTh)); transformed.x = bSx * (e.x + l * cos(t2)); transformed.y += e.y + l * sin(t2); }
        }`);
  };
  const bg = birdGeo(); const birds = new THREE.InstancedMesh(bg, birdMat, NB);
  { const ph = new Float32Array(NB * 2), br = mulberry(31); for (let i = 0; i < NB; i++) { ph[2 * i] = br() * 6.28; ph[2 * i + 1] = 1.7 + br() * .5; }
    bg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 2)); }
  birds.frustumCulled = false; scene.add(birds);
  const flock = (() => { const br = mulberry(37), o2 = []; for (let i = 0; i < NB; i++) { const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; o2.push([sd * row * 2.6 + (br() - .5) * .8, (br() - .5) * 1.2, -row * 2.2 + (br() - .5) * .8]); } return o2; })();
  // đường bay mặc định: vòng rộng quanh khu vườn
  let birdPath = t => { const a = t * .05 + 1.2; return [new THREE.Vector3(15 + Math.cos(a) * 95, 30 + 4 * Math.sin(t * .3), -60 + Math.sin(a) * 120), new THREE.Vector3(-Math.sin(a) * 95, 0, Math.cos(a) * 120).normalize()]; };
  const bmS = new THREE.Vector3(1.25, 1.25, 1.25), bmQ = new THREE.Quaternion(), bmP = new THREE.Vector3(), upV = new THREE.Vector3(0, 1, 0), mtxL = new THREE.Matrix4();
  function updateBirds(t) {
    birdT.value = t;
    const [c, dir] = birdPath(t);
    mtxL.lookAt(new THREE.Vector3(0, 0, 0), dir.clone().negate(), upV); bmQ.setFromRotationMatrix(mtxL);
    const side = new THREE.Vector3().crossVectors(upV, dir).normalize();
    for (let i = 0; i < NB; i++) {
      const [sx, sy, sz] = flock[i];
      bmP.copy(c).addScaledVector(side, sx).addScaledVector(dir, sz); bmP.y += sy + .35 * Math.sin(t * 1.3 + i);
      tmpM.compose(bmP, bmQ, bmS); birds.setMatrixAt(i, tmpM);
    }
    birds.instanceMatrix.needsUpdate = true;
  }

  /* ---------- bụi nắng lơ lửng ---------- */
  const motes = (() => {
    const n = hi ? 220 : 100, mr = mulberry(77), gg = new THREE.BufferGeometry(), p = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) seed.push([mr() * 2 - 1, mr(), mr() * 2 - 1, mr()]);
    gg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ size: .32, map: radialTex([[0, 'rgba(255,240,210,1)'], [.4, 'rgba(255,226,180,.5)'], [1, 'rgba(255,220,170,0)']]), transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
    const pts = new THREE.Points(gg, m); pts.frustumCulled = false; scene.add(pts);
    return { pts, update(t, cx = 15, cz = -50, span = 60) {
      for (let i = 0; i < n; i++) { const [a, b, c, d] = seed[i]; p[3 * i] = cx + span * a + 3 * Math.sin(t * .21 + d * 9); p[3 * i + 1] = 1 + (b * 22 + t * (.25 + d * .35)) % 22; p[3 * i + 2] = cz + span * c + 3 * Math.cos(t * .17 + d * 7); }
      gg.attributes.position.needsUpdate = true;
    } };
  })();

  const _v = new THREE.Vector3();
  function setShadow(cx, cz, size = 100) {               // dồn bóng đổ vào vùng đang quay (cận cảnh cây cầu → bóng sắc)
    CEN.set(cx, 0, cz); sun.position.copy(SUN).multiplyScalar(300).add(CEN); sun.target.position.copy(CEN); sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera; sc.left = sc.bottom = -size; sc.right = sc.top = size; sc.updateProjectionMatrix();
  }
  function update(t, camera) {
    if (camera) sky.position.copy(camera.position);
    skyU.uTime.value = t; waterU.uTime.value = t; terrU.uTime.value = t; swayU.uTime.value = t;
    for (const it of mistItems) {
      it.sp.position.x = it.base.x + (it.far ? 14 : 1.6) * Math.sin(t * (it.far ? .02 : .09) + it.sp0);
      it.sp.position.z = it.base.z + (it.far ? 6 : 1.2) * Math.cos(t * (it.far ? .017 : .07) + it.sp0);
      // nhìn thẳng từ trên xuống thì sương sát mặt sông che hình: ẩn dần
      let a = it.a0;
      if (camera && !it.far) { camera.getWorldDirection(_v); a *= smooth(-.92, -.6, _v.y) * mistLevel; }
      if (it.far) a *= mistFar;
      it.sp.material.opacity = a; it.sp.visible = a > .005;
    }
    updateBirds(t);
  }
  let mistLevel = 1, mistFar = 1;
  console.log(`[song-3d] thế giới dựng xong sau ${(performance.now() - T0).toFixed(0)} ms · lưới đất ${NXg}×${NZg}`);
  return {
    scene, sun, hemi, fill, sky, skyU, terrain, terrMat, water, waterU, karst, mist, birds, motes, groups, SUN, HAZE,
    heightAt, sdAt, inS1, inS2, update, setShadow, PATH_S1, PATH_S2, GATE_Z, PATH_OY, ROAD_OX,
    setMist(a, far = 1) { mistLevel = a; mistFar = far; },
    setBirdPath(fn) { birdPath = fn; },
    setWind(w) { swayU.uWind.value = w; },
    setTrees(on) { for (const m of Object.values(groups)) m.visible = on; posts.visible = railsF.visible = on; },
    setFlow(v) { waterU.uFlow.value = v; }
  };
}

// máy quay nhìn từ vị trí pos về điểm tgt (Vector3 hoặc mảng)
export function camLook(camera, pos, tgt, roll = 0) {
  camera.position.set(...(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]));
  const T = Array.isArray(tgt) ? new THREE.Vector3(...tgt) : tgt;
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(T);
}
// máy quay nhìn thẳng xuống (đầu hướng −Z = hướng bắc = Oy): thấy đúng hình trong sách
export function camTop(camera, cx, cz, h) {
  camera.position.set(cx, h, cz); camera.up.set(0, 0, -1); camera.lookAt(cx, 0, cz);
}
