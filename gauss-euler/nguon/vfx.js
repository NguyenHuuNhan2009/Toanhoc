/* =====================================================================
   GAUSS VS EULER · LỚP HIỆU ỨNG TOÁN (Three.js)
   Sáu lớp P1…P6, mỗi lớp là một cảnh 3D trên nền đen: ghép vào phim bằng chế độ hòa trộn
   Screen / Màn hình (CapCut, Premiere, ffmpeg blend=screen). Toán vẽ đúng công thức:
   P1 phân phối chuẩn · P2 mặt phẳng phức, e^{iθ} = cos θ + i sin θ · P3 hệ tọa độ, 5 khối đa diện đều,
   quả cầu trắc địa · P4 xoắn ốc Euler (tích phân Fresnel) + xoắn ốc vàng · P5 e^{iπ} + 1 = 0 · P6 va chạm.
   Mỗi cảnh có update(t) với t = giây tính từ đầu lớp: dựng lại bao nhiêu lần cũng ra y hệt.
   ===================================================================== */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const COL = {
  blue: 0x3f9dff, ice: 0xa9dcff, silver: 0xe6f1ff, deep: 0x2457ff,
  gold: 0xffbf3a, goldL: 0xffe49a, violet: 0x9d55ff, violetL: 0xcfaaff, white: 0xffffff,
};
const PI = Math.PI, TAU = 2 * PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const eOut = t => 1 - Math.pow(1 - t, 3);
export const eIn = t => t * t * t;
const lerp = (a, b, t) => a + (b - a) * t;
const pulse = (t, a, d) => { const x = (t - a) / d; return x < 0 || x > 1 ? 0 : Math.sin(PI * x); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- trình vẽ: WebGL + bloom ---------- */
let RES = new THREE.Vector2(1920, 1080);
export function makeVFX(W, H) {
  RES = new THREE.Vector2(W, H);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 1);
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, rt);
  const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  composer.addPass(rp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .85, .4, .22);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    canvas, W, H,
    draw(plate, t) {
      plate.update(t);
      rp.scene = plate.scene; rp.camera = plate.cam;
      bloom.strength = plate.bloom ?? .85; bloom.radius = plate.bloomR ?? .4; bloom.threshold = plate.bloomT ?? .22;
      composer.render();
      return canvas;
    },
  };
}

/* ---------- vật liệu cơ bản ---------- */
const flat = pts => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }); return a; };
function lmat(color, width, opacity, vc = false) {
  const m = new LineMaterial({ color: vc ? 0xffffff : color, linewidth: width, transparent: true, opacity, vertexColors: vc,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  m.resolution.copy(RES);
  return m;
}
/** Đường sáng (dày theo điểm ảnh). colors: mảng [r,g,b] cho từng điểm (tùy chọn). */
function gline(pts, color, width = 3, opacity = 1, colors = null) {
  const g = new LineGeometry(); g.setPositions(flat(pts));
  if (colors) g.setColors(flat(colors));
  const l = new Line2(g, lmat(color, width, opacity, !!colors));
  l.frustumCulled = false; l.userData.nseg = pts.length - 1;
  return l;
}
/** Hiện phần đầu f ∈ [0,1] của đường. */
function frac(l, f) { const n = Math.round(l.userData.nseg * clamp(f)); l.geometry.instanceCount = n; l.visible = n > 0; }
/** Ghi đè điểm của đường tại chỗ (không cấp bộ đệm mới). */
function setPts(l, pts, colors) {
  const buf = l.geometry.attributes.instanceStart.data, a = buf.array;
  const n = Math.min(pts.length - 1, a.length / 6);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; a.set([p[0], p[1], p[2], q[0], q[1], q[2]], i * 6); }
  buf.needsUpdate = true;
  if (colors && l.geometry.attributes.instanceColorStart) {
    const cb = l.geometry.attributes.instanceColorStart.data, c = cb.array;
    for (let i = 0; i < n; i++) { const p = colors[i], q = colors[i + 1]; c.set([p[0], p[1], p[2], q[0], q[1], q[2]], i * 6); }
    cb.needsUpdate = true;
  }
  l.geometry.instanceCount = n; l.userData.nseg = n; l.visible = n > 0;
}
/** Khung dây của một khối (cạnh), dày theo điểm ảnh; hiện dần bằng frac(). */
function wire(geom, color, width = 2.2, opacity = 1, thr = 1) {
  const e = new THREE.EdgesGeometry(geom, thr);
  const g = new LineSegmentsGeometry().fromEdgesGeometry(e);
  const l = new LineSegments2(g, lmat(color, width, opacity));
  l.frustumCulled = false; l.userData.nseg = e.attributes.position.count / 2;
  return l;
}
let DOT = null;
function dotTex() {
  if (DOT) return DOT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.75)'); gr.addColorStop(.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  DOT = new THREE.CanvasTexture(c); DOT.colorSpace = THREE.SRGBColorSpace;
  return DOT;
}
/** Đám hạt sáng: màu từng hạt = độ sáng (hòa trộn cộng). */
function dots(n, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.PointsMaterial({ size, map: dotTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, sizeAttenuation: true });
  const p = new THREE.Points(g, m); p.frustumCulled = false;
  p.userData.n = n;
  p.userData.set = (i, x, y, z, c, a) => {
    const P = g.attributes.position.array, C = g.attributes.color.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    C[i * 3] = c.r * a; C[i * 3 + 1] = c.g * a; C[i * 3 + 2] = c.b * a;
  };
  p.userData.done = () => { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; };
  return p;
}
function flare(color, scale) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  s.scale.set(scale, scale, 1);
  return s;
}
const C3 = h => new THREE.Color(h);
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const circlePts = (r, n = 128, y = 0, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
const circleXY = (r, n = 128, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), r * Math.sin(a), 0]; });

