/* =====================================================================
   CÂU 20 · SHIPPER LEO NÚI CÁT — ĐOẠN MỞ ĐẦU VIDEO 9:16
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt).
   Lớp 3D (Three.js, ../nui-cat-3d.js — dùng chung với trang mô phỏng): núi cát giữa rừng lúc hoàng hôn, đàn chim, ba shipper.
   Lớp 2D (canvas, ve2d.js): tiêu đề, đồng hồ bấm giờ, nhãn, ba lựa chọn, thẻ mã QR.
   Mạch: leo luôn hay đi vòng? → đua: 31,2 s và 31,3 s (gần như hòa) → đường vàng về trước cả hai
         → rẽ ở đâu, hết mấy giây? → 24,6 / 29,1 / 30,6 → QUÉT MÃ QR → (vào lời giải).
   Mốc lời dẫn lấy từ timeline-mo-dau.js (do kichban.py sinh ra).
   ===================================================================== */
import * as THREE from 'three';
import { createWorld, addForest, makeShipper, dev3, segRT, arcRT, P_B, P_M, GA, G0, NUI, ALPHA0, fatLine, cumLen, alongPts, headPts, camSph, timeOf } from '../nui-cat-3d.js';
import * as V from './ve2d.js';
const { W, H, PI, C, FONT, SERIF, MONO, clamp, lerp, prog, ease, eOut, eBack, eSine, hash, fmt, txt, tw, rich, rrect, glassCard, pill, appear, dot, stampTxt, flash, shakeOf, sparkle, brand, credit, drawQR, hexA } = V;

const TL = window.TL_MD, SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const CU = { ...SC.hook.cues, ...SC.dua.cues, ...SC.vang.cues, ...SC.chon.cues };
const OUT0 = TL.outro.t0, T_END = TL.end, NEXT = TL.outro.cues.next;
const QR = window.QRDATA;

/* =====================================================================
   1. TOÁN + LỊCH CHẠY
   Ba đường (γ = ∠MSB trên hình quạt):  leo luôn γ = 3π/5 (M ≡ A) · đi vòng γ = 0 (M ≡ C) · đường vàng γ = γ₀.
   Cuộc đua được tua nhanh rồi quay chậm ở vạch đích: tốc độ tua là hàm của thời gian đua τ,
   t(τ) = ∫ dτ / tốc(τ) (bảng tra), nên vị trí từng người chạy là hàm của t — khung nào cũng dựng lại được.
   ===================================================================== */
const S0 = Math.sin(ALPHA0);
const ringP = (th, rad, y) => new THREE.Vector3(-rad * Math.cos(th / S0), y, rad * Math.sin(th / S0));
function route(g) {
  const tm = timeOf(g), hasW = g < GA - 1e-6;
  const wRT = hasW ? arcRT(NUI.L, GA, g, 180) : null, cRT = segRT(P_M(g), P_B, 140);
  const wLine = hasW ? wRT.map(([, th]) => ringP(th, NUI.R + .2, .3)) : null;
  const cLine = cRT.map(([r, th]) => dev3(r, th, 0, .32));
  const wRun = hasW ? wRT.map(([, th]) => ringP(th, NUI.R + 1.5, 0)) : null;
  const cRun = cRT.map(([r, th]) => dev3(r, th, 0, .5));
  return { g, ...tm, wLine, cLine, wRun, cRun, cwL: hasW ? cumLen(wLine) : null, ccL: cumLen(cLine), cwR: hasW ? cumLen(wRun) : null, ccR: cumLen(cRun) };
}
const RT = { leo: route(GA), vong: route(0), vang: route(G0) };
const last = a => a[a.length - 1];

function makeWarp(knots, tauMax = 45, d = .004) {
  const rate = tau => {
    for (let i = 0; i < knots.length - 1; i++) {
      const [a, ra] = knots[i], [b, rb] = knots[i + 1];
      if (tau <= b) { const u = clamp((tau - a) / (b - a)); return lerp(ra, rb, u * u * (3 - 2 * u)); }
    }
    return last(knots)[1];
  };
  const N = Math.ceil(tauMax / d), ts = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) ts[i] = ts[i - 1] + d / rate((i - .5) * d);
  return {
    rate,
    tOf: tau => { const x = clamp(tau / d, 0, N - 1e-9), i = Math.floor(x); return lerp(ts[i], ts[i + 1], x - i); },
    tauOf: tv => { if (tv <= 0) return 0; if (tv >= ts[N]) return tauMax; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= tv) lo = m; else hi = m; } return (lo + (tv - ts[lo]) / (ts[hi] - ts[lo])) * d; }
  };
}
// cuộc đua 1: tua ×12,5 rồi quay chậm ×0,42 ở vạch đích (chênh 0,13 s thành ~0,3 s trên hình)
const WARP1 = makeWarp([[0, 2.4], [1.5, 12.5], [28.2, 12.5], [31.0, .42], [45, .42]]);
// cuộc đua 2: đường vàng chạy cùng hai "bóng mờ" của cuộc đua 1
const WARP2 = makeWarp([[0, 3], [1.4, 12], [26.8, 12], [29.0, 2.6], [45, 2.6]]);
const R1 = CU.go + .12, R2 = CU.but + .39;
const ARR = {                                                  // thời điểm về đích (giây video)
  leo1: R1 + WARP1.tOf(RT.leo.T), vong1: R1 + WARP1.tOf(RT.vong.T),
  vang: R2 + WARP2.tOf(RT.vang.T), leo2: R2 + WARP2.tOf(RT.leo.T), vong2: R2 + WARP2.tOf(RT.vong.T)
};
const SLOW1 = R1 + WARP1.tOf(28.6);                            // bắt đầu quay chậm
const OPT = [CU.abc, CU.abc + 1.1, CU.abc + 2.2];             // "hai tư phẩy sáu," · "hai chín phẩy một," · "hay ba mươi phẩy sáu?"
const LEO_W = CU.q + 2.0, VONG_W = CU.q + 2.62;               // lúc lời dẫn nói "leo luôn" / "đi vòng"

