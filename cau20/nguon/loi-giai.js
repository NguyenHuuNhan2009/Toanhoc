/* =====================================================================
   CÂU 20 · SHIPPER LEO NÚI CÁT — VIDEO LỜI GIẢI 9:16
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt).
   Lớp 3D: ../nui-cat-3d.js — núi cát trải phẳng được, giữa rừng có đàn chim, dùng chung với trang mô phỏng và đoạn mở đầu.
   Lớp 2D: ve2d.js — thẻ công thức (MathJax → ảnh), nhãn, dấu đóng, mã QR.
   Mạch: B1 đường sinh → B2 trải phẳng (quạt 216°, ∠ASC = 108°) → B3 đặt γ, cung AM, đoạn MB
         → B4 hàm T(γ) + đồ thị (hai đầu mút là "leo luôn", "đi vòng") → B5 T′ = 0, bảng biến thiên
         → kết quả: shipper chạy đúng đường tối ưu, 29,1 s → Casio → 3 bẫy → góc rẽ β (khúc xạ ánh sáng)
         → giới thiệu trang web (ảnh chụp thật của trang) → mã QR.
   Mốc lời dẫn: timeline-loi-giai.js (kichban.py sinh ra).
   ===================================================================== */
import * as THREE from 'three';
import { createWorld, addForest, makeShipper, dev3, devXY, devRT, segRT, arcRT, P_M, GA, G0, G1, NUI, ALPHA0, fatLine, cumLen, alongPts, headPts, timeOf, Tof, bestG } from '../nui-cat-3d.js';
import * as V from './ve2d.js';
const { W, H, PI, C, SERIF, MONO, TX, cg, clamp, lerp, prog, ease, eOut, eBack, eSine, hash, fmt, xf, txt, tw, rich, rrect, glassCard, pill, appear, mlayout, mdraw, mtext, fcard, dot, stampTxt, chipM, arrowHead, flash, shakeOf, sparkle, brand, drawQR, hexA } = V;
TX.walk = '5FBFFF'; TX.climb = 'FFC44D';
const CW = '#5fbfff', CK = '#ffc44d', CGM = C.pink;               // màu: đi bộ, leo, góc γ

/* =====================================================================
   1. DÒNG THỜI GIAN — mọi mốc lấy từ lời dẫn
   ===================================================================== */
const TL = window.TL, SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const c1 = SC.dl.cues, c2 = SC.trai.cues, c3 = SC.an.cues, c4 = SC.ham.cues, c5 = SC.dh.cues, c6 = SC.kq.cues,
  c7 = SC.casio.cues, c8 = SC.bay.cues, c9 = SC.snell.cues, cW = SC.web.cues, CO = TL.outro.cues;
const T_END = TL.end, OUT0 = TL.outro.t0;
const P_TR = SC.trai.t0, P_AN = SC.an.t0, P_HAM = SC.ham.t0, P_DH = SC.dh.t0, P_KQ = SC.kq.t0, P_CA = SC.casio.t0,
  P_BAY = SC.bay.t0, P_SN = SC.snell.t0, P_WEB = SC.web.t0;

/* ---------- toán ---------- */
const L = NUI.L, R = NUI.R, D = NUI.d;
const TM = timeOf(G0), T_MIN = TM.T, T_LEO = Tof(GA), T_VONG = Tof(0), T_MAX = Tof(G1);
const GW = .95;                                                   // điểm rẽ minh họa ở bước 2–3 (chưa phải đáp số)
const deg = x => x * 180 / PI;

// tham số trải k: 0 = ngọn núi, 1 = hình quạt
const U0 = c2.cut + 1.55, U1 = c2.quat + .25;                     // trải phẳng
const R0 = P_HAM + .05, R1 = P_HAM + 1.85;                        // cuộn lại thành núi
function kAt(t) {
  if (t < U0) return 0;
  if (t < U1) return ease(prog(t, U0, U1));
  if (t < R0) return 1;
  if (t < R1) return 1 - ease(prog(t, R0, R1));
  if (t < P_BAY) return 0;
  return 1;                                                       // đoạn "bất ngờ": lại trải phẳng (lúc chuyển cảnh không thấy 3D)
}
// điểm rẽ M (γ) theo thời gian
const GS = { z0: c4.Tf + 1.25, s0: c4.Tf + 1.85, s1: c4.ends - .35, e1: c4.ends + 1.75, d0: c4.dip };
function gAt(t) {
  if (t < c3.g + 1.1) return GW;
  if (t < c3.g + 3.3) return GW + .34 * Math.sin(2 * PI * eSine(prog(t, c3.g + 1.1, c3.g + 3.3)));   // M trượt qua lại: γ là ẩn
  if (t < GS.z0) return GW;
  if (t < GS.s0) return lerp(GW, 0, ease(prog(t, GS.z0, GS.s0 - .08)));
  if (t < GS.s1) return GA * eSine(prog(t, GS.s0, GS.s1));     // quét γ: 0 → 3π/5 (vẽ đồ thị)
  if (t < GS.e1) return GA;                                       // đầu mút phải: leo luôn
  if (t < GS.d0) return lerp(GA, 0, ease(prog(t, GS.e1, GS.e1 + .6)));    // đầu mút trái: đi vòng
  if (t < P_KQ) return lerp(0, G0, ease(prog(t, GS.d0, GS.d0 + 1.1)));    // chỗ trũng
  return G0;
}
// đoạn "bất ngờ": B dời trên SC, điểm rẽ tối ưu dời theo, góc rẽ β giữ nguyên
const SN = { d0: c9.moi + .25, d1: c9.moi + 1.35, d2: c9.moi + 2.45, d3: P_WEB - .1 };
function dAt(t) {
  if (t < SN.d0) return D;
  if (t < SN.d1) return lerp(D, 33, ease(prog(t, SN.d0, SN.d1)));
  if (t < SN.d2) return lerp(33, 23.2, ease(prog(t, SN.d1, SN.d2)));
  return lerp(23.2, D, ease(prog(t, SN.d2, SN.d3)));
}
const GBC = new Map();
function gOpt(d) { const k = d.toFixed(3); if (!GBC.has(k)) GBC.set(k, Math.abs(d - D) < 1e-6 ? G0 : bestG({ ...NUI, d })); return GBC.get(k); }

/* =====================================================================
   2. SỰ KIỆN ÂM THANH (sfx-loi-giai.py đọc từ events-loi-giai.json)
   ===================================================================== */
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });

/* =====================================================================
   3. CẢNH 3D
   ===================================================================== */
const cv = document.getElementById('c'), main = cv.getContext('2d');
let ctx = main; const use = c => { ctx = c; V.setCtx(c); };
const lay = document.createElement('canvas'); lay.width = W; lay.height = H; const layx = lay.getContext('2d');
const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// núi cát giữa bãi trống trong rừng (giống trang mô phỏng): bỏ đống cát xa, đồi chân trời phủ rừng, vùng bóng đổ rộng cho bóng cây
const WD = createWorld(renderer, { shadow: 2048, shadowSize: 130, puffSize: 4500, sun: [-.72, .5, .48], sunI: 2.7, hemiI: 1.35, fillI: 1.0,
  piles: [], hillColor: 0x3e4a46, groundLight: 0x5d5a3a });
const scene = WD.scene;
// rừng cây và đàn chim; cây chắn tầm nhìn tới núi tự tan (tính theo đường máy quay quanh t, không nhớ khung trước)
const FOREST = addForest(WD, { hi: true, shadow: true, motion: true });
const camera = new THREE.PerspectiveCamera(30, W / H, .5, 6000);
const LMs = [];
const reg = l => { l.mats.forEach(m => { m.resolution.set(W, H); LMs.push(m); }); scene.add(l.obj); return l; };

// các nét trên mặt núi (dựng lại mỗi khung theo k, γ — luôn bám mặt cát, bị núi che đúng chỗ khuất)
const LN = {
  SA: reg(fatLine(0xf4f0e8, 3.2, { opacity: .9 })), SA2: reg(fatLine(0xf4f0e8, 3.2, { opacity: .9 })), SC: reg(fatLine(0xf4f0e8, 3.2, { opacity: .9 })),
  rim: reg(fatLine(0xf4f0e8, 3.2, { opacity: .85 })),
  hiSA: reg(fatLine(0xf1dcab, 6.5, { glow: 3 })), hiSC: reg(fatLine(0xf1dcab, 6.5, { glow: 3 })), hiRim: reg(fatLine(0xf1dcab, 6.5, { glow: 3 })),
  cut: reg(fatLine(0xff7a68, 6, { dash: [2.4, 1.5], glow: 2.6 })), cut2: reg(fatLine(0xff7a68, 6, { dash: [2.4, 1.5], glow: 2.6 })),
  walk: reg(fatLine(0x5fbfff, 7.5, { glow: 3.2, order: 7 })), climb: reg(fatLine(0xffc44d, 7.5, { glow: 3.2, order: 7 })),
  SM: reg(fatLine(0xf4f0e8, 3, { dash: [1.6, 1.1], opacity: .9 })),
  alt1: reg(fatLine(0xcdc8be, 3.4, { dash: [1.3, 1.0], opacity: .85 })), alt2: reg(fatLine(0xcdc8be, 3.4, { dash: [1.3, 1.0], opacity: .85 })),
  kW: reg(fatLine(0x5fbfff, 7.5, { glow: 3.2, order: 7 })), kC: reg(fatLine(0xffc44d, 7.5, { glow: 3.2, order: 7 })),
};
const LIFT = .35;
const genPts = (th, k, r0 = 0, r1 = L, n = 44) => { const o = []; for (let i = 0; i <= n; i++) o.push(dev3(lerp(r0, r1, i / n), th, k, LIFT)); return o; };
const arcPts = (r, th0, th1, k, n = 160, lift = LIFT) => arcRT(r, th0, th1, n).map(([rr, th]) => dev3(rr, th, k, lift));
const segPts = (Pp, Q, k, n = 90, lift = LIFT) => segRT(Pp, Q, n).map(([rr, th]) => dev3(rr, th, k, lift));
const bezPts = (Pp, Q, h, k, n = 90) => {                         // đường cong trên hình quạt (đường leo "vòng vèo")
  const mx = (Pp[0] + Q[0]) / 2, my = (Pp[1] + Q[1]) / 2, dx = Q[0] - Pp[0], dy = Q[1] - Pp[1], ln = Math.hypot(dx, dy) || 1;
  const cx = mx - dy / ln * h, cy = my + dx / ln * h, o = [];
  for (let i = 0; i <= n; i++) { const u = i / n, X = (1 - u) * (1 - u) * Pp[0] + 2 * u * (1 - u) * cx + u * u * Q[0], Y = (1 - u) * (1 - u) * Pp[1] + 2 * u * (1 - u) * cy + u * u * Q[1]; const [r, th] = devRT(X, Y); o.push(dev3(r, th, k, LIFT)); }
  return o;
};
function showL(l, pts, p = 1, a = 1) {                            // nét vẽ dần: p = phần đã vẽ (0 → 1)
  if (a <= .003 || p <= .002 || !pts || pts.length < 2) { l.opacity(0); return; }
  if (p < .999) { const cu = cumLen(pts); pts = headPts(pts, cu, p * cu[cu.length - 1]); }
  l.set(pts).opacity(a);
}

// shipper (áo cam vàng như đoạn mở đầu)
const ship = makeShipper({ jacket: 0xf0a33a, ring: 0xffc44d }); scene.add(ship.root);
const S0 = Math.sin(ALPHA0);
const ringP = (th, rad, y) => new THREE.Vector3(-rad * Math.cos(th / S0), y, rad * Math.sin(th / S0));
function route(g) {                                               // đường chạy trên núi (k = 0)
  const tm = timeOf(g), hasW = g < GA - 1e-6;
  const wRT = hasW ? arcRT(L, GA, g, 180) : null, cRT = segRT(P_M(g), [D, 0], 140);
  const wLine = hasW ? wRT.map(([, th]) => ringP(th, R + .2, .3)) : null, cLine = cRT.map(([r, th]) => dev3(r, th, 0, .32));
  const wRun = hasW ? wRT.map(([, th]) => ringP(th, R + 1.5, 0)) : null, cRun = cRT.map(([r, th]) => dev3(r, th, 0, .5));
  return { g, ...tm, wLine, cLine, wRun, cRun, cwL: hasW ? cumLen(wLine) : null, ccL: cumLen(cLine), cwR: hasW ? cumLen(wRun) : null, ccR: cumLen(cRun) };
}
const RT = route(G0);
const last = a => a[a.length - 1];
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function stateAt(rt, tau) {
  const st = { phase: 'stand', f: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0) };
  let pts, cum, f;
  if (tau <= 0) { pts = rt.wRun; cum = rt.cwR; f = 0; }
  else if (tau < rt.t1) { st.phase = 'walk'; pts = rt.wRun; cum = rt.cwR; f = tau / rt.t1; }
  else if (tau < rt.T) { st.phase = 'climb'; pts = rt.cRun; cum = rt.ccR; f = (tau - rt.t1) / rt.t2; }
  else { st.phase = 'done'; pts = rt.cRun; cum = rt.ccR; f = 1; }
  st.f = f;
  const tot = last(cum);
  alongPts(pts, cum, f * tot, st.pos);
  alongPts(pts, cum, clamp(f + .01) * tot, _a); alongPts(pts, cum, clamp(f - .01) * tot, _b);
  st.dir.subVectors(_a, _b).setY(0); if (st.dir.lengthSq() < 1e-8) st.dir.set(-1, 0, 0); st.dir.normalize();
  return st;
}
// kết quả: shipper chạy đúng đường tối ưu (tua nhanh), đồng hồ chạy theo thời gian thật τ
const KQ = { w0: c6.walk + .3, w1: c6.climb - .12, c0: c6.climb + .08, c1: c6.T - .28 };
function tauKQ(t) {
  if (t < KQ.w0) return 0;
  if (t < KQ.w1) return RT.t1 * prog(t, KQ.w0, KQ.w1);
  if (t < KQ.c0) return RT.t1;
  if (t < KQ.c1) return RT.t1 + RT.t2 * prog(t, KQ.c0, KQ.c1);
  return RT.T;
}
const puffs = WD.makePuffs(30);
// cờ ở B (cắm cao hơn B một chút để người tới B không che cờ) + vòng sáng ở B, M
const flag = new THREE.Group(); scene.add(flag);
const FB = dev3(D - 1.6, 0, 0, 0);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 8, 10), new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: .35, metalness: .4 }));
pole.position.set(FB.x, FB.y + 4, FB.z); pole.castShadow = true; flag.add(pole);
const knob = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf1dcab, roughness: .3, metalness: .6 }));
knob.position.set(FB.x, FB.y + 8.1, FB.z); flag.add(knob);
const FN = 16, flagGeo = new THREE.BufferGeometry(), flagPos = new Float32Array((FN + 1) * 2 * 3), flagIdx = [];
for (let i = 0; i < FN; i++) { const a = 2 * i; flagIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
flagGeo.setIndex(flagIdx); flagGeo.setAttribute('position', new THREE.BufferAttribute(flagPos, 3));
const flagMesh = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: 0xff6a55, roughness: .6, side: THREE.DoubleSide, emissive: 0x3a0d06 }));
flagMesh.castShadow = true; flag.add(flagMesh);
function waveFlag(t) {
  for (let i = 0; i <= FN; i++) {
    const u = i / FN, hh = 1.25 * (1 - .92 * u), z = .45 * u * Math.sin(u * 5 - t * 5.5) + .15 * u * Math.sin(u * 11 - t * 9);
    const x = FB.x - .1 - 4.2 * u, y = FB.y + 7.6 - .25 * u;
    flagPos.set([x, y + hh, FB.z + z], 6 * i); flagPos.set([x, y - hh, FB.z + z], 6 * i + 3);
  }
  flagGeo.attributes.position.needsUpdate = true; flagGeo.computeVertexNormals();
}
const B3 = dev3(D, 0, 0, 0), NB = new THREE.Vector3(-Math.cos(ALPHA0), Math.sin(ALPHA0), 0);
const bRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 48), new THREE.MeshBasicMaterial({ color: 0xff7a68, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
bRing.position.copy(B3).addScaledVector(NB, .25); bRing.lookAt(_a.copy(bRing.position).add(NB)); bRing.renderOrder = 8; scene.add(bRing);
const mRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 48), new THREE.MeshBasicMaterial({ color: 0xf1dcab, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
mRing.rotation.x = -PI / 2; mRing.renderOrder = 8; scene.add(mRing);
const M3 = ringP(G0, R, 0); mRing.position.set(M3.x, .15, M3.z);

/* ---------- máy quay: [t, tx, ty, tz, phương vị, độ ngẩng, khoảng cách, dời ảnh lên (px)] ----------
   Nhìn thẳng từ trên (độ ngẩng 1,53) với phương vị −π/2: đỉnh S ở trên, C ở dưới, hình quạt xòe như cái quạt giấy. */
const VW_TOP = [0, 0, 0, -PI / 2, 1.53, 417, 300];
const CAM_A = [
  [0, 0, 21, 0, .07, .13, 300, 150],
  [c1.c, 0, 20, 0, -.02, .15, 287, 150],
  [U0 - .15, 0, 20, 0, -.04, .15, 285, 150],
  [U1 + .45, ...VW_TOP],
  [P_AN, 0, 0, 0, -PI / 2, 1.53, 411, 300],
  [R0, 0, 0, 0, -PI / 2, 1.53, 409, 300],
  [R1 + .3, 0, 14, 0, -.1, .3, 380, 250],
  [P_DH + 1, 0, 14, 0, -.2, .3, 375, 250],
];
const CAM_B = [
  [P_KQ - .8, 0, 14, 2, .2, .25, 268, 250],
  [c6.climb, -2, 14, 2, .04, .26, 258, 250],
  [c6.T, -4, 15, 2, -.14, .27, 250, 250],
  [P_CA + .8, -4, 15, 2, -.22, .28, 246, 250],
];
const CAM_C = [
  [P_SN - .8, -10, 0, 4, -PI / 2, 1.53, 380, 420],
  [c9.cos - .2, -35, 0, 15, -PI / 2, 1.53, 193, 200],
  [P_WEB + .8, -35, 0, 15, -PI / 2, 1.53, 187, 200],
];
const CAM_PLATE = [0, 14, 0, -.2, .3, 375, 250];
function keyed(K, t) {                                            // nội suy Hermite đơn điệu (không vọt lố ở các điểm dừng)
  const n = K.length, m = K[0].length - 1;
  if (t <= K[0][0]) return K[0].slice(1);
  if (t >= K[n - 1][0]) return K[n - 1].slice(1);
  let i = 0; while (K[i + 1][0] < t) i++;
  const t0 = K[i][0], t1 = K[i + 1][0], h = t1 - t0, u = (t - t0) / h;
  const h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
  const out = [];
  for (let j = 1; j <= m; j++) {
    const sl = q => (K[q + 1][j] - K[q][j]) / (K[q + 1][0] - K[q][0]);
    const tan = q => { if (q <= 0 || q >= n - 1) return 0; const a = sl(q - 1), b = sl(q); return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b); };
    out.push(h00 * K[i][j] + h10 * h * tan(i) + h01 * K[i + 1][j] + h11 * h * tan(i + 1));
  }
  return out;
}
const CAMS = { el: 0 };
function setCam(v) {
  const [tx, ty, tz, az, el, d, sh] = v;
  camera.position.set(tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az));
  camera.up.set(0, 1, 0); camera.lookAt(tx, ty, tz);
  camera.setViewOffset(W, H, 0, sh, W, H);                        // dời cả ảnh lên sh px (chừa chỗ cho thẻ công thức bên dưới)
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  CAMS.el = el;
}
function setCamera(t) { setCam(t < P_DH + 1 ? keyed(CAM_A, t) : t < P_CA + 1 ? keyed(CAM_B, t) : keyed(CAM_C, t)); }
// vị trí máy quay + độ trải phẳng ở giây s, giữ trong cùng chặng máy quay với t (không nhìn qua chỗ đổi chặng)
const CAM_SEG = [[CAM_A, -1e9, P_DH + 1], [CAM_B, P_DH + 1, P_CA + 1], [CAM_C, P_CA + 1, 1e9]];
function camPosFn(t) {
  const [K, a, b] = CAM_SEG.find(([, a, b]) => t < b);
  return s => {
    const u = Math.min(b - 1e-3, Math.max(a, s)), [tx, ty, tz, az, el, d] = keyed(K, u);
    return [tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az), kAt(u)];
  };
}

