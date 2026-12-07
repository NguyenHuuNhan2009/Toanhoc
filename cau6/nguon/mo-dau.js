/* =====================================================================
   CÂU 6 · CỐC PARABOL & CHIẾC NÓN NHỎ NHẤT — ĐOẠN MỞ ĐẦU VIDEO 9:16
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt).
   Lớp 3D (Three.js): bàn gỗ, nắng xuyên rèm, cốc thủy tinh parabol, nón giấy kraft.
   Lớp 2D (canvas): chữ, thẻ, đồ thị, ba lựa chọn, thẻ mã QR.
   Mạch: hỏi → nón rơi → RẮC! thủng → tua lại → nón bè (804) → nón cao (335)
         → nón nhỏ nhất bao nhiêu? → 262 / 283 / 284? → QUÉT MÃ QR → (vào lời giải).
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
const C = { ink: '#f4f0e8', ink2: '#cdc8be', ink3: '#958f86', gold: '#d6b97c', goldS: '#f1dcab', coral: '#ff7a68', pink: '#f4a3c0', ok: '#9fd8b0', ice: '#cfe6ff' };
const G_GOLD = [[0, '#bf9a56'], [.26, '#f7e8c3'], [.46, '#d8bb7e'], [.64, '#fff4d6'], [.82, '#c8a768'], [1, '#f1dcab']];

/* ---------- tiện ích ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, a, b) => clamp((t - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eOut = t => 1 - Math.pow(1 - t, 3);
const eIn = t => t * t;
const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const eSine = t => -(Math.cos(PI * t) - 1) / 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (x, k = 0) => x.toFixed(k).replace('.', ',');

/* =====================================================================
   1. TOÁN
   Mặt cắt qua trục: O tâm miệng cốc, Oy là trục.  (P): y = 10 − (5/8)x².
   Nón tiếp xúc (P) tại hoành độ a: H = 5a²/8 + 10, r = (a² + 16)/(2a).
   ===================================================================== */
const R0 = 4, h0 = 10, k0 = h0 / (R0 * R0);
const yP = x => h0 - k0 * x * x;
const coneAt = a => { const Hh = h0 + k0 * a * a; return { H: Hh, r: Hh / (2 * k0 * a) }; };
const vol = (r, Hh) => PI * r * r * Hh / 3;
const A_MIN = R0 / Math.SQRT2;                        // 2√2
const HK = { H: 10, r: 5 };                           // nón "cao bằng cốc"
const X_CUT = (HK.H / HK.r) / k0;                    // giao của 10 − 2x với (P): x = 3,2
const Y_CUT = yP(X_CUT);                              // y = 3,6

/* =====================================================================
   2. DÒNG THỜI GIAN (giây) — khớp với lời dẫn trong kichban (loi-dan-mo-dau.txt)
   ===================================================================== */
const T = {
  q1: [.15, .95], q2: [1.0, 1.95], q3: 2.05,
  drop: 2.95, hit: 3.2, frz: 3.55, rw0: 4.55, rw1: 5.15,
  wide: 5.75, wideOut: 7.4, tall0: 7.45, tall: 8.1, tallOut: 9.3,
  sw0: 9.35, sw1: 11.8, abc: [12.25, 12.85, 13.45], cmt: 13.8,
  qr0: 14.75, end: 19.2
};
const LINES = [
  [0.10, 3.10, 'Cốc cao mười phân, úp nón cao mười phân lên, vừa khít không?'],
  [3.25, 4.35, 'Rắc! Thủng luôn!'],
  [5.25, 7.40, 'Nón bè: tám trăm lẻ bốn, phí quá!'],
  [7.50, 9.30, 'Nón cao: ba trăm ba mươi lăm.'],
  [9.45, 12.10, 'Vậy nón nhỏ nhất úp vừa khít là bao nhiêu?'],
  [12.25, 14.60, 'Hai sáu hai, hai tám ba, hay hai tám tư?'],
  [14.80, 19.00, 'Quét mã để tự tay úp nón trên mô phỏng ba đê. Lời giải ngay sau đây!']
];
const L1 = 'Cốc cao 10 cm.', L2 = 'Úp nón cao 10 cm lên…';
// sự kiện âm thanh (xuất cho sfx.py)
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });
for (const [s, [a, b]] of [[L1, T.q1], [L2, T.q2]]) for (let i = 0; i < s.length; i++) if (s[i] !== ' ') ev(a + (b - a) * (i + .5) / s.length, 'key');
ev(T.q3, 'pop', { n: 4 }); ev(0.05, 'descend', { d: T.drop }); ev(T.drop, 'slam'); ev(T.hit, 'rip'); ev(T.frz, 'stamp');
ev(T.rw0, 'rewind', { d: T.rw1 - T.rw0 }); ev(T.rw1, 'flash');
ev(T.rw1 + .05, 'morph', { d: .6 }); ev(T.wide - .15, 'card'); ev(T.wide, 'count', { d: .6 });
ev(T.tall0, 'morph', { d: .65 }); ev(T.tall - .1, 'card'); ev(T.tall + .05, 'count', { d: .55 });
ev(T.sw0, 'title'); ev(T.sw0 + .2, 'sweep', { d: T.sw1 - T.sw0 - .2 }); ev(T.sw1, 'hmm');
T.abc.forEach((t, i) => ev(t, 'pop', { n: i })); ev(T.cmt, 'tick');
ev(T.qr0 - .55, 'riser', { d: .55 }); ev(T.qr0, 'chime'); ev(T.qr0 + .95, 'scan', { d: 1.25 }); ev(T.qr0 + 2.25, 'beep'); ev(T.qr0 + 3.1, 'arrow');

/* =====================================================================
   3. CẢNH 3D
   ===================================================================== */
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 500);
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose(); }

