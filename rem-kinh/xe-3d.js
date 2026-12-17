/* =====================================================================
   RÈM KÍNH SAU Ô TÔ — THẾ GIỚI 3D DÙNG CHUNG
   Đề: video "học toán" của @hoctoan_ngochuyenlb (TikTok) — rèm điện kéo lên che kính sau.
   Dùng cho trang mô phỏng (rem-kinh/index.html) và video 9:16 (rem-kinh/nguon/video.js),
   nên khoang xe, ô kính parabol, tấm rèm, nắng và cảnh đồng quê ở web và video là một.

   BÀI TOÁN (đơn vị cm, giây)
     Kính: miền giới hạn bởi cạnh đáy dài 120 và cung parabol có đỉnh cách đáy 40, trục ⟂ đáy.
     Đặt O ở giữa cạnh đáy, Ox dọc cạnh đáy, Oy theo trục đối xứng:  y = 40 − x²/90,  −60 ≤ x ≤ 60.
     Rèm kéo từ đáy lên, mép trên song song cạnh đáy, vận tốc v(t) = 10 − 1,25t, t ∈ [0; 8].
     Mép rèm ở độ cao h(t) = ∫₀ᵗ v = 10t − 0,625t²  (h(8) = 40: chạm đỉnh kính).
     S_kính = (2/3)·120·40 = 3200.  Phần CHƯA che (trên mép rèm) là một "parabol con":
       S_trên(h) = (4/3)·√90·(40 − h)^{3/2} = 3200·((40 − h)/40)^{3/2},  mà 40 − h = 0,625(8 − t)²
       ⇒ tỉ lệ chưa che = (1 − t/8)³.   Che đúng một nửa ⇔ (1 − t/8)³ = 1/2 ⇔ t = 8(1 − 1/∛2) ≈ 1,65 s.

   KHÔNG GIAN 3D: đơn vị mét, trục Y hướng lên, sàn khoang ở Y = 0, đầu xe hướng −Z, +X là bên PHẢI xe.
     Ô kính được tả là ô kính cửa sau bên phải. Hệ trục của đề gắn vào mặt phẳng kính (nghiêng vào trong 13°):
       gốc O = WIN (giữa cạnh đáy), Ox = EX (về phía đuôi xe — nhìn từ trong xe ra thì là bên phải),
       Oy = EY (lên, nghiêng vào trong), EN = pháp tuyến hướng VÀO khoang.
       Điểm (x; y) cm của đề, cách mặt kính n cm vào trong  ↔  G3(x, y, n).
   ===================================================================== */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* =====================================================================
   1. TOÁN
   ===================================================================== */
export const PI = Math.PI, D2R = PI / 180;
export const BASE = 120, HGT = 40, KP = 90, S_KINH = 3200, T_STOP = 8;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const yArc = x => HGT - x * x / KP;                                     // cung kính
export const halfW = y => Math.sqrt(KP * Math.max(0, HGT - y));               // nửa bề ngang kính ở độ cao y
export const vOf = t => 10 - 1.25 * clamp(t, 0, T_STOP);                       // vận tốc mép rèm (cm/s)
export const hOf = t => { const u = clamp(t, 0, T_STOP); return 10 * u - .625 * u * u; };   // độ cao mép rèm (cm)
export const tOfH = h => 8 - Math.sqrt(Math.max(0, 64 - 1.6 * clamp(h, 0, HGT)));
export const areaAbove = h => S_KINH * Math.pow(Math.max(0, (HGT - h) / HGT), 1.5);       // phần kính chưa che
export const areaBelow = h => S_KINH - areaAbove(h);                                       // phần rèm đã che
export const fracOf = t => 1 - Math.pow(1 - clamp(t, 0, T_STOP) / T_STOP, 3);              // tỉ lệ đã che theo t
export const T_HALF = 8 * (1 - Math.cbrt(.5));         // 1,6504 s — đáp án
export const H_HALF = hOf(T_HALF);                     // 14,80 cm — mép rèm lúc che đúng nửa kính
export const T_BAY_H = 8 - 4 * Math.SQRT2;             // 2,343 s — bẫy "rèm lên nửa chiều cao (20 cm)"
export const T_BAY_DEU = H_HALF / 10;                  // 1,480 s — bẫy "coi rèm chạy đều 10 cm/s"
export const T_BAY_NUA = 4;                            // 4 s     — bẫy "nửa thời gian"
export const T_NGHIEM2 = 8 * (1 + Math.cbrt(.5));      // 14,35 s — nghiệm thứ hai, loại vì t ∈ [0; 8]

/* ---------- hệ trục của đề trong không gian ---------- */
export const TILT = 13 * D2R;
export const WIN = new THREE.Vector3(.84, .72, -.10);
export const EX = new THREE.Vector3(0, 0, 1);
export const EY = new THREE.Vector3(-Math.sin(TILT), Math.cos(TILT), 0);
export const EN = new THREE.Vector3(-Math.cos(TILT), -Math.sin(TILT), 0);
export const MWIN = new THREE.Matrix4().makeBasis(EX, EY, EN).setPosition(WIN);
export const G3 = (x, y, n = 0, o = new THREE.Vector3()) => o.copy(WIN).addScaledVector(EX, x / 100).addScaledVector(EY, y / 100).addScaledVector(EN, n / 100);
/* ---------- phần kính NHÌN THẤY được ----------
   Ốp khung bọc nỉ (gờ vát 6 mm) che mép kính: tia nhìn phải lọt qua đường viền ô kính co vào 0,6 cm
   ở cả hai độ sâu 2,6 cm và 5,1 cm  ⇒  vùng thấy = giao hai hình chiếu (đo bằng ảnh mặt nạ: khớp ~99 % ở mọi góc máy).
   Nét toán (viền, phần tô, mép rèm) cắt theo vùng này thì không lấn ra khung, không trượt khi máy quay nhìn chéo. */
export const OPEN_S = .6, OPEN_YB = .8, OPEN_N = [2.6, 5.1];
// cắt đa giác P bởi đa giác LỒI Q (Sutherland–Hodgman), toạ độ 2D [x, y]
export function clipConvex(P, Q) {
  let ar = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; ar += a[0] * b[1] - b[0] * a[1]; }
  const sg = ar < 0 ? -1 : 1; let out = P;
  for (let i = 0; i < Q.length && out.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], ex = b[0] - a[0], ey = b[1] - a[1];
    if (ex * ex + ey * ey < 1e-12) continue;
    const side = p => sg * (ex * (p[1] - a[1]) - ey * (p[0] - a[0])), inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const k = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
    }
  }
  return out;
}
// đường viền phần kính thấy được trong hệ trục của đề (cm): cung co vào OPEN_S theo pháp tuyến, đáy ở y = OPEN_YB
export const OPEN_C = (() => {
  const P = [];
  for (let i = 0; i <= 120; i++) { const x = 61 - 122 * i / 120, y = HGT - x * x / KP, dy = -2 * x / KP, L = Math.hypot(1, dy); P.push([x + OPEN_S * dy / L, y - OPEN_S / L]); }
  return clipConvex(P, [[-100, OPEN_YB], [100, OPEN_YB], [100, 100], [-100, 100]]);
})();
// đa giác (toạ độ màn hình) của phần kính thấy được; proj(x, y, n) → [X, Y]
export function openPoly(proj) {
  return clipConvex(OPEN_C.map(([x, y]) => proj(x, y, OPEN_N[0])), OPEN_C.map(([x, y]) => proj(x, y, OPEN_N[1])));
}
export const SUN_DIR = new THREE.Vector3(.70, .46, -.55).normalize();          // hướng tới mặt trời (nắng chiếu từ bên phải, hơi phía trước)
export const YG = -.32;                                                         // mặt đường (thấp hơn sàn khoang)

/* =====================================================================
   2. TIỆN ÍCH
   ===================================================================== */
function mulberry(a) { return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const COL = h => new THREE.Color(h);
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = o.aniso ?? 8;
  if (o.rep) t.repeat.set(o.rep[0], o.rep[1]);
  return t;
}
function pixels(w, h, fn) {
  const c = canvasOf(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, p = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    p[3] = 255; fn(x, y, p); const k = 4 * (y * w + x); d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = p[3];
  }
  g.putImageData(im, 0, 0); return c;
}
// nhiễu giá trị lặp tuần hoàn (ghép kín cạnh ảnh): u, v ∈ [0; 1)
function tnoise(P, seed) {
  const r = mulberry(seed), G = new Float32Array(P * P); for (let i = 0; i < P * P; i++) G[i] = r();
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const i0 = ((i % P) + P) % P, j0 = ((j % P) + P) % P, i1 = (i0 + 1) % P, j1 = (j0 + 1) % P;
    const a = G[j0 * P + i0], b = G[j0 * P + i1], c = G[j1 * P + i0], d = G[j1 * P + i1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function tfbm(P, seed, oct = 4) {
  const ns = []; for (let k = 0; k < oct; k++) ns.push([tnoise(P << k, seed + 101 * k), P << k]);
  return (u, v) => { let s = 0, a = .5, n = 0; for (const [f, q] of ns) { s += a * f(u * q, v * q); n += a; a *= .5; } return s / n; };
}
function tworley(P, seed) {                              // [F1, F2] theo đơn vị ô
  const r = mulberry(seed), pts = new Float32Array(P * P * 2); for (let i = 0; i < pts.length; i++) pts[i] = r();
  return (u, v) => {
    const x = u * P, y = v * P, i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ci = i + di, cj = j + dj, k = 2 * ((((cj % P) + P) % P) * P + (((ci % P) + P) % P));
      const dx = ci + pts[k] - x, dy = cj + pts[k + 1] - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return [f1, f2];
  };
}
function normalTex(N, H, s, rep) {                       // bản đồ pháp tuyến từ bản đồ độ cao (lặp tuần hoàn)
  const c = pixels(N, N, (x, y, p) => {
    const xl = (x + N - 1) % N, xr = (x + 1) % N, yu = (y + N - 1) % N, yd = (y + 1) % N;
    let nx = -(H[y * N + xr] - H[y * N + xl]) * s, ny = -(H[yu * N + x] - H[yd * N + x]) * s, nz = 1;
    const l = Math.hypot(nx, ny, nz); p[0] = (nx / l * .5 + .5) * 255; p[1] = (ny / l * .5 + .5) * 255; p[2] = (nz / l * .5 + .5) * 255;
  });
  return texOf(c, { srgb: false, rep });
}
const hexRGB = h => [(h >> 16 & 255), (h >> 8 & 255), (h & 255)];
// UV phẳng theo trục trội của pháp tuyến, đơn vị mét (texture.repeat = số ô vân trên một mét)
function boxUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[2 * i] = u; uv[2 * i + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function rbox(w, h, d, r, seg = 3) { return boxUV(new RoundedBoxGeometry(w, h, d, seg, Math.max(1e-4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)))); }
// gộp nhiều hình (không chỉ mục) có position + normal (+ uv, color tuỳ chọn)
function mergeNI(list) {
  let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1);
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) UV.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) C.set(g.attributes.color.array, o * 3);
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.computeBoundingSphere(); return g;
}
const RND0 = mulberry(99);
function tint(g, hex, vary = 0, r = RND0) {         // tô màu đỉnh (cho hình gộp)
  const c = COL(hex), n = g.attributes.position.count, C = new Float32Array(n * 3), k = 1 + (r() - .5) * 2 * vary;
  for (let i = 0; i < n; i++) { C[3 * i] = c.r * k; C[3 * i + 1] = c.g * k; C[3 * i + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
function quadGeo(a, b, c, d) {                            // tứ giác phẳng a-b-c-d (ngược chiều kim đồng hồ nhìn từ mặt trước)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z], 3));
  g.computeVertexNormals(); return boxUV(g);
}

/* =====================================================================
   3. ĐƯỜNG NÉT DÀY (Line2) có quầng sáng — đường viền kính, trục toạ độ, mép rèm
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
  for (const l of [glow, core]) if (l) { l.frustumCulled = false; l.renderOrder = (o.order ?? 20) - (l === glow ? .01 : 0); grp.add(l); }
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
    set(pts) { if (!pts || pts.length < 2) { grp.visible = false; api.n = 0; return api; } grp.visible = true; fill(pts, pts.length - 1); api.n = pts.length; return api; },
    opacity(a) { core.material.opacity = (o.opacity ?? 1) * a; if (glow) glow.material.opacity = .22 * a; grp.visible = a > .003 && api.n > 1; return api; },
    width(w) { core.material.linewidth = w; if (glow) glow.material.linewidth = w * o.glow; return api; },
    color(c) { for (const m of mats) m.color.set(c); return api; },
    resolution(w, h) { for (const m of mats) m.resolution.set(w, h); return api; }
  };
  return api;
}

// máy quay nhìn từ pos về tgt (Vector3 hoặc mảng)
export function camLook(camera, pos, tgt, roll = 0) {
  camera.position.set(...(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]));
  const T = Array.isArray(tgt) ? new THREE.Vector3(...tgt) : tgt;
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(T);
}

/* =====================================================================
   4. VÂN VẬT LIỆU (vẽ bằng canvas lúc khởi tạo — không cần tải ảnh)
   ===================================================================== */
function makeTextures(q) {
  const T = {};
  const N = q >= 2 ? 512 : 256;
  // da: hạt sần (Worley) + gợn nhỏ
  {
    const W = tworley(26, 7), F = tfbm(8, 3, 4), H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, [f1, f2] = W(u, v); let h = Math.min(1, (f2 - f1) * 2.4); h = 1 - Math.pow(1 - h, 3);
      H[y * N + x] = h * .7 + F(u, v) * .12;
    }
    T.grain = normalTex(N, H, N / 256 * 1.3, [16, 16]);
  }
  // da trần trám (ghế, ốp cửa): ô trám 2×2 mỗi ô vân, chỉ khâu, lỗ thoáng
  {
    const H = new Float32Array(N * N), W = tworley(40, 17);
    const cc = pixels(N, N, (x, y, p) => {
      const u = x / N, v = y / N, a = (u + v) * 2, b = (u - v) * 2 + 8, fa = a - Math.floor(a), fb = b - Math.floor(b);
      const pil = Math.pow(Math.sin(PI * fa), .55) * Math.pow(Math.sin(PI * fb), .55);
      const da = Math.min(fa, 1 - fa), db = Math.min(fb, 1 - fb), dv = Math.min(da, db);
      const along = da < db ? b : a, stitch = dv < .018 && ((along * 9) % 1) < .62;
      const pu = (u * 32) % 1, pv = (v * 32) % 1, perf = Math.hypot(pu - .5, pv - .5) < .14 && dv > .07;
      const [f1, f2] = W(u, v), gr = Math.min(1, (f2 - f1) * 2.4);
      H[y * N + x] = pil * 1.0 - (perf ? .22 : 0) + gr * .05;
      let r = 216, g = 196, bb = 163; const k = .9 + .1 * pil;
      r *= k; g *= k; bb *= k;
      if (stitch) { r = 150; g = 120; bb = 88; }
      if (perf) { r *= .55; g *= .55; bb *= .55; }
      p[0] = r; p[1] = g; p[2] = bb;
    });
    T.quiltC = texOf(cc); T.quiltN = normalTex(N, H, N / 256 * 3.2);
  }
  // gỗ óc chó vân thẳng (gợn nhẹ, lỗ gỗ li ti), phủ bóng
  {
    const M = q >= 2 ? 512 : 256, A = tfbm(4, 51, 4), Cn = tfbm(8, 53, 4), Pn = tnoise(96, 54);
    const ramp = [[0, [44, 24, 12]], [.4, [86, 50, 26]], [.7, [122, 76, 40]], [1, [150, 98, 54]]];
    const rc = t => { t = clamp(t); for (let i = 1; i < ramp.length; i++) if (t <= ramp[i][0]) { const [t0, c0] = ramp[i - 1], [t1, c1] = ramp[i], k = (t - t0) / (t1 - t0); return c0.map((c, j) => c + (c1[j] - c) * k); } return ramp[3][1]; };
    const c = pixels(M, M, (x, y, p) => {
      const u = x / M, v = y / M, w = A(u, v), t = v * 22 + .55 * w + .25 * Cn(u, v);
      const band = .5 + .5 * Math.sin(t * PI * 2), pore = Math.pow(Pn(u * 24, v * 96), 6) * .5;
      const col = rc(.28 + .5 * Math.pow(band, 1.5) + .2 * (Cn(u, v) - .5) - pore);
      p[0] = col[0]; p[1] = col[1]; p[2] = col[2];
    });
    T.wood = texOf(c, { rep: [2.2, 2.2] });
  }
  // thảm sàn
  {
    const F = tfbm(16, 61, 3), H = new Float32Array(256 * 256), rr = mulberry(62);
    const c = pixels(256, 256, (x, y, p) => { const n = F(x / 256, y / 256), m = rr(); H[y * 256 + x] = n * .6 + m * .4; const k = .82 + .3 * n + .08 * m; p[0] = 70 * k; p[1] = 60 * k; p[2] = 52 * k; });
    T.carpet = texOf(c, { rep: [14, 14] }); T.carpetN = normalTex(256, H, 1.6, [14, 14]);
  }
  // nỉ trần xe (alcantara)
  {
    const F = tfbm(12, 71, 4), rr = mulberry(72);
    T.suede = texOf(pixels(256, 256, (x, y, p) => { const n = F(x / 256, y / 256), m = rr() * .06; const k = .93 + .1 * n + m; p[0] = 205 * k; p[1] = 192 * k; p[2] = 172 * k; }), { rep: [6, 6] });
  }
  // lưới rèm: sợi đen, lỗ thoáng (alphaMap dùng kênh G)
  {
    const S = 256, K = 16;
    T.weaveA = texOf(pixels(S, S, (x, y, p) => {
      const u = (x + .5) / S * K % 1, v = (y + .5) / S * K % 1, d = Math.max(Math.abs(u - .5), Math.abs(v - .5));
      const a = d < .27 ? 0 : d < .31 ? (d - .27) / .04 : 1; const g = a * 255; p[0] = g; p[1] = g; p[2] = g;
    }), { srgb: false });
    T.weaveC = texOf(pixels(S, S, (x, y, p) => {
      const u = (x + .5) / S * K % 1, v = (y + .5) / S * K % 1, ridge = .5 + .5 * Math.cos((u < .5 ? u : 1 - u) * 6.28) * Math.cos((v < .5 ? v : 1 - v) * 6.28);
      const k = 22 + 18 * ridge; p[0] = k; p[1] = k; p[2] = k + 2;
    }));
  }
  // lưới loa (kim loại đục lỗ)
  const rg = mulberry(81);
  T.grille = texOf(pixels(128, 128, (x, y, p) => {
    const u = (x / 128 * 10) % 1, v = (y / 128 * 10 + ((Math.floor(x / 12.8) % 2) * .5)) % 1, hole = Math.hypot(u - .5, v - .5) < .3;
    const k = hole ? 14 : 150 + 20 * rg(); p[0] = k; p[1] = k; p[2] = k;
  }), { rep: [14, 14] });
  // vầng sáng mềm (đèn viền, quầng)
  {
    const c = canvasOf(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); T.glow = texOf(c, { clamp: true });
    const c2 = canvasOf(8, 128), g2 = c2.getContext('2d'), l = g2.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.25, 'rgba(255,255,255,.5)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = l; g2.fillRect(0, 0, 8, 128); T.fade = texOf(c2, { clamp: true });
  }
  // bóng mờ dưới gốc cây / nhà
  {
    const c = canvasOf(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.6, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); T.blob = texOf(c, { clamp: true });
  }
  // màn hình sau tựa đầu ghế trước
  {
    const c = canvasOf(512, 320), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 512, 320); gr.addColorStop(0, '#0b1733'); gr.addColorStop(1, '#2b1648'); g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    const rg = g.createRadialGradient(360, 120, 10, 360, 120, 220); rg.addColorStop(0, 'rgba(160,120,255,.55)'); rg.addColorStop(1, 'rgba(160,120,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 320);
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '600 64px "Be Vietnam Pro", sans-serif'; g.fillText('07:45', 34, 96);
    g.font = '500 26px "Be Vietnam Pro", sans-serif'; g.fillStyle = 'rgba(220,210,255,.8)'; g.fillText('Nhạc thư giãn · 24°C', 36, 140);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(36, 262, 440, 6); g.fillStyle = '#c9a8ff'; g.fillRect(36, 262, 170, 6);
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect(36 + i * 150, 176, 130, 64, 14); g.fill(); }
    T.screen = texOf(c, { clamp: true });
  }
  // biểu tượng nút rèm (ô kính + rèm + mũi tên)
  {
    const c = canvasOf(128, 128), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.moveTo(22, 96); g.lineTo(106, 96); g.quadraticCurveTo(64, -6, 22, 96); g.stroke();
    g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) g.fillRect(34 + i * 3, 70 + i * 9, 60 - i * 6, 4);
    g.beginPath(); g.moveTo(64, 30); g.lineTo(80, 50); g.lineTo(48, 50); g.closePath(); g.fill();
    T.icon = texOf(c, { clamp: true });
  }
  return T;
}