function updateWorld(t) {
  const k = kAt(t), g = gAt(t);
  WD.setUnroll(k); WD.setFlatFade(k); renderer.toneMappingExposure = 1 - .16 * k;
  const A = t < P_DH + 1, inKQ = t >= P_KQ - 1 && t < P_CA + 1, inSN = t >= P_SN - 1;
  // đường sinh SA, SA′, SC và mép đáy (nét mực)
  let aG = 0, aRim = 0;
  if (A) { aG = prog(t, .8, 1.5) * (1 - prog(t, R0, R0 + .7)); aRim = prog(t, .8, 1.5) * lerp(1, .5, prog(t, R0, R1)); }
  else if (inSN) { aG = .55; aRim = .8; }
  showL(LN.SA, genPts(GA, k), 1, aG); showL(LN.SA2, genPts(-GA, k), 1, aG * (k > .002 ? 1 : 0)); showL(LN.SC, genPts(0, k), 1, aG);
  showL(LN.rim, arcPts(L, -GA, GA, k, 240, .15), 1, aRim);
  // bước 1: SA (đường sinh l), SC (B là trung điểm)
  showL(LN.hiSA, genPts(GA, k), eOut(prog(t, c1.l + .05, c1.l + .75)), (1 - prog(t, P_TR - .2, P_TR + .3)));
  if (t < P_TR + .5) showL(LN.hiSC, genPts(0, k), eOut(prog(t, c1.b + .05, c1.b + .75)), 1 - prog(t, P_TR - .2, P_TR + .3));
  else showL(LN.hiSC, genPts(0, k), eOut(prog(t, c2.asc + .1, c2.asc + .8)), 1 - prog(t, c2.thang - .2, c2.thang + .3));
  // bước 2: vết cắt dọc SA, rồi hai mép cắt tách ra
  const pc = eOut(prog(t, c2.cut + .25, c2.cut + 1.45)), ac = A ? prog(t, c2.cut + .2, c2.cut + .35) * (1 - prog(t, U1 + .3, U1 + 1.3)) : 0;
  showL(LN.cut, genPts(GA, k), pc, ac); showL(LN.cut2, genPts(-GA, k), 1, ac * (k > .002 ? 1 : 0));
  showL(LN.hiRim, arcPts(L, GA, -GA, k, 240, .45), eOut(prog(t, c2.quat + .15, c2.quat + 1.5)), A ? 1 - prog(t, c2.asc - .3, c2.asc + .2) : 0);
  // đi bộ (cung AM, xanh) — đoạn leo MB (vàng)
  let gw = g, pW = 0, aW = 0, pC = 0, aC = 0, dB = D;
  if (A) {
    pW = eOut(prog(t, c3.walk + .1, c3.walk + 1.1)); aW = prog(t, c3.walk, c3.walk + .15);
    if (t < P_AN + .5) { pC = eOut(prog(t, c2.thang + .2, c2.thang + .9)); aC = 1 - prog(t, P_AN - .1, P_AN + .4); }
    else { pC = eOut(prog(t, c3.climb + .1, c3.climb + .8)); aC = prog(t, c3.climb, c3.climb + .15); }
  } else if (inSN) { dB = dAt(t); gw = gOpt(dB); pW = pC = aW = aC = 1; }
  if (gw < GA - 1e-3) showL(LN.walk, arcPts(L, GA, gw, k, 160, .45), pW, aW); else LN.walk.opacity(0);
  showL(LN.climb, segPts(P_M(gw), [dB, 0], k, 90, .45), pC, aC);
  showL(LN.SM, genPts(g, k), eOut(prog(t, c3.g, c3.g + .5)), A ? prog(t, c3.g, c3.g + .1) * (1 - prog(t, R0 - .2, R0 + .3)) : 0);
  // "đường leo vòng vèo dài hơn"
  const pAlt = eOut(prog(t, c2.thang + .6, c2.thang + 1.4)), aAlt = A ? prog(t, c2.thang + .55, c2.thang + .7) * (1 - prog(t, P_AN - .1, P_AN + .4)) : 0;
  showL(LN.alt1, bezPts(P_M(GW), [D, 0], 13, k), pAlt, aAlt); showL(LN.alt2, bezPts(P_M(GW), [D, 0], 26, k), pAlt, aAlt);
  // shipper: đứng ở A (bước 1) · chạy đường tối ưu (kết quả)
  let shA = 0;
  if (A) {
    shA = prog(t, .3, .9) * (1 - prog(t, c2.cut - .25, c2.cut + .35));
    ship.root.position.copy(ringP(GA, R + 2.4, 0)); ship.root.rotation.y = Math.atan2(-1, .55); ship.pose(0, 'stand');
  } else if (inKQ) {
    shA = 1;
    const tau = tauKQ(t), st = stateAt(RT, tau);
    ship.root.position.copy(st.pos);
    let head = Math.atan2(st.dir.x, st.dir.z);
    if (tau <= 0) head = Math.atan2(-1, .3);
    if (st.phase === 'done') { const cx = camera.position.x - st.pos.x, cz = camera.position.z - st.pos.z; head = Math.atan2(cx, cz); }
    ship.root.rotation.y = head;
    if (st.phase === 'walk') ship.pose(t * 13, 'walk', 1);
    else if (st.phase === 'climb') ship.pose(t * 10.4, 'climb', 1);
    else if (st.phase === 'done') ship.pose(t * 3, 'cheer', ease(prog(t, KQ.c1, KQ.c1 + .35)));
    else ship.pose(0, 'stand');
    // vệt đã đi
    if (tau > 0) {
      const wl = headPts(RT.wLine, RT.cwL, Math.min(1, tau / RT.t1) * last(RT.cwL));
      showL(LN.kW, wl, 1, 1);
      if (tau > RT.t1) showL(LN.kC, headPts(RT.cLine, RT.ccL, clamp((tau - RT.t1) / RT.t2) * last(RT.ccL)), 1, 1); else LN.kC.opacity(0);
    } else { LN.kW.opacity(0); LN.kC.opacity(0); }
  }
  if (!inKQ) { LN.kW.opacity(0); LN.kC.opacity(0); }
  ship.setOpacity(shA); ship.halo.material.opacity = inKQ ? .7 : 0;
  flag.visible = inKQ; if (inKQ) waveFlag(t);
  bRing.material.opacity = inKQ ? .55 + .3 * Math.sin(t * 4) : 0; bRing.scale.setScalar(1 + .12 * Math.sin(t * 4));
  mRing.material.opacity = inKQ ? .9 * prog(t, KQ.w1 - .5, KQ.w1) * (1 - prog(t, c6.T, c6.T + .5)) : 0; mRing.scale.setScalar(1 + .15 * Math.sin(t * 5));
  puffs.update(t, tv => { const tau = tauKQ(tv); return tau > RT.t1 && tau < RT.T ? stateAt(RT, tau).pos : null; }, 16, 1.0);
  puffs.pts.visible = inKQ;
  WD.motes.update(t, camera.position.x * .3, 20, camera.position.z * .3, 110);
  FOREST.update(t, camera, k, camPosFn(t));
}

/* =====================================================================
   4. CÔNG CỤ 2D
   ===================================================================== */
const _v = new THREE.Vector3();
const P = v => { _v.copy(v).project(camera); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; };
const Pd = (r, th, k, lift = .4) => P(dev3(r, th, k, lift));
const sxy = (X, Y, k) => { const [r, th] = devRT(X, Y); return Pd(r, th, k); };   // điểm (X, Y) trên hình quạt → màn hình
const P3 = (x, y, z) => P(_a.set(x, y, z));
const lp = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
const unit = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
function poly(pts, col, lw, a, o = {}) {
  if (a <= .01 || pts.length < 2) return;
  if (o.p !== undefined && o.p < .999) {                         // vẽ dần theo độ dài
    if (o.p <= 0) return;
    const cu = [0]; for (let i = 1; i < pts.length; i++) cu.push(cu[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const s = o.p * last(cu), out = [pts[0]];
    for (let i = 1; i < pts.length; i++) { if (cu[i] <= s) out.push(pts[i]); else { const f = (s - cu[i - 1]) / Math.max(1e-9, cu[i] - cu[i - 1]); out.push(lp(pts[i - 1], pts[i], f)); break; } }
    pts = out;
  }
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
  if (o.dash) g.setLineDash(o.dash);
  if (o.glow) { g.shadowColor = col; g.shadowBlur = o.glow; } else if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 8; }
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
}
function ptLabel(s, X, Y, a, o = {}) {                            // tên điểm: chữ đậm, viền tối
  a *= prog(Y, 365, 410);                                         // không đè lên tiêu đề cảnh
  if (a <= .01) return;
  if (s.includes('$')) { mtext(s, X, Y, { ms: o.ms || 48, mc: o.col || C.ink, a, shadow: 'rgba(0,0,0,.95)', blur: 10 }); return; }
  txt(s, X, Y, { size: o.size || 44, w: 800, fill: o.col || C.ink, stroke: 'rgba(12,10,8,.9)', sw: 9, a, shadow: false, sc: o.sc });
}
function ptDot(X, Y, col, a, r = 8) { if (a > .01) dot(X, Y, col, r, a, .7); }
function hollow(X, Y, col, a, r = 8) {
  if (a <= .01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.fillStyle = 'rgba(14,13,15,.85)';
  ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
}
// cung góc trên mặt (tâm S) — vẽ bằng 2D theo hình chiếu nên luôn nổi trên mặt cát
function angArc(r, th0, th1, k, col, a, p = 1, lw = 4.5) {
  if (a <= .01 || p <= 0) return;
  const pts = []; for (let i = 0; i <= 60; i++) pts.push(Pd(r, lerp(th0, th1, i / 60), k));
  poly(pts, 'rgba(18,12,8,.6)', lw + 5, a, { p, shadow: false });   // viền tối: nổi trên mặt cát sáng
  poly(pts, col, lw, a, { p, glow: 8 });
}
function tickMark(p, q, n, a) {                                   // vạch bằng nhau ở trung điểm đoạn pq
  if (a <= .01) return;
  const [ux, uy] = unit(p, q), m = lp(p, q, .5);
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 9; const cx = m[0] + ux * o, cy = m[1] + uy * o; poly([[cx - uy * 13, cy + ux * 13], [cx + uy * 13, cy - ux * 13]], C.goldS, 3.5, a, { shadow: false }); }
}
function scissors(x, y, ang, s, a, open) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(ang); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 10;
  for (const sd of [-1, 1]) {
    g.save(); g.rotate(sd * open);
    g.fillStyle = '#e9edf2'; g.beginPath(); g.moveTo(0, -3); g.lineTo(34, 0); g.lineTo(0, 3); g.closePath(); g.fill();
    g.strokeStyle = C.coral; g.lineWidth = 4; g.beginPath(); g.ellipse(-14, sd * 7, 9, 6, 0, 0, 7); g.stroke();
    g.restore();
  }
  g.fillStyle = '#20242a'; g.beginPath(); g.arc(0, 0, 3.2, 0, 7); g.fill();
  g.restore();
}
function rightAngle(o, p, q, s, col, a) {                         // dấu góc vuông tại o (hướng op, oq)
  if (a <= .01) return;
  const [ux, uy] = unit(o, p), [vx, vy] = unit(o, q);
  poly([[o[0] + ux * s, o[1] + uy * s], [o[0] + ux * s + vx * s, o[1] + uy * s + vy * s], [o[0] + vx * s, o[1] + vy * s]], col, 3, a, { shadow: false });
}
const topness = () => clamp((CAMS.el - .3) / 1.1);