/* ---------- ký hiệu toán: MathJax → SVG → ảnh → mặt phẳng 3D có độ dày ---------- */
const GLYPH = new Map();
const PX_EM = 220;
export async function buildGlyphs(list) {
  await window.MathJax.startup.promise;
  await Promise.all(list.map(tex => new Promise(res => {
    if (GLYPH.has(tex)) return res();
    const node = window.MathJax.tex2svg(tex, { display: false });
    const svg = node.querySelector('svg');
    if (node.querySelector('[data-mjx-error]') || node.querySelector('merror')) console.log('LỖI CÔNG THỨC', tex);
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    const wEm = vb[2] / 1000, hEm = vb[3] / 1000, ascEm = -vb[1] / 1000;
    const pad = .18;
    const w = Math.ceil((wEm + 2 * pad) * PX_EM), h = Math.ceil((hEm + 2 * pad) * PX_EM);
    svg.setAttribute('width', wEm * PX_EM); svg.setAttribute('height', hEm * PX_EM);
    svg.setAttribute('style', 'color:#ffffff'); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, pad * PX_EM, pad * PX_EM);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      GLYPH.set(tex, { tx, wEm, hEm, ascEm, pad });
      res();
    };
    img.onerror = () => { console.log('LỖI ẢNH CÔNG THỨC', tex); res(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  })));
}
export const glyphW = (tex, size) => GLYPH.get(tex).wEm * size;
/** Ký hiệu 3D: gốc tọa độ = điểm đầu đường chân chữ (baseline, mép trái). Các lớp lùi sau tạo độ dày phát sáng. */
function glyph(tex, size, color, layers = 6, depth = .05) {
  const G = GLYPH.get(tex);
  const grp = new THREE.Group();
  const w = (G.wEm + 2 * G.pad) * size, h = (G.hEm + 2 * G.pad) * size;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(w / 2 - G.pad * size, h / 2 - (G.hEm - G.ascEm + G.pad) * size, 0);
  const mats = [];
  const add = (col, base, z) => {
    const m = new THREE.MeshBasicMaterial({ map: G.tx, color: col, transparent: true, opacity: base,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    m.userData.base = base;
    const mesh = new THREE.Mesh(geo, m); mesh.position.z = z; mesh.frustumCulled = false;
    grp.add(mesh); mats.push(m);
  };
  // các lớp lùi sau mờ dần (độ dày phát sáng khi nhìn nghiêng), mặt trước màu, lõi trắng nhẹ
  for (let k = layers - 1; k >= 1; k--) add(color, .16 * Math.pow(1 - k / layers, 1.2), -k * depth * size);
  add(color, .92, 0);
  add(0xffffff, .38, .002);
  grp.userData.op = o => mats.forEach(m => { m.opacity = m.userData.base * clamp(o); });
  grp.userData.w = G.wEm * size; grp.userData.asc = G.ascEm * size; grp.userData.h = G.hEm * size;
  return grp;
}

/* =====================================================================
   P1 · GAUSSIAN WAVE — đường cong phân phối chuẩn → mặt Gauss 3D → đợt sóng lao sang phải
   ===================================================================== */
const gauss = x => Math.exp(-x * x / 2);
class P1 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = 1.0;
    this.cam = new THREE.PerspectiveCamera(36, 16 / 9, .1, 200);
    this.Hs = 2.3; this.Rm = 3.3;
    const S = this.scene;
    this.axis = gline([[-3.8, 0, 0], [3.8, 0, 0]], COL.blue, 2, .7); S.add(this.axis);
    this.ticks = [];
    for (let k = -3; k <= 3; k++) { const l = gline([[k, -.08, 0], [k, .08, 0]], COL.ice, 2, .8); this.ticks.push(l); S.add(l); }
    this.curve = gline(Array.from({ length: 161 }, (_, i) => { const x = -this.Rm + 2 * this.Rm * i / 160; return [x, this.Hs * gauss(x), 0]; }), COL.silver, 4.5, 1);
    S.add(this.curve);
    this.f = glyph('f(x)=\\frac{1}{\\sigma\\sqrt{2\\pi}}\\,e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}', .5, COL.ice);
    this.f.position.set(-2.15, 2.75, 0); S.add(this.f);
    // mặt Gauss: 24 đường kính (đường chuông xoay quanh trục đứng) + 7 vòng mức
    this.NR = 24; this.rad = []; this.rings = [];
    const nP = 64;
    for (let k = 0; k < this.NR; k++) { const l = gline(Array(nP + 1).fill([0, 0, 0]), COL.blue, 2, .75); this.rad.push(l); S.add(l); }
    this.rr = [.45, .9, 1.35, 1.8, 2.25, 2.7, 3.15];
    for (const r of this.rr) for (let s = 0; s < 2; s++) { const l = gline(Array(97).fill([0, 0, 0]), COL.ice, 1.6, .55); this.rings.push({ l, r, s }); S.add(l); }
    // 2600 điểm lấy mẫu từ phân phối chuẩn hai chiều (Box–Muller), xếp theo bán kính
    const R = rng(1777); this.NP = 2600; this.pt = [];
    for (let i = 0; i < this.NP; i++) {
      const u = Math.max(1e-6, R()), v = R(), rr = Math.sqrt(-2 * Math.log(u)), a = TAU * v;
      this.pt.push({ x: rr * Math.cos(a) * .95, z: rr * Math.sin(a) * .95, r: rr, d: R() });
    }
    this.pt.sort((a, b) => a.r - b.r);
    this.pts = dots(this.NP, .13); S.add(this.pts);
    // khối đa diện bay quanh
    this.solids = [new THREE.IcosahedronGeometry(.42), new THREE.OctahedronGeometry(.46), new THREE.BoxGeometry(.6, .6, .6),
      new THREE.TetrahedronGeometry(.5), new THREE.DodecahedronGeometry(.42), new THREE.IcosahedronGeometry(.32, 1)]
      .map((g, i) => { const w = wire(g, i % 2 ? COL.ice : COL.silver, 2.2, .95); S.add(w); return w; });
    this.orbs = Array.from({ length: 6 }, (_, i) => { const f = flare(i % 2 ? COL.blue : COL.ice, .5); S.add(f); return f; });
  }
  surf(x, z, H, m, s) {           // điểm trên mặt: m = 0 chóp Gauss, m = 1 gờ sóng chạy theo trục x
    const r = Math.hypot(x, z);
    const yb = H * gauss(r), yr = H * gauss(x * 1.25);
    return [x * lerp(1, .8, m) + s, lerp(yb, yr, m), z * lerp(1, 2.3, m)];
  }
  update(t) {
    this.cam.position.set(-.6 + .25 * t, 3.3, 10.6); this.cam.lookAt(1.6, 1.0, 0);
    const dA = ease(prog(t, 0, .55));
    frac(this.axis, dA); this.ticks.forEach((l, i) => { l.material.opacity = .8 * prog(t, .1 + i * .05, .3 + i * .05) * (1 - prog(t, 1.6, 1.9)); });
    this.axis.material.opacity = .7 * (1 - prog(t, 1.6, 2.0));
    const sweep = PI * ease(prog(t, .55, 1.35));
    const H = this.Hs * (1 - .14 * ease(prog(t, 1.4, 1.7)) + .14 * ease(prog(t, 1.7, 1.85)));
    const m = ease(prog(t, 1.7, 2.05));
    const s = 11 * Math.pow(prog(t, 1.75, 3.1), 1.55);
    const fadeOut = 1 - prog(t, 2.6, 3.3);
    // đường chuông ban đầu
    if (t < 1.75) {
      frac(this.curve, ease(prog(t, .05, .6)));
      const pts = Array.from({ length: 161 }, (_, i) => { const x = -this.Rm + 2 * this.Rm * i / 160; return [x, H * gauss(x), 0]; });
      setPts(this.curve, pts); frac(this.curve, ease(prog(t, .05, .6)));
      this.curve.material.opacity = 1;
    } else this.curve.visible = false;
    this.f.userData.op(prog(t, .25, .6) * (1 - prog(t, 1.05, 1.35)));
    // đường kính của mặt
    this.rad.forEach((l, k) => {
      const phi = PI * k / this.NR;
      if (phi > sweep + 1e-6 || t < .55) { l.visible = false; return; }
      const c = Math.cos(phi), sn = Math.sin(phi);
      const pts = Array.from({ length: 65 }, (_, i) => { const r = -this.Rm + 2 * this.Rm * i / 64; return this.surf(r * c, r * sn, H, m, s); });
      setPts(l, pts);
      l.material.opacity = .75 * clamp((sweep - phi) / .25) * fadeOut;
    });
    this.rings.forEach(({ l, r, s: side }) => {
      if (t < .55 || sweep < .02) { l.visible = false; return; }
      const a0 = side * PI;
      const pts = Array.from({ length: 97 }, (_, i) => { const a = a0 + sweep * i / 96; return this.surf(r * Math.cos(a), r * Math.sin(a), H, m, s); });
      setPts(l, pts); l.material.opacity = .5 * fadeOut;
    });
    // điểm thống kê rơi vào chỗ theo thứ tự bán kính, quay chậm có trật tự
    const cB = C3(COL.ice), cW = C3(COL.silver), U = this.pts.userData;
    const spin = .25 * Math.max(0, t - 1.2);
    for (let i = 0; i < this.NP; i++) {
      const p = this.pt[i], t0 = .8 + .9 * (i / this.NP);
      const a = ease(prog(t, t0, t0 + .35));
      const ca = Math.cos(spin), sa = Math.sin(spin);
      const x = p.x * ca - p.z * sa, z = p.x * sa + p.z * ca;
      const q = this.surf(x, z, H, m, s);
      const drop = (1 - a) * (2.5 + 2 * p.d);
      const br = a * (.55 + .45 * Math.sin(t * 6 + p.d * 20) ** 2) * fadeOut;
      U.set(i, q[0], q[1] + .02 + drop, q[2], p.d > .7 ? cW : cB, br);
    }
    U.done();
    // khối đa diện + quả cầu nhỏ quay quanh trường, rồi cưỡi theo đỉnh sóng
    this.solids.forEach((w, i) => {
      const t0 = 1.0 + i * .08, a = eOut(prog(t, t0, t0 + .45));
      const ang = TAU * i / 6 + .9 * t;
      const rr = lerp(4.2, 3.4, m);
      w.position.set(rr * Math.cos(ang) * lerp(1, .35, m) + s * lerp(1, 1.05, m), 1.1 + .55 * Math.sin(ang * 2 + i) + lerp(0, 1.3, m), rr * Math.sin(ang));
      w.rotation.set(t * (1 + i * .3), t * (.7 + i * .2), 0);
      w.scale.setScalar(.2 + .8 * a);
      frac(w, a); w.material.opacity = .95 * fadeOut;
    });
    this.orbs.forEach((f, i) => {
      const a = eOut(prog(t, 1.1 + i * .06, 1.5 + i * .06)), ang = TAU * (i + .5) / 6 - .7 * t;
      f.position.set(3.0 * Math.cos(ang) + s, .6 + .4 * Math.cos(ang * 3) + lerp(0, 1.2, m), 3.0 * Math.sin(ang));
      f.material.opacity = a * fadeOut; f.scale.setScalar(.35 + .2 * Math.sin(t * 5 + i));
    });
  }
}