// trạng thái người chạy trên đường rt ở thời gian đua τ
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function stateAt(rt, tau) {
  const st = { phase: 'stand', f: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), speed: 0 };
  let pts, cum, f;
  if (tau <= 0) { st.phase = 'stand'; pts = rt.wRun || rt.cRun; cum = rt.cwR || rt.ccR; f = 0; }
  else if (tau < rt.t1) { st.phase = 'walk'; pts = rt.wRun; cum = rt.cwR; f = tau / rt.t1; st.speed = NUI.v1; }
  else if (tau < rt.T) { st.phase = 'climb'; pts = rt.cRun; cum = rt.ccR; f = (tau - rt.t1) / rt.t2; st.speed = NUI.v2; }
  else { st.phase = 'done'; pts = rt.cRun; cum = rt.ccR; f = 1; }
  st.f = f;
  const tot = last(cum);
  alongPts(pts, cum, f * tot, st.pos);
  alongPts(pts, cum, clamp(f + .01) * tot, _a); alongPts(pts, cum, clamp(f - .01) * tot, _b);
  st.dir.subVectors(_a, _b).setY(0); if (st.dir.lengthSq() < 1e-8) st.dir.set(1, 0, 0); st.dir.normalize();
  return st;
}
// vệt đã đi (đường vẽ sát mặt núi / mặt đất)
function trailAt(rt, tau) {
  if (tau <= 0) return [];
  if (tau < rt.t1) return headPts(rt.wLine, rt.cwL, tau / rt.t1 * last(rt.cwL));
  const c = headPts(rt.cLine, rt.ccL, clamp((tau - rt.t1) / rt.t2) * last(rt.ccL));
  return rt.wLine ? rt.wLine.concat(c) : c;
}
const fullPath = rt => (rt.wLine ? rt.wLine.concat(rt.cLine) : rt.cLine);

/* =====================================================================
   2. SỰ KIỆN ÂM THANH (sfx.py đọc từ events.json)
   ===================================================================== */
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });
ev(0, 'open'); ev(.25, 'whoosh', { d: 2.8 }); ev(.4, 'title');
ev(1.45, 'pop', { n: 1 }); ev(1.75, 'pop', { n: 2 }); ev(LEO_W, 'draw', { d: .6 }); ev(VONG_W, 'draw', { d: .6 });
ev(SC.dua.t0, 'whoosh', { d: .5 }); ev(R1, 'whistle'); ev(R1 + .05, 'ff', { d: SLOW1 - R1 - .05 }); ev(SLOW1, 'slow');
for (let t = SLOW1 + .35; t < ARR.vong1 - .1; t += .62) ev(t, 'heart');
ev(CU.v + .05, 'pop', { n: 1 }); ev(CU.v + 1.35, 'pop', { n: 2 });
ev(ARR.leo1, 'finish', { f: 1 }); ev(ARR.vong1, 'finish', { f: .84 });
ev(CU.r1, 'ding', { f: 1 }); ev(CU.r2, 'ding', { f: .89 }); ev(CU.hoa, 'stamp');
ev(CU.but, 'rewind'); ev(R2, 'whistle'); ev(R2 + .05, 'ff', { d: ARR.vang - R2 - .45 });
ev(ARR.vang, 'fanfare'); ev(ARR.leo2, 'finish', { f: .7 }); ev(ARR.vong2, 'finish', { f: .62 });
ev(CU.q2, 'hmm'); ev(CU.q2 + .1, 'pop', { n: 3 });
ev(SC.chon.t0, 'whoosh', { d: .5 }); OPT.forEach((t, i) => ev(t, 'pop', { n: i + 1 })); ev(CU.abc + .2, 'clock', { d: OUT0 - CU.abc - .4 });
ev(OUT0, 'whoosh', { d: .8 }); ev(OUT0 + .3, 'card'); ev(OUT0 + 1.0, 'scan'); ev(NEXT, 'chime');

/* =====================================================================
   3. CẢNH 3D
   ===================================================================== */
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// núi cát giữa bãi trống trong rừng (giống trang mô phỏng): bỏ đống cát xa, đồi chân trời phủ rừng, vùng bóng đổ rộng cho bóng cây
const WD = createWorld(renderer, { shadow: 4096, shadowSize: 130, puffSize: 4500, sun: [-.72, .5, .48], sunI: 2.7, hemiI: 1.35, fillI: 1.0,
  piles: [], hillColor: 0x3e4a46, groundLight: 0x5d5a3a });
const scene = WD.scene;
// rừng cây và đàn chim; cây chắn tầm nhìn tới núi tự tan (tính theo đường máy quay quanh t, không nhớ khung trước)
const FOREST = addForest(WD, { hi: true, shadow: true, motion: true });
const camera = new THREE.PerspectiveCamera(30, W / H, .5, 6000);
const LMs = [];
const reg = l => { l.mats.forEach(m => { m.resolution.set(W, H); LMs.push(m); }); scene.add(l.obj); return l; };