/* =====================================================================
   5. KHỐI 3D ĐẦU (bước 1 → bước 4): tên điểm + các lớp phủ từng bước
   ===================================================================== */
function drawNames(t) {
  if (t > P_DH + .5) return;
  const k = kAt(t), g = gAt(t), top = topness();
  const out = (1 - prog(t, P_DH - .35, P_DH + .15)) * clamp(1 - prog(t, R0 - .1, R0 + .25) + prog(t, R1 - .25, R1 + .15));   // ẩn tên lúc cuộn lại
  const pS = Pd(0, 0, k, 0), pO = P3(0, 0, 0), ctr = lp(pO, pS, top);
  const rad = (p, dist) => { const [ux, uy] = unit(ctr, p); return [p[0] + ux * dist, p[1] + uy * dist]; };
  const pA = Pd(L, GA, k, 0), pA2 = Pd(L, -GA, k, 0), pC = Pd(L, 0, k, 0), pB = Pd(D, 0, k, 0), pM = Pd(L, g, k, 0);
  const aS = prog(t, 1.0, 1.4) * out * (1 - prog(t, R0, R0 + .5)), aA = prog(t, 1.2, 1.6) * out * (k < .01 ? prog(GA - g, .06, .2) * (t > P_HAM ? 1 : 1) : 1);
  const aC = prog(t, 1.4, 1.8) * out * (t > GS.e1 ? prog(g, .06, .2) : 1), aB = prog(t, c1.b + .3, c1.b + .6) * out;
  const aA2 = prog(k, .25, .45) * out, aO = prog(t, c1.s + .5, c1.s + 1.0) * (1 - prog(t, P_TR - .2, P_TR + .3));
  const aM = prog(t, c2.thang + .1, c2.thang + .4) * out;
  // chấm
  ptDot(...pS, C.ink, aS, 7); ptDot(...pA, C.ink, aA, 7); ptDot(...pA2, C.ink, aA2, 7); ptDot(...pC, C.ink, aC, 7);
  hollow(...pO, C.ink2, aO, 7);
  ptDot(...pB, C.coral, aB, 10); ptDot(...pM, CK, aM, 10);
  // chữ
  ptLabel('S', pS[0], pS[1] - 42, aS);
  const fA = rad(pA, 40), fC = rad(pC, 40), fM = rad(pM, 42), fA2 = rad(pA2, 40);
  ptLabel('A', lerp(pA[0] + 30, fA[0], top), lerp(pA[1] + 30, fA[1], top), aA);
  ptLabel("$A'$", fA2[0], fA2[1], aA2, { ms: 50 });
  ptLabel('C', lerp(pC[0] - 30, fC[0], top), lerp(pC[1] + 30, fC[1], top), aC);
  ptLabel('B', pB[0] - 40, pB[1] + (top > .5 ? -4 : 0), aB, { col: '#ffb4a8' });
  ptLabel('M', fM[0], fM[1], aM, { col: CK });
  ptLabel('O', pO[0], pO[1] + 34, aO, { col: C.ink2, size: 38 });
}

function drawDL(t) {                                              // BƯỚC 1: đường sinh, B là trung điểm SC
  if (t > P_TR + .8) return;
  const out = 1 - prog(t, P_TR - .15, P_TR + .4);
  const pS = P3(0, 40, 0), pO = P3(0, 0, 0), pA = P3(30, 0, 0), pC = P3(-30, 0, 0), pB = P3(-15, 20, 0);
  // nửa sau đường tròn đáy + SO, OA: khuất → nét đứt
  const back = []; for (let i = 0; i <= 60; i++) { const a = PI * i / 60; back.push(P3(R * Math.cos(a), 0, -R * Math.sin(a))); }
  poly(back, C.ink, 2.5, .55 * prog(t, .8, 1.5) * out, { dash: [10, 9] });
  poly([pS, pO], C.ink, 3, .9 * out, { dash: [12, 9], p: eOut(prog(t, c1.s + .2, c1.s + .9)) });
  poly([pO, pA], C.ink, 3, .9 * out, { dash: [12, 9], p: eOut(prog(t, c1.s + .7, c1.s + 1.3)) });
  poly([pO, pC], C.goldS, 3.5, out, { dash: [12, 9], p: eOut(prog(t, c1.c + .1, c1.c + .7)) });
  rightAngle(pO, pS, pA, 24, C.goldS, prog(t, c1.l + .2, c1.l + .5) * out);
  // số đo
  const aH = prog(t, c1.s + .9, c1.s + 1.2) * out, aR = prog(t, c1.s + 1.3, c1.s + 1.6) * out;
  chipM(pO[0] - 92, (pS[1] + pO[1]) / 2 + 40, '$h = 40$', aH, { size: 28, ms: 34, mc: C.ink });
  chipM((pO[0] + pA[0]) / 2 + 10, pO[1] + 64, '$R = 30$', aR, { size: 28, ms: 34, mc: C.ink });
  const [ux, uy] = unit(pS, pA), mSA = lp(pS, pA, .5), lv = prog(t, c1.l + 2.4, c1.l + 2.7);
  const aL = prog(t, c1.l + .5, c1.l + .8) * out;
  if (lv < 1) chipM(mSA[0] + uy * 74, mSA[1] - ux * 74, '$l = \\,?$', aL * (1 - lv), { size: 28, ms: 36, mc: C.goldS, border: hexA(C.goldS, .7) });
  if (lv > 0) chipM(mSA[0] + uy * 80, mSA[1] - ux * 80, `$l = ${cg('50')}$`, aL * lv, { size: 28, ms: 38, mc: C.ink, border: hexA(C.goldS, .8), sc: lerp(1.3, 1, eBack(lv)) });
  // SB = BC = 25
  const aT = prog(t, c1.b + .7, c1.b + 1.0) * out;
  tickMark(pS, pB, 2, aT); tickMark(pB, pC, 2, aT);
  const [vx, vy] = unit(pS, pC), nX = -vy, nY = vx;              // pháp tuyến hướng ra ngoài (bên trái)
  const mSB = lp(pS, pB, .5), mBC = lp(pB, pC, .5);
  chipM(mSB[0] + nX * 70, mSB[1] + nY * 70, '$SB = 25$', prog(t, c1.b + .5, c1.b + .8) * out, { size: 28, ms: 34, mc: '#ffb4a8', border: hexA(C.coral, .6) });
  chipM(mBC[0] + nX * 62, mBC[1] + nY * 62, '$25$', prog(t, c1.b + 1.2, c1.b + 1.5) * out, { size: 28, ms: 34, mc: C.ink });
  // C đối diện A
  const aCc = prog(t, c1.c + .3, c1.c + .6) * out;
  chipM(pC[0] + 70, pC[1] + 98, 'C đối diện A', aCc, { size: 28, col: C.ink, border: hexA(C.goldS, .5) });
  // nhãn shipper ở A
  const aSh = prog(t, 1.6, 2.0) * (1 - prog(t, c1.l - .1, c1.l + .3));
  chipM(pA[0] - 40, pA[1] + 96, 'Anh Shiper ở A', aSh, { size: 26, col: C.ink2, border: 'rgba(236,232,224,.3)' });
  // thẻ công thức
  fcard(t, 1200, [
    { t: c1.l + .1, s: 'Đường sinh $l = SA = \\sqrt{SO^2 + OA^2}$', ms: 44 },
    { t: c1.l + 1.9, s: `$l = \\sqrt{40^2 + 30^2} = ${cg('50')}\\ \\text{m}$`, ms: 46, box: 'goldS' },
    { t: c1.b + .2, s: '$SB = 25 = \\dfrac{l}{2} \\;\\Rightarrow\\;$ [[B là trung điểm SC]]', ms: 44 },
  ], P_TR + .25);
}

function drawTrai(t) {                                            // BƯỚC 2: cắt, trải phẳng, quạt 216°, ∠ASC = 108°, đường thẳng
  if (t < P_TR - .2 || t > P_AN + .8) return;
  const k = kAt(t);
  // cây kéo chạy dọc SA
  const sp = prog(t, c2.cut + .25, c2.cut + 1.45), sa = prog(t, c2.cut + .15, c2.cut + .35) * (1 - prog(t, c2.cut + 1.45, c2.cut + 1.75));
  if (sa > .01) {
    const p0 = Pd(0, GA, k), p1 = Pd(L, GA, k), p = lp(p0, p1, eOut(sp)), [ux, uy] = unit(p0, p1);
    scissors(p[0], p[1], Math.atan2(uy, ux), 1.25, sa, .35 * (.5 + .5 * Math.sin(t * 22)));
  }
  const pm = lp(Pd(0, GA, 0), Pd(L, GA, 0), .45);
  chipM(pm[0] + 118, pm[1] - 10, 'cắt dọc $SA$', prog(t, c2.cut + .35, c2.cut + .65) * (1 - prog(t, U0 + .3, U0 + .7)), { size: 30, ms: 34, col: C.ink, mc: C.coral, border: hexA(C.coral, .7) });
  // số đo của hình quạt
  const aQ = prog(t, c2.quat + .2, c2.quat + .5) * (1 - prog(t, c2.asc - .3, c2.asc + .1));
  for (const th of [GA, -GA]) {
    const m = Pd(L * .55, th, k), pS = Pd(0, 0, k), [ux, uy] = unit(pS, Pd(L, th, k)), sd = th > 0 ? 1 : -1;
    chipM(m[0] - uy * 46 * sd, m[1] + ux * 46 * sd, '$50$', aQ, { size: 28, ms: 34, mc: C.ink });
  }
  const pc = Pd(L + 8, -.62, k);
  chipM(pc[0] - 40, pc[1] + 26, 'cung $= 2\\pi R = 60\\pi$', prog(t, c2.quat + .7, c2.quat + 1.0) * (1 - prog(t, c2.asc - .3, c2.asc + .1)), { size: 28, ms: 32, col: C.ink, mc: C.goldS });
  // góc ở tâm 216°
  const a216 = prog(t, c2.quat + 2.1, c2.quat + 2.3) * (1 - prog(t, c2.asc + .2, c2.asc + .6));
  angArc(6.5, -GA, GA, k, C.goldS, a216, eOut(prog(t, c2.quat + 2.2, c2.quat + 3.5)));
  const l216 = Pd(13.5, -1.15, k);
  chipM(l216[0], l216[1], `$${cg('216^\\circ')}$`, a216 * prog(t, c2.quat + 3.0, c2.quat + 3.4), { size: 28, ms: 36 });
  // ∠ASC = 108° (C nằm chính giữa: hai bên bằng nhau)
  const a108 = prog(t, c2.asc + .55, c2.asc + .75) * (1 - prog(t, P_AN - .2, P_AN + .2));
  angArc(9, 0, GA, k, C.goldS, a108, eOut(prog(t, c2.asc + .6, c2.asc + 1.4)), 5);
  angArc(9, 0, -GA, k, C.ink3, a108 * .8, eOut(prog(t, c2.asc + .9, c2.asc + 1.7)), 3.5);
  const l108 = Pd(16.5, GA * .5, k), l108b = Pd(16.5, -GA * .5, k);
  chipM(l108[0], l108[1], `$${cg('108^\\circ')}$`, a108 * prog(t, c2.asc + 1.2, c2.asc + 1.5), { size: 28, ms: 36 });
  chipM(l108b[0], l108b[1], '$108^\\circ$', .8 * a108 * prog(t, c2.asc + 1.5, c2.asc + 1.8), { size: 28, ms: 34, mc: C.ink2, border: 'rgba(236,232,224,.25)' });
  // đoạn thẳng là ngắn nhất
  const aS = prog(t, c2.thang + 1.0, c2.thang + 1.3) * (1 - prog(t, P_AN - .2, P_AN + .2));
  const Pm = P_M(GW), mx = (Pm[0] + D) / 2, my = Pm[1] / 2, dx = D - Pm[0], dy = -Pm[1], ln = Math.hypot(dx, dy), nx = -dy / ln, ny = dx / ln;
  const qS = sxy(mx - nx * 6, my - ny * 6, k), qA = sxy(mx + nx * 19, my + ny * 19, k);
  chipM(qS[0], qS[1], '[[ngắn nhất]]', aS, { size: 28, col: C.ink, hl: CK, border: hexA(CK, .7) });
  chipM(qA[0], qA[1], 'dài hơn', aS * .9, { size: 26, col: C.ink2, border: 'rgba(236,232,224,.3)' });
  fcard(t, 1188, [
    { t: c2.quat + .2, s: 'Hình quạt bán kính $l = 50$, cung $= 2\\pi R = 60\\pi$', ms: 42, size: 36 },
    { t: c2.quat + 2.3, s: `Góc ở tâm $= \\dfrac{R}{l}\\cdot 360^\\circ = \\dfrac{30}{50}\\cdot 360^\\circ = ${cg('216^\\circ')}$`, ms: 44, size: 36, box: 'goldS' },
    { t: c2.asc + .2, s: `$C$ chính giữa $\\Rightarrow\\ \\widehat{ASC} = 108^\\circ = ${cg('\\dfrac{3\\pi}{5}')}$`, ms: 44, size: 36 },
    { t: c2.thang + .25, s: 'Leo ngắn nhất = [[đoạn thẳng]] $MB$ trên hình quạt', ms: 42, size: 36, hl: CK },
  ], P_AN + .25, { gap: 12 });
}

function drawAn(t) {                                              // BƯỚC 3: γ, cung AM, đoạn MB (định lí côsin)
  if (t < P_AN - .2 || t > P_HAM + .8) return;
  const k = kAt(t), g = gAt(t), out = 1 - prog(t, R0 - .25, R0 + .25);
  // góc γ tại S
  const aG = prog(t, c3.g + .15, c3.g + .3) * out;
  angArc(12, 0, g, k, CGM, aG, eOut(prog(t, c3.g + .2, c3.g + .8)), 5);
  const lg = Pd(18, g / 2, k);
  chipM(lg[0], lg[1], '$\\gamma$', aG * prog(t, c3.g + .6, c3.g + .9), { ms: 40, mc: CGM, border: hexA(CGM, .6) });
  // ∠ASM = 3π/5 − γ
  const aM = prog(t, c3.walk + .3, c3.walk + .5) * out;
  angArc(21, g, GA, k, CW, aM, eOut(prog(t, c3.walk + .35, c3.walk + 1.0)), 4);
  const lm = Pd(29, (g + GA) / 2, k);
  chipM(lm[0], lm[1], `$${cg('\\tfrac{3\\pi}{5} - \\gamma', 'walk')}$`, aM * prog(t, c3.walk + .8, c3.walk + 1.1), { size: 26, ms: 36, border: hexA(CW, .6) });
  // AM (xanh), MB (vàng): nhãn
  const pAM = Pd(L - 8, g + .3 * (GA - g), k);
  chipM(pAM[0], pAM[1], `$${cg('AM', 'walk')}$`, prog(t, c3.walk + .9, c3.walk + 1.2) * out, { size: 26, ms: 38, border: hexA(CW, .7) });
  const pM = Pd(L, g, k), pB = Pd(D, 0, k), mMB = lp(pM, pB, .5), [ux, uy] = unit(pM, pB);
  chipM(mMB[0] + uy * 58, mMB[1] - ux * 58, `$${cg('MB', 'climb')}$`, prog(t, c3.climb + .7, c3.climb + 1.0) * out, { size: 26, ms: 38, border: hexA(CK, .7) });
  // cạnh tam giác SMB: SM = 50, SB = 25
  const aSide = prog(t, c3.climb + .25, c3.climb + .55) * out;
  const pSM = Pd(33, g, k), pS = Pd(0, 0, k), [vx, vy] = unit(pS, pM);
  chipM(pSM[0] - vy * 40, pSM[1] + vx * 40, '$50$', aSide, { size: 26, ms: 32, mc: C.ink });
  const pSB = Pd(12, 0, k);
  chipM(pSB[0] - 56, pSB[1], '$25$', aSide, { size: 26, ms: 32, mc: C.ink });
  fcard(t, 1188, [
    { t: c3.g + .2, s: 'Đặt $\\gamma = \\widehat{MSB},\\ \\ 0 \\le \\gamma \\le \\dfrac{3\\pi}{5}$', ms: 44 },
    { t: c3.walk + .3, s: `Đi bộ: $AM = l\\cdot\\widehat{ASM} = ${cg('50\\left(\\dfrac{3\\pi}{5} - \\gamma\\right)', 'walk')}$`, ms: 44, box: 'ice' },
    { t: c3.climb + .3, s: '$MB^2 = 50^2 + 25^2 - 2\\cdot 50\\cdot 25\\cos\\gamma$', ms: 42 },
    { t: c3.climb + 2.7, s: `Leo: $MB = ${cg('25\\sqrt{5 - 4\\cos\\gamma}', 'climb')}$`, ms: 46, box: 'goldS' },
  ], P_HAM + .3, { gap: 12 });
}