/* =====================================================================
   P2 · COMPLEX ROTATION + EULER FORMULA — mặt phẳng phức nằm ngang dưới chân Euler
   ===================================================================== */
class P2 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = 1.1;
    this.cam = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
    const S = this.scene; this.R = 2.2;
    this.G = new THREE.Group(); S.add(this.G);
    const G = this.G, R = this.R;
    this.re = gline([[-3.6, 0, 0], [3.6, 0, 0]], COL.gold, 3.2, 1); G.add(this.re);
    this.im = gline([[0, 0, 3.6], [0, 0, -3.6]], COL.violet, 3.2, 1); G.add(this.im);
    this.arrows = [
      gline([[3.35, 0, -.14], [3.6, 0, 0], [3.35, 0, .14]], COL.gold, 3.2, 1),
      gline([[-.14, 0, -3.35], [0, 0, -3.6], [.14, 0, -3.35]], COL.violet, 3.2, 1)];
    this.arrows.forEach(a => G.add(a));
    const cg = rgb(COL.gold), cv = rgb(COL.violetL);
    const cpts = circlePts(R, 180, 0, 0, -TAU);
    this.circle = gline(cpts, 0, 4, 1, cpts.map((_, i) => mix3(cg, cv, .5 - .5 * Math.cos(TAU * i / 180)))); G.add(this.circle);
    this.faint = [1.1, 3.3].map((r, k) => { const l = gline(circlePts(r, 160), k ? COL.violet : COL.gold, 1.4, .35); G.add(l); return l; });
    this.ticks = [];
    for (let k = 0; k < 24; k++) {
      const a = TAU * k / 24, c = Math.cos(a), s = -Math.sin(a), L = k % 6 === 0 ? .22 : .11;
      const l = gline([[(R - L) * c, 0, (R - L) * s], [(R + L) * c, 0, (R + L) * s]], COL.goldL, 1.6, .8); this.ticks.push(l); G.add(l);
    }
    this.labels = [['1', R + .18, .08], ['i', .12, -(R + .2)], ['-1', -R - .62, .08], ['-i', .12, R + .55]].map(([tx, x, z], k) => {
      const g = glyph(tx, .34, k % 2 ? COL.violetL : COL.goldL, 3); g.position.set(x, .05, z); g.rotation.x = -.9; G.add(g); return g;
    });
    this.radius = gline([[0, 0, 0], [R, 0, 0]], COL.white, 3, 1); G.add(this.radius);
    this.pcos = gline([[0, 0, 0], [0, 0, 0]], COL.gold, 2.4, .9); G.add(this.pcos);
    this.psin = gline([[0, 0, 0], [0, 0, 0]], COL.violet, 2.4, .9); G.add(this.psin);
    this.arc = gline(Array(41).fill([0, 0, 0]), COL.goldL, 2, .9); G.add(this.arc);
    this.trail = gline(Array(61).fill([0, 0, 0]), 0, 5, 1, Array(61).fill([1, 1, 1])); G.add(this.trail);
    this.P = flare(COL.white, .55); G.add(this.P);
    this.Pc = flare(COL.gold, .3); G.add(this.Pc);
    this.Ps = flare(COL.violet, .3); G.add(this.Ps);
    this.rip = Array.from({ length: 8 }, (_, k) => { const l = gline(circlePts(1, 64), k % 2 ? COL.violet : COL.gold, 2.2, 1); G.add(l); return l; });
    // công thức e^{iθ} = cos θ + i sin θ: các mảnh bay lên từ chính phần hình học sinh ra chúng
    const sz = .72;
    this.parts = [['e^{i\\theta}', COL.goldL], ['=', COL.silver], ['\\cos\\theta', COL.gold], ['+', COL.silver], ['i\\sin\\theta', COL.violetL]]
      .map(([tx, c]) => { const g = glyph(tx, sz, c); S.add(g); return g; });
    const gap = [.28, .28, .22, .22].map(x => x * sz);
    let x = 0; this.slot = [];
    this.parts.forEach((g, i) => { this.slot.push(x); x += g.userData.w + (gap[i] || 0); });
    this.fw = x;
    this.full = glyph('e^{i\\theta}=\\cos\\theta+i\\sin\\theta', sz, COL.goldL); S.add(this.full);
    this.links = [0, 2, 4].map(i => { const l = gline([[0, 0, 0], [0, 0, 0]], i === 4 ? COL.violet : COL.gold, 2, .8); S.add(l); return l; });
    this.sp = dots(260, .06); S.add(this.sp);
    this.spd = Array.from({ length: 260 }, (_, i) => { const R2 = rng(90 + i); return [R2() * TAU, .3 + R2() * 3.2, R2(), R2()]; });
  }
  theta(t) { return .35 + 1.9 * Math.max(0, t - .6); }
  update(t) {
    const R = this.R;
    this.cam.position.set(0, 4.3, 7.4); this.cam.lookAt(0, .75, 0);
    const turn = ease(prog(t, 2.6, 3.4)) * PI / 2 + .22 * Math.max(0, t - 3.4);
    this.G.rotation.y = turn;
    const out = 1;
    const a1 = eOut(prog(t, 0, .42));
    setPts(this.re, [[-3.6 * a1, 0, 0], [3.6 * a1, 0, 0]]); setPts(this.im, [[0, 0, 3.6 * a1], [0, 0, -3.6 * a1]]);
    this.arrows.forEach(a => { a.material.opacity = prog(t, .32, .45); });
    frac(this.circle, ease(prog(t, .3, .8)));
    this.faint.forEach((l, k) => { l.material.opacity = .35 * prog(t, .5 + k * .1, .9 + k * .1); });
    this.ticks.forEach((l, k) => { l.material.opacity = .8 * prog(t, .45 + k * .012, .6 + k * .012); });
    this.labels.forEach((g, k) => g.userData.op(prog(t, .6 + k * .06, .85 + k * .06) * out));
    // điểm e^{iθ} chạy trên đường tròn đơn vị, chiếu xuống hai trục
    const on = prog(t, .6, .75), th = this.theta(t);
    const P = [R * Math.cos(th), 0, -R * Math.sin(th)];
    this.P.position.set(...P); this.P.material.opacity = on; this.P.scale.setScalar(.5 + .12 * Math.sin(t * 9));
    setPts(this.radius, [[0, 0, 0], P]); this.radius.material.opacity = on;
    setPts(this.pcos, [P, [P[0], 0, 0]]); this.pcos.material.opacity = .9 * on;
    setPts(this.psin, [P, [0, 0, P[2]]]); this.psin.material.opacity = .9 * on;
    this.Pc.position.set(P[0], 0, 0); this.Pc.material.opacity = on;
    this.Ps.position.set(0, 0, P[2]); this.Ps.material.opacity = on;
    setPts(this.arc, Array.from({ length: 41 }, (_, i) => { const a = Math.min(th, TAU) * i / 40; return [.55 * Math.cos(a), 0, -.55 * Math.sin(a)]; }));
    this.arc.material.opacity = .9 * on * (th < TAU ? 1 : 1 - prog(th, TAU, TAU + .5));
    const tw = Array.from({ length: 61 }, (_, i) => { const a = th - 1.4 * (1 - i / 60); return [R * Math.cos(a), .004, -R * Math.sin(a)]; });
    const cg = rgb(COL.gold), cv = rgb(COL.violetL);
    setPts(this.trail, tw, tw.map((_, i) => mix3(cg, cv, .5 + .5 * Math.sin(th * 2 - i / 20)).map(c => c * (i / 60) ** 1.6 * on)));
    // gợn sóng vàng tím mỗi lần điểm đi qua một trục
    const k0 = Math.floor((th - .35) / (PI / 2));
    this.rip.forEach((l, j) => {
      const k = k0 - j; if (k < 0 || t < .6) { l.visible = false; return; }
      const thk = (k + 1) * PI / 2, tk = .6 + (thk - .35) / 1.9;
      if (tk > t) { l.visible = false; return; }
      const age = t - tk, r = .15 + age * 2.6;
      l.visible = age < 1.1; l.scale.set(r, 1, r);
      l.position.set(R * Math.cos(thk), 0, -R * Math.sin(thk));
      l.material.opacity = .9 * (1 - age / 1.1) ** 1.5;
    });
    // công thức: e^{iθ} từ điểm P, cos θ từ hình chiếu trên trục thực, i sin θ từ hình chiếu trên trục ảo
    this.G.updateMatrixWorld();
    const W = v => new THREE.Vector3(...v).applyMatrix4(this.G.matrixWorld);
    const src = [W(P), null, W([P[0], 0, 0]), null, W([0, 0, P[2]])];
    const base = new THREE.Vector3(-this.fw / 2, 2.05, -1.1);
    const look = this.cam.position.clone();
    this.parts.forEach((g, i) => {
      const t0 = 1.5 + (i === 0 ? 0 : i === 2 ? .15 : i === 4 ? .3 : .55);
      const a = ease(prog(t, t0, t0 + .7));
      const dst = base.clone().add(new THREE.Vector3(this.slot[i], 0, 0));
      if (src[i]) g.position.copy(src[i].clone().lerp(dst, a)); else g.position.copy(dst);
      g.scale.setScalar(src[i] ? lerp(.25, 1, a) : 1);
      g.lookAt(look.x, g.position.y + (look.y - g.position.y) * .35, look.z);
      g.userData.op(prog(t, t0, t0 + .2) * (1 - prog(t, 2.35, 2.55)));
    });
    this.full.position.copy(base); this.full.lookAt(look.x, base.y + (look.y - base.y) * .35, look.z);
    this.full.userData.op(prog(t, 2.3, 2.55) * (.85 + .15 * Math.sin(t * 7)));
    this.links.forEach((l, j) => {
      const i = [0, 2, 4][j], t0 = 1.5 + [0, .15, .3][j];
      const g = this.parts[i];
      const top = base.clone().add(new THREE.Vector3(this.slot[i] + g.userData.w / 2, -.18, 0));
      const from = prog(t, t0 + .7, t0 + .75) ? top : g.position.clone();
      setPts(l, [from, src[i]].map(v => [v.x, v.y, v.z]));
      l.material.opacity = .75 * prog(t, t0 + .1, t0 + .4) * (.75 + .25 * Math.sin(t * 8 + j));
    });
    // bụi vàng tím trôi lên quanh đường tròn
    const U = this.sp.userData, cG = C3(COL.goldL), cV = C3(COL.violetL);
    this.spd.forEach(([a, r, d, e], i) => {
      const life = (t * (.25 + .2 * e) + d) % 1, aa = a + t * .4 * (e - .5);
      const y = life * 2.2;
      const p = new THREE.Vector3(r * Math.cos(aa), y, -r * Math.sin(aa)).applyMatrix4(this.G.matrixWorld);
      U.set(i, p.x, p.y, p.z, i % 2 ? cG : cV, prog(t, .5, 1.2) * Math.sin(PI * life) * .9);
    });
    U.done();
  }
}

