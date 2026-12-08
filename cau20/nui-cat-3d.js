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
  return (u, v) => {
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => g[((j % n + n) % n) * n + ((i % n + n) % n)];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function heightToTextures(size, Hf, colorAt, strength, aniso) {
  const cc = canvasOf(size, size), nc = canvasOf(size, size);
  const ci = cc.getContext('2d').createImageData(size, size), ni = nc.getContext('2d').createImageData(size, size);
  const at = (x, y) => Hf[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, h = at(x, y);
    const [r, g, b] = colorAt(h, x, y);
    ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = b; ci.data[i + 3] = 255;
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    ni.data[i] = (-dx / l * .5 + .5) * 255; ni.data[i + 1] = (dy / l * .5 + .5) * 255; ni.data[i + 2] = (1 / l * .5 + .5) * 255; ni.data[i + 3] = 255;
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
  return heightToTextures(size, Hf, (h, x, y) => {
    const g = Gr[y * size + x], k = Math.min(1, Math.max(0, h));
    let r = 196 + 40 * k + 14 * g, gg = 150 + 34 * k + 11 * g, b = 98 + 26 * k + 9 * g;
    if (g > .44) { r += 26; gg += 22; b += 18; } else if (g < -.46) { r -= 38; gg -= 34; b -= 26; }
    return [r, gg, b];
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
  return heightToTextures(size, Hf, (h, x, y) => {
    const b = Cf[y * size + x], k = Math.min(1.4, Math.max(-.4, h));
    return [104 + 22 * b + 30 * k, 86 + 18 * b + 25 * k, 70 + 14 * b + 20 * k];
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
  const api = {
    obj: grp, mats, n: 0,
    set(pts) {                                      // pts: mảng THREE.Vector3 (≥ 2 điểm)
      if (!pts || pts.length < 2) { grp.visible = false; return api; }
      grp.visible = true;
      const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; });
      for (const l of [core, glow]) if (l) { l.geometry.dispose(); const g = new LineGeometry(); g.setPositions(a); l.geometry = g; if (o.dash) l.computeLineDistances(); }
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
    const sc = sun.shadow.camera; Object.assign(sc, { left: -95, right: 95, top: 95, bottom: -95, near: 60, far: 520 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = .35; sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight(o.fillColor ?? 0xb9c8ff, o.fillI ?? .8); fill.position.set(120, 60, 90); scene.add(fill);

  // mặt đất
  const gt = groundTextures(hi ? 1024 : 512, aniso);
  gt.map.repeat.set(110, 110); gt.nor.repeat.set(110, 110);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200), new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.nor, normalScale: new THREE.Vector2(.9, .9), roughness: .96, metalness: 0, color: 0xffffff }));
  ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  // vân cát dùng chung (bản sao đổi số lần lặp)
  const st = sandTextures(hi ? 1024 : 512, aniso);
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

/* ---------- camera theo cầu (tâm, phương vị, độ ngẩng, khoảng cách) ---------- */
export function camSph(camera, ty, az, el, d, tx = 0, tz = 0) {
  camera.position.set(tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az));
  camera.up.set(0, 1, 0); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld();
}