// đồ thị T(γ)
const GR = { x: 90, y: 1262, w: 900, h: 410, T0: 28.6, T1: 31.7 };
GR.x0 = GR.x + 112; GR.x1 = GR.x + GR.w - 60; GR.y0 = GR.y + 84; GR.y1 = GR.y + GR.h - 72;
const gX = g => lerp(GR.x0, GR.x1, g / GA), gY = T => lerp(GR.y1, GR.y0, (T - GR.T0) / (GR.T1 - GR.T0));
function drawGraph(t, a) {
  if (a <= .01) return;
  const g = ctx, gNow = gAt(t);
  glassCard(GR.x, GR.y, GR.w, GR.h, { a, goldTop: true });
  mtext('$T$ (giây)', GR.x + 38, GR.y + 42, { size: 26, ms: 32, w: 500, color: C.ink3, mc: C.ink2, a, align: 'left' });
  // lưới + trục
  g.save(); g.globalAlpha = a;
  for (const T of [29, 30, 31]) { g.strokeStyle = 'rgba(236,232,224,.1)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(GR.x0, gY(T)); g.lineTo(GR.x1, gY(T)); g.stroke(); }
  g.strokeStyle = 'rgba(236,232,224,.45)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(GR.x0, GR.y0 - 10); g.lineTo(GR.x0, GR.y1); g.lineTo(GR.x1 + 18, GR.y1); g.stroke();
  g.restore();
  for (const T of [29, 30, 31]) txt(String(T), GR.x0 - 18, gY(T), { size: 26, w: 500, font: MONO, fill: C.ink3, align: 'right', a, shadow: false });
  [[0, '0'], [PI / 5, '\\tfrac{\\pi}{5}'], [2 * PI / 5, '\\tfrac{2\\pi}{5}'], [GA, '\\tfrac{3\\pi}{5}']].forEach(([v, s]) => mtext(`$${s}$`, gX(v), GR.y1 + 36, { ms: 32, mc: C.ink3, a }));
  mtext('$\\gamma$', GR.x1 + 36, GR.y1 - 2, { ms: 36, mc: C.ink2, a });
  // đường cong vẽ theo γ đang quét
  const gd = t < GS.s0 ? 0 : t < GS.s1 ? gNow : GA;
  if (gd > 1e-3) {
    const pts = []; for (let i = 0; i <= 140; i++) { const v = gd * i / 140; pts.push([gX(v), gY(Tof(v))]); }
    const gr = g.createLinearGradient(GR.x0, 0, GR.x1, 0); gr.addColorStop(0, CW); gr.addColorStop(1, CK);
    g.save(); g.globalAlpha = a; g.strokeStyle = gr; g.lineWidth = 5; g.lineJoin = 'round'; g.shadowColor = 'rgba(241,220,171,.5)'; g.shadowBlur = 12;
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
  }
  // hai đầu mút (hiện khi quét xong)
  const aL = prog(t, c4.ends + .1, c4.ends + .4), aV = prog(t, GS.e1 + .15, GS.e1 + .45);
  if (aL > .01) { dot(gX(GA), gY(T_LEO), C.coral, 9, a * aL, .8); txt('leo luôn · 31,22', gX(GA) - 16, gY(T_LEO) - 36, { size: 26, w: 700, fill: '#ffb4a8', align: 'right', a: a * aL, shadow: false }); }
  if (aV > .01) { dot(gX(0), gY(T_VONG), CW, 9, a * aV, .8); txt('đi vòng · 31,35', gX(0) + 20, gY(T_VONG) - 4, { size: 26, w: 700, fill: '#9fd3ff', align: 'left', a: a * aV, shadow: false }); }
  // chỗ trũng
  const aD = prog(t, GS.d0 + .7, GS.d0 + 1.0);
  if (aD > .01) {
    const X = gX(G0), Y = gY(T_MIN);
    g.save(); g.globalAlpha = a * aD * (.5 + .25 * Math.sin(t * 6)); const rg = g.createRadialGradient(X, Y, 0, X, Y, 80); rg.addColorStop(0, 'rgba(159,216,176,.55)'); rg.addColorStop(1, 'rgba(159,216,176,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(X, Y, 80, 0, 7); g.fill(); g.restore();
  }
  // điểm đang xét + nhãn giá trị đi theo điểm (lúc quét, lúc trượt về chỗ trũng)
  const aP = Math.max(prog(t, GS.s0 - .2, GS.s0) * (1 - prog(t, GS.s1 + .1, GS.s1 + .4)), prog(t, GS.d0, GS.d0 + .3));
  const aDot = t >= GS.s0 - .2 ? 1 : 0;
  if (aDot) {
    const X = gX(gNow), Y = gY(Tof(gNow));
    g.save(); g.globalAlpha = a * .5; g.setLineDash([6, 6]); g.strokeStyle = C.ink2; g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, GR.y1); g.stroke(); g.restore();
    dot(X, Y, '#fff8e6', 10, a, 1);
    if (aP > .01) {
      const dip = aD > .5, s = (dip ? 'chỗ trũng · ' : '') + 'T ≈ ' + fmt(Tof(gNow), 2) + ' s';
      const sw = tw(s, { size: 26, w: 700, font: MONO }) + 28, bx = clamp(X - sw / 2, GR.x0 + 6, GR.x1 - sw), by0 = Y - 70, by = by0 < GR.y + 12 ? Y + 24 : by0;
      g.save(); g.globalAlpha = a * aP; rrect(bx, by, sw, 44, 22); g.fillStyle = 'rgba(14,13,15,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = dip ? hexA(C.ok, .8) : hexA(C.goldS, .6); g.stroke(); g.restore();
      txt(s, bx + sw / 2, by + 23, { size: 26, w: 700, font: MONO, fill: dip ? C.ok : C.goldS, a: a * aP, shadow: false });
    }
  }
}
function drawHam(t) {                                             // BƯỚC 4: hàm T(γ) + đồ thị, hai đầu mút, chỗ trũng
  if (t < P_HAM - .2 || t > P_DH + .8) return;
  fcard(t, 978, [
    { t: c4.T + .1, s: '$T = \\dfrac{AM}{v_1} + \\dfrac{MB}{v_2} = \\dfrac{AM}{5} + \\dfrac{MB}{2}$', ms: 44 },
    { t: c4.Tf + .1, s: `$T(\\gamma) = ${cg('6\\pi - 10\\gamma + \\dfrac{25}{2}\\sqrt{5 - 4\\cos\\gamma}')}$`, ms: 46, box: 'goldS' },
  ], P_DH + .3, { gap: 12 });
  const [ga, gdy] = appear(t, c4.Tf + 1.0, P_DH + .3, .6);
  if (ga > .01) { ctx.save(); ctx.translate(0, gdy); drawGraph(t, ga); ctx.restore(); }
  // tên cách đi trên ảnh 3D
  const m1 = prog(t, c4.ends + .1, c4.ends + .4) * (1 - prog(t, GS.e1 - .1, GS.e1 + .2));
  const m2 = prog(t, GS.e1 + .2, GS.e1 + .5) * (1 - prog(t, GS.d0 - .1, GS.d0 + .2));
  const m3 = prog(t, GS.d0 + .7, GS.d0 + 1.0) * (1 - prog(t, P_DH - .2, P_DH + .2));
  if (m1 > .01) chipM(W / 2, 402, '$\\gamma = \\tfrac{3\\pi}{5}$: [[leo luôn]] từ A', m1, { size: 30, ms: 34, col: C.ink, mc: C.ink, hl: '#ffb4a8', border: hexA(C.coral, .7) });
  if (m2 > .01) chipM(W / 2, 402, '$\\gamma = 0$: [[đi vòng]] tới C rồi leo', m2, { size: 30, ms: 34, col: C.ink, mc: C.ink, hl: '#9fd3ff', border: hexA(CW, .7) });
  if (m3 > .01) chipM(W / 2, 402, 'Ở giữa: [[nhanh hơn cả hai]]', m3, { size: 30, col: C.ink, hl: C.ok, border: hexA(C.ok, .7) });
}
function drawBlockA(t) { drawDL(t); drawTrai(t); drawAn(t); drawHam(t); drawNames(t); }

/* =====================================================================
   6. BƯỚC 5: đạo hàm + bảng biến thiên
   ===================================================================== */
function drawDH(t) {
  fcard(t, 384, [
    { t: c5.d + .1, s: "$T'(\\gamma) = -10 + \\dfrac{25\\sin\\gamma}{\\sqrt{5 - 4\\cos\\gamma}} = 0$", ms: 44 },
    { t: c5.eq + .05, s: '$\\Leftrightarrow\\ 5\\sin\\gamma = 2\\sqrt{5 - 4\\cos\\gamma}$', ms: 44 },
    { t: c5.eq + 1.3, s: '$\\Rightarrow\\ 25\\left(1 - \\cos^2\\gamma\\right) = 4\\left(5 - 4\\cos\\gamma\\right)$', ms: 42 },
    { t: c5.eq + 2.5, s: `$\\Leftrightarrow\\ ${cg('25\\cos^2\\gamma - 16\\cos\\gamma - 5 = 0')}$`, ms: 44, box: 'goldS' },
    { t: c5.nghiem + .1, s: '$\\cos\\gamma = \\dfrac{8 \\pm 3\\sqrt{21}}{25}$', ms: 48 },
    { t: c5.nghiem + 1.9, s: `$\\gamma_0 \\approx ${cg('0{,}5158', 'ok')} \\qquad \\gamma_1 \\approx ${cg('1{,}8028', 'coral')}$`, ms: 44 },
  ], SC.dh.t1 + .5, { gap: 12 });
  drawBBT(t, 1012);
}
function drawBBT(t, y0) {                                         // bảng biến thiên của T trên [0; 3π/5]
  const T0 = c5.bbt, a = ease(prog(t, T0 - .1, T0 + .4)); if (a <= .01) return;
  const x0 = 90, w = 900, rows = [76, 70, 280], hh = rows[0] + rows[1] + rows[2], lc = 150;
  glassCard(x0, y0, w, hh, { a, goldTop: true });
  const g = ctx, lpp = eOut(prog(t, T0, T0 + .6));
  g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(236,232,224,.3)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x0 + lc, y0 + 14); g.lineTo(x0 + lc, y0 + 14 + (hh - 28) * lpp);
  for (const yy of [y0 + rows[0], y0 + rows[0] + rows[1]]) { g.moveTo(x0 + 18, yy); g.lineTo(x0 + 18 + (w - 36) * lpp, yy); }
  g.stroke(); g.restore();
  const cx = [x0 + lc + 64, x0 + lc + 262, x0 + lc + 512, x0 + w - 70];
  const r0 = y0 + rows[0] / 2, r1 = y0 + rows[0] + rows[1] / 2, top = y0 + rows[0] + rows[1] + 72, bot = y0 + hh - 96;
  const L1 = prog(t, T0 + .3, T0 + .55), L2 = prog(t, T0 + .6, T0 + .85), L3 = prog(t, T0 + .9, T0 + 1.2);
  mtext('$\\gamma$', x0 + lc / 2, r0, { ms: 42, mc: C.ink2, a });
  mtext("$T'$", x0 + lc / 2, r1, { ms: 40, mc: C.ink2, a });
  mtext('$T$', x0 + lc / 2, (top + bot) / 2, { ms: 42, mc: C.ink2, a });
  ['0', `${cg('\\gamma_0', 'ok')}`, `${cg('\\gamma_1', 'coral')}`, '\\tfrac{3\\pi}{5}'].forEach((s, i) => mtext(`$${s}$`, cx[i], r0, { ms: 40, mc: C.ink, a: a * L1 }));
  [['-', C.coral, (cx[0] + cx[1]) / 2], ['0', C.ink, cx[1]], ['+', C.ok, (cx[1] + cx[2]) / 2], ['0', C.ink, cx[2]], ['-', C.coral, (cx[2] + cx[3]) / 2]]
    .forEach(([s, c, x]) => mtext(`$${s}$`, x, r1, { ms: 44, mc: c, a: a * L2 }));
  const vals = [['31{,}35', cx[0], top], ['29{,}10', cx[1], bot], ['31{,}23', cx[2], top], ['31{,}22', cx[3], top + 34]];
  const ar = (xa, ya, xb, yb, p) => {
    if (p <= 0) return;
    const X = lerp(xa, xb, p), Y = lerp(ya, yb, p);
    g.save(); g.globalAlpha = a; g.strokeStyle = C.goldS; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(xa, ya); g.lineTo(X, Y); g.stroke(); g.restore();
    if (p > .9) arrowHead(X, Y, Math.atan2(yb - ya, xb - xa), C.goldS, a, 18);
  };
  ar(cx[0] + 60, top + 22, cx[1] - 62, bot - 18, eOut(prog(t, T0 + .95, T0 + 1.3)));
  ar(cx[1] + 62, bot - 18, cx[2] - 62, top + 20, eOut(prog(t, T0 + 1.2, T0 + 1.55)));
  ar(cx[2] + 56, top + 16, cx[3] - 58, top + 36, eOut(prog(t, T0 + 1.45, T0 + 1.75)));
  const mA = prog(t, T0 + 1.9, T0 + 2.2), xA = prog(t, T0 + 3.0, T0 + 3.3);
  if (mA > 0) {
    g.save(); g.globalAlpha = a * mA * (.55 + .2 * Math.sin(t * 6)); const gr = g.createRadialGradient(cx[1], bot, 0, cx[1], bot, 90); gr.addColorStop(0, 'rgba(159,216,176,.45)'); gr.addColorStop(1, 'rgba(159,216,176,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx[1], bot, 90, 0, 7); g.fill(); g.restore();
  }
  vals.forEach(([s, x, y], i) => mtext(`$${i === 1 ? cg(s, 'ok') : i === 2 ? cg(s, 'coral') : s}$`, x, y, { ms: i === 1 ? 46 : 40, mc: C.ink, a: a * L3, sc: i === 1 ? 1 + .15 * Math.sin(PI * mA) : 1 }));
  if (mA > 0) pill('đáy · nhỏ nhất', cx[1] + 6, bot + 52, { size: 24, w: 700, color: '#0d0d0f', bg: C.ok, border: C.ok, a: a * mA, sc: lerp(1.4, 1, eBack(mA)) });
  if (xA > 0) pill('đỉnh', cx[2], top - 46, { size: 24, w: 700, color: '#0d0d0f', bg: C.coral, border: C.coral, a: a * xA, sc: lerp(1.4, 1, eBack(xA)) });
}

/* =====================================================================
   7. KẾT QUẢ (3D): shipper chạy đường tối ưu, đồng hồ đếm thời gian thật
   ===================================================================== */
function drawKQ(t) {
  const tau = tauKQ(t), st = stateAt(RT, tau), done = tau >= RT.T - 1e-6;
  // tên điểm
  const pA = P(ringP(GA, R, 0)), pM = P(M3), pB = P(B3);
  const aN = prog(t, P_KQ + .2, P_KQ + .6);
  ptDot(...pA, C.ink, aN, 7); ptLabel('A', pA[0] + 30, pA[1] + 28, aN);
  const aMm = prog(t, KQ.w1 - .3, KQ.w1);
  ptDot(...pM, CK, aMm, 9); ptLabel('M', pM[0] - 8, pM[1] + 44, aMm, { col: CK });
  ptLabel('B', pB[0] - 48, pB[1] + 6, aN, { col: '#ffb4a8' });
  // hai viên số đo
  const wa = prog(t, c6.walk + .3, c6.walk + .6), ca = prog(t, c6.climb + .3, c6.climb + .6);
  if (wa > .01) chipM(W / 2, 1150 + (1 - eOut(wa)) * 24, 'Đi bộ [[68,5 m]] $:\\ 5$ → [[13,7 giây]]', wa, { size: 32, ms: 34, col: C.ink, mc: C.ink2, hl: '#9fd3ff', border: hexA(CW, .7) });
  if (ca > .01) chipM(W / 2, 1246 + (1 - eOut(ca)) * 24, 'Leo [[30,8 m]] $:\\ 2$ → [[15,4 giây]]', ca, { size: 32, ms: 34, col: C.ink, mc: C.ink2, hl: CK, border: hexA(CK, .7) });
  // đồng hồ
  const [a, dy] = appear(t, P_KQ + .25, null, .55); if (a <= .01) return;
  const x = 150, y = 1330 + dy, w = 780, h = 262, g = ctx;
  const win = prog(t, c6.T, c6.T + .35), pulse = win > 0 ? .5 + .5 * Math.sin((t - c6.T) * 7) : 0;
  glassCard(x, y, w, h, { a, r: 32, border: hexA(C.goldS, .35 + .5 * pulse * win), goldTop: true });
  if (win > 0) { g.save(); g.globalAlpha = a * win * (.35 + .35 * pulse); g.shadowColor = C.goldS; g.shadowBlur = 50; rrect(x, y, w, h, 32); g.lineWidth = 4; g.strokeStyle = C.goldS; g.stroke(); g.restore(); }
  const ph = done ? 'done' : st.phase;
  txt('THỜI GIAN', x + 44, y + 50, { size: 26, w: 700, font: MONO, fill: C.goldS, align: 'left', ls: 4, a, shadow: false });
  const sub = ph === 'done' ? '✓ đã tới B' : ph === 'walk' ? 'đang đi bộ · 5 m/s' : ph === 'climb' ? 'đang leo cát · 2 m/s' : 'xuất phát ở A';
  txt(sub, x + w - 40, y + 51, { size: 26, w: 600, fill: ph === 'done' ? C.ok : ph === 'walk' ? '#9fd3ff' : ph === 'climb' ? CK : C.ink2, align: 'right', a, shadow: false });
  const val = fmt(Math.floor(tau * 10 + 1e-9) / 10, 1);
  const vw = tw(val, { size: 104, w: 700, font: MONO });
  if (win > 0) txt('≈', x + w / 2 + 70 - vw - 44, y + 124, { size: 70, w: 600, font: MONO, fill: C.goldS, a: a * win, shadow: false });
  txt(val, x + w / 2 + 70, y + 126, { size: 104, w: 700, font: MONO, gold: win > 0, fill: C.ink, align: 'right', a, shadow: win > 0 ? 'rgba(241,220,171,.5)' : false, blur: 24 });
  txt('giây', x + w / 2 + 92, y + 140, { size: 34, w: 500, fill: C.ink3, align: 'left', a, shadow: false });
  // thanh tiến độ: phần đi bộ (xanh) + phần leo (vàng), dài theo thời gian
  const bx = x + 44, bw = w - 88, by = y + h - 72, f1 = RT.t1 / RT.T;
  g.save(); g.globalAlpha = a; rrect(bx, by, bw, 14, 7); g.fillStyle = 'rgba(236,232,224,.1)'; g.fill();
  const fw = clamp(tau / RT.t1) * f1 * bw, fc = clamp((tau - RT.t1) / RT.t2) * (1 - f1) * bw;
  if (fw > 1) { rrect(bx, by, fw, 14, 7); g.fillStyle = CW; g.fill(); }
  if (fc > 1) { rrect(bx + f1 * bw, by, fc, 14, 7); g.fillStyle = CK; g.fill(); }
  g.restore();
  txt('13,7 s', bx + f1 * bw / 2, by + 38, { size: 22, w: 600, font: MONO, fill: '#9fd3ff', a: a * prog(tau, RT.t1 - .5, RT.t1), shadow: false });
  txt('15,4 s', bx + f1 * bw + (1 - f1) * bw / 2, by + 38, { size: 22, w: 600, font: MONO, fill: CK, a: a * prog(tau, RT.T - .5, RT.T), shadow: false });
  if (t > c6.T && t < c6.T + 1.2) sparkle(t, c6.T, W / 2, y + 120, 30, 1);
  const q = prog(t, c6.B, c6.B + .4);
  if (q > 0) pill('ĐÁP ÁN B ✓', x + w - 130, y - 38, { size: 34, w: 800, color: '#0d0d0f', bg: C.ok, border: C.ok, a: q, sc: lerp(1.7, 1, eBack(q)), rot: -.05 });
  if (t > KQ.c1 && t < KQ.c1 + 1.2) { sparkle(t, KQ.c1, pB[0], pB[1] - 30, 24, .7); }
}

/* =====================================================================
   8. CASIO (fx-580VN X): Radian → MENU 8 (Bảng) → nhập T(x) → bảng giá trị
   ===================================================================== */
const casioNum = v => String(Number(v.toPrecision(7)));
const TAB = []; for (let i = 0; i <= 18; i++) { const x = i / 10; TAB.push([String(Number(x.toFixed(1))), Tof(x)]); }
const KEYS = [[c7.rad + .45, 'SHIFT'], [c7.rad + .8, 'MENU'], [c7.rad + 1.45, '2'], [c7.rad + 2.15, '2'],
  [c7.tbl + .3, 'MENU'], [c7.tbl + .75, '8'],
  [c7.rng + .1, '='], [c7.rng + .45, '0'], [c7.rng + .7, '='], [c7.rng + 1.1, '1'], [c7.rng + 1.25, '.'], [c7.rng + 1.4, '8'], [c7.rng + 1.65, '='],
  [c7.rng + 2.05, '0'], [c7.rng + 2.2, '.'], [c7.rng + 2.35, '1'], [c7.rng + 2.6, '='], [c7.min, '▼']];
function key(x, y, w, h, s, t, tp, o = {}) {
  const pr = tp ? Math.exp(-Math.max(0, t - tp) * 7) * (t >= tp ? 1 : 0) : 0;
  const g = ctx; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(1 - .06 * pr, 1 - .06 * pr); g.translate(-(x + w / 2), -(y + h / 2));
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, o.c0 || '#3b414b'); gr.addColorStop(1, o.c1 || '#262a31');
  rrect(x, y, w, h, 16); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke();
  if (pr > .02) { g.shadowColor = C.goldS; g.shadowBlur = 30 * pr; g.strokeStyle = hexA(C.goldS, pr); g.lineWidth = 4; g.stroke(); }
  g.restore();
  txt(s, x + w / 2, y + h / 2 + 1, { size: o.size || 26, w: 700, fill: o.fc || '#e9ecef', shadow: false });
}
function drawCasio(t) {
  const bx = 200, by = 360, bw = 680, bh = 950, g = ctx;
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
  const ink = '#1d2420', T = c7;
  g.fillStyle = 'rgba(29,36,32,.12)'; g.fillRect(lx, ly, lw, 40);
  txt('Math', lx + 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
  const rad = t >= T.rad + 2.15, ph = t < T.rad + .8 ? 0 : t < T.rad + 1.45 ? 1 : t < T.rad + 2.15 ? 2 : t < T.tbl + .3 ? 3 : t < T.tbl + .75 ? 4 : t < T.rng + .1 ? 5 : t < T.min ? 6 : 7;
  // chỉ báo đơn vị góc: D → R (nhấp nháy khi vừa đổi)
  const blink = rad && t < T.rad + 3.2 ? (Math.floor((t - T.rad - 2.15) * 6) % 2 ? .25 : 1) : 1;
  txt(rad ? 'R' : 'D', lx + 120, ly + 21, { size: 24, w: 800, font: MONO, fill: rad ? '#0b5c2a' : ink, a: blink, shadow: false });
  if (rad && t < T.tbl + .3) { g.save(); g.globalAlpha = .9 * blink; g.strokeStyle = '#0b5c2a'; g.lineWidth = 3; rrect(lx + 104, ly + 5, 32, 32, 8); g.stroke(); g.restore(); }
  if (ph >= 5) txt('TABLE', lx + lw - 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'right', shadow: false });
  const row = (s, i, hi, y0 = ly + 80, rh = 64) => {
    const y = y0 + i * rh;
    if (hi) { g.fillStyle = ink; g.fillRect(lx + 14, y - rh / 2 + 6, lw - 28, rh - 12); }
    txt(s, lx + 30, y, { size: 30, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, align: 'left', shadow: false });
  };
  if (ph === 0 || ph === 3) {
    txt('0', lx + lw - 30, ly + lh - 50, { size: 44, w: 600, font: MONO, fill: ink, align: 'right', shadow: false });
    if (ph === 3) txt('Đơn vị góc: Radian', lx + 30, ly + 110, { size: 26, w: 600, fill: '#0b5c2a', align: 'left', shadow: false, a: prog(t, T.rad + 2.2, T.rad + 2.5) });
  } else if (ph === 1) {
    ['1:Input/Output', '2:Angle Unit', '3:Number Format', '4:Engineer Symbol', '5:Fraction Result'].forEach((s, i) => row(s, i, i === 1 && t > T.rad + 1.25));
  } else if (ph === 2) {
    txt('Angle Unit', lx + 30, ly + 76, { size: 28, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    ['1:Degree', '2:Radian', '3:Gradian'].forEach((s, i) => row(s, i, i === 1 && t > T.rad + 1.95, ly + 150, 66));
  } else if (ph === 4) {
    const items = ['1:Calculate', '2:Complex', '3:Base-N', '4:Matrix', '5:Vector', '6:Statistics', '7:Distribution', '8:Table'];
    items.forEach((s, i) => { const cx = lx + 24 + (i % 2) * (lw / 2), cy = ly + 84 + Math.floor(i / 2) * 82; if (i === 7 && t > T.tbl + .6) { g.fillStyle = ink; g.fillRect(cx - 10, cy - 28, lw / 2 - 30, 56); } txt(s, cx, cy, { size: 25, w: 600, font: MONO, fill: i === 7 && t > T.tbl + .6 ? '#cfd6c4' : ink, align: 'left', shadow: false }); });
  } else if (ph === 5) {
    txt('f(x)=', lx + 24, ly + 94, { size: 32, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    const rv = prog(t, T.tbl + .95, T.tbl + 1.9);
    g.save(); g.beginPath(); g.rect(lx, ly + 120, 34 + (lw - 34) * rv, 200); g.clip();
    mtext('$6\\pi - 10x + \\dfrac{25}{2}\\sqrt{5 - 4\\cos(x)}$', lx + lw / 2, ly + 212, { ms: 42, mc: ink, a: 1 });
    g.restore();
    if (Math.floor(t * 3) % 2 === 0) { g.fillStyle = ink; g.fillRect(lx + 34 + (lw - 60) * rv, ly + 186, 4, 50); }
  } else if (ph === 6) {
    txt('Table Range', lx + 26, ly + 84, { size: 30, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    const vals = [['Start:', '0', T.rng + .45], ['End  :', '1.8', T.rng + 1.1], ['Step :', '0.1', T.rng + 2.05]];
    vals.forEach(([k, v, tv], i) => {
      const y = ly + 170 + i * 82, n = t >= tv ? (t < tv + .5 ? Math.max(1, Math.ceil((t - tv) / .15)) : v.length) : 0;
      txt(k, lx + 40, y, { size: 36, w: 600, font: MONO, fill: ink, align: 'left', shadow: false });
      txt(v.slice(0, n), lx + 250, y, { size: 36, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    });
  } else {
    // bảng giá trị: cuộn xuống hàng x = 0,5
    const rh = 62, head = ly + 40;
    const sp = ease(prog(t, T.min + .05, T.min + .85)), first = lerp(0, 3, sp);
    g.fillStyle = 'rgba(29,36,32,.85)'; g.fillRect(lx, head, lw, 44);
    txt('x', lx + 160, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    txt('f(x)', lx + 410, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    g.save(); g.beginPath(); g.rect(lx, head + 44, lw, lh - 84); g.clip();
    TAB.forEach(([x, v], i) => {
      const y = head + 44 + (i - first) * rh + rh / 2; if (y < head || y > ly + lh + rh) return;
      const hi = i === 5 && t > T.min + .9;
      if (hi) { g.fillStyle = ink; g.fillRect(lx + 6, y - rh / 2 + 4, lw - 12, rh - 8); }
      txt(String(i + 1), lx + 22, y, { size: 22, w: 500, font: MONO, fill: hi ? '#cfd6c4' : 'rgba(29,36,32,.6)', align: 'left', shadow: false });
      txt(x, lx + 160, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, shadow: false });
      txt(casioNum(v), lx + 410, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, shadow: false });
    });
    g.restore();
  }
  g.restore();
  // phím
  const k0 = ly + lh + 52, kw = 104, kh = 60, gx = 22, kx0 = bx + (bw - (5 * kw + 4 * gx)) / 2;
  const tp = s => { let r = 0; for (const [tk, ks] of KEYS) if (ks === s && t >= tk) r = tk; return r; };
  [['SHIFT', '#c9a227'], ['ALPHA', '#b23b3b'], ['▼', null], ['MENU', null], ['ON', null]].forEach(([s, c], i) => key(kx0 + i * (kw + gx), k0, kw, kh, s, t, tp(s), { size: s.length > 3 ? 22 : 26, fc: c || '#e9ecef' }));
  [['7', '8', '9', 'DEL', 'AC'], ['4', '5', '6', '×', '÷'], ['1', '2', '3', '+', '−'], ['0', '.', '×10ˣ', 'Ans', '=']].forEach((r, j) =>
    r.forEach((s, i) => key(kx0 + i * (kw + gx), k0 + 80 + j * 68, kw, 54, s, t, tp(s), { size: s.length > 2 ? 22 : 30, c0: j === 0 && i > 2 ? '#5a6a7c' : '#e3e6ea', c1: j === 0 && i > 2 ? '#43505e' : '#c3c8ce', fc: j === 0 && i > 2 ? '#ffffff' : '#1c2026' })));
  // nhắc Radian
  const rp = prog(t, T.rad + .1, T.rad + .4) * (1 - prog(t, T.tbl - .2, T.tbl + .1));
  if (rp > .01) pill('Nhớ: Radian!', bx + bw - 40, by + 100, { size: 30, w: 800, color: '#0d0d0f', bg: C.coral, border: C.coral, a: rp, sc: lerp(1.5, 1, eBack(rp)), rot: .06 });
  // thẻ hướng dẫn
  fcard(t, 1342, [
    { t: T.rad + .2, s: '[[SHIFT]] [[MENU]] → [[2]] → [[2]]: chọn [[Radian]]', size: 34 },
    { t: T.tbl + .2, s: '[[MENU]] [[8]] (Bảng) → nhập $f(x) = T(x)$', size: 34, ms: 38 },
    { t: T.rng + .2, s: 'Bắt đầu $0$ · Kết thúc $1{,}8$ · Bước $0{,}1$', size: 34, ms: 38 },
    { t: T.min + .9, s: `Nhỏ nhất tại $x = 0{,}5$: $\\ f \\approx 29{,}106 \\approx ${cg('29{,}1', 'ok')}$`, size: 34, ms: 40, box: 'ok' },
  ], SC.casio.t1 + .5, { padY: 22, gap: 10 });
}

/* =====================================================================
   9. BẪY: 24,6 (xuyên núi) · 30,6 (quên đổi góc) · 31,2 (nghiệm cực đại)
   ===================================================================== */
const ST = { b246: c8.b1 + 2.05, b306: c8.b2 + 1.35, b312: c8.b3 + 2.2 };
function trapCard(t, y, t0, val, title, sub, tag, st, draw) {
  const [a, dy, sc] = appear(t, t0, SC.bay.t1 + .5, .55); if (a <= .01) return;
  const x = 90, w = 900, h = 250, yy = y + dy;
  ctx.save(); ctx.translate(x + w / 2, yy + h / 2); ctx.scale(sc, sc); ctx.translate(-(x + w / 2), -(yy + h / 2));
  glassCard(x, yy, w, h, { a, border: 'rgba(255,122,104,.35)' });
  ctx.save(); ctx.globalAlpha = a; rrect(x + 26, yy + 25, 200, 200, 20); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); ctx.restore();
  ctx.save(); rrect(x + 26, yy + 25, 200, 200, 20); ctx.clip(); draw(x + 126, yy + 125, a); ctx.restore();
  txt(val, x + 262, yy + 92, { size: 84, w: 700, font: MONO, fill: '#ffb4a8', align: 'left', a, shadow: false });
  const vw = tw(val, { size: 84, w: 700, font: MONO });
  const sp = eOut(prog(t, st, st + .25));
  if (sp > 0) { ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = C.red; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 256, yy + 94); ctx.lineTo(x + 256 + (vw + 12) * sp, yy + 88); ctx.stroke(); ctx.restore(); }
  txt('giây', x + 276 + vw, yy + 104, { size: 34, w: 500, fill: C.ink3, align: 'left', a, shadow: false });
  mtext(title, x + 262, yy + 166, { size: 33, w: 700, color: C.ink, mc: C.ink, ms: 36, a, align: 'left' });
  mtext(sub, x + 262, yy + 212, { size: 27, w: 500, color: C.ink3, mc: C.ink2, ms: 29, a, align: 'left' });
  ctx.restore();
  stampTxt(tag, x + w - 150, yy + 92, t, st, SC.bay.t1 + .3, { size: 58, sw: 9, rot: -.16 });
}
function miniCone(X, Y, a) {                                      // núi nhỏ (mặt cắt qua trục) trong ô minh họa
  const g = ctx; g.save(); g.globalAlpha = a;
  const s = 2.3, ap = [X, Y - 40 * s * .9 + 10], bl = [X - 30 * s * .9, Y + 52], br = [X + 30 * s * .9, Y + 52];
  const gr = g.createLinearGradient(bl[0], 0, br[0], 0); gr.addColorStop(0, '#c8955c'); gr.addColorStop(1, '#8a6038');
  g.fillStyle = gr; g.beginPath(); g.moveTo(...ap); g.lineTo(...br); g.lineTo(...bl); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(244,240,232,.7)'; g.lineWidth = 2.5; g.stroke();
  g.restore();
  return { ap, bl, br };
}
function drawBay(t) {
  const [oa, ody] = appear(t, c8.b0 - .1, SC.bay.t1 + .5, .5);
  if (oa > .01) chipM(W / 2, 438 + ody, 'Đáp án đúng: [[B · 29,1 giây]] ✓', oa, { size: 32, col: C.ink2, hl: C.ok, border: 'rgba(159,216,176,.6)' });
  trapCard(t, 516, c8.b1, '24,6', 'Đi thẳng $A \\to B$ xuyên lòng núi', '$AB = \\sqrt{2425} \\approx 49{,}2$ m: phải đào hầm!', 'ĐÀO HẦM?', ST.b246, (X, Y, a) => {
    const { ap, bl, br } = miniCone(X, Y, a), B = lp(ap, bl, .5), g = ctx;
    g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(20,12,6,.75)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(...br); g.lineTo(...B); g.stroke();
    g.strokeStyle = C.red; g.lineWidth = 4; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(...br); g.lineTo(...B); g.stroke(); g.restore();
    dot(br[0], br[1], C.ink, 6, a); dot(B[0], B[1], C.coral, 7, a);
    txt('A', br[0] - 4, br[1] + 24, { size: 24, w: 800, a, shadow: false }); txt('B', B[0] - 22, B[1] - 10, { size: 24, w: 800, fill: '#ffb4a8', a, shadow: false });
  });
  trapCard(t, 818, c8.b2, '30,6', 'Quên đổi góc khi trải phẳng', 'góc ở đáy là $\\varphi$, trên hình quạt là $\\gamma = \\tfrac{3}{5}\\varphi$', 'SAI GÓC', ST.b306, (X, Y, a) => {
    const g = ctx, cx = X - 6, cy = Y + 14, r = 62, fi = 1.25;
    g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(244,240,232,.7)'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = C.ink2; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy); g.lineTo(cx - r * Math.cos(fi), cy + r * Math.sin(fi)); g.stroke();
    g.strokeStyle = C.coral; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 22, PI - fi, PI); g.stroke(); g.restore();
    mtext('$\\varphi$', cx - 36, cy + 30, { ms: 34, mc: C.coral, a });
    mtext(`$${cg('\\gamma \\ne \\varphi', 'coral')}$`, X + 2, Y - 66, { ms: 34, a });
  });
  trapCard(t, 1120, c8.b3, '31,2', 'Chọn nhầm nghiệm $\\gamma_1 \\approx 1{,}80$', '$T(\\gamma_1) \\approx 31{,}23$ s là đỉnh, không phải đáy', 'ĐỈNH!', ST.b312, (X, Y, a) => {
    const g = ctx, x0 = X - 82, x1 = X + 82, y0 = Y - 62, y1 = Y + 62, Xa = v => lerp(x0, x1, v / GA), Ya = T => lerp(y1, y0, (T - 28.9) / (31.5 - 28.9));
    g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(236,232,224,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0 - 6); g.lineTo(x0, y1 + 4); g.lineTo(x1 + 6, y1 + 4); g.stroke();
    g.beginPath(); for (let i = 0; i <= 60; i++) { const v = GA * i / 60; i ? g.lineTo(Xa(v), Ya(Tof(v))) : g.moveTo(Xa(v), Ya(Tof(v))); }
    g.strokeStyle = '#e6cf9c'; g.lineWidth = 3; g.stroke(); g.restore();
    dot(Xa(G0), Ya(T_MIN), C.ok, 7, a); dot(Xa(G1), Ya(T_MAX), C.red, 8, a, .9);
    txt('đỉnh', Xa(G1) - 4, Ya(T_MAX) - 22, { size: 20, w: 700, fill: '#ffb4a8', a, shadow: false });
    txt('đáy', Xa(G0), Ya(T_MIN) + 24, { size: 20, w: 700, fill: C.ok, a, shadow: false });
  });
}

/* =====================================================================
   10. ĐIỀU BẤT NGỜ (3D phẳng): góc rẽ β, cos β = v₂ : v₁ — như khúc xạ ánh sáng
   ===================================================================== */
function drawSnell(t) {
  const d = dAt(t), g = gOpt(d), k = 1;
  const sp = (X, Y) => { const [r, th] = devRT(X, Y); return P(dev3(r, th, k, .4)); };
  const PMx = devXY(L, g), pM = sp(...PMx), pB = sp(d, 0), pC = sp(L, 0);
  const Tv = [Math.sin(g), -Math.cos(g)], mbx = d - PMx[0], mby = -PMx[1], mbl = Math.hypot(mbx, mby), Uv = [mbx / mbl, mby / mbl];
  const beta = Math.acos(clamp(Tv[0] * Uv[0] + Tv[1] * Uv[1], -1, 1));
  // tên điểm
  const aN = prog(t, P_SN + .2, P_SN + .6);
  ptDot(...pC, C.ink, aN, 7); ptLabel('C', pC[0] - 36, pC[1] + 30, aN);
  ptDot(...pB, C.coral, aN, 10); ptLabel('B', pB[0] - 40, pB[1] - 4, aN, { col: '#ffb4a8' });
  ptDot(...pM, CK, aN, 10); ptLabel('M', pM[0] + 40, pM[1] + 26, aN, { col: CK });
  // tiếp tuyến tại M (hướng đang đi) + góc rẽ β
  const aT = prog(t, c9.cos + .1, c9.cos + .4);
  const tA = sp(PMx[0] - Tv[0] * 9, PMx[1] - Tv[1] * 9), tB = sp(PMx[0] + Tv[0] * 13, PMx[1] + Tv[1] * 13);
  poly([tA, pM, tB], C.ink, 3, aT * .9, { dash: [12, 9], p: eOut(prog(t, c9.cos + .1, c9.cos + .7)) });
  if (aT > .01) { const [ux, uy] = unit(pM, tB); arrowHead(tB[0], tB[1], Math.atan2(uy, ux), C.ink, aT * prog(t, c9.cos + .6, c9.cos + .8), 18); }
  const a0 = Math.atan2(Tv[1], Tv[0]), a1 = Math.atan2(Uv[1], Uv[0]);
  let da = a1 - a0; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
  const aB = prog(t, c9.cos + .6, c9.cos + .8), pts = [];
  for (let i = 0; i <= 40; i++) { const an = a0 + da * i / 40; pts.push(sp(PMx[0] + 5 * Math.cos(an), PMx[1] + 5 * Math.sin(an))); }
  const pb = eOut(prog(t, c9.cos + .6, c9.cos + 1.3));
  poly(pts, 'rgba(18,12,8,.7)', 11, aB, { p: pb, shadow: false }); poly(pts, C.goldS, 5.5, aB, { glow: 10, p: pb });
  const am = a0 + da / 2, lb = sp(PMx[0] + 9.2 * Math.cos(am), PMx[1] + 9.2 * Math.sin(am));
  chipM(lb[0], lb[1], '$\\beta$', aB * prog(t, c9.cos + 1.0, c9.cos + 1.3), { ms: 44, mc: C.goldS, border: hexA(C.goldS, .7) });
  // viên vận tốc
  const aV = prog(t, c9.wow + .2, c9.wow + .5) * (1 - prog(t, c9.anh - .2, c9.anh + .2));
  const pw = sp(...devXY(L + 4, g + .26)), mb = lp(pM, pB, .55), [mx, my] = unit(pM, pB);
  chipM(Math.min(pw[0] + 40, W - 150), pw[1] - 20, 'đi bộ [[5 m/s]]', aV, { size: 26, col: C.ink, hl: '#9fd3ff', border: hexA(CW, .7) });
  chipM(mb[0] + my * 62, mb[1] - mx * 62, 'leo [[2 m/s]]', aV, { size: 26, col: C.ink, hl: CK, border: hexA(CK, .7) });
  // β đo trực tiếp (không đổi khi B dời)
  const aMo = prog(t, c9.moi + .1, c9.moi + .4);
  if (aMo > .01) {
    chipM(W / 2, 404, `$SB = ${fmt(d, 1).replace(',', '{,}')}$ · điểm rẽ dời theo · $\\beta \\approx ${cg(fmt(deg(beta), 1).replace(',', '{,}') + '^\\circ')}$`, aMo, { size: 28, ms: 34, col: C.ink, mc: C.ink, border: hexA(C.goldS, .6) });
  }
  fcard(t, 1112, [
    { t: c9.cos + .25, s: `Góc rẽ: $\\cos\\beta = \\dfrac{SB\\cdot\\sin\\gamma}{MB} = \\dfrac{v_2}{v_1} = ${cg('\\dfrac{2}{5}')}$`, ms: 44, size: 36 },
    { t: c9.cos + 2.3, s: `$\\Rightarrow\\ \\beta \\approx ${cg('66{,}4^\\circ')}$`, ms: 46, box: 'goldS' },
  ], SC.snell.t1 + .5, { gap: 12 });
  drawLight(t);
  const nb = prog(t, c9.moi + .3, c9.moi + .7);
  if (nb > .01) rich([['Núi to hay nhỏ, B ở đâu: ', { fill: C.ink }], ['β vẫn vậy!', { gold: true }]], W / 2, 1728, { size: 38, w: 700, a: nb });
}
function drawLight(t) {                                           // thẻ nhỏ: ánh sáng khúc xạ cũng "chọn đường nhanh nhất"
  const [a, dy, sc] = appear(t, c9.anh, SC.snell.t1 + .5, .6); if (a <= .01) return;
  const x = 90, y = 1362 + dy, w = 900, h = 300, g = ctx;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-(x + w / 2), -(y + h / 2));
  glassCard(x, y, w, h, { a, goldTop: true });
  // hình: mặt phân cách nằm ngang, tia sáng gãy khúc
  const bx = x + 30, by = y + 26, bw = 360, bh = 248, iy = by + bh * .48, ix = bx + bw * .5;
  g.save(); g.globalAlpha = a; rrect(bx, by, bw, bh, 18); g.clip();
  g.fillStyle = 'rgba(143,208,255,.10)'; g.fillRect(bx, by, bw, iy - by);
  const sg = g.createLinearGradient(0, iy, 0, by + bh); sg.addColorStop(0, 'rgba(230,191,134,.42)'); sg.addColorStop(1, 'rgba(160,120,70,.3)'); g.fillStyle = sg; g.fillRect(bx, iy, bw, by + bh - iy);
  g.strokeStyle = 'rgba(236,232,224,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, iy); g.lineTo(bx + bw, iy); g.stroke();
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(236,232,224,.4)'; g.beginPath(); g.moveTo(ix, by + 10); g.lineTo(ix, by + bh - 10); g.stroke(); g.setLineDash([]);
  const p = eOut(prog(t, c9.anh + .2, c9.anh + 1.2)), i1 = 1.0, r1 = Math.asin(Math.sin(i1) * .4);
  const P0 = [ix - Math.sin(i1) * 150, iy - Math.cos(i1) * 150], P2 = [ix + Math.sin(r1) * 130, iy + Math.cos(r1) * 130];
  g.strokeStyle = '#fff3c4'; g.lineWidth = 4.5; g.shadowColor = '#ffe08a'; g.shadowBlur = 16; g.lineCap = 'round';
  g.beginPath(); g.moveTo(...P0); const q1 = Math.min(1, p * 2); g.lineTo(lerp(P0[0], ix, q1), lerp(P0[1], iy, q1));
  if (p > .5) { const q2 = (p - .5) * 2; g.lineTo(lerp(ix, P2[0], q2), lerp(iy, P2[1], q2)); }
  g.stroke(); g.restore();
  txt('nhanh', bx + 18, by + 28, { size: 22, w: 700, fill: '#9fd3ff', align: 'left', a, shadow: false });
  txt('chậm', bx + 18, by + bh - 24, { size: 22, w: 700, fill: CK, align: 'left', a, shadow: false });
  txt('KHÚC XẠ ÁNH SÁNG', x + 420, y + 56, { size: 24, w: 700, font: MONO, fill: C.ink3, align: 'left', ls: 3, a, shadow: false });
  mtext('$\\dfrac{\\sin i}{v_1} = \\dfrac{\\sin r}{v_2}$', x + 420 + 220, y + 136, { ms: 46, mc: C.ink, a });
  mtext('Ánh sáng cũng đi [[đường nhanh nhất]]', x + 420 + 225, y + 216, { size: 27, w: 600, color: C.ink2, hl: C.goldS, a });
  mtext('(nguyên lí Fermat)', x + 420 + 225, y + 258, { size: 25, w: 500, color: C.ink3, a });
  g.restore();
}

/* =====================================================================
   11. MÃ QR CUỐI VIDEO
   ===================================================================== */
const QR = window.QRDATA;
function drawOutro(t) {
  const T0 = OUT0, p = eOut(prog(t, T0, T0 + .7)); if (p <= 0) return;
  const x = 110, w = 860, y = 316 + (1 - p) * 140, h = 1324, a = p;
  ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(.94 + .06 * p, .94 + .06 * p); ctx.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  const kk = 'MÔ PHỎNG 3D · CÂU 20', kw = tw(kk, { size: 28, font: MONO, ls: 6 });
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.shadowColor = C.gold; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(W / 2 - kw / 2 - 26, y + 88, 7, 0, 7); ctx.fill(); ctx.restore();
  txt(kk, W / 2, y + 88, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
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
  const bp = 1 + .02 * Math.sin(t * 5), o = 26 * bp, LL = 70;
  ctx.save(); ctx.globalAlpha = a * q; ctx.strokeStyle = C.goldS; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = W / 2 + sx * (qs / 2 + o), cy = qy + qs / 2 + sy * (qs / 2 + o);
    ctx.beginPath(); ctx.moveTo(cx, cy - sy * LL); ctx.lineTo(cx, cy); ctx.lineTo(cx - sx * LL, cy); ctx.stroke();
  }
  ctx.restore();
  const b = prog(t, T0 + .7, T0 + 1.1);
  txt('nguyenhuunhan2009.github.io/Toanhoc/cau20', W / 2, y + 960, { size: 29, w: 400, font: MONO, fill: C.ink2, a: a * b, shadow: false });
  const feats = ['Kéo điểm rẽ M', 'Trải phẳng núi', 'Đua 3 shipper'], fw = feats.map(s => tw(s, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s, v) => s + v, 0) + gap * 2) / 2;
  feats.forEach((s, i) => {
    const c = prog(t, T0 + .9 + i * .15, T0 + 1.2 + i * .15);
    pill(s, fx + fw[i] / 2, y + 1040, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, T0 + 1.6, T0 + 2.0);
  chipM(W / 2, y + 1132, `Đáp án: $T_{\\min} \\approx ${cg('29{,}1')}$ giây (B)`, a * d, { size: 32, ms: 38, mc: C.ink, col: C.ink2, border: 'rgba(241,220,171,.55)' });
  const e = prog(t, CO.cmt, CO.cmt + .4), bob = 8 * Math.sin((t - CO.cmt) * 6);
  rich([['Bạn chọn đúng chưa? ', { fill: C.ink }], ['Bình luận', { gold: true, it: true, font: SERIF, w: 400, size: 54 }]], W / 2, y + 1222, { size: 44, w: 600, a: a * e });
  txt('↓', W / 2, y + 1272 + bob, { size: 40, w: 700, fill: C.goldS, a: a * e, shadow: false });
  ctx.restore();
  brand(W / 2 - 190, 218 - (1 - p) * 40, p, t, 1.05);
  txt('Mẹo: chụp màn hình để quét sau', W / 2, 1700, { size: 32, w: 400, fill: C.ink3, a: p * prog(t, T0 + 1.4, T0 + 1.8) });
}

/* =====================================================================
   12. GIỚI THIỆU WEB — màn hình THẬT của trang mô phỏng trong khung điện thoại
   Ảnh chụp bằng chup-web.js (web/*.jpg + web-data.js).
   ===================================================================== */
const WEB = window.WEB, WV = WEB.views, WIMG = {};
const SS = WEB.DSF;                                              // 1 px CSS của trang = SS px video → ảnh vẽ đúng 1:1
const PH = { sw: WEB.VW * SS, bar: 118, view: WEB.VIEW * SS, home: 34, bez: 17, y: 376 };
PH.sh = PH.bar + PH.view + PH.home; PH.w = PH.sw + 2 * PH.bez; PH.h = PH.sh + 2 * PH.bez; PH.x = (W - PH.w) / 2;
const WT = {
  sc0: [cW.mo + 1.2, cW.mo + 2.3],                               // cuộn đầu trang → khung 3D
  drag: [cW.keo + .05, cW.keo + 2.3],                            // kéo M: γ 80° → 29,6°
  tapP: cW.trai + .3, unr: [cW.trai + .45, cW.trai + 2.35],     // bấm "Trải phẳng", núi mở ra
  swap: cW.dua - .2, tapR: cW.dua + .35, race: [cW.dua + .5, cW.dua + 3.0],   // bấm "Đua 3 shipper"
  sc1: [cW.buoc - .1, cW.buoc + .75], tabs: [cW.buoc + 1.15, cW.buoc + 2.3],
  out: [OUT0 - .5, OUT0 + .1],
};
const flipAt = (arr, u) => { const n = arr.length - 1, i = clamp(Math.floor(u), 0, n); return [i, i < n ? clamp(u - i) : 0]; };
const uKeo = t => (WEB.keo.length - 1) * ease(prog(t, ...WT.drag));
function webScreen(t) {
  const Ls = [], add = (n, y, a = 1) => { if (a > .003) Ls.push([n, y ?? WEB.shots[n].top, a]); };
  const flip = (arr, u) => { const [i, f] = flipAt(arr, u); add(arr[i]); if (f > .003) add(arr[i + 1], undefined, f); };
  const scroll = (n, y0, y1, w) => add(n, lerp(y0, y1, ease(prog(t, w[0], w[1]))));
  if (t < WT.drag[0]) scroll('dau', 0, WV.V_STAGE, WT.sc0);
  else if (t < WT.tapP + .1) flip(WEB.keo, uKeo(t));
  else if (t < WT.swap) flip(WEB.trai, (WEB.trai.length - 1) * ease(prog(t, ...WT.unr)));
  else if (t < WT.race[0]) { add(last(WEB.trai)); add('dua_pre', undefined, prog(t, WT.swap, WT.swap + .3)); }
  else if (t < WT.sc1[0]) flip(WEB.dua, (WEB.dua.length - 1) * prog(t, ...WT.race));
  else if (t < WT.sc1[1]) scroll('cuon_buoc', WV.V_STAGE, WV.V_STEPS, WT.sc1);
  else {                                                         // chạm 2 thẻ: Casio, Bẫy
    const seq = [['cuon_buoc', WV.V_STEPS, -1e9, 0]];
    WEB.tabs.forEach((b, j) => seq.push([b.pre, undefined, WT.tabs[j] - .5, .22], [b.post, undefined, WT.tabs[j] + .06, .12]));
    let k = 0; while (k + 1 < seq.length && t >= seq[k + 1][2]) k++;
    const [n, y, t0, d] = seq[k];
    if (k > 0 && t < t0 + d) { add(seq[k - 1][0], seq[k - 1][1]); add(n, y, prog(t, t0, t0 + d)); } else add(n, y);
  }
  return Ls;
}
function drawPageImg(n, y, a, X0, Y0) {
  const s = WEB.shots[n], im = WIMG[n]; if (!im) return;
  const sy = clamp(Math.round((y - s.top) * SS), 0, im.height - 1), hh = Math.min(PH.view, im.height - sy);
  const g = ctx; g.save(); g.globalAlpha *= a; g.drawImage(im, 0, sy, im.width, hh, X0, Y0, PH.sw, hh); g.restore();
}
const thumbAt = (arr, u) => { const [i, f] = flipAt(arr, u), A = WEB.shots[arr[i]].finger, B = WEB.shots[arr[Math.min(i + 1, arr.length - 1)]].finger; return [lerp(A.x, B.x, f), lerp(A.y, B.y, f)]; };
const swipe = (w, x, up) => ({ t0: w[0] - .15, t1: w[0] - .02, t2: w[0] + .3, t3: w[0] + .5,
  at: t => { const p = eOut(prog(t, w[0], w[0] + .3)); return up ? [x, lerp(560, 250, p)] : [x, lerp(230, 540, p)]; } });
const tap = (t1, p) => ({ t0: t1 - .32, t1, t2: t1 + .16, t3: t1 + .36, at: () => [p.x, p.y], ripple: t1 });
const TOUCH = [
  swipe(WT.sc0, 300, true),
  { t0: WT.drag[0] - .38, t1: WT.drag[0] - .06, t2: WT.drag[1] + .1, t3: WT.drag[1] + .3, at: t => thumbAt(WEB.keo, uKeo(t)), ripple: WT.drag[0] - .06 },
  tap(WT.tapP, WEB.tapPhang),
  tap(WT.tapR, WEB.tapRace),
  swipe(WT.sc1, 300, true),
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
function statusBar(SX, SY, A) {                                  // thanh trạng thái + thanh địa chỉ trình duyệt
  const g = ctx, sw = PH.sw;
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, SY, sw, PH.bar);
  txt('9:41', SX + 66, SY + 33, { size: 25, w: 600, a: A, shadow: false });
  g.fillStyle = '#000'; rrect(SX + sw / 2 - 64, SY + 13, 128, 38, 19); g.fill();
  const rx = SX + sw - 64, by = SY + 39;
  g.fillStyle = C.ink; for (let i = 0; i < 4; i++) { rrect(rx - 100 + i * 9, by - 6 - i * 3.6, 6, 6 + i * 3.6, 1.5); g.fill(); }
  g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(rx - 45, by + 1, 4 + i * 5.5, -PI * .76, -PI * .24); g.stroke(); }
  g.lineWidth = 2; rrect(rx - 20, by - 17, 40, 18, 5); g.stroke(); rrect(rx - 17, by - 14, 30, 12, 3); g.fill(); rrect(rx + 22, by - 11, 3, 6, 1.5); g.fill();
  const ux = SX + 18, uy = SY + 62, uw = sw - 36, uh = 46;
  g.fillStyle = '#1e1d20'; rrect(ux, uy, uw, uh, 23); g.fill(); g.strokeStyle = 'rgba(236,232,224,.1)'; g.lineWidth = 1.5; g.stroke();
  const lx = ux + 30, ly = uy + uh / 2 + 3;
  g.strokeStyle = C.ink2; g.lineWidth = 2.4; g.beginPath(); g.arc(lx, ly - 6, 5.5, PI, 0); g.stroke();
  g.fillStyle = C.ink2; rrect(lx - 8, ly - 6, 16, 12, 2.5); g.fill();
  const dom = 'nguyenhuunhan2009.github.io', w1 = tw(dom, { size: 22, w: 500 });
  txt(dom, lx + 20, uy + uh / 2 + 1, { size: 22, w: 500, fill: C.ink, align: 'left', a: A, shadow: false });
  txt('/Toanhoc/cau20', lx + 20 + w1, uy + uh / 2 + 1, { size: 22, w: 400, fill: C.ink3, align: 'left', a: A, shadow: false });
}
const keoT = t => { const [i, f] = flipAt(WEB.keo, uKeo(t)); return WEB.shots[WEB.keo[f > .5 ? i + 1 : i]].T; };
const WCAP = [                                                   // chú thích dưới điện thoại, đổi theo lời dẫn
  [cW.mo + .35, 0, 'Mở ngay trên điện thoại · không cần cài'],
  [cW.keo - .15, 1, 'Kéo điểm rẽ M', t => 'T = ' + keoT(t), 'T = 00,00 s'],
  [cW.trai - .15, 2, 'Bấm “Trải phẳng”: núi mở thành quạt'],
  [cW.dua - .15, 3, 'Bấm “Đua 3 shipper”: ai về trước?'],
  [cW.buoc - .15, 4, 'Lời giải từng bước · Casio · Bẫy'],
];
function webCaption(t, A) {
  WCAP.forEach(([t0, n, s, live, ph], i) => {
    const t1 = i + 1 < WCAP.length ? WCAP[i + 1][0] : WT.out[0];
    const p = eOut(prog(t, t0, t0 + .35)), q = ease(prog(t, t1 - .12, t1 + .12)), a = A * p * (1 - q);
    if (a <= .01) return;
    const y = 1778 + (1 - p) * 28 - q * 16, size = 34;
    const sw0 = tw(s, { size, w: 600 }), bw = n ? 46 : 0, gap = n ? 16 : 0, lw = live ? tw(ph, { size: 30, w: 600, font: MONO }) + 34 : 0;
    const pw = sw0 + bw + gap + lw + 60, x0 = W / 2 - pw / 2;
    const g = ctx; g.save(); g.globalAlpha = a;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    rrect(x0, y - 38, pw, 76, 38); g.fillStyle = 'rgba(14,13,15,.88)'; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 2; g.strokeStyle = 'rgba(241,220,171,.5)'; g.stroke();
    if (n) { const bx = x0 + 30 + bw / 2, gr = g.createLinearGradient(bx - 23, 0, bx + 23, 0); V.G_GOLD.forEach(([pp, c]) => gr.addColorStop(pp, c)); g.fillStyle = gr; g.beginPath(); g.arc(bx, y, 23, 0, 7); g.fill(); }
    g.restore();
    if (n) txt(String(n), x0 + 30 + bw / 2, y + 1, { size: 26, w: 800, fill: '#141210', a, shadow: false });
    txt(s, x0 + 30 + bw + gap, y + 1, { size, w: 600, fill: C.ink, align: 'left', a, shadow: false });
    if (live) {
      const lx = x0 + 30 + bw + gap + sw0 + 17;
      g.save(); g.globalAlpha = a * .5; g.fillStyle = C.gold; g.fillRect(lx, y - 17, 2, 34); g.restore();
      txt(live(t), lx + 17, y + 1, { size: 30, w: 600, font: MONO, fill: C.goldS, align: 'left', a, shadow: false });
    }
  });
}
function drawWeb(t) {
  const pin = eOut(prog(t, P_WEB, P_WEB + .8)), pout = ease(prog(t, ...WT.out));
  const A = pin * (1 - pout); if (A <= .002) return;
  const dy = (1 - pin) * 300 - pout * 170, sc = lerp(.86, 1, pin) * lerp(1, .9, pout), rot = (1 - pin) * -.06;
  const g = ctx, { w, h, bez, sw, sh, bar } = PH;
  g.save(); g.globalAlpha = A;
  g.translate(PH.x + w / 2, PH.y + h / 2 + dy); g.rotate(rot); g.scale(sc, sc); g.translate(-w / 2, -h / 2);
  const halo = g.createRadialGradient(w / 2, h * .45, 40, w / 2, h * .45, h * .75);
  halo.addColorStop(0, 'rgba(214,185,124,.15)'); halo.addColorStop(1, 'rgba(214,185,124,0)');
  g.fillStyle = halo; g.fillRect(-w * .7, -h * .3, w * 2.4, h * 1.6);
  g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 70; g.shadowOffsetY = 30;
  const body = g.createLinearGradient(0, 0, w, h); body.addColorStop(0, '#2c2a27'); body.addColorStop(.5, '#121112'); body.addColorStop(1, '#1f1d1b');
  rrect(0, 0, w, h, 88); g.fillStyle = body; g.fill(); g.restore();
  const rimG = g.createLinearGradient(0, 0, w, h); rimG.addColorStop(0, 'rgba(241,220,171,.6)'); rimG.addColorStop(.45, 'rgba(255,255,255,.12)'); rimG.addColorStop(1, 'rgba(214,185,124,.5)');
  g.lineWidth = 3; rrect(1.5, 1.5, w - 3, h - 3, 87); g.strokeStyle = rimG; g.stroke();
  g.fillStyle = '#2e2b28'; for (const [x, y, hh] of [[-4, 250, 66], [-4, 336, 104], [-4, 456, 104], [w - 1, 352, 150]]) { rrect(x, y, 5, hh, 2.5); g.fill(); }
  const SX = bez, SY = bez;
  g.save(); rrect(SX, SY, sw, sh, 70); g.clip();
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, SY, sw, sh);
  const X0 = SX, Y0 = SY + bar;
  g.save(); g.beginPath(); g.rect(X0, Y0, sw, PH.view); g.clip();
  for (const [n, y, a] of webScreen(t)) drawPageImg(n, y, a, X0, Y0);
  drawTouch(t, X0, Y0);
  g.restore();
  statusBar(SX, SY, A);
  g.fillStyle = '#0a0a0b'; g.fillRect(SX, Y0 + PH.view, sw, PH.home);
  g.fillStyle = 'rgba(236,232,224,.55)'; rrect(SX + sw / 2 - 70, SY + sh - 15, 140, 6, 3); g.fill();
  const gl = g.createLinearGradient(SX, SY, SX + sw, SY + sh * .6); gl.addColorStop(0, 'rgba(255,255,255,.07)'); gl.addColorStop(.35, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(SX, SY, sw, sh);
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

/* =====================================================================
   13. TIÊU ĐỀ, KHUNG CHUNG, KHUNG HÌNH
   ===================================================================== */
function header(t) {
  const out = ease(prog(t, c1.s - .4, c1.s + .05)), ia = clamp(prog(t, .2, .65)) * (1 - out);
  if (ia > .01) {                                                 // thẻ mở đầu "Lời giải"
    const dy = (1 - eOut(prog(t, .2, .8))) * 40 - out * 40;
    txt('CÂU 20 · TOÁN THỰC TẾ', W / 2, 238 + dy, { size: 30, w: 600, font: MONO, fill: C.gold, ls: 8, a: ia });
    txt('Lời giải', W / 2, 348 + dy, { size: 128, w: 400, it: true, font: SERIF, gold: true, a: ia, blur: 30 });
    rich([['Núi cát  ', { fill: C.ink2 }], ['h = 40 · R = 30 · SB = 25', { fill: C.sand, font: MONO, w: 600 }]], W / 2, 462 + dy, { size: 34, w: 500, a: ia * prog(t, .45, .9) });
  }
  for (const s of TL.scenes) {
    const t0 = s.id === 'dl' ? c1.s - .1 : s.t0;
    const [a, dy] = appear(t, t0, s.t1 + .02, .55);
    if (a <= .01) continue;
    const kc = s.id === 'bay' ? C.coral : s.id === 'kq' ? C.ok : s.id === 'snell' ? C.goldS : C.gold;
    const kk = s.kicker.startsWith('BƯỚC') ? s.kicker + ' / 5' : s.kicker;
    txt(kk, W / 2, 228 + dy, { size: 30, w: 600, font: MONO, fill: kc, ls: 8, a });
    mtext(s.title.replace('γ', '$\\gamma$'), W / 2, 300 + dy, { size: 66, w: 700, ms: 70, color: C.ink, mc: C.ink, a, shadow: 'rgba(0,0,0,.75)', blur: 18 });
  }
}
function frameDeco(t) {
  const g = ctx;
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const tg = g.createLinearGradient(0, 0, 0, 420); tg.addColorStop(0, 'rgba(8,7,10,.6)'); tg.addColorStop(1, 'rgba(8,7,10,0)');
  g.fillStyle = tg; g.fillRect(0, 0, W, 420);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T_END), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  brand(56, 92, ba, t, .9);
  txt('CÂU 20 · LỜI GIẢI', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
  V.credit(prog(t, .3, .8));
}
// lớp phủ 3D cần nền tối dưới thẻ công thức (mặt đất sáng) — dải tối nhẹ ở nửa dưới khi có thẻ
function bottomShade(t) {
  const a = (1 - xf(t, P_DH)) * prog(t, c1.l - .2, c1.l + .4) + xf(t, P_KQ) * (1 - xf(t, P_CA)) + xf(t, P_SN) * (1 - xf(t, P_WEB));
  if (a <= .01) return;
  const g = ctx, gr = g.createLinearGradient(0, 960, 0, H); gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.35, 'rgba(8,7,10,.38)'); gr.addColorStop(1, 'rgba(8,7,10,.7)');
  g.save(); g.globalAlpha = clamp(a); g.fillStyle = gr; g.fillRect(0, 960, W, H - 960); g.restore();
}
function a3D(t) {
  if (t < P_DH + .8) return 1 - xf(t, P_DH);
  if (t < P_CA + .8) return xf(t, P_KQ) * (1 - xf(t, P_CA));
  if (t < P_WEB + .8) return xf(t, P_SN) * (1 - xf(t, P_WEB));
  return 0;
}
const LAYERS = [
  // [đang bật?, t → [độ đậm, dịch dọc], hàm vẽ] — cảnh 2D đẩy nhẹ + hòa tan; lớp gắn với ảnh 3D thì chỉ hòa tan
  [t => t < P_DH + .5, t => [1 - xf(t, P_DH), 0], drawBlockA],
  [t => t >= P_DH - .5 && t < P_KQ + .5, t => [xf(t, P_DH) * (1 - xf(t, P_KQ)), 90 * (1 - xf(t, P_DH)) - 90 * xf(t, P_KQ)], drawDH],
  [t => t >= P_KQ - .5 && t < P_CA + .5, t => [xf(t, P_KQ) * (1 - xf(t, P_CA)), 0], drawKQ],
  [t => t >= P_CA - .5 && t < P_BAY + .5, t => [xf(t, P_CA) * (1 - xf(t, P_BAY)), 90 * (1 - xf(t, P_CA)) - 90 * xf(t, P_BAY)], drawCasio],
  [t => t >= P_BAY - .5 && t < P_SN + .5, t => [xf(t, P_BAY) * (1 - xf(t, P_SN)), 90 * (1 - xf(t, P_BAY)) - 90 * xf(t, P_SN)], drawBay],
  [t => t >= P_SN - .5 && t < P_WEB + .5, t => [xf(t, P_SN) * (1 - xf(t, P_WEB - .25, .4)), 0], drawSnell],
  [t => t >= P_WEB - .05 && t < OUT0 + .6, () => [1, 0], drawWeb],
  [t => t >= OUT0 - .05, () => [1, 0], drawOutro],
];
const SHAKES = [[ST.b246, 14], [ST.b306, 14], [ST.b312, 16]];
const PLATE = document.createElement('canvas'); PLATE.width = W; PLATE.height = H;
let PRE = false;
function render(t) {
  const g = main; use(main);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.drawImage(PLATE, 0, 0);
  setCamera(t);
  const A3 = a3D(t), [sx, sy] = shakeOf(t, SHAKES);
  if (A3 > .002 && !PRE) {
    updateWorld(t);
    renderer.render(scene, camera);
    const bl = 1 - A3;                                            // mờ dần khi chuyển sang nền mờ
    g.save(); g.globalAlpha = A3;
    if (bl > .02) { g.filter = `blur(${(14 * bl).toFixed(1)}px) brightness(${(1 - .5 * bl).toFixed(3)})`; g.drawImage(glc, -30 * bl, -50 * bl, W + 60 * bl, H + 100 * bl); }
    else g.drawImage(glc, 0, 0);
    g.restore(); g.filter = 'none';
  }
  bottomShade(t);
  for (const [on, ad, fn] of LAYERS) {
    if (!on(t)) continue;
    const [la, dy] = ad(t); if (la <= .002) continue;
    layx.setTransform(1, 0, 0, 1, 0, 0); layx.globalAlpha = 1; layx.clearRect(0, 0, W, H);
    use(layx); fn(t); use(main);
    g.save(); g.globalAlpha = clamp(la); g.drawImage(lay, sx, sy + dy); g.restore();
  }
  use(main);
  header(t);
  frameDeco(t);
  flash(t, U1 - .05, .35, '#fff4d6', .14);
  flash(t, c6.T, .25, '#fff4d6', .22);
  flash(t, OUT0, .25, '#fff4d6', .18);
  const fi = 1 - prog(t, 0, .45); if (fi > 0) { g.fillStyle = `rgba(0,0,0,${fi})`; g.fillRect(0, 0, W, H); }
  const fo = prog(t, T_END - .35, T_END); if (fo > 0) { g.fillStyle = `rgba(0,0,0,${.85 * fo})`; g.fillRect(0, 0, W, H); }
}
function makePlate() {                                            // nền mờ cho các cảnh 2D: núi cát giữa rừng lúc hoàng hôn
  const keep = Object.values(LN).map(l => [l.obj, l.obj.visible]); keep.forEach(([o]) => { o.visible = false; });
  const vis = [ship.root, flag, bRing, mRing, puffs.pts].map(o => [o, o.visible]); vis.forEach(([o]) => { o.visible = false; });
  WD.setUnroll(0); WD.setFlatFade(0); renderer.toneMappingExposure = 1; WD.motes.update(0, 0, 20, 0, 110);
  setCam(CAM_PLATE); FOREST.update(0, camera, 0); renderer.render(scene, camera);
  const p = PLATE.getContext('2d');
  p.fillStyle = '#000'; p.fillRect(0, 0, W, H);
  p.filter = 'blur(14px) brightness(.5) saturate(.9)'; p.drawImage(glc, -40, -60, W + 80, H + 120); p.filter = 'none';
  keep.forEach(([o, v]) => { o.visible = v; }); vis.forEach(([o, v]) => { o.visible = v; });
}

/* ---------- âm thanh ---------- */
{
  ev(.05, 'open', { d: 1.3 }); ev(c1.s - .1, 'title');
  ev(c1.s + .2, 'draw', { d: .7 }); ev(c1.s + .7, 'draw', { d: .6 }); ev(c1.s + .95, 'pop', { n: 1 }); ev(c1.s + 1.35, 'pop', { n: 2 });
  ev(c1.l, 'draw', { d: .7 }); ev(c1.l + .1, 'card'); ev(c1.l + .25, 'tick'); ev(c1.l + 1.9, 'row'); ev(c1.l + 2.45, 'ding', { f: 1318.51 });
  ev(c1.b, 'draw', { d: .7 }); ev(c1.b + .2, 'row'); ev(c1.b + .35, 'pop', { n: 3 }); ev(c1.b + .75, 'tick'); ev(c1.b + 1.25, 'pop', { n: 1 });
  ev(c1.c + .1, 'draw', { d: .6 }); ev(c1.c + .35, 'pop', { n: 2 });
  ev(P_TR, 'title'); ev(c2.cut + .25, 'rip'); ev(U0, 'morph', { d: U1 - U0 }); ev(U0 + .2, 'whoosh', { d: U1 - U0 }); ev(U1, 'flash');
  ev(c2.quat + .15, 'draw', { d: 1.3 }); ev(c2.quat + .2, 'card'); ev(c2.quat + .25, 'pop', { n: 1 }); ev(c2.quat + .75, 'pop', { n: 2 });
  ev(c2.quat + 2.2, 'sweep', { d: 1.3 }); ev(c2.quat + 2.3, 'row'); ev(c2.quat + 3.05, 'ding', { f: 1567.98 });
  ev(c2.asc + .1, 'draw', { d: .7 }); ev(c2.asc + .2, 'row'); ev(c2.asc + .6, 'sweep', { d: .8 }); ev(c2.asc + 1.2, 'pop', { n: 3 });
  ev(c2.thang + .2, 'draw', { d: .7 }); ev(c2.thang + .25, 'row'); ev(c2.thang + .6, 'draw', { d: .8 }); ev(c2.thang + 1.0, 'pop', { n: 4 });
  ev(P_AN, 'title'); ev(c3.g, 'draw', { d: .5 }); ev(c3.g + .2, 'card'); ev(c3.g + .6, 'pop', { n: 2 }); ev(c3.g + 1.1, 'slide', { d: 2.2 });
  ev(c3.walk + .1, 'draw', { d: 1.0 }); ev(c3.walk + .3, 'row'); ev(c3.walk + .9, 'pop', { n: 1 });
  ev(c3.climb + .1, 'draw', { d: .7 }); ev(c3.climb + .3, 'row'); ev(c3.climb + .7, 'pop', { n: 3 }); ev(c3.climb + 2.7, 'row'); ev(c3.climb + 2.9, 'ding', { f: 1318.51 });
  ev(P_HAM, 'title'); ev(R0, 'morph', { d: R1 - R0 }); ev(c4.T + .1, 'card'); ev(c4.Tf + .1, 'row'); ev(c4.Tf + .35, 'ding', { f: 1567.98 });
  ev(c4.Tf + 1.0, 'card'); ev(GS.s0, 'sweep', { d: GS.s1 - GS.s0 }); ev(c4.ends + .1, 'pop', { n: 2 }); ev(GS.e1, 'slide', { d: .6 }); ev(GS.e1 + .2, 'pop', { n: 1 });
  ev(GS.d0, 'slide', { d: 1.1 }); ev(GS.d0 + .75, 'hmm'); ev(GS.d0 + .8, 'shimmer');
  ev(P_DH - .1, 'whoosh', { d: .6 }); ev(c5.d + .1, 'card'); ev(c5.eq + .05, 'row'); ev(c5.eq + 1.3, 'row'); ev(c5.eq + 2.5, 'row');
  ev(c5.nghiem + .1, 'row'); ev(c5.nghiem + .3, 'ding', { f: 1318.51 }); ev(c5.nghiem + 1.9, 'pop', { n: 2 });
  ev(c5.bbt, 'draw', { d: .6 }); ev(c5.bbt + .35, 'tick'); ev(c5.bbt + .65, 'tick'); ev(c5.bbt + .95, 'sweep', { d: .8 }); ev(c5.bbt + 1.9, 'pop', { n: 4 }); ev(c5.bbt + 3.0, 'pop', { n: 1 });
  ev(P_KQ - .1, 'whoosh', { d: .7 }); ev(KQ.w0, 'riser', { d: .3 });
  ev(c6.walk + .3, 'pop', { n: 1 }); ev(KQ.c0, 'tick'); ev(c6.climb + .3, 'pop', { n: 2 }); ev(c6.T, 'fanfare'); ev(c6.B, 'pop', { n: 4 }); ev(c6.B + .05, 'chime');
  ev(P_CA - .1, 'whoosh', { d: .6 }); KEYS.forEach(([t]) => ev(t, 'key'));
  ev(c7.tbl + 1.0, 'row'); ev(c7.min + .05, 'scroll', { d: .8 }); ev(c7.min + .95, 'ding', { f: 1567.98 });
  ev(P_BAY - .1, 'whoosh', { d: .6 }); ev(c8.b0, 'card'); ev(c8.b1, 'card'); ev(ST.b246, 'stamp'); ev(c8.b2, 'card'); ev(ST.b306, 'stamp'); ev(c8.b3, 'card'); ev(ST.b312, 'stamp');
  ev(P_SN - .1, 'whoosh', { d: .7 }); ev(c9.wow, 'title'); ev(c9.cos + .1, 'draw', { d: .6 }); ev(c9.cos + .25, 'card'); ev(c9.cos + .6, 'sweep', { d: .7 });
  ev(c9.cos + 2.3, 'row'); ev(c9.cos + 2.5, 'ding', { f: 1567.98 }); ev(c9.anh, 'card'); ev(c9.anh + .2, 'shimmer'); ev(SN.d0, 'slide', { d: SN.d1 - SN.d0 }); ev(SN.d1, 'slide', { d: SN.d2 - SN.d1 });
  ev(P_WEB - .1, 'whoosh', { d: .8 }); ev(cW.mo, 'title');
  for (const w of [WT.sc0, WT.sc1]) ev(w[0], 'card');
  ev(WT.drag[0] - .06, 'key'); ev(WT.drag[0], 'slide', { d: WT.drag[1] - WT.drag[0] });
  ev(WT.tapP, 'key'); ev(WT.unr[0], 'morph', { d: WT.unr[1] - WT.unr[0] });
  ev(WT.tapR, 'key'); ev(WT.race[0], 'sweep', { d: WT.race[1] - WT.race[0] }); ev(WT.race[1] - .2, 'ding', { f: 1567.98 });
  WT.tabs.forEach(t => { ev(t, 'key'); ev(t + .06, 'pop', { n: 2 }); });
  ev(OUT0 - .55, 'riser', { d: .55 }); ev(OUT0, 'chime'); ev(OUT0 + .95, 'scan', { d: 1.25 }); ev(OUT0 + 2.25, 'beep'); ev(CO.cmt, 'pop', { n: 3 });
}

window.render = render;
window.EV = EV;
window.INFO = { T_END, FPS: 30, frames: Math.round(T_END * 30), OUT0, url: QR.url, T_MIN, G0, T_LEO, T_VONG, T_MAX };
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Lời giải núi cát Nhân ữ ↓ ✓ “”'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân Lời giải Bình luận'), document.fonts.load('italic 700 40px "Playfair Display"', 'a'));
  for (const w of ['400', '500', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'CÂU 20 fx-580VN X 29,1 ≈'));
  await Promise.all(loads);
  await loadWeb();
  // lượt "khô" để gom mọi công thức cần dựng, rồi dựng MathJax một lần
  PRE = true;
  for (let i = 0; i <= 4; i++) { for (let t = 0; t <= T_END; t += .1) render(t); for (let t = SN.d0; t <= P_WEB + .5; t += 1 / 30) render(t); if (!V.MATH_PENDING.length) break; await V.buildMath(); }
  PRE = false;
  makePlate();
  render(0); render(U1 + .5); render(P_KQ + 1); render(0);
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