/* =====================================================================
   P3 · INFINITE GEOMETRIC DOMAIN — hệ tọa độ phủ trời, 5 khối Platon, mặt phẳng giao nhau, quả cầu trắc địa
   ===================================================================== */
class P3 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = .95;
    this.cam = new THREE.PerspectiveCamera(42, 16 / 9, .1, 400);
    const S = this.scene;
    this.axes = [[[1, 0, 0], COL.blue], [[0, 1, 0], COL.ice], [[0, 0, 1], COL.ice]].map(([d, c]) => {
      const l = gline([[0, 0, 0], [0, 0, 0]], c, 2.6, .9); l.userData.d = d; S.add(l); return l;
    });
    this.tk = dots(60, .14); S.add(this.tk);
    // vòm trời tọa độ cầu (kinh tuyến, vĩ tuyến mỗi 15°)
    this.dome = [];
    for (let k = 0; k < 24; k++) {
      const ph = TAU * k / 24;
      this.dome.push(gline(Array.from({ length: 49 }, (_, i) => { const th = PI / 2 * i / 48; return [34 * Math.cos(th) * Math.cos(ph), 34 * Math.sin(th) - 2, 34 * Math.cos(th) * Math.sin(ph)]; }), COL.blue, 1.4, .35));
    }
    for (let j = 1; j < 6; j++) { const th = PI / 2 * j / 6; this.dome.push(gline(circlePts(34 * Math.cos(th), 160, 34 * Math.sin(th) - 2), COL.ice, 1.2, .3)); }
    this.dome.forEach(l => S.add(l));
    // lưới sàn mờ dần theo khoảng cách
    this.floor = [];
    for (let k = -10; k <= 10; k += 2) {
      for (const dir of [0, 1]) {
        const pts = Array.from({ length: 41 }, (_, i) => { const u = -20 + i; return dir ? [k, -2, u] : [u, -2, k]; });
        const cols = pts.map(p => { const f = Math.max(0, 1 - Math.hypot(p[0], p[2]) / 20); return rgb(COL.blue).map(c => c * f * f); });
        const l = gline(pts, 0, 1.2, .5, cols); this.floor.push(l); S.add(l);
      }
    }
    // ba mặt phẳng giao nhau qua tâm
    this.planes = [0, 1, 2].map(k => {
      const g = new THREE.Group(); const s = 4.6;
      const sq = gline([[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0], [-s, -s, 0]], COL.ice, 1.8, .7); g.add(sq);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2 * s, 2 * s), new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      g.add(face);
      if (k === 1) g.rotation.y = PI / 2; if (k === 2) g.rotation.x = PI / 2;
      g.userData = { sq, face }; S.add(g); return g;
    });
    // quả cầu trắc địa ở tâm
    this.geo = wire(new THREE.IcosahedronGeometry(2.7, 2), COL.ice, 1.4, .8, .1); S.add(this.geo);
    this.core = flare(COL.ice, 2.2); S.add(this.core);
    // năm khối đa diện đều trên vòng ngũ giác
    this.plat = [new THREE.TetrahedronGeometry(1.1), new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.OctahedronGeometry(1.15),
      new THREE.DodecahedronGeometry(1.0), new THREE.IcosahedronGeometry(1.05)].map((g, i) => {
      const grp = new THREE.Group();
      const w = wire(g, i % 2 ? COL.ice : COL.silver, 2.4, 1); grp.add(w);
      const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COL.blue, transparent: true, opacity: .06, blending: THREE.AdditiveBlending, depthWrite: false }));
      grp.add(f); grp.userData = { w, f }; S.add(grp); return grp;
    });
    this.part = dots(700, .09); S.add(this.part);
    this.pd = Array.from({ length: 700 }, (_, i) => { const R = rng(300 + i); return [R() * TAU, 2 + R() * 14, R() * 10 - 3, R()]; });
  }
  update(t) {
    const ca = .5 + .11 * t;
    this.cam.position.set(15.5 * Math.sin(ca), 3.2 + .3 * t, 15.5 * Math.cos(ca)); this.cam.lookAt(0, 1.6, 0);
    const fade = 1;
    const ax = eOut(prog(t, 0, .9));
    this.axes.forEach(l => { const d = l.userData.d; setPts(l, [[-11 * ax * d[0], -11 * ax * d[1] * .3, -11 * ax * d[2]], [11 * ax * d[0], 11 * ax * d[1], 11 * ax * d[2]]]); });
    const U = this.tk.userData, cI = C3(COL.ice);
    for (let i = 0; i < 60; i++) {
      const a = i % 3, k = Math.floor(i / 3) - 10 + (Math.floor(i / 3) >= 10 ? 1 : 0);
      const v = [0, 0, 0]; v[a] = k;
      U.set(i, v[0], v[1], v[2], cI, prog(t, .3 + Math.abs(k) * .05, .5 + Math.abs(k) * .05) * .9);
    }
    U.done();
    this.dome.forEach((l, i) => { frac(l, ease(prog(t, .2 + i * .02, 1.1 + i * .02))); l.material.opacity = .32; });
    this.floor.forEach((l, i) => { l.material.opacity = .5 * prog(t, .1, .7); });
    this.planes.forEach((g, k) => {
      const a = ease(prog(t, .9 + k * .15, 1.6 + k * .15));
      g.scale.setScalar(.05 + .95 * a); g.userData.sq.material.opacity = .7 * a; g.userData.face.material.opacity = .05 * a;
      g.rotation.z = .15 * t * (k - 1);
    });
    frac(this.geo, ease(prog(t, 1.0, 2.6)));
    this.geo.rotation.set(.2 * t, .3 * t, 0);
    this.geo.material.opacity = .7 * (.8 + .2 * Math.sin(t * 5));
    this.core.material.opacity = .25 * prog(t, 1.5, 2.6) * (.8 + .2 * Math.sin(t * 7)); this.core.scale.setScalar(2.2 + .4 * Math.sin(t * 3));
    this.plat.forEach((g, i) => {
      const t0 = .8 + i * .22, a = eOut(prog(t, t0, t0 + .9));
      const ang = TAU * i / 5 + .16 * t;
      g.position.set(6.6 * Math.cos(ang), 1.6 + .5 * Math.sin(t * 1.3 + i), 6.6 * Math.sin(ang));
      g.rotation.set(t * (.5 + .1 * i), t * (.7 - .08 * i), 0);
      frac(g.userData.w, a); g.userData.f.material.opacity = .06 * a;
      g.userData.w.material.opacity = (.75 + .25 * Math.sin(t * 6 + i * 1.7)) * fade;
    });
    const P = this.part.userData, cS = C3(COL.silver), cB = C3(COL.blue);
    this.pd.forEach(([a, r, y0, d], i) => {
      const y = y0 + ((t * (.3 + .4 * d) + d * 7) % 10), aa = a + .05 * t;
      P.set(i, r * Math.cos(aa), y - 2, r * Math.sin(aa), d > .5 ? cS : cB, prog(t, .4, 1.4) * .7 * Math.sin(PI * ((y - y0) / 10)));
    });
    P.done();
  }
}