function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// nền phòng tối, ấm
scene.background = ctex(256, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#040405'); gr.addColorStop(.42, '#0f0c0a'); gr.addColorStop(.62, '#1b1510'); gr.addColorStop(1, '#0a0806');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog(0x0c0a08, 70, 170);
// đốm sáng nhoè phía xa (bokeh)
{
  const tex = ctex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const r = rnd(21);
  for (let i = 0; i < 22; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color().setHSL(.08 + r() * .06, .7, .55 + r() * .25), transparent: true, opacity: .06 + r() * .16, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m); const sc = 2.5 + r() * 6;
    s.scale.set(sc, sc, 1); s.position.set(-55 + r() * 110, 4 + r() * 34, -60 - r() * 40); scene.add(s);
  }
}
// bàn gỗ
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
  for (let k = 0; k < 3; k++) {                        // mắt gỗ
    const cx = r() * w, cy = r() * h;
    for (let j = 9; j > 0; j--) { g.strokeStyle = `rgba(35,18,7,${.05 + j * .012})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cy, 6 + j * 7, 3 + j * 2.6, 0, 0, 7); g.stroke(); }
  }
  g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(0, h * .5 - 1, w, 2);   // khe ghép ván
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);
const table = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: .62, metalness: 0, clearcoat: .12, clearcoatRoughness: .45, envMapIntensity: .05, specularIntensity: .35 }));
table.rotation.x = -PI / 2; table.receiveShadow = true; scene.add(table);

// ánh sáng: nắng xiên qua rèm (giống ảnh chụp đề bài), đèn phụ ấm, viền lạnh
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

/* ---------- vật liệu ---------- */
const fresnel = (color, power, inten) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(color) }, uP: { value: power }, uI: { value: inten } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform vec3 uC; uniform float uP; uniform float uI; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),uP); gl_FragColor = vec4(uC*f*uI, f*uI); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
});
const kraftTex = ctex(1024, 512, (g, w, h) => {
  g.fillStyle = '#a97f50'; g.fillRect(0, 0, w, h);
  const r = rnd(9);
  for (let i = 0; i < 5200; i++) {                    // sợi giấy
    const x = r() * w, y = r() * h, l = 3 + r() * 14, a = r() * 6.28;
    g.strokeStyle = r() < .5 ? `rgba(70,45,20,${.05 + r() * .1})` : `rgba(235,205,160,${.04 + r() * .09})`; g.lineWidth = .5 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); g.stroke();
  }
  const gb = g.createLinearGradient(0, 0, w, 0); G_GOLD.forEach(([o, c]) => gb.addColorStop(o, c));
  g.fillStyle = gb; g.fillRect(0, h - 26, w, 9); g.fillRect(0, h - 44, w, 3);       // hai viền vàng kim ở chân nón
  g.fillStyle = 'rgba(60,38,16,.35)'; g.fillRect(0, 0, 3, h);                         // đường dán mép giấy
});
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);
const kraft = new THREE.MeshStandardMaterial({ map: kraftTex, roughness: .9, metalness: 0, side: THREE.DoubleSide, clippingPlanes: [clipPlane], clipShadows: true });
const kraftFlap = new THREE.MeshStandardMaterial({ map: kraftTex, roughness: .9, metalness: 0, side: THREE.DoubleSide });

/* ---------- cốc thủy tinh parabol (úp ngược) ---------- */
const TH = .2;
function cupProfile() {
  const n = 80, Ri = R0 - TH, hi = h0 - TH, P = [], O = [];
  for (let i = 0; i <= n; i++) { const x = Ri * i / n; P.push(new THREE.Vector2(x, hi * (1 - x * x / (Ri * Ri)))); }
  for (let i = n; i >= 0; i--) { const x = R0 * i / n; const v = new THREE.Vector2(x, yP(x)); P.push(v); O.push(v); }
  return { P, O };
}
const { P: CUP_P, O: CUP_O } = cupProfile();
const glass = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: .03, transmission: 1, thickness: .35, ior: 1.5, envMapIntensity: 1.5,
  clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, attenuationColor: new THREE.Color(0xe2f0ff), attenuationDistance: 2.4
});
const cup = new THREE.Mesh(new THREE.LatheGeometry(CUP_P, 160), glass); scene.add(cup);
const cupGlow = new THREE.Mesh(new THREE.LatheGeometry(CUP_O, 160), fresnel(0xdcecff, 2.4, .55)); cupGlow.renderOrder = 4; scene.add(cupGlow);
const cupRim = new THREE.Mesh(new THREE.TorusGeometry(R0 - TH / 2, TH * .6, 14, 180), new THREE.MeshPhysicalMaterial({ color: 0xf2f8ff, roughness: .05, transmission: .7, thickness: .2, ior: 1.5, clearcoat: 1, envMapIntensity: 1.8 }));
cupRim.rotation.x = PI / 2; cupRim.position.y = TH * .3; scene.add(cupRim);
// vệt sáng hội tụ (caustic) của cốc trên mặt bàn
const caustic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: .2,
  map: ctex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,230,190,1)'); gr.addColorStop(.25, 'rgba(255,215,160,.5)'); gr.addColorStop(.6, 'rgba(255,200,140,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); })
}));
caustic.rotation.x = -PI / 2; caustic.rotation.z = -.55; caustic.position.set(5.2, .03, -3.4); caustic.scale.set(9, 4.2, 1); scene.add(caustic);
// vùng cốc chọc thủng nón: phát sáng đỏ
const capPts = []; for (let i = 0; i <= 50; i++) { const x = X_CUT * (1 - i / 50); capPts.push(new THREE.Vector2(x * 1.012 + .015, yP(x) + .012)); }
const capGeo = new THREE.LatheGeometry(capPts, 140);
const capGlowMat = fresnel(0xff5a40, 1.6, 1.0);
const capGlow = new THREE.Mesh(capGeo, capGlowMat); capGlow.renderOrder = 6; scene.add(capGlow);
const capTint = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: 0xff4a32, transparent: true, opacity: .16, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
capTint.renderOrder = 5; scene.add(capTint);

/* ---------- nón giấy kraft (nón "cao bằng cốc") ---------- */
const coneProfile = []; for (let i = 0; i <= 48; i++) coneProfile.push(new THREE.Vector2(1 - i / 48, i / 48));
const unitCone = new THREE.LatheGeometry(coneProfile, 180);
const hookCone = new THREE.Mesh(unitCone, kraft); hookCone.castShadow = true; hookCone.receiveShadow = true; scene.add(hookCone);
// mép giấy rách: các cánh giấy bật ra quanh lỗ thủng
const flaps = new THREE.Group(); scene.add(flaps);
{
  const r = rnd(33), N = 16, dir = new THREE.Vector2(-X_CUT, h0 - Y_CUT).normalize();     // hướng đường sinh lên đỉnh
  for (let i = 0; i < N; i++) {
    const th = (i + .5) / N * 2 * PI + (r() - .5) * .12, hw = X_CUT * Math.sin(PI / N) * 1.04, L = .9 + r() * .9;
    const tip = (r() - .5) * hw * .9;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, 0, 0, hw, 0, 0, tip + hw * .35, L * .55, 0, -hw, 0, 0, tip + hw * .35, L * .55, 0, tip, L, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, .3, .08, .3, .05, .38, 0, .3, .05, .38, .03, .42], 2));
    g.computeVertexNormals();
    const X = new THREE.Vector3(-Math.sin(th), 0, Math.cos(th));
    const Y = new THREE.Vector3(dir.x * Math.cos(th), dir.y, dir.x * Math.sin(th));
    const Z = new THREE.Vector3().crossVectors(X, Y);
    const out = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
    if (Z.dot(out) < 0) { X.negate(); Z.negate(); }
    const piv = new THREE.Group();
    piv.position.set(X_CUT * Math.cos(th), Y_CUT, X_CUT * Math.sin(th));
    piv.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const m = new THREE.Mesh(g, kraftFlap); m.castShadow = true;
    piv.add(m); piv.userData = { m, bend: 1.9 + r() * .9, del: r() * .05 };
    flaps.add(piv);
  }
}
// mảnh giấy vụn bay ra
const bits = [];
{
  const r = rnd(77), geo = new THREE.PlaneGeometry(1, .7);
  for (let i = 0; i < 46; i++) {
    const th = r() * 2 * PI, sp = 2.5 + r() * 6, up = 3 + r() * 8, s = .16 + r() * .26;
    const m = new THREE.Mesh(geo, kraftFlap); m.scale.set(s, s, s); m.castShadow = true; scene.add(m);
    const p0 = new THREE.Vector3(X_CUT * Math.cos(th), Y_CUT + r() * 1.5, X_CUT * Math.sin(th));
    const v = new THREE.Vector3(Math.cos(th) * sp, up, Math.sin(th) * sp);
    const tl = (v.y + Math.sqrt(v.y * v.y + 2 * 22 * p0.y)) / 22;          // lúc chạm bàn (g = 22)
    bits.push({ m, p0, v, tl, spin: new THREE.Vector3(r() * 14 - 7, r() * 14 - 7, r() * 14 - 7), rz: r() * 6.28, del: r() * .06 });
  }
}

/* ---------- nón "x-quang" khi phân tích (trong suốt + đường sinh vàng kim) ---------- */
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

/* =====================================================================
   4. TRẠNG THÁI THEO THỜI GIAN
   ===================================================================== */
// thời gian của cảnh "nón rơi" (đóng băng rồi tua ngược)
function sceneT(t) {
  if (t < T.frz) return t;
  if (t < T.rw0) return T.frz;
  if (t < T.rw1) return lerp(T.frz, .35, ease(prog(t, T.rw0, T.rw1)));
  return .35;
}
const LIFT0 = 10.6, LIFT1 = 2.4;
function hookLift(st) {
  if (st < T.drop) return lerp(LIFT0, LIFT1, eSine(st / T.drop));
  if (st < T.hit) return LIFT1 * (1 - eIn(prog(st, T.drop, T.hit)));
  return 0;
}
// điểm tiếp xúc a khi phân tích
function aAt(t) {
  if (t < T.wide - .6) return 1;
  if (t < T.tall0) return 1;
  if (t < T.tall) return lerp(1, 4, ease(prog(t, T.tall0, T.tall)));
  if (t < T.sw0) return 4;
  if (t < T.sw0 + 1.25) return lerp(4, 1.65, ease(prog(t, T.sw0, T.sw0 + 1.25)));
  if (t < T.sw1) return lerp(1.65, A_MIN, ease(prog(t, T.sw0 + 1.25, T.sw1)));
  return A_MIN;
}
function xrayDims(t) {
  const c = coneAt(aAt(t));
  const m = ease(prog(t, T.rw1, T.wide - .1));              // từ nón "cao bằng cốc" hoà sang nón bè
  return { H: lerp(HK.H, c.H, m), r: lerp(HK.r, c.r, m), lift: lerp(LIFT0 * .97, 0, eOut(prog(t, T.rw1, T.wide - .1))), ring: prog(t, T.wide - .35, T.wide + .1) };
}
// camera: [t, tâm y, khoảng cách, góc phương vị, góc ngẩng]
const CAM_HOOK = [[0, 12.6, 68, .30, .15], [T.drop, 8.8, 52, .2, .13], [T.hit, 7.6, 45, .16, .12], [T.frz, 7.4, 43.5, .15, .12]];
const CAM_MATH = [[T.rw1, 12.4, 67, .29, .15], [T.wide, 6.2, 70, .52, .19], [T.tall0, 6.2, 70, .72, .19], [T.tall, 9.2, 74, .84, .15], [T.sw0, 9.2, 76, .92, .15],
  [T.sw0 + .8, 7.2, 80, 1.05, .17], [T.sw1, 6.4, 74, 1.25, .17], [T.qr0, 6.2, 72, 1.42, .17], [T.end, 6.6, 66, 1.95, .19]];
function keyed(K, t) {
  if (t <= K[0][0]) return K[0].slice(1);
  for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const e = ease(prog(t, K[i][0], K[i + 1][0])); return K[i].slice(1).map((v, j) => lerp(v, K[i + 1][j + 1], e)); }
  return K[K.length - 1].slice(1);
}
function setCamera(t, st) {
  let [ty, d, az, el] = t < T.rw1 ? keyed(CAM_HOOK, st) : keyed(CAM_MATH, t);
  if (t >= T.frz && t < T.rw0) d *= 1 - .07 * eSine(prog(t, T.frz, T.rw0));
  const tg = new THREE.Vector3(0, ty, 0);
  camera.position.set(tg.x + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tg.z + d * Math.cos(el) * Math.cos(az));
  // rung khung hình lúc va chạm
  if (st >= T.hit && t < T.rw1) {
    const a = .55 * Math.exp(-(st - T.hit) * 7.5), n = Math.floor(st * 60);
    camera.position.x += (hash(n) - .5) * 2 * a; camera.position.y += (hash(n + 9) - .5) * 2 * a;
  }
  camera.lookAt(tg);
  camera.updateMatrixWorld();
}

function updateScene(t) {
  const st = sceneT(t), math = t >= T.rw1;
  const lift = hookLift(st), torn = !math && st >= T.hit;
  hookCone.visible = !math; hookCone.scale.set(HK.r, HK.H, HK.r);
  hookCone.position.y = lift;
  // nón hơi lún xuống lúc va chạm
  if (torn) { const q = Math.exp(-(st - T.hit) * 9) * Math.sin((st - T.hit) * 38); hookCone.scale.y = HK.H * (1 - .025 * q); }
  clipPlane.constant = torn ? Y_CUT : 1e4;
  flaps.visible = torn;
  if (torn) for (const f of flaps.children) { const u = f.userData, p = prog(st - u.del, T.hit, T.hit + .2); f.rotation.set(0, 0, 0); u.m.rotation.x = u.bend * eBack(p); }
  for (const b of bits) {
    const tt = st - T.hit - b.del;
    b.m.visible = torn && tt > 0;
    if (!b.m.visible) continue;
    if (tt < b.tl) {
      b.m.position.set(b.p0.x + b.v.x * tt, b.p0.y + b.v.y * tt - 11 * tt * tt, b.p0.z + b.v.z * tt);
      b.m.rotation.set(b.spin.x * tt, b.spin.y * tt, b.spin.z * tt);
    } else {
      b.m.position.set(b.p0.x + b.v.x * b.tl, .012, b.p0.z + b.v.z * b.tl);
      b.m.rotation.set(-PI / 2, 0, b.rz);
    }
  }
  const capA = torn ? clamp((st - T.hit) / .12) : 0;
  capGlow.visible = capTint.visible = capA > 0;
  capGlowMat.uniforms.uI.value = capA * (.85 + .25 * Math.sin(t * 9));
  capTint.material.opacity = .16 * capA;
  caustic.material.opacity = .2 * (math ? .55 : clamp(lift / 6, .25, 1));
  // nón phân tích
  xray.visible = math;
  if (math) {
    const d = xrayDims(t);
    xBody.scale.set(d.r, d.H, d.r); xray.position.y = d.lift; apexDot.position.y = d.H;
    const a = aAt(t); setRing(a);
    const pulse = t > T.sw1 ? .5 + .5 * Math.sin((t - T.sw1) * 6) : 0;
    ringCore.visible = ringHalo.visible = d.ring > 0.01;
    ringCore.position.y = ringHalo.position.y = yP(a) - d.lift;
    ringHalo.material.opacity = (.3 + .25 * pulse) * d.ring; ringCore.scale.setScalar(1);
  }
  setCamera(t, st);
}

/* =====================================================================
   5. LỚP 2D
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
function rich(parts, x, y, base = {}) {                // các đoạn chữ khác kiểu trên cùng một dòng, căn giữa tại x
  const ws = parts.map(([s, o]) => tw(s, { ...base, ...o })), tot = ws.reduce((a, b) => a + b, 0);
  let cx = x - tot / 2;
  parts.forEach(([s, o], i) => { txt(s, cx, y, { ...base, ...o, align: 'left' }); cx += ws[i]; });
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function glassCard(x, y, w, h, o = {}) {
  const g = ctx; g.save(); g.globalAlpha = clamp(o.a ?? 1);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 18;
  rrect(x, y, w, h, o.r || 34); g.fillStyle = o.bg || 'rgba(14,13,15,.84)'; g.fill(); g.shadowColor = 'transparent';
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.4, 'rgba(255,255,255,.015)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 2; g.strokeStyle = o.border || 'rgba(236,232,224,.16)'; g.stroke();
  if (o.goldTop) { const gl = g.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(214,185,124,0)'); gl.addColorStop(.5, 'rgba(241,220,171,.95)'); gl.addColorStop(1, 'rgba(214,185,124,0)'); g.strokeStyle = gl; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 60, y + 1); g.lineTo(x + w - 60, y + 1); g.stroke(); }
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
const appear = (t, t0, t1, d = .55) => { const p = eOut(prog(t, t0, t0 + d)), q = t1 ? ease(prog(t, t1 - .3, t1)) : 0; return [p * (1 - q), (1 - p) * 60 + q * -30, .92 + .08 * eBack(prog(t, t0, t0 + d))]; };
const P3 = new THREE.Vector3();
function proj(x, y, z = 0) { P3.set(x, y, z).project(camera); return [(P3.x * .5 + .5) * W, (-P3.y * .5 + .5) * H]; }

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

/* ---------- các phần chữ của từng nhịp ---------- */
function typeLine(s, t0, t1, t, x, y, o) {
  const n = Math.floor(s.length * prog(t, t0, t1)); if (n <= 0) return;
  const cur = n < s.length && Math.floor(t * 8) % 2 ? '|' : '';
  txt(s.slice(0, n) + cur, x, y, o);
}
function dimBar(x0, y0, x1, y1, label, col, a, side = -1) {   // thước đo chiều cao trong ảnh 3D
  if (a <= .01) return;
  const [ax, ay] = proj(x0, y0), [bx, by] = proj(x1, y1), g = ctx;
  g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 4; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 10;
  const yb = lerp(ay, by, a);
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, yb); g.stroke();
  for (const yy of [ay, yb]) { g.beginPath(); g.moveTo(ax - 16, yy); g.lineTo(ax + 16, yy); g.stroke(); }
  g.restore();
  pill(label, ax + side * 92, (ay + yb) / 2, { size: 34, color: col, border: col, a, font: MONO, w: 600 });
}
function drawHook(t) {
  const st = sceneT(t), gone = 1 - prog(t, T.hit, T.hit + .12);
  // câu hỏi gõ chữ
  if (t < T.hit + .15) {
    typeLine(L1, ...T.q1, t, W / 2, 300, { size: 66, w: 700, a: gone });
    typeLine(L2, ...T.q2, t, W / 2, 392, { size: 66, w: 700, a: gone });
    const p = prog(t, T.q3, T.q3 + .35);
    if (p > 0) txt('vừa khít không?', W / 2, 515, { size: 104, w: 800, gold: true, sc: lerp(1.6, 1, eBack(p)), a: clamp(p * 3) * gone, blur: 30 });
  }
  // thước đo: cốc cao 10, nón cao 10
  if (t < T.hit + .15) {
    dimBar(-R0 - 1.6, 0, -R0 - 1.6, h0, '10 cm', C.pink, prog(t, .55, 1.15) * gone, -1);
    const lift = hookLift(st);
    dimBar(HK.r + 1.4, lift, HK.r + 1.4, lift + HK.H, '10 cm', C.goldS, prog(t, 1.15, 1.75) * gone, -1);
  }
  // RẮC!
  if (st >= T.hit && t < T.frz + .25) {
    const p = prog(st, T.hit, T.hit + .16), [vx0, vy0] = proj(0, h0), vx = vx0 + 110, vy = vy0 + 150;
    const out = 1 - prog(t, T.frz, T.frz + .2);
    const g = ctx; g.save(); g.translate(vx + 120, vy - 120); g.rotate(-.18); g.scale(lerp(.3, 1, eBack(p)), lerp(.3, 1, eBack(p))); g.globalAlpha = clamp(p * 4) * out;
    g.beginPath(); for (let i = 0; i < 26; i++) { const ang = i / 26 * 2 * PI, rr = i % 2 ? 78 : 128 + 14 * hash(i); g.lineTo(rr * Math.cos(ang) * 1.3, rr * Math.sin(ang)); } g.closePath();
    g.fillStyle = '#ffe14d'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1a1206'; g.stroke();
    g.restore();
    txt('RẮC!', vx + 120, vy - 122, { size: 74, w: 800, fill: '#1a1206', rot: -.18, sc: lerp(.3, 1, eBack(p)), a: clamp(p * 4) * out, shadow: false });
  }
  // đóng băng: THỦNG!
  if (t >= T.frz && t < T.rw0 + .15) {
    const inP = prog(t, T.frz, T.frz + .22), outP = prog(t, T.rw0 - .05, T.rw0 + .12);
    txt('THỦNG!', W / 2, 400, { size: 190, w: 800, fill: '#ff4a3a', stroke: '#ffffff', sw: 16, rot: -.1, sc: lerp(1.9, 1, eBack(inP)) * (1 - .3 * outP), a: clamp(inP * 4) * (1 - outP), blur: 34 });
    const q = prog(t, T.frz + .25, T.frz + .5) * (1 - outP);
    rich([['Nón cao bằng cốc ', { fill: C.ink }], ['→ thủng ngay!', { fill: '#ffb4a8' }]], W / 2, 575, { size: 54, w: 700, a: q });
  }
}
function drawRewindOSD(t) {
  const a = clamp(prog(t, T.rw0, T.rw0 + .08)) * (1 - prog(t, T.rw1 - .05, T.rw1));
  if (a <= 0) return;
  const g = ctx;
  // dải nhiễu ngang kiểu băng từ
  const fr = Math.floor(t * 30);
  for (let i = 0; i < 12; i++) {
    const y = Math.floor(hash(i * 3.7 + fr * 1.3) * H), h = 14 + hash(i * 1.9 + fr) * 70, dx = (hash(i * 7.3 + fr * .7) - .5) * 90 * a;
    g.drawImage(cv, 0, y, W, h, dx, y, W, h);
  }
  g.save(); g.globalAlpha = .2 * a; g.fillStyle = '#000'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2); g.restore();
  g.save(); g.globalAlpha = .1 * a; g.fillStyle = '#5aa0ff'; g.fillRect(0, 0, W, H); g.restore();
  txt('◀◀  TUA LẠI', 90, 250, { size: 58, w: 700, font: MONO, align: 'left', a, fill: '#ffffff', blur: 8 });
  txt('PLAY', 90, 320, { size: 30, w: 400, font: MONO, align: 'left', a: a * .7, fill: '#ffffff', blur: 6 });
}
function statCard(t, t0, t1, kicker, val, unit, tag) {
  const [a, dy, sc] = appear(t, t0, t1); if (a <= .01) return;
  const x = 100, y = 1488 + dy, w = 820, h = 210;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-(x + w / 2), -(y + h / 2));
  glassCard(x, y, w, h, { a, goldTop: true });
  txt(kicker, x + 48, y + 52, { size: 28, w: 600, font: MONO, fill: C.ink3, align: 'left', ls: 3, a, shadow: false });
  const v = Math.round(val * eOut(prog(t, t0 + .1, t0 + .7)));
  txt('V ≈ ', x + 48, y + 135, { size: 66, w: 400, font: MONO, fill: C.ink2, align: 'left', a, shadow: false });
  const wv = tw('V ≈ ', { size: 66, w: 400, font: MONO });
  txt(String(v), x + 48 + wv, y + 133, { size: 92, w: 700, font: MONO, gold: true, align: 'left', a, shadow: false });
  const wn = tw(String(Math.round(val)), { size: 92, w: 700, font: MONO });
  txt(unit, x + 58 + wv + wn, y + 140, { size: 44, w: 400, font: MONO, fill: C.ink2, align: 'left', a, shadow: false });
  const pp = prog(t, t0 + .65, t0 + .9);
  pill(tag, x + w - 120, y + 132, { size: 38, color: '#ffd2ca', border: C.coral, bg: 'rgba(60,16,10,.8)', a: a * clamp(pp * 3), sc: lerp(1.5, 1, eBack(pp)), rot: -.06 });
  ctx.restore();
}
function drawMath(t) {
  // tiêu đề nhịp "thử nón khác"
  {
    const [a, dy] = appear(t, T.rw1 + .15, T.sw0 + .05, .5);
    if (a > .01) {
      txt('THỬ LẠI', W / 2, 228 + dy, { size: 30, w: 600, font: MONO, fill: C.gold, ls: 8, a });
      txt('Nón khác thì sao?', W / 2, 300 + dy, { size: 70, w: 700, a });
    }
  }
  statCard(t, T.wide - .15, T.wideOut, 'NÓN BÈ · THẤP MÀ RỘNG', vol(coneAt(1).r, coneAt(1).H), 'cm³', 'PHÍ QUÁ!');
  statCard(t, T.tall - .1, T.tallOut, 'NÓN CAO · ĐÁY = MIỆNG CỐC', vol(4, 20), 'cm³', 'VẪN TO');
  // nhịp câu hỏi chính
  {
    const [a, dy, sc] = appear(t, T.sw0, T.qr0 + .1, .6);
    if (a > .01) {
      rich([['Nón ', { fill: C.ink }], ['NHỎ NHẤT', { gold: true }]], W / 2, 250 + dy, { size: 92, w: 800, a, sc });
      txt('úp vừa khít là bao nhiêu?', W / 2, 352 + dy, { size: 60, w: 600, a, fill: C.ink });
    }
  }
  drawGraphCard(t);
  drawChoices(t);
}
function drawGraphCard(t) {
  const [a, dy] = appear(t, T.sw0 + .25, T.abc[0] - .05, .55); if (a <= .01) return;
  const x = 100, y = 1395 + dy, w = 820, h = 320;
  glassCard(x, y, w, h, { a, goldTop: true });
  txt('THỂ TÍCH THEO ĐIỂM TIẾP XÚC', x + 44, y + 46, { size: 25, w: 600, font: MONO, fill: C.ink3, ls: 3, align: 'left', a, shadow: false });
  const qa = .65 + .35 * Math.sin(t * 7);
  txt('V = ', x + w - 250, y + 48, { size: 38, w: 400, font: MONO, fill: C.ink2, align: 'left', a, shadow: false });
  txt('???', x + w - 160, y + 48, { size: 42, w: 700, font: MONO, fill: C.goldS, align: 'left', a: a * qa, shadow: false });
  const px0 = x + 70, px1 = x + w - 50, py0 = y + 90, py1 = y + h - 50;
  const X = av => lerp(px0, px1, (av - 1) / 3), Y = v => lerp(py1, py0, (v - 250) / (830 - 250));
  const g = ctx; g.save(); g.globalAlpha = a;
  g.strokeStyle = 'rgba(236,232,224,.25)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(px0, py0 - 10); g.lineTo(px0, py1); g.lineTo(px1 + 14, py1); g.stroke();
  txt('V', px0 - 26, py0, { size: 30, it: true, font: SERIF, w: 400, fill: C.ink2, a, shadow: false });
  txt('a', px1 + 24, py1, { size: 32, it: true, font: SERIF, w: 400, fill: C.ink2, a, shadow: false });
  const av = aAt(t);
  // đường cong mờ toàn bộ + vết đã quét
  g.beginPath(); for (let i = 0; i <= 120; i++) { const u = 1 + 3 * i / 120, X1 = X(u), Y1 = Y(vol(coneAt(u).r, coneAt(u).H)); i ? g.lineTo(X1, Y1) : g.moveTo(X1, Y1); }
  g.strokeStyle = 'rgba(236,232,224,.16)'; g.lineWidth = 3; g.stroke();
  const draw = prog(t, T.sw0 + .25, T.sw0 + 1.0);
  g.beginPath(); for (let i = 0; i <= 120; i++) { const u = 1 + 3 * i / 120; if (u > 1 + 3 * draw) break; const X1 = X(u), Y1 = Y(vol(coneAt(u).r, coneAt(u).H)); i ? g.lineTo(X1, Y1) : g.moveTo(X1, Y1); }
  const gr = g.createLinearGradient(px0, 0, px1, 0); gr.addColorStop(0, '#c7b8ff'); gr.addColorStop(1, '#e6cf9c');
  g.strokeStyle = gr; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
  if (t > T.sw0 + .9) {
    const cx = X(av), cy = Y(vol(coneAt(av).r, coneAt(av).H));
    if (t > T.sw1) {
      const q = prog(t, T.sw1, T.sw1 + .4);
      g.setLineDash([8, 8]); g.strokeStyle = `rgba(214,185,124,${.7 * q})`; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, py1); g.stroke(); g.setLineDash([]);
      g.fillStyle = `rgba(214,185,124,${.25 * q})`; g.beginPath(); g.arc(cx, cy, 26 + 6 * Math.sin(t * 6), 0, 7); g.fill();
      pill('?', cx, cy - 64, { size: 40, color: '#0d0d0f', bg: C.goldS, border: C.goldS, a: a * q, sc: lerp(1.6, 1, eBack(q)) });
    }
    g.fillStyle = '#fbf8f1'; g.strokeStyle = '#0b0b0d'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill(); g.stroke();
  }
  g.restore();
}
function drawChoices(t) {
  const opts = [['A', '262'], ['B', '283'], ['C', '284']], xs = [235, 500, 765];
  const out = ease(prog(t, T.qr0 - .1, T.qr0 + .25));
  opts.forEach(([L, v], i) => {
    const p = prog(t, T.abc[i], T.abc[i] + .35); if (p <= 0) return;
    const a = clamp(p * 3) * (1 - out), sc = lerp(.4, 1, eBack(p)), x = xs[i], y = 1500;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
    glassCard(x - 118, y - 100, 236, 200, { a, r: 30, border: 'rgba(214,185,124,.45)' });
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x - 72, y - 52, 26, 0, 7); ctx.fill(); ctx.restore();
    txt(L, x - 72, y - 50, { size: 32, w: 800, fill: '#0d0d0f', a, shadow: false });
    txt(v, x, y + 18, { size: 78, w: 700, font: MONO, fill: C.ink, a, shadow: false });
    txt('cm³', x, y + 74, { size: 30, w: 400, font: MONO, fill: C.ink3, a, shadow: false });
    ctx.restore();
  });
  const c = prog(t, T.cmt, T.cmt + .4) * (1 - out);
  if (c > 0) rich([['Chọn trước, ', { fill: C.ink }], ['bình luận đáp án', { fill: C.goldS }], [' ↓', { fill: C.ink }]], W / 2, 1668, { size: 44, w: 600, a: c });
}

/* ---------- thẻ mã QR ---------- */
const QR = window.QRDATA;
function inFinder(r, c, n) { return (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8); }
function drawQR(g, x, y, size, t, logo = true, fk = .92) {          // vẽ mã vào ô vuông (x, y, size)
  const n = QR.n, m = size / n, cc = (n - 1) / 2, hole = logo ? 3 : -1;
  g.save(); g.fillStyle = '#0d0d0f';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (QR.rows[r][c] !== '1' || inFinder(r, c, n)) continue;
    if (Math.abs(r - cc) < hole && Math.abs(c - cc) < hole) continue;
    g.beginPath(); g.roundRect(x + c * m + m * (1 - fk) / 2, y + r * m + m * (1 - fk) / 2, m * fk + .6, m * fk + .6, m * .23 * fk); g.fill();
  }
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {    // ba mắt định vị (giữ đủ tương phản để máy quét nhận ra)
    const fx = x + c0 * m, fy = y + r0 * m;
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.roundRect(fx, fy, 7 * m, 7 * m, 1.25 * m); g.fill();
    g.fillStyle = '#f1ede5'; g.beginPath(); g.roundRect(fx + m, fy + m, 5 * m, 5 * m, .65 * m); g.fill();
    const gg = g.createLinearGradient(fx + 2 * m, fy + 2 * m, fx + 5 * m, fy + 5 * m); gg.addColorStop(0, '#0d0d0f'); gg.addColorStop(.55, '#2a2116'); gg.addColorStop(1, '#0d0d0f');
    g.fillStyle = gg; g.beginPath(); g.roundRect(fx + 2 * m, fy + 2 * m, 3 * m, 3 * m, .8 * m); g.fill();
    g.strokeStyle = 'rgba(214,185,124,.85)'; g.lineWidth = m * .1; g.beginPath(); g.roundRect(fx + 2.4 * m, fy + 2.4 * m, 2.2 * m, 2.2 * m, .55 * m); g.stroke();
  }
  if (logo) {                                                       // biểu tượng giữa: cốc parabol + nón
    const s = 5.3 * m, lx = x + cc * m + m / 2, ly = y + cc * m + m / 2;
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.roundRect(lx - s / 2, ly - s / 2, s, s, s * .26); g.fill();
    g.lineWidth = s * .075; g.lineJoin = 'round'; g.lineCap = 'round';
    const by = ly + s * .3;
    const cg = g.createLinearGradient(lx - s * .3, 0, lx + s * .3, 0); G_GOLD.forEach(([p, c]) => cg.addColorStop(p, c));
    g.strokeStyle = cg; g.beginPath(); g.moveTo(lx - s * .34, by); g.lineTo(lx, ly - s * .36); g.lineTo(lx + s * .34, by); g.stroke();
    g.strokeStyle = C.pink; g.beginPath();
    for (let i = 0; i <= 24; i++) { const u = -1 + 2 * i / 24, px = lx + u * s * .2, py = by - (1 - u * u) * s * .4; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    g.strokeStyle = '#f1ede5'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(lx - s * .38, by + s * .02); g.lineTo(lx + s * .38, by + s * .02); g.stroke();
  }
  g.restore();
}
window.renderQRImage = (size = 1200, logo = true) => {           // ảnh mã QR riêng (đặt trên trang web)
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = '#f1ede5'; g.fillRect(0, 0, size, size);
  const m = size / (QR.n + 8), pad = 4 * m; drawQR(g, pad, pad, size - 2 * pad, 0, logo, 1);
  return c.toDataURL('image/png');
};
function drawQRCard(t) {
  const p = eOut(prog(t, T.qr0, T.qr0 + .7)); if (p <= 0) return;
  const g = ctx, x = 110, w = 860, y = 330 + (1 - p) * 140, h = 1260, a = p;
  ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(.94 + .06 * p, .94 + .06 * p); ctx.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  // tiêu đề
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.shadowColor = C.gold; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(W / 2 - tw('MÔ PHỎNG 3D · CÂU 6', { size: 28, font: MONO, ls: 6 }) / 2 - 26, y + 88, 7, 0, 7); ctx.fill(); ctx.restore();
  txt('MÔ PHỎNG 3D · CÂU 6', W / 2, y + 88, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
  txt('Tự tay úp nón', W / 2, y + 178, { size: 84, w: 300, a, shadow: false });
  txt('trước khi xem lời giải', W / 2, y + 268, { size: 66, w: 400, it: true, font: SERIF, gold: true, a, shadow: false });
  // tấm mã QR
  const qs = 540, qx = W / 2 - qs / 2, qy = y + 340, q = eOut(prog(t, T.qr0 + .25, T.qr0 + .85));
  ctx.save(); ctx.globalAlpha = a * q; ctx.translate(W / 2, qy + qs / 2); ctx.scale(lerp(.8, 1, eBack(q)), lerp(.8, 1, eBack(q))); ctx.translate(-W / 2, -(qy + qs / 2));
  ctx.shadowColor = 'rgba(214,185,124,.35)'; ctx.shadowBlur = 60;
  ctx.fillStyle = '#f1ede5'; rrect(qx, qy, qs, qs, 38); ctx.fill(); ctx.shadowColor = 'transparent';
  drawQR(ctx, qx + 34, qy + 34, qs - 68, t, true);
  // tia quét
  const sp = ((t - T.qr0 - .95) % 1.7 + 1.7) % 1.7 / 1.25;
  if (t > T.qr0 + .95 && sp <= 1) {
    const sy = qy + 30 + (qs - 60) * eSine(sp);
    const lg = ctx.createLinearGradient(0, sy - 60, 0, sy + 4); lg.addColorStop(0, 'rgba(159,216,176,0)'); lg.addColorStop(1, 'rgba(159,216,176,.16)');
    ctx.fillStyle = lg; ctx.fillRect(qx + 20, sy - 60, qs - 40, 64);
    ctx.fillStyle = 'rgba(159,216,176,.8)'; ctx.shadowColor = '#9fd8b0'; ctx.shadowBlur = 16; ctx.fillRect(qx + 16, sy, qs - 32, 3); ctx.shadowBlur = 0;
  }
  ctx.restore();
  // khung góc nhấp nháy
  const bp = 1 + .02 * Math.sin(t * 5), o = 26 * bp, L = 70;
  ctx.save(); ctx.globalAlpha = a * q; ctx.strokeStyle = C.goldS; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = W / 2 + sx * (qs / 2 + o), cy = qy + qs / 2 + sy * (qs / 2 + o);
    ctx.beginPath(); ctx.moveTo(cx, cy - sy * L); ctx.lineTo(cx, cy); ctx.lineTo(cx - sx * L, cy); ctx.stroke();
  }
  ctx.restore();
  // đường dẫn + gợi ý
  const b = prog(t, T.qr0 + .7, T.qr0 + 1.1);
  txt('nguyenhuunhan2009.github.io/Toanhoc/cau6', W / 2, y + 960, { size: 29, w: 400, font: MONO, fill: C.ink2, a: a * b, shadow: false });
  const feats = ['Kéo nón', 'Xem V đổi ngay', 'Tìm nón nhỏ nhất'], fw = feats.map(s => tw(s, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s, v) => s + v, 0) + gap * 2) / 2;
  feats.forEach((s, i) => {
    const c = prog(t, T.qr0 + .9 + i * .15, T.qr0 + 1.2 + i * .15);
    pill(s, fx + fw[i] / 2, y + 1040, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, T.qr0 + 3.0, T.qr0 + 3.4), bob = 8 * Math.sin((t - T.qr0) * 6);
  rich([['Lời giải ', { fill: C.ink }], ['ngay sau đây', { gold: true, it: true, font: SERIF, w: 400, size: 56 }]], W / 2, y + 1160, { size: 50, w: 600, a: a * d });
  txt('↓', W / 2, y + 1225 + bob, { size: 46, w: 700, fill: C.goldS, a: a * d, shadow: false });
  ctx.restore();
  brand(W / 2 - brandW(1.05) / 2, 225 - (1 - p) * 40, p, t, 1.05);
  txt('Mẹo: chụp màn hình để quét sau', W / 2, 1690, { size: 32, w: 400, fill: C.ink3, a: p * prog(t, T.qr0 + 1.4, T.qr0 + 1.8) });
}

/* ---------- khung chung: tiến độ, góc, vignette ---------- */
function frameDeco(t) {
  const g = ctx;
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T.end), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, T.qr0 - .2, T.qr0 + .2));
  brand(56, 92, ba, t, .9);
  txt('CÂU 6 · TOÁN THỰC TẾ', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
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

/* =====================================================================
   6. KHUNG HÌNH
   ===================================================================== */
function render(t) {
  updateScene(t);
  renderer.render(scene, camera);
  const g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const frozen = t >= T.frz && t < T.rw0, qb = eOut(prog(t, T.qr0, T.qr0 + .6));
  if (frozen) g.filter = `saturate(${lerp(1, .5, prog(t, T.frz, T.frz + .2))}) contrast(1.06) brightness(.92)`;
  if (qb > 0) { g.filter = `blur(${(16 * qb).toFixed(1)}px) brightness(${(1 - .45 * qb).toFixed(3)})`; g.drawImage(glc, -30, -50, W + 60, H + 100); }
  else g.drawImage(glc, 0, 0);
  g.filter = 'none';
  if (frozen) {                                     // viền đỏ phập phồng khi đóng băng
    const vg = g.createRadialGradient(W / 2, H * .5, H * .22, W / 2, H * .5, H * .74);
    vg.addColorStop(0, 'rgba(120,0,0,0)'); vg.addColorStop(1, `rgba(170,10,10,${.38 + .1 * Math.sin((t - T.frz) * 7)})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  if (t < T.rw1) drawHook(t);
  if (t >= T.rw0 && t < T.rw1) drawRewindOSD(t);
  if (t >= T.rw1) drawMath(t);
  frameDeco(t);
  drawQRCard(t);
  flash(t, T.hit, .09, '#fff1d6', .55);
  flash(t, T.frz, .16, '#ffffff', .7);
  flash(t, T.rw1, .22, '#bfe3ff', .55);
  flash(t, T.qr0, .25, '#fff4d6', .18);
  const fo = prog(t, T.end - .35, T.end); if (fo > 0) { g.fillStyle = `rgba(0,0,0,${.85 * fo})`; g.fillRect(0, 0, W, H); }
}
window.render = render;
window.EV = EV;
window.INFO = { T_END: T.end, FPS: 30, frames: Math.round(T.end * 30), T, LINES, V_MIN: vol(coneAt(A_MIN).r, coneAt(A_MIN).H), Y_CUT, X_CUT, url: QR.url };
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Cốc nón Nhân ữ ↓'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân trước khi xem lời giải'), document.fonts.load('italic 700 40px "Playfair Display"', 'a V'));
  for (const w of ['400', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'V ≈ 804 cm³ ◀ CÂU THỬ'));
  await Promise.all(loads);
  render(0); render(T.hit + .3); render(T.wide); render(0);
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
