/* =====================================================================
   CÂU 6 · CỐC PARABOL & CHIẾC NÓN NHỎ NHẤT — VIDEO LỜI GIẢI 9:16
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt).
   Mốc thời gian: timeline-loi-giai.js (sinh bởi kichban-loi-giai.py, khớp từng câu lời dẫn).
   Mạch: Lời giải → B1 cắt dọc qua trục (mặt phẳng cắt dâng lên, camera quay chính diện → mặt cắt 2D)
         → B2 "vừa khít" = tiếp xúc (nón cao 10 thì thủng) → B3 tiếp tuyến → H, r → B4 V(a), kéo a
         → B5 đạo hàm + bảng biến thiên → KẾT QUẢ 90π ≈ 283 (3D) → Casio → bẫy → bất ngờ 9/8 (3D)
         → MÃ QR tới mô phỏng 3D ở cuối video.
   Cảnh 3D (bàn gỗ, nắng xuyên rèm, cốc thủy tinh, nón x-quang) dùng chung với đoạn mở đầu (mo-dau.js).
   ===================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

const W = 1080, H = 1920, PI = Math.PI;
const FONT = '"Be Vietnam Pro", system-ui, sans-serif', SERIF = '"Playfair Display", Georgia, serif', MONO = '"JetBrains Mono", monospace';
const C = { ink: '#f4f0e8', ink2: '#cdc8be', ink3: '#958f86', gold: '#d6b97c', goldS: '#f1dcab', coral: '#ff7a68', pink: '#f4a3c0', ok: '#9fd8b0', ice: '#cfe6ff', red: '#ff5a48' };
const G_GOLD = [[0, '#bf9a56'], [.26, '#f7e8c3'], [.46, '#d8bb7e'], [.64, '#fff4d6'], [.82, '#c8a768'], [1, '#f1dcab']];
// màu dùng trong công thức (MathJax 3: \color{#RRGGBB} là công tắc → bọc trong {} cho gọn phạm vi)
const TX = { gold: 'F1DCAB', pink: 'F4A3C0', ok: '9FD8B0', coral: 'FF7A68' };
const cg = (s, k = 'gold') => `{\\color{#${TX[k]}}{${s}}}`;

/* ---------- tiện ích ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, a, b) => clamp((t - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eOut = t => 1 - Math.pow(1 - t, 3);
const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const eSine = t => -(Math.cos(PI * t) - 1) / 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (x, k = 0) => x.toFixed(k).replace('.', ',');
const xf = (t, t0, d = .7) => ease(prog(t, t0 - d / 2, t0 + d / 2));         // 0 → 1 quanh mốc t0
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

/* =====================================================================
   1. TOÁN — mặt cắt qua trục: O tâm miệng cốc, Oy là trục.  (P): y = 10 − (5/8)x²
   Nón tiếp xúc (P) tại hoành độ a: H = 10 + 5a²/8, r = (a² + 16)/(2a), V = 5π(a² + 16)³/(96a²)
   ===================================================================== */
const R0 = 4, h0 = 10, k0 = h0 / (R0 * R0);
const yP = x => h0 - k0 * x * x;
const coneAt = a => { const Hh = h0 + k0 * a * a; return { H: Hh, r: Hh / (2 * k0 * a) }; };
const vol = (r, Hh) => PI * r * r * Hh / 3;
const Va = a => { const c = coneAt(a); return vol(c.r, c.H); };
const A_MIN = R0 / Math.SQRT2, CM = coneAt(A_MIN);      // a = 2√2 → H = 15, r = 3√2
const A0 = 2;                                            // nón minh họa: a = 2 → H = 12,5; r = 5
const HK = { H: 10, r: 5 }, X_CUT = 3.2, Y_CUT = yP(3.2); // nón "cao bằng cốc": cắt (P) tại (±3,2; 3,6)

/* =====================================================================
   2. DÒNG THỜI GIAN (giây) — mọi mốc lấy từ lời dẫn
   ===================================================================== */
const TL = window.TL, SC = {}; TL.scenes.forEach(s => { SC[s.id] = s; });
const c1 = SC.cat.cues, c2 = SC.khit.cues, c3 = SC.hr.cues, c4 = SC.the_tich.cues, c5 = SC.dao_ham.cues,
  c6 = SC.ket_qua.cues, c7 = SC.casio.cues, c8 = SC.bay.cues, c9 = SC.bi_mat.cues, CO = TL.outro.cues;
const T_END = TL.end, OUT0 = TL.outro.t0;
const PL0 = c1.sec, PL1 = c1.sec + 1.7;                  // mặt phẳng cắt dâng từ mặt bàn lên
const SW0 = c1.sec + .3, SW1 = c1.axes - .12;            // camera quay về chính diện mặt cắt
const X1 = c1.axes;                                      // 3D → mặt cắt 2D
const P_DH = SC.dao_ham.t0, P_KQ = SC.ket_qua.t0, P_CA = SC.casio.t0, P_BAY = SC.bay.t0, P_BM = SC.bi_mat.t0;
const SWA = [c4.sw, c4.sw + .7, c4.sw + 3.1, c4.sw + 4.1]; // kéo a: 2 → 1,5 → 4 → 2,55
function aBoard(t) {
  if (t < SWA[0]) return A0;
  if (t < SWA[1]) return lerp(A0, 1.5, ease(prog(t, SWA[0], SWA[1])));
  if (t < SWA[2]) return lerp(1.5, 4, eSine(prog(t, SWA[1], SWA[2])));
  return lerp(4, 2.55, ease(prog(t, SWA[2], SWA[3])));
}
const KEYS = [[c7.tbl + .55, 'MENU'], [c7.tbl + .95, '8'], [c7.rng + .35, '1'], [c7.rng + .6, '='], [c7.rng + 1.0, '4'], [c7.rng + 1.25, '='],
  [c7.rng + 1.65, '0'], [c7.rng + 1.8, '.'], [c7.rng + 1.95, '2'], [c7.rng + 2.1, '5'], [c7.rng + 2.35, '=']];
const ST = { bad: c2.bad + 1.15, x3: c7.x3 + .9, b284: c8.b0 + .55, b262: c8.b1 + 2.3, b335: c8.b3 + 2.75 };   // các cú đóng dấu
const SHAKES = [[ST.bad, 18], [ST.x3, 13], [ST.b284, 13], [ST.b262, 16], [ST.b335, 16]];

// sự kiện âm thanh (xuất cho sfx-loi-giai.py)
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });
{
  ev(.05, 'open', { d: 1.3 }); ev(c1.s - .1, 'title');
  ev(PL0, 'rise', { d: PL1 - PL0 }); ev(SW0 + .1, 'whoosh', { d: SW1 - SW0 });
  ev(PL1 - .35, 'pop', { n: 0 }); ev(PL1 - .1, 'pop', { n: 2 });
  ev(X1 - .05, 'flash'); ev(X1 + .05, 'draw', { d: .75 });
  ev(c1.eq - .1, 'card'); ev(c1.eq + .55, 'pop', { n: 1 }); ev(c1.eq + .95, 'pop', { n: 3 }); ev(c1.eq + 1.7, 'row'); ev(c1.eq2, 'row'); ev(c1.eq2 + .2, 'ding', { f: 1318.51 });
  ev(c2.q, 'title'); ev(c2.bad + .2, 'draw', { d: .7 }); ev(c2.bad + 1.0, 'pop', { n: 4 }); ev(ST.bad, 'stamp'); ev(c2.bad + .3, 'card');
  ev(c2.tan + .3, 'draw', { d: 1.1 }); ev(c2.tan + .4, 'pop', { n: 2 }); ev(c2.tan + .2, 'row'); ev(c2.tan + 1.6, 'tick'); ev(c2.k, 'row'); ev(c2.k + .2, 'sweep', { d: 1.0 });
  ev(c3.line - .1, 'title'); ev(c3.line, 'card'); ev(c3.line + .25, 'draw', { d: .8 });
  ev(c3.H, 'row'); ev(c3.H + .15, 'pop', { n: 3 }); ev(c3.H + .35, 'draw', { d: .55 }); ev(c3.r, 'row'); ev(c3.r + .15, 'pop', { n: 1 }); ev(c3.r + .35, 'draw', { d: .55 }); ev(c3.r + 1.8, 'tick');
  ev(c4.v - .1, 'title'); ev(c4.v, 'card'); ev(c4.va, 'row'); ev(c4.va + .2, 'ding', { f: 1567.98 });
  ev(c4.sw - .05, 'card'); ev(SWA[0], 'slide', { d: SWA[1] - SWA[0] }); ev(SWA[1], 'sweep', { d: SWA[2] - SWA[1] }); ev(SWA[2] + .35, 'hmm');
  ev(P_DH, 'whoosh', { d: .6 }); ev(c5.u, 'card'); ev(c5.u + 1.6, 'row'); ev(c5.d, 'card'); ev(c5.d + 2.4, 'row'); ev(c5.z, 'row'); ev(c5.z + .25, 'ding', { f: 1318.51 });
  ev(c5.bbt, 'draw', { d: .6 }); ev(c5.bbt + .35, 'tick'); ev(c5.bbt + .65, 'tick'); ev(c5.bbt + .95, 'sweep', { d: .7 }); ev(c5.bbt + 1.75, 'pop', { n: 4 });
  ev(P_KQ - .1, 'whoosh', { d: .7 }); ev(P_KQ + .2, 'morph', { d: 1.15 }); ev(c6.H + .1, 'draw', { d: .6 }); ev(c6.r + .1, 'draw', { d: .5 }); ev(c6.r + .6, 'pop', { n: 2 });
  ev(c6.V, 'card'); ev(c6.num, 'count', { d: .7 }); ev(c6.ans, 'fanfare'); ev(c6.B, 'pop', { n: 4 }); ev(c6.B + .05, 'chime');
  ev(P_CA - .1, 'whoosh', { d: .6 }); KEYS.forEach(([t]) => ev(t, 'key'));
  ev(c7.tbl + 1.1, 'row'); ev(c7.min, 'scroll', { d: .8 }); ev(c7.min + .95, 'ding', { f: 1567.98 }); ev(ST.x3, 'stamp');
  ev(P_BAY - .1, 'whoosh', { d: .6 }); ev(c8.b0 + .1, 'card'); ev(ST.b284, 'stamp'); ev(c8.b1, 'card'); ev(ST.b262, 'stamp'); ev(c8.b3, 'card'); ev(ST.b335, 'stamp');
  ev(P_BM - .1, 'whoosh', { d: .7 }); ev(c9.wow, 'title'); ev(c9.half, 'pop', { n: 1 }); ev(c9.half + .2, 'draw', { d: .5 }); ev(c9.h15, 'draw', { d: .6 }); ev(c9.ty, 'card'); ev(c9.ty + .3, 'shimmer'); ev(c9.ty + 1.8, 'row');
  ev(OUT0 - .55, 'riser', { d: .55 }); ev(OUT0, 'chime'); ev(OUT0 + .95, 'scan', { d: 1.25 }); ev(OUT0 + 2.25, 'beep'); ev(CO.cmt, 'pop', { n: 3 });
}

/* =====================================================================
   3. CẢNH 3D (giống đoạn mở đầu)
   ===================================================================== */
const cv = document.getElementById('c'), main = cv.getContext('2d');
let ctx = main;
const lay = document.createElement('canvas'); lay.width = W; lay.height = H; const layx = lay.getContext('2d');
const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 500);
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose(); }

function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