/* =====================================================================
   P4 · INFINITE SPIRAL — xoắn ốc Euler (clothoid: x = ∫cos(a s²) ds, y = ∫sin(a s²) ds) nhiều lớp + xoắn ốc vàng
   ===================================================================== */
function clothoid(L, n, a) {
  const pts = new Array(n), half = (n - 1) / 2, ds = L / half;
  let x = 0, y = 0; pts[half] = [0, 0, 0];
  for (let i = 1; i <= half; i++) {
    const s = (i - .5) * ds;
    x += Math.cos(a * s * s) * ds; y += Math.sin(a * s * s) * ds;
    pts[half + i] = [x, y, 0]; pts[half - i] = [-x, -y, 0];
  }
  return pts;
}
class P4 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = .8;
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, .1, 200);
    const S = this.scene;
    this.N = 721;
    this.layers = [
      { s: 4.2, rot: [0, 0, 0], w: [0, 0, .35], z: 0, c: COL.gold, wd: 4.5 },
      { s: 2.7, rot: [.9, .3, 0], w: [.25, 0, -.5], z: -1.5, c: COL.goldL, wd: 2.8 },
      { s: 6.2, rot: [-.5, .8, 0], w: [0, .2, .2], z: -3.5, c: COL.violetL, wd: 2.4 },
      { s: 3.4, rot: [1.4, -.4, .6], w: [-.3, .35, 0], z: 1.2, c: COL.gold, wd: 2.2 },
    ].map((L, k) => {
      const g = new THREE.Group(); g.position.z = L.z; g.rotation.set(...L.rot); S.add(g);
      const half = Array(this.N).fill([0, 0, 0]);
      const line = gline(half, L.c, L.wd, 1); g.add(line);
      return { ...L, g, line, k };
    });
    // xoắn ốc vàng (logarit, r = e^{bθ}, b = ln φ / (π/2)) tím, quay ngược chiều phía sau
    const b = Math.log((1 + Math.sqrt(5)) / 2) / (PI / 2);
    this.logs = [0, 1].map(k => {
      const pts = Array.from({ length: 400 }, (_, i) => { const th = -4 * PI + 6.4 * PI * i / 399, r = .5 * Math.exp(b * th); return [r * Math.cos(th + k * PI), r * Math.sin(th + k * PI), 0]; });
      const l = gline(pts, COL.violet, 2.2, .8); const g = new THREE.Group(); g.add(l); g.position.z = -5; S.add(g); return { g, l };
    });
    this.orb = [0, 1, 2].map(k => { const g = new THREE.Group(); const l = gline(circleXY(3.2 + k * 1.3, 160), k === 1 ? COL.violetL : COL.goldL, 1.6, .6); g.add(l); g.rotation.set(1.1 + k * .35, k * .8, 0); S.add(g); return { g, l }; });
    this.head = flare(COL.white, .9); S.add(this.head);
    this.tail = gline(Array(90).fill([0, 0, 0]), 0, 6, 1, Array(90).fill([1, 1, 1])); S.add(this.tail);
    this.sp = dots(600, .08); S.add(this.sp);
    this.spd = Array.from({ length: 600 }, (_, i) => { const R = rng(700 + i); return [R(), R(), R(), R()]; });
  }
  update(t) {
    this.cam.position.set(1.2 * Math.sin(t * .3), .6 + .3 * Math.sin(t * .4), 12.5); this.cam.lookAt(0, 0, 0);
    const rev = ease(prog(t, 0, 1.5));
    const morph = 1 + .18 * Math.sin(t * .9);
    this.layers.forEach(L => {
      const a = (PI / 2) * morph * (1 + .1 * L.k);
      const pts = clothoid(2.6 + .4 * L.k, this.N, a).map(p => [p[0] * L.s * 1.9, p[1] * L.s * 1.9, 0]);
      const h = (this.N - 1) / 2, n = Math.round(h * clamp(rev * (1 - .12 * L.k) + .05 * L.k));
      setPts(L.line, pts.slice(h - n, h + n + 1).length > 1 ? pts.slice(h - n, h + n + 1) : [pts[h], pts[h]]);
      L.g.rotation.set(L.rot[0] + L.w[0] * t, L.rot[1] + L.w[1] * t, L.rot[2] + L.w[2] * t);
      L.line.material.opacity = (.75 + .25 * Math.sin(t * 4 + L.k)) * prog(t, L.k * .15, L.k * .15 + .4);
      L.pts = pts;
    });
    this.logs.forEach(({ g, l }, k) => { g.rotation.z = -.5 * t + k; frac(l, ease(prog(t, .3, 1.6))); l.material.opacity = .7; g.scale.setScalar(1 + .05 * Math.sin(t)); });
    this.orb.forEach(({ g, l }, k) => { g.rotation.z = t * (.4 + .2 * k) * (k % 2 ? -1 : 1); frac(l, ease(prog(t, .5 + k * .2, 1.4 + k * .2))); });
    // đầu sao chổi chạy trên quỹ đạo xoắn chính (Euler đi theo chính vòng xoắn của mình)
    const L0 = this.layers[0]; L0.g.updateMatrixWorld();
    const h = (this.N - 1) / 2;
    const u = (t * .22) % 1, idx = Math.round(h + (h - 2) * (u < .5 ? u * 2 : -(u - .5) * 2));
    const tailPts = [], cols = [], cg = rgb(COL.goldL);
    for (let j = 0; j < 90; j++) {
      const back = Math.round((89 - j) * 2.2) * (u < .5 ? 1 : -1);
      const q = L0.pts[clamp(idx - back, 0, this.N - 1)];
      const v = new THREE.Vector3(q[0], q[1], 0).applyMatrix4(L0.g.matrixWorld);
      tailPts.push([v.x, v.y, v.z]); cols.push(cg.map(c => c * (j / 89) ** 2 * prog(t, .6, 1.0)));
    }
    setPts(this.tail, tailPts, cols);
    this.head.position.set(...tailPts[89]); this.head.material.opacity = prog(t, .6, 1.0); this.head.scale.setScalar(.8 + .2 * Math.sin(t * 11));
    const U = this.sp.userData, cG = C3(COL.goldL), cV = C3(COL.violetL);
    this.spd.forEach(([a, b, c, d], i) => {
      const L = this.layers[i % 4]; if (!L.pts) return;
      const k = Math.floor(a * (this.N - 1));
      const q = L.pts[k];
      const v = new THREE.Vector3(q[0], q[1], (b - .5) * .6).applyMatrix4(L.g.matrixWorld);
      const life = (t * (.3 + c * .4) + d) % 1;
      U.set(i, v.x + (b - .5) * life, v.y + life * .8, v.z, i % 3 ? cG : cV, Math.sin(PI * life) * prog(t, .4, 1.2) * .8);
    });
    U.done();
  }
}

