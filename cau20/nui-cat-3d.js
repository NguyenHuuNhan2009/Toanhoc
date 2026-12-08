/* =====================================================================
   CÂU 20 · SHIPPER LEO NÚI CÁT — THẾ GIỚI 3D DÙNG CHUNG
   Dùng cho trang mô phỏng (cau20/index.html) và video 9:16 (cau20/nguon/mo-dau.js, loi-giai.js),
   nên núi, đường đi, nhân vật và màu sắc ở web và video là một.

   Đơn vị: mét. Trục y hướng lên. Tâm đáy O(0; 0; 0), đỉnh S(0; 40; 0).
   C = (−30; 0; 0) bên trái, A = (30; 0; 0) bên phải, mặt trước của núi là phía +z
   (nhìn chính diện: γ tăng thì M chạy từ C sang A, cùng chiều trục γ của đồ thị T(γ) và thanh kéo trên web).
   Mặt xung quanh dựng theo TỌA ĐỘ TRẢI PHẲNG (r, θ):
     r = khoảng cách tới đỉnh S (0 → l = 50),
     θ = góc trên hình quạt tính từ đường sinh SC (−3π/5 → 3π/5; cắt dọc theo SA).
   Tham số trải k ∈ [0; 1]: k = 0 là ngọn núi, k = 1 là hình quạt 216° nằm sát mặt đất.
   Nửa góc ở đỉnh α đi từ α₀ (sin α₀ = R/l = 0,6) tới 90°: điểm (r, θ) nằm ở góc phương vị θ/sin α,
   cách trục r·sin α, cao (l − r)·cos α (góc phương vị đo từ tia −x). Độ dài trên mặt không đổi khi trải → đường ngắn nhất là đoạn thẳng.
   addForest(): rừng cây và đàn chim quanh bãi cát (trang mô phỏng và cả hai video đều gọi).
   ===================================================================== */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';

export const PI = Math.PI;
export const NUI = Object.freeze({ h: 40, R: 30, L: 50, d: 25, v1: 5, v2: 2 });
export const ALPHA0 = Math.asin(NUI.R / NUI.L);            // nửa góc ở đỉnh, sin = 0,6
export const GA = PI * NUI.R / NUI.L;                       // ∠ASC trên hình quạt = 3π/5 (108°)
export const SECTOR = 2 * GA;                               // góc ở tâm hình quạt = 6π/5 (216°)

/* ---------- toán: γ = ∠MSB trên hình quạt, 0 ≤ γ ≤ 3π/5 ---------- */
export function timeOf(g, p = NUI) {
  const L = NUI.L, walk = L * (GA - g), climb = Math.sqrt(L * L + p.d * p.d - 2 * L * p.d * Math.cos(g));
  return { walk, climb, t1: walk / p.v1, t2: climb / p.v2, T: walk / p.v1 + climb / p.v2 };
}
export const Tof = (g, p = NUI) => timeOf(g, p).T;
export function bestG(p = NUI) {                            // dò dày rồi thu hẹp (dùng khi đổi vận tốc / vị trí B)
  let bg = 0, bT = Infinity; const N = 720;
  for (let i = 0; i <= N; i++) { const g = GA * i / N, T = Tof(g, p); if (T < bT) { bT = T; bg = g; } }
  let a = Math.max(0, bg - GA / N), b = Math.min(GA, bg + GA / N);
  for (let i = 0; i < 70; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (Tof(m1, p) < Tof(m2, p)) b = m2; else a = m1; }
  return (a + b) / 2;
}
// số liệu đề bài: T′ = 0 ⇔ 25cos²γ − 16cosγ − 5 = 0 ⇔ cosγ = (8 ± 3√21)/25
export const G0 = Math.acos((8 + 3 * Math.sqrt(21)) / 25);   // ≈ 0,5158 rad → cực tiểu, T ≈ 29,1047 s
export const G1 = Math.acos((8 - 3 * Math.sqrt(21)) / 25);   // ≈ 1,8028 rad → cực đại, T ≈ 31,2346 s
export const phiOf = g => g * NUI.L / NUI.R;                  // ∠COM trên đáy = γ·l/R
export const T_MIN = Tof(G0);

/* ---------- trải phẳng: (r, θ) → điểm 3D ---------- */
export const alphaOf = k => ALPHA0 + (PI / 2 - ALPHA0) * k;
export function dev3(r, th, k = 0, lift = 0, out = new THREE.Vector3()) {
  const al = alphaOf(k), s = Math.sin(al), c = Math.cos(al), ph = th / s;
  const cp = Math.cos(ph), sp = Math.sin(ph);
  return out.set(-(r * s * cp + c * cp * lift), (NUI.L - r) * c + 0.07 * k + s * lift, r * s * sp + c * sp * lift);
}
export const devXY = (r, th) => [r * Math.cos(th), r * Math.sin(th)];
export const devRT = (X, Y) => [Math.hypot(X, Y), Math.atan2(Y, X)];
// đoạn thẳng trên hình quạt (P, Q là tọa độ Đề-các trên hình quạt) → dãy [r, θ]
export function segRT(P, Q, n = 96) { const o = []; for (let i = 0; i <= n; i++) { const u = i / n; o.push(devRT(P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u)); } return o; }
export function arcRT(r, th0, th1, n = 96) { const o = []; for (let i = 0; i <= n; i++) o.push([r, th0 + (th1 - th0) * i / n]); return o; }
export const P_A = devXY(NUI.L, GA), P_C = [NUI.L, 0], P_B = [NUI.d, 0];
export const P_M = g => devXY(NUI.L, g);