/* ---------- cây cối: tán lá bằng nhiều tấm lá (ảnh có kênh alpha) ---------- */
function leafAtlas() {
  const S = 256, c = canvasOf(S * 2, S * 2), g = c.getContext('2d'), r = mulberry(77);
  const leaf = (x, y, rx, ry, a, c1, c2) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(-rx, 0, rx, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr;
    g.beginPath(); g.moveTo(-rx, 0); g.quadraticCurveTo(0, -ry * 1.6, rx, 0); g.quadraticCurveTo(0, ry * 1.6, -rx, 0); g.fill(); g.restore();
  };
  const greens = [['#3f6b25', '#6f9a3a'], ['#335c20', '#5d8a30'], ['#4a7a2a', '#86ad48'], ['#2c521c', '#4f7c2c'], ['#557f2c', '#9cbb55']];
  // ô 0, 1: chùm lá cây tán rộng (lá to vừa / lá nhỏ dày): lớp lá trong tối, lớp ngoài sáng phía trên
  for (let k = 0; k < 2; k++) {
    const ox = k * S, oy = 0, cx = ox + S / 2, cy = oy + S / 2, small = k === 1;
    const rim = a => S * .45 * (.82 + .12 * Math.sin(a * 3 + k * 2) + .08 * Math.sin(a * 7 + 1));
    g.strokeStyle = '#3e2f20'; g.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) { const a = r() * PI * 2; g.beginPath(); g.moveTo(cx, oy + S * .95); g.quadraticCurveTo(cx + (r() - .5) * 60, cy + 20, cx + Math.cos(a) * rim(a) * .8, cy + Math.sin(a) * rim(a) * .8); g.stroke(); }
    for (let layer = 0; layer < 3; layer++) {
      const n = small ? 330 : 240;
      for (let i = 0; i < n; i++) {
        const a = r() * PI * 2, rr = Math.sqrt(r()) * rim(a) * (layer === 2 ? .85 : 1), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .92;
        const lit = clamp(.55 + .5 * (-(x - cx) * .4 - (y - cy)) / S + layer * .18, .35, 1.25);
        const gc = greens[Math.floor(r() * greens.length)];
        leaf(x, y, (small ? 5 : 7.5) + r() * (small ? 3 : 4), (small ? 2.2 : 3) + r() * 1.6, r() * PI * 2, shadeHex(gc[0], lit), shadeHex(gc[1], lit));
      }
    }
  }
  // ô 2: tre — lá dài mảnh rủ xuống
  {
    const ox = 0, oy = S;
    g.strokeStyle = '#6d7a3a'; g.lineWidth = 1.6;
    for (let s = 0; s < 9; s++) {
      const x0 = ox + 20 + r() * (S - 40), y0 = oy + 20 + r() * 60, len = 120 + r() * 90, ang = PI / 2 + (r() - .5) * .9;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len); g.stroke();
      for (let i = 0; i < 18; i++) {
        const u = r(), x = x0 + Math.cos(ang) * len * u, y = y0 + Math.sin(ang) * len * u, a = ang + (r() < .5 ? -1 : 1) * (.5 + r() * .6);
        const gcol = greens[Math.floor(r() * 3)];
        leaf(x + Math.cos(a) * 14, y + Math.sin(a) * 14, 16 + r() * 7, 2.6 + r() * 1.2, a, gcol[0], gcol[1]);
      }
    }
  }
  // ô 3: cỏ — lá cỏ mọc từ dưới lên
  {
    const ox = S, oy = S;
    for (let i = 0; i < 260; i++) {
      const u = .06 + r() * .88, x = ox + u * S, h = (50 + r() * 185) * (.28 + .72 * Math.pow(Math.sin(PI * u), .8)), lean = (u - .5) * 90 + (r() - .5) * 40, w = 2 + r() * 3.5;
      const gcol = r() < .2 ? ['#8a8a3a', '#c4b866'] : greens[Math.floor(r() * greens.length)];
      const gr = g.createLinearGradient(0, oy + S, 0, oy + S - h); gr.addColorStop(0, shadeHex(gcol[0], .6)); gr.addColorStop(1, gcol[1]); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - w, oy + S); g.quadraticCurveTo(x + lean * .3, oy + S - h * .6, x + lean, oy + S - h); g.quadraticCurveTo(x + lean * .3 + w * .4, oy + S - h * .55, x + w, oy + S); g.fill();
    }
  }
  const t = texOf(c, { clamp: true }); t.generateMipmaps = true; return t;
}
function shadeHex(h, k) { const n = parseInt(h.slice(1), 16), r = Math.min(255, (n >> 16 & 255) * k), g = Math.min(255, (n >> 8 & 255) * k), b = Math.min(255, (n & 255) * k); return `rgb(${r | 0},${g | 0},${b | 0})`; }
function bananaTex() {                                     // lá chuối / lá dừa: gân giữa, gân song song, mép rách
  const c = canvasOf(128, 512), g = c.getContext('2d'), r = mulberry(91);
  const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#4f8a2e'); gr.addColorStop(.5, '#7fb446'); gr.addColorStop(1, '#4f8a2e');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
  g.strokeStyle = 'rgba(30,60,15,.35)'; g.lineWidth = 1.2;
  for (let y = -60; y < 560; y += 7) { g.beginPath(); g.moveTo(64, y); g.lineTo(0, y + 46); g.moveTo(64, y); g.lineTo(128, y + 46); g.stroke(); }
  g.fillStyle = '#c9d88a'; g.fillRect(60, 0, 8, 512);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) { const y = r() * 512, side = r() < .5, w = 10 + r() * 40; g.beginPath(); g.moveTo(side ? 0 : 128, y); g.lineTo(side ? w : 128 - w, y + 3); g.lineTo(side ? 0 : 128, y + 6 + r() * 8); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  return texOf(c, { clamp: true });
}