scene.background = ctex(256, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#040405'); gr.addColorStop(.42, '#0f0c0a'); gr.addColorStop(.62, '#1b1510'); gr.addColorStop(1, '#0a0806');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog(0x0c0a08, 95, 210);
{
  const tex = ctex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const r = rnd(21);
  for (let i = 0; i < 22; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color().setHSL(.08 + r() * .06, .7, .55 + r() * .25), transparent: true, opacity: .06 + r() * .16, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m); const sc = 2.5 + r() * 6;
    s.scale.set(sc, sc, 1); s.position.set(-55 + r() * 110, 4 + r() * 34, -60 - r() * 40); scene.add(s);
  }
}
const woodTex = ctex(1024, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5b3a22'); gr.addColorStop(.5, '#6d4629'); gr.addColorStop(1, '#583820');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rnd(5);
  for (let i = 0; i < 260; i++) {
    const y0 = r() * h, a = .04 + r() * .14, ph = r() * 6.28, ph2 = r() * 6.28, amp = 2 + r() * 7;
    g.strokeStyle = r() < .5 ? `rgba(38,20,8,${a})` : `rgba(140,96,58,${a * .7})`; g.lineWidth = .6 + r() * 2.4;
    g.beginPath();
    for (let x = -10; x <= w + 10; x += 8) { const y = y0 + amp * Math.sin(x * .006 + ph) + 2.5 * Math.sin(x * .031 + ph2); x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const cx = r() * w, cy = r() * h;
    for (let j = 9; j > 0; j--) { g.strokeStyle = `rgba(35,18,7,${.05 + j * .012})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cy, 6 + j * 7, 3 + j * 2.6, 0, 0, 7); g.stroke(); }
  }
  g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(0, h * .5 - 1, w, 2);
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);
const table = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: .62, metalness: 0, clearcoat: .12, clearcoatRoughness: .45, envMapIntensity: .05, specularIntensity: .35 }));
table.rotation.x = -PI / 2; table.receiveShadow = true; scene.add(table);
const blinds = ctex(512, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate(-.42); g.shadowColor = '#fff'; g.shadowBlur = 18;
  for (let i = -9; i <= 9; i++) { g.fillStyle = i % 3 === 0 ? '#ffffff' : '#f3e7d4'; g.fillRect(-w, i * 44 - 13, 2 * w, 26 + (i % 2) * 6); }
  g.restore();
  const v = g.createRadialGradient(w / 2, h / 2, w * .15, w / 2, h / 2, w * .5); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
});
const sun = new THREE.SpotLight(0xffd4a0, 9000, 0, .5, .45, 2);
sun.position.set(-30, 38, 20); sun.target.position.set(1.5, 2, -1); sun.map = blinds;
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .03;
sun.shadow.camera.near = 20; sun.shadow.camera.far = 110; sun.shadow.focus = .9;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xffe9cf, 0x2a1a0e, .32));
const fill = new THREE.DirectionalLight(0xffe2bf, .55); fill.position.set(18, 10, 26); scene.add(fill);
const rim = new THREE.DirectionalLight(0xd4ddff, 1.1); rim.position.set(-6, 34, -14); scene.add(rim);

const fresnel = (color, power, inten) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(color) }, uP: { value: power }, uI: { value: inten } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform vec3 uC; uniform float uP; uniform float uI; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),uP); gl_FragColor = vec4(uC*f*uI, f*uI); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
});
// cốc thủy tinh parabol (úp ngược)
const TH = .2;
const CUP_P = [], CUP_O = [];
{
  const n = 80, Ri = R0 - TH, hi = h0 - TH;
  for (let i = 0; i <= n; i++) { const x = Ri * i / n; CUP_P.push(new THREE.Vector2(x, hi * (1 - x * x / (Ri * Ri)))); }
  for (let i = n; i >= 0; i--) { const x = R0 * i / n; const v = new THREE.Vector2(x, yP(x)); CUP_P.push(v); CUP_O.push(v); }
}
const glass = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: .03, transmission: 1, thickness: .35, ior: 1.5, envMapIntensity: 1.5,
  clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, attenuationColor: new THREE.Color(0xe2f0ff), attenuationDistance: 2.4
});
const cup = new THREE.Mesh(new THREE.LatheGeometry(CUP_P, 160), glass); scene.add(cup);
const cupGlow = new THREE.Mesh(new THREE.LatheGeometry(CUP_O, 160), fresnel(0xdcecff, 2.4, .55)); cupGlow.renderOrder = 4; scene.add(cupGlow);
const cupRim = new THREE.Mesh(new THREE.TorusGeometry(R0 - TH / 2, TH * .6, 14, 180), new THREE.MeshPhysicalMaterial({ color: 0xf2f8ff, roughness: .05, transmission: .7, thickness: .2, ior: 1.5, clearcoat: 1, envMapIntensity: 1.8 }));
cupRim.rotation.x = PI / 2; cupRim.position.y = TH * .3; scene.add(cupRim);
const caustic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: .11,
  map: ctex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,230,190,1)'); gr.addColorStop(.25, 'rgba(255,215,160,.5)'); gr.addColorStop(.6, 'rgba(255,200,140,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); })
}));
caustic.rotation.x = -PI / 2; caustic.rotation.z = -.55; caustic.position.set(5.2, .03, -3.4); caustic.scale.set(9, 4.2, 1); scene.add(caustic);
// nón "x-quang": trong suốt + đường sinh vàng kim
const coneProfile = []; for (let i = 0; i <= 48; i++) coneProfile.push(new THREE.Vector2(1 - i / 48, i / 48));
const unitCone = new THREE.LatheGeometry(coneProfile, 180);
const xray = new THREE.Group(); scene.add(xray);
const xBody = new THREE.Group(); xray.add(xBody);
const paper = (side, op) => new THREE.MeshPhysicalMaterial({ color: 0xead6aa, roughness: .7, transparent: true, opacity: op, side, depthWrite: false, sheen: .6, sheenColor: new THREE.Color(0xd6b97c), envMapIntensity: .8 });
const xBack = new THREE.Mesh(unitCone, paper(THREE.BackSide, .1)); xBack.renderOrder = 1;
const xFront = new THREE.Mesh(unitCone, paper(THREE.FrontSide, .17)); xFront.renderOrder = 7;
const xGlow = new THREE.Mesh(unitCone, fresnel(0xf1dcab, 2.0, .75)); xGlow.renderOrder = 7;
const LMs = [];
const LM = (color, lw, op) => { const m = new LineMaterial({ color, linewidth: lw, transparent: true, opacity: op, depthWrite: false, toneMapped: false }); m.resolution.set(W, H); LMs.push(m); return m; };
const genGeo = new LineSegmentsGeometry();
{ const p = []; for (let i = 0; i < 18; i++) { const t = i / 18 * 2 * PI; p.push(0, 1, 0, Math.cos(t), 0, Math.sin(t)); } genGeo.setPositions(p); }
const gens = new LineSegments2(genGeo, LM(0xe6cf9c, 1.6, .55)); gens.renderOrder = 8;
const baseG = new LineGeometry(); { const p = []; for (let i = 0; i <= 180; i++) { const t = i / 180 * 2 * PI; p.push(Math.cos(t), .004, Math.sin(t)); } baseG.setPositions(p); }
const baseL = new Line2(baseG, LM(0xf1dcab, 3, .9)); baseL.renderOrder = 8;
xBody.add(xBack, xFront, xGlow, gens, baseL);
const apexDot = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false })); xray.add(apexDot);
const ringCore = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ color: 0xfff1c8, toneMapped: false }));
const ringHalo = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
ringCore.rotation.x = ringHalo.rotation.x = PI / 2; ringCore.renderOrder = 9; ringHalo.renderOrder = 9;
xray.add(ringCore, ringHalo);
let ringKey = '';
function setRing(a) {
  const k = a.toFixed(4); if (k === ringKey) return; ringKey = k;
  ringCore.geometry && ringCore.geometry.dispose(); ringHalo.geometry && ringHalo.geometry.dispose();
  ringCore.geometry = new THREE.TorusGeometry(a * 1.004, .07, 10, 200); ringHalo.geometry = new THREE.TorusGeometry(a * 1.004, .26, 10, 200);
  ringCore.position.y = ringHalo.position.y = yP(a);
}
// mặt phẳng cắt đứng qua trục: dâng dần từ mặt bàn, mép trên sáng
const CUT_W = 7.4;
const cutGrp = new THREE.Group(); scene.add(cutGrp);
const cutGeo = new THREE.PlaneGeometry(1, 1); cutGeo.translate(0, .5, 0);
const cutMat = new THREE.MeshBasicMaterial({ color: 0xfff0d2, transparent: true, opacity: .085, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false });
const cutPlane = new THREE.Mesh(cutGeo, cutMat); cutPlane.renderOrder = 3; cutGrp.add(cutPlane);
const bandGeo = new THREE.PlaneGeometry(1, 1); bandGeo.translate(0, -.5, 0);
const band = new THREE.Mesh(bandGeo, new THREE.MeshBasicMaterial({
  map: ctex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,226,168,1)'); gr.addColorStop(1, 'rgba(255,226,168,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }),
  transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false
}));
band.renderOrder = 3; cutGrp.add(band);
const edgeG = new LineGeometry(); edgeG.setPositions([-1, 0, 0, 1, 0, 0]);
const edgeM = LM(0xffe7b8, 4, .95); edgeM.depthTest = false;
const edge = new Line2(edgeG, edgeM); edge.renderOrder = 10; cutGrp.add(edge);
function setCut(yc, a) {
  cutGrp.visible = a > .01 && yc > .02;
  cutPlane.scale.set(2 * CUT_W, yc, 1); band.scale.set(2 * CUT_W, Math.min(1.8, yc), 1); band.position.y = yc;
  edge.scale.set(CUT_W, 1, 1); edge.position.y = yc;
  cutMat.opacity = .085 * a; band.material.opacity = .45 * a; edgeM.opacity = .95 * a;
}

/* ---------- camera ---------- */
const F = (H / 2) / Math.tan(15 * PI / 180);            // tiêu cự (px) với góc nhìn dọc 30°
const BS = 46, BOX = 540, BOY = 1100;                    // mặt cắt 2D: 46 px/cm, gốc O tại (540; 1100)
const D_B = F / BS, TY_B = (BOY - H / 2) / BS;           // camera chính diện cho khớp đúng mặt cắt 2D
// [t, tâm y, khoảng cách, góc phương vị, góc ngẩng]
const CAM_A = [[0, 6.3, 64, .66, .21], [PL0, 6.3, 66, .55, .18], [SW0, 6.2, 67, .5, .16], [SW1, TY_B, D_B, 0, 0]];
const CAM_B = [[P_KQ - .5, 3.3, 84, .36, .2], [P_KQ + 1.6, 2.8, 81, .6, .18], [P_CA + .5, 2.7, 81, 1.0, .17]];
const CAM_C = [[P_BM - .5, 3.2, 84, 1.45, .13], [OUT0, 3.0, 81, 2.1, .15], [T_END, 3.4, 79, 2.75, .17]];
function keyed(K, t) {
  if (t <= K[0][0]) return K[0].slice(1);
  for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const e = ease(prog(t, K[i][0], K[i + 1][0])); return K[i].slice(1).map((v, j) => lerp(v, K[i + 1][j + 1], e)); }
  return K[K.length - 1].slice(1);
}
let CAM_AZ = 0;
function setCamera(t) {
  const K = t < X1 + 1 ? CAM_A : t < P_CA + 1 ? CAM_B : CAM_C;
  const [ty, d, az, el] = keyed(K, t);
  CAM_AZ = az;
  camera.position.set(d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), d * Math.cos(el) * Math.cos(az));
  camera.lookAt(0, ty, 0);
  camera.updateMatrixWorld();
}
function updateScene(t) {
  const phA = t < X1 + 1, phB = !phA && t < P_CA + 1;
  const a = phA ? A0 : phB ? lerp(A0, A_MIN, ease(prog(t, P_KQ + .15, P_KQ + 1.35))) : A_MIN;
  const c = coneAt(a);
  xBody.scale.set(c.r, c.H, c.r); apexDot.position.y = c.H; setRing(a);
  const pul = phA ? 0 : .5 + .5 * Math.sin(t * 5.5);
  ringHalo.material.opacity = .3 + .24 * pul;
  setCut(14.6 * ease(prog(t, PL0, PL1)), phA ? 1 - prog(t, X1, X1 + .5) : 0);
  setCamera(t);
}
const P3 = new THREE.Vector3();
function proj(x, y, z = 0) { P3.set(x, y, z).project(camera); return [(P3.x * .5 + .5) * W, (-P3.y * .5 + .5) * H]; }
const sideV = () => [Math.cos(CAM_AZ), -Math.sin(CAM_AZ)];   // hướng "sang phải màn hình" trên mặt bàn

/* =====================================================================
   4. LỚP 2D: chữ, thẻ, công thức
   ===================================================================== */
function txt(s, x, y, o = {}) {
  const g = ctx; g.save();
  g.font = `${o.it ? 'italic ' : ''}${o.w || 600} ${o.size || 48}px ${o.font || FONT}`;
  g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.letterSpacing = (o.ls || 0) + 'px';
  g.globalAlpha = clamp(o.a ?? 1);
  g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sc) g.scale(o.sc, o.sc);
  let fill = o.fill || C.ink;
  if (o.gold) { const w = g.measureText(s).width, x0 = g.textAlign === 'left' ? 0 : g.textAlign === 'right' ? -w : -w / 2; const gr = g.createLinearGradient(x0, 0, x0 + w, 0); G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c)); fill = gr; }
  if (o.shadow !== false) { g.shadowColor = o.shadow || 'rgba(0,0,0,.75)'; g.shadowBlur = o.blur ?? 18; g.shadowOffsetY = 2; }
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || 8; g.strokeStyle = o.stroke; g.strokeText(s, 0, 0); }
  g.fillStyle = fill; g.fillText(s, 0, 0);
  g.restore();
}
function tw(s, o = {}) { ctx.save(); ctx.font = `${o.it ? 'italic ' : ''}${o.w || 600} ${o.size || 48}px ${o.font || FONT}`; ctx.letterSpacing = (o.ls || 0) + 'px'; const w = ctx.measureText(s).width; ctx.restore(); return w; }
function rich(parts, x, y, base = {}) {
  const ws = parts.map(([s, o]) => tw(s, { ...base, ...o })), tot = ws.reduce((a, b) => a + b, 0);
  let cx = x - tot / 2;
  parts.forEach(([s, o], i) => { txt(s, cx, y, { ...base, ...o, align: 'left' }); cx += ws[i]; });
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function glassCard(x, y, w, h, o = {}) {
  const g = ctx; g.save(); g.globalAlpha = clamp(o.a ?? 1);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 18;
  rrect(x, y, w, h, o.r || 34); g.fillStyle = o.bg || 'rgba(14,13,15,.86)'; g.fill(); g.shadowColor = 'transparent';
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.4, 'rgba(255,255,255,.015)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 2; g.strokeStyle = o.border || 'rgba(236,232,224,.16)'; g.stroke();
  if (o.goldTop) { const gl = g.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(214,185,124,0)'); gl.addColorStop(.5, o.topCol || 'rgba(241,220,171,.95)'); gl.addColorStop(1, 'rgba(214,185,124,0)'); g.strokeStyle = gl; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 60, y + 1); g.lineTo(x + w - 60, y + 1); g.stroke(); }
  g.restore();
}
function pill(s, x, y, o = {}) {
  const size = o.size || 34, w = tw(s, { size, w: o.w || 700, font: o.font, ls: o.ls }) + size * 1.3, h = size * 1.75;
  ctx.save(); ctx.globalAlpha = clamp(o.a ?? 1); ctx.translate(x, y); if (o.sc) ctx.scale(o.sc, o.sc); if (o.rot) ctx.rotate(o.rot);
  rrect(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = o.bg || 'rgba(20,18,16,.85)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = o.border || C.gold; ctx.stroke();
  ctx.restore();
  txt(s, x, y + 1, { size, w: o.w || 700, font: o.font, fill: o.color || C.ink, a: o.a, sc: o.sc, rot: o.rot, ls: o.ls, shadow: false });
}
// thẻ trượt lên: trả về [alpha, dy, scale]
const appear = (t, t0, t1, d = .55) => { const p = eOut(prog(t, t0, t0 + d)), q = t1 ? ease(prog(t, t1 - .3, t1)) : 0; return [p * (1 - q), (1 - p) * 70 + q * -34, .9 + .1 * eBack(prog(t, t0, t0 + d))]; };

/* ---------- công thức: MathJax → SVG → ảnh vẽ lên canvas (cách của Câu 10) ---------- */
const MATH = new Map(), MATH_PENDING = [];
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
function mlayout(s, o = {}) {
  const size = o.size || 40, ms = o.ms || Math.round(size * 1.12), col = o.color || C.ink, mc = o.mc || col;
  const segs = []; let tw0 = 0, asc = size * .78, desc = size * .26;
  s.split('$').forEach((p, i) => {
    if (!p) return;
    if (i % 2) {
      const M = needMath(p, mc, ms);
      const w = M ? M.w : p.length * ms * .42;
      segs.push({ M, w }); tw0 += w;
      if (M) { asc = Math.max(asc, M.asc); desc = Math.max(desc, M.h - M.asc); }
    } else {
      for (const q of p.split(/(\[\[.*?\]\])/)) {
        if (!q) continue;
        const hl = q.startsWith('[[');
        const str = hl ? q.slice(2, -2) : q;
        const font = `${hl ? 800 : (o.w || 600)} ${size}px ${FONT}`;
        ctx.save(); ctx.font = font; ctx.letterSpacing = '0px'; const w = ctx.measureText(str).width; ctx.restore();
        segs.push({ s: str, font, hl, w }); tw0 += w;
      }
    }
  });
  return { segs, tw: tw0, asc, desc, o };
}
function mdraw(L, x, y, o = {}) {            // y = đường chân chữ
  const a = o.a ?? 1; if (a <= 0.003) return;
  const align = o.align || 'center';
  let cx = align === 'center' ? x - L.tw / 2 : align === 'right' ? x - L.tw : x;
  const g = ctx; g.save(); g.globalAlpha = clamp(a);
  if (o.sc !== undefined && o.sc !== 1) { g.translate(x, y); g.scale(o.sc, o.sc); g.translate(-x, -y); }
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur || 14; }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.letterSpacing = '0px';
  for (const sg of L.segs) {
    if (sg.M !== undefined) { if (sg.M) g.drawImage(sg.M.img, cx, y - sg.M.asc, sg.M.w, sg.M.h); }
    else { g.font = sg.font; g.fillStyle = sg.hl ? (L.o.hl || C.goldS) : (L.o.color || C.ink); g.fillText(sg.s, cx, y); }
    cx += sg.w;
  }
  g.restore();
}
function mtext(s, x, y, o = {}) { const L = mlayout(s, o); mdraw(L, x, y + (L.asc - L.desc) / 2, o); return L; }   // y = tâm dòng

// thẻ công thức: các dòng hiện dần (trượt lên + rõ dần), thẻ cao dần theo số dòng — không có khung trống chờ sẵn
// rows: [{t, s, size, ms, col, mc, box: 'gold'|'ok'|'coral', tOut}]
function fcard(t, y, rows, t1, o = {}) {
  const x = o.x ?? 90, w = o.w ?? 900;
  const [a, dy, sc] = appear(t, rows[0].t - .12, t1, .6);
  if (a <= .01) return;
  const padY = o.padY ?? 26, gap = o.gap ?? 14;
  const its = rows.map(r => {
    const L = mlayout(r.s, { size: r.size || 38, ms: r.ms || 44, color: r.col || C.ink, mc: r.mc || r.col || C.ink, w: r.w || 500, hl: r.hl || C.goldS });
    const v = ease(prog(t, r.t, r.t + .45)) * (1 - ease(prog(t, r.tOut ?? 1e9, (r.tOut ?? 1e9) + .4)));
    return { r, L, v, h: L.asc + L.desc + (r.box ? 24 : 0) };
  });
  let hh = 2 * padY - gap; for (const it of its) hh += (it.h + gap) * it.v;
  hh = Math.max(hh, 2 * padY);
  const cx = x + w / 2, cy = y + dy + hh / 2;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  glassCard(x, y + dy, w, hh, { a, goldTop: true, topCol: o.topCol });
  let yy = y + dy + padY;
  for (const it of its) {
    if (it.v <= .001) continue;
    const ra = a * clamp(it.v * 1.3), lift = (1 - it.v) * 20;
    if (it.r.box) {
      const col = C[it.r.box] || C.goldS;
      ctx.save(); ctx.globalAlpha = ra; rrect(x + 34, yy + lift, w - 68, it.h, 16); ctx.fillStyle = hexA(col, .1); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = hexA(col, .55); ctx.stroke(); ctx.restore();
    }
    mdraw(it.L, it.r.align === 'left' ? x + 56 : cx, yy + (it.r.box ? 12 : 0) + it.L.asc + lift, { a: ra, align: it.r.align || 'center' });
    yy += (it.h + gap) * it.v;
  }
  ctx.restore();
}
// nhãn có khung + đường dẫn tới điểm (đường dẫn không cắt qua chữ)
function callout(px, py, dx, dy, s, t0, t, o = {}) {
  const p = prog(t, t0, t0 + .3), q = prog(t, t0 + .15, t0 + .55), a = (o.a ?? 1) * (1 - prog(t, o.t1 ?? 1e9, (o.t1 ?? 1e9) + .35));
  if (p <= 0 || a <= .01) return;
  const col = o.col || C.goldS;
  const L = mlayout(s, { size: o.size || 32, ms: o.ms || 36, color: o.tc || C.ink, mc: o.mc || o.tc || C.ink, w: 600, hl: o.hl || col });
  const bw = L.tw + 30, bh = L.asc + L.desc + 20;
  const bx = dx >= 0 ? px + dx : px + dx - bw, by = py + dy - bh / 2;
  const ex = dx >= 0 ? bx : bx + bw, ey = by + bh / 2;
  const g = ctx; g.save(); g.globalAlpha = a * .9; g.strokeStyle = col; g.lineWidth = 2;
  g.beginPath(); g.moveTo(px, py); g.lineTo(lerp(px, ex, eOut(p)), lerp(py, ey, eOut(p))); g.stroke(); g.restore();
  if (q <= 0) return;
  const qa = a * clamp(q * 2), sc = lerp(.85, 1, eBack(q));
  g.save(); g.globalAlpha = qa; g.translate(bx + bw / 2, by + bh / 2); g.scale(sc, sc); g.translate(-(bx + bw / 2), -(by + bh / 2));
  rrect(bx, by, bw, bh, 12); g.fillStyle = 'rgba(14,13,15,.9)'; g.fill(); g.lineWidth = 2; g.strokeStyle = col; g.stroke();
  g.restore();
  mdraw(L, bx + bw / 2, by + 10 + L.asc, { a: qa });
}
function dot(X, Y, col, r = 9, a = 1, halo = 0) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a);
  if (halo > 0) { const gr = g.createRadialGradient(X, Y, 0, X, Y, r * 4.5); gr.addColorStop(0, hexA(col, .5 * halo)); gr.addColorStop(1, hexA(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r * 4.5, 0, 7); g.fill(); }
  g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
  g.shadowBlur = 0; g.lineWidth = 2.5; g.strokeStyle = '#0b0b0d'; g.stroke();
  g.restore();
}
function stampTxt(s, x, y, t, t0, t1, o = {}) {
  if (t < t0 || t > t1) return;
  const inP = prog(t, t0, t0 + .22), outP = prog(t, t1 - .3, t1);
  txt(s, x, y, { size: o.size || 120, w: 800, fill: o.fill || '#ff4a3a', stroke: '#ffffff', sw: o.sw || 12, rot: o.rot ?? -.12, sc: lerp(1.9, 1, eBack(inP)) * (1 - .3 * outP), a: clamp(inP * 4) * (1 - outP), blur: 30 });
}

/* ---------- nhận diện: biểu tượng quỹ đạo + tên ---------- */
function orbMark(x, y, s, a, t) {
  const g = ctx; g.save(); g.globalAlpha = a; g.translate(x, y);
  const sp = g.createRadialGradient(-s * .3, -s * .35, s * .1, 0, 0, s); sp.addColorStop(0, '#3a3a40'); sp.addColorStop(1, '#0b0b0d');
  g.fillStyle = sp; g.beginPath(); g.arc(0, 0, s * .62, 0, 7); g.fill();
  g.lineWidth = s * .09;
  const r1 = g.createLinearGradient(-s, 0, s, 0); r1.addColorStop(0, '#b7b3ab'); r1.addColorStop(.5, '#fdfbf6'); r1.addColorStop(1, '#bcb8b0');
  g.strokeStyle = r1; g.beginPath(); g.ellipse(0, 0, s * 1.15, s * .38, -.38 + .05 * Math.sin(t), 0, 7); g.stroke();
  const r2 = g.createLinearGradient(-s, 0, s, 0); G_GOLD.forEach(([p, c]) => r2.addColorStop(p, c));
  g.strokeStyle = r2; g.beginPath(); g.ellipse(0, 0, s * 1.02, s * .3, .62 + .05 * Math.cos(t * .8), 0, 7); g.stroke();
  g.restore();
}
// tên tác giả: cả tên một kiểu chữ (Be Vietnam Pro, chữ đứng), không trộn chữ nghiêng có chân
const BRAND = 'Nguyễn Hữu Nhân', BRAND_O = { w: 400, ls: .5 };
function brandW(sc = 1) { return 68 * sc + tw(BRAND, { ...BRAND_O, size: 36 * sc }); }
function brand(x, y, a, t, sc = 1) {
  if (a <= .01) return;
  orbMark(x + 26 * sc, y, 24 * sc, a, t);
  txt(BRAND, x + 68 * sc, y + 1, { ...BRAND_O, size: 36 * sc, align: 'left', a });
}

/* =====================================================================
   5. MẶT CẮT 2D (Bước 1 → Bước 4)
   ===================================================================== */
let B = { s: BS, ox: BOX, oy: BOY }, PERSP = false;
function boardAt(t) { const z = ease(prog(t, c4.sw - .3, c4.sw + .7)); return { s: lerp(BS, 34, z), ox: BOX, oy: lerp(BOY, 1078, z) }; }
function P2(x, y) { return PERSP ? proj(x, y, 0) : [B.ox + B.s * x, B.oy - B.s * y]; }
function polyline(pts, col, lw, a, o = {}) {
  if (a <= .01 || pts.length < 2) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = P2(x, y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
  if (o.dash) g.setLineDash(o.dash);
  if (o.glow) { g.shadowColor = col; g.shadowBlur = o.glow; }
  g.strokeStyle = col; g.lineWidth = lw; g.stroke();
  g.restore();
}
function fillPts(pts, col, a) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.beginPath();
  pts.forEach(([x, y], i) => { const [X, Y] = P2(x, y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fillStyle = col; g.fill(); g.restore();
}
const parPts = (x0, x1, n = 80) => { const p = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); p.push([x, yP(x)]); } return p; };
// tam giác (mặt cắt của nón) vẽ dần từ đỉnh xuống: p ∈ [0, 1]
function triangle(Hh, r, col, a, p = 1, o = {}) {
  if (a <= .01 || p <= 0) return;
  const q = clamp(p * 1.25), e = clamp((p - .8) / .2);
  polyline([[-r * q, Hh * (1 - q)], [0, Hh], [r * q, Hh * (1 - q)]], col, o.lw || 4.5, a, { glow: o.glow ?? 10 });
  if (e > 0) polyline([[-r, 0], [r, 0]], col, o.lw || 4.5, a * e, { glow: o.glow ?? 10 });
  if (o.fill && p >= 1) fillPts([[-r, 0], [0, Hh], [r, 0]], o.fill, a);
}
function drawGrid(ax) {
  const g = ctx; g.save(); g.lineWidth = 1;
  const yTop = Math.min(20, (B.oy - 350) / B.s);
  for (let x = -9; x <= 9; x++) {
    g.globalAlpha = ax * (x % 5 === 0 ? .1 : .045); g.strokeStyle = '#ece8e0';
    const [X, Y0] = P2(x, -.9), [, Y1] = P2(x, yTop); g.beginPath(); g.moveTo(X, Y0); g.lineTo(X, Y1); g.stroke();
  }
  for (let y = 0; y <= yTop; y++) {
    g.globalAlpha = ax * (y % 5 === 0 ? .1 : .045); g.strokeStyle = '#ece8e0';
    const [X0, Y] = P2(-9, y), [X1b] = P2(9, y); g.beginPath(); g.moveTo(X0, Y); g.lineTo(X1b, Y); g.stroke();
  }
  g.restore();
}
function arrowHead(X, Y, ang, col, a, s = 16) {
  const g = ctx; g.save(); g.globalAlpha = a; g.fillStyle = col; g.translate(X, Y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-s, -s * .45); g.lineTo(-s, s * .45); g.closePath(); g.fill(); g.restore();
}
function drawAxes(t, ax) {
  const yTop = Math.min(19.5, (B.oy - 360) / B.s);
  const ex = 7.8 * eOut(ax), ey = yTop * eOut(ax);
  polyline([[-ex, 0], [ex, 0]], 'rgba(236,232,224,.55)', 2.5, 1);
  polyline([[0, -.5 * ax], [0, ey]], 'rgba(236,232,224,.55)', 2.5, 1);
  if (ax > .95) {
    const [xa, ya] = P2(7.8, 0), [xb, yb] = P2(0, yTop);
    arrowHead(xa + 6, ya, 0, 'rgba(236,232,224,.7)', 1); arrowHead(xb, yb - 6, -PI / 2, 'rgba(236,232,224,.7)', 1);
    mtext('$x$', xa - 6, ya + 34, { ms: 38, mc: C.ink2, a: prog(t, X1 + .6, X1 + 1) });
    mtext('$y$', xb - 34, yb + 8, { ms: 38, mc: C.ink2, a: prog(t, X1 + .6, X1 + 1) });
    const [ox, oy] = P2(0, 0);
    mtext('$O$', ox - 30, oy + 30, { ms: 36, mc: C.ink2, a: prog(t, X1 + .5, X1 + .9) });
  }
}
// phần parabol (và tam giác) nằm dưới mép mặt phẳng cắt y = yc
function sectionReveal(yc, a, tri) {
  if (yc >= h0) polyline(parPts(-R0, R0, 120), C.pink, 5, a, { glow: 14 });
  else if (yc > 0) { const xi = Math.sqrt((h0 - yc) / k0); polyline(parPts(-R0, -xi, 40), C.pink, 5, a, { glow: 14 }); polyline(parPts(xi, R0, 40), C.pink, 5, a, { glow: 14 }); }
  if (tri && yc > 0) {
    const yy = Math.min(yc, tri.H), q = yy / tri.H;
    polyline([[-tri.r, 0], [-tri.r * (1 - q), yy]], C.goldS, 4.5, a, { glow: 10 });
    polyline([[tri.r, 0], [tri.r * (1 - q), yy]], C.goldS, 4.5, a, { glow: 10 });
    if (yc > tri.H - .01) polyline([[-tri.r, 0], [tri.r, 0]], C.goldS, 4.5, a, { glow: 10 });
    // "ngòi bút": nơi mép mặt phẳng chạm các đường
    if (yc < tri.H) for (const sx of [-1, 1]) { const [X, Y] = P2(sx * tri.r * (1 - q), yy); dot(X, Y, '#fff1c8', 6, a, 1); }
    if (yc < h0) for (const sx of [-1, 1]) { const [X, Y] = P2(sx * Math.sqrt((h0 - yc) / k0), yc); dot(X, Y, '#ffd6e4', 6, a, 1); }
  }
}
// vùng đỉnh cốc chọc ra ngoài nón cao 10: giữa (P) và hai cạnh y = 10 − 2|x|
function pokeRegion(col, a) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const x = -X_CUT + 2 * X_CUT * i / 40; pts.push([x, yP(x)]); }
  for (let i = 40; i >= 0; i--) { const x = -X_CUT + 2 * X_CUT * i / 40; pts.push([x, 10 - 2 * Math.abs(x)]); }
  fillPts(pts, col, a);
}
function graphCard(t, y, aNow, o = {}) {                   // đồ thị V(a), a ∈ [1; 4]
  const [a, dy] = appear(t, o.t0, o.t1, .55); if (a <= .01) return;
  const x = 90, w = 900, h = 340, yy = y + dy;
  glassCard(x, yy, w, h, { a, goldTop: true });
  txt('ĐỒ THỊ V(a)', x + 44, yy + 46, { size: 24, w: 600, font: MONO, fill: C.ink3, ls: 3, align: 'left', a, shadow: false });
  const v = Va(aNow);
  txt(`a = ${fmt(aNow, 2)}`, x + w - 372, yy + 47, { size: 30, w: 600, font: MONO, fill: C.ink2, align: 'left', a, shadow: false });
  txt(`V ≈ ${Math.round(v)}`, x + w - 44, yy + 47, { size: 34, w: 700, font: MONO, fill: C.goldS, align: 'right', a, shadow: false });
  const px0 = x + 80, px1 = x + w - 60, py0 = yy + 96, py1 = yy + h - 56;
  const X = u => lerp(px0, px1, (u - 1) / 3), Y = vv => lerp(py1, py0, (vv - 270) / (480 - 270));
  const g = ctx; g.save(); g.globalAlpha = a;
  g.strokeStyle = 'rgba(236,232,224,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px0, py0 - 12); g.lineTo(px0, py1); g.lineTo(px1 + 16, py1); g.stroke();
  g.restore();
  mtext('$V$', px0 - 30, py0 + 4, { ms: 34, mc: C.ink2, a });
  mtext('$a$', px1 + 30, py1, { ms: 34, mc: C.ink2, a });
  for (const [u, s] of [[1, '1'], [2, '2'], [3, '3'], [4, '4']]) txt(s, X(u), py1 + 26, { size: 24, w: 500, font: MONO, fill: C.ink3, a, shadow: false });
  const curve = (u0, u1, col, lw, al) => { if (u1 <= u0) return; g.save(); g.globalAlpha = al; g.beginPath(); for (let i = 0; i <= 100; i++) { const u = lerp(u0, u1, i / 100); i ? g.lineTo(X(u), Y(Va(u))) : g.moveTo(X(u), Y(Va(u))); } g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.stroke(); g.restore(); };
  g.save(); g.beginPath(); g.rect(px0 + 2, py0 - 16, px1 - px0 + 24, py1 - py0 + 16); g.clip();
  curve(1.02, 4, 'rgba(236,232,224,.14)', 3, a);
  // đoạn đã "đi qua" khi kéo a sáng lên, bám theo chấm
  const lo = t < SWA[1] ? aNow : 1.5, hi = t < SWA[1] ? A0 : t < SWA[2] ? Math.max(A0, aNow) : 4;
  const gr = g.createLinearGradient(px0, 0, px1, 0); gr.addColorStop(0, '#c7b8ff'); gr.addColorStop(1, '#e6cf9c');
  if (t >= SWA[0] && hi - lo > .01) curve(lo, hi, gr, 5, a);
  g.restore();
  const lab = (s, u, ddy, t0) => txt(s, X(u), Y(Va(u)) + ddy, { size: 28, w: 600, fill: C.ink2, a: a * prog(t, t0, t0 + .35), shadow: false });
  lab('nón bè', 1.6, -36, SWA[1] - .3); lab('nón cao', 3.72, -40, SWA[2] - .5);
  if (o.q && t > SWA[2] + .3) {
    const q = prog(t, SWA[2] + .3, SWA[2] + .7), cx = X(2.83), cyy = Y(Va(2.83));
    g.save(); g.globalAlpha = a * q; g.setLineDash([8, 8]); g.strokeStyle = C.gold; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cyy + 14); g.lineTo(cx, py1); g.stroke(); g.restore();
    pill('đáy ở đâu?', cx, cyy - 60, { size: 30, color: '#0d0d0f', bg: C.goldS, border: C.goldS, a: a * q, sc: lerp(1.5, 1, eBack(q)), w: 700 });
  }
  dot(X(aNow), Y(v), '#fbf8f1', 11, a, .8);
}
function drawBoard(t) {
  B = boardAt(t); PERSP = t < SW1;
  const ax = ease(prog(t, X1 - .05, X1 + .75));
  if (ax > 0) { drawGrid(ax); drawAxes(t, ax); }
  const aNow = aBoard(t), cNow = coneAt(aNow), c0 = coneAt(A0);
  // ---- mặt cắt: parabol (cốc) + tam giác (nón)
  const yc = 14.6 * ease(prog(t, PL0, PL1));
  if (t < PL1 + .05) sectionReveal(yc, 1, c0);
  else {
    fillPts(parPts(-R0, R0, 100), hexA(C.pink, .07), ax);
    polyline(parPts(-R0, R0, 140), C.pink, 5, 1, { glow: 14 });
  }
  // tam giác chính (a = 2, rồi theo a khi kéo)
  let triA = 0, triP = 1;
  if (t >= PL1 + .05 && t < c2.q + .6) triA = lerp(1, .45, ease(prog(t, c1.eq - .2, c1.eq + .4))) * (1 - ease(prog(t, c2.q, c2.q + .5)));
  if (t >= c2.tan + .3) { triA = 1; triP = 1; }
  const tanDraw = prog(t, c2.tan + .3, c2.tan + 1.3);
  if (t >= c2.tan + .3 && t < c2.tan + 1.35) {
    // vẽ từ điểm tiếp xúc M ra hai phía của cạnh nón, rồi cạnh còn lại + đáy
    const M = [aNow, yP(aNow)], S = [0, cNow.H], Bp = [cNow.r, 0], e1 = eOut(clamp(tanDraw * 1.6));
    polyline([[lerp(M[0], S[0], e1), lerp(M[1], S[1], e1)], M, [lerp(M[0], Bp[0], e1), lerp(M[1], Bp[1], e1)]], C.goldS, 4.5, 1, { glow: 10 });
    const e2 = clamp((tanDraw - .55) / .45);
    if (e2 > 0) { polyline([[0, cNow.H], [-cNow.r * e2, cNow.H * (1 - e2)]], C.goldS, 4.5, 1, { glow: 10 }); polyline([[cNow.r, 0], [lerp(cNow.r, -cNow.r, e2), 0]], C.goldS, 4.5, 1, { glow: 10 }); }
  } else if (t >= PL1 + .05 && triA > .01) triangle(cNow.H, cNow.r, C.goldS, triA, triP, { fill: hexA(C.gold, .05) });
  // ---- BƯỚC 1: nhãn
  callout(...P2(-2.7, yP(-2.7)), -150, -70, '[[parabol]] (cốc)', PL1 - .45, t, { col: C.pink, hl: C.pink, t1: c1.eq - .2 });
  callout(...P2(c0.r * .3, c0.H * .7), 90, -60, '[[tam giác cân]] (nón)', PL1 - .25, t, { col: C.goldS, t1: c1.eq - .2, size: 30, ms: 34 });
  if (t > X1 && t < c2.q + .5) {
    const fa = 1 - prog(t, c2.q, c2.q + .4);
    callout(...P2(0, 0), 30, 88, '$O$ = tâm miệng cốc', X1 + .55, t, { col: C.ink2, a: fa, t1: c1.eq - .45 });
    const ta = prog(t, c1.eq, c1.eq + .4) * fa;
    if (ta > .01) {
      for (const [xx, s] of [[4, '4'], [-4, '−4']]) { const [X, Y] = P2(xx, 0); txt(s, X, Y + 30, { size: 26, w: 500, font: MONO, fill: C.ink2, a: ta, shadow: false }); }
    }
    const [ix, iy] = P2(0, 10); dot(ix, iy, C.pink, 9, fa * prog(t, c1.eq + .5, c1.eq + .7), .8);
    callout(ix, iy, 64, -64, '$I(0;\\,10)$ đỉnh', c1.eq + .55, t, { col: C.pink, a: fa });
    for (const sx of [1, -1]) { const [X, Y] = P2(4 * sx, 0); dot(X, Y, C.pink, 9, fa * prog(t, c1.eq + .9, c1.eq + 1.1), .8); }
    const [axx, ayy] = P2(4, 0); callout(axx, ayy, 50, -62, '$A(4;\\,0)$', c1.eq + .95, t, { col: C.pink, a: fa });
  }
  // ---- BƯỚC 2: nón cao 10 thì thủng
  {
    const ra = ease(prog(t, c2.bad + .2, c2.bad + .35)) * (1 - ease(prog(t, c2.tan, c2.tan + .45)));
    if (ra > .01) {
      const p = prog(t, c2.bad + .2, c2.bad + .9);
      triangle(HK.H, HK.r, C.red, ra, p, { glow: 16 });
      const pa = prog(t, c2.bad + 1.05, c2.bad + 1.3) * ra;
      if (pa > 0) pokeRegion(hexA(C.red, .38 + .16 * Math.sin(t * 9)), pa);
      for (const sx of [-1, 1]) {
        const q = prog(t, c2.bad + .95, c2.bad + 1.15); if (q <= 0) continue;
        const [X, Y] = P2(sx * X_CUT, Y_CUT);
        const g = ctx; g.save(); g.globalAlpha = ra * q; g.strokeStyle = '#ffd2ca'; g.lineWidth = 4; g.shadowColor = C.red; g.shadowBlur = 18;
        g.beginPath(); g.arc(X, Y, 16 * lerp(1.8, 1, eBack(q)), 0, 7); g.stroke(); g.restore();
      }
      callout(...P2(X_CUT, Y_CUT), 90, 40, '$(\\pm3{,}2;\\ 3{,}6)$', c2.bad + 1.2, t, { col: C.coral, tc: '#ffd2ca', a: ra });
      const [sx, sy] = P2(0, 10);
      stampTxt('THỦNG!', sx + 250, sy - 40, t, ST.bad, c2.tan + .2, { size: 104 });
    }
  }
  // ---- điểm tiếp xúc M (từ Bước 2 đến hết Bước 4)
  if (t >= c2.tan + .35) {
    const [mx, my] = P2(aNow, yP(aNow));
    const q = prog(t, c2.tan + .35, c2.tan + .6);
    dot(mx, my, '#fff4d6', 10 * lerp(1.6, 1, eBack(q)), q, .7 + .3 * Math.sin(t * 5));
    callout(mx, my, 54, -78, '$M\\left(a;\\ 10-\\tfrac58a^2\\right)$', c2.tan + 1.55, t, { col: C.goldS, size: 28, ms: 32, t1: c4.sw - .3 });
    // tia sáng chạy dọc tiếp tuyến khi nói "hệ số góc"
    const lp = prog(t, c2.k + .2, c2.k + 1.2);
    if (lp > 0 && lp < 1) {
      const S = P2(0, cNow.H), Bq = P2(cNow.r, 0), u = eSine(lp), X = lerp(S[0], Bq[0], u), Y = lerp(S[1], Bq[1], u);
      const g = ctx; g.save(); const gr = g.createRadialGradient(X, Y, 0, X, Y, 40); gr.addColorStop(0, 'rgba(255,244,214,.95)'); gr.addColorStop(1, 'rgba(255,244,214,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, 40, 0, 7); g.fill(); g.restore();
    }
  }
  // ---- BƯỚC 3: tiếp tuyến kéo dài, H và r
  {
    const la = prog(t, c3.line + .2, c3.line + 1.0) * (1 - prog(t, c4.v, c4.v + .4));
    if (la > 0) {
      const sl = -5 * A0 / 4, y0 = c0.H, x0 = -1.0, x1 = c0.r + 1.0;
      polyline([[x0, y0 + sl * x0], [lerp(x0, x1, eOut(la)), y0 + sl * lerp(x0, x1, eOut(la))]], hexA(C.goldS, .7), 2.5, 1, { dash: [12, 10] });
    }
    const ha = prog(t, c3.H + .1, c3.H + .4) * (1 - prog(t, c4.v, c4.v + .4));
    if (ha > 0) {
      const [sx, sy] = P2(0, c0.H); dot(sx, sy, C.goldS, 9, ha, .8);
      mtext('$S$', sx + 30, sy - 22, { ms: 36, mc: C.goldS, a: ha });
      const xb = -(c0.r + 1.3), hp = eOut(prog(t, c3.H + .35, c3.H + .9));
      polyline([[xb, 0], [xb, c0.H * hp]], C.goldS, 3, ha);
      polyline([[xb, c0.H], [0, c0.H]], hexA(C.goldS, .5), 2, ha * prog(t, c3.H + .8, c3.H + 1), { dash: [8, 8] });
      for (const yy of [0, c0.H * hp]) { const [X, Y] = P2(xb, yy); const g = ctx; g.save(); g.globalAlpha = ha; g.strokeStyle = C.goldS; g.lineWidth = 3; g.beginPath(); g.moveTo(X - 14, Y); g.lineTo(X + 14, Y); g.stroke(); g.restore(); }
      const [hx, hy] = P2(xb, c0.H / 2);
      if (hp > .6) { pillBox(hx, hy, '$H$', ha * prog(t, c3.H + .7, c3.H + .95)); }
    }
    const rb = prog(t, c3.r + .1, c3.r + .4) * (1 - prog(t, c4.v, c4.v + .4));
    if (rb > 0) {
      const [bx, by] = P2(c0.r, 0); dot(bx, by, C.goldS, 9, rb, .8);
      mtext('$B$', bx + 26, by - 26, { ms: 36, mc: C.goldS, a: rb });
      const yb = -.95, rp = eOut(prog(t, c3.r + .35, c3.r + .9));
      polyline([[0, yb], [c0.r * rp, yb]], C.goldS, 3, rb);
      for (const xx of [0, c0.r * rp]) { const [X, Y] = P2(xx, yb); const g = ctx; g.save(); g.globalAlpha = rb; g.strokeStyle = C.goldS; g.lineWidth = 3; g.beginPath(); g.moveTo(X, Y - 12); g.lineTo(X, Y + 12); g.stroke(); g.restore(); }
      const [rx, ry] = P2(c0.r / 2, yb);
      if (rp > .6) pillBox(rx, ry + 2, '$r$', rb * prog(t, c3.r + .7, c3.r + .95));
    }
    const ea = prog(t, c3.r + 1.8, c3.r + 2.2) * (1 - prog(t, c4.v, c4.v + .4));
    if (ea > 0) chipM(800, 438, 'ví dụ $a = 2$: $H = 12{,}5$; $r = 5$', ea);
  }
  // ---- BƯỚC 4: dấu ? khi kéo a
  // ---- thẻ công thức từng bước
  fcard(t, 1250, [
    { t: c1.eq, s: 'Đỉnh $I(0;\\,10)$: $\\ y = 10 - kx^2$' },
    { t: c1.eq + 1.7, s: 'Qua $A(4;\\,0)$: $\\ 0 = 10 - 16k \\ \\Rightarrow\\ k = \\dfrac58$' },
    { t: c1.eq2, s: `$(P):\\ y = 10 - \\dfrac{5}{8}x^2$`, ms: 50, mc: C.goldS, box: 'goldS' },
  ], SC.cat.t1);
  fcard(t, 1250, [
    { t: c2.bad + .3, s: 'Cạnh nón cắt $(P)$ tại 2 điểm $\\Rightarrow$ [[thủng!]]', hl: C.coral, tOut: c2.tan },
    { t: c2.tan + .2, s: 'Vừa khít $\\iff$ cạnh nón [[tiếp xúc]] $(P)$ tại $M$' },
    { t: c2.k, s: "Hệ số góc tiếp tuyến: $\\ y'(a) = -\\dfrac{5a}{4}$", ms: 46, box: 'goldS' },
  ], SC.khit.t1);
  fcard(t, 1222, [
    { t: c3.line, s: 'Tiếp tuyến: $\\ y = -\\dfrac{5a}{4}x + 10 + \\dfrac{5a^2}{8}$', ms: 42 },
    { t: c3.H, s: `$x = 0 \\ \\Rightarrow\\ H = 10 + \\dfrac{5a^2}{8} = ${cg('\\dfrac{5(a^2+16)}{8}')}$`, ms: 42 },
    { t: c3.r, s: `$y = 0 \\ \\Rightarrow\\ r = ${cg('\\dfrac{a^2+16}{2a}')}$`, ms: 42, box: 'goldS' },
  ], SC.hr.t1, { padY: 22, gap: 10 });
  fcard(t, 1240, [
    { t: c4.v, s: '$V = \\dfrac13\\pi r^2H$', ms: 46 },
    { t: c4.va, s: `$V(a) = ${cg('\\dfrac{5\\pi\\,(a^2+16)^3}{96\\,a^2}')},\\quad 0 < a \\le 4$`, ms: 46, box: 'goldS' },
  ], c4.sw - .05);
  graphCard(t, 1236, aNow, { t0: c4.sw, t1: SC.the_tich.t1 + .4, q: true });
}
function pillBox(X, Y, tex, a) {                           // ô nhãn nhỏ (H, r) giữa thước đo
  if (a <= .01) return;
  const L = mlayout(tex, { ms: 38, mc: '#0d0d0f' });
  const w = L.tw + 26, h = L.asc + L.desc + 14;
  ctx.save(); ctx.globalAlpha = a; rrect(X - w / 2, Y - h / 2, w, h, 12); ctx.fillStyle = C.goldS; ctx.fill(); ctx.restore();
  mdraw(L, X, Y - h / 2 + 7 + L.asc, { a });
}
function chipM(X, Y, s, a, o = {}) {                       // viên nhãn có công thức
  if (a <= .01) return;
  const L = mlayout(s, { size: o.size || 28, ms: o.ms || 32, color: o.col || C.ink2, mc: o.mc || C.goldS, w: 500 });
  const w = L.tw + 40, h = L.asc + L.desc + 20;
  ctx.save(); ctx.globalAlpha = a; rrect(X - w / 2, Y - h / 2, w, h, h / 2); ctx.fillStyle = o.bg || 'rgba(14,13,15,.88)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = o.border || 'rgba(241,220,171,.45)'; ctx.stroke(); ctx.restore();
  mdraw(L, X, Y - h / 2 + 10 + L.asc, { a });
}

/* =====================================================================
   6. BƯỚC 5: đạo hàm + bảng biến thiên
   ===================================================================== */
function drawPage(t) {
  fcard(t, 392, [
    { t: c5.u, s: 'Đặt $u = a^2 \\in (0;\\,16]$, $\\ V = \\dfrac{5\\pi}{96}\\cdot f(u)$', ms: 42 },
    { t: c5.u + 1.6, s: `$f(u) = ${cg('\\dfrac{(u+16)^3}{u}')}$`, ms: 50, box: 'goldS' },
  ], SC.dao_ham.t1 + .5);
  fcard(t, 704, [
    { t: c5.d, s: "$f'(u) = \\dfrac{3(u+16)^2\\cdot u - (u+16)^3}{u^2}$", ms: 44 },
    { t: c5.d + 2.4, s: `$= ${cg('\\dfrac{(u+16)^2\\,(2u-16)}{u^2}')}$`, ms: 46 },
    { t: c5.z, s: `$f'(u) = 0 \\iff u = 8 \\iff ${cg('a = 2\\sqrt2', 'ok')}$`, ms: 46, box: 'ok' },
  ], SC.dao_ham.t1 + .5);
  drawBBT(t, 1116);
}
function drawBBT(t, y0) {                                  // bảng biến thiên của f trên (0; 16]
  const a = ease(prog(t, c5.bbt - .1, c5.bbt + .4)); if (a <= .01) return;
  const x0 = 90, w = 900, rows = [74, 74, 210], hh = rows[0] + rows[1] + rows[2], lc = 180;
  glassCard(x0, y0, w, hh, { a, goldTop: true });
  const g = ctx, lp = eOut(prog(t, c5.bbt, c5.bbt + .6));
  g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(236,232,224,.3)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x0 + lc, y0 + 14); g.lineTo(x0 + lc, y0 + 14 + (hh - 28) * lp);
  for (const yy of [y0 + rows[0], y0 + rows[0] + rows[1]]) { g.moveTo(x0 + 18, yy); g.lineTo(x0 + 18 + (w - 36) * lp, yy); }
  g.stroke(); g.restore();
  const cx = [x0 + lc + 70, x0 + lc + (w - lc) / 2, x0 + w - 70];   // cột u = 0, 8, 16
  const r0 = y0 + rows[0] / 2, r1 = y0 + rows[0] + rows[1] / 2, r2a = y0 + rows[0] + rows[1] + 44, r2b = y0 + hh - 60;
  const L1 = prog(t, c5.bbt + .3, c5.bbt + .55), L2 = prog(t, c5.bbt + .6, c5.bbt + .85), L3 = prog(t, c5.bbt + .9, c5.bbt + 1.2);
  mtext('$u$', x0 + lc / 2, r0, { ms: 40, mc: C.ink2, a });
  mtext("$f'(u)$", x0 + lc / 2, r1, { ms: 40, mc: C.ink2, a });
  mtext('$f(u)$', x0 + lc / 2, (r2a + r2b) / 2, { ms: 40, mc: C.ink2, a });
  ['0', '8', '16'].forEach((s, i) => mtext(`$${s}$`, cx[i], r0, { ms: 40, mc: i === 1 ? C.ok : C.ink, a: a * L1 }));
  mtext('$-$', (cx[0] + cx[1]) / 2, r1, { ms: 44, mc: C.coral, a: a * L2 });
  mtext('$0$', cx[1], r1, { ms: 40, mc: C.ink, a: a * L2 });
  mtext('$+$', (cx[1] + cx[2]) / 2, r1, { ms: 44, mc: C.ok, a: a * L2 });
  // cột u = 0: f không xác định (hai gạch), f → +∞
  g.save(); g.globalAlpha = a * L2; g.strokeStyle = 'rgba(236,232,224,.45)'; g.lineWidth = 2;
  for (const dx of [-5, 5]) { g.beginPath(); g.moveTo(cx[0] + dx, y0 + rows[0] + 10); g.lineTo(cx[0] + dx, y0 + hh - 10); g.stroke(); }
  g.restore();
  mtext('$+\\infty$', cx[0] + 52, r2a, { ms: 40, mc: C.ink, a: a * L3 });
  mtext('$2048$', cx[2], r2a, { ms: 40, mc: C.ink, a: a * L3 });
  const mA = prog(t, c5.bbt + 1.5, c5.bbt + 1.8);
  // mũi tên giảm rồi tăng
  const ar = (xa, ya, xb, yb, p) => {
    if (p <= 0) return;
    const X = lerp(xa, xb, p), Y = lerp(ya, yb, p);
    g.save(); g.globalAlpha = a; g.strokeStyle = C.goldS; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(xa, ya); g.lineTo(X, Y); g.stroke(); g.restore();
    if (p > .9) arrowHead(X, Y, Math.atan2(yb - ya, xb - xa), C.goldS, a, 18);
  };
  ar(cx[0] + 92, r2a + 26, cx[1] - 78, r2b - 14, eOut(prog(t, c5.bbt + .95, c5.bbt + 1.35)));
  ar(cx[1] + 78, r2b - 14, cx[2] - 60, r2a + 26, eOut(prog(t, c5.bbt + 1.2, c5.bbt + 1.6)));
  if (mA > 0) {
    g.save(); g.globalAlpha = a * mA * (.55 + .2 * Math.sin(t * 6)); const gr = g.createRadialGradient(cx[1], r2b, 0, cx[1], r2b, 90); gr.addColorStop(0, 'rgba(241,220,171,.45)'); gr.addColorStop(1, 'rgba(241,220,171,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx[1], r2b, 90, 0, 7); g.fill(); g.restore();
  }
  mtext('$1728$', cx[1], r2b, { ms: 46, mc: C.goldS, a: a * L3, sc: 1 + .15 * Math.sin(PI * mA) });
  if (mA > 0) pill('nhỏ nhất', cx[1] + 168, r2b + 26, { size: 26, w: 700, color: '#0d0d0f', bg: C.ok, border: C.ok, a: a * mA, sc: lerp(1.4, 1, eBack(mA)) });
}

/* =====================================================================
   7. KẾT QUẢ (3D) — nón nhỏ nhất
   ===================================================================== */
function bar3D(x0, y0, x1, y1, col, a, tickL = 14) {        // thước đo trong ảnh 3D (đầu mút có vạch)
  if (a <= .01) return;
  const [ax, ay] = x0, [bx, by] = x1;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = 4; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 10;
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(lerp(ax, bx, y0), lerp(ay, by, y0)); g.stroke();
  const nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
  for (const [X, Y] of [[ax, ay], [lerp(ax, bx, y0), lerp(ay, by, y0)]]) { g.beginPath(); g.moveTo(X - nx / nl * tickL, Y - ny / nl * tickL); g.lineTo(X + nx / nl * tickL, Y + ny / nl * tickL); g.stroke(); }
  g.restore();
}
function vbar(dist, yA, yB, tex, col, a, p, side = -1, pillOff = 0) {   // thước dọc đặt lệch sang trái/phải màn hình
  if (a <= .01) return;
  const [sx, sz] = sideV(), P = proj(side * dist * sx, yA, side * dist * sz), Q = proj(side * dist * sx, yB, side * dist * sz);
  bar3D(P, eOut(p), Q, 0, col, a);
  if (p > .55) chipM(P[0] + side * (78 + pillOff), (P[1] + Q[1]) / 2, tex, a * prog(p, .55, 1), { mc: col, col });
}
function drawKQ(t) {
  const c = coneAt(lerp(A0, A_MIN, ease(prog(t, P_KQ + .15, P_KQ + 1.35))));
  const [sx, sz] = sideV();
  vbar(c.r + 1.5, 0, c.H, '$H = 15$', C.goldS, prog(t, c6.H, c6.H + .3), prog(t, c6.H + .1, c6.H + .7), -1);
  // bán kính đáy
  const ra = prog(t, c6.r, c6.r + .3);
  if (ra > 0) {
    const O = proj(0, .05, 0), E = proj(c.r * sx, .05, c.r * sz);
    bar3D(O, eOut(prog(t, c6.r + .1, c6.r + .6)), E, 0, C.goldS, ra, 10);
    chipM(E[0] + 100, E[1] + 6, '$r = 3\\sqrt2$', ra * prog(t, c6.r + .5, c6.r + .8), { mc: C.goldS });
  }
  // vòng tiếp xúc ở độ cao 5
  const R = proj(A_MIN * 1.02 * sx, yP(A_MIN), A_MIN * 1.02 * sz);
  callout(R[0], R[1], 110, -30, 'chạm ở $y = 5$', c6.r + .6, t, { col: C.goldS, mc: C.goldS });
  // thẻ kết quả
  fcard(t, 1190, [
    { t: c6.V, s: `$V_{\\min} = \\dfrac13\\pi\\,(3\\sqrt2)^2\\cdot 15 = ${cg('90\\pi')}$`, ms: 46 },
    { t: c6.num, s: '$\\approx 282{,}74\\ \\text{cm}^3$', ms: 46 },
  ], SC.ket_qua.t1 + .5);
  // đáp số
  const p = prog(t, c6.ans, c6.ans + .5);
  if (p > 0) {
    const y = 1512, sc = lerp(1.35, 1, eBack(p)), a = clamp(p * 3);
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(sc, sc); ctx.translate(-W / 2, -y);
    glassCard(W / 2 - 300, y - 78, 600, 156, { a, r: 78, border: 'rgba(241,220,171,.6)', bg: 'rgba(20,17,12,.9)' });
    txt('283', W / 2 - 40, y + 2, { size: 104, w: 700, font: MONO, gold: true, a, align: 'right', blur: 26 });
    txt('cm³', W / 2 - 24, y + 14, { size: 50, w: 500, font: MONO, fill: C.ink2, a, align: 'left', shadow: false });
    ctx.restore();
    const q = prog(t, c6.B, c6.B + .4);
    if (q > 0) pill('ĐÁP ÁN B ✓', W / 2 + 196, y - 76, { size: 32, w: 800, color: '#0d0d0f', bg: C.ok, border: C.ok, a: q, sc: lerp(1.6, 1, eBack(q)), rot: -.05 });
    // tia lấp lánh
    for (let i = 0; i < 26; i++) {
      const life = .9, tt = t - c6.ans - .05 - hash(i) * .25; if (tt < 0 || tt > life) continue;
      const an = hash(i * 3.1) * 2 * PI, sp = 260 + 320 * hash(i * 5.7), X = W / 2 + Math.cos(an) * sp * tt, Y = y + Math.sin(an) * sp * tt * .6;
      ctx.save(); ctx.globalAlpha = 1 - tt / life; ctx.fillStyle = i % 3 ? C.goldS : '#fff8e6'; ctx.translate(X, Y); ctx.rotate(an + tt * 6);
      ctx.fillRect(-7, -2, 14, 4); ctx.fillRect(-2, -7, 4, 14); ctx.restore();
    }
  }
}

/* =====================================================================
   8. CASIO (chế độ Bảng)
   ===================================================================== */
const TAB = []; for (let i = 0; i <= 12; i++) { const x = 1 + .25 * i; TAB.push([x, Va(x)]); }
const casioNum = v => String(Number(v.toPrecision(7)));
function key(x, y, w, h, s, t, tp, o = {}) {
  const pr = tp ? Math.exp(-Math.max(0, t - tp) * 7) * (t >= tp ? 1 : 0) : 0;
  const g = ctx; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(1 - .06 * pr, 1 - .06 * pr); g.translate(-(x + w / 2), -(y + h / 2));
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, o.c0 || '#3b414b'); gr.addColorStop(1, o.c1 || '#262a31');
  rrect(x, y, w, h, 16); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke();
  if (pr > .02) { g.shadowColor = C.goldS; g.shadowBlur = 30 * pr; g.strokeStyle = hexA(C.goldS, pr); g.lineWidth = 4; g.stroke(); }
  g.restore();
  txt(s, x + w / 2, y + h / 2 + 1, { size: o.size || 26, w: 700, font: o.font || FONT, fill: o.fc || '#e9ecef', shadow: false });
}
function drawCasio(t) {
  const bx = 200, by = 360, bw = 680, bh = 950, g = ctx;
  // thân máy
  g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
  const bg = g.createLinearGradient(bx, by, bx + bw, by + bh); bg.addColorStop(0, '#2d323a'); bg.addColorStop(1, '#16191d');
  rrect(bx, by, bw, bh, 70); g.fillStyle = bg; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.08)'; g.stroke(); g.restore();
  txt('CASIO', bx + 64, by + 62, { size: 34, w: 700, ls: 6, fill: '#dfe3e8', align: 'left', shadow: false });
  txt('fx-580VN X', bx + bw - 64, by + 64, { size: 24, w: 600, font: MONO, fill: '#9aa3ad', align: 'right', shadow: false });
  // màn hình
  const lx = bx + 52, ly = by + 112, lw = bw - 104, lh = 400;
  rrect(lx - 16, ly - 16, lw + 32, lh + 32, 30); g.fillStyle = '#0d0f12'; g.fill();
  const lg = g.createLinearGradient(0, ly, 0, ly + lh); lg.addColorStop(0, '#cfd6c4'); lg.addColorStop(1, '#bcc4b0');
  rrect(lx, ly, lw, lh, 14); g.fillStyle = lg; g.fill();
  g.save(); rrect(lx, ly, lw, lh, 14); g.clip();
  const ink = '#1d2420';
  // thanh trạng thái
  g.fillStyle = 'rgba(29,36,32,.12)'; g.fillRect(lx, ly, lw, 40);
  txt('Math', lx + 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
  const ph = t < c7.tbl + .55 ? 0 : t < c7.tbl + .95 ? 1 : t < c7.rng + .2 ? 2 : t < c7.min ? 3 : 4;
  if (ph >= 2) txt('TABLE', lx + lw - 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'right', shadow: false });
  if (ph === 0) {
    txt('0', lx + lw - 30, ly + lh - 50, { size: 44, w: 600, font: MONO, fill: ink, align: 'right', shadow: false });
  } else if (ph === 1) {
    const items = ['1:Calculate', '2:Complex', '3:Base-N', '4:Matrix', '5:Vector', '6:Statistics', '7:Distribution', '8:Table'];
    items.forEach((s, i) => { const cx = lx + 30 + (i % 2) * (lw / 2), cy = ly + 80 + Math.floor(i / 2) * 82; if (i === 7) { g.fillStyle = ink; g.fillRect(cx - 10, cy - 28, lw / 2 - 40, 56); } txt(s, cx, cy, { size: 26, w: 600, font: MONO, fill: i === 7 ? '#cfd6c4' : ink, align: 'left', shadow: false }); });
  } else if (ph === 2) {
    txt('f(x)=', lx + 26, ly + 120, { size: 34, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    mtext('$\\dfrac{5\\pi\\,(x^2+16)^3}{96x^2}$', lx + lw / 2 + 60, ly + 210, { ms: 52, mc: ink, a: prog(t, c7.tbl + 1.0, c7.tbl + 1.3) });
  } else if (ph === 3) {
    txt('Table Range', lx + 26, ly + 84, { size: 30, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    const vals = [['Start:', '1', c7.rng + .35], ['End  :', '4', c7.rng + 1.0], ['Step :', '0.25', c7.rng + 1.65]];
    vals.forEach(([k, v, tv], i) => {
      const y = ly + 170 + i * 82, sh = t >= tv ? (t < tv + .7 ? v.slice(0, Math.max(1, Math.ceil((t - tv) / .15))) : v) : '';
      txt(k, lx + 40, y, { size: 36, w: 600, font: MONO, fill: ink, align: 'left', shadow: false });
      txt(sh, lx + 250, y, { size: 36, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    });
  } else {
    // bảng giá trị: cuộn xuống hàng X = 2,75
    const rh = 64, head = ly + 40;
    const sp = ease(prog(t, c7.min, c7.min + .8)), first = lerp(0, 5, sp);
    g.fillStyle = 'rgba(29,36,32,.85)'; g.fillRect(lx, head, lw, 44);
    txt('x', lx + 130, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    txt('f(x)', lx + 410, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    g.save(); g.beginPath(); g.rect(lx, head + 44, lw, lh - 84); g.clip();
    TAB.forEach(([x, v], i) => {
      const y = head + 44 + (i - first) * rh + rh / 2; if (y < head || y > ly + lh + rh) return;
      const isMin = Math.abs(x - 2.75) < 1e-9, is3 = Math.abs(x - 3) < 1e-9;
      const hi = isMin && t > c7.min + .9, red = is3 && t > c7.x3 + .3;
      if (hi) { g.fillStyle = ink; g.fillRect(lx + 6, y - rh / 2 + 4, lw - 12, rh - 8); }
      if (red) { g.strokeStyle = '#d0342c'; g.lineWidth = 5; rrect(lx + 8, y - rh / 2 + 6, lw - 16, rh - 12, 10); g.stroke(); }
      txt(String(i + 1), lx + 22, y, { size: 22, w: 500, font: MONO, fill: hi ? '#cfd6c4' : 'rgba(29,36,32,.6)', align: 'left', shadow: false });
      txt(String(x), lx + 130, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, shadow: false });
      txt(casioNum(v), lx + 410, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : red ? '#a3241e' : ink, shadow: false });
    });
    g.restore();
  }
  g.restore();
  // phím
  const k0 = ly + lh + 52, kw = 104, kh = 60, gx = 22, kx0 = bx + (bw - (5 * kw + 4 * gx)) / 2;
  const tp = s => { let r = 0; for (const [tk, ks] of KEYS) if (ks === s && t >= tk) r = tk; return r; };
  const row1 = [['SHIFT', '#c9a227'], ['ALPHA', '#b23b3b'], ['◀ ▶', null], ['MENU', null], ['ON', null]];
  row1.forEach(([s, c], i) => key(kx0 + i * (kw + gx), k0, kw, kh, s, t, tp(s), { size: s.length > 3 ? 22 : 24, fc: c || '#e9ecef' }));
  [['7', '8', '9', 'DEL', 'AC'], ['4', '5', '6', '×', '÷'], ['1', '2', '3', '+', '−'], ['0', '.', '×10ˣ', 'Ans', '=']].forEach((r, j) =>
    r.forEach((s, i) => key(kx0 + i * (kw + gx), k0 + 80 + j * 68, kw, 54, s, t, tp(s), { size: s.length > 2 ? 22 : 30, c0: j === 0 && i > 2 ? '#5a6a7c' : '#e3e6ea', c1: j === 0 && i > 2 ? '#43505e' : '#c3c8ce', fc: j === 0 && i > 2 ? '#ffffff' : '#1c2026' })));
  // bẫy ở X = 3
  if (t > ST.x3 - .05) stampTxt('BẪY!', bx + bw + 6, ly + 40 + 44 + 3 * 64 + 32, t, ST.x3, SC.casio.t1 + .3, { size: 76, sw: 10, rot: -.14 });
  // thẻ hướng dẫn
  fcard(t, 1342, [
    { t: c7.tbl, s: '[[MENU]] [[8]] (Bảng) → nhập $f(X)$', size: 34 },
    { t: c7.rng, s: 'Bắt đầu $1$ · Kết thúc $4$ · Bước $0{,}25$', size: 34, ms: 38 },
    { t: c7.min + .9, s: `Nhỏ nhất: $X = 2{,}75 \\to ${cg('283{,}04', 'ok')}$`, size: 34, ms: 40, box: 'ok' },
  ], SC.casio.t1 + .5, { padY: 22, gap: 10 });
}

/* =====================================================================
   9. BẪY
   ===================================================================== */
function miniPar(ox, oy, s, a, o = {}) {                    // parabol nhỏ trong ô minh họa
  const g = ctx; g.save(); g.globalAlpha = a; g.lineJoin = 'round';
  g.beginPath(); for (let i = 0; i <= 40; i++) { const x = -4 + 8 * i / 40; const X = ox + s * x, Y = oy - s * yP(x); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
  g.strokeStyle = C.pink; g.lineWidth = 3; g.stroke();
  g.strokeStyle = 'rgba(236,232,224,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ox - s * 7, oy); g.lineTo(ox + s * 7, oy); g.stroke();
  if (o.tri) { g.beginPath(); g.moveTo(ox - s * o.tri.r, oy); g.lineTo(ox, oy - s * o.tri.H); g.lineTo(ox + s * o.tri.r, oy); g.strokeStyle = o.col; g.lineWidth = 3; g.stroke(); }
  if (o.poke) {
    g.beginPath(); for (let i = 0; i <= 30; i++) { const x = -X_CUT + 2 * X_CUT * i / 30; g.lineTo(ox + s * x, oy - s * yP(x)); }
    for (let i = 30; i >= 0; i--) { const x = -X_CUT + 2 * X_CUT * i / 30; g.lineTo(ox + s * x, oy - s * (10 - 2 * Math.abs(x))); }
    g.closePath(); g.fillStyle = hexA(C.red, .45); g.fill();
  }
  g.restore();
}
function trapCard(t, y, t0, val, title, sub, tag, st, draw) {
  const [a, dy, sc] = appear(t, t0, SC.bay.t1 + .5, .55); if (a <= .01) return;
  const x = 90, w = 900, h = 250, yy = y + dy;
  ctx.save(); ctx.translate(x + w / 2, yy + h / 2); ctx.scale(sc, sc); ctx.translate(-(x + w / 2), -(yy + h / 2));
  glassCard(x, yy, w, h, { a, border: 'rgba(255,122,104,.35)' });
  ctx.save(); ctx.globalAlpha = a; rrect(x + 26, yy + 25, 200, 200, 20); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); ctx.restore();
  draw(x + 126, yy + 125, a);
  txt(val, x + 262, yy + 92, { size: 84, w: 700, font: MONO, fill: '#ffb4a8', align: 'left', a, shadow: false });
  const vw = tw(val, { size: 84, w: 700, font: MONO });
  const sp = eOut(prog(t, st, st + .25));
  if (sp > 0) { ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = C.red; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 256, yy + 94); ctx.lineTo(x + 256 + (vw + 12) * sp, yy + 88); ctx.stroke(); ctx.restore(); }
  txt('cm³', x + 276 + vw, yy + 104, { size: 34, w: 500, font: MONO, fill: C.ink3, align: 'left', a, shadow: false });
  mtext(title, x + 262 + 0, yy + 166, { size: 34, w: 700, color: C.ink, mc: C.ink, a, align: 'left' });
  mtext(sub, x + 262, yy + 212, { size: 28, w: 500, color: C.ink3, mc: C.ink2, ms: 30, a, align: 'left' });
  ctx.restore();
  stampTxt(tag, x + w - 150, yy + 96, t, st, SC.bay.t1 + .3, { size: 64, sw: 9, rot: -.16 });
}
function drawBay(t) {
  // nhắc đáp án đúng
  const [oa, ody] = appear(t, c8.b0 - .1, SC.bay.t1 + .5, .5);
  if (oa > .01) chipM(W / 2, 400 + ody, 'Đáp án đúng: [[B · 283 cm³]] ✓', oa, { size: 32, mc: C.ok, col: C.ink2, border: 'rgba(159,216,176,.6)' });
  trapCard(t, 756, c8.b1, '262', 'Nón cao bằng cốc', '$H = 10,\\ r = 5$: đỉnh cốc chọc thủng nón', 'THỦNG', ST.b262,
    (X, Y, a) => miniPar(X, Y + 80, 15, a, { tri: HK, col: C.red, poke: true }));
  trapCard(t, 470, c8.b0 + .1, '284', 'Thử $a = 3$', 'chưa phải đáy: cực tiểu ở $a = 2\\sqrt2$', 'BẪY', ST.b284,
    (X, Y, a) => {
      const g = ctx, x0 = X - 80, x1 = X + 80, y0 = Y - 70, y1 = Y + 70, Xa = u => lerp(x0, x1, (u - 1.6) / 2.2), Ya = v => lerp(y1, y0, (v - 278) / (345 - 278));
      g.save(); g.globalAlpha = a; g.beginPath(); for (let i = 0; i <= 50; i++) { const u = 1.75 + 2.05 * i / 50; i ? g.lineTo(Xa(u), Ya(Va(u))) : g.moveTo(Xa(u), Ya(Va(u))); }
      g.strokeStyle = '#e6cf9c'; g.lineWidth = 3; g.stroke(); g.restore();
      dot(Xa(A_MIN), Ya(Va(A_MIN)), C.ok, 7, a); dot(Xa(3), Ya(Va(3)), C.red, 7, a);
      txt('a=3', Xa(3) + 34, Ya(Va(3)) - 22, { size: 20, w: 600, font: MONO, fill: '#ffb4a8', a, shadow: false });
    });
  trapCard(t, 1042, c8.b3, '335', 'Đáy nón = miệng cốc', '$r = 4 \\Rightarrow a = 4,\\ H = 20$: quá to', 'QUÁ TO', ST.b335,
    (X, Y, a) => miniPar(X, Y + 88, 8.4, a, { tri: { H: 20, r: 4 }, col: C.coral }));
}

/* =====================================================================
   10. ĐIỀU BẤT NGỜ (3D)
   ===================================================================== */
function drawBM(t) {
  const [sx, sz] = sideV();
  const pa = prog(t, c9.half, c9.half + .3);
  // nửa chiều cao: đường đứt ngang qua vòng tiếp xúc
  if (pa > 0) {
    const L = proj(-(CM.r + .6) * sx, 5, -(CM.r + .6) * sz), Rr = proj((CM.r + .6) * sx, 5, (CM.r + .6) * sz);
    const g = ctx; g.save(); g.globalAlpha = pa; g.setLineDash([12, 10]); g.strokeStyle = C.goldS; g.lineWidth = 2.5; g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(lerp(L[0], Rr[0], eOut(pa)), lerp(L[1], Rr[1], eOut(pa))); g.stroke(); g.restore();
  }
  vbar(R0 + 1.4, 0, h0, '$h$', C.pink, prog(t, c9.half, c9.half + .3), prog(t, c9.half + .1, c9.half + .7), 1);
  vbar(A_MIN + 1.0, 0, 5, '$\\dfrac h2$', C.goldS, prog(t, c9.half + .4, c9.half + .7), prog(t, c9.half + .5, c9.half + 1.0), -1, -10);
  vbar(CM.r + 2.6, 0, CM.H, '$H = 1{,}5h$', C.goldS, prog(t, c9.h15, c9.h15 + .3), prog(t, c9.h15 + .1, c9.h15 + .8), -1, 30);
  fcard(t, 1210, [
    { t: c9.ty, s: '[[V nón]] $= \\dfrac{9}{8}\\ \\times$ [[V cốc]]', size: 44, ms: 54, hl: C.goldS, box: 'goldS' },
    { t: c9.ty + 1.8, s: `$90\\pi = \\dfrac98\\cdot 80\\pi$ ✓ $\\quad$ mọi $R,\\ h$`, size: 34, ms: 40, mc: C.ok, col: C.ink2 },
  ], P_WEB - .05);
}

/* =====================================================================
   11. MÃ QR CUỐI VIDEO
   ===================================================================== */
const QR = window.QRDATA;
function inFinder(r, c, n) { return (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8); }
function drawQR(g, x, y, size, logo = true, fk = .92) {          // giống hệt đoạn mở đầu (đã kiểm tra quét được)
  const n = QR.n, m = size / n, cc = (n - 1) / 2, hole = logo ? 3 : -1;
  g.save(); g.fillStyle = '#0d0d0f';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (QR.rows[r][c] !== '1' || inFinder(r, c, n)) continue;
    if (Math.abs(r - cc) < hole && Math.abs(c - cc) < hole) continue;
    g.beginPath(); g.roundRect(x + c * m + m * (1 - fk) / 2, y + r * m + m * (1 - fk) / 2, m * fk + .6, m * fk + .6, m * .23 * fk); g.fill();
  }
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const fx = x + c0 * m, fy = y + r0 * m;
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.roundRect(fx, fy, 7 * m, 7 * m, 1.25 * m); g.fill();
    g.fillStyle = '#f1ede5'; g.beginPath(); g.roundRect(fx + m, fy + m, 5 * m, 5 * m, .65 * m); g.fill();
    const gg = g.createLinearGradient(fx + 2 * m, fy + 2 * m, fx + 5 * m, fy + 5 * m); gg.addColorStop(0, '#0d0d0f'); gg.addColorStop(.55, '#2a2116'); gg.addColorStop(1, '#0d0d0f');
    g.fillStyle = gg; g.beginPath(); g.roundRect(fx + 2 * m, fy + 2 * m, 3 * m, 3 * m, .8 * m); g.fill();
    g.strokeStyle = 'rgba(214,185,124,.85)'; g.lineWidth = m * .1; g.beginPath(); g.roundRect(fx + 2.4 * m, fy + 2.4 * m, 2.2 * m, 2.2 * m, .55 * m); g.stroke();
  }
  if (logo) {
    const s = 5.3 * m, lx = x + cc * m + m / 2, ly = y + cc * m + m / 2;
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.roundRect(lx - s / 2, ly - s / 2, s, s, s * .26); g.fill();
    g.lineWidth = s * .075; g.lineJoin = 'round'; g.lineCap = 'round';
    const by = ly + s * .3;
    const cgr = g.createLinearGradient(lx - s * .3, 0, lx + s * .3, 0); G_GOLD.forEach(([p, c]) => cgr.addColorStop(p, c));
    g.strokeStyle = cgr; g.beginPath(); g.moveTo(lx - s * .34, by); g.lineTo(lx, ly - s * .36); g.lineTo(lx + s * .34, by); g.stroke();
    g.strokeStyle = C.pink; g.beginPath();
    for (let i = 0; i <= 24; i++) { const u = -1 + 2 * i / 24, px = lx + u * s * .2, py = by - (1 - u * u) * s * .4; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    g.strokeStyle = '#f1ede5'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(lx - s * .38, by + s * .02); g.lineTo(lx + s * .38, by + s * .02); g.stroke();
  }
  g.restore();
}
function drawOutro(t) {
  const T0 = OUT0, p = eOut(prog(t, T0, T0 + .7)); if (p <= 0) return;
  const x = 110, w = 860, y = 316 + (1 - p) * 140, h = 1324, a = p;
  ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(.94 + .06 * p, .94 + .06 * p); ctx.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  const kw = tw('MÔ PHỎNG 3D · CÂU 6', { size: 28, font: MONO, ls: 6 });
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.shadowColor = C.gold; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(W / 2 - kw / 2 - 26, y + 88, 7, 0, 7); ctx.fill(); ctx.restore();
  txt('MÔ PHỎNG 3D · CÂU 6', W / 2, y + 88, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
  txt('Mở trang này', W / 2, y + 178, { size: 84, w: 300, a, shadow: false });
  txt('ngay trên điện thoại', W / 2, y + 268, { size: 66, w: 400, it: true, font: SERIF, gold: true, a, shadow: false });
  const qs = 540, qx = W / 2 - qs / 2, qy = y + 340, q = eOut(prog(t, T0 + .25, T0 + .85));
  ctx.save(); ctx.globalAlpha = a * q; ctx.translate(W / 2, qy + qs / 2); ctx.scale(lerp(.8, 1, eBack(q)), lerp(.8, 1, eBack(q))); ctx.translate(-W / 2, -(qy + qs / 2));
  ctx.shadowColor = 'rgba(214,185,124,.35)'; ctx.shadowBlur = 60;
  ctx.fillStyle = '#f1ede5'; rrect(qx, qy, qs, qs, 38); ctx.fill(); ctx.shadowColor = 'transparent';
  drawQR(ctx, qx + 34, qy + 34, qs - 68, true);
  const sp = ((t - T0 - .95) % 1.7 + 1.7) % 1.7 / 1.25;
  if (t > T0 + .95 && sp <= 1) {
    const sy = qy + 30 + (qs - 60) * eSine(sp);
    const lg = ctx.createLinearGradient(0, sy - 60, 0, sy + 4); lg.addColorStop(0, 'rgba(159,216,176,0)'); lg.addColorStop(1, 'rgba(159,216,176,.16)');
    ctx.fillStyle = lg; ctx.fillRect(qx + 20, sy - 60, qs - 40, 64);
    ctx.fillStyle = 'rgba(159,216,176,.8)'; ctx.shadowColor = '#9fd8b0'; ctx.shadowBlur = 16; ctx.fillRect(qx + 16, sy, qs - 32, 3); ctx.shadowBlur = 0;
  }
  ctx.restore();
  const bp = 1 + .02 * Math.sin(t * 5), o = 26 * bp, L = 70;
  ctx.save(); ctx.globalAlpha = a * q; ctx.strokeStyle = C.goldS; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = W / 2 + sx * (qs / 2 + o), cy = qy + qs / 2 + sy * (qs / 2 + o);
    ctx.beginPath(); ctx.moveTo(cx, cy - sy * L); ctx.lineTo(cx, cy); ctx.lineTo(cx - sx * L, cy); ctx.stroke();
  }
  ctx.restore();
  const b = prog(t, T0 + .7, T0 + 1.1);
  txt('nguyenhuunhan2009.github.io/Toanhoc/cau6', W / 2, y + 960, { size: 29, w: 400, font: MONO, fill: C.ink2, a: a * b, shadow: false });
  const feats = ['Kéo điểm tiếp xúc', 'Đồ thị V(a)', 'Thử 3 cái bẫy'], fw = feats.map(s => tw(s, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s, v) => s + v, 0) + gap * 2) / 2;
  feats.forEach((s, i) => {
    const c = prog(t, T0 + .9 + i * .15, T0 + 1.2 + i * .15);
    pill(s, fx + fw[i] / 2, y + 1040, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, T0 + 1.6, T0 + 2.0);
  chipM(W / 2, y + 1132, `Đáp án: $V_{\\min} = 90\\pi \\approx ${cg('283')}\\ \\text{cm}^3$`, a * d, { size: 32, ms: 38, mc: C.ink, col: C.ink2, border: 'rgba(241,220,171,.55)' });
  const e = prog(t, CO.cmt, CO.cmt + .4), bob = 8 * Math.sin((t - CO.cmt) * 6);
  rich([['Bạn chọn đúng chưa? ', { fill: C.ink }], ['Bình luận', { gold: true, it: true, font: SERIF, w: 400, size: 54 }]], W / 2, y + 1222, { size: 44, w: 600, a: a * e });
  txt('↓', W / 2, y + 1272 + bob, { size: 40, w: 700, fill: C.goldS, a: a * e, shadow: false });
  ctx.restore();
  brand(W / 2 - brandW(1.05) / 2, 218 - (1 - p) * 40, p, t, 1.05);
  txt('Mẹo: chụp màn hình để quét sau', W / 2, 1700, { size: 32, w: 400, fill: C.ink3, a: p * prog(t, T0 + 1.4, T0 + 1.8) });
}

/* =====================================================================
   11b. GIỚI THIỆU WEB — màn hình THẬT của trang mô phỏng trong khung điện thoại
   Ảnh chụp bằng chup-web.js (web/*.jpg + web-data.js). Phông nền giữ nguyên căn phòng mờ của cả video.
   ===================================================================== */
const WEB = window.WEB, WV = WEB.views, WIMG = {};
const cW = SC.web.cues, P_WEB = SC.web.t0;
const SS = WEB.DSF;                                              // 1 px CSS của trang = SS px video → ảnh vẽ đúng 1:1
const PH = { sw: WEB.VW * SS, bar: 118, view: WEB.VIEW * SS, home: 34, bez: 17, y: 376 };
PH.sh = PH.bar + PH.view + PH.home; PH.w = PH.sw + 2 * PH.bez; PH.h = PH.sh + 2 * PH.bez; PH.x = (W - PH.w) / 2;
const WT = {
  sc0: [cW.mo + 1.25, cW.mo + 2.3],                                // cuộn đầu trang → khung 3D
  drag: [cW.keo, cW.keo + 1.0, cW.keo + 2.5, cW.keo + 3.2],        // kéo a: 2 → 1,15 → 3,7 → 2,5
  sc1: [cW.dt - .05, cW.dt + .75], gTap: cW.dt + 1.2, glide: [cW.dt + 1.3, cW.dt + 1.9],
  tTap: cW.thung + .2, sc2: [cW.thung + .75, cW.thung + 1.45], stamp: cW.thung + 1.7,    // dấu "THỦNG NÓN!" đúng lúc đọc "thủng ngay"
  sc3: [cW.coc - .15, cW.coc + .7], hDrag: [cW.coc + 1.0, cW.coc + 2.3], wow: cW.coc + 2.4,
  sc4: [cW.buoc - .15, cW.buoc + .7], tabs: [cW.buoc + 1.0, cW.buoc + 1.95, cW.buoc + 2.9],
  out: [OUT0 - .5, OUT0 + .1],
};
function aWeb(t) {
  const [k0, k1, k2, k3] = WT.drag;
  if (t < k0) return 2;
  if (t < k1) return lerp(2, 1.15, ease(prog(t, k0, k1)));
  if (t < k2) return lerp(1.15, 3.7, eSine(prog(t, k1, k2)));
  return lerp(3.7, 2.5, ease(prog(t, k2, k3)));
}
const flipAt = (arr, u) => { const n = arr.length - 1, i = clamp(Math.floor(u), 0, n); return [i, i < n ? clamp(u - i) : 0]; };
// nội dung màn hình lúc t: [[ảnh, vị trí cuộn (px CSS trên trang), độ đậm], ...] vẽ chồng theo thứ tự
function webScreen(t) {
  const L = [], add = (n, y, a = 1) => { if (a > .003) L.push([n, y ?? WEB.shots[n].top, a]); };
  const flip = (arr, u) => { const [i, f] = flipAt(arr, u); add(arr[i]); if (f > .003) add(arr[i + 1], undefined, f); };
  const xfade = (n0, n1, t0, d) => { add(n0); add(n1, undefined, prog(t, t0, t0 + d)); };
  const scroll = (n, y0, y1, w) => add(n, lerp(y0, y1, ease(prog(t, w[0], w[1]))));
  const last = arr => arr[arr.length - 1];
  if (t < WT.drag[0]) scroll('dau', 0, WV.V_STAGE, WT.sc0);
  else if (t < WT.sc1[0]) flip(WEB.keo, (aWeb(t) - 1.15) / .05);
  else if (t < WT.sc1[1]) scroll('cuon1', WV.V_STAGE, WV.V_GRAPH, WT.sc1);
  else if (t < WT.tTap + .05) flip(WEB.dothi, (WEB.dothi.length - 1) * ease(prog(t, ...WT.glide)));
  else if (t < WT.sc2[0]) xfade(last(WEB.dothi), 'ten_dothi', WT.tTap + .05, .14);
  else if (t < WT.sc2[1]) scroll('cuonP0', WV.V_GRAPH, WV.V_STAGE, WT.sc2);
  else if (t < WT.sc3[0]) xfade('ten_0', 'ten_1', WT.stamp, .07);
  else if (t < WT.sc3[1]) scroll('cuonP1', WV.V_STAGE, WV.V_CUP, WT.sc3);
  else if (t < WT.sc4[0]) flip(WEB.coc, (WEB.coc.length - 1) * ease(prog(t, ...WT.hDrag)));
  else if (t < WT.sc4[1]) scroll('cuon4', WV.V_CUP, WV.V_STEPS, WT.sc4);
  else {                                                         // chạm 3 thẻ: Bước 5, Casio, Bẫy
    const seq = [['cuon4', WV.V_STEPS, -1e9, 0]];
    WEB.tabs.forEach((b, j) => seq.push([b.pre, undefined, WT.tabs[j] - .5, .22], [b.post, undefined, WT.tabs[j] + .06, .12]));
    let k = 0; while (k + 1 < seq.length && t >= seq[k + 1][2]) k++;
    const [n, y, t0, d] = seq[k];
    if (k > 0 && t < t0 + d) { add(seq[k - 1][0], seq[k - 1][1]); add(n, y, prog(t, t0, t0 + d)); } else add(n, y);
  }
  return L;
}
function drawPageImg(n, y, a, X0, Y0) {
  const s = WEB.shots[n], im = WIMG[n]; if (!im) return;
  const sy = clamp(Math.round((y - s.top) * SS), 0, im.height - 1), hh = Math.min(PH.view, im.height - sy);
  const g = ctx; g.save(); g.globalAlpha *= a; g.drawImage(im, 0, sy, im.width, hh, X0, Y0, PH.sw, hh); g.restore();
}
// ngón tay: [hiện, nhấn, nhả, tắt, vị trí(t) → px CSS trong vùng trang]
const thumbAt = (arr, u) => { const [i, f] = flipAt(arr, u), A = WEB.shots[arr[i]].finger, B = WEB.shots[arr[Math.min(i + 1, arr.length - 1)]].finger; return [lerp(A.x, B.x, f), lerp(A.y, B.y, f)]; };
const swipe = (w, x, up) => ({ t0: w[0] - .15, t1: w[0] - .02, t2: w[0] + .3, t3: w[0] + .5,
  at: t => { const p = eOut(prog(t, w[0], w[0] + .3)); return up ? [x, lerp(560, 250, p)] : [x, lerp(230, 540, p)]; } });
const tap = (t1, p) => ({ t0: t1 - .32, t1, t2: t1 + .16, t3: t1 + .36, at: () => [p.x, p.y], ripple: t1 });
const TOUCH = [
  swipe(WT.sc0, 300, true),
  { t0: WT.drag[0] - .38, t1: WT.drag[0] - .06, t2: WT.drag[3] + .1, t3: WT.drag[3] + .3, at: t => thumbAt(WEB.keo, (aWeb(t) - 1.15) / .05), ripple: WT.drag[0] - .06 },
  swipe(WT.sc1, 300, true),
  tap(WT.gTap, WEB.gmin),
  tap(WT.tTap, WEB.goTen),
  swipe(WT.sc2, 300, false),
  swipe(WT.sc3, 300, true),
  { t0: WT.hDrag[0] - .36, t1: WT.hDrag[0] - .06, t2: WT.hDrag[1] + .08, t3: WT.hDrag[1] + .36, at: t => thumbAt(WEB.coc, (WEB.coc.length - 1) * ease(prog(t, ...WT.hDrag))), ripple: WT.hDrag[0] - .06 },
  swipe(WT.sc4, 300, false),
  ...WEB.tabs.map((b, j) => tap(WT.tabs[j], b.finger)),
];
function drawTouch(t, X0, Y0) {
  const g = ctx;
  for (const T of TOUCH) {
    if (t < T.t0 || t > T.t3) continue;
    const a = Math.min(eOut(prog(t, T.t0, T.t0 + .16)), 1 - prog(t, T.t3 - .16, T.t3));
    const press = prog(t, T.t1 - .06, T.t1 + .04) * (1 - prog(t, T.t2, T.t2 + .1));
    const [fx, fy] = T.at(t), x = X0 + fx * SS, y = Y0 + fy * SS, r = 34 * (1 - .14 * press);
    g.save(); g.globalAlpha *= a;
    g.shadowColor = 'rgba(241,220,171,.6)'; g.shadowBlur = 22;
    g.fillStyle = `rgba(255,252,245,${.16 + .22 * press})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = `rgba(255,250,240,${.7 + .25 * press})`; g.stroke();
    if (T.ripple !== undefined) {
      const q = prog(t, T.ripple, T.ripple + .5);
      if (q > 0 && q < 1) { g.globalAlpha *= (1 - q) * .85; g.strokeStyle = C.goldS; g.beginPath(); g.arc(x, y, lerp(34, 92, eOut(q)), 0, 7); g.stroke(); }
    }
    g.restore();
  }
}
function glowBox(x, y, w, h, a, t) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha *= a * (.78 + .22 * Math.sin(t * 7));
  g.shadowColor = 'rgba(241,220,171,.95)'; g.shadowBlur = 26; g.lineWidth = 3.5; g.strokeStyle = C.goldS;
  rrect(x, y, w, h, 18); g.stroke(); g.restore();
}
function webOverlay(t, X0, Y0) {
  const g = ctx;
  if (t > WT.glide[1] - .05 && t < WT.tTap - .1) {               // tới đáy: vòng vàng lan ra + khung sáng quanh "Nhỏ nhất!"
    const x = X0 + WEB.gmin.x * SS, y = Y0 + WEB.gmin.y * SS;
    for (let k = 0; k < 2; k++) {
      const q = prog(t, WT.glide[1] + k * .35, WT.glide[1] + .8 + k * .35); if (q <= 0 || q >= 1) continue;
      g.save(); g.globalAlpha *= 1 - q; g.strokeStyle = C.goldS; g.lineWidth = 3; g.beginPath(); g.arc(x, y, lerp(8, 64, eOut(q)), 0, 7); g.stroke(); g.restore();
    }
    const m = WEB.minPill, pa = eOut(prog(t, WT.glide[1], WT.glide[1] + .3)) * (1 - prog(t, WT.tTap - .4, WT.tTap - .1));
    glowBox(X0 + m.x * SS - 7, Y0 + m.y * SS - 7, m.w * SS + 14, m.h * SS + 14, pa, t);
  }
  if (t > WT.wow - .05 && t < WT.sc4[0]) {                         // "tỉ số vẫn là 9/8"
    const m = WEB.wow, pa = eOut(prog(t, WT.wow, WT.wow + .3)) * (1 - prog(t, WT.sc4[0] - .25, WT.sc4[0]));
    glowBox(X0 + m.x * SS - 7, Y0 + m.y * SS - 7, m.w * SS + 14, m.h * SS + 14, pa, t);
  }
}
function statusBar(SX, SY, A) {                                  // thanh trạng thái + thanh địa chỉ trình duyệt
  const g = ctx, sw = PH.sw;
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, SY, sw, PH.bar);
  txt('9:41', SX + 66, SY + 33, { size: 25, w: 600, a: A, shadow: false });
  g.fillStyle = '#000'; rrect(SX + sw / 2 - 64, SY + 13, 128, 38, 19); g.fill();            // đảo camera
  const rx = SX + sw - 64, by = SY + 39;
  g.fillStyle = C.ink; for (let i = 0; i < 4; i++) { rrect(rx - 100 + i * 9, by - 6 - i * 3.6, 6, 6 + i * 3.6, 1.5); g.fill(); }
  g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(rx - 45, by + 1, 4 + i * 5.5, -PI * .76, -PI * .24); g.stroke(); }
  g.lineWidth = 2; rrect(rx - 20, by - 17, 40, 18, 5); g.stroke(); rrect(rx - 17, by - 14, 30, 12, 3); g.fill(); rrect(rx + 22, by - 11, 3, 6, 1.5); g.fill();
  const ux = SX + 18, uy = SY + 62, uw = sw - 36, uh = 46;
  g.fillStyle = '#1e1d20'; rrect(ux, uy, uw, uh, 23); g.fill(); g.strokeStyle = 'rgba(236,232,224,.1)'; g.lineWidth = 1.5; g.stroke();
  const lx = ux + 30, ly = uy + uh / 2 + 3;                         // ổ khóa
  g.strokeStyle = C.ink2; g.lineWidth = 2.4; g.beginPath(); g.arc(lx, ly - 6, 5.5, PI, 0); g.stroke();
  g.fillStyle = C.ink2; rrect(lx - 8, ly - 6, 16, 12, 2.5); g.fill();
  const dom = 'nguyenhuunhan2009.github.io', w1 = tw(dom, { size: 22, w: 500 });
  txt(dom, lx + 20, uy + uh / 2 + 1, { size: 22, w: 500, fill: C.ink, align: 'left', a: A, shadow: false });
  txt('/Toanhoc/cau6', lx + 20 + w1, uy + uh / 2 + 1, { size: 22, w: 400, fill: C.ink3, align: 'left', a: A, shadow: false });
}
const WCAP = [                                                   // chú thích dưới điện thoại, đổi theo lời dẫn
  [cW.mo + .35, 0, 'Mở ngay trên điện thoại · không cần cài'],
  [cW.keo - .15, 1, 'Kéo điểm tiếp xúc a', t => `V = ${fmt(Va(1.15 + .05 * Math.round((aWeb(t) - 1.15) / .05)), 1)} cm³`, 'V = 000,0 cm³'],
  [cW.dt - .15, 2, 'Chạm đồ thị V(a): tới đáy 90π'],
  [cW.thung - .1, 3, 'Nón cao 10 cm: thủng!'],
  [cW.coc - .15, 4, 'Đổi cốc khác: vẫn đúng 9/8'],
  [cW.buoc - .15, 5, 'Lời giải từng bước · Casio · Bẫy'],
];
function webCaption(t, A) {
  WCAP.forEach(([t0, n, s, live, ph], i) => {
    const t1 = i + 1 < WCAP.length ? WCAP[i + 1][0] : WT.out[0];
    const p = eOut(prog(t, t0, t0 + .35)), q = ease(prog(t, t1 - .12, t1 + .12)), a = A * p * (1 - q);
    if (a <= .01) return;
    const bad = n === 3, y = 1778 + (1 - p) * 28 - q * 16, size = 34;
    const sw0 = tw(s, { size, w: 600 }), bw = n ? 46 : 0, gap = n ? 16 : 0, lw = live ? tw(ph, { size: 30, w: 600, font: MONO }) + 34 : 0;
    const pw = sw0 + bw + gap + lw + 60, x0 = W / 2 - pw / 2;
    const g = ctx; g.save(); g.globalAlpha = a;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    rrect(x0, y - 38, pw, 76, 38); g.fillStyle = 'rgba(14,13,15,.88)'; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 2; g.strokeStyle = bad ? 'rgba(255,122,104,.75)' : 'rgba(241,220,171,.5)'; g.stroke();
    if (n) {
      const bx = x0 + 30 + bw / 2, gr = g.createLinearGradient(bx - 23, 0, bx + 23, 0);
      (bad ? [[0, '#ffa596'], [1, '#ff6a55']] : G_GOLD).forEach(([p, c]) => gr.addColorStop(p, c));
      g.fillStyle = gr; g.beginPath(); g.arc(bx, y, 23, 0, 7); g.fill();
    }
    g.restore();
    if (n) txt(String(n), x0 + 30 + bw / 2, y + 1, { size: 26, w: 800, fill: '#141210', a, shadow: false });
    txt(s, x0 + 30 + bw + gap, y + 1, { size, w: 600, fill: bad ? C.coral : C.ink, align: 'left', a, shadow: false });
    if (live) {                                                 // số đo chạy theo màn hình (khớp ô H, r, V của trang)
      const lx = x0 + 30 + bw + gap + sw0 + 17;
      g.save(); g.globalAlpha = a * .5; g.fillStyle = C.gold; g.fillRect(lx, y - 17, 2, 34); g.restore();
      txt(live(t), lx + 17, y + 1, { size: 30, w: 600, font: MONO, fill: C.goldS, align: 'left', a, shadow: false });
    }
  });
}
function drawWeb(t) {
  const pin = eOut(prog(t, P_WEB, P_WEB + .8)), pout = ease(prog(t, ...WT.out));
  const A = pin * (1 - pout); if (A <= .002) return;
  let dx = 0, dy = (1 - pin) * 300 - pout * 170;
  const ds = t - WT.stamp;                                       // "THỦNG NÓN!": máy rung tắt dần
  if (ds > 0 && ds < .6) { const k = 14 * Math.exp(-ds * 7.5), n = Math.floor(t * 60); dx += (hash(n + 3) - .5) * 2 * k; dy += (hash(n + 11) - .5) * 2 * k; }
  const sc = lerp(.86, 1, pin) * lerp(1, .9, pout), rot = (1 - pin) * -.06;
  const g = ctx, { w, h, bez, sw, sh, bar } = PH;
  g.save(); g.globalAlpha = A;
  g.translate(PH.x + w / 2 + dx, PH.y + h / 2 + dy); g.rotate(rot); g.scale(sc, sc); g.translate(-w / 2, -h / 2);
  const halo = g.createRadialGradient(w / 2, h * .45, 40, w / 2, h * .45, h * .75);   // quầng ấm phía sau máy
  halo.addColorStop(0, 'rgba(214,185,124,.15)'); halo.addColorStop(1, 'rgba(214,185,124,0)');
  g.fillStyle = halo; g.fillRect(-w * .7, -h * .3, w * 2.4, h * 1.6);
  g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 70; g.shadowOffsetY = 30;
  const body = g.createLinearGradient(0, 0, w, h); body.addColorStop(0, '#2c2a27'); body.addColorStop(.5, '#121112'); body.addColorStop(1, '#1f1d1b');
  rrect(0, 0, w, h, 88); g.fillStyle = body; g.fill(); g.restore();
  const rimG = g.createLinearGradient(0, 0, w, h); rimG.addColorStop(0, 'rgba(241,220,171,.6)'); rimG.addColorStop(.45, 'rgba(255,255,255,.12)'); rimG.addColorStop(1, 'rgba(214,185,124,.5)');
  g.lineWidth = 3; rrect(1.5, 1.5, w - 3, h - 3, 87); g.strokeStyle = rimG; g.stroke();
  g.fillStyle = '#2e2b28'; for (const [x, y, hh] of [[-4, 250, 66], [-4, 336, 104], [-4, 456, 104], [w - 1, 352, 150]]) { rrect(x, y, 5, hh, 2.5); g.fill(); }   // nút bên
  const SX = bez, SY = bez;
  g.save(); rrect(SX, SY, sw, sh, 70); g.clip();
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, SY, sw, sh);
  const X0 = SX, Y0 = SY + bar;
  g.save(); g.beginPath(); g.rect(X0, Y0, sw, PH.view); g.clip();
  for (const [n, y, a] of webScreen(t)) drawPageImg(n, y, a, X0, Y0);
  webOverlay(t, X0, Y0);
  drawTouch(t, X0, Y0);
  g.restore();
  statusBar(SX, SY, A);
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, Y0 + PH.view, sw, PH.home);
  g.fillStyle = 'rgba(236,232,224,.55)'; rrect(SX + sw / 2 - 70, SY + sh - 15, 140, 6, 3); g.fill();   // vạch home
  const gl = g.createLinearGradient(SX, SY, SX + sw, SY + sh * .6); gl.addColorStop(0, 'rgba(255,255,255,.07)'); gl.addColorStop(.35, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(SX, SY, sw, sh);                  // kính: vệt sáng chéo rất nhẹ
  g.restore();
  g.restore();
  webCaption(t, A);
}
async function loadWeb() {
  await Promise.all(Object.entries(WEB.shots).map(([k, s]) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { WIMG[k] = im; res(); };
    im.onerror = () => rej(new Error('thiếu ảnh web/' + s.file + ' — chạy "node chup-web.js" trước'));
    im.src = 'web/' + s.file;
  })));
  for (const im of Object.values(WIMG)) await im.decode();
}
// âm thanh đoạn web
{
  ev(P_WEB - .1, 'whoosh', { d: .8 }); ev(cW.mo, 'title');
  for (const w of [WT.sc0, WT.sc1, WT.sc2, WT.sc3, WT.sc4]) ev(w[0], 'card');
  ev(WT.drag[0] - .06, 'key'); ev(WT.drag[0], 'slide', { d: WT.drag[1] - WT.drag[0] }); ev(WT.drag[1], 'sweep', { d: WT.drag[2] - WT.drag[1] }); ev(WT.drag[2], 'slide', { d: WT.drag[3] - WT.drag[2] });
  ev(WT.gTap, 'key'); ev(WT.glide[1], 'ding', { f: 1567.98 });
  ev(WT.tTap, 'key'); ev(WT.stamp, 'stamp');
  ev(WT.hDrag[0] - .06, 'key'); ev(WT.hDrag[0], 'slide', { d: WT.hDrag[1] - WT.hDrag[0] }); ev(WT.wow, 'shimmer');
  WT.tabs.forEach(t => { ev(t, 'key'); ev(t + .06, 'pop', { n: 2 }); });
}

/* =====================================================================
   12. TIÊU ĐỀ, KHUNG CHUNG, KHUNG HÌNH
   ===================================================================== */
function header(t) {
  // thẻ mở đầu "Lời giải"
  const out = ease(prog(t, c1.s - .4, c1.s + .05));
  const ia = clamp(prog(t, .2, .65)) * (1 - out);
  if (ia > .01) {
    const dy = (1 - eOut(prog(t, .2, .8))) * 40 - out * 40;
    txt('CÂU 6 · TOÁN THỰC TẾ', W / 2, 238 + dy, { size: 30, w: 600, font: MONO, fill: C.gold, ls: 8, a: ia });
    txt('Lời giải', W / 2, 348 + dy, { size: 128, w: 400, it: true, font: SERIF, gold: true, a: ia, blur: 30 });
    rich([['Cốc parabol  ', { fill: C.ink2 }], ['h = 10 · R = 4', { fill: C.pink, font: MONO, w: 600 }]], W / 2, 462 + dy, { size: 36, w: 500, a: ia * prog(t, .45, .9) });
  }
  for (const s of TL.scenes) {
    const t0 = s.id === 'cat' ? c1.s - .1 : s.t0;
    const [a, dy] = appear(t, t0, s.t1 + .02, .55);
    if (a <= .01) continue;
    const kc = s.id === 'bay' ? C.coral : s.id === 'ket_qua' ? C.ok : C.gold;
    const kk = s.kicker.startsWith('BƯỚC') ? s.kicker + ' / 5' : s.kicker;
    txt(kk, W / 2, 228 + dy, { size: 30, w: 600, font: MONO, fill: kc, ls: 8, a });
    txt(s.title, W / 2, 300 + dy, { size: 66, w: 700, a });
  }
}
function frameDeco(t) {
  const g = ctx;
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T_END), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  brand(56, 92, ba, t, .9);
  txt('CÂU 6 · LỜI GIẢI', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
  credit(prog(t, .3, .8));
}

// nguồn đề bài: góc trên bên phải, hiện suốt video
function credit(a) {
  if (a <= .01) return;
  const nm = 'Anh Shipper Toán', x = W - 56, y = 134;
  txt(nm, x, y, { size: 26, w: 600, fill: C.goldS, align: 'right', a });
  txt('Nguồn đề: ', x - tw(nm, { size: 26, w: 600 }), y, { size: 26, w: 400, fill: C.ink2, align: 'right', a });
}
function flash(t, t0, d, col, amax) { const p = prog(t, t0, t0 + d); if (t < t0 || p >= 1) return; ctx.save(); ctx.globalAlpha = amax * (1 - p); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); }
function shake(t) {
  let sx = 0, sy = 0;
  for (const [t0, A] of SHAKES) { const d = t - t0; if (d < 0 || d > .6) continue; const a = A * Math.exp(-d * 7.5), n = Math.floor(t * 60); sx += (hash(n + t0 * 13) - .5) * 2 * a; sy += (hash(n + 7 + t0 * 17) - .5) * 2 * a; }
  return [sx, sy];
}
function a3D(t) {
  if (t < X1 + .8) return 1 - xf(t, X1 + .25, .7);
  if (t < P_CA + .8) return xf(t, P_KQ) * (1 - xf(t, P_CA));
  if (t > P_BM - .8) return xf(t, P_BM);
  return 0;
}
const LAYERS = [
  [t => t >= PL0 - .05 && t < P_DH + .5, t => [1 - xf(t, P_DH), -90 * xf(t, P_DH)], drawBoard],
  [t => t >= P_DH - .5 && t < P_KQ + .5, t => [xf(t, P_DH) * (1 - xf(t, P_KQ)), 90 * (1 - xf(t, P_DH)) - 90 * xf(t, P_KQ)], drawPage],
  [t => t >= P_KQ - .5 && t < P_CA + .5, t => [xf(t, P_KQ) * (1 - xf(t, P_CA)), -60 * xf(t, P_CA)], drawKQ],
  [t => t >= P_CA - .5 && t < P_BAY + .5, t => [xf(t, P_CA) * (1 - xf(t, P_BAY)), 90 * (1 - xf(t, P_CA)) - 90 * xf(t, P_BAY)], drawCasio],
  [t => t >= P_BAY - .5 && t < P_BM + .5, t => [xf(t, P_BAY) * (1 - xf(t, P_BM)), 90 * (1 - xf(t, P_BAY)) - 90 * xf(t, P_BM)], drawBay],
  [t => t >= P_BM - .5 && t < P_WEB + .2, t => [xf(t, P_BM) * (1 - xf(t, P_WEB - .25, .4)), 60 * (1 - xf(t, P_BM))], drawBM],
  [t => t >= P_WEB - .05 && t < OUT0 + .6, () => [1, 0], drawWeb],
  [t => t >= OUT0 - .05, () => [1, 0], drawOutro],
];
const PLATE = document.createElement('canvas'); PLATE.width = W; PLATE.height = H;
let PRE = false;
// nền đã làm mờ (đoạn web + thẻ QR): dựng 3D ở nửa độ phân giải cho nhanh — mờ 16 px thì không thấy khác
let GL_HALF = false;
function glHalf(on) {
  if (on === GL_HALF) return; GL_HALF = on;
  const w = on ? W / 2 : W, h = on ? H / 2 : H;
  renderer.setSize(w, h, false); LMs.forEach(m => m.resolution.set(w, h));
}
function render(t) {
  const g = main; ctx = main;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.drawImage(PLATE, 0, 0);
  updateScene(t);
  const A3 = a3D(t), [sx, sy] = shake(t);
  if (A3 > .002 && !PRE) {
    const qb = eOut(prog(t, P_WEB - .1, P_WEB + .6));
    glHalf(qb > .25);
    renderer.render(scene, camera);
    g.save(); g.globalAlpha = A3;
    if (qb > 0) { g.filter = `blur(${(16 * qb).toFixed(1)}px) brightness(${(1 - .45 * qb).toFixed(3)})`; g.drawImage(glc, -30 + sx, -50 + sy, W + 60, H + 100); }
    else g.drawImage(glc, sx, sy);
    g.restore();
  }
  for (const [on, ad, fn] of LAYERS) {
    if (!on(t)) continue;
    const [la, dy] = ad(t); if (la <= .002) continue;
    layx.setTransform(1, 0, 0, 1, 0, 0); layx.globalAlpha = 1; layx.clearRect(0, 0, W, H);
    ctx = layx; fn(t); ctx = main;
    g.save(); g.globalAlpha = clamp(la); g.drawImage(lay, sx, sy + dy); g.restore();
  }
  ctx = main;
  header(t);
  frameDeco(t);
  flash(t, X1 - .05, .3, '#fff4d6', .16);
  flash(t, c6.ans, .25, '#fff4d6', .22);
  flash(t, OUT0, .25, '#fff4d6', .18);
  const fi = 1 - prog(t, 0, .45); if (fi > 0) { g.fillStyle = `rgba(0,0,0,${fi})`; g.fillRect(0, 0, W, H); }
}
function makePlate() {                                   // nền phòng mờ cho các cảnh 2D (giữ không khí của cảnh 3D)
  const vis = [cup, cupGlow, cupRim, caustic, xray, cutGrp].map(o => [o, o.visible]);
  vis.forEach(([o]) => { o.visible = false; });
  camera.position.set(0, TY_B + 2, D_B); camera.lookAt(0, TY_B + 2, 0); camera.updateMatrixWorld();
  renderer.render(scene, camera);
  const p = PLATE.getContext('2d');
  p.fillStyle = '#000'; p.fillRect(0, 0, W, H);
  p.filter = 'blur(14px) brightness(.42) saturate(.85)'; p.drawImage(glc, -40, -60, W + 80, H + 120); p.filter = 'none';
  vis.forEach(([o, v]) => { o.visible = v; });
}
window.render = render;
window.EV = EV;
window.INFO = { T_END, FPS: 30, frames: Math.round(T_END * 30), OUT0, V_MIN: Va(A_MIN), url: QR.url };
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Cốc nón Nhân ữ ↓ ✓'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân Lời giải Bình luận'), document.fonts.load('italic 700 40px "Playfair Display"', 'a V'));
  for (const w of ['400', '500', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'V ≈ 283 cm³ CÂU fx-580VN X'));
  await Promise.all(loads);
  await loadWeb();
  // lượt "khô" để gom mọi công thức cần dựng, rồi dựng MathJax một lần
  PRE = true;
  for (let i = 0; i <= 3; i++) { for (let t = 0; t <= T_END; t += .1) render(t); if (!MATH_PENDING.length) break; await buildMath(); }
  PRE = false;
  makePlate();
  render(0); render(X1 + .1); render(P_KQ + 1); render(0);
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