// độ dài tích lũy của một dãy điểm 3D (để đặt nhân vật theo quãng đường)
export function cumLen(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + pts[i].distanceTo(pts[i - 1])); return c; }
export function alongPts(pts, cum, s, out = new THREE.Vector3()) {
  const tot = cum[cum.length - 1]; s = Math.min(Math.max(s, 0), tot);
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const f = (s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
  return out.copy(pts[lo]).lerp(pts[hi], f);
}

/* =====================================================================
   VÂN BỀ MẶT (vẽ bằng canvas, lặp liền mép)
   ===================================================================== */
function mulberry(a) { return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// nhiễu giá trị lặp liền mép (lưới n×n)
function tileNoise(n, rnd) {
  const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u, v) => {                               // gọi hàng triệu lần khi vẽ vân: không tạo hàm / mảng con bên trong
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const i0 = (x0 % n + n) % n, j0 = ((y0 % n + n) % n) * n, i1 = i0 + 1 === n ? 0 : i0 + 1, j1 = j0 + n === n * n ? 0 : j0 + n;
    const a = g[j0 + i0], b = g[j0 + i1], c = g[j1 + i0], d = g[j1 + i1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function heightToTextures(size, Hf, colorAt, strength, aniso) {
  const cc = canvasOf(size, size), nc = canvasOf(size, size);
  const ci = cc.getContext('2d').createImageData(size, size), ni = nc.getContext('2d').createImageData(size, size);
  const cd = ci.data, nd = ni.data, rgb = [0, 0, 0], m = size - 1;
  for (let y = 0; y < size; y++) {
    const row = y * size, up = (y === m ? 0 : y + 1) * size, dn = (y === 0 ? m : y - 1) * size;
    for (let x = 0; x < size; x++) {
      const i = (row + x) * 4;
      colorAt(Hf[row + x], x, y, rgb);                // màu ghi vào rgb (không tạo mảng mới cho từng điểm ảnh)
      cd[i] = rgb[0]; cd[i + 1] = rgb[1]; cd[i + 2] = rgb[2]; cd[i + 3] = 255;
      const dx = (Hf[row + (x === m ? 0 : x + 1)] - Hf[row + (x === 0 ? m : x - 1)]) * strength, dy = (Hf[up + x] - Hf[dn + x]) * strength;
      const l = Math.sqrt(dx * dx + dy * dy + 1);
      nd[i] = (-dx / l * .5 + .5) * 255; nd[i + 1] = (dy / l * .5 + .5) * 255; nd[i + 2] = (1 / l * .5 + .5) * 255; nd[i + 3] = 255;
    }
  }
  cc.getContext('2d').putImageData(ci, 0, 0); nc.getContext('2d').putImageData(ni, 0, 0);
  const map = new THREE.CanvasTexture(cc), nor = new THREE.CanvasTexture(nc);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, nor]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; }
  return { map, nor };
}
// cát: gợn sóng chạy theo đường đồng mức (v = r/l không đổi) + hạt cát + vệt trượt dọc sườn
function sandTextures(size, aniso, seed = 7) {
  const rnd = mulberry(seed), n1 = tileNoise(16, rnd), n2 = tileNoise(64, rnd), n3 = tileNoise(8, rnd);
  const Hf = new Float32Array(size * size), Gr = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = y * size + x;
    const warp = .10 * Math.sin(2 * PI * (3 * u + .2)) + .06 * Math.sin(2 * PI * (7 * u + 2 * v + .7)) + .12 * (n1(u, v) - .5);
    const rip = Math.sin(2 * PI * (9 * v + warp));
    const ripS = Math.pow(.5 + .5 * rip, 1.6);                         // sườn gợn dốc một phía
    const streak = .25 * (n2(u * 1, v * .25) - .5);                   // vệt cát trượt dọc sườn
    const grain = rnd() - .5;
    Hf[i] = .55 * ripS + .35 * n2(u, v) + streak + .05 * grain;
    Gr[i] = grain + .6 * (n3(u, v) - .5);
  }
  return heightToTextures(size, Hf, (h, x, y, o) => {
    const g = Gr[y * size + x], k = Math.min(1, Math.max(0, h));
    let r = 196 + 40 * k + 14 * g, gg = 150 + 34 * k + 11 * g, b = 98 + 26 * k + 9 * g;
    if (g > .44) { r += 26; gg += 22; b += 18; } else if (g < -.46) { r -= 38; gg -= 34; b -= 26; }
    o[0] = r; o[1] = gg; o[2] = b;
  }, 2.6, aniso);
}
// nền đất phẳng: đất nện, sỏi nhỏ, vết nứt mảnh
function groundTextures(size, aniso, seed = 3) {
  const rnd = mulberry(seed), n1 = tileNoise(8, rnd), n2 = tileNoise(32, rnd), n3 = tileNoise(128, rnd);
  const Hf = new Float32Array(size * size), Cf = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = y * size + x;
    const blot = n1(u, v), mid = n2(u, v), fine = n3(u, v);
    const crack = Math.pow(1 - Math.abs(2 * n2(u * 1.0 + .31, v * 1.0 + .17) - 1), 18);
    Hf[i] = .5 * mid + .35 * fine + .15 * (rnd() - .5) - .5 * crack;
    Cf[i] = blot;
  }
  // sỏi
  for (let k = 0; k < 900; k++) {
    const cx = rnd() * size, cy = rnd() * size, rr = 1.2 + Math.pow(rnd(), 3) * 7;
    for (let y = -Math.ceil(rr); y <= Math.ceil(rr); y++) for (let x = -Math.ceil(rr); x <= Math.ceil(rr); x++) {
      const dd = (x * x + y * y) / (rr * rr); if (dd > 1) continue;
      const px = ((Math.round(cx) + x) % size + size) % size, py = ((Math.round(cy) + y) % size + size) % size;
      Hf[py * size + px] += .6 * Math.sqrt(1 - dd);
    }
  }
  return heightToTextures(size, Hf, (h, x, y, o) => {
    const b = Cf[y * size + x], k = Math.min(1.4, Math.max(-.4, h));
    o[0] = 104 + 22 * b + 30 * k; o[1] = 86 + 18 * b + 25 * k; o[2] = 70 + 14 * b + 20 * k;
  }, 3.2, aniso);
}
function radialTex(stops) {
  const c = canvasOf(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* =====================================================================
   ĐƯỜNG NÉT DÀY (Line2) — có quầng sáng
   ===================================================================== */
let STENCIL_ID = 0;
export function fatLine(color, width, o = {}) {
  const mats = [];
  const mk = (w, op, add) => {
    const m = new LineMaterial({ color, linewidth: w, transparent: true, opacity: op, depthTest: o.depthTest ?? true, depthWrite: false, toneMapped: false, dashed: !!o.dash });
    if (o.dash) { m.dashSize = o.dash[0]; m.gapSize = o.dash[1]; }
    if (add) m.blending = THREE.AdditiveBlending;
    // Mỗi đoạn nhỏ của Line2 là một mảnh riêng, đầu tròn chồng lên nhau: quầng cộng dồn nhiều lần sẽ bạc trắng.
    // Bộ đệm stencil cho mỗi điểm ảnh chỉ nhận nét/quầng của một đường đúng một lần.
    m.stencilWrite = true; m.stencilRef = (STENCIL_ID++ % 255) + 1; m.stencilFunc = THREE.NotEqualStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp;
    mats.push(m); return m;
  };
  const grp = new THREE.Group();
  const core = new Line2(new LineGeometry(), mk(width, o.opacity ?? 1, false));
  const glow = o.glow ? new Line2(new LineGeometry(), mk(width * o.glow, .22, true)) : null;
  for (const l of [glow, core]) if (l) { l.frustumCulled = false; l.renderOrder = (o.order ?? 6) - (l === glow ? .01 : 0); grp.add(l); }
  // Nét và quầng dùng chung một hình học; đổi điểm thì ghi đè vào bộ đệm sẵn có (đường đổi mỗi khung khi kéo γ, khi đua),
  // chỉ cấp bộ đệm mới khi số đoạn vượt sức chứa — không tạo / huỷ bộ đệm GPU liên tục.
  const fill = (pts, seg) => {
    let g = core.geometry, st = g.attributes.instanceStart;
    if (!st || st.data.count < seg) {
      const cap = Math.max(8, Math.ceil(seg * 1.25));
      g.dispose(); g = new LineGeometry();
      const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 6), 6, 1).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('instanceStart', new THREE.InterleavedBufferAttribute(ib, 3, 0));
      g.setAttribute('instanceEnd', new THREE.InterleavedBufferAttribute(ib, 3, 3));
      if (o.dash) {
        const db = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 2), 2, 1).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('instanceDistanceStart', new THREE.InterleavedBufferAttribute(db, 1, 0));
        g.setAttribute('instanceDistanceEnd', new THREE.InterleavedBufferAttribute(db, 1, 1));
      }
      core.geometry = g; if (glow) glow.geometry = g; st = g.attributes.instanceStart;
    }
    const A = st.data.array, D = o.dash ? g.attributes.instanceDistanceStart.data : null;
    let d = 0;
    for (let i = 0; i < seg; i++) {
      const p = pts[i], q = pts[i + 1], j = 6 * i;
      A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = q.x; A[j + 4] = q.y; A[j + 5] = q.z;
      if (D) { D.array[2 * i] = d; d += p.distanceTo(q); D.array[2 * i + 1] = d; }   // như computeLineDistances
    }
    st.data.needsUpdate = true; if (D) D.needsUpdate = true;
    g.instanceCount = seg;
  };
  const api = {
    obj: grp, mats, n: 0,
    set(pts) {                                      // pts: mảng THREE.Vector3 (≥ 2 điểm)
      if (!pts || pts.length < 2) { grp.visible = false; return api; }
      grp.visible = true;
      fill(pts, pts.length - 1);
      api.n = pts.length; return api;
    },
    opacity(a) { core.material.opacity = (o.opacity ?? 1) * a; if (glow) glow.material.opacity = .22 * a; grp.visible = a > .003 && api.n > 1; return api; },
    width(w) { core.material.linewidth = w; if (glow) glow.material.linewidth = w * o.glow; return api; },
    color(c) { for (const m of mats) m.color.set(c); return api; }
  };
  return api;
}
// phần đầu (0 → s mét) của dãy điểm, có nội suy ở mút
export function headPts(pts, cum, s) {
  const out = []; if (s <= 0) return out;
  for (let i = 0; i < pts.length; i++) { if (cum[i] <= s) out.push(pts[i]); else { out.push(alongPts(pts, cum, s)); break; } }
  return out.length >= 2 ? out : [pts[0], alongPts(pts, cum, Math.max(s, 1e-3))];
}

/* =====================================================================
   NHÂN VẬT: ANH SHIPER (khối cơ bản, có dáng đi và dáng leo)
   Gốc tọa độ ở giữa hai bàn chân, mặt nhìn theo +z (thùng hàng sau lưng ở −z).
   ===================================================================== */