/* ---------- mặt tiền nhà ống ven đường (8 kiểu cửa hàng), tường hông xi măng ---------- */
const SIGNS = ['TẠP HÓA', 'CƠM · PHỞ', 'SỬA XE MÁY', 'CÀ PHÊ', 'ĐIỆN NƯỚC', 'BÁNH MÌ', 'VẬT LIỆU XD', 'TIỆM MAY'];
const WALLS = ['#e9d27a', '#bcd6e6', '#f1c9c0', '#cfe3c4', '#f3ead8', '#f0f0ec', '#f2b880', '#d9cdee'];
const SIGNC = [['#c62828', '#ffe082'], ['#1565c0', '#ffffff'], ['#2e7d32', '#fff59d'], ['#4e342e', '#ffcc80'], ['#0d47a1', '#e3f2fd'], ['#e65100', '#ffffff'], ['#37474f', '#ffeb3b'], ['#6a1b9a', '#ffffff']];
const SHOPIN = ['#d9cfbb', '#e9e6de', '#68625b', '#8d6c4d', '#d7dbdc', '#cfbb9a', '#a39d93', '#e8d6d4'];   // tường bên trong từng cửa hàng
function facadeAtlas() {
  // mỗi mặt tiền 512 × 2048 điểm ảnh ứng với bề ngang căn nhà × 14,3 m; tầng trệt ở đáy ảnh
  const FW = 512, FH = 2048, c = canvasOf(FW * 8, FH), g = c.getContext('2d'), r = mulberry(303);
  const PPM = FH / 14.3, GF = Math.round(3.6 * PPM), UF = Math.round(3.3 * PPM), Y0 = FH - GF;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const LG = (x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [t, cc] of st) q.addColorStop(t, cc); return q; };
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill(); };
  const ell = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fill(); };
  const ring = (x, y, rad, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, rad, 0, PI * 2); g.stroke(); };
  const pick = a => a[Math.floor(r() * a.length)];
  const PACK = ['#b04a3c', '#d2ac52', '#456f97', '#e2dccb', '#558a5a', '#c97c43', '#86618b', '#c6c0b3', '#36536f', '#9c3e33'];
  const FAB = ['#d8cbb0', '#2f3d5c', '#7d2f35', '#6b7346', '#8d8f94', '#9db4c9', '#c9a27e', '#4f4a45', '#b88a8f'];
  // một kệ hàng: các nhóm 3–6 món giống nhau xếp sát nhau (như tiệm thật), có nhãn sáng và cạnh tối
  const shelfRow = (x0, x1, yb, hMax) => {
    let x = x0 + 3;
    while (x < x1 - 10) {
      const n = 3 + Math.floor(r() * 4), w = 10 + r() * 7, h = hMax * (.5 + .45 * r()), col = pick(PACK);
      for (let i = 0; i < n && x + w < x1 - 2; i++) {
        R(x, yb - h, w - 2, h, col); R(x, yb - h + h * .3, w - 2, h * .22, 'rgba(255,255,255,.22)'); R(x + w - 5, yb - h, 3, h, 'rgba(0,0,0,.2)');
        x += w;
      }
      x += 5 + r() * 8;
    }
  };
  const plank = (x0, x1, y, col = '#7d6247') => { R(x0, y, x1 - x0, 6, col); R(x0, y + 6, x1 - x0, 5, 'rgba(0,0,0,.22)'); };
  // lòng cửa hàng nhìn từ ngoài: hộp phối cảnh (tường sau, trần có đèn tuýp, hai vách, sàn gạch)
  const room = (L, T, Rr, B, wall) => {
    const bx0 = L + 46, bx1 = Rr - 46, by0 = T + 34, by1 = B - 66;
    R(bx0, by0, bx1 - bx0, by1 - by0, wall);
    poly([[L, T], [Rr, T], [bx1, by0], [bx0, by0]], shadeHex(wall, .6));
    poly([[L, T], [bx0, by0], [bx0, by1], [L, B]], shadeHex(wall, .8));
    poly([[Rr, T], [bx1, by0], [bx1, by1], [Rr, B]], shadeHex(wall, .7));
    poly([[bx0, by1], [bx1, by1], [Rr, B], [L, B]], '#aaa69e');
    g.strokeStyle = 'rgba(70,64,58,.32)'; g.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) { const u = i / 8; g.beginPath(); g.moveTo(bx0 + (bx1 - bx0) * u, by1); g.lineTo(L + (Rr - L) * u, B); g.stroke(); }
    for (const v of [.28, .6]) { const y = by1 + (B - by1) * v; g.beginPath(); g.moveTo(bx0 + (L - bx0) * v, y); g.lineTo(bx1 + (Rr - bx1) * v, y); g.stroke(); }
    const ly = T + 19, lx0 = L + (Rr - L) * .3, lx1 = L + (Rr - L) * .7;
    g.fillStyle = LG(0, ly - 12, 0, ly + 34, [[0, 'rgba(255,255,236,0)'], [.3, 'rgba(255,255,236,.3)'], [1, 'rgba(255,255,236,0)']]); g.fillRect(lx0 - 24, ly - 12, lx1 - lx0 + 48, 46);
    R(lx0, ly - 2, lx1 - lx0, 5, '#fbfbf0');
    // cạnh vách → điểm tương ứng ở lối vào (cho kệ hàng vẽ trên vách hông)
    const side = (y, left) => { const k = (y - by0) / (by1 - by0), yf = T + k * (B - T); return left ? [[L, yf], [bx0, y]] : [[bx1, y], [Rr, yf]]; };
    return { bx0, bx1, by0, by1, side };
  };
  // kệ hàng trên vách hông (phối cảnh): ván kệ chéo + một dải hàng hoá màu trầm
  const sideShelf = (rm, y, left, h) => {
    const [[xa, ya], [xb, yb]] = rm.side(y, left);
    poly([[xa, ya - h * (left ? 1.5 : 1)], [xb, yb - h * (left ? 1 : 1.5)], [xb, yb], [xa, ya]], shadeHex(pick(PACK), .7));
    g.strokeStyle = '#6d5440'; g.lineWidth = 5; g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke();
  };
  const people = (x, yb, s, shirt) => {           // người đứng (bóng giản lược, quay lưng ra đường)
    ell(x, yb - 150 * s, 13 * s, 15 * s, '#2b2420');
    poly([[x - 22 * s, yb - 132 * s], [x + 22 * s, yb - 132 * s], [x + 18 * s, yb - 66 * s], [x - 18 * s, yb - 66 * s]], shirt);
    R(x - 16 * s, yb - 68 * s, 13 * s, 68 * s, '#38404a'); R(x + 3 * s, yb - 68 * s, 13 * s, 68 * s, '#323a44');
  };

  for (let f = 0; f < 8; f++) {
    const ox = f * FW, wall = WALLS[f];
    g.save(); g.beginPath(); g.rect(ox, 0, FW, FH); g.clip(); g.translate(ox, 0);
    R(0, 0, FW, FH, wall);
    for (let i = 0; i < 24; i++) {                // vệt ố mưa chảy dọc, rất nhẹ
      const x = r() * FW, w = 4 + r() * 16, y = r() * FH * .85, h = 80 + r() * 300, a = .03 + r() * .05;
      g.fillStyle = LG(0, y, 0, y + h, [[0, 'rgba(70,60,45,0)'], [.25, `rgba(70,60,45,${a})`], [1, 'rgba(70,60,45,0)']]); g.fillRect(x, y, w, h);
    }

    /* ---- TẦNG TRỆT ---- */
    const L = 34, Rr = FW - 34, B = FH - 24, awning = [0, 1, 3, 5].includes(f), T = Y0 + (awning ? 140 : 128);
    // lòng cửa hàng
    const rm = room(L, T, Rr, B, SHOPIN[f]), { bx0, bx1, by0, by1 } = rm, cx = (bx0 + bx1) / 2;
    if (f === 0) {                                // tạp hoá: 4 tầng kệ kín hàng, kệ hai bên vách
      for (let s = 0; s < 4; s++) { const yb = by0 + 56 + s * 62; plank(bx0, bx1, yb); shelfRow(bx0, bx1, yb, 46); }
      for (const left of [true, false]) for (let s = 0; s < 4; s++) sideShelf(rm, by0 + 56 + s * 62, left, 26);
    } else if (f === 1) {                         // cơm phở: tường gạch men trắng, bảng thực đơn, bàn thờ thần tài, nồi nước dùng
      g.strokeStyle = 'rgba(140,140,135,.35)'; g.lineWidth = 1;
      for (let x = bx0; x < bx1; x += 24) { g.beginPath(); g.moveTo(x, by0); g.lineTo(x, by1); g.stroke(); }
      for (let y = by0; y < by1; y += 24) { g.beginPath(); g.moveTo(bx0, y); g.lineTo(bx1, y); g.stroke(); }
      R(bx0 + 30, by0 + 22, 176, 100, '#f7f4ec'); R(bx0 + 30, by0 + 22, 176, 20, '#b3261e');
      for (let i = 0; i < 6; i++) { R(bx0 + 42, by0 + 52 + i * 11, 70 + r() * 50, 4, '#4a4642'); R(bx0 + 170, by0 + 52 + i * 11, 26, 4, '#b3261e'); }
      R(bx1 - 76, by0 + 30, 54, 36, '#8e1b14'); R(bx1 - 76, by0 + 30, 54, 5, '#d4a634'); ell(bx1 - 49, by0 + 50, 6, 6, '#ffcf6b');
      R(bx0 + 6, by1 - 78, 160, 78, '#b5babd'); R(bx0 + 6, by1 - 78, 160, 6, '#e2e5e7');
      for (const [px, pr] of [[bx0 + 50, 30], [bx0 + 124, 24]]) { R(px - pr, by1 - 78 - pr * 1.3, pr * 2, pr * 1.3, '#8c9296'); ell(px, by1 - 78 - pr * 1.3, pr, pr * .28, '#c9cdd0'); ell(px, by1 - 82 - pr * 1.3, 4, 3, '#555'); }
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(bx0 + 50 + (r() - .5) * 20, by1 - 130 - i * 16, 12 + i * 3, 0, PI * 2); g.fill(); }
    } else if (f === 2) {                         // sửa xe máy: lốp treo, bảng dụng cụ, kệ nhớt
      for (let i = 0; i < 4; i++) { const x = bx0 + 40 + i * 62, y = by0 + 52; ell(x, y, 27, 27, '#141414'); ell(x, y, 15, 15, '#4c4743'); ring(x, y, 21, 2, '#262626'); ell(x, y, 5, 5, '#8a8a8a'); }
      R(bx1 - 112, by0 + 18, 96, 84, '#8b8276'); g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = by0 + 24; y < by0 + 100; y += 8) for (let x = bx1 - 108; x < bx1 - 18; x += 8) g.fillRect(x, y, 1.6, 1.6);
      for (let i = 0; i < 6; i++) { const x = bx1 - 102 + i * 15; R(x, by0 + 30, 4, 40 + (i % 3) * 8, '#2e2e2e'); R(x - 2, by0 + 70 + (i % 3) * 8, 8, 12, i % 2 ? '#a8322a' : '#2e2e2e'); }
      plank(bx0, bx1, by1 - 76); for (let i = 0; i < 14; i++) { const x = bx0 + 10 + i * 17; R(x, by1 - 104, 11, 28, ['#d6a332', '#a8382b', '#2f5f92'][Math.floor(i / 5) % 3]); R(x + 3, by1 - 110, 5, 6, '#222'); }
    } else if (f === 3) {                         // cà phê: vách gỗ, quầy pha, kệ ly, đèn thả
      g.strokeStyle = 'rgba(40,25,15,.25)'; g.lineWidth = 2; for (let x = bx0 + 18; x < bx1; x += 22) { g.beginPath(); g.moveTo(x, by0); g.lineTo(x, by1); g.stroke(); }
      plank(bx0 + 30, bx1 - 30, by0 + 60, '#5b3f2c'); for (let i = 0; i < 12; i++) { const x = bx0 + 44 + i * 22; R(x, by0 + 44, 12, 16, '#f1ece2'); R(x, by0 + 44, 12, 3, '#ffffff'); }
      R(bx0 + 40, by1 - 84, bx1 - bx0 - 80, 84, '#5a3e2b'); R(bx0 + 36, by1 - 88, bx1 - bx0 - 72, 9, '#cdbda4');
      R(cx - 34, by1 - 140, 68, 52, '#b6babd'); R(cx - 30, by1 - 136, 60, 14, '#2b2b2b'); R(cx - 18, by1 - 112, 6, 16, '#3a3a3a'); R(cx + 12, by1 - 112, 6, 16, '#3a3a3a');
    } else if (f === 4) {                         // điện nước: cuộn dây treo, kệ hộp, ống nhựa dựng nghiêng
      const WC = ['#a8382b', '#2f5f92', '#d6a332', '#2a2a2a', '#4f8a55'];
      for (let i = 0; i < 6; i++) { const x = bx0 + 34 + i * 46, y = by0 + 50; ring(x, y, 18, 7, WC[i % 5]); ring(x, y, 11, 3, shadeHex(WC[i % 5], .75)); R(x - 1, by0 + 6, 2, 26, '#555'); }
      for (let s = 0; s < 2; s++) { const yb = by0 + 136 + s * 64; plank(bx0, bx1 - 70, yb); let x = bx0 + 6; while (x < bx1 - 96) { const w = 26 + r() * 14; R(x, yb - 36, w - 3, 36, r() < .5 ? '#e9e7e1' : '#6f95bf'); R(x, yb - 26, w - 3, 8, 'rgba(0,0,0,.1)'); x += w; } }
      for (let i = 0; i < 9; i++) { const x = bx1 - 60 + i * 6; g.strokeStyle = i % 3 ? '#e8e8e4' : '#9aa0a3'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, by1 + 4); g.lineTo(x + 26, by0 + 30); g.stroke(); }
    } else if (f === 5) {                         // bánh mì: tủ lạnh, bàn chuẩn bị (xe bánh mì ở trước, vẽ sau)
      R(bx1 - 70, by0 + 20, 58, by1 - by0 - 20, '#eceeee'); R(bx1 - 70, by0 + 120, 58, 3, '#b9bdbf'); R(bx1 - 22, by0 + 50, 4, 40, '#9da3a6');
      R(bx0 + 10, by1 - 70, 150, 70, '#8c6a4a'); R(bx0 + 6, by1 - 74, 158, 7, '#c9b293');
      for (let i = 0; i < 6; i++) ell(bx0 + 30 + i * 22, by1 - 82, 10, 6, '#d39c55');
    } else if (f === 6) {                         // vật liệu xây dựng: bao xi măng xếp chồng, thùng gạch men, ống nhựa
      for (let row = 0; row < 7; row++) for (let i = 0; i < 6 - Math.floor(row / 2); i++) {
        const x = bx0 + 8 + i * 46 + (row % 2) * 23, y = by1 - 20 - row * 19; R(x, y, 44, 18, row % 2 ? '#c4bba9' : '#bdb3a0'); R(x, y + 14, 44, 4, 'rgba(0,0,0,.18)'); R(x + 12, y + 5, 20, 6, '#6d7f96');
      }
      for (let s = 0; s < 4; s++) for (let i = 0; i < 2; i++) { const x = bx1 - 96 + i * 44, y = by1 - 34 - s * 32; R(x, y, 42, 30, '#c7a57a'); R(x + 6, y + 8, 30, 10, '#f1ead8'); }
      for (let i = 0; i < 7; i++) { const x = bx1 - 10 - i * 7; g.strokeStyle = i % 2 ? '#e7e6e1' : '#d98a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, by1 + 2); g.lineTo(x - 30, by0 + 10); g.stroke(); }
    } else {                                      // tiệm may: kệ cuộn vải, gương, bàn máy may
      for (let s = 0; s < 2; s++) { const yb = by0 + 82 + s * 78; plank(bx0, bx1 - 80, yb); for (let x = bx0 + 6; x < bx1 - 96; x += 17) { const col = pick(FAB); R(x, yb - 66, 14, 66, col); R(x, yb - 66, 4, 66, 'rgba(255,255,255,.18)'); R(x + 10, yb - 66, 4, 66, 'rgba(0,0,0,.18)'); } }
      R(bx1 - 70, by0 + 16, 54, 150, '#bfc6c9'); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(bx1 - 62, by0 + 26); g.lineTo(bx1 - 40, by0 + 26); g.lineTo(bx1 - 60, by0 + 120); g.lineTo(bx1 - 62, by0 + 120); g.fill();
      R(bx0 + 12, by1 - 56, 130, 10, '#7a5a40'); R(bx0 + 20, by1 - 46, 6, 46, '#4a3a2c'); R(bx0 + 128, by1 - 46, 6, 46, '#4a3a2c'); R(bx0 + 40, by1 - 86, 60, 30, '#2b2b2b'); R(bx0 + 40, by1 - 92, 70, 10, '#2b2b2b');
    }
    // lòng nhà tối hơn ngoài trời (sáng dần về phía lối vào)
    g.fillStyle = LG(0, T, 0, B, [[0, 'rgba(18,14,10,.62)'], [.7, 'rgba(18,14,10,.4)'], [1, 'rgba(18,14,10,.18)']]); g.fillRect(L, T, Rr - L, B - T);
    // cột hai bên lối vào (đổ bóng vào trong), thanh đáy cửa cuốn
    R(0, T, L, B - T, wall); R(Rr, T, FW - Rr, B - T, wall);
    g.fillStyle = LG(L, 0, L + 10, 0, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(L, T, 10, B - T);
    g.fillStyle = LG(Rr, 0, Rr - 10, 0, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(Rr - 10, T, 10, B - T);
    R(L, T, Rr - L, 7, '#6f7478');
    // đồ ở sát lối vào (được nắng chiếu, không tối)
    if (f === 0) {
      R(150, B - 96, 212, 96, '#b8bcbf'); g.fillStyle = LG(0, B - 90, 0, B - 40, [[0, '#cfe0e6'], [1, '#7f97a2']]); g.fillRect(156, B - 90, 200, 50);
      for (let i = 0; i < 9; i++) R(164 + i * 21, B - 62, 15, 20, pick(PACK)); R(156, B - 36, 200, 32, '#e3ddd0'); R(156, B - 26, 200, 6, '#b3261e');
      for (let s = 0; s < 3; s++) { const x = 388, y = B - 28 - s * 28; R(x, y, 64, 26, s % 2 ? '#c9952f' : '#a8342a'); for (let i = 0; i < 4; i++) R(x + 6 + i * 15, y + 6, 9, 6, 'rgba(0,0,0,.35)'); }
      for (let i = 0; i < 8; i++) { R(52, T + 14 + i * 20, 22, 17, pick(PACK)); R(52, T + 14 + i * 20, 22, 4, 'rgba(255,255,255,.3)'); }
    } else if (f === 1) {
      for (const tx of [150, 330]) {
        R(tx - 48, B - 78, 96, 10, '#2f6db5'); R(tx - 42, B - 68, 6, 68, '#285d9b'); R(tx + 36, B - 68, 6, 68, '#285d9b');
        for (const sx of [-74, 62]) { R(tx + sx, B - 40, 26, 8, '#c0392b'); R(tx + sx + 2, B - 32, 4, 32, '#a83226'); R(tx + sx + 20, B - 32, 4, 32, '#a83226'); }
        R(tx - 20, B - 92, 14, 14, '#f2efe8'); R(tx + 4, B - 90, 12, 12, '#d8d2c4');
      }
    } else if (f === 2) {
      const yb = B - 6;
      for (const wx of [176, 336]) { ell(wx, yb - 34, 34, 34, '#111111'); ell(wx, yb - 34, 22, 22, '#3b3b3b'); ell(wx, yb - 34, 7, 7, '#9a9a9a'); }
      poly([[196, yb - 66], [300, yb - 70], [326, yb - 44], [190, yb - 40]], '#232323');
      poly([[206, yb - 98], [292, yb - 102], [312, yb - 66], [196, yb - 64]], '#b3261e'); R(214, yb - 112, 82, 14, '#1b1b1b');
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(330, yb - 40); g.lineTo(318, yb - 118); g.lineTo(304, yb - 126); g.stroke(); ell(326, yb - 104, 9, 8, '#e8e4d6');
      R(392, yb - 58, 62, 40, '#b3261e'); ell(404, yb - 14, 8, 8, '#151515'); ell(444, yb - 14, 8, 8, '#151515');
      for (let s = 0; s < 3; s++) { ell(76, yb - 12 - s * 20, 34, 11, '#151515'); ell(76, yb - 14 - s * 20, 16, 4, '#3a3a3a'); }
    } else if (f === 3) {
      for (const tx of [140, 340]) { ell(tx, B - 60, 40, 7, '#7a5236'); R(tx - 3, B - 58, 6, 58, '#5c3d27'); ell(tx, B - 2, 18, 4, '#4b3220'); for (const sx of [-58, 48]) { R(tx + sx, B - 44, 22, 6, '#6b4a30'); R(tx + sx + 2, B - 38, 3, 38, '#4f3522'); R(tx + sx + 17, B - 38, 3, 38, '#4f3522'); R(tx + sx + (sx < 0 ? 0 : 19), B - 76, 3, 32, '#4f3522'); } ell(tx - 10, B - 70, 6, 8, '#f3efe6'); }
      for (const lx of [cx - 100, cx, cx + 100]) { R(lx - 1, T, 2, 60, '#2b2b2b'); g.fillStyle = 'rgba(255,214,140,.25)'; g.beginPath(); g.arc(lx, T + 66, 26, 0, PI * 2); g.fill(); ell(lx, T + 64, 15, 9, '#f2c46a'); }
      for (const px of [52, FW - 52]) { R(px - 17, B - 44, 34, 44, '#8a5a3c'); for (let i = 0; i < 9; i++) ell(px + (r() - .5) * 34, B - 56 - r() * 50, 12 + r() * 6, 10 + r() * 5, shadeHex('#4f8a3a', .8 + r() * .4)); }
    } else if (f === 4) {
      for (const [px, pc] of [[150, '#2d5f9a'], [230, '#2d5f9a'], [310, '#c56b2c']]) { R(px - 30, B - 48, 60, 40, pc); ell(px - 30, B - 28, 10, 20, shadeHex(pc, .7)); R(px - 34, B - 8, 68, 8, '#3a3a3a'); R(px - 10, B - 60, 20, 12, '#9aa0a3'); }
      for (let i = 0; i < 6; i++) { const x = 70 + i * 16; R(x, T + 8, 1.5, 40 + (i % 2) * 18, '#444'); ell(x + 1, T + 54 + (i % 2) * 18, 6, 8, '#f4f1e6'); }
    } else if (f === 5) {
      R(124, B - 74, 264, 54, '#b4b9bc'); R(124, B - 74, 264, 6, '#dfe3e5'); ell(150, B - 12, 12, 12, '#1a1a1a'); ell(362, B - 12, 12, 12, '#1a1a1a');
      R(130, B - 190, 252, 26, '#c0392b'); g.font = '800 22px "Be Vietnam Pro", sans-serif'; g.fillStyle = '#fff4dc'; g.fillText('BÁNH MÌ', 256, B - 176);
      R(134, B - 164, 244, 90, '#c0392b'); g.fillStyle = LG(0, B - 160, 0, B - 78, [[0, '#e9f1f3'], [1, '#a9bcc3']]); g.fillRect(140, B - 160, 232, 82);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) { const x = 160 + i * 32 + row * 14, y = B - 98 - row * 26; ell(x, y, 15, 8, '#d49a52'); ell(x - 3, y - 3, 8, 3, '#e9bd7c'); }
      g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(150, B - 160); g.lineTo(190, B - 160); g.lineTo(160, B - 78); g.lineTo(140, B - 78); g.fill();
      people(430, B, .9, '#3c6e9e');
    } else if (f === 6) {
      for (let i = 0; i < 6; i++) { const x = 140 + i * 44; R(x, B - 44, 38, 42, '#ecebe6'); ell(x + 19, B - 44, 19, 5, ['#2f5f92', '#a8382b', '#3f7a46', '#d6a332'][i % 4]); R(x + 4, B - 30, 30, 12, ['#2f5f92', '#a8382b', '#3f7a46', '#d6a332'][i % 4]); }
    } else {
      for (const [mx, col] of [[150, '#9e2b2b'], [320, '#2b4f8e']]) {
        ell(mx, B - 236, 14, 17, '#d9c2a8'); R(mx - 4, B - 222, 8, 10, '#d9c2a8');
        poly([[mx - 30, B - 212], [mx + 30, B - 212], [mx + 22, B - 150], [mx + 40, B - 40], [mx - 40, B - 40], [mx - 22, B - 150]], col);
        poly([[mx - 22, B - 150], [mx + 22, B - 150], [mx + 26, B - 130], [mx - 26, B - 130]], shadeHex(col, .8));
        R(mx - 2, B - 40, 4, 34, '#555'); ell(mx, B - 5, 20, 5, '#444');
      }
    }
    // biển hiệu: nền màu, viền sáng, chữ đậm có bóng
    const [sb, st] = SIGNC[f];
    R(10, Y0 + 10, FW - 20, 84, sb); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.strokeRect(17, Y0 + 17, FW - 34, 70);
    R(10, Y0 + 94, FW - 20, 6, 'rgba(0,0,0,.25)');
    g.font = `800 ${f === 6 ? 46 : 52}px "Be Vietnam Pro", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(SIGNS[f], FW / 2 + 2, Y0 + 55); g.fillStyle = st; g.fillText(SIGNS[f], FW / 2, Y0 + 53);
    if (awning) {                                 // mái bạt sọc che nắng
      const ac = [['#2f6f4f', '#e9e4d6'], ['#2d5f9a', '#e7ecef'], null, ['#6d3b2a', '#e8d9c0'], null, ['#b8382c', '#f3ece0']][f];
      for (let i = 0; i < 16; i++) R(i * 32, Y0 + 100, 32, 34, i % 2 ? ac[1] : ac[0]);
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? ac[1] : ac[0]; g.beginPath(); g.moveTo(i * 32, Y0 + 134); g.quadraticCurveTo(i * 32 + 16, Y0 + 146, i * 32 + 32, Y0 + 134); g.fill(); }
      R(0, Y0 + 100, FW, 5, 'rgba(0,0,0,.25)');
    } else {                                      // hộp cửa cuốn đã kéo lên
      R(L - 6, Y0 + 100, Rr - L + 12, 28, '#9da2a5'); for (let y = Y0 + 104; y < Y0 + 128; y += 6) R(L - 6, y, Rr - L + 12, 2, 'rgba(0,0,0,.18)');
    }
    // bậc thềm đá trước cửa
    R(0, B, FW, FH - B, '#8f8b85'); R(0, B, FW, 3, '#bcb8b0'); R(0, FH - 6, FW, 6, '#6e6a64');

    /* ---- CÁC TẦNG TRÊN: sàn ban công, cửa kính khung nhôm (phản chiếu trời), rèm, lan can, máy lạnh, chậu cây ---- */
    for (let k = 0; k < 3; k++) {
      const yb = Y0 - k * UF, yt = yb - UF;
      const dx0 = 66 + Math.round(r() * 14), dx1 = FW - 66 - Math.round(r() * 14), dy0 = yt + 70, dy1 = yb - 16, curt = pick(['#e9dcc4', '#c9d4dd', '#e6c9c4', '#d8d0bd']), cf = r();
      R(dx0 - 12, dy0 - 14, dx1 - dx0 + 24, dy1 - dy0 + 14, shadeHex(wall, .84));
      R(dx0, dy0, dx1 - dx0, dy1 - dy0, '#d6d6d2');
      const n = 4, pw = (dx1 - dx0) / n;
      for (let i = 0; i < n; i++) {
        const x = dx0 + i * pw + 5, w = pw - 10, y = dy0 + 6, h = dy1 - dy0 - 12;
        g.fillStyle = LG(0, y, 0, y + h, [[0, '#b9ccd8'], [.55, '#7d95a4'], [1, '#4a5b66']]); g.fillRect(x, y, w, h);
        const open = i < 2 ? cf : 1 - cf;      // rèm vải trong phòng kéo một phần
        if (open > .25) { g.fillStyle = curt; g.globalAlpha = .82; g.fillRect(i < 2 ? x : x + w * (1 - open * .8), y, w * open * .8, h); g.globalAlpha = 1; }
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,.17)';
        g.beginPath(); g.moveTo(x + w * .2, y); g.lineTo(x + w * .55, y); g.lineTo(x + w * .1, y + h); g.lineTo(x - w * .25, y + h); g.fill(); g.restore();
      }
      R(dx0 - 12, dy0 - 40, dx1 - dx0 + 24, 22, shadeHex(wall, .9)); for (let x = dx0; x < dx1; x += 18) R(x, dy0 - 36, 9, 14, 'rgba(0,0,0,.25)');   // ô thoáng
      if (r() < .65) { const ax = r() < .5 ? 16 : FW - 82; R(ax, dy0 + 40, 66, 46, '#e9e9e6'); ring(ax + 24, dy0 + 63, 15, 2, '#9a9a96'); R(ax + 46, dy0 + 48, 14, 30, 'rgba(0,0,0,.1)'); R(ax, dy0 + 86, 66, 4, 'rgba(0,0,0,.2)'); }
      // sàn ban công + bóng dưới sàn, lan can sắt
      R(0, yb - 14, FW, 14, shadeHex(wall, 1.06)); R(0, yb, FW, 12, 'rgba(0,0,0,.16)');
      const ry = yb - 136; g.strokeStyle = '#2d2d2d'; g.lineWidth = 5; g.beginPath(); g.moveTo(4, ry); g.lineTo(FW - 4, ry); g.stroke();
      g.lineWidth = 2.4; g.beginPath(); for (let x = 10; x < FW - 4; x += 15) { g.moveTo(x, ry); g.lineTo(x, yb - 14); } g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(4, yb - 34); g.lineTo(FW - 4, yb - 34); g.stroke();
      for (let i = 0; i < 3; i++) if (r() < .7) { const px = 24 + i * 160 + r() * 60; R(px - 13, yb - 46, 26, 32, '#8a5a3c'); for (let j = 0; j < 6; j++) ell(px + (r() - .5) * 26, yb - 56 - r() * 26, 10 + r() * 5, 8 + r() * 4, shadeHex('#4f8a3a', .8 + r() * .4)); }
    }
    // tường chắn mái: gờ chỉ, bóng đổ, ô trang trí
    const yr = Y0 - 3 * UF;
    R(0, 0, FW, yr, wall); R(0, yr - 18, FW, 18, shadeHex(wall, 1.08)); R(0, yr, FW, 10, 'rgba(0,0,0,.14)');
    for (let x = 22; x < FW - 30; x += 56) { R(x, 24, 34, yr - 60, shadeHex(wall, .9)); R(x, 24, 34, 4, 'rgba(0,0,0,.12)'); }
    g.restore();
  }
  const t = texOf(c, { clamp: true }); return t;
}
function barkTex() {                                      // vỏ cây: vệt nứt dọc, đốm sáng (nhân với màu đỉnh của từng thân)
  const W = 128, H = 256, c = canvasOf(W, H), g = c.getContext('2d'), r = mulberry(404);
  g.fillStyle = '#efefef'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) { const x = r() * W, w = 1 + r() * 3, y = r() * H - 40, h = 30 + r() * 110; g.fillStyle = `rgba(45,32,22,${.12 + r() * .28})`; for (const dx of [0, -W]) for (const dy of [0, H, -H]) g.fillRect(x + dx, y + dy, w, h); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${.08 + r() * .14})`; g.fillRect(r() * W, r() * H, 2 + r() * 7, 1 + r() * 2); }
  return texOf(c, { rep: [2, 3] });
}
function palmTex() {                                      // thân dừa: vòng sẹo lá nằm ngang (mỗi đoạn thân 6 vòng)
  const W = 64, H = 256, c = canvasOf(W, H), g = c.getContext('2d'), r = mulberry(405);
  g.fillStyle = '#ededed'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 6; k++) { const y = (k + .5) * H / 6; g.fillStyle = 'rgba(50,38,28,.32)'; g.fillRect(0, y - 3, W, 4); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y + 1, W, 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(50,38,28,${.05 + r() * .1})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 8 + r() * 20); }
  return texOf(c, { rep: [2, 1] });
}
function cementTex() {
  const F = tfbm(6, 404, 5), S = tnoise(24, 405);
  return texOf(pixels(256, 256, (x, y, p) => {
    const u = x / 256, v = y / 256, n = F(u, v), streak = Math.pow(S(u * 24, 0), 3) * (1 - v) * .5;
    const k = .8 + .28 * n - streak; p[0] = 205 * k; p[1] = 199 * k; p[2] = 189 * k;
  }), { rep: [.25, .25] });
}