/* =====================================================================
   P5 · EULER'S IDENTITY — vòng vàng trên trời, e · i · π · 1 · 0 lần lượt hiện, nối thành ngôi sao,
   bay vào đúng chỗ thành e^{iπ} + 1 = 0, hội tụ một điểm rồi bùng nổ vàng tím
   ===================================================================== */
class P5 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = .9;
    this.cam = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
    const S = this.scene; this.R = 3.0;
    this.root = new THREE.Group(); S.add(this.root);
    const R = this.R, cg = rgb(COL.gold), cl = rgb(COL.goldL);
    const rp = circleXY(R, 200, PI / 2, PI / 2 - TAU);
    this.ring = gline(rp, 0, 5, 1, rp.map((_, i) => mix3(cg, cl, .5 + .5 * Math.sin(i / 200 * TAU * 3)))); this.root.add(this.ring);
    this.ring2 = gline(circleXY(R + .3, 200), COL.violet, 1.6, .6); this.root.add(this.ring2);
    this.tickG = new THREE.Group(); this.root.add(this.tickG);
    for (let k = 0; k < 60; k++) { const a = TAU * k / 60, L = k % 12 === 0 ? .22 : .1; this.tickG.add(gline([[(R + .3) * Math.cos(a), (R + .3) * Math.sin(a), 0], [(R + .3 + L) * Math.cos(a), (R + .3 + L) * Math.sin(a), 0]], COL.violetL, 1.4, .7)); }
    // năm ký hiệu ở năm đỉnh ngũ giác
    this.syms = ['e', 'i', '\\pi', '1', '0'];
    this.times = [.1, .4, .7, 1.0, 1.3];
    this.sz = 1.05;
    this.V = this.syms.map((_, k) => { const a = PI / 2 - TAU * k / 5; return new THREE.Vector3(R * Math.cos(a), R * Math.sin(a), 0); });
    this.g = this.syms.map((tx, k) => { const g = glyph(tx, this.sz, k % 2 ? COL.violetL : COL.goldL, 7); this.root.add(g); return g; });
    this.ops = ['+', '='].map(tx => { const g = glyph(tx, this.sz, COL.silver, 5); this.root.add(g); return g; });
    this.fl = this.V.map(() => { const f = flare(COL.goldL, 1.6); this.root.add(f); return f; });
    this.rip = this.V.map((_, k) => { const l = gline(circleXY(1, 64), k % 2 ? COL.violet : COL.gold, 2.4, 1); this.root.add(l); return l; });
    // cạnh ngũ giác + ngôi sao năm cánh
    this.pairs = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 2], [2, 4], [4, 1], [1, 3], [3, 0]];
    this.edges = this.pairs.map((_, j) => { const l = gline([[0, 0, 0], [0, 0, 0]], j < 5 ? COL.goldL : COL.violetL, j < 5 ? 2.6 : 2.0, 1); this.root.add(l); return l; });
    // bố cục đẳng thức theo cỡ chữ TeX: e^{iπ} + 1 = 0 (chỉ số trên 0,7 em, nâng 0,42 em; khoảng cách quanh + là 4/18 em, quanh = là 5/18 em)
    const s = this.sz, sup = .7;
    const wE = glyphW('e', s), wI = glyphW('i', s * sup), wP = glyphW('\\pi', s * sup), wPl = glyphW('+', s), w1 = glyphW('1', s), wEq = glyphW('=', s), w0 = glyphW('0', s);
    const thick = 4 / 18 * s, rel = 5 / 18 * s;
    let x = 0; const L = {};
    L.e = [x, 0, 1]; x += wE + .02 * s;
    L.i = [x, .42 * s, sup]; x += wI + .03 * s;
    L.pi = [x, .42 * s, sup]; x += wP;
    x += thick; L.plus = [x, 0, 1]; x += wPl + thick;
    L.one = [x, 0, 1]; x += w1;
    x += rel; L.eq = [x, 0, 1]; x += wEq + rel;
    L.zero = [x, 0, 1]; x += w0;
    const off = -x / 2, by = -.32 * s;
    this.L = [L.e, L.i, L.pi, L.one, L.zero].map(([lx, ly, sc]) => [lx + off, ly + by, sc]);
    this.Lop = [L.plus, L.eq].map(([lx, ly, sc]) => [lx + off, ly + by, sc]);
    this.full = glyph('e^{i\\pi}+1=0', s, COL.goldL, 7); this.full.position.set(off, by, 0); this.root.add(this.full);
    this.sp = dots(420, .1); S.add(this.sp);
    this.spd = Array.from({ length: 420 }, (_, i) => { const Rr = rng(1707 + i); return [Rr() * TAU, Rr(), Rr(), Rr()]; });
    this.core = flare(COL.white, 1); S.add(this.core);
    this.burst = flare(COL.goldL, 1); S.add(this.burst);
    this.burst2 = flare(COL.violet, 1); S.add(this.burst2);
    this.rays = Array.from({ length: 36 }, (_, k) => { const l = gline([[0, 0, 0], [0, 0, 0]], k % 2 ? COL.violetL : COL.goldL, 2.2, 1); S.add(l); return l; });
  }
  update(t) {
    this.cam.position.set(.6 * Math.sin(t * .5), .25, 10.5); this.cam.lookAt(0, 0, 0);
    const R = this.R;
    this.root.rotation.set(.12 * Math.sin(t * .8), .18 * Math.sin(t * .6), 0);
    frac(this.ring, ease(prog(t, 0, .32)));
    frac(this.ring2, ease(prog(t, .05, .45))); this.tickG.rotation.z = -.4 * t;
    this.tickG.children.forEach((l, k) => { l.material.opacity = .7 * prog(t, .1 + k * .004, .3 + k * .004); });
    const mv = ease(prog(t, 1.6, 2.3));
    const conv = eIn(prog(t, 2.75, 3.02));
    this.root.scale.setScalar(Math.max(.001, 1 - conv * .995));
    const pos = [];
    this.g.forEach((g, k) => {
      const t0 = this.times[k], a = prog(t, t0, t0 + .12), pop = eOut(prog(t, t0, t0 + .25));
      const [lx, ly, sc] = this.L[k];
      const w = g.userData.w, asc = g.userData.asc;
      const at = this.V[k].clone().add(new THREE.Vector3(-w / 2, -asc / 2, 0));
      const to = new THREE.Vector3(lx, ly, 0);
      g.position.copy(at.lerp(to, mv));
      g.scale.setScalar(lerp(.6 + 1.0 * pop + .3 * pulse(t, t0, .3), sc, mv));
      g.userData.op(a * (1 - prog(t, 2.3, 2.5)));
      pos.push(g.position.clone().add(new THREE.Vector3(w * g.scale.x / 2, asc * g.scale.x / 2, 0)));
      this.fl[k].position.copy(this.V[k]); this.fl[k].material.opacity = .4 * pulse(t, t0, .25); this.fl[k].scale.setScalar(.5 + 1.1 * prog(t, t0, t0 + .25));
      const r = this.rip[k], age = t - t0;
      r.visible = age > 0 && age < .9; r.position.copy(this.V[k]); r.scale.setScalar(.2 + age * 2.2); r.material.opacity = .9 * (1 - age / .9) ** 1.5;
    });
    this.ops.forEach((g, j) => {
      const [lx, ly, sc] = this.Lop[j];
      g.position.set(lx, ly, 0); g.userData.op(prog(t, 2.0, 2.3) * (1 - prog(t, 2.3, 2.5)));
    });
    this.full.userData.op(prog(t, 2.3, 2.5) * (1 + .25 * pulse(t, 2.45, .35)));
    this.pairs.forEach(([i, j], n) => {
      const l = this.edges[n];
      const tA = n < 5 ? Math.max(this.times[i], this.times[j]) : 1.3 + (n - 5) * .06;
      const a = ease(prog(t, tA, tA + .25));
      const A = pos[i], Bv = pos[j];
      const E = A.clone().lerp(Bv, a);
      setPts(l, [[A.x, A.y, A.z], [E.x, E.y, E.z]]);
      l.material.opacity = (n < 5 ? .95 : .8) * (a > 0 ? 1 : 0) * (1 - prog(t, 2.05, 2.35));
    });
    // hạt chảy về tâm khi hội tụ, rồi bắn ra khi bùng nổ
    const U = this.sp.userData, cG = C3(COL.goldL), cV = C3(COL.violetL), cW = C3(COL.white);
    const bt = Math.max(0, t - 3.02);
    this.spd.forEach(([a, d, e, f], i) => {
      let x, y, z, br;
      if (t < 3.02) {
        const ph = (t * (.4 + .5 * e) + f) % 1;
        const rr = (R + .5 + 1.6 * d) * (1 - ph * prog(t, 2.5, 2.75) - conv);
        const aa = a + t * .5 * (d - .5);
        x = rr * Math.cos(aa); y = rr * Math.sin(aa); z = (e - .5) * 1.5 * (1 - conv);
        br = prog(t, .2, .9) * (.4 + .6 * prog(t, 2.5, 2.9));
      } else {
        const sp = 4 + 9 * d, r = sp * (1 - Math.exp(-bt * 2.2)) / 2.2 * 2.4;
        const el = (e - .5) * 2.4;
        x = r * Math.cos(a) * Math.cos(el); y = r * Math.sin(a) * Math.cos(el); z = r * Math.sin(el) * .6;
        br = Math.exp(-bt * 2.4);
      }
      U.set(i, x, y, z, i % 3 === 0 ? cW : i % 3 === 1 ? cG : cV, br);
    });
    U.done();
    this.core.material.opacity = prog(t, 2.6, 3.0) * (1 - prog(t, 3.1, 3.35));
    this.core.scale.setScalar(.6 + 2.2 * prog(t, 2.7, 3.02) + 4 * prog(t, 3.02, 3.2));
    const b = prog(t, 3.0, 3.4);
    this.burst.scale.setScalar(1 + 11 * eOut(b)); this.burst.material.opacity = .75 * (b > 0 ? (1 - b) ** 1.6 : 0);
    this.burst2.scale.setScalar(1 + 16 * eOut(b)); this.burst2.material.opacity = .6 * (b > 0 ? (1 - b) ** 2 : 0);
    this.rays.forEach((l, k) => {
      const a = TAU * k / 36 + .1, r0 = .6 + 10 * eOut(b) * .3, r1 = .6 + 14 * eOut(b) * (.7 + .3 * Math.sin(k * 7.3));
      setPts(l, [[r0 * Math.cos(a), r0 * Math.sin(a), 0], [r1 * Math.cos(a), r1 * Math.sin(a), 0]]);
      l.material.opacity = b > 0 ? (1 - b) : 0;
    });
  }
}