export function makeShipper(o = {}) {
  const S = o.scale ?? 2.4;
  const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .62, metalness: 0, ...extra });
  const mJacket = M(o.jacket ?? 0xf0a33a, { roughness: .55 }), mPants = M(0x2a2e38, { roughness: .8 }), mSkin = M(0xe6b08a, { roughness: .7 });
  const mShoe = M(0x18181c, { roughness: .6 }), mStripe = M(0xe9eef3, { roughness: .25, metalness: .3, emissive: 0x262a2e });
  const mHelmet = M(o.helmet ?? 0xf4efe6, { roughness: .3, metalness: .05 }), mVisor = M(0x161a22, { roughness: .12, metalness: .6 });
  const boxTex = (() => {
    const c = canvasOf(256, 256), g = c.getContext('2d');
    g.fillStyle = o.boxColor ?? '#d6b97c'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, 256, 14); g.fillRect(0, 242, 256, 14);
    g.strokeStyle = '#1b1712'; g.lineWidth = 12; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(52, 186); g.lineTo(128, 64); g.lineTo(204, 186); g.stroke();             // biểu tượng ngọn núi
    g.strokeStyle = '#1b1712'; g.lineWidth = 7; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(40, 204); g.quadraticCurveTo(120, 214, 150, 150); g.stroke();
    g.setLineDash([]); g.fillStyle = '#1b1712'; g.beginPath(); g.arc(150, 146, 11, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const mBox = M(0xffffff, { map: boxTex, roughness: .5 }), mBoxSide = M(o.boxSide ?? 0xb89a5e, { roughness: .55 });
  const cap = (r, len, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.castShadow = true; return m; };

  const root = new THREE.Group(), fig = new THREE.Group(); root.add(fig); fig.scale.setScalar(S);
  const pelvis = new THREE.Group(); pelvis.position.y = .9; fig.add(pelvis);
  const legs = [], arms = [];
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * .1, 0, 0); pelvis.add(hip);
    const th = cap(.072, .32, mPants); th.position.y = -.2; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -.42; hip.add(knee);
    const sh = cap(.062, .32, mPants); sh.position.y = -.2; knee.add(sh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.11, .07, .24), mShoe); foot.position.set(0, -.43, .05); foot.castShadow = true; knee.add(foot);
    legs.push({ hip, knee, sd });
  }
  const torso = new THREE.Group(); torso.position.y = .02; pelvis.add(torso);
  const chest = cap(.17, .34, mJacket); chest.position.y = .3; chest.scale.set(1, 1, .78); torso.add(chest);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(.168, .018, 6, 24), mStripe); stripe.rotation.x = PI / 2; stripe.scale.set(1, .78, 1); stripe.position.y = .22; torso.add(stripe);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.16, .155, .07, 20), mPants); belt.position.y = .03; belt.scale.z = .8; torso.add(belt);
  const neck = new THREE.Group(); neck.position.y = .6; torso.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.112, 18, 14), mSkin); head.position.y = .1; head.castShadow = true; neck.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.132, 20, 12, 0, PI * 2, 0, PI * .56), mHelmet); helmet.position.y = .13; helmet.castShadow = true; neck.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(.136, 16, 8, -PI * .32, PI * .64, PI * .36, PI * .2), mVisor); visor.position.y = .13; neck.add(visor);
  const box = new THREE.Group(); box.position.set(0, .33, -.27); torso.add(box);
  const boxM = new THREE.Mesh(new THREE.BoxGeometry(.46, .46, .32), [mBoxSide, mBoxSide, mBoxSide, mBoxSide, mBoxSide, mBox]);
  boxM.rotation.y = PI; boxM.castShadow = true; box.add(boxM);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(.48, .04, .34), mBoxSide); lid.position.y = .25; box.add(lid);
  for (const sd of [-1, 1]) {
    const sho = new THREE.Group(); sho.position.set(sd * .22, .5, 0); torso.add(sho);
    const up = cap(.055, .22, mJacket); up.position.y = -.14; sho.add(up);
    const el = new THREE.Group(); el.position.y = -.29; sho.add(el);
    const lo = cap(.048, .2, mJacket); lo.position.y = -.13; el.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.052, 10, 8), mSkin); hand.position.y = -.27; el.add(hand);
    arms.push({ sho, el, sd });
  }
  // vòng sáng dưới chân (giúp thấy nhân vật khi núi lớn trong khung)
  const halo = new THREE.Mesh(new THREE.RingGeometry(.42, .6, 40), new THREE.MeshBasicMaterial({ color: o.ring ?? 0xf1dcab, transparent: true, opacity: .0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  halo.rotation.x = -PI / 2; halo.position.y = .02; fig.add(halo);
  const mats = [mJacket, mPants, mSkin, mShoe, mStripe, mHelmet, mVisor, mBox, mBoxSide];

  // tư thế: ph = pha bước chân (rad), kind: 'stand' | 'walk' | 'climb' | 'cheer'
  function pose(ph, kind = 'walk', amt = 1) {
    const w = kind === 'walk' ? amt : 0, c = kind === 'climb' ? amt : 0, ch = kind === 'cheer' ? amt : 0;
    const sw = .62 * w + .42 * c, lean = .1 * w + .5 * c;
    pelvis.position.y = .9 + .028 * w * Math.abs(Math.cos(ph)) - .07 * c;
    pelvis.rotation.x = lean * .35;
    torso.rotation.x = lean * .75;
    torso.rotation.y = .1 * w * Math.sin(ph);
    legs.forEach(({ hip, knee, sd }) => {
      const p = ph + (sd > 0 ? 0 : PI);
      hip.rotation.x = -sw * Math.sin(p) - .35 * c;
      knee.rotation.x = (.75 * w + .95 * c) * Math.max(0, Math.sin(p - .9)) + .25 * c;
    });
    arms.forEach(({ sho, el, sd }) => {
      const p = ph + (sd > 0 ? PI : 0);
      sho.rotation.x = -(.5 * w + .55 * c) * Math.sin(p) - .5 * c - 2.6 * ch;
      sho.rotation.z = sd * (.08 + .35 * ch);
      el.rotation.x = -(.35 + .25 * w * (1 + Math.sin(p)) + .5 * c) * (1 - ch);
    });
    neck.rotation.x = -lean * .45;
  }
  pose(0, 'stand');
  return {
    root, fig, halo, mats, pose,
    setTint(col, k) { for (const m of [mJacket]) m.emissive.set(col).multiplyScalar(k); },
    setOpacity(a) { for (const m of mats) { m.transparent = a < .999; m.opacity = a; m.depthWrite = a > .5; } root.visible = a > .01; }
  };
}

/* =====================================================================
   THẾ GIỚI: trời hoàng hôn, mặt đất, núi cát trải phẳng được, cảnh xa
   ===================================================================== */
export function createWorld(renderer, o = {}) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const hi = o.hiDetail ?? true;
  const scene = new THREE.Scene();
  const SUN = new THREE.Vector3(...(o.sun ?? [-.92, .26, .2])).normalize();
  const HAZE = new THREE.Color(o.haze ?? 0xd89a72);
  scene.fog = new THREE.Fog(HAZE, o.fogNear ?? 320, o.fogFar ?? 2600);

  // trời: dải màu theo độ cao + quầng mặt trời
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN }, uZen: { value: new THREE.Color(o.zenith ?? 0x24305e) }, uMid: { value: new THREE.Color(o.mid ?? 0x8e6f8f) },
      uHor: { value: new THREE.Color(o.horizon ?? 0xf3b07c) }, uGlow: { value: new THREE.Color(o.glow ?? 0xffd39a) }, uLow: { value: HAZE } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSun,uZen,uMid,uHor,uGlow,uLow; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = d.y; float s = max(dot(d, uSun), 0.0);
        vec3 c = mix(uHor, uMid, smoothstep(0.02, 0.22, h)); c = mix(c, uZen, smoothstep(0.18, 0.75, h));
        c = mix(c, uLow, smoothstep(0.03, -0.06, h));
        float band = exp(-abs(h - 0.03) * 22.0) * (0.35 + 0.65 * pow(s, 3.0));
        c += uGlow * band * 0.45 + uGlow * pow(s, 18.0) * 0.55 + vec3(1.0, 0.93, 0.8) * pow(s, 900.0) * 3.0;
        gl_FragColor = vec4(c, 1.0); }`
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // ánh sáng
  const hemi = new THREE.HemisphereLight(o.skyLight ?? 0xa9b8e8, o.groundLight ?? 0x7a5236, o.hemiI ?? .75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sunColor ?? 0xffcf9a, o.sunI ?? 3.4);
  sun.position.copy(SUN).multiplyScalar(260); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
  if (o.shadow !== 0) {
    sun.castShadow = true; const ms = o.shadow ?? 2048; sun.shadow.mapSize.set(ms, ms);
    const sc = sun.shadow.camera, ss = o.shadowSize ?? 95; Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 60, far: 520 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = .35; sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight(o.fillColor ?? 0xb9c8ff, o.fillI ?? .8); fill.position.set(120, 60, 90); scene.add(fill);

  // mặt đất
  const tex = o.texSize ?? (hi ? 1024 : 512);              // cạnh ảnh vân sinh bằng JS lúc tải trang (1024² ≈ 4 lần 512²)
  const gt = groundTextures(tex, aniso);
  gt.map.repeat.set(110, 110); gt.nor.repeat.set(110, 110);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200), new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.nor, normalScale: new THREE.Vector2(.9, .9), roughness: .96, metalness: 0, color: 0xffffff }));
  ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  // vân cát dùng chung (bản sao đổi số lần lặp)
  const st = sandTextures(tex, aniso);
  const sandMat = (rx, ry, extra = {}) => {
    const map = st.map.clone(), nor = st.nor.clone(); map.needsUpdate = nor.needsUpdate = true;
    map.repeat.set(rx, ry); nor.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map, normalMap: nor, normalScale: new THREE.Vector2(1.15, 1.15), roughness: .93, metalness: 0, ...extra });
  };

  /* ---------- núi cát: lưới (r, θ), trải phẳng theo k ---------- */
  const NR = hi ? 72 : 48, NT = hi ? 320 : 200;
  const mg = new THREE.BufferGeometry();
  const pos = new Float32Array((NR + 1) * (NT + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array((NR + 1) * (NT + 1) * 2);
  const idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NT; j++) {
    const v = i * (NT + 1) + j;
    uv[2 * v] = j / NT; uv[2 * v + 1] = 1 - i / NR;
    if (i < NR && j < NT) { const a = v, b = v + 1, c = v + NT + 1, d = v + NT + 2; idx.push(a, c, b, b, c, d); }
  }
  mg.setIndex(idx);
  mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mountMat = sandMat(26, 7, { side: THREE.FrontSide });
  const mountain = new THREE.Mesh(mg, mountMat); mountain.castShadow = true; mountain.receiveShadow = true; mountain.frustumCulled = false; scene.add(mountain);
  // mặt trong của tấm cát (thấy được lúc đang trải): tự sáng nhẹ để không thành một mảng đen
  const backMat = sandMat(26, 7, { side: THREE.BackSide, color: 0xc29a6a, emissive: 0x4a3420, emissiveIntensity: 1 });
  const mountBack = new THREE.Mesh(mg, backMat); mountBack.receiveShadow = true; mountBack.frustumCulled = false; scene.add(mountBack);
  let kNow = -1;
  const tmp = new THREE.Vector3();
  function setUnroll(k) {
    k = Math.min(1, Math.max(0, k)); if (Math.abs(k - kNow) < 1e-6) return; kNow = k;
    mountBack.visible = k > 1e-5;                      // núi còn khép kín: mặt trong không bao giờ lộ ra, khỏi vẽ
    const al = alphaOf(k), s = Math.sin(al), c = Math.cos(al);
    for (let i = 0; i <= NR; i++) {
      const r = NUI.L * i / NR;                        // dùng r mịn hơn gần chân núi? giữ đều cho đơn giản
      for (let j = 0; j <= NT; j++) {
        const th = -GA + SECTOR * j / NT, v = i * (NT + 1) + j, ph = th / s;
        dev3(r, th, k, 0, tmp); pos[3 * v] = tmp.x; pos[3 * v + 1] = tmp.y; pos[3 * v + 2] = tmp.z;
        nor[3 * v] = -c * Math.cos(ph); nor[3 * v + 1] = s; nor[3 * v + 2] = c * Math.sin(ph);
      }
    }
    mg.attributes.position.needsUpdate = true; mg.attributes.normal.needsUpdate = true; mg.computeBoundingSphere();
  }
  setUnroll(0);

  // váy cát tràn ra quanh chân núi + đường mòn đất nện ngay sát chân (mờ dần khi trải phẳng)
  const ringStrip = (r0, r1, n, y, rep, mat) => {
    const g = new THREE.BufferGeometry(), p = [], u = [], ix = [];
    for (let j = 0; j <= n; j++) {
      const a = 2 * PI * j / n;
      for (const [r, vv] of [[r0, 0], [r1, 1]]) { p.push(r * Math.cos(a), y, r * Math.sin(a)); u.push(j / n * rep, vv); }
      if (j < n) { const b = 2 * j; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  };
  const fadeTex = (stops) => { const c = canvasOf(4, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 256, 0, 0); stops.forEach(([p, a]) => gr.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); return new THREE.CanvasTexture(c); };
  const skirtMat = sandMat(60, 1, { transparent: true, alphaMap: fadeTex([[0, 1], [.35, .85], [1, 0]]), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  skirtMat.alphaMap.wrapS = THREE.RepeatWrapping;
  const skirt = ringStrip(29.6, 35.5, 256, .03, 1, skirtMat); skirt.renderOrder = 1; scene.add(skirt);
  const trailMat = new THREE.MeshStandardMaterial({ color: 0x8a6646, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    alphaMap: fadeTex([[0, 0], [.25, .55], [.5, .75], [.75, .55], [1, 0]]) });
  const trail = ringStrip(30.4, 33.2, 256, .05, 1, trailMat); trail.renderOrder = 2; scene.add(trail);

  // cảnh xa: các đống cát khác (bãi cát), dãy đồi mờ ở chân trời
  const far = new THREE.Group(); scene.add(far);
  const pileGeo = (Rr, Hh) => { const p = []; const n = 22; for (let i = 0; i <= n; i++) { const u = i / n; const rr = Rr * (1 - u) + .02; const y = Hh * (u < .92 ? u : .92 + (u - .92) * .5); p.push(new THREE.Vector2(Math.max(.01, rr + 1.2 * Math.max(0, .08 - u) * 12), y)); } p.push(new THREE.Vector2(0, Hh * .96)); return new THREE.LatheGeometry(p, 64); };
  const piles = o.piles ?? [[260, -380, 34, 26], [-300, -480, 52, 40], [620, -200, 64, 44], [-560, 80, 46, 32], [560, -820, 70, 52], [-760, -560, 80, 58], [860, 360, 70, 50], [-160, 800, 56, 40], [420, 680, 48, 34]];
  const pileMat = sandMat(10, 3);
  for (const [x, z, Rr, Hh] of piles) { const m = new THREE.Mesh(pileGeo(Rr, Hh), pileMat); m.position.set(x, 0, z); m.rotation.y = x * .01; m.castShadow = hi; m.receiveShadow = true; far.add(m); }
  {
    const rnd = mulberry(5), n = 220, p = [], ix = [], cols = [];
    const H1 = j => 35 + 55 * Math.pow(Math.abs(Math.sin(j * .061 + 1.3) * Math.sin(j * .023 + .4)), .8) + 18 * Math.sin(j * .19) + 9 * rnd();
    for (let j = 0; j <= n; j++) {
      const a = 2 * PI * j / n, hh = H1(j), R1 = 1050;
      p.push(R1 * Math.cos(a), -2, R1 * Math.sin(a), R1 * Math.cos(a), hh, R1 * Math.sin(a));
      if (j < n) { const b = 2 * j; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: o.hillColor ?? 0x6b4a52, side: THREE.DoubleSide, fog: true }));
    far.add(hills);
  }

  /* ---------- bụi lơ lửng trong nắng ---------- */
  const motes = (() => {
    const n = hi ? 260 : 120, rnd = mulberry(77), g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) { seed.push([rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd()]); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ size: o.moteSize ?? 0.55, map: radialTex([[0, 'rgba(255,236,200,1)'], [.4, 'rgba(255,220,170,.5)'], [1, 'rgba(255,210,160,0)']]), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
    return { pts, update(t, cx = 0, cy = 20, cz = 0, span = 90) {
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = seed[i];
        p[3 * i] = cx + span * a + 3 * Math.sin(t * .21 + d * 9); p[3 * i + 1] = 2 + (b * 55 + t * (.35 + d * .5)) % 55; p[3 * i + 2] = cz + span * c + 3 * Math.cos(t * .17 + d * 7);
      }
      g.attributes.position.needsUpdate = true;
    } };
  })();

  /* ---------- bụi cát tung lên dưới chân khi leo ---------- */
  const puffTex = radialTex([[0, 'rgba(240,206,150,.95)'], [.5, 'rgba(226,186,128,.45)'], [1, 'rgba(220,180,120,0)']]);
  function makePuffs(N = 36) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), a = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(a, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: puffTex }, uSize: { value: o.puffSize ?? 260 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute float alpha; varying float vA; uniform float uSize; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = uSize / -mv.z * (0.5 + alpha); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ vec4 c = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(c.rgb, c.a * vA); if (gl_FragColor.a < 0.01) discard; }'
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
    // src(tt) → vị trí chân tại thời điểm tt (hoặc null nếu chưa leo)
    return { pts, update(t, src, rate = 14, life = 1.1) {
      for (let i = 0; i < N; i++) {
        const k = Math.floor(t * rate) - i, t0 = k / rate, age = t - t0;
        const P = age >= 0 && age < life ? src(t0) : null;
        if (!P) { a[i] = 0; p[3 * i + 1] = -999; continue; }
        const h1 = Math.sin(k * 12.9898) * 43758.5453, r1 = h1 - Math.floor(h1), h2 = Math.sin(k * 78.233) * 12345.678, r2 = h2 - Math.floor(h2);
        p[3 * i] = P.x + (r1 - .5) * 2.4 * (1 + age); p[3 * i + 1] = P.y + .3 + age * 1.6 - age * age * .9; p[3 * i + 2] = P.z + (r2 - .5) * 2.4 * (1 + age);
        a[i] = .8 * (1 - age / life) * Math.min(1, age * 8);
      }
      g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
    } };
  }

  // các phần tự ẩn khi trải phẳng
  function setFlatFade(k) {
    const a = 1 - Math.min(1, k * 3);
    skirt.visible = trail.visible = a > .01; skirtMat.opacity = a; trailMat.opacity = a;
  }

  function setSun(v) { SUN.set(v[0], v[1], v[2]).normalize(); sun.position.copy(SUN).multiplyScalar(260); }
  return { scene, sun, hemi, fill, sky, ground, mountain, mountMat, mountBack, backMat, skirt, trail, far, motes, SUN, makePuffs, setUnroll, setFlatFade, setSun, sandMat, get k() { return kNow; } };
}

/* =====================================================================
   RỪNG QUANH BÃI CÁT (trang mô phỏng): thông, vân sam, cây lá rộng, bụi,
   cỏ ven bìa rừng, rừng xa tới chân trời và ba đàn chim (cò trắng bay
   theo hình chữ V, diều hâu lượn vòng trên đỉnh núi, chim sẻ bay lượn).
   Cây đứng chắn giữa camera và núi tự tan đi (dither) nên không che bài toán.
   Gọi addForest(world, …) sau createWorld; mỗi khung gọi forest.update(t, camera, k).
   ===================================================================== */
const FOREST_NOISE = `
float fhash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(fhash(i), fhash(i + vec2(1.0, 0.0)), u.x), mix(fhash(i + vec2(0.0, 1.0)), fhash(i + vec2(1.0, 1.0)), u.x), u.y); }`;
// cây đung đưa theo gió: lệch tỉ lệ với bình phương độ cao (gốc đứng yên)
const SWAY_PARS = 'uniform float uTime, uSway, uSwayY0;';
const SWAY_VERT = `
#ifdef USE_INSTANCING
  vec2 swP = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