/* =====================================================================
   5. SHADER DÙNG CHUNG
   ===================================================================== */
const NOISE_GLSL = `
float hs(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), u.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; } return s; }`;
const SKY_GLSL = `
uniform vec3 uSun, uZen, uHor, uGlow;
vec3 skyCol(vec3 d){
  float h = d.y, s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uZen, smoothstep(-0.02, 0.55, h));
  c += uGlow * (pow(s, 6.0) * 0.35 + pow(s, 40.0) * 0.5);
  return c;
}`;
// vật liệu ngoài trời: Lambert + ánh sáng trời (ánh sáng môi trường chỉ cho cảnh ngoài, không làm phẳng khoang xe)
function outdoorMat(p, amb = [.34, .40, .50]) {
  const m = new THREE.MeshLambertMaterial(p);
  m.onBeforeCompile = sh => {
    sh.uniforms.uAmbO = { value: new THREE.Vector3(...amb) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmbO;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uAmbO;');
  };
  return m;
}

/* =====================================================================
   6. THẾ GIỚI: khoang xe + cửa kính parabol + rèm + nắng + cảnh đồng quê chạy lùi
   ===================================================================== */
export async function createCar(renderer, o = {}) {
  const q = o.q ?? 2;                                    // chất lượng 0..3
  try { await Promise.all([document.fonts.load('800 30px "Be Vietnam Pro"'), document.fonts.load('600 30px "Be Vietnam Pro"')]); } catch (e) { /* phông mặc định */ }
  const scene = new THREE.Scene();
  const TX = makeTextures(q);
  const SUN = SUN_DIR.clone();
  const HAZE = COL(0xcfdbe6);
  scene.fog = new THREE.FogExp2(HAZE, o.fogD ?? .0011);

  /* ---------- vật liệu nội thất ---------- */
  const std = p => new THREE.MeshStandardMaterial(p);
  const MT = {
    cream: std({ color: 0xdcc8a6, roughness: .5, normalMap: TX.grain, normalScale: new THREE.Vector2(.45, .45) }),
    quilt: std({ map: TX.quiltC, normalMap: TX.quiltN, roughness: .5, normalScale: new THREE.Vector2(.9, .9) }),
    dark: std({ color: 0x3b2a20, roughness: .48, normalMap: TX.grain, normalScale: new THREE.Vector2(.5, .5) }),
    wood: new THREE.MeshPhysicalMaterial({ map: TX.wood, roughness: .32, clearcoat: 1, clearcoatRoughness: .05 }),
    // mặt gỗ NẰM NGANG (mặt bệ, khay): sơn mờ — máy quay đi qua đúng góc phản chiếu mặt trời trên mặt phẳng ngang thì gỗ bóng loá thành mảng trắng
    woodTop: new THREE.MeshPhysicalMaterial({ map: TX.wood, roughness: .78, clearcoat: .2, clearcoatRoughness: .7 }),
    piano: new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .18, clearcoat: 1, clearcoatRoughness: .03 }),
    chrome: std({ color: 0xf4f4f4, metalness: 1, roughness: .1 }),
    alu: std({ color: 0xc4c4c4, metalness: 1, roughness: .3 }),
    carpet: std({ map: TX.carpet, normalMap: TX.carpetN, roughness: 1, color: 0xffffff }),
    matt: std({ map: TX.carpet, normalMap: TX.carpetN, roughness: 1, color: 0x8a7f72 }),
    suede: std({ map: TX.suede, roughness: .95 }),
    suedeDark: std({ color: 0x2e2a27, roughness: .95, map: TX.suede }),
    plastic: std({ color: 0x1e1a17, roughness: .62 }),
    rubber: std({ color: 0x080808, roughness: .9 }),
    grille: std({ map: TX.grille, metalness: .75, roughness: .42 }),
    paint: new THREE.MeshPhysicalMaterial({ color: 0x0c0e11, metalness: .55, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }),
    screen: std({ color: 0x050505, roughness: .12, emissive: 0xffffff, emissiveMap: TX.screen, emissiveIntensity: .55 }),
    amb: new THREE.MeshBasicMaterial({ color: COL(0xb48cff).multiplyScalar(2.2), toneMapped: false }),
    ambGlow: new THREE.MeshBasicMaterial({ color: 0x9a6bff, map: TX.fade, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    glass: std({ color: 0x9cb0ad, transparent: true, opacity: .13, roughness: .03, metalness: 0, envMapIntensity: 1.4, depthWrite: false }),
    seam: std({ map: TX.suede, color: 0x9a8f80, roughness: 1 }),
    shade: std({ map: TX.weaveC, alphaMap: TX.weaveA, transparent: true, roughness: .75, side: THREE.DoubleSide, depthWrite: false, alphaTest: .01 }),
    bar: std({ color: 0x1b1b1d, metalness: .7, roughness: .28 })
  };
  for (const k of ['cream', 'dark']) MT[k].normalMap.repeat.set(16, 16);
  MT.quilt.map.repeat.set(6.25, 6.25); MT.quilt.normalMap.repeat.set(6.25, 6.25);
  TX.weaveC.repeat.set(1 / .016, 1 / .016); TX.weaveA.repeat.set(1 / .016, 1 / .016);

  const cabin = new THREE.Group(); scene.add(cabin);
  const add = (geo, mat, p, r, par = cabin, o2 = {}) => {
    const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r);
    m.castShadow = o2.cast ?? true; m.receiveShadow = o2.recv ?? true; par.add(m); return m;
  };

  /* ---------- hình ô kính trong hệ trục của đề (mét) ---------- */
  const NARC = 120;
  const arcPts = (sx = 1, ey = 0) => { const P = []; for (let i = 0; i <= NARC; i++) { const x = .6 - 1.2 * i / NARC; P.push(new THREE.Vector2(x * sx, (HGT / 100) * (1 - (x / .6) ** 2) + ey * (1 - (x / .6) ** 2))); } return P; };
  const rearHole = () => { const p = new THREE.Path(); const A = arcPts(); p.moveTo(-.6, 0); p.lineTo(.6, 0); for (let i = 1; i < A.length - 1; i++) p.lineTo(A[i].x, A[i].y); return p; };
  // kính cửa trước: hình thang bo góc, cạnh trước dốc theo trụ A
  const frontPts = [[-1.84, 0], [-.88, 0], [-.88, .36], [-.92, .405], [-1.50, .405], [-1.84, .06]];
  const roundPoly = (pts, rad, dst) => {                 // đa giác bo góc (cung bậc hai)
    const n = pts.length, V = pts.map(p => new THREE.Vector2(...p));
    for (let i = 0; i < n; i++) {
      const p0 = V[(i + n - 1) % n], p1 = V[i], p2 = V[(i + 1) % n];
      const a = p0.clone().sub(p1).normalize(), b = p2.clone().sub(p1).normalize(), ra = Math.min(rad, p0.distanceTo(p1) / 2, p2.distanceTo(p1) / 2);
      const s = p1.clone().addScaledVector(a, ra), e = p1.clone().addScaledVector(b, ra);
      if (i === 0) dst.moveTo(s.x, s.y); else dst.lineTo(s.x, s.y);
      dst.quadraticCurveTo(p1.x, p1.y, e.x, e.y);
    }
    dst.closePath(); return dst;
  };
  const winGroup = (mirror = false) => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(MWIN); if (mirror) g.matrix.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)); return g; };

  /* ---------- MỘT BÊN THÂN XE (bên phải; bên trái là bản soi gương) ---------- */
  const DX = .80;                                        // mặt ốp cửa phía dưới đường gờ kính
  const RD = [-.78, .62], FD = [-1.98, -.92];             // cửa sau, cửa trước (theo Z)
  function buildSide(isHero) {
    const side = new THREE.Group();
    // ốp khung kính lớn (bọc nỉ) từ trụ A tới trụ C, khoét hai ô kính
    const wg = winGroup(); side.add(wg);
    const outer = new THREE.Shape(); outer.moveTo(-2.45, -.012); outer.lineTo(1.30, -.012); outer.lineTo(1.30, .475); outer.lineTo(-1.86, .475); outer.lineTo(-2.45, .16); outer.closePath();
    outer.holes.push(rearHole(), roundPoly(frontPts, .05, new THREE.Path()));
    const gz = new THREE.ExtrudeGeometry(outer, { depth: .019, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 3, curveSegments: 6 });
    gz.translate(0, 0, .032); boxUV(gz);
    const garn = add(gz, MT.suede, null, null, wg);
    // viền crôm quanh ô kính sau (cạnh đáy + cung parabol)
    const n0 = .057;
    const arcC = new THREE.CatmullRomCurve3(arcPts().map(v => V3(v.x * 1.006, v.y + .002, n0)));
    add(new THREE.TubeGeometry(arcC, 160, .0034, 8, false), MT.chrome, null, null, wg, { cast: false });
    add(new THREE.CylinderGeometry(.0034, .0034, 1.2, 8).rotateZ(PI / 2).translate(0, -.002, n0), MT.chrome, null, null, wg, { cast: false });
    // khe rèm (gioăng đen dọc cạnh đáy) và gioăng mép kính
    add(new THREE.BoxGeometry(1.24, .008, .026).translate(0, -.004, .016), MT.rubber, null, null, wg);
    // đường ron cửa (khe giữa các tấm ốp)
    for (const x of [-.68, -.82, .72]) add(new THREE.BoxGeometry(.004, .49, .002).translate(x, .23, .0572), MT.seam, null, null, wg, { cast: false, recv: false });
    // kính
    const gs = new THREE.Shape(); { const A = arcPts(1.04, .015); gs.moveTo(-.63, -.015); gs.lineTo(.63, -.015); for (const v of A) gs.lineTo(v.x, v.y); }
    const glassR = add(new THREE.ShapeGeometry(gs, 1), MT.glass, null, null, wg, { cast: false, recv: false }); glassR.renderOrder = 1;
    const fs = roundPoly(frontPts.map(([x, y]) => [x + (x < -1.3 ? -.015 : .015), y + (y > .2 ? .015 : -.015)]), .06, new THREE.Shape());
    const glassF = add(new THREE.ShapeGeometry(fs, 4), MT.glass, null, null, wg, { cast: false, recv: false }); glassF.renderOrder = 1;

    // ốp cửa phía dưới đường gờ kính (theo toạ độ thế giới của bên phải)
    const door = (z0, z1, rich) => {
      const L = z1 - z0, zc = (z0 + z1) / 2, g = new THREE.Group(); side.add(g);
      add(rbox(.03, .70, L - .006, .012), MT.dark, [DX + .015, .365, zc], null, g);
      add(rbox(.012, .15, L - .03, .004), MT.plastic, [DX - .004, .10, zc], null, g);
      add(rbox(.014, .2, L * .74, .006), MT.quilt, [DX - .005, .385, zc + L * .03], null, g);
      add(rbox(.05, .11, L * .46, .014), MT.dark, [DX - .022, .21, z0 + L * .36], null, g);
      add(new THREE.BoxGeometry(.026, .006, L * .42), MT.rubber, [DX - .03, .266, z0 + L * .36], null, g, { cast: false });
      // loa: lưới kim loại + vòng crôm
      const sp = V3(DX - .004, .19, z0 + L * .8);
      add(new THREE.CircleGeometry(.064, 48).rotateY(-PI / 2), MT.grille, [sp.x, sp.y, sp.z], null, g, { cast: false });
      add(new THREE.TorusGeometry(.066, .0045, 8, 48).rotateY(PI / 2), MT.chrome, [sp.x - .002, sp.y, sp.z], null, g, { cast: false });
      // tựa tay (da kem), chân đỡ
      add(rbox(.13, .052, L * .7, .022), MT.cream, [DX - .065, .546, z0 + L * .52], null, g);
      add(rbox(.06, .09, L * .6, .02), MT.dark, [DX - .03, .5, z0 + L * .52], null, g);
      // nẹp gỗ, đèn viền tím, vai cửa
      add(rbox(.016, .066, L - .01, .006), MT.wood, [DX - .007, .622, zc], null, g);
      add(new THREE.BoxGeometry(.004, .004, L - .05), MT.amb, [DX - .0145, .586, zc], null, g, { cast: false, recv: false });
      const glg = new THREE.PlaneGeometry(.12, L - .06); { const uv = glg.attributes.uv.array; for (let i = 0; i < uv.length; i += 2) { uv[i + 1] = uv[i]; uv[i] = .5; } }
      const gl = add(glg.rotateX(-PI / 2), MT.ambGlow, [DX - .072, .5735, zc], null, g, { cast: false, recv: false }); gl.renderOrder = 3;
      const gl2 = add(new THREE.PlaneGeometry(L - .06, .05), MT.ambGlow, [DX - .0105, .565, zc], [0, -PI / 2, 0], g, { cast: false, recv: false }); gl2.renderOrder = 3;
      add(rbox(.022, .066, L - .006, .01), MT.dark, [DX - .006, .684, zc], null, g);
      // tay mở cửa (crôm) đặt trong hốc tối
      const hz = z0 + .1;
      add(rbox(.01, .03, .1, .004), MT.piano, [DX - .012, .65, hz], null, g);
      add(rbox(.012, .012, .082, .0055), MT.chrome, [DX - .019, .652, hz + .004], null, g, { cast: false });
      if (rich) {
        // bảng công tắc (sơn mài đen) trên tựa tay: nút kính, nút rèm (có đèn), hai nút nhớ ghế
        const pz = z0 + L * .2;
        add(rbox(.07, .008, .2, .003), MT.piano, [DX - .07, .574, pz], null, g);
        add(rbox(.022, .01, .036, .006), MT.chrome, [DX - .07, .579, pz - .06], [0, 0, .12], g, { cast: false });
        for (const k of [0, 1]) add(new THREE.CylinderGeometry(.0085, .0085, .005, 24), MT.alu, [DX - .07, .5795, pz + .055 + k * .03], null, g, { cast: false });
        g.userData.btnPos = V3(DX - .07, .5805, pz);
      }
      return g;
    };
    const rearDoor = door(RD[0], RD[1], isHero), frontDoor = door(FD[0], FD[1], false);
    // trụ B, trụ C (phần dưới), ốp hông sau, ốp chân trụ A
    add(rbox(.03, .70, .14, .01), MT.dark, [DX + .015, .365, -.85], null, side);
    add(rbox(.04, .80, .55, .012), MT.dark, [DX + .01, .40, .90], null, side);
    add(rbox(.04, .84, .64, .012), MT.dark, [DX + .01, .42, -2.30], null, side);
    add(new THREE.BoxGeometry(.05, .05, 3.75), MT.plastic, [DX + .01, .025, -.725], null, side, { cast: false });   // nẹp chân cửa
    // trụ A: tấm nối mép kính chắn gió với ốp khung kính
    const a1 = V3(.74, .86, -2.52), a2 = V3(.655, 1.205, -1.98), a3 = G3(-188, 47.5, 5.1), a4 = G3(-242, 14, 5.1);
    add(quadGeo(a1, a4, a3, a2), MT.suede, null, null, side);
    return { side, rearDoor, frontDoor, glassR, glassF, garn };
  }
  const SR = buildSide(true); cabin.add(SR.side);
  const SL = buildSide(false); SL.side.scale.x = -1; cabin.add(SL.side);
  const BTN = SR.rearDoor.userData.btnPos.clone().add(V3(0, 0, -.02));   // tâm nút rèm trên bảng công tắc

  /* ---------- nút rèm (nhấn xuống, đèn hổ phách) ---------- */
  const btn = new THREE.Group(); btn.position.copy(BTN); cabin.add(btn);
  const btnCap = add(new THREE.CylinderGeometry(.0105, .0105, .006, 32), MT.alu, [0, .002, 0], null, btn, { cast: false });
  const iconMat = new THREE.MeshBasicMaterial({ map: TX.icon, color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .35 });
  const icon = add(new THREE.PlaneGeometry(.016, .016).rotateX(-PI / 2), iconMat, [0, .0052, 0], [0, PI / 2, 0], btn, { cast: false, recv: false }); icon.renderOrder = 4;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb648, toneMapped: false, transparent: true, opacity: .25 });
  add(new THREE.TorusGeometry(.0112, .0011, 6, 32).rotateX(PI / 2), ringMat, [0, .004, 0], null, btn, { cast: false, recv: false });

  /* ---------- trần, sàn, vách sau, kính chắn gió ---------- */
  {
    const NXh = 28, NZh = 56, pg = new THREE.PlaneGeometry(1, 1, NXh, NZh), p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + .5, v = p.getY(i) + .5, X = -.76 + 1.52 * u, Z = -2.0 + 2.92 * v;
      const Y = 1.252 - .08 * (X / .705) ** 2 - .055 * smooth(.62, .92, Z) - .045 * smooth(-1.72, -2.0, Z);
      p.setXYZ(i, X, Y, Z);
    }
    pg.computeVertexNormals(); boxUV(pg);
    add(pg, MT.suede, null, null, cabin);
  }
  add(new THREE.BoxGeometry(1.64, .02, 3.3).translate(0, -.01, -.55), MT.carpet, null, null, cabin);
  for (const s of [1, -1]) {                             // thảm lót chân, viền da
    add(rbox(.56, .012, .8, .004), MT.matt, [s * .42, .006, -.55], null, cabin);
    add(rbox(.54, .03, .5, .01), MT.carpet, [s * .42, .015, -1.55], null, cabin);
  }
  // vách sau ghế, kệ sau, khung kính sau
  add(new THREE.BoxGeometry(1.62, .8, .03).translate(0, .4, .84), MT.suedeDark, null, null, cabin);
  add(rbox(1.62, .03, .44, .01), MT.suedeDark, [0, .796, .93], null, cabin);
  {
    const o3 = V3(0, .81, 1.14), up = V3(0, .38, -.26).normalize(), n = new THREE.Vector3().crossVectors(V3(-1, 0, 0), up);
    const M = new THREE.Matrix4().makeBasis(V3(-1, 0, 0), up, n).setPosition(o3);
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(M); cabin.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-.84, -.03); sh.lineTo(.84, -.03); sh.lineTo(.8, .5); sh.lineTo(-.8, .5); sh.closePath();
    const hole = roundPoly([[-.64, .04], [.64, .04], [.6, .42], [-.6, .42]], .07, new THREE.Path()); sh.holes.push(hole);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 6 }); eg.translate(0, 0, .012); boxUV(eg);
    add(eg, MT.suede, null, null, g);
    const gs = roundPoly([[-.67, .02], [.67, .02], [.63, .44], [-.63, .44]], .08, new THREE.Shape());
    const gb = add(new THREE.ShapeGeometry(gs, 4), MT.glass, null, null, g, { cast: false, recv: false }); gb.renderOrder = 1;
    add(new THREE.BoxGeometry(.2, .012, .01).translate(0, .465, .01), new THREE.MeshBasicMaterial({ color: 0x8a1010 }), null, null, g, { cast: false });
  }
  // kính chắn gió + táp-lô + vô-lăng + nắp ca-pô
  {
    const a = V3(-.74, .86, -2.52), b = V3(.74, .86, -2.52), c = V3(.655, 1.205, -1.98), d = V3(-.655, 1.205, -1.98);
    const wsh = add(quadGeo(a, b, c, d), MT.glass, null, null, cabin, { cast: false, recv: false }); wsh.renderOrder = 1;
    add(rbox(1.64, .44, .6, .04), MT.dark, [0, .64, -2.33], null, cabin);
    add(rbox(1.6, .06, .52, .02), MT.dark, [0, .85, -2.36], [.12, 0, 0], cabin);
    add(rbox(.95, .09, .02, .01), MT.screen, [.08, .76, -2.025], null, cabin, { cast: false });
    add(rbox(1.5, .03, .02, .008), MT.wood, [0, .67, -2.03], null, cabin);
    add(new THREE.BoxGeometry(1.46, .003, .004), MT.amb, [0, .652, -2.022], null, cabin, { cast: false, recv: false });
    const wh = new THREE.Group(); wh.position.set(-.4, .82, -1.93); wh.rotation.x = .42; cabin.add(wh);
    add(new THREE.TorusGeometry(.18, .016, 12, 48), MT.dark, null, null, wh);
    add(new THREE.CylinderGeometry(.045, .05, .05, 24).rotateX(PI / 2), MT.dark, null, null, wh);
    for (const ang of [0, PI * .5, PI]) add(new THREE.BoxGeometry(.14, .022, .014).translate(.09, 0, 0).rotateZ(ang + PI), MT.dark, null, null, wh);
    add(quadGeo(V3(-.8, .84, -2.6), V3(.8, .84, -2.6), V3(.8, .74, -3.5), V3(-.8, .74, -3.5)), MT.paint, null, null, cabin, { cast: false });
    add(quadGeo(V3(-.75, .78, 1.20), V3(-.75, .73, 1.9), V3(.75, .73, 1.9), V3(.75, .78, 1.20)), MT.paint, null, null, cabin, { cast: false });
    for (const s of [1, -1]) {                           // gương chiếu hậu ngoài
      add(rbox(.07, .1, .2, .03), MT.paint, [s * 1.0, .93, -1.86], [0, s * .25, 0], cabin, { cast: false });
      add(new THREE.PlaneGeometry(.17, .08).rotateY(s > 0 ? -PI / 2 + .25 : PI / 2 - .25), MT.chrome, [s * .965, .93, -1.86], null, cabin, { cast: false });
    }
  }
  // bệ giữa phía trước
  add(rbox(.26, .5, .85, .03), MT.dark, [0, .25, -1.6], null, cabin);
  add(rbox(.24, .04, .5, .015), MT.cream, [0, .52, -1.4], null, cabin);
  add(rbox(.24, .012, .3, .004), MT.woodTop, [0, .506, -1.82], null, cabin);

  /* ---------- ghế ---------- */
  function seat(x, front) {
    const g = new THREE.Group(); g.position.set(x, 0, front ? -1.42 : .18); cabin.add(g);
    const sw = front ? .54 : .52;
    add(rbox(sw * .96, .2, .5, .03), MT.plastic, [0, .12, .02], null, g);
    const cu = new THREE.Group(); cu.position.set(0, .3, -.02); cu.rotation.x = -.09; g.add(cu);
    add(rbox(sw, .11, .56, .045, 4), MT.cream, [0, 0, 0], null, cu);
    add(rbox(sw * .62, .03, .46, .012), MT.quilt, [0, .062, .0], null, cu);
    for (const s of [1, -1]) add(rbox(.1, .07, .5, .035, 4), MT.cream, [s * .22, .07, .01], null, cu);
    const bk = new THREE.Group(); bk.position.set(0, .34, front ? .24 : .3); bk.rotation.x = front ? .3 : .4; g.add(bk);
    const bh = front ? .62 : .64;
    add(rbox(sw, bh, .15, .05, 4), MT.cream, [0, bh / 2, .03], null, bk);
    add(rbox(sw * .6, bh * .8, .03, .012), MT.quilt, [0, bh * .46, -.05], null, bk);
    for (const s of [1, -1]) add(rbox(.1, bh * .85, .1, .04, 4), MT.cream, [s * .225, bh * .45, -.03], null, bk);
    add(rbox(sw * .98, bh * .96, .02, .01), front ? MT.piano : MT.dark, [0, bh / 2, .11], null, bk);
    // tựa đầu + gối da mềm
    for (const s of [1, -1]) add(new THREE.CylinderGeometry(.006, .006, .08, 10), MT.chrome, [s * .08, bh + .03, .03], null, bk, { cast: false });
    add(rbox(.3, .19, .12, .05, 4), MT.cream, [0, bh + .14, .04], null, bk);
    add(rbox(.27, .13, .06, .05, 4), MT.cream, [0, bh + .12, -.035], null, bk);
    if (front) add(rbox(.24, .14, .012, .01), MT.screen, [0, bh + .145, .105], [0, PI, 0], bk, { cast: false });
    return g;
  }
  seat(.43, false); seat(-.43, false); seat(.40, true); seat(-.40, true);
  // bệ tỳ tay giữa hai ghế sau: gỗ, hai hốc để ly, màn điều khiển nhỏ
  {
    add(rbox(.34, .53, .6, .03), MT.dark, [0, .265, .25], null, cabin);
    add(rbox(.32, .05, .42, .02), MT.cream, [0, .55, .33], null, cabin);
    add(rbox(.32, .012, .17, .004), MT.woodTop, [0, .534, .0], null, cabin);
    for (const s of [1, -1]) {
      add(new THREE.CylinderGeometry(.036, .036, .003, 32), MT.rubber, [s * .075, .541, .0], null, cabin, { cast: false });
      add(new THREE.TorusGeometry(.037, .003, 8, 32).rotateX(PI / 2), MT.chrome, [s * .075, .541, .0], null, cabin, { cast: false });
    }
    add(rbox(.12, .006, .18, .003), MT.screen, [0, .578, .42], null, cabin, { cast: false });
  }

  /* ---------- TẤM RÈM: lưới đen + thanh kéo; chỉ phần trong ô kính (mép trên song song cạnh đáy) ---------- */
  const shadeG = winGroup(); cabin.add(shadeG);
  const NSX = 48, NSY = 14, NS_MARGIN = .012, N_SHADE = .010;
  const shGeo = new THREE.BufferGeometry();
  shGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NSX + 1) * (NSY + 1) * 3), 3));
  shGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NSX + 1) * (NSY + 1) * 3).map((v, i) => i % 3 === 2 ? 1 : 0), 3));
  shGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((NSX + 1) * (NSY + 1) * 2), 2));
  { const I = []; for (let j = 0; j < NSY; j++) for (let i = 0; i < NSX; i++) { const a = j * (NSX + 1) + i, b = a + 1, c = a + NSX + 1, d = c + 1; I.push(a, b, d, a, d, c); } shGeo.setIndex(I); }
  const shade = add(shGeo, MT.shade, null, null, shadeG, { cast: true, recv: false }); shade.renderOrder = 2; shade.frustumCulled = false;
  // bóng đổ của lưới: loại bỏ điểm theo mẫu Bayer → bóng loang lổ ~62%
  const ditherDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ditherDepth.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `float bayer4(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
      int b[16]; b[0]=0;b[1]=8;b[2]=2;b[3]=10;b[4]=12;b[5]=4;b[6]=14;b[7]=6;b[8]=3;b[9]=11;b[10]=1;b[11]=9;b[12]=15;b[13]=7;b[14]=13;b[15]=5; return (float(b[i]) + .5) / 16.0; }
      void main() { if (bayer4(gl_FragCoord.xy) > 0.62) discard;`);
  };
  shade.customDepthMaterial = ditherDepth;
  const bar = add(new THREE.CylinderGeometry(.0075, .0075, 1, 16).rotateZ(PI / 2), MT.bar, null, null, shadeG, { cast: true, recv: false });
  const grip = add(rbox(.05, .014, .012, .005), MT.bar, null, null, shadeG, { cast: true, recv: false });
  let shadeH = -1;
  function setShade(h) {
    h = clamp(h, 0, HGT); if (Math.abs(h - shadeH) < 1e-5) return; shadeH = h;
    const on = h > .05; shade.visible = bar.visible = grip.visible = on; if (!on) return;
    const P = shGeo.attributes.position.array, UV = shGeo.attributes.uv.array;
    for (let j = 0; j <= NSY; j++) {
      const y = h * j / NSY, hw = halfW(y) / 100 + NS_MARGIN;
      for (let i = 0; i <= NSX; i++) {
        const k = j * (NSX + 1) + i, x = -hw + 2 * hw * i / NSX;
        P[3 * k] = x; P[3 * k + 1] = y / 100; P[3 * k + 2] = N_SHADE; UV[2 * k] = x; UV[2 * k + 1] = (y - h) / 100;
      }
    }
    shGeo.attributes.position.needsUpdate = true; shGeo.attributes.uv.needsUpdate = true; shGeo.computeBoundingSphere();
    const bw = 2 * (halfW(h) / 100 + .024);
    bar.position.set(0, h / 100, N_SHADE + .002); bar.scale.set(1, bw, 1);
    grip.position.set(0, h / 100 - .0075, N_SHADE + .009); grip.visible = halfW(h) > 3;
  }

  /* ---------- LỚP TOÁN: viền kính, trục Oxy, mép rèm, vùng đã che / chưa che, lưới cm ---------- */
  const OVL = new THREE.Group(); cabin.add(OVL);
  const C_OUT = 0xffd36b, C_AX = 0xece6da, C_COV = 0xffb648, C_UNC = 0x7fd6ff, C_H = 0xffffff;
  const ovLines = [];
  const mkLine = (col, w, op = {}) => { const l = fatLine(col, w, { depthTest: false, ...op }); OVL.add(l.obj); l.opacity(0); ovLines.push(l); return l; };
  const NO = 1.9;                                         // khoảng cách lớp toán tới mặt kính (cm): trục, số đo, nhãn
  const NH = 2.05, NF = 1.9;                              // mép rèm: ngay trước mặt thanh rèm; phần tô, lưới: sau ốp khung → ốp che đúng phần ngoài ô kính
  const outlinePts = (n = NO) => { const P = [G3(-60, 0, n), G3(60, 0, n)]; for (let i = 1; i <= NARC; i++) { const x = 60 - 120 * i / NARC; P.push(G3(x, yArc(x), n)); } return P; };
  const lOut = mkLine(C_OUT, 4, { glow: 2.6, order: 22 }); lOut.set(outlinePts());
  const lOx = mkLine(C_AX, 2.4, { order: 21 }), lOy = mkLine(C_AX, 2.4, { order: 21 });
  lOx.set([G3(-72, 0, NO), G3(80, 0, NO)]); lOy.set([G3(0, -7, NO), G3(0, 53, NO)]);
  const lAx = mkLine(C_AX, 2.4, { order: 21 }), lAy = mkLine(C_AX, 2.4, { order: 21 });
  lAx.set([G3(76, 2.2, NO), G3(80, 0, NO), G3(76, -2.2, NO)]); lAy.set([G3(-2.2, 49, NO), G3(0, 53, NO), G3(2.2, 49, NO)]);
  const lH = mkLine(C_H, 3, { dash: [.022, .014], order: 23, glow: 2.2, depthTest: true });
  const lDimB = mkLine(C_AX, 2, { order: 21 }), lDimH = mkLine(C_AX, 2, { order: 21 }), lDimG = mkLine(C_AX, 1.6, { dash: [.012, .01], order: 21 });
  lDimB.set([G3(-60, -9, NO), G3(60, -9, NO)]); lDimH.set([G3(70, 0, NO), G3(70, 40, NO)]); lDimG.set([G3(2, 40, NO), G3(72, 40, NO)]);
  const lTick = mkLine(C_AX, 2, { order: 21 });
  lTick.set([G3(-60, -6.5, NO), G3(-60, -11.5, NO), G3(-60, -9, NO), G3(60, -9, NO), G3(60, -6.5, NO), G3(60, -11.5, NO)]);
  const lTickH = mkLine(C_AX, 2, { order: 21 }); lTickH.set([G3(67.5, 0, NO), G3(72.5, 0, NO), G3(70, 0, NO), G3(70, 40, NO), G3(67.5, 40, NO), G3(72.5, 40, NO)]);
  // lưới cm (mỗi 10 cm) trong ô kính
  const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: true, depthWrite: false, toneMapped: false });
  { const P = []; const push = (a, b) => P.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let x = -50; x <= 50; x += 10) push(G3(x, 0, NF - .05), G3(x, yArc(x) + 1, NF - .05));
    for (let y = 10; y < 40; y += 10) push(G3(-halfW(y) - 1, y, NF - .05), G3(halfW(y) + 1, y, NF - .05));
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const gl = new THREE.LineSegments(gg, gridMat); gl.renderOrder = 19; gl.frustumCulled = false; OVL.add(gl); }
  // vùng tô: lưới động như tấm rèm
  const regionMesh = (col, op) => {
    const NX = 48, NY = 20, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3));
    const I = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; I.push(a, b, d, a, d, c); } g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.renderOrder = 18; m.frustumCulled = false; OVL.add(m);
    const tmp = V3();
    return {
      m, op,
      set(y0, y1) {
        y0 = clamp(y0, 0, HGT); y1 = clamp(y1, 0, HGT); const P = g.attributes.position.array;
        // rộng hơn ô kính 3 cm mỗi bên: phần thừa nằm sau ốp khung nên bị che, mép thấy được trùng mép kính ở mọi góc nhìn
        for (let j = 0; j <= NY; j++) { const y = y0 + (y1 - y0) * j / NY, hw = halfW(y) + 3; for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; G3(-hw + 2 * hw * i / NX, y, NF, tmp); P[3 * k] = tmp.x; P[3 * k + 1] = tmp.y; P[3 * k + 2] = tmp.z; } }
        g.attributes.position.needsUpdate = true; m.visible = y1 - y0 > .01;
      },
      alpha(a) { m.material.opacity = op * a; m.visible = m.visible && a > .003; }
    };
  };
  const fCov = regionMesh(C_COV, .42), fUnc = regionMesh(C_UNC, .32);
  const OV = { outline: 0, axes: 0, h: 0, fill: 0, grid: 0, dims: 0, hVal: 0 };
  function setOverlay(v = {}) {
    Object.assign(OV, v);
    lOut.opacity(OV.outline);
    for (const l of [lOx, lOy, lAx, lAy]) l.opacity(OV.axes);
    for (const l of [lDimB, lDimH, lDimG, lTick, lTickH]) l.opacity(OV.dims);
    gridMat.opacity = .22 * OV.grid;
    const h = OV.hVal, hw = halfW(h);
    if (OV.h > .003 && h > .05) { lH.set([G3(-hw - 6, h, NH), G3(hw + 6, h, NH)]); lH.opacity(OV.h); } else lH.opacity(0);
    fCov.set(0, h); fUnc.set(h, HGT); fCov.alpha(OV.fill); fUnc.alpha(OV.fill);
  }
  // viền ô kính = biên phần kính thấy được (giao hai hình chiếu, xem OPEN_C) — gọi trước mỗi lần vẽ
  let fitCam = null; const fitM = new THREE.Matrix4(), fitV = V3(), fitD = V3(), fitO = V3();
  function fitOverlay(cam) {
    if (OV.outline <= .003) return;
    cam.updateMatrixWorld();
    fitM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (fitCam && fitCam.equals(fitM)) return;
    fitCam = fitM.clone();
    const poly = openPoly((x, y, n) => { G3(x, y, n, fitV).applyMatrix4(fitM); return [fitV.x, fitV.y]; });
    if (poly.length < 3) return;
    const P = [], inv = fitM.clone().invert(), cp = V3().setFromMatrixPosition(cam.matrixWorld), d0 = G3(0, 0, NO, fitO).sub(cp).dot(EN);
    for (const [x, y] of [...poly, poly[0]]) {                 // đưa điểm màn hình về mặt phẳng n = NO
      fitV.set(x, y, .5).applyMatrix4(inv); fitD.copy(fitV).sub(cp);
      P.push(cp.clone().addScaledVector(fitD, d0 / fitD.dot(EN)));
    }
    lOut.set(P);
  }
  // các điểm neo để ghi nhãn (trang web: HTML, video: canvas 2D)
  const anchor = (name, out = V3()) => {
    const h = OV.hVal, hw = halfW(h);
    switch (name) {
      case 'O': return G3(-3.5, -4.5, NO, out);
      case 'x': return G3(81, -4, NO, out);
      case 'y': return G3(3.5, 53, NO, out);
      case 'apex': return G3(0, 40, NO, out);
      case 'L': return G3(-60, 0, NO, out);
      case 'R': return G3(60, 0, NO, out);
      case 'base': return G3(0, -12.5, NO, out);
      case 'hgt': return G3(73, 20, NO, out);
      case 'h': return G3(hw + 7, h, NO, out);
      case 'hL': return G3(-hw - 7, h, NO, out);
      case 'cov': return G3(0, h * .45, NO, out);
      case 'unc': return G3(0, h + (HGT - h) * .38, NO, out);
      case 'win': return G3(0, 20, 0, out);
      case 'btn': return out.copy(BTN).add(V3(0, .0055, 0));      // mặt nắp nút
      case 'bar': return G3(0, h, N_SHADE * 100, out);
      default: return G3(0, 0, 0, out);
    }
  };

  /* ---------- NẮNG: chùm tia qua ô kính + bụi lơ lửng ---------- */
  const beamDirW = SUN.clone().negate();                // hướng tia nắng đi
  const bdl = V3(beamDirW.dot(EX), beamDirW.dot(EY), beamDirW.dot(EN));   // trong hệ trục kính
  const NB = [0, 8, 14, 18][q], BEAM_L = 1.7;
  const beamU = { uH: { value: 0 }, uI: { value: 1 }, uT: { value: 0 }, uShadeK: { value: .32 }, uCol: { value: COL(0xffe2b0) } };
  const beamG = winGroup(); cabin.add(beamG);
  if (NB > 0) {
    const shp = new THREE.Shape(); { const A = arcPts(); shp.moveTo(-.6, 0); shp.lineTo(.6, 0); for (let i = 1; i < A.length - 1; i++) shp.lineTo(A[i].x, A[i].y); }
    const base = new THREE.ShapeGeometry(shp, 1).toNonIndexed(), bp = base.attributes.position.array, nv = bp.length / 3;
    const P = new Float32Array(nv * NB * 3), S = new Float32Array(nv * NB), Wc = new Float32Array(nv * NB * 2);
    for (let k = 0; k < NB; k++) {
      const s = (k + .5) / NB, d = s * BEAM_L;
      for (let i = 0; i < nv; i++) {
        const o3 = (k * nv + i) * 3; P[o3] = bp[3 * i] + bdl.x * d; P[o3 + 1] = bp[3 * i + 1] + bdl.y * d; P[o3 + 2] = bp[3 * i + 2] + bdl.z * d;
        S[k * nv + i] = s; Wc[2 * (k * nv + i)] = bp[3 * i] * 100; Wc[2 * (k * nv + i) + 1] = bp[3 * i + 1] * 100;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aW', new THREE.BufferAttribute(Wc, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute float aS; attribute vec2 aW; varying float vS; varying vec2 vW;
        void main(){ vS = aS; vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: NOISE_GLSL + `uniform float uH, uI, uT, uShadeK; uniform vec3 uCol; varying float vS; varying vec2 vW;
        void main(){
          float n = vn(vW * vec2(0.09, 0.05) + vec2(uT * 0.02, 0.0)) * 0.7 + vn(vW * 0.31 - vec2(0.0, uT * 0.05)) * 0.3;
          float sh = mix(uShadeK, 1.0, smoothstep(uH - 0.5, uH + 0.5, vW.y));
          float edge = smoothstep(0.0, 4.0, vW.y + 0.5) * smoothstep(0.0, 5.0, 40.0 - vW.x * vW.x / 90.0 - vW.y);
          float a = uI * 0.022 * pow(1.0 - vS, 1.35) * smoothstep(0.0, 0.07, vS) * sh * (0.45 + 1.1 * n) * edge;
          gl_FragColor = vec4(uCol, a);
        }`
    }));
    m.renderOrder = 5; m.frustumCulled = false; beamG.add(m);
  }
  // bụi
  const ND = [0, 24, 40, 56][q];
  const dustU = { uH: { value: 0 }, uI: { value: 1 }, uT: { value: 0 }, uPx: { value: 1 } };
  let dust = null;
  if (ND > 0) {
    const r = mulberry(555), P = new Float32Array(ND * 3), A = new Float32Array(ND * 4);
    for (let i = 0; i < ND; i++) {
      let x, y; do { x = (r() * 2 - 1) * 60; y = r() * 40; } while (y > yArc(x));
      A[4 * i] = x; A[4 * i + 1] = y; A[4 * i + 2] = r() * BEAM_L * .85; A[4 * i + 3] = r();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.BufferAttribute(A, 4));
    const bx = bdl.clone();
    dust = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...dustU, uB: { value: bx } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aD; uniform float uT, uH, uPx; uniform vec3 uB; varying float vA;
        void main(){
          float ph = aD.w * 6.2831;
          vec2 w = aD.xy + vec2(sin(uT * 0.21 + ph) * 3.0, sin(uT * 0.17 + ph * 1.7) * 2.0 + mod(uT * 0.6 + aD.w * 40.0, 40.0) * 0.0);
          float s = aD.z + sin(uT * 0.13 + ph * 2.3) * 0.05;
          vec3 p = vec3(w.x / 100.0, w.y / 100.0, 0.0) + uB * s;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float lit = mix(0.22, 1.0, smoothstep(uH - 1.0, uH + 1.0, aD.y));
          vA = lit * (0.4 + 0.6 * fract(aD.w * 13.7)) * smoothstep(0.0, 0.15, s) * (1.0 - s / 1.7);
          gl_PointSize = uPx * (0.9 + 1.4 * fract(aD.w * 7.3)) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uI; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; gl_FragColor = vec4(1.0, 0.93, 0.8, uI * vA * (1.0 - d * 4.0) * 0.3); }`
    }));
    dust.frustumCulled = false; dust.renderOrder = 6; beamG.add(dust);
  }

  /* ---------- ÁNH SÁNG ---------- */
  const CEN = V3(0, .6, -.5);
  const sun = new THREE.DirectionalLight(0xfff0dc, o.sunI ?? 3.4);
  sun.position.copy(SUN).multiplyScalar(9).add(CEN); sun.target.position.copy(CEN); scene.add(sun, sun.target);
  const SM = o.shadow ?? [1024, 2048, 2048, 4096][q];
  if (SM) {
    sun.castShadow = true; sun.shadow.mapSize.set(SM, SM);
    Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 4, far: 15 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; sun.shadow.radius = 3; sun.shadow.camera.updateProjectionMatrix();
  }
  const hemi = new THREE.HemisphereLight(0xd6e4f5, 0xb09c82, o.hemiI ?? .55); scene.add(hemi);
  const amb = new THREE.AmbientLight(0xfff0e0, o.ambI ?? .35); scene.add(amb);

  /* ---------- TRỜI ---------- */
  const skyU = { uSun: { value: SUN }, uZen: { value: COL(0x2f6fc4) }, uHor: { value: COL(0xd6e6f2) }, uGlow: { value: COL(0xfff1d6) }, uT: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: SKY_GLSL + NOISE_GLSL + `uniform float uT; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); vec3 c = skyCol(d); float s = max(dot(d, uSun), 0.0);
        if (d.y > 0.0) {
          vec2 q = d.xz / (d.y + 0.1) * 1.4 + vec2(uT * 0.003, 0.0);
          float cl = smoothstep(0.55, 0.8, fbm(q * 1.1)) * smoothstep(0.0, 0.1, d.y);
          vec3 cc = vec3(1.0) * (0.92 + 0.3 * pow(s, 6.0)) - vec3(0.12, 0.1, 0.06) * smoothstep(0.6, 0.95, fbm(q * 2.3 + 4.0));
          c = mix(c, cc * 1.1, cl * 0.85);
        }
        c += vec3(1.0, 0.95, 0.85) * pow(s, 1800.0) * 30.0 + vec3(1.0, 0.92, 0.75) * pow(s, 160.0) * 1.4;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  /* ---------- MẶT ĐẤT: đường nhựa, lề, cỏ, mương, ruộng lúa — vẽ theo điểm ảnh, trôi theo uOff ---------- */
  const groundU = { uOff: { value: 0 }, uSun: { value: SUN }, uSunCol: { value: COL(0xfff0dc).multiplyScalar(1.05) }, uAmb: { value: V3(.42, .48, .56) },
    uHaze: { value: HAZE }, uFogD: { value: o.fogD ?? .0011 }, uZen: skyU.uZen, uHor: skyU.uHor, uGlow: skyU.uGlow };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 8000).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: groundU, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE_GLSL + SKY_GLSL + `
      uniform float uOff, uFogD; uniform vec3 uSunCol, uAmb, uHaze; varying vec3 vP;
      vec3 L3(vec3 c){ return pow(c, vec3(2.2)); }
      float bandAA(float x, float a, float b){ float w = max(fwidth(x), 1e-4); return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
      vec4 paddy(vec2 p, float sd){                       // p.x: mét tính từ mép ruộng ra xa, p.y: dọc đường
        float ix = floor(p.x / 17.0), zl = 18.0 + 12.0 * hs(vec2(ix, sd + 1.0)), zo = hs(vec2(ix, sd + 5.0)) * zl;
        float iz = floor((p.y + zo) / zl), rnd = hs(vec2(ix * 1.7 + 0.3, iz * 1.3 + sd * 9.1));
        vec2 f = vec2(p.x - ix * 17.0, p.y + zo - iz * zl), e = min(f, vec2(17.0, zl) - f);
        float fw = length(fwidth(p));
        float dike = 1.0 - smoothstep(0.22, 0.42 + fw * 1.5, min(e.x, e.y));
        float n1 = vn(p * 1.1 + rnd * 17.0), n2 = vn(p * vec2(5.0, 3.0)), n3 = vn(p * 0.18 + rnd * 9.0);
        // hàng lúa song song với đường (không nhấp nháy khi xe chạy), mờ dần theo khoảng cách
        float rows = mix(0.5 + 0.5 * sin(p.x * 26.4 + rnd * 6.0), 0.5, clamp(fwidth(p.x * 4.2) * 2.0, 0.0, 1.0));
        float clump = mix(n2, 0.5, clamp(fwidth(p.y * 5.0) * 1.2, 0.0, 1.0));
        vec3 c; float wet = 0.0;
        if (rnd < 0.18) {                                   // ruộng nước mới cấy: mặt nước + mạ thưa theo hàng
          c = L3(vec3(0.16, 0.19, 0.17)); wet = 0.7;
          float sp = smoothstep(0.55, 0.85, rows) * smoothstep(0.35, 0.7, clump);
          c = mix(c, L3(vec3(0.40, 0.58, 0.22)), sp * 0.85); wet *= 1.0 - sp * 0.8;
        } else if (rnd < 0.62) {                            // lúa xanh non
          c = L3(mix(vec3(0.36, 0.55, 0.17), vec3(0.47, 0.62, 0.22), n1)); c *= 0.78 + 0.22 * rows + 0.2 * (clump - 0.5);
        } else if (rnd < 0.86) {                            // lúa xanh đậm
          c = L3(mix(vec3(0.22, 0.41, 0.12), vec3(0.30, 0.49, 0.15), n1)); c *= 0.8 + 0.2 * rows + 0.22 * (clump - 0.5);
        } else if (rnd < 0.95) {                            // lúa chín vàng
          c = L3(mix(vec3(0.64, 0.58, 0.24), vec3(0.74, 0.64, 0.30), n1)); c *= 0.85 + 0.15 * rows + 0.2 * (clump - 0.5);
        } else {                                            // ruộng đã gặt: gốc rạ
          c = L3(mix(vec3(0.50, 0.43, 0.30), vec3(0.58, 0.50, 0.34), n1)) * (0.85 + 0.25 * clump);
        }
        c *= 0.88 + 0.24 * n3;
        c = mix(c, L3(mix(vec3(0.38, 0.45, 0.22), vec3(0.48, 0.52, 0.28), n2)), dike); wet *= 1.0 - dike;
        return vec4(c, wet);
      }
      void main(){
        float X = vP.x, Z = vP.z - uOff, ax = abs(X + 1.75) - 3.5;      // ax < 0: trong lòng đường
        vec2 p = vec2(X, Z);
        float n1 = vn(p * 0.8), n2 = vn(p * 3.1), n3 = fbm(p * 0.07);
        vec3 c; float wet = 0.0, rough = 1.0;
        // cỏ lề đường
        vec3 grass = L3(mix(vec3(0.33, 0.43, 0.19), vec3(0.43, 0.50, 0.24), n1)) * (0.8 + 0.32 * n2);
        grass = mix(grass, L3(vec3(0.58, 0.54, 0.32)), smoothstep(0.6, 0.8, n3) * 0.55);
        c = grass;
        float side = X > 0.0 ? 1.0 : 0.0, dx = X > 0.0 ? X - 1.75 : -X - 5.25;   // khoảng cách ra ngoài mép đường
        if (dx > 0.0) {
          // lề nhựa → sỏi → cỏ → mương nước → bờ đất → ruộng
          vec3 shoulder = L3(vec3(0.32, 0.31, 0.30)) * (0.85 + 0.25 * n2);
          vec3 gravel = L3(vec3(0.50, 0.44, 0.36)) * (0.75 + 0.4 * n2);
          c = mix(shoulder, gravel, smoothstep(0.9, 1.2, dx));
          c = mix(c, grass, smoothstep(1.5, 2.2 + n1 * 0.6, dx));
          float j = 0.5 * n3;
          c = mix(c, c * 0.72, bandAA(dx, 4.2 + j, 5.6 + j));                     // bờ mương ẩm, cỏ sẫm
          float ditch = bandAA(dx, 4.55 + j, 5.25 + j);
          c = mix(c, L3(vec3(0.13, 0.15, 0.10)), ditch); wet = max(wet, ditch * 0.28);
          float path = bandAA(dx, 5.65 + j, 6.3 + j);
          c = mix(c, L3(vec3(0.55, 0.48, 0.36)) * (0.82 + 0.3 * n2), path * 0.85);
          if (dx > 6.3 + j) { float k = smoothstep(6.3, 6.6, dx - j); vec4 pd = paddy(vec2(dx - 6.3, Z), side); c = mix(c, pd.rgb, k); wet = max(wet, pd.a * k); }
        } else {
          // mặt đường nhựa + vạch sơn
          c = L3(vec3(0.20, 0.205, 0.215)) * (0.86 + 0.18 * n2 + 0.1 * n1);
          float track = exp(-pow((mod(X + 1.75, 3.5) - 1.75 - 0.85) / 0.35, 2.0)) + exp(-pow((mod(X + 1.75, 3.5) - 1.75 + 0.85) / 0.35, 2.0));
          c *= 1.0 - 0.12 * track;
          float dash = step(fract(Z / 9.0), 0.36);
          float cl = bandAA(X, -1.83, -1.67) * mix(dash, 0.36, clamp(fwidth(Z / 9.0) * 3.0, 0.0, 1.0));
          float el = bandAA(X, 1.52, 1.66) + bandAA(X, -5.16, -5.02);
          c = mix(c, L3(vec3(0.86, 0.86, 0.84)), clamp(cl + el, 0.0, 1.0) * 0.9);
          rough = 0.8;
        }
        // chiếu sáng
        vec3 col = c * (uSunCol * max(uSun.y, 0.0) * 1.15 + uAmb);
        if (wet > 0.0) {
          vec3 v = normalize(vP - cameraPosition), r = reflect(v, vec3(0.0, 1.0, 0.0));
          float fr = 0.03 + 0.97 * pow(1.0 - max(r.y, 0.0), 5.0);
          r.xz += (vec2(vn(p * vec2(2.0, 7.0)), vn(p * vec2(7.0, 2.0) + 3.0)) - 0.5) * 0.05; r = normalize(r);
          vec3 refl = skyCol(r) * (0.8 + 0.15 * n2);
          col = mix(col, refl, fr * wet * 0.85);
          col += uSunCol * pow(max(dot(r, uSun), 0.0), 300.0) * 4.0 * wet;
        }
        float d = length(vP - cameraPosition), f = 1.0 - exp(-pow(d * uFogD, 2.0));
        col = mix(col, uHaze, f);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  ground.position.y = YG; ground.renderOrder = -5; scene.add(ground);

  /* ---------- HÀNG CÂY XA, NÚI (dải đứng, đường viền trôi theo uOff) ---------- */
  const strips = [];
  const strip = (X, z0, z1, seg, hFn, colA, colB, seed, cell = 0) => {
    const g = new THREE.PlaneGeometry(1, 1, seg, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, top = p.getY(i) > 0 ? 1 : 0; p.setXYZ(i, X, top, z0 + (z1 - z0) * u); }
    const u = { uOff: { value: 0 }, uA: { value: COL(colA) }, uB: { value: COL(colB) }, uSeed: { value: seed }, uHaze: { value: HAZE }, uFogD: groundU.uFogD, uSunK: { value: 1 }, uCell: { value: cell } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, side: THREE.DoubleSide, fog: false,
      vertexShader: NOISE_GLSL + `uniform float uOff, uSeed; varying float vT; varying vec3 vP; varying float vH;
        float H(float z){ ${hFn} }
        void main(){ vec3 p = position; float z = p.z - uOff; float h = H(z); vH = h; vT = p.y; p.y = ${YG.toFixed(2)} - 2.0 + p.y * (h + 2.0); vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: NOISE_GLSL + `uniform vec3 uA, uB, uHaze; uniform float uFogD, uOff, uSeed, uCell; varying float vT; varying vec3 vP; varying float vH;
        float id2;
        float dome(vec2 q, vec2 cell, float sd, float rad, out float id, out float edge){   // vòm cầu trong ô Voronoi: độ sáng theo nắng từ trên
          vec2 gq = q / cell, gi = floor(gq), gf = fract(gq), dv = vec2(0.0), bi = vec2(0.0); float d1 = 9.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 o = vec2(float(i), float(j)), cc = o + 0.1 + 0.8 * vec2(hs(gi + o + sd), hs(gi + o + sd + 31.7)) - gf; float e = dot(cc, cc);
            if (e < d1) { d1 = e; dv = cc; bi = gi + o; }
          }
          vec2 pp = -dv / rad; float r2 = dot(pp, pp); edge = sqrt(r2);
          id = hs(bi * 1.37 + sd * 0.71) * 97.0;
          vec3 N = normalize(vec3(pp, sqrt(max(0.0, 1.0 - min(r2, 1.0))) + 0.12));
          return max(dot(N, normalize(vec3(0.2, 0.85, 0.5))), 0.0);
        }
        float leafN(vec2 p, float fw){ float a = 0.5, s = 0.0, fr = 1.0; for (int i = 0; i < 5; i++){ s += a * (1.0 - smoothstep(0.18, 0.45, fr * fw)) * (vn(p * fr) - 0.5); fr *= 2.03; a *= 0.55; } return s; }
        void main(){ vec2 q = vec2(vP.z - uOff, vP.y);
          float n = fbm(q * vec2(0.22, 0.3) + uSeed), top = clamp(vT, 0.0, 1.0), base = pow(top, 1.4) * (0.45 + 0.8 * n), k = base;
          vec3 tint = vec3(1.0);
          if (uCell > 0.0) {
            // tán cây hai cấp: tán lớn (ô Voronoi méo, mỗi tán một sắc xanh riêng) + chùm lá nhỏ ~0,9 m,
            // mỗi cấp là vòm cầu được nắng chiếu từ trên → đỉnh sáng, chân tối, kẽ sâu tối hơn; mờ dần chi tiết ở xa
            float fw = length(fwidth(q)), id, lit1, lit2, e1, e2;
            vec2 w = vec2(vn(q * 0.35 + uSeed), vn(q * 0.35 + uSeed + 7.3)) - 0.5;
            lit1 = dome(q + w * uCell * 0.6, vec2(uCell, uCell * 0.7), uSeed, 0.72, id, e1);
            vec2 w2 = vec2(vn(q * 1.6 + uSeed + 3.1), vn(q * 1.6 + uSeed + 9.7)) - 0.5 + 0.45 * (vec2(vn(q * 4.1 + uSeed), vn(q * 4.1 + uSeed + 5.5)) - 0.5);
            lit2 = dome(q + w2 * 0.85, vec2(0.95, 0.8), uSeed + 5.0, 0.8, id2, e2);
            lit2 = mix(lit2, 0.55, smoothstep(0.12, 0.35, fw));
            float lum = (0.28 + 0.8 * lit1) * (0.62 + 0.5 * lit2) * mix(0.62, 1.0, smoothstep(0.98, 0.7, e1)) * (1.0 + 0.85 * leafN(q * 3.2 + uSeed, fw * 3.2));
            float hv = hs(vec2(id, uSeed + 2.0));
            k = clamp(0.1 + 0.42 * base + (lum - 0.42) * 1.05 + (hv - 0.5) * 0.22, 0.0, 1.0);
            tint = vec3(1.0 + 0.16 * (hv - 0.5), 1.0, 1.0 - 0.3 * (hv - 0.5));
          }
          vec3 c = mix(uA, uB, clamp(k, 0.0, 1.0)) * tint;
          float d = length(vP - cameraPosition), f = 1.0 - exp(-pow(d * uFogD, 2.0));
          gl_FragColor = vec4(mix(c, uHaze, f), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    m.frustumCulled = false; scene.add(m); strips.push(u); return m;
  };
  const crown = (base, amp, w1, w2) => `float a = vn(vec2(z / ${w1.toFixed(1)}, uSeed)); float b = vn(vec2(z / ${w2.toFixed(1)}, uSeed + 3.0)); float c = abs(sin(z / ${(w2 * .37).toFixed(2)} + b * 6.0));
    float d = vn(vec2(z / ${(w2 * .45).toFixed(2)}, uSeed + 9.0)); float palm = pow(max(0.0, sin(z / 17.3 + a * 9.0)), 60.0) * step(0.55, b);
    return ${base.toFixed(1)} + ${amp.toFixed(1)} * (0.5 * a + 0.28 * b + 0.22 * sqrt(c) + 0.18 * d) + palm * ${(amp * .25).toFixed(1)};`;
  for (const s of [1, -1]) {
    strip(s * 95, -1600, 1600, 2400, crown(7, 9, 70, 9), 0x16280f, 0x5a8433, s > 0 ? 1 : 7, 4.2);
    strip(s * 210, -2000, 2000, 1800, crown(8, 11, 120, 14), 0x22351f, 0x5f8150, s > 0 ? 11 : 17, 8.0);
    strip(s * 1700, -6000, 6000, 900, `float a = fbm(vec2(z / 900.0, uSeed)); return 60.0 + 320.0 * pow(a, 1.6);`, 0x6f8799, 0x9db2c2, s > 0 ? 23 : 29);
  }

  /* ---------- CẢNH VEN ĐƯỜNG: một "ô" dài TILE mét, lặp lại và trôi về sau ---------- */
  const TILE = 240, tiles = [];
  const leafT = leafAtlas(), banT = bananaTex(), facT = facadeAtlas(), cemT = cementTex();
  const matBark = outdoorMat({ vertexColors: true, map: barkTex() }), matPalm = outdoorMat({ vertexColors: true, map: palmTex() });
  const matLeaf = outdoorMat({ vertexColors: true, map: leafT, alphaTest: .42, side: THREE.DoubleSide });
  const matBan = outdoorMat({ vertexColors: true, map: banT, alphaTest: .4, side: THREE.DoubleSide });
  const matFac = outdoorMat({ map: facT });
  const matCem = outdoorMat({ map: cemT, vertexColors: true });
  const matSolid = outdoorMat({ vertexColors: true });
  const matBlob = new THREE.MeshBasicMaterial({ map: TX.blob, color: 0x000000, transparent: true, opacity: .42, depthWrite: false });
  const matWire = new THREE.LineBasicMaterial({ color: 0x24262a });
  const occl = [];                                        // tán cây có thể che nắng vào xe: [z, x, y, r]
  {
    const r = mulberry(2024);
    const bark = [], palmBark = [], leaves = [], ban = [], fac = [], cem = [], solid = [], blobs = [], wires = [];
    const SUNH = V3(SUN.x, 0, SUN.z).normalize().negate(), SHL = 1 / Math.tan(Math.asin(SUN.y));
    const blob = (x, z, rad, h) => {                    // bóng mờ kéo dài theo hướng nắng
      const c = V3(x, YG + .02, z).addScaledVector(SUNH, h * SHL * .5), ax = SUNH.clone().multiplyScalar(Math.max(rad, h * SHL * .55)), bx = V3(-SUNH.z, 0, SUNH.x).multiplyScalar(rad);
      const g = quadGeo(c.clone().sub(ax).sub(bx), c.clone().sub(ax).add(bx), c.clone().add(ax).add(bx), c.clone().add(ax).sub(bx));
      const uv = g.attributes.uv.array; const U = [0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]; for (let i = 0; i < 12; i++) uv[i] = U[i];
      blobs.push(g);
    };
    // tấm lá: tâm p, cỡ s, pháp tuyến "cầu" quanh tâm tán c, ô atlas (cu, cv)
    const card = (arr, p, s, c, cu, cv, col, rr) => {
      const nrm = p.clone().sub(c).normalize().add(V3((rr() - .5) * .8 - Math.sign(c.x) * .9, (rr() - .3) * .6, (rr() - .5) * .8)).normalize();
      const t1 = V3().crossVectors(nrm, Math.abs(nrm.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0)).normalize(), t2 = V3().crossVectors(nrm, t1);
      const a = rr() * PI * 2, ca = Math.cos(a), sa = Math.sin(a), u1 = t1.clone().multiplyScalar(ca).addScaledVector(t2, sa).multiplyScalar(s / 2), u2 = t1.clone().multiplyScalar(-sa).addScaledVector(t2, ca).multiplyScalar(s / 2);
      const P = [p.clone().sub(u1).sub(u2), p.clone().add(u1).sub(u2), p.clone().add(u1).add(u2), p.clone().sub(u1).add(u2)];
      const UVs = [[cu, cv], [cu + .5, cv], [cu + .5, cv + .5], [cu, cv + .5]];
      const g = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], cl = [];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(P[i].x, P[i].y, P[i].z); const sn = P[i].clone().sub(c).normalize().lerp(V3(0, 1, 0), .25).normalize(); nor.push(sn.x, sn.y, sn.z);
        uv.push(UVs[i][0], UVs[i][1]); const ao = .55 + .45 * clamp((P[i].y - c.y) / (s * 2) + .6); cl.push(col.r * ao, col.g * ao, col.b * ao);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); arr.push(g);
    };
    const cyl = (a, b, r0, r1, col, seg = 7) => {
      const d = b.clone().sub(a), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
      g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z);
      return tint(g, col, .08, r);
    };
    // cây tán rộng: thân + cành, tán là vài cụm lá (mỗi cụm nhiều tấm lá), pháp tuyến "cầu" cho ánh sáng mềm
    const tree = (x, z, sc, kind) => {
      const tall = kind === 1, H = (tall ? 7.5 : 3.0 + r() * .8) * sc, R0 = (tall ? 1.7 : 2.7 + r() * .6) * sc;
      const base = V3(x, YG, z), top = V3(x + (r() - .5) * .7, YG + H, z + (r() - .5) * .7);
      bark.push(cyl(base, top, .2 * sc, .13 * sc, tall ? 0xc9c0b0 : 0x5a4636));
      const c = top.clone().add(V3(0, R0 * .7, 0)), nCl = tall ? 3 : 4 + Math.floor(r() * 3), cu = kind === 2 ? .5 : 0;
      const tc = COL([0x86ad58, 0x7aa24e, 0x90b062][kind % 3]).multiplyScalar(.92 + r() * .16);
      for (let b = 0; b < nCl; b++) {
        const az = b / nCl * PI * 2 + r() * .8, off = R0 * (.35 + .3 * r()), cr = R0 * (.5 + .22 * r());
        const cc = c.clone().add(V3(Math.cos(az) * off, (r() - .35) * R0 * (tall ? 1.1 : .55), Math.sin(az) * off));
        bark.push(cyl(top, cc.clone().lerp(top, .25), .09 * sc, .05 * sc, 0x5a4636, 5));
        const n = tall ? 13 : 16;
        for (let i = 0; i < n; i++) {
          const th = r() * PI * 2, ph = Math.acos(r() * 1.8 - .8), rr = cr * (.45 + .55 * Math.sqrt(r()));
          const p = cc.clone().add(V3(Math.sin(ph) * Math.cos(th) * rr, Math.cos(ph) * rr * .85, Math.sin(ph) * Math.sin(th) * rr));
          card(leaves, p, (1.15 + r() * .8) * sc, c, cu, .5, tc, r);
        }
      }
      blob(x, z, R0 * 1.1, H + R0 * 1.5);
      occl.push([z, x, c.y, R0 * .95]);
    };
    // dừa: thân cong có đốt, tàu lá dài rủ (dùng ảnh lá chuối có rách mép)
    const palm = (x, z, sc) => {
      const H = (8 + r() * 3) * sc, la = r() * PI * 2, lean = .2 + r() * .3, pts = [];
      for (let i = 0; i <= 7; i++) { const u = i / 7; pts.push(V3(x + Math.cos(la) * lean * H * u * u * .5, YG + H * u, z + Math.sin(la) * lean * H * u * u * .5)); }
      for (let i = 0; i < 7; i++) palmBark.push(cyl(pts[i], pts[i + 1], .2 * sc - i * .008, .19 * sc - i * .008, i % 2 ? 0x857260 : 0x8a7765, 7));
      const tp = pts[7];
      for (let k = 0; k < 13; k++) {
        const az = k / 13 * PI * 2 + r() * .3, len = (3.6 + r() * 1.2) * sc, up = .5 + r() * .6, dx = Math.cos(az), dz = Math.sin(az), N = 8, pos = [], uv = [], nor = [];
        const pt = u => V3(tp.x + dx * len * u, tp.y + up * len * u * (1 - u) * 1.1 - 1.7 * u * u * u * sc, tp.z + dz * len * u);
        const sideV = V3(-dz, 0, dx);
        for (let i = 0; i < N; i++) {
          const u0 = i / N, u1 = (i + 1) / N, w0 = .55 * sc * Math.sin(PI * Math.min(1, u0 * 1.1)) + .03, w1 = .55 * sc * Math.sin(PI * Math.min(1, u1 * 1.1)) + .03;
          const a0 = pt(u0), a1 = pt(u1), q = [a0.clone().addScaledVector(sideV, -w0).add(V3(0, -.12 * w0, 0)), a0.clone().addScaledVector(sideV, w0).add(V3(0, -.12 * w0, 0)), a1.clone().addScaledVector(sideV, w1).add(V3(0, -.12 * w1, 0)), a1.clone().addScaledVector(sideV, -w1).add(V3(0, -.12 * w1, 0))];
          const U = [[0, u0], [1, u0], [1, u1], [0, u1]];
          for (const t of [0, 1, 2, 0, 2, 3]) { pos.push(q[t].x, q[t].y, q[t].z); uv.push(U[t][0], U[t][1]); nor.push(0, 1, 0); }
        }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        ban.push(tint(gg, 0xd8e8c0, .12, r));
      }
      blob(x, z, 2.4 * sc, H + 2); occl.push([z, x, tp.y, 2.6 * sc]);
    };
    // bụi tre: thân cong ngả ra ngoài, lá dọc nửa trên
    const bamboo = (x, z, sc) => {
      const n = 12 + Math.floor(r() * 8), c = V3(x, YG + 6 * sc, z);
      for (let k = 0; k < n; k++) {
        const az = r() * PI * 2, lean = .2 + r() * .35, H = (8 + r() * 4) * sc, pts = [];
        for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(V3(x + Math.cos(az) * (r() * .4 + lean * H * u * u * .55), YG + H * u * (1 - .12 * u), z + Math.sin(az) * (r() * .4 + lean * H * u * u * .55))); }
        for (let i = 0; i < 6; i++) bark.push(cyl(pts[i], pts[i + 1], .05 * sc, .045 * sc, k % 3 ? 0x8aa04f : 0x9fb060, 5));
        for (let i = 2; i < 7; i++) for (let j = 0; j < 2; j++) card(leaves, pts[i].clone().add(V3((r() - .5) * 1.4, (r() - .7) * 1.2, (r() - .5) * 1.4)), (1.6 + r() * .8) * sc, c, 0, 0, COL(0x9cbf62), r);
      }
      blob(x, z, 3 * sc, 10 * sc); occl.push([z, x, YG + 7 * sc, 3.2 * sc]);
    };
    // chuối: thân giả + lá to rủ
    const banana = (x, z, sc) => {
      const H = (2.2 + r() * .8) * sc; bark.push(cyl(V3(x, YG, z), V3(x, YG + H, z), .14 * sc, .1 * sc, 0x7d8a45));
      for (let k = 0; k < 7; k++) {
        const az = k / 7 * PI * 2 + r() * .5, len = (1.9 + r() * .8) * sc, up = .9 + r() * .6, dx = Math.cos(az), dz = Math.sin(az), N = 8, pos = [], uv = [], nor = [];
        const pt = u => V3(x + dx * len * u, YG + H - .1 + up * Math.sin(PI * u * .8) * sc - u * u * 1.2 * sc, z + dz * len * u);
        const sideV = V3(-dz, 0, dx);
        for (let i = 0; i < N; i++) {
          const u0 = i / N, u1 = (i + 1) / N, w0 = .34 * sc * Math.sin(PI * Math.min(1, .08 + u0)) + .02, w1 = .34 * sc * Math.sin(PI * Math.min(1, .08 + u1)) + .02;
          const a0 = pt(u0), a1 = pt(u1), q = [a0.clone().addScaledVector(sideV, -w0), a0.clone().addScaledVector(sideV, w0), a1.clone().addScaledVector(sideV, w1), a1.clone().addScaledVector(sideV, -w1)];
          const U = [[0, u0], [1, u0], [1, u1], [0, u1]];
          for (const t of [0, 1, 2, 0, 2, 3]) { pos.push(q[t].x, q[t].y, q[t].z); uv.push(U[t][0], U[t][1]); nor.push(0, 1, 0); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        ban.push(tint(g, 0xffffff, .12, r));
      }
      blob(x, z, 1.8 * sc, H + 1.5);
    };
    // cỏ lau ven mương: 3 tấm bắt chéo, chân cắm sâu xuống đất để không lộ mép đáy phẳng
    const tuft = (x, z, sc) => {
      const col = COL(0xa9c06a).multiplyScalar(.85 + r() * .3), a0 = r() * PI, hgt = .85 * sc * (.75 + .5 * r()), wid = .75 * sc * (.75 + .35 * r()), sink = .17 * hgt;
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * PI / 3 + (r() - .5) * .35, p = V3(x + (r() - .5) * .12, YG + hgt / 2 - sink, z + (r() - .5) * .12), flip = r() < .5;
        const u1 = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(wid / 2), u2 = V3(0, hgt / 2, 0);
        const P = [p.clone().sub(u1).sub(u2), p.clone().add(u1).sub(u2), p.clone().add(u1).add(u2), p.clone().sub(u1).add(u2)];
        const UVs = flip ? [[1, 0], [.5, 0], [.5, .5], [1, .5]] : [[.5, 0], [1, 0], [1, .5], [.5, .5]], pos = [], nor = [], uv = [], cl = [];
        for (const t of [0, 1, 2, 0, 2, 3]) { pos.push(P[t].x, P[t].y, P[t].z); nor.push(0, 1, 0); uv.push(UVs[t][0], UVs[t][1]); const ao = t < 2 ? .5 : 1; cl.push(col.r * ao, col.g * ao, col.b * ao); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); leaves.push(g);
      }
      blob(x, z, wid * .5, hgt * .5);                   // bóng mờ dưới gốc: khóm cỏ "bám" đất, che đường cắt thẳng ở chân
    };
    // nhà ống: khối tường xi măng + mặt tiền (atlas) hướng ra đường; s = +1 bên phải, −1 bên trái
    const house = (xf, z, w, d, fl, f, s) => {
      const H = 3.6 + 3.3 * fl + (fl >= 2 ? .8 : 0), vTop = H / 14.3, z0 = z - w / 2, z1 = z + w / 2, P = (y, zz) => V3(xf, YG + y, zz);
      const q4 = s > 0 ? [P(0, z0), P(0, z1), P(H, z1), P(H, z0)] : [P(0, z1), P(0, z0), P(H, z0), P(H, z1)];
      const front = quadGeo(...q4), uv = front.attributes.uv.array, u0 = f / 8 + .002, u1 = (f + 1) / 8 - .002;
      const UV = [[u0, 0], [u1, 0], [u1, vTop], [u0, 0], [u1, vTop], [u0, vTop]];
      for (let i = 0; i < 6; i++) { uv[2 * i] = UV[i][0]; uv[2 * i + 1] = UV[i][1]; }
      fac.push(front);
      const bx = boxUV(new THREE.BoxGeometry(d, H, w - .02)); bx.translate(xf + s * (d / 2 + .01), YG + H / 2, z); cem.push(tint(bx, 0xffffff, .12, r));
      if (fl >= 1 && r() < .6) { const sh = 2.6, b2 = boxUV(new THREE.BoxGeometry(3.2, sh, w * .7)); b2.translate(xf + s * (d - 2.2), YG + H + sh / 2, z + (r() - .5) * w * .2); cem.push(tint(b2, 0xf0ece4, .1, r)); }
      blob(xf + s * d / 2, z, w * .7, H);
    };
    // cột điện bê tông + 3 dây võng
    const poles = (X, s, z0n) => {
      const sp = 40, n = TILE / sp, tops = [];
      for (let i = 0; i < n; i++) {
        const z = -TILE / 2 + z0n + i * sp, h = 8.5, g = new THREE.CylinderGeometry(.09, .16, h, 4, 1); g.rotateY(PI / 4); g.translate(X, YG + h / 2, z);
        solid.push(tint(g, 0xa9a59c, .05, r));
        const arm = new THREE.BoxGeometry(.12, .12, 1.7); arm.translate(X, YG + h - .6, z); solid.push(tint(arm, 0x9c988f, .05, r));
        for (const dz of [-.75, 0, .75]) { const ins = new THREE.CylinderGeometry(.05, .06, .18, 6); ins.translate(X, YG + h - .45, z + dz); solid.push(tint(ins, 0xdddddd, .02, r)); }
        tops.push(z); blob(X, z, .3, h);
      }
      for (let i = 0; i < n; i++) for (const dz of [-.75, 0, .75]) {
        const za = tops[i], zb = tops[i] + sp, y = YG + 8.5 - .36;
        for (let k = 0; k < 16; k++) { const u0 = k / 16, u1 = (k + 1) / 16, s0 = .7 * 4 * u0 * (1 - u0), s1 = .7 * 4 * u1 * (1 - u1); wires.push(X, y - s0, za + (zb - za) * u0 + dz * 0, X, y - s1, za + (zb - za) * u1); }
        void dz;
      }
      void s;
    };
    // ---- bố trí bên phải (phía ô kính) ----
    poles(4.9, 1, 12); poles(-8.2, -1, 32);
    const clusters = [[-80, 5], [40, 4]];
    for (const [zc, nh] of clusters) {
      let z = zc - nh * 2.4, pf = -1;
      const nf = () => (pf = pf < 0 ? Math.floor(r() * 8) : (pf + 1 + Math.floor(r() * 7)) % 8);   // hai nhà liền nhau không trùng mặt tiền
      for (let i = 0; i < nh; i++) { const w = 4 + r() * 1.3; house(11.3 + r() * .5, z + w / 2, w, 11 + r() * 5, 1 + Math.floor(r() * 3), nf(), 1); z += w + (r() < .3 ? .6 : 0); }
      const pad = new THREE.BoxGeometry(4.8, .04, nh * 5.2); pad.translate(9.65, YG + .02, zc); solid.push(tint(pad, 0xb5b0a6, .05, r));
      for (let k = 0; k < 4; k++) banana(8.6 + r() * 3.4, zc + (k % 2 ? 1 : -1) * (nh * 2.5 + 1.4 + r() * 3), .9 + r() * .3);
      for (let k = 0; k < 2; k++) palm(9.5 + r() * 5, zc + (k % 2 ? 1 : -1) * (nh * 2.5 + 3 + r() * 4), .95 + r() * .2);
      bamboo(12 + r() * 4, zc + nh * 3.2 + 4, 1);
    }
    for (let i = 0; i < 26; i++) {                       // cây ven mương + rải rác ngoài ruộng
      const z = -TILE / 2 + r() * TILE; if (clusters.some(([zc, nh]) => Math.abs(z - zc) < nh * 3 + 2)) continue;
      const near = r() < .6, x = near ? 7.6 + r() * 1.6 : 16 + r() * 50;
      if (r() < .25 && near) tree(x, z, 1.0 + r() * .35, 1); else tree(x, z, .85 + r() * .5, Math.floor(r() * 3) === 1 ? 2 : 0);
    }
    const nearHouses = (z, pad = 0) => clusters.some(([zc, nh]) => Math.abs(z - zc) < nh * 2.6 + pad);
    for (let i = 0; i < 6; i++) { const x = 22 + r() * 40, z = -TILE / 2 + r() * TILE; if (!nearHouses(z, 6)) bamboo(x, z, .9 + r() * .3); }
    for (let i = 0; i < 5; i++) { const x = 8 + r() * 30, z = -TILE / 2 + r() * TILE, sc = .9 + r() * .25; if (!nearHouses(z, 4)) palm(x, z, sc); }
    for (let i = 0; i < 80; i++) { const x = 6.3 + r() * 1.5, z = -TILE / 2 + r() * TILE, sc = .8 + r() * .5; if (x < 7.1 || !nearHouses(z, 1)) tuft(x, z, sc); }
    // ---- bên trái (ít chi tiết hơn) ----
    for (const [zc, nh] of [[-10, 4], [95, 3]]) {
      let z = zc - nh * 2.4, pf = -1;
      const nf = () => (pf = pf < 0 ? Math.floor(r() * 8) : (pf + 1 + Math.floor(r() * 7)) % 8);
      for (let i = 0; i < nh; i++) { const w = 4 + r() * 1.3; house(-12.2 - r() * .6, z + w / 2, w, 12 + r() * 4, 1 + Math.floor(r() * 3), nf(), -1); z += w; }
      const pad = new THREE.BoxGeometry(3, .04, nh * 5); pad.translate(-10.6, YG + .02, zc); solid.push(tint(pad, 0xb5b0a6, .05, r));
    }
    for (let i = 0; i < 22; i++) { const z = -TILE / 2 + r() * TILE, x = -(10.5 + r() * 40), sc = .85 + r() * .5, kd = Math.floor(r() * 3); if (x > -30 && [[-10, 4], [95, 3]].some(([zc, nh]) => Math.abs(z - zc) < nh * 2.6 + 3)) continue; tree(x, z, sc, kd); }
    for (let i = 0; i < 4; i++) bamboo(-(20 + r() * 30), -TILE / 2 + r() * TILE, 1);

    const tile = new THREE.Group();
    const addM = (arr, mat) => { if (!arr.length) return; const m = new THREE.Mesh(mergeNI(arr), mat); m.frustumCulled = false; tile.add(m); return m; };
    addM(bark, matBark); addM(palmBark, matPalm); addM(leaves, matLeaf); addM(ban, matBan); addM(fac, matFac); addM(cem, matCem); addM(solid, matSolid);
    const bm = addM(blobs, matBlob); if (bm) bm.renderOrder = -4;
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    const wl = new THREE.LineSegments(wg, matWire); wl.frustumCulled = false; tile.add(wl);
    for (let k = 0; k < 4; k++) { const t = k ? tile.clone() : tile; scene.add(t); tiles.push(t); }
  }

  /* ---------- ánh sáng môi trường từ chính khoang xe (chụp cubemap 1 lần → PMREM) ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  function captureEnv() {
    const keep = [OVL.visible, beamG.visible, shadeH];
    OVL.visible = false; beamG.visible = false; setShade(0);
    update(0);
    const rt = new THREE.WebGLCubeRenderTarget(q >= 2 ? 256 : 128, { type: THREE.HalfFloatType });
    const cc = new THREE.CubeCamera(.03, 4000, rt); cc.position.set(0, .86, -.2); scene.add(cc);
    for (let pass = 0; pass < 2; pass++) {
      cc.update(renderer, scene);
      const next = pmrem.fromCubemap(rt.texture);
      if (envRT) envRT.dispose(); envRT = next; scene.environment = envRT.texture;
    }
    scene.remove(cc); rt.dispose();
    OVL.visible = keep[0]; beamG.visible = keep[1]; shadeH = -1; setShade(keep[2] < 0 ? 0 : keep[2]);
  }

  /* ---------- nắng bị tán cây ven đường che (lốm đốm) ---------- */
  const SUNP = V3(.4, .95, -.1);
  function sunOcclusion(off) {
    let k = 1; const m = ((off % TILE) + TILE) % TILE;
    for (const [z, x, y, rad] of occl) {
      if (x < 2) continue;
      const s = (x - SUNP.x) / SUN.x; if (s <= 0) continue;
      const py = SUNP.y + SUN.y * s, pz = SUNP.z + SUN.z * s;
      const dz = ((z + m - pz) % TILE + TILE * 1.5) % TILE - TILE / 2, d = Math.hypot(py - y, dz);
      if (d < rad * 1.15) k *= .3 + .7 * smooth(rad * .55, rad * 1.15, d);
    }
    return k;
  }

  /* ---------- cập nhật theo thời gian ---------- */
  let speed = o.speed ?? 7, dapple = o.dapple ?? 0, sunBase = sun.intensity, beamK = 1;
  function update(t) {
    const off = speed * t;
    groundU.uOff.value = off; for (const u of strips) u.uOff.value = off;
    const m = ((off % TILE) + TILE) % TILE;
    tiles.forEach((tl, k) => { tl.position.z = m + (k - 2) * TILE; });
    skyU.uT.value = t; beamU.uT.value = t; dustU.uT.value = t;
    const sk = dapple > 0 ? 1 - dapple * (1 - sunOcclusion(off)) : 1;
    sun.intensity = sunBase * sk; beamU.uI.value = beamK * sk; dustU.uI.value = beamK * sk;
  }
  function setButton(press, lit) {
    btnCap.position.y = .002 - .0018 * clamp(press);
    icon.position.y = .0052 - .0018 * clamp(press);
    ringMat.opacity = .25 + .75 * clamp(lit); iconMat.opacity = .35 + .65 * clamp(lit);
  }

  /* ---------- góc máy dựng sẵn ---------- */
  function viewPose(name, aspect, h = shadeH < 0 ? 0 : shadeH) {
    const port = aspect < 1;
    switch (name) {
      case 'ghe': return { pos: V3(-.34, 1.02, .42), tgt: G3(4, 16, 0), fov: port ? 74 : 52 };
      case 'thang': {
        const fov = port ? 86 : 50, hh = Math.atan(Math.tan(fov * D2R / 2) * aspect), d = Math.min(138, 71 / Math.tan(hh));
        return { pos: G3(0, 19, d), tgt: G3(0, 19, 0), fov };
      }
      case 'khoang': return { pos: V3(-.05, 1.0, -.86), tgt: V3(.5, .68, .05), fov: port ? 86 : 66 };
      case 'can': return { pos: G3(22, h + 11, 36), tgt: G3(3, h, 1), fov: port ? 62 : 44 };
      case 'nut': return { pos: V3(BTN.x - .12, BTN.y + .17, BTN.z + .11), tgt: V3(BTN.x, BTN.y, BTN.z), fov: port ? 52 : 38 };
      default: return { pos: V3(0, 1, 0), tgt: V3(1, 1, 0), fov: 60 };
    }
  }

  const layers = {
    shade: v => { shadeG.visible = v; },
    garnish: v => { SR.garn.visible = v; SL.garn.visible = v; },
    outside: v => { for (const t of tiles) t.visible = v; ground.visible = v; },
    beams: v => { beamG.visible = v; },
    ambient: v => { MT.amb.visible = v; MT.ambGlow.visible = v; }
  };

  setShade(0); setOverlay({}); update(0);
  if (o.env !== false) captureEnv();

  return {
    scene, sun, camera: null, MT, TX, OVL, ovLines,
    setShade, get shadeH() { return shadeH; }, setButton, update, setOverlay, fitOverlay, anchor, viewPose, captureEnv, layers,
    setSpeed(v) { speed = v; }, setDapple(v) { dapple = v; }, setBeams(k) { beamK = k; }, setSunI(v) { sunBase = v; },
    setBeamShade(h) { beamU.uH.value = h; dustU.uH.value = h; },
    setResolution(w, h) { for (const l of ovLines) l.resolution(w, h); dustU.uPx.value = h * .0016; },
    sunOcclusion
  };
}