/* =====================================================================
   P6 · VA CHẠM — luồng xanh bạc (trái) gặp luồng vàng tím (phải): điểm trắng → sóng xung kích hai màu
   ===================================================================== */
class P6 {
  constructor() {
    this.scene = new THREE.Scene(); this.bloom = .95;
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, .1, 200);
    const S = this.scene;
    this.beamL = [0, 1, 2].map(k => { const l = gline([[0, 0, 0], [0, 0, 0]], k ? COL.ice : COL.blue, 7 - 2 * k, 1); S.add(l); return l; });
    this.beamR = [0, 1, 2].map(k => { const l = gline([[0, 0, 0], [0, 0, 0]], k === 1 ? COL.violetL : COL.gold, 7 - 2 * k, 1); S.add(l); return l; });
    this.pt = flare(COL.white, 1); S.add(this.pt);
    this.flash = flare(COL.white, 1); S.add(this.flash);
    this.glow = flare(COL.ice, 1); S.add(this.glow);
    this.hb = flare(COL.blue, 1); S.add(this.hb);
    this.hg = flare(COL.gold, 1); S.add(this.hg);
    this.rings = [[COL.blue, .9, 0], [COL.gold, -.7, .4], [COL.ice, .3, 1.2], [COL.violet, -1.1, .8]].map(([c, rx, rz]) => {
      const g = new THREE.Group(); const l = gline(circleXY(1, 160), c, 4, 1); g.add(l); g.rotation.set(rx, 0, rz); S.add(g); return { g, l };
    });
    this.rays = Array.from({ length: 48 }, (_, k) => { const l = gline([[0, 0, 0], [0, 0, 0]], k % 2 ? COL.ice : COL.goldL, 2, 1); S.add(l); return l; });
    this.sp = dots(1100, .11); S.add(this.sp);
    this.spd = Array.from({ length: 1100 }, (_, i) => { const R = rng(4300 + i); return [R() * TAU, R() * 2 - 1, R(), R()]; });
  }
  update(t) {
    this.cam.position.set(0, 0, 11); this.cam.lookAt(0, 0, 0);
    const hit = .12, boom = .38;
    const h = eIn(prog(t, 0, hit));
    this.beamL.forEach((l, k) => { const x = lerp(-13, 0, h); setPts(l, [[-14, 0, 0], [x, (k - 1) * .04, 0]]); l.material.opacity = t < boom ? 1 : Math.max(0, 1 - (t - boom) * 6); });
    this.beamR.forEach((l, k) => { const x = lerp(13, 0, h); setPts(l, [[14, 0, 0], [x, (k - 1) * .04, 0]]); l.material.opacity = t < boom ? 1 : Math.max(0, 1 - (t - boom) * 6); });
    this.hb.position.set(lerp(-13, 0, h), 0, 0); this.hb.scale.setScalar(1.6); this.hb.material.opacity = t < boom ? 1 : 0;
    this.hg.position.set(lerp(13, 0, h), 0, 0); this.hg.scale.setScalar(1.6); this.hg.material.opacity = t < boom ? 1 : 0;
    const p = prog(t, hit, boom);
    this.pt.scale.setScalar(.3 + 1.3 * eIn(p) + .2 * Math.sin(t * 60) * p); this.pt.material.opacity = (t > hit ? 1.0 : 0) * (1 - prog(t, boom + .05, boom + .3));
    const b = prog(t, boom, 1.6);
    this.flash.scale.setScalar(1 + 8 * eOut(prog(t, boom, boom + .4))); this.flash.material.opacity = t > boom ? .9 * (1 - prog(t, boom, boom + .45)) ** 2.2 : 0;
    this.glow.scale.setScalar(2 + 16 * eOut(prog(t, boom, boom + .5))); this.glow.material.opacity = t > boom ? .3 * (1 - prog(t, boom, boom + .5)) ** 2 : 0;
    this.rings.forEach(({ g, l }, k) => {
      const r = .2 + (8 + 3 * k) * eOut(prog(t, boom + k * .04, 1.5));
      g.scale.setScalar(r); l.visible = t > boom; l.material.opacity = (1 - b) ** 1.3;
    });
    this.rays.forEach((l, k) => {
      const a = TAU * k / 48, e = eOut(prog(t, boom, boom + .6));
      const r0 = .5 + 6 * e, r1 = .5 + (9 + 4 * Math.sin(k * 5.1)) * e;
      setPts(l, [[r0 * Math.cos(a), r0 * Math.sin(a), 0], [r1 * Math.cos(a), r1 * Math.sin(a), 0]]);
      l.material.opacity = t > boom ? (1 - prog(t, boom, boom + .8)) : 0;
    });
    const U = this.sp.userData, cB = C3(COL.ice), cG = C3(COL.goldL), cV = C3(COL.violetL), cS = C3(COL.silver);
    const bt = Math.max(0, t - boom);
    this.spd.forEach(([a, el, d, e], i) => {
      const left = Math.cos(a) < 0;
      const sp = 5 + 12 * d, r = sp * (1 - Math.exp(-bt * 2.6)) / 2.6 * 2;
      U.set(i, r * Math.cos(a), r * Math.sin(a) * .8, r * el * .7, left ? (e > .5 ? cB : cS) : (e > .5 ? cG : cV), t > boom ? Math.exp(-bt * 2.2) * .9 : 0);
    });
    U.done();
  }
}

export const PLATES = { P1, P2, P3, P4, P5, P6 };
export const GLYPH_LIST = [
  'f(x)=\\frac{1}{\\sigma\\sqrt{2\\pi}}\\,e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}',
  '1', 'i', '-1', '-i', 'e^{i\\theta}', '=', '\\cos\\theta', '+', 'i\\sin\\theta', 'e^{i\\theta}=\\cos\\theta+i\\sin\\theta',
  'e', '\\pi', '0', 'e^{i\\pi}+1=0',
];