#else
  vec2 swP = vec2(0.0);
#endif
  float swH = max(0.0, transformed.y - uSwayY0), swA = swH * swH * uSway, swT = uTime * 1.15 + swP.x * .071 + swP.y * .053;
  transformed.x += swA * (sin(swT) + .35 * sin(swT * 2.3 + 1.7));
  transformed.z += swA * .6 * cos(swT * .83 + .4);`;
// tan dần theo dither (nhiễu gradient đan xen): không cần trong suốt, không lỗi thứ tự vẽ
const FADE_FRAG = 'void main() {\n  if (vFade < .996) { float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dn > vFade) discard; }';
// cánh chim: hai đoạn (trong, ngoài) gập quanh vai và khuỷu; thân nhấp nhô ngược nhịp
const BIRD_VERT = `
  float bPh = uTime * aBird.x * 6.2832 + aBird.y;
  float bAmp = mix(.07, aBird2.z, smoothstep(aBird2.x, aBird2.y, sin(uTime * aBird.z + aBird.w)));
  float bTh = bAmp * sin(bPh), bAx = abs(transformed.x), bSx = sign(transformed.x);
  if (bAx > .081 && transformed.z > -.3) {
    if (bAx <= .55) { float l = bAx - .08; transformed.x = bSx * (.08 + l * cos(bTh)); transformed.y += l * sin(bTh); }
    else { float l = bAx - .55, t2 = bTh * 1.45; vec2 e = vec2(.08 + .47 * cos(bTh), .47 * sin(bTh)); transformed.x = bSx * (e.x + l * cos(t2)); transformed.y += e.y + l * sin(t2); }
  }
  transformed.y -= .05 * bAmp * sin(bPh);`;

// độ lệch giả ngẫu nhiên theo VỊ TRÍ đỉnh: các đỉnh trùng nhau lệch như nhau nên khối không bị hở
function hash3(x, y, z, s) {
  const r = mulberry((Math.round(x * 997) * 73856093) ^ (Math.round(y * 991) * 19349663) ^ (Math.round(z * 983) * 83492791) ^ (s * 2654435761));
  return [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
}
function jitterGeo(g, amt, seed) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = hash3(x, y, z, seed); p.setXYZ(i, x + h[0] * amt, y + h[1] * amt * .6, z + h[2] * amt); }
  return g;
}
// gộp các khối thành một lưới low-poly: mặt phẳng (flat), màu theo từng tam giác, mặt hướng lên sáng hơn
function bakeParts(parts) {
  const P = [], N = [], C = [], col = new THREE.Color();
  for (const q of parts) {
    let g = q.geo; if (g.index) g = g.toNonIndexed(); g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array, r = mulberry(q.seed ?? 1);
    for (let i = 0; i < p.length; i += 9) {
      const ny = (n[i + 1] + n[i + 4] + n[i + 7]) / 3;
      col.copy(q.color).multiplyScalar((1 + (r() - .5) * 2 * (q.vary ?? .1)) * (1 + (q.top ?? 0) * ny));
      for (let k = 0; k < 9; k += 3) { P.push(p[i + k], p[i + k + 1], p[i + k + 2]); N.push(n[i + k], n[i + k + 1], n[i + k + 2]); C.push(col.r, col.g, col.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}
const COLR = h => new THREE.Color(h);
const BARK = 0x5b3f2c;
// thông (tall = false) và vân sam (tall = true): các tầng nón xếp chồng
function pineTree(seed, tall) {
  const r = mulberry(seed), parts = [];
  const th = tall ? 4.4 : 3.8, tg = new THREE.CylinderGeometry(tall ? .22 : .28, tall ? .36 : .44, th, 6, 1, true); tg.translate(0, th / 2, 0);
  parts.push({ geo: tg, color: COLR(BARK), vary: .08, seed });
  const tiers = tall ? [[2.9, 5.0, 2.4], [2.55, 4.6, 5.0], [2.15, 4.2, 7.5], [1.75, 3.8, 9.8], [1.3, 3.4, 11.9], [.8, 3.0, 13.8]]
    : [[3.7, 5.4, 2.6], [3.0, 4.8, 5.1], [2.25, 4.2, 7.4], [1.45, 3.6, 9.5]];
  const cols = tall ? [0x1f3d30, 0x224333, 0x264936, 0x2a4f39, 0x2e543c, 0x33593f] : [0x2a5034, 0x2e5838, 0x335f3c, 0x396641];
  tiers.forEach(([rad, h, y0], i) => {
    const cg = new THREE.ConeGeometry(rad, h, tall ? 7 : 8, 1);
    cg.rotateY(r() * PI); cg.translate((r() - .5) * .35, y0 + h / 2, (r() - .5) * .35);
    jitterGeo(cg, rad * .1, seed * 7 + i);
    parts.push({ geo: cg, color: COLR(cols[i]), vary: .1, top: .28, seed: seed * 13 + i });
  });
  return { geo: bakeParts(parts), H: tall ? 16.8 : 13.1, R: tall ? 2.9 : 3.7 };
}
// cây lá rộng: thân, hai chạc, tán gồm vài khối cầu méo
function leafTree(seed, detail) {
  const r = mulberry(seed), parts = [];
  const tg = new THREE.CylinderGeometry(.3, .52, 5.4, 6); tg.translate(0, 2.7, 0);
  parts.push({ geo: tg, color: COLR(0x5e4430), vary: .08, seed });
  for (let b = 0; b < 2; b++) {
    const bg = new THREE.CylinderGeometry(.13, .22, 2.7, 5); bg.translate(0, 1.35, 0); bg.rotateZ((b ? 1 : -1) * (.55 + r() * .3)); bg.rotateY(r() * PI); bg.translate(0, 4.0, 0);
    parts.push({ geo: bg, color: COLR(0x5e4430), vary: .08, seed: seed + b });
  }
  const blobs = [[0, 8.3, 0, 3.3], [2.0, 7.1, .7, 2.5], [-1.8, 7.3, -.9, 2.6], [.3, 9.9, -.4, 2.3], [-.7, 6.7, 1.7, 2.1]];
  const cols = [0x44722f, 0x4e7c35, 0x57853a, 0x5f8d3a, 0x487632];
  blobs.forEach(([x, y, z, rad], i) => {
    const ig = new THREE.IcosahedronGeometry(rad * (.9 + r() * .22), detail);
    jitterGeo(ig, rad * .17, seed * 11 + i); ig.rotateY(r() * PI); ig.translate(x, y, z);
    parts.push({ geo: ig, color: COLR(cols[i]), vary: .12, top: .32, seed: seed * 17 + i });
  });
  return { geo: bakeParts(parts), H: 12.0, R: 4.4 };
}
function bushGeo(seed, detail) {
  const parts = [];
  [[0, .95, 0, 1.25], [.95, .72, .35, .95], [-.85, .68, -.4, .9], [.15, 1.35, -.65, .8]].forEach(([x, y, z, rad], i) => {
    const ig = new THREE.IcosahedronGeometry(rad, detail); jitterGeo(ig, rad * .18, seed * 5 + i); ig.translate(x, y, z);
    parts.push({ geo: ig, color: COLR([0x45702e, 0x507a34, 0x3e692b, 0x5a8238][i]), vary: .12, top: .32, seed: seed * 3 + i });
  });
  return { geo: bakeParts(parts), H: 2.3, R: 1.9 };
}
// cây xa: một chóp nón + gốc (rẻ, vẽ hàng nghìn cây)
function farTree() {
  const tg = new THREE.CylinderGeometry(.3, .45, 2.4, 5, 1, true); tg.translate(0, 1.2, 0);
  const cg = new THREE.ConeGeometry(3.4, 12.5, 6, 1, true); cg.translate(0, 1.6 + 6.25, 0);
  return { geo: bakeParts([{ geo: tg, color: COLR(0x4a3628) }, { geo: cg, color: COLR(0x2a4a35), vary: .1, top: .22 }]), H: 14.1, R: 3.4 };
}
// khóm cỏ: 5 lá mảnh, gốc sẫm ngọn vàng; pháp tuyến hướng lên để sáng như mặt đất
function tuftGeo(seed) {
  const r = mulberry(seed), P = [], C = [], base = COLR(0x4b6a2a), tip = COLR(0xa8a64c);
  for (let b = 0; b < 5; b++) {
    const a = b / 5 * 2 * PI + r() * .8, lean = .15 + r() * .35, h = .5 + r() * .55, w = .07 + r() * .05;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w;
    P.push(-px, 0, -pz, px, 0, pz, dx * lean, h, dz * lean);
    C.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
// chim: thân hình thoi, đuôi, hai cánh (đoạn trong từ vai 0,08 tới khuỷu 0,55, đoạn ngoài nhọn tới 1,1); đầu hướng +z
function birdGeo() {
  const N = [0, 0, .55], T = [0, 0, -.45], U = [0, .075, .02], D = [0, -.06, .04], Lb = [-.07, 0, .02], Rb = [.07, 0, .02];
  const tri = [N, U, Rb, N, Rb, D, N, D, Lb, N, Lb, U, T, Rb, U, T, D, Rb, T, Lb, D, T, U, Lb, [0, 0, -.4], [-.17, 0, -.74], [.17, 0, -.74]];
  for (const s of [1, -1]) {
    const Wf = [.08 * s, 0, .17], Wb = [.08 * s, 0, -.13], Ef = [.55 * s, 0, .15], Eb = [.55 * s, 0, -.17], Tp = [1.1 * s, 0, -.06];
    tri.push(Wf, Ef, Eb, Wf, Eb, Wb, Ef, Tp, Eb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  g.computeVertexNormals();
  return g;
}

export function addForest(world, o = {}) {
  const T0 = performance.now();
  const { scene, ground } = world;
  const hi = o.hi ?? true, motion = o.motion ?? true, shadow = o.shadow ?? hi;
  const rnd = mulberry(o.seed ?? 2020);
  const group = new THREE.Group(); group.name = 'rung'; scene.add(group);
  const uTime = { value: 0 };

  /* ---------- mặt đất: đất nện trong bãi, cỏ xanh từ bìa rừng trở ra ---------- */
  {
    const gm = ground.material;
    gm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;' + FOREST_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float rr = length(vGW.xz), n1 = fnoise(vGW.xz * .045), n2 = fnoise(vGW.xz * .19 + 17.0), n3 = fnoise(vGW.xz * .9 + 3.0);
          float gm = smoothstep(46.0, 68.0, rr + (n1 - .5) * 24.0);
          vec3 grass = diffuseColor.rgb * mix(vec3(.42, 1.22, .34), vec3(.66, 1.30, .40), n2) * (.86 + .28 * n3);
          grass *= mix(1.04, .78, smoothstep(85.0, 190.0, rr));          // nền rừng sẫm hơn dưới tán cây
          diffuseColor.rgb = mix(diffuseColor.rgb, grass, gm);
        }`);
    };
    gm.customProgramCacheKey = () => 'nen-rung';
    gm.needsUpdate = true;
  }

  /* ---------- vật liệu ---------- */
  // Cây đứng yên (không tan) vẽ bằng vật liệu KHÔNG có discard: GPU được loại sớm điểm ảnh bị che (early-z / HSR),
  // rừng dày nhìn xiên chồng nhiều lớp nên đỡ rất nhiều. Cây đang tan chuyển sang một lưới nhỏ riêng (vật liệu có dither).
  const U = { uTime, uSway: { value: .0011 }, uSwayY0: { value: 2.5 } };
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 });
  treeMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY_PARS + '\nattribute float aFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY_VERT + '\n  if (aFade < .996) transformed = vec3(0.0);');   // cây đang tan: dồn về một điểm, lưới tan vẽ thay
  };
  treeMat.customProgramCacheKey = () => 'cay-rung';
  const fadeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 });
  fadeMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY_PARS + '\nattribute float aFade; varying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;' + SWAY_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('void main() {', FADE_FRAG);
  };
  fadeMat.customProgramCacheKey = () => 'cay-rung-tan';
  // bóng cây vẽ bằng vật liệu độ sâu mặc định (không đung đưa): bóng đứng yên nên trang không phải vẽ lại bản đồ bóng mỗi khung

  /* ---------- rải cây: bìa rừng gồ ghề, cụm dày cụm thưa, cây không chồng gốc ---------- */
  const rEdge = th => 72 + 6 * Math.sin(3 * th + 1) + 4 * Math.sin(5 * th + 2.2) + 2.5 * Math.sin(9 * th + .5);
  const dens = tileNoise(10, mulberry(31)), dAt = (x, z) => dens(x / 900 + .5, z / 900 + .5);
  const grid = (cell) => {
    const m = new Map(), key = (i, j) => i * 100003 + j;
    return {
      ok(x, z, rad) {
        const i = Math.floor(x / cell), j = Math.floor(z / cell);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
          const L = m.get(key(i + a, j + b)); if (!L) continue;
          for (const q of L) { const dx = q[0] - x, dz = q[1] - z, rr = q[2] + rad; if (dx * dx + dz * dz < rr * rr) return false; }
        }
        return true;
      },
      add(x, z, rad) { const k = key(Math.floor(x / cell), Math.floor(z / cell)); let L = m.get(k); if (!L) m.set(k, L = []); L.push([x, z, rad]); }
    };
  };
  const ring = (r0, r1) => { const r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)), th = rnd() * 2 * PI; return [r * Math.cos(th), r * Math.sin(th), r, th]; };
  const sst = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

  const detail = o.detail ?? (hi ? 1 : 0);
  const KINDS = {
    pine0: pineTree(3, false), pine1: pineTree(8, false), spruce: pineTree(5, true),
    leaf0: leafTree(4, detail), leaf1: leafTree(9, detail), bush: bushGeo(6, detail), far: farTree()
  };
  const SP = { pine: 2.5, spruce: 2.1, leaf: 3.1 };                 // bán kính giữ khoảng cách gốc (tán được phép chạm nhau)
  const lists = Object.fromEntries(Object.keys(KINDS).map(k => [k, []]));
  const g1 = grid(6);
  const NEAR = hi ? 1300 : 460, RN = hi ? 250 : 210;
  for (let placed = 0, tries = 0; placed < NEAR && tries < NEAR * 60; tries++) {
    const [x, z, r, th] = ring(56, RN), re = rEdge(th);
    if (r < re) continue;
    if (rnd() > .22 + .95 * dAt(x, z) + .35 * (1 - sst(re, re + 30, r))) continue;   // dày ở sát bìa và theo cụm
    const edge = 1 - sst(re, re + 70, r), pick = rnd();
    const type = pick < .22 + .3 * edge ? 'leaf' : pick < .84 - .12 * edge ? 'pine' : 'spruce';
    const s = type === 'spruce' ? .8 + rnd() * .5 : .72 + rnd() * .62 - .12 * edge;
    if (!g1.ok(x, z, SP[type] * s)) continue;
    g1.add(x, z, SP[type] * s);
    const kind = type === 'spruce' ? 'spruce' : type + (rnd() < .5 ? 0 : 1);
    lists[kind].push([x, z, s, rnd() * 2 * PI, (rnd() - .5) * .07, (rnd() - .5) * .07]); placed++;
  }
  for (let placed = 0, tries = 0, NB = hi ? 260 : 90; placed < NB && tries < NB * 60; tries++) {
    const [x, z, r, th] = ring(56, 150), re = rEdge(th);
    if (r < re - 5 || rnd() > 1 - sst(re, re + 60, r) * .8) continue;
    const s = .7 + rnd() * .7;
    if (!g1.ok(x, z, 1.1 * s)) continue;
    g1.add(x, z, 1.1 * s); lists.bush.push([x, z, s, rnd() * 2 * PI, 0, 0]); placed++;
  }
  const g2 = grid(12);
  for (let placed = 0, tries = 0, NF = hi ? 3200 : 1100; placed < NF && tries < NF * 40; tries++) {
    const [x, z] = ring(RN - 8, 1020);
    if (rnd() > .12 + 1.05 * dAt(x * 1.4, z * 1.4)) continue;
    const s = .95 + rnd() * .95;
    if (!g2.ok(x, z, 3.3 * s)) continue;
    g2.add(x, z, 3.3 * s); lists.far.push([x, z, s, rnd() * 2 * PI, (rnd() - .5) * .05, (rnd() - .5) * .05]); placed++;
  }

  /* ---------- tạo InstancedMesh cho từng loại cây ---------- */
  // Chỉ cây gần bãi (r < SR) đổ bóng: bóng cây sâu trong rừng chỉ rơi lên tán cây khác, gần như không thấy, mà lượt vẽ
  // bản đồ bóng thì tốn ngang lượt vẽ chính. Cây sâu hơn sẫm đi một chút để rừng vẫn đều màu như khi có bóng.
  // Cây sâu và rừng xa chia thành 8 múi quanh núi, mỗi múi một lưới có mặt cầu bao: múi nằm sau lưng / ngoài khung
  // máy quay bị bỏ qua cả cụm (thường chỉ 2–4 múi lọt khung), GPU đỡ hơn nửa số đỉnh phải tính.
  // Mỗi nhóm có hai lưới: cây đứng yên (mesh) và cây đang tan (fm, chỉ chứa những cây đang mờ dần).
  const SR = o.shadowR ?? 125, SECT = 8;
  const bySector = arr => { const B = Array.from({ length: SECT }, () => []); for (const t of arr) B[Math.floor((Math.atan2(t.z, t.x) / (2 * PI) + .5) * SECT) % SECT].push(t); return B; };
  const SETS = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const dyn = a => a.setUsage(THREE.DynamicDrawUsage);
  for (const [kind, list] of Object.entries(lists)) {
    if (!list.length) continue;
    const def = KINDS[kind];
    // màu từng cây: đậm nhạt khác nhau; vài cây lá rộng ngả vàng cam như cuối thu (giữ đúng thứ tự gọi rnd như bản cũ)
    const items = list.map(([x, z, s, rot, tx, tz]) => {
      const b = .82 + rnd() * .36; let r, g, bl;
      if (kind.startsWith('leaf') && rnd() < .1) { r = 1.55 * b; g = 1.02 * b; bl = .55 * b; }
      else if (kind === 'far') { r = b * (.92 + rnd() * .1); g = b; bl = b * (.95 + rnd() * .15); }
      else { r = b * (.94 + rnd() * .14); g = b; bl = b * (.9 + rnd() * .16); }
      return { x, z, s, rot, tx, tz, r, g, bl, d: Math.hypot(x, z) };
    });
    // [cây, đổ bóng?, cắt theo khung nhìn?] — cây gần cần đủ cả cụm cho bản đồ bóng nên để một lưới
    const near = kind === 'far' ? [] : [[items.filter(t => t.d < SR), true, false]];
    const parts = near.concat(bySector(kind === 'far' ? items : items.filter(t => t.d >= SR)).map(a => [a, false, true]));
    for (const [arr, cast, cull] of parts) {
      const n = arr.length; if (!n) continue;
      const geoOf = fa => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, def.geo.attributes[k]); g.setAttribute('aFade', fa); return g; };
      const F = new Float32Array(n).fill(1), attr = dyn(new THREE.InstancedBufferAttribute(F, 1));
      const fF = new Float32Array(n), fAttr = dyn(new THREE.InstancedBufferAttribute(fF, 1));
      const mesh = new THREE.InstancedMesh(geoOf(attr), treeMat, n), fm = new THREE.InstancedMesh(geoOf(fAttr), fadeMat, n);
      const X = new Float32Array(n), Z = new Float32Array(n), H = new Float32Array(n), R = new Float32Array(n);
      arr.forEach((t, i) => {
        _e.set(t.tx, t.rot, t.tz); _q.setFromEuler(_e); _m.compose(_v.set(t.x, -.05, t.z), _q, _s.setScalar(t.s)); mesh.setMatrixAt(i, _m);
        const dk = kind === 'far' ? 1 : 1 - .16 * sst(SR - 15, SR + 45, t.d);
        mesh.setColorAt(i, _c.setRGB(t.r * dk, t.g * dk, t.bl * dk));
        X[i] = t.x; Z[i] = t.z; H[i] = def.H * t.s; R[i] = def.R * t.s;
      });
      fm.setColorAt(0, _c.setRGB(1, 1, 1)); dyn(fm.instanceMatrix); dyn(fm.instanceColor);
      fm.count = 0; fm.visible = false;
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      for (const m of [mesh, fm]) { m.frustumCulled = false; m.receiveShadow = shadow && kind !== 'far'; group.add(m); }
      mesh.castShadow = shadow && cast;
      if (cull) { mesh.frustumCulled = true; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1.5; }   // + biên cho tán đung đưa
      SETS.push({ kind, cast, mesh, fm, attr, F, fAttr, fF, X, Z, H, R, n, cnt: n });
    }
  }
  // chép những cây đang tan (0 < độ hiện < 1) sang lưới tan; cây đứng yên tự ẩn trong lưới chính (xem treeMat)
  function syncFade(S) {
    const { F, fF, fm, cnt } = S, M = S.mesh.instanceMatrix.array, C = S.mesh.instanceColor.array, fM = fm.instanceMatrix.array, fC = fm.instanceColor.array;
    let m = 0;
    for (let i = 0; i < cnt; i++) {
      const f = F[i]; if (f >= .996 || f <= .004) continue;
      for (let j = 0; j < 16; j++) fM[16 * m + j] = M[16 * i + j];
      fC[3 * m] = C[3 * i]; fC[3 * m + 1] = C[3 * i + 1]; fC[3 * m + 2] = C[3 * i + 2];
      fF[m++] = f;
    }
    fm.count = m; fm.visible = m > 0;
    if (m) for (const [a, k] of [[fm.instanceMatrix, 16], [fm.instanceColor, 3], [S.fAttr, 1]]) { if (a.addUpdateRange) a.addUpdateRange(0, m * k); a.needsUpdate = true; }
  }

  /* ---------- cỏ ven bìa rừng (chỉ máy mạnh) ---------- */
  let tuftMesh = null;
  if (hi) {
    const UG = { uTime, uSway: { value: .13 }, uSwayY0: { value: 0 } };
    const gMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    gMat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, UG);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY_VERT);
    };
    gMat.customProgramCacheKey = () => 'co-rung';
    const tufts = [];
    for (let tries = 0; tufts.length < 1500 && tries < 30000; tries++) {
      const [x, z, r, th] = ring(54, 135), re = rEdge(th);
      if (rnd() > .25 + .75 * (1 - Math.abs(r - re) / 45)) continue;
      tufts.push([x, z, .7 + rnd() * .8, rnd() * 2 * PI]);
    }
    const tm = tuftMesh = new THREE.InstancedMesh(tuftGeo(12), gMat, tufts.length);
    tufts.forEach(([x, z, s, rot], i) => { _q.setFromAxisAngle(_v.set(0, 1, 0), rot); _m.compose(_v.set(x, 0, z), _q, _s.set(s, s * (.8 + rnd() * .5), s)); tm.setMatrixAt(i, _m); });
    tm.instanceMatrix.needsUpdate = true; tm.frustumCulled = false; tm.receiveShadow = shadow;
    group.add(tm);
  }

  /* ---------- chim ---------- */
  const birds = [];
  // cò trắng: đàn hình chữ V bay vòng lớn quanh khu rừng (đầu đàn + các con lùi dần hai bên)
  const loop = (cx, cz, ax, az, wob, y, dir, w0) => s => {
    const a = dir * s + w0;
    return [cx + ax * Math.sin(a), y + 4 * Math.sin(2 * a + .6), cz + az * Math.cos(a) + wob * Math.sin(2 * a)];
  };
  // gap: khoảng lùi giữa hai hàng (theo tham số vòng bay), lat: khoảng cách ngang giữa hai con cạnh nhau
  const flock = (path, n, speed, kind, scale, lat, gap) => {
    for (let j = 0; j < n; j++) {
      const rank = Math.ceil(j / 2), side = j === 0 ? 0 : (j % 2 ? 1 : -1);
      birds.push({ kind, scale, path, speed, rank, side, lat, gap, ph: rnd() * 6.28 });
    }
  };
  // đàn gần bay vòng ngay sau núi (nhìn từ góc 3D chuẩn thấy cò trắng nổi trên nền rừng), đàn xa vòng rộng ngược chiều
  flock(loop(-20, -120, 200, 80, 25, 34, 1, 0), hi ? 7 : 5, .07, 'co', 2.0, 4.6, 4.8 / 152);
  if (hi) flock(loop(40, -40, 430, 330, 60, 52, -1, 2.2), 5, .036, 'co', 2.0, 5.0, 5.2 / 380);
  // diều hâu: lượn vòng chậm quanh đỉnh núi, thỉnh thoảng mới vỗ cánh
  for (let j = 0, nk = hi ? 3 : 2; j < nk; j++) birds.push({ kind: 'dieu', scale: 2.2, R: [46, 60, 38][j], h: [46, 51, 56][j], w: [.19, -.15, .23][j], ph: j * 2.1 });
  // chim sẻ: một đàn nhỏ bay lượn trên bìa rừng phía sau, bên phải núi (không bị bảng chú giải che), vỗ cánh nhanh
  for (let j = 0, ns = hi ? 16 : 9; j < ns; j++) birds.push({ kind: 'se', scale: .8, A: 6 + rnd() * 7, B: 1.5 + rnd() * 2.5, w: .7 + rnd() * .45, p: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28] });

  const NBd = birds.length, bGeo = birdGeo();
  const aB = new Float32Array(NBd * 4), aB2 = new Float32Array(NBd * 3);
  birds.forEach((b, i) => {
    // [số lần vỗ / giây, pha, tốc độ chuyển vỗ ↔ liệng, pha], [ngưỡng liệng → vỗ, biên độ vỗ]
    const P = b.kind === 'co' ? [2.3 + rnd() * .4, rnd() * 6.28, .35, rnd() * 6.28, -.7, -.3, .8]
      : b.kind === 'dieu' ? [2.6, rnd() * 6.28, .23, rnd() * 6.28, .72, .9, .72]
        : [8.5 + rnd() * 2, rnd() * 6.28, 1.1, rnd() * 6.28, -.85, -.55, .95];
    aB.set(P.slice(0, 4), i * 4); aB2.set(P.slice(4), i * 3);
  });
  bGeo.setAttribute('aBird', new THREE.InstancedBufferAttribute(aB, 4));
  bGeo.setAttribute('aBird2', new THREE.InstancedBufferAttribute(aB2, 3));
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0, side: THREE.DoubleSide });
  bMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute vec4 aBird; attribute vec3 aBird2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + BIRD_VERT);
  };
  bMat.customProgramCacheKey = () => 'chim-rung';
  const bMesh = new THREE.InstancedMesh(bGeo, bMat, NBd);
  birds.forEach((b, i) => bMesh.setColorAt(i, _c.set(b.kind === 'co' ? 0xf4efe6 : b.kind === 'dieu' ? 0x3d2f27 : 0x2e2925)));
  bMesh.instanceColor.needsUpdate = true; bMesh.frustumCulled = false;
  bMesh.visible = motion;                                 // giảm chuyển động: không có chim bay
  group.add(bMesh);

  let kFlat = 0;
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), Vx = new THREE.Vector3(), Vy = new THREE.Vector3(), Vz = new THREE.Vector3(), Ac = new THREE.Vector3();
  function birdPos(b, t, out) {
    if (b.kind === 'co') {
      const s = t * b.speed - b.rank * b.gap, p = b.path(s), q = b.path(s + .002);
      const fx = q[0] - p[0], fz = q[2] - p[2], fl = Math.hypot(fx, fz) || 1;
      const off = b.side * b.rank * b.lat + .6 * Math.sin(t * .7 + b.ph);
      return out.set(p[0] + fz / fl * off, p[1] + b.rank * .25 + .4 * Math.sin(t * .9 + b.ph), p[2] - fx / fl * off);
    }
    if (b.kind === 'dieu') {
      // núi trải phẳng (k → 1) thì không còn đỉnh để lượn quanh: diều hâu nới vòng ra ngoài bìa rừng, khỏi bay ngang hình quạt
      const a = b.w * t + b.ph, cx = -8 + 12 * Math.sin(t * .03), cz = -18 + 10 * Math.cos(t * .025), R = b.R + 125 * kFlat * kFlat * (3 - 2 * kFlat);
      return out.set(cx + R * Math.cos(a), b.h + 3 * Math.sin(t * .21 + b.ph), cz + R * Math.sin(a));
    }
    const cx = 62 + 14 * Math.sin(t * .05), cy = 30 + 3 * Math.sin(t * .13), cz = -58 + 12 * Math.cos(t * .04);
    return out.set(cx + b.A * Math.sin(b.w * t + b.p[0]), cy + b.B * Math.sin(1.3 * b.w * t + b.p[1]), cz + b.A * Math.cos(.9 * b.w * t + b.p[2]));
  }
  function updateBirds(t) {
    const h = .05;
    birds.forEach((b, i) => {
      birdPos(b, t - h, P0); birdPos(b, t, P1); birdPos(b, t + h, P2);
      Vz.subVectors(P2, P0); if (Vz.lengthSq() < 1e-8) Vz.set(0, 0, 1); Vz.normalize();
      Ac.copy(P2).add(P0).addScaledVector(P1, -2).divideScalar(h * h);    // gia tốc → nghiêng cánh vào phía tâm vòng lượn
      Vy.set(0, 9.8, 0).add(Ac.multiplyScalar(.6)); Vx.crossVectors(Vy, Vz).normalize(); Vy.crossVectors(Vz, Vx);
      _m.makeBasis(Vx, Vy, Vz).scale(_s.setScalar(b.scale)).setPosition(P1);
      bMesh.setMatrixAt(i, _m);
    });
    bMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- cây chắn tầm nhìn tới núi thì tan đi ---------- */
  let lastT = null;
  // trạng thái máy quay (vị trí + độ trải phẳng k) cho phép thử "cây có chắn không"
  function camState(x, y, z, k) {
    const D = Math.hypot(x, z), focus = 36 + 20 * Math.min(1, k * 1.5);
    return { x, y, z, D, ux: D > 1 ? -x / D : 0, uz: D > 1 ? -z / D : 0, focus, nearEdge: Math.max(1, D - focus * .8) };
  }
  // 1 = cây được hiện, 0 = cây đứng chắn giữa máy quay và bãi cát (hoặc sát máy quay) nên phải tan
  function shows(c, x, z, h, r) {
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz < (r + 9) * (r + 9) && c.y < h + 10) return 0;                  // sát camera
    if (c.D > 1) {
      const al = dx * c.ux + dz * c.uz;                                                    // khoảng cách dọc hướng nhìn về tâm núi
      if (al > -r && al < c.D) {
        const t = Math.max(0, al) / c.D;
        if (Math.abs(dx * c.uz - dz * c.ux) < c.focus * t + r + 2) {                      // nằm trong "phễu" từ camera tới bãi cát
          const ray = c.y * (1 - Math.min(1, Math.max(0, al) / c.nearEdge));               // độ cao tia nhìn xuống chân núi tại đó
          if (h > ray - 1.5) return 0;
        }
      }
    }
    return 1;
  }
  // trang web: đuổi dần theo trạng thái hiện tại (mượt theo thời gian thực);
  // máy quay đứng yên và không còn cây nào đang tan dở thì khỏi duyệt lại hàng nghìn cây
  const lastC = { x: NaN, y: 0, z: 0, k: 0 }; let settling = true;
  function updateFade(cam, k, dt) {
    const p = cam.position;
    if (!settling && Math.abs(p.x - lastC.x) < 1e-3 && Math.abs(p.y - lastC.y) < 1e-3 && Math.abs(p.z - lastC.z) < 1e-3 && Math.abs(k - lastC.k) < 1e-4) return;
    lastC.x = p.x; lastC.y = p.y; lastC.z = p.z; lastC.k = k; settling = false;
    const c = camState(p.x, p.y, p.z, k);
    const a = dt > 0 ? 1 - Math.exp(-dt * 8) : 1;
    for (const S of SETS) {
      const { X, Z, H, R, F, cnt } = S; let ch = false;
      for (let i = 0; i < cnt; i++) {
        const tg = shows(c, X[i], Z[i], H[i], R[i]), f = F[i];
        if (f !== tg) { let nf = f + (tg - f) * a; if (Math.abs(nf - tg) < .01) nf = tg; else settling = true; F[i] = nf; ch = true; }
      }
      if (ch) { S.attr.needsUpdate = true; syncFade(S); }
    }
  }
  // video: không nhớ khung trước (các đoạn dựng song song); nhìn cả đường máy quay quanh t:
  // cây tan dần TRƯỚC lúc bắt đầu chắn và chỉ hiện lại SAU khi hết chắn (min của trung bình quá khứ / tương lai)
  function fadeWindow(states) {
    const N = (states.length - 1) >> 1;
    for (const S of SETS) {
      const { X, Z, H, R, F, cnt } = S; let ch = false;
      for (let i = 0; i < cnt; i++) {
        let past = 0, fut = 0;
        for (let j = 0; j <= 2 * N; j++) {
          const v = shows(states[j], X[i], Z[i], H[i], R[i]);
          if (j <= N) past += v; if (j >= N) fut += v;
        }
        const m = Math.min(past, fut) / (N + 1), f = m * m * (3 - 2 * m);
        if (F[i] !== f) { F[i] = f; ch = true; }
      }
      if (ch) { S.attr.needsUpdate = true; syncFade(S); }
    }
  }

  return {
    group, birds: bMesh, sets: SETS, ms: Math.round(performance.now() - T0),
    count: { cay: SETS.reduce((n, S) => n + S.n, 0), chim: NBd },
    // giảm mật độ cây (máy yếu): giữ f phần cây đầu mỗi nhóm — cây đã rải ngẫu nhiên nên rừng thưa đều; f < 0,8 thì bỏ cỏ
    setDetail(f) {
      f = Math.min(1, Math.max(.1, f));
      for (const S of SETS) { S.cnt = Math.max(1, Math.round(S.n * f)); S.mesh.count = S.cnt; syncFade(S); }
      if (tuftMesh) tuftMesh.visible = f >= .8;
      settling = true;
    },
    // camAt (tuỳ chọn, cho video): s → [x, y, z, k] của máy quay ở giây s; có nó thì độ tan của cây
    // chỉ phụ thuộc t (cửa sổ ±win giây quanh t), dựng khung nào trước cũng ra y hệt
    update(t, cam, k = 0, camAt = null, win = .4) {
      const dt = lastT == null ? 0 : Math.min(.1, Math.max(0, t - lastT)); lastT = t;
      uTime.value = motion ? t : 0;
      if (camAt) {
        const N = Math.max(1, Math.round(win * 30)), st = [];
        for (let j = -N; j <= N; j++) st.push(camState(...camAt(t + j * win / N)));
        fadeWindow(st);
      } else if (cam) updateFade(cam, k, dt);
      kFlat = Math.min(1, Math.max(0, k));
      if (motion) updateBirds(t);
    }
  };
}

/* ---------- camera theo cầu (tâm, phương vị, độ ngẩng, khoảng cách) ---------- */
export function camSph(camera, ty, az, el, d, tx = 0, tz = 0) {
  camera.position.set(tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az));
  camera.up.set(0, 1, 0); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld();
}