// ba shipper: cam (leo luôn), tím (đi vòng), vàng (nhân vật chính, đường tối ưu)
const COL = { leo: 0xff5d45, vong: 0x45b0ff, vang: 0xffc44d }, CSS = { leo: C.coral, vong: C.ice, vang: C.goldS };
const RUN = {};
for (const k of ['leo', 'vong', 'vang']) {
  const sh = makeShipper({ jacket: k === 'leo' ? 0xff6f5c : k === 'vong' ? 0x4f9be0 : 0xf0a33a, ring: COL[k] });
  scene.add(sh.root);
  RUN[k] = { k, sh, rt: RT[k], trail: reg(fatLine(COL[k], k === 'vang' ? 7.5 : 6, { glow: 3.2 })), prev: reg(fatLine(COL[k], 4.5, { dash: [1.8, 1.2], opacity: .95 })), puffs: WD.makePuffs(30) };
}
// cờ ở B (cắm cao hơn B một chút để người tới B không che cờ)
const flag = new THREE.Group(); scene.add(flag);
const FB = dev3(NUI.d - 1.6, 0, 0, 0);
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
// vòng sáng quanh B (nằm trên mặt nón)
const B3 = dev3(NUI.d, 0, 0, 0), NB = new THREE.Vector3(-Math.cos(ALPHA0), Math.sin(ALPHA0), 0);
const bRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 48), new THREE.MeshBasicMaterial({ color: 0xff7a68, transparent: true, opacity: .8, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
bRing.position.copy(B3).addScaledVector(NB, .25); bRing.lookAt(_a.copy(bRing.position).add(NB)); bRing.renderOrder = 8; scene.add(bRing);
const mRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 48), new THREE.MeshBasicMaterial({ color: 0xf1dcab, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
mRing.rotation.x = -PI / 2; mRing.renderOrder = 8; scene.add(mRing);
const M3 = ringP(G0, NUI.R, 0); mRing.position.set(M3.x, .15, M3.z);

/* ---------- máy quay: đường cong Hermite qua các mốc [t, tx, ty, tz, phương vị, độ ngẩng, khoảng cách] ---------- */
const CAMK = [
  [0.0, 24, 15, 2, .98, .05, 70, 40],
  [1.2, 18, 16, 2, .72, .09, 112, 35],
  [3.3, 0, 21.5, 0, .05, .17, 236, 30],
  [5.4, 0, 21.5, 0, -.03, .19, 238, 30],
  [7.4, -8, 21, 0, -.2, .16, 158, 30],
  [10.6, -7, 21, 0, -.24, .17, 163, 30],
  [12.95, 0, 21.5, 0, .06, .18, 236, 30],
  [15.0, 0, 21.5, 0, -.04, .2, 236, 30],
  [16.3, -9, 18, 5, -.22, .17, 185, 30],
  [17.6, -12, 13, 8, -.3, .16, 165, 30],
  [19.0, 0, 21.5, 0, -.25, .22, 236, 30],
  [23.0, 0, 21.5, 0, -.55, .25, 232, 30],
  [29.6, 0, 21.5, 0, -1.05, .27, 228, 30]
];
// vị trí máy quay ở giây s (cho rừng biết cây nào sắp / vừa chắn tầm nhìn)
function camPosAt(s) {
  const [tx, ty, tz, az, el, d] = camAt(s);
  return [tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az), 0];
}
function camAt(t) {
  const K = CAMK, n = K.length;
  if (t <= K[0][0]) return K[0].slice(1);
  if (t >= K[n - 1][0]) return K[n - 1].slice(1);
  let i = 0; while (K[i + 1][0] < t) i++;
  const t0 = K[i][0], t1 = K[i + 1][0], h = t1 - t0, u = (t - t0) / h;
  const h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
  const out = [];
  for (let j = 1; j < K[0].length; j++) {
    const m = k => (k <= 0 || k >= n - 1) ? 0 : (K[k + 1][j] - K[k - 1][j]) / (K[k + 1][0] - K[k - 1][0]);
    out.push(h00 * K[i][j] + h10 * h * m(i) + h01 * K[i + 1][j] + h11 * h * m(i + 1));
  }
  return out;
}

/* ---------- ai đang chạy, ở cuộc đua nào ---------- */
function raceTau(k, t) {
  if (t < SC.vang.t0 - .02 || k === 'vang') {
    if (k === 'vang') return t < R2 ? 0 : WARP2.tauOf(t - R2);
    return t < R1 ? 0 : WARP1.tauOf(t - R1);
  }
  return t < R2 ? 0 : WARP2.tauOf(t - R2);
}
function runnerVis(k, t) {                                     // [độ đậm nhân vật, độ đậm vệt]
  const hook = 1 - prog(t, CU.go - .05, CU.go + .25);
  const rew = xfade(t, CU.but - .1, .5);                       // tua lại: hai người chạy đầu thành bóng mờ
  const gone = 1 - prog(t, SC.chon.t0 + .1, SC.chon.t0 + .8);
  if (k === 'vang') return t < CU.go + .3 ? [hook, 0] : [prog(t, CU.but, CU.but + .35), 1];
  const on = prog(t, CU.go - .05, CU.go + .3);
  return [on * lerp(1, .42, rew) * gone, lerp(1, .2, rew) * gone];
}
function xfade(t, t0, d) { return ease(prog(t, t0, t0 + d)); }

const PUF = { leo: null, vong: null, vang: null };
function footAt(k, tv) {                                       // vị trí chân khi đang leo ở thời điểm tv (cho bụi cát)
  const tau = raceTau(k, tv), rt = RT[k];
  if (tau <= rt.t1 || tau >= rt.T) return null;
  if (k !== 'vang' && tv >= SC.vang.t0 - .02 && tv < R2) return null;
  return stateAt(rt, tau).pos;
}
const OFF = { leo: -1, vong: 1, vang: 0 };
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
function updateScene(t) {
  const [tx, ty, tz, az, el, d, fov] = camAt(t);
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camSph(camera, ty, az, el, d, tx, tz);
  WD.setUnroll(0); WD.setFlatFade(0);
  waveFlag(t);
  bRing.scale.setScalar(1 + .12 * Math.sin(t * 4)); bRing.material.opacity = .55 + .3 * Math.sin(t * 4);
  const mOn = prog(t, CU.q2 - .1, CU.q2 + .4) * (1 - prog(t, SC.chon.t0, SC.chon.t0 + .5));
  mRing.material.opacity = .9 * mOn; mRing.scale.setScalar(1 + .15 * Math.sin(t * 5));
  for (const k of ['leo', 'vong', 'vang']) {
    const R = RUN[k], rt = R.rt, tau = raceTau(k, t), [va, ta] = runnerVis(k, t);
    const st = stateAt(rt, tau);
    // hai người cùng tới B thì đứng lệch nhau một chút
    const side = OFF[k] * 1.3 * ease(prog(st.f, .82, 1)) * (st.phase === 'climb' || st.phase === 'done' ? 1 : 0);
    _p.copy(st.pos); if (side) { _q.set(-st.dir.z, 0, st.dir.x); _p.addScaledVector(_q, side); }
    R.sh.root.position.copy(_p);
    let head = Math.atan2(st.dir.x, st.dir.z);
    if (t < CU.go) head = Math.atan2(-1, -.25);                 // đầu đoạn: đứng ở A nhìn lên núi
    const isDone = st.phase === 'done';
    if (isDone) { const cx = camera.position.x - _p.x, cz = camera.position.z - _p.z; head = Math.atan2(cx, cz); }
    R.sh.root.rotation.y = head;
    const tArr = k === 'vang' ? ARR.vang : (t < SC.vang.t0 ? (k === 'leo' ? ARR.leo1 : ARR.vong1) : (k === 'leo' ? ARR.leo2 : ARR.vong2));
    const gait = t * 13;
    if (st.phase === 'walk') R.sh.pose(gait, 'walk', 1);
    else if (st.phase === 'climb') R.sh.pose(gait * .8, 'climb', 1);
    else if (isDone) R.sh.pose(t * 3, 'cheer', ease(prog(t, tArr, tArr + .35)) * (k === 'vang' || t < SC.vang.t0 ? 1 : .6));
    else R.sh.pose(0, 'stand');
    R.sh.setOpacity(va);
    R.sh.halo.material.opacity = .7 * va * (t > CU.go - .2 ? 1 : 0);
    R.sh.halo.material.color.set(COL[k]);
    // vệt đã đi
    const tr = trailAt(rt, tau);
    if (tr.length >= 2 && ta > .01) { R.trail.set(tr).opacity(ta); } else R.trail.opacity(0);
    // đường xem trước (nét đứt) lúc lời dẫn nói "leo luôn" / "đi vòng"
    let pa = 0, pf = 0;
    if (k === 'leo') { pf = eOut(prog(t, LEO_W, LEO_W + .6)); pa = pf * (1 - prog(t, CU.go + .2, CU.go + .7)); }
    if (k === 'vong') { pf = eOut(prog(t, VONG_W, VONG_W + .6)); pa = pf * (1 - prog(t, CU.go + .2, CU.go + .7)); }
    if (k === 'vang') { pf = eOut(prog(t, CU.but + .1, CU.but + .7)); pa = .7 * pf * (1 - prog(t, R2 + .4, R2 + 1.0)); }
    if (pa > .01) { const fp = fullPath(rt), cu = cumLen(fp); R.prev.set(headPts(fp, cu, pf * last(cu))).opacity(pa); } else R.prev.opacity(0);
    // bụi cát khi leo
    R.puffs.update(t, tv => footAt(k, tv), 16, 1.0);
    R.puffs.pts.visible = va > .2;
  }
  WD.motes.update(t, camera.position.x * .3, 20, camera.position.z * .3, 110);
  FOREST.update(t, camera, 0, camPosAt);
}

/* =====================================================================
   4. LỚP 2D
   ===================================================================== */
const proj = (v) => { _q.copy(v).project(camera); return [(_q.x + 1) / 2 * W, (1 - _q.y) / 2 * H, _q.z]; };
function pinLabel(v, L, col, a, o = {}) {                       // ghim tròn có chữ cái, gắn với điểm 3D
  if (a <= .01) return;
  const [x, y] = proj(v), X = clamp(x + (o.dx || 0), 60, W - 60), Y = y + (o.dy ?? -58), sc = o.sc ?? 1;
  ctx.save(); ctx.globalAlpha = clamp(a);
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y + 26 * sc); ctx.stroke();
  ctx.fillStyle = col; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(X, Y, 27 * sc, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
  ctx.restore();
  txt(L, X, Y + 2, { size: 30 * sc, w: 800, fill: '#141210', a, shadow: false });
  if (o.sub) {
    const sw = tw(o.sub, { size: 30, w: 700 }), left = X + 42 * sc + sw > W - 40;   // không đủ chỗ bên phải → đặt bên trái
    txt(o.sub, left ? X - 40 * sc : X + 40 * sc, Y + 1, { size: 30, w: 700, fill: C.ink, align: left ? 'right' : 'left', a: a * (o.subA ?? 1), stroke: 'rgba(10,9,8,.8)', sw: 7 });
  }
}
function tagBox(k, t) {
  const R = RUN[k], tau = raceTau(k, t), st = stateAt(R.rt, tau);
  _p.copy(R.sh.root.position); _p.y += 6.2;
  const [x, y] = proj(_p);
  const name = k === 'leo' ? 'Leo luôn' : k === 'vong' ? 'Đi vòng' : 'Đường vàng';
  const sp = st.phase === 'walk' ? ' · 5 m/s' : st.phase === 'climb' ? ' · 2 m/s' : '';
  const s = name + sp, w = tw(s, { size: 26, w: 700 }) + 30;
  return { k, x, y, s, w, bx: x };
}
function tags(ks, t, a) {                                       // nhãn bám theo người chạy (đẩy xa nhau nếu chồng lên nhau)
  if (a <= .01) return;
  const L = ks.map(k => tagBox(k, t));
  if (L.length === 2) {
    const [p, q] = L[0].x <= L[1].x ? L : [L[1], L[0]];
    if (Math.abs(p.y - q.y) < 44) { const ov = (p.w + q.w) / 2 + 12 - (q.bx - p.bx); if (ov > 0) { p.bx -= ov / 2; q.bx += ov / 2; } }
  }
  for (const b of L) {
    b.bx = clamp(b.bx, b.w / 2 + 20, W - b.w / 2 - 20);
    ctx.save(); ctx.globalAlpha = clamp(a);
    rrect(b.bx - b.w / 2, b.y - 44, b.w, 40, 20); ctx.fillStyle = hexA(CSS[b.k], .92); ctx.fill();
    ctx.beginPath(); ctx.moveTo(b.x - 8, b.y - 5); ctx.lineTo(b.x + 8, b.y - 5); ctx.lineTo(b.x, b.y + 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    txt(b.s, b.bx, b.y - 23, { size: 26, w: 700, fill: '#141210', a, shadow: false });
  }
}
function header(t) {
  for (const s of TL.scenes) {
    const [a, dy] = appear(t, s.t0 + (s.id === 'hook' ? .25 : .02), s.t1 + .02, .55);
    if (a <= .01) continue;
    const kc = s.id === 'vang' ? C.goldS : s.id === 'chon' ? C.ok : C.gold;
    txt(s.kicker, W / 2, 238 + dy, { size: 30, w: 600, font: MONO, fill: kc, ls: 8, a });
    if (s.id === 'hook') rich([['Leo luôn', { fill: C.coral }], [' hay ', { fill: C.ink, w: 500 }], ['đi vòng?', { fill: C.ice }]], W / 2, 320 + dy, { size: 82, w: 800, a });
    else if (s.id === 'vang') rich([['Có đường ', { fill: C.ink }], ['nhanh hơn!', { gold: true }]], W / 2, 314 + dy, { size: 70, w: 800, a });
    else txt(s.title, W / 2, 314 + dy, { size: 66, w: 700, a });
  }
}
function chips(t) {
  // dữ kiện núi (đầu đoạn) → hai vận tốc (từ lúc lời dẫn đọc tới)
  const a0 = eOut(prog(t, .9, 1.4)) * (1 - prog(t, SC.dua.t0 - .2, SC.dua.t0 + .2));
  if (a0 > .01) V.chipM(W / 2, 420, 'Núi cát: cao [[40 m]] · bán kính đáy [[30 m]] · SB = [[25 m]]', a0, { size: 28, col: C.ink2 });
  const out = 1 - prog(t, OUT0 - .1, OUT0 + .3);
  const a1 = eOut(prog(t, CU.v, CU.v + .4)) * out, a2 = eOut(prog(t, CU.v + 1.3, CU.v + 1.7)) * out;
  const y = 418;
  if (a1 > .01) V.chipM(W / 2 - 200, y + (1 - a1) * 20, 'Đi nền  [[5 m/s]]', a1, { size: 32, col: C.ink, hl: C.ice, border: hexA(C.ice, .6), sc: lerp(.8, 1, eBack(prog(t, CU.v, CU.v + .4))) });
  if (a2 > .01) V.chipM(W / 2 + 200, y + (1 - a2) * 20, 'Leo cát  [[2 m/s]]', a2, { size: 32, col: C.ink, hl: C.goldS, border: hexA(C.goldS, .6), sc: lerp(.8, 1, eBack(prog(t, CU.v + 1.3, CU.v + 1.7))) });
}
// đồng hồ cuộc đua 1
function timerPanel(x, y, w, h, k, t, o = {}) {
  const tau = raceTau(k, t), rt = RT[k], done = tau >= rt.T, tShow = Math.min(tau, rt.T);
  const a = o.a ?? 1; if (a <= .01) return;
  const hl = o.hl || 0;
  ctx.save(); const cx = x + w / 2, cy = y + h / 2, sc = 1 + .05 * hl; ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  glassCard(x, y, w, h, { a, r: 28, border: hexA(CSS[k], .35 + .55 * hl), bg: 'rgba(14,13,15,.84)' });
  if (hl > .01) { ctx.save(); ctx.globalAlpha = a * hl * .9; ctx.shadowColor = CSS[k]; ctx.shadowBlur = 40; rrect(x, y, w, h, 28); ctx.lineWidth = 4; ctx.strokeStyle = CSS[k]; ctx.stroke(); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = CSS[k]; ctx.beginPath(); ctx.arc(x + 40, y + 44, 10, 0, 7); ctx.fill(); ctx.restore();
  txt(o.name, x + 62, y + 45, { size: 26, w: 700, font: MONO, fill: CSS[k], align: 'left', ls: 3, a, shadow: false });
  const val = o.hide ? '??,?' : fmt(Math.floor(tShow * 10 + 1e-9) / 10, 1);
  txt(val, x + w - 108, y + 118, { size: 84, w: 700, font: MONO, fill: done ? CSS[k] : C.ink, align: 'right', a, shadow: false });
  txt('giây', x + w - 32, y + 128, { size: 30, w: 500, fill: C.ink3, align: 'right', a, shadow: false });
  const st = stateAt(rt, tau);
  const sub = done ? '✓ đã tới B' : st.phase === 'walk' ? 'đang đi nền · 5 m/s' : st.phase === 'climb' ? 'đang leo cát · 2 m/s' : 'ở vạch xuất phát A';
  txt(sub, x + 40, y + h - 34, { size: 25, w: 500, fill: done ? C.ok : C.ink2, align: 'left', a, shadow: false });
  ctx.restore();
}
function ffBadge(t) {                                            // ▶▶ tua nhanh / quay chậm
  let rate = 0, a = 0;
  if (t >= R1 && t < ARR.vong1 + .1) { rate = WARP1.rate(WARP1.tauOf(t - R1)); a = prog(t, R1, R1 + .3) * (1 - prog(t, ARR.vong1, ARR.vong1 + .3)); }
  else if (t >= R2 && t < ARR.vong2 + .1) { rate = WARP2.rate(WARP2.tauOf(t - R2)); a = prog(t, R2, R2 + .3) * (1 - prog(t, ARR.vong2, ARR.vong2 + .3)); }
  if (a <= .01) return;
  const slow = rate < 1.5, s = slow ? 'QUAY CHẬM ×' + fmt(rate, 1) : 'TUA NHANH ×' + Math.round(rate);
  const x = W - 56, y = 196, w = tw(s, { size: 24, w: 700, font: MONO, ls: 2 }) + 60;
  ctx.save(); ctx.globalAlpha = a; rrect(x - w, y - 22, w, 44, 22); ctx.fillStyle = slow ? 'rgba(120,20,14,.85)' : 'rgba(14,13,15,.8)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = slow ? C.coral : 'rgba(236,232,224,.3)'; ctx.stroke();
  ctx.fillStyle = slow ? C.coral : C.goldS;
  if (slow) { if (Math.floor(t * 3) % 2 === 0) { ctx.beginPath(); ctx.arc(x - w + 24, y, 8, 0, 7); ctx.fill(); } }
  else { const bx = x - w + 16; ctx.beginPath(); ctx.moveTo(bx, y - 9); ctx.lineTo(bx + 10, y); ctx.lineTo(bx, y + 9); ctx.moveTo(bx + 10, y - 9); ctx.lineTo(bx + 20, y); ctx.lineTo(bx + 10, y + 9); ctx.fill(); }
  ctx.restore();
  txt(s, x - 20, y + 1, { size: 24, w: 700, font: MONO, fill: C.ink, align: 'right', ls: 2, a, shadow: false });
}
function drawHook(t) {
  const out = 1 - prog(t, CU.go + .2, CU.go + .6);
  const aB = eOut(prog(t, 1.4, 1.8)) * out, aA = eOut(prog(t, 1.7, 2.1)) * out;
  _p.copy(FB); _p.y += 8.4;
  pinLabel(B3, 'B', C.coral, aB, { dy: -150, dx: -60, sub: 'Điểm giao hàng' });
  pinLabel(RUN.vang.sh.root.position, 'A', '#f4f0e8', aA, { dy: -130, dx: -30, sub: 'Shipper ở A' });
}
function drawRace(t) {
  // nhãn trên đầu người chạy
  const tg = prog(t, CU.go + .25, CU.go + .6) * (1 - prog(t, SC.vang.t0 - .3, SC.vang.t0));
  tags(['leo', 'vong'], t, tg);
  // B luôn được đánh dấu
  const aB = prog(t, CU.go, CU.go + .4) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  pinLabel(B3, 'B', C.coral, aB, { dy: -40, dx: -120, sc: .85 });
  // xuất phát!
  const gp = prog(t, CU.go, CU.go + .25), go = gp * (1 - prog(t, CU.go + .7, CU.go + 1.0));
  if (go > .01) txt('XUẤT PHÁT!', W / 2, 560, { size: 96, w: 800, fill: C.goldS, stroke: 'rgba(20,14,8,.9)', sw: 10, a: go, sc: lerp(1.6, 1, eBack(gp)), blur: 30 });
  // đồng hồ
  const pa = appear(t, CU.go + .1, SC.vang.t0 + .05, .5);
  if (pa[0] > .01) {
    ctx.save(); ctx.translate(0, pa[1]);
    const h1 = ease(prog(t, CU.r1 - .1, CU.r1 + .3)) * (1 - ease(prog(t, CU.r2 - .2, CU.r2 + .2))), h2 = ease(prog(t, CU.r2 - .1, CU.r2 + .3)) * (1 - ease(prog(t, CU.hoa - .1, CU.hoa + .3)));
    timerPanel(60, 1478, 465, 200, 'leo', t, { a: pa[0], name: 'LEO LUÔN', hl: h1 });
    timerPanel(555, 1478, 465, 200, 'vong', t, { a: pa[0], name: 'ĐI VÒNG', hl: h2 });
    ctx.restore();
  }
  // về đích: lấp lánh ở B
  for (const tA of [ARR.leo1, ARR.vong1]) if (t > tA && t < tA + 1.2) { const [bx, by] = proj(B3); sparkle(t, tA, bx, by - 30, 22, .7); }
  // gần như hòa
  stampTxt('GẦN NHƯ HÒA!', W / 2, 1300, t, CU.hoa, SC.vang.t0 - .1, { size: 104, fill: '#ff5a48', rot: -.1 });
  const ca = prog(t, CU.hoa + .3, CU.hoa + .6) * (1 - prog(t, SC.vang.t0 - .3, SC.vang.t0));
  if (ca > .01) V.chipM(W / 2, 1396, 'chỉ chênh [[0,13 giây]]', ca, { size: 30, col: C.ink, hl: C.goldS });
}
function drawVang(t) {
  const out = 1 - prog(t, SC.chon.t0 - .2, SC.chon.t0 + .2);
  const tg = prog(t, R2 - .1, R2 + .3) * out;
  tags(['vang'], t, tg);
  // đồng hồ vàng ở giữa + hai bóng mờ đếm tiếp
  const pa = appear(t, CU.but + .25, SC.vang.t1 + .05, .5);
  if (pa[0] > .01) {
    ctx.save(); ctx.translate(0, pa[1]);
    const done = t >= ARR.vang, x = 250, y = 1478, w = 580, h = 184, a = pa[0];
    const pulse = done ? .5 + .5 * Math.sin((t - ARR.vang) * 7) : 0;
    glassCard(x, y, w, h, { a, r: 30, border: hexA(C.goldS, .5 + .4 * pulse), goldTop: true });
    if (done) { ctx.save(); ctx.globalAlpha = a * (.4 + .4 * pulse); ctx.shadowColor = C.goldS; ctx.shadowBlur = 50; rrect(x, y, w, h, 30); ctx.lineWidth = 4; ctx.strokeStyle = C.goldS; ctx.stroke(); ctx.restore(); }
    txt('ĐƯỜNG VÀNG', x + 40, y + 44, { size: 26, w: 700, font: MONO, fill: C.goldS, align: 'left', ls: 3, a, shadow: false });
    const tau = raceTau('vang', t), st = stateAt(RT.vang, tau);
    const sub = done ? 'về trước cả hai!' : st.phase === 'walk' ? 'đi nền · 5 m/s' : st.phase === 'climb' ? 'leo cát · 2 m/s' : 'ở A';
    txt(sub, x + w - 36, y + 45, { size: 26, w: 600, fill: done ? C.ok : C.ink2, align: 'right', a, shadow: false });
    // số giây bị che: chữ số nhảy loạn khi đang chạy, đứng yên "??,?" khi tới đích
    const run = !done && tau > 0, chs = ['?', '?', ',', '?'], cw = tw('?', { size: 92, w: 700, font: MONO });
    chs.forEach((ch, i) => {
      const bob = run ? -14 * Math.max(0, Math.sin(t * 9 - i * .9)) : 0;
      txt(ch, x + w / 2 + 10 + (i - 1.5) * cw, y + 116 + bob, { size: 92, w: 700, font: MONO, gold: done, fill: done ? C.goldS : C.ink, a, shadow: false });
    });
    txt('giây', x + w / 2 + 170, y + 126, { size: 30, w: 500, fill: C.ink3, align: 'left', a, shadow: false });
    // hai bóng mờ
    for (const [k, nm, xx] of [['leo', 'Leo luôn', 290], ['vong', 'Đi vòng', 790]]) {
      const tk = raceTau(k, t), dk = tk >= RT[k].T, v = fmt(Math.floor(Math.min(tk, RT[k].T) * 10 + 1e-9) / 10, 1);
      V.chipM(xx, 1712, `${nm}  [[${v} s]]${dk ? ' ✓' : ''}`, a * .95, { size: 28, col: C.ink2, hl: CSS[k], border: hexA(CSS[k], .5) });
    }
    ctx.restore();
  }
  if (t > ARR.vang && t < ARR.vang + 1.3) { const [bx, by] = proj(B3); sparkle(t, ARR.vang, bx, by - 30, 30, .9); }
  stampTxt('VỀ NHẤT!', W / 2, 1300, t, ARR.vang + .05, CU.q2 - .1, { size: 96, fill: C.gold, rot: -.08, sw: 10 });
  // rẽ ở đâu?
  const mq = eOut(prog(t, CU.q2 + .05, CU.q2 + .45)) * (1 - prog(t, SC.chon.t0 + .2, SC.chon.t0 + .6));
  if (mq > .01) {
    pinLabel(M3, 'M', C.goldS, mq, { dy: -150, dx: -90, sc: lerp(1.5, 1, eBack(prog(t, CU.q2 + .05, CU.q2 + .45))), sub: 'rẽ lên ở đâu?' });
  }
  pinLabel(B3, 'B', C.coral, prog(t, SC.vang.t0, SC.vang.t0 + .3) * out, { dy: -40, dx: -120, sc: .85 });
}
function drawChoices(t) {
  const opts = [['A', '24,6'], ['B', '29,1'], ['C', '30,6']], xs = [235, 540, 845];
  const out = ease(prog(t, OUT0 - .1, OUT0 + .25));
  opts.forEach(([L, v], i) => {
    const p = prog(t, OPT[i], OPT[i] + .35); if (p <= 0) return;
    const a = clamp(p * 3) * (1 - out), sc = lerp(.4, 1, eBack(p)), x = xs[i], y = 1540;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
    glassCard(x - 135, y - 105, 270, 210, { a, r: 30, border: 'rgba(214,185,124,.5)' });
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x - 86, y - 56, 26, 0, 7); ctx.fill(); ctx.restore();
    txt(L, x - 86, y - 54, { size: 32, w: 800, fill: '#0d0d0f', a, shadow: false });
    txt(v, x, y + 18, { size: 82, w: 700, font: MONO, fill: C.ink, a, shadow: false });
    txt('giây', x, y + 76, { size: 30, w: 500, fill: C.ink3, a, shadow: false });
    ctx.restore();
  });
  const c = prog(t, OPT[2] + .9, OPT[2] + 1.3) * (1 - out);
  if (c > 0) rich([['Chọn trước, ', { fill: C.ink }], ['bình luận đáp án', { fill: C.goldS }], [' ↓', { fill: C.ink }]], W / 2, 1712, { size: 44, w: 600, a: c });
}

/* ---------- thẻ mã QR ---------- */
window.renderQRImage = (size = 1200, logo = true) => {           // ảnh mã QR riêng (đặt trên trang web)
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = '#f1ede5'; g.fillRect(0, 0, size, size);
  const m = size / (QR.n + 8), pad = 4 * m; drawQR(g, pad, pad, size - 2 * pad, logo, 1);
  return c.toDataURL('image/png');
};
function drawQRCard(t) {
  const T0 = OUT0, p = eOut(prog(t, T0, T0 + .7)); if (p <= 0) return;
  const x = 110, w = 860, y = 330 + (1 - p) * 140, h = 1260, a = p;
  ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(.94 + .06 * p, .94 + .06 * p); ctx.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  const kk = 'MÔ PHỎNG 3D · CÂU 20';
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.gold; ctx.shadowColor = C.gold; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(W / 2 - tw(kk, { size: 28, font: MONO, ls: 6 }) / 2 - 26, y + 88, 7, 0, 7); ctx.fill(); ctx.restore();
  txt(kk, W / 2, y + 88, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
  txt('Tự tay chọn đường', W / 2, y + 178, { size: 80, w: 300, a, shadow: false });
  txt('trước khi xem lời giải', W / 2, y + 268, { size: 66, w: 400, it: true, font: SERIF, gold: true, a, shadow: false });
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
  txt('nguyenhuunhan2009.github.io/Toanhoc/cau20', W / 2, y + 960, { size: 29, w: 400, font: MONO, fill: C.ink2, a: a * b, shadow: false });
  const feats = ['Kéo điểm rẽ M', 'Trải phẳng núi', 'Đua 3 shipper'], fw = feats.map(s => tw(s, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s, v) => s + v, 0) + gap * 2) / 2;
  feats.forEach((s, i) => {
    const c = prog(t, T0 + .9 + i * .15, T0 + 1.2 + i * .15);
    pill(s, fx + fw[i] / 2, y + 1040, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, NEXT, NEXT + .4), bob = 8 * Math.sin((t - T0) * 6);
  rich([['Lời giải ', { fill: C.ink }], ['ngay sau đây', { gold: true, it: true, font: SERIF, w: 400, size: 56 }]], W / 2, y + 1160, { size: 50, w: 600, a: a * d });
  txt('↓', W / 2, y + 1225 + bob, { size: 46, w: 700, fill: C.goldS, a: a * d, shadow: false });
  ctx.restore();
  brand(W / 2 - 190, 225 - (1 - p) * 40, p, t, 1.05);
  txt('Mẹo: chụp màn hình để quét sau', W / 2, 1690, { size: 32, w: 400, fill: C.ink3, a: p * prog(t, T0 + 1.4, T0 + 1.8) });
}

/* ---------- khung chung ---------- */
function frameDeco(t) {
  const g = ctx;
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  // dải tối trên cùng / dưới cùng để chữ nổi trên nền trời
  const tg = g.createLinearGradient(0, 0, 0, 520); tg.addColorStop(0, 'rgba(8,7,10,.62)'); tg.addColorStop(1, 'rgba(8,7,10,0)');
  g.fillStyle = tg; g.fillRect(0, 0, W, 520);
  const bg = g.createLinearGradient(0, H - 620, 0, H); bg.addColorStop(0, 'rgba(8,7,10,0)'); bg.addColorStop(1, 'rgba(8,7,10,.6)');
  g.fillStyle = bg; g.fillRect(0, H - 620, W, 620);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T_END), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  brand(56, 92, ba, t, .9);
  txt('CÂU 20 · TOÁN THỰC TẾ', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
  credit(prog(t, .3, .8));
}

/* =====================================================================
   5. KHUNG HÌNH
   ===================================================================== */
const SHAKES = [[CU.hoa, 14], [ARR.vang + .05, 10]];
function render(t) {
  V.setCtx(ctx);
  updateScene(t);
  renderer.render(scene, camera);
  const g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const [sx, sy] = shakeOf(t, SHAKES);
  const qb = eOut(prog(t, OUT0, OUT0 + .6));
  const slow = t >= SLOW1 && t < ARR.vong1 + .6 ? Math.min(prog(t, SLOW1, SLOW1 + .4), 1 - prog(t, ARR.vong1 + .1, ARR.vong1 + .6)) : 0;
  if (qb > 0) { g.filter = `blur(${(16 * qb).toFixed(1)}px) brightness(${(1 - .45 * qb).toFixed(3)})`; g.drawImage(glc, -30, -50, W + 60, H + 100); }
  else { if (slow > 0) g.filter = `saturate(${(1 - .35 * slow).toFixed(3)}) contrast(${(1 + .08 * slow).toFixed(3)})`; g.drawImage(glc, sx, sy); }
  g.filter = 'none';
  if (slow > 0) {                                               // viền đỏ khi quay chậm ở vạch đích
    const vg = g.createRadialGradient(W / 2, H * .5, H * .24, W / 2, H * .5, H * .76);
    vg.addColorStop(0, 'rgba(120,0,0,0)'); vg.addColorStop(1, `rgba(150,20,10,${(.3 + .08 * Math.sin(t * 9)) * slow})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  g.save(); g.translate(sx, sy);
  if (t < CU.go + .7) drawHook(t);
  if (t >= CU.go - .1 && t < SC.vang.t0 + .4) drawRace(t);
  if (t >= SC.vang.t0 - .1 && t < OUT0 + .4) drawVang(t);
  if (t >= SC.chon.t0 - .1) drawChoices(t);
  g.restore();
  frameDeco(t);
  header(t);
  chips(t);
  ffBadge(t);
  drawQRCard(t);
  flash(t, CU.go, .2, '#fff4d6', .25);
  flash(t, CU.but, .3, '#fff4d6', .4);
  flash(t, ARR.vang, .25, '#fff4d6', .3);
  flash(t, OUT0, .25, '#fff4d6', .18);
  const fi = 1 - prog(t, 0, .3); if (fi > 0) { g.fillStyle = `rgba(0,0,0,${fi})`; g.fillRect(0, 0, W, H); }
  const fo = prog(t, T_END - .35, T_END); if (fo > 0) { g.fillStyle = `rgba(0,0,0,${.85 * fo})`; g.fillRect(0, 0, W, H); }
}
window.render = render;
window.EV = EV;
window.INFO = { T_END, FPS: 30, frames: Math.round(T_END * 30), OUT0, ARR, R1, R2, SLOW1, url: QR.url,
  T: { leo: RT.leo.T, vong: RT.vong.T, vang: RT.vang.T } };
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Leo luôn hay đi vòng Nhân ữ ↓ ✓'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân trước khi xem lời giải'), document.fonts.load('italic 700 40px "Playfair Display"', 'a'));
  for (const w of ['400', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'CÂU 20 ×0,4 ??,? 31,2'));
  await Promise.all(loads);
  render(0); render(8); render(16); render(0);
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
