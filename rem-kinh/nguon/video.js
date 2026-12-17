/* =====================================================================
   RÈM KÍNH Ô TÔ — VIDEO 9:16 (clip gốc → phóng vào ô kính → khoang xe 3D → lời giải từng bước → trang web)
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt);
   window.prepare(t) nạp trước khung ảnh của clip gốc (render.js gọi trước render).
   Đề + video gốc: @hoctoan_ngochuyenlb (TikTok). 11 giây đầu là CLIP GỐC (giữ tiếng gốc: mẹ nhờ bé Bon bấm nút rèm,
   cô tả rèm chạy nhanh rồi chậm dần). Dừng hình → viền vàng ô kính → máy quay PHÓNG VÀO ô kính → hóa thành khoang xe
   3D dựng lại bằng Three.js (../xe-3d.js, dùng chung với trang mô phỏng).
   Mạch: bấm nút, rèm chạy nhanh rồi chậm → tua lại → dừng đúng nửa kính: bao nhiêu giây? 4 giây? SAI! → đề bài (thẻ đề
         trong clip, tô sáng từng ý; ô kính nhìn thẳng, cạnh đáy, cung parabol, rèm chạy 8 giây) → bạn chọn? → B1 h(t) = ∫v
         (diện tích dưới đồ thị vận tốc) → B2 diện tích kính 3200 → B3 phần còn hở là parabol con → B4 (1 − t/8)³ = 1/2
         → Casio SOLVE → kết quả → 3 bẫy → giới thiệu web (ảnh chụp thật trong khung điện thoại) → địa chỉ trang
         (KHÔNG có mã QR).
   Lớp 2D: ve2d.js — thẻ công thức (MathJax → ảnh), nhãn, dấu đóng. Mọi nét toán trên ô kính vẽ 2D từ điểm 3D chiếu ra.
   Mốc lời dẫn: timeline-video.js (kichban.py sinh ra). Tiếng: cuối tệp (ev(...)), sfx.py tổng hợp.
   ===================================================================== */
import * as THREE from 'three';
import { PI, HGT, S_KINH, yArc, halfW, vOf, hOf, tOfH, areaAbove, fracOf, T_HALF, H_HALF, T_BAY_H, T_BAY_DEU, T_BAY_NUA, T_NGHIEM2, G3, createCar, openPoly, clipConvex, OPEN_C, OPEN_N } from '../xe-3d.js';
import * as V from './ve2d.js';
const { W, H, C, SERIF, MONO, TX, clamp, lerp, prog, ease, eOut, eBack, eSine, hash, fmt, xf, txt, tw, rrect, glassCard, pill, appear, mlayout, mdraw, mtext, fcard, dot, stampTxt, chipM, arrowHead, shakeOf, sparkle, brand, hexA } = V;
TX.cov = 'FFB648'; TX.unc = '7FD6FF'; TX.trap = 'FF8F7E'; TX.v = 'C7B8FF'; TX.win = 'FFD36B';
const cg = V.cg, cm = (s, k) => '$' + cg(s, k) + '$';            // cm: công thức tô màu, đã bọc $…$
const CCOV = '#ffb648', CUNC = '#7fd6ff', CT = '#ff8f7e', CWIN = '#ffd36b', CV = '#c7b8ff';

/* =====================================================================
   1. DÒNG THỜI GIAN — mọi mốc lấy từ lời dẫn
   ===================================================================== */
const TL = window.TL, SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const cH = SC.hook.cues, cD = SC.de.cues, cC = SC.chon.cues, c1 = SC.b1.cues, c2 = SC.b2.cues, c3 = SC.b3.cues,
  c4 = SC.b4.cues, c5 = SC.casio.cues, c6 = SC.kq.cues, c7 = SC.bay.cues, cW = SC.web.cues, CO = TL.outro.cues;
const T_END = TL.end, OUT0 = TL.outro.t0;
const P_DE = SC.de.t0, P_CHON = SC.chon.t0, P_B1 = SC.b1.t0, P_B2 = SC.b2.t0, P_B3 = SC.b3.t0, P_B4 = SC.b4.t0,
  P_CA = SC.casio.t0, P_KQ = SC.kq.t0, P_BAY = SC.bay.t0, P_WEB = SC.web.t0;

// clip gốc: khung 0…354 (1080×1920, khung i ↔ giây i/30). Dừng ở khung 312 (≈ 10,4 s), tiếng gốc tới 10,96 s.
const CLIP = { fr: 312, end: 10.96 };
// MỞ ĐẦU, KHÔNG CHỚP SÁNG: clip chậm dần đều rồi dừng đúng khung 312 (r0 → r1) · viền vàng vẽ quanh ô kính (ol0 → ol1)
// · máy quay đẩy êm vào ô kính theo MỘT đường cong trơn (z0 → zE, tiến độ u) · khoang xe 3D dựng từ ĐÚNG góc máy của clip
// (MATCH) nở ra từ ô kính rồi lan đều khắp khung (x0 → x1) · viền vàng biến từ ô kính thật thành cung parabol (m0 → m1)
// rồi tắt (→ oE) · từ u = uW0 máy ảo trôi tiếp về ghế sau (HOOK_A), tới nơi đúng lúc zE với vận tốc 0.
const CL = { fz: CLIP.fr / 30, r0: CLIP.fr / 30 - .4, r1: CLIP.fr / 30 + .4, ol0: 10.62, ol1: 11.32, z0: 11.2, zE: 14.25,
  x0: 12.0, x1: 13.25, m0: 12.05, m1: 12.95, oE: 13.35, uW0: .5 };
const smoother = x => x * x * x * (x * (6 * x - 15) + 10);
const uOf = t => smoother(prog(t, CL.z0, CL.zE));
const tOfU = u => { let a = CL.z0, b = CL.zE; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (uOf(m) < u) a = m; else b = m; } return (a + b) / 2; };
CL.pl = CL.x1 - .25; CL.mu = tOfU(.5);                                     // chip "vào mô phỏng 3D" · nhạc lên dần từ giữa lúc 3D nở
// lời thoại gốc (phụ đề trên clip)
const CLIP_SUB = [[.12, 2.72, 'Bon ơi, nắng chói,', 'con bấm nút rèm cho mẹ!'], [2.78, 3.7, 'Vâng ạ!'], [3.8, 5.76, 'Đấy, các em nhìn cái rèm này'],
  [5.8, 9.22, 'Rèm của xe lúc đầu chạy rất nhanh', 'và càng lên cao thì càng chậm dần'], [9.26, 10.96, 'Rồi dừng lại, thật là êm!']];
// ô kính trong khung 312 (điểm ảnh): mép trên kính, bậu cửa; phần bên phải chạy ra ngoài khung
const CWIN_TOP = [[615, 550], [640, 531], [680, 518], [720, 506], [760, 495], [800, 486], [840, 479], [880, 474], [920, 469], [960, 465], [1000, 461], [1040, 458], [1090, 455]];
const CWIN_SILL = [[1090, 752], [1000, 750], [900, 748], [800, 746], [700, 744], [637, 742]];
const ZC = [850, 606];                                            // tâm phóng (giữa ô kính)

// mở đầu 3D: bấm nút → rèm chạy → tua lại → chạy lại, dừng đúng nửa kính → tua nhanh tới 4 s
const HK = { press: 13.74, run0: 13.94, rw0: cH.b + .05, rw1: cH.b + .62, run1: cH.b + .72, go0: cH.c + .05, go1: cH.c + .72, stamp: cH.c + .86 };
HK.stop = HK.run1 + T_HALF;
// đề bài: rèm chạy đủ 8 giây
const DE = { run0: cD.v + .5, card: P_DE + .05 };
DE.run1 = DE.run0 + 8;
const B1 = { run0: c1.kt - 8 };                                   // rèm chạm đỉnh đúng lúc đọc "h(8) = 40"

/* =====================================================================
   2. SỰ KIỆN ÂM THANH (sfx.py đọc từ events-video.json)
   ===================================================================== */
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });

/* =====================================================================
   3. KHOANG XE 3D (dùng chung với trang mô phỏng)
   ===================================================================== */
const cv = document.getElementById('c'), main = cv.getContext('2d');
let ctx = main; const use = c => { ctx = c; V.setCtx(c); };
const mkCanvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const lay = mkCanvas(), layx = lay.getContext('2d'), glc = mkCanvas();
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(60, W / H, .02, 6000);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let car = null;
const Q3D = +(new URLSearchParams(location.search).get('q') ?? 3);

/* ---------- máy quay: vị trí, điểm nhìn, góc mở dọc, dịch khung (sy px: dời ống kính, không đổi phối cảnh) ---------- */
const PO = (pos, tgt, fov, sy = 0) => ({ pos, tgt, fov, sy });
let OPEN = null;                                                  // đa giác màn hình của phần kính thấy được (tính lại khi máy quay đổi)
// zs, zx, zy: cắt khung — phóng zs lần quanh điểm (zx, zy) của khung đầy đủ (setViewOffset: phóng kiểu 2D nhưng dựng ở độ phân giải thật)
const mixP = (A, B, k) => ({ pos: V3().lerpVectors(A.pos, B.pos, k), tgt: V3().lerpVectors(A.tgt, B.tgt, k), fov: lerp(A.fov, B.fov, k), sy: lerp(A.sy, B.sy, k),
  zs: lerp(A.zs ?? 1, B.zs ?? 1, k), zx: lerp(A.zx ?? W / 2, B.zx ?? W / 2, k), zy: lerp(A.zy ?? H / 2, B.zy ?? H / 2, k) });
// máy ảo ĐÚNG góc máy của clip (khung 312): phần kính thấy được của mô hình trùng ô kính trong clip nhiều nhất (IoU 0,88, dò bằng ảnh mặt nạ)
const MATCH = PO(V3(-.4385, .7623, .6169), V3(.1990, .5020, -.1090), 94.48);
// cú đẩy máy: cả clip lẫn hình 3D cùng phóng quanh một tâm → hai lớp khớp nhau suốt lúc hòa; ở cuối, MATCH phóng 1,419 lần
// quanh (832, 664) cho khung ô kính gần như ở HOOK_A (lệch tb 42 px) → trôi sang HOOK_A không giật
const ZEND = { s: 1.419, x: 831.9, y: 663.7 };
function pushOf(t) { const u = uOf(t); return { u, s: Math.pow(ZEND.s, u), cx: lerp(W / 2, ZEND.x, u), cy: lerp(H / 2, ZEND.y, u) }; }
const HOOK_A = PO(V3(-.36, 1.02, .30), G3(-7, 11, 0), 74);         // ghế sau, nhìn chéo về ô kính + nút rèm
const HOOK_A2 = PO(V3(-.31, 1.00, .26), G3(-4, 13, 0), 70);
const HOOK_B = PO(G3(-8, 17, 128), G3(0, 17, 0), 84, 40);          // gần chính diện, thấy trọn ô kính: phần che / còn hở
const THANG = (sy = 0, d = 135) => PO(G3(0, 19, d), G3(0, 19, 0), 86, sy);
const T_DE = THANG(150), T_UP = THANG(-190);
const CAN = h => PO(G3(24, h + 12, 40), G3(4, h + 1, 1), 62);
const CHONV = t => { const a = .2 * Math.sin((t - P_CHON) * .35); return PO(V3(-.30 + .03 * a, 1.0, .28 + .05 * a), G3(2, 14, 0), 72); };
const INTRO = t => { const Z = pushOf(t); return mixP({ ...MATCH, zs: Z.s, zx: Z.cx, zy: Z.cy }, HOOK_A, smoother(prog(Z.u, CL.uW0, 1))); };
const KQV = t => { const u = prog(t, P_KQ, P_BAY); return PO(V3(lerp(-.34, -.22, u), lerp(1.02, .98, u), lerp(.36, .2, u)), G3(lerp(4, 1, u), 15, 0), lerp(70, 64, u)); };
// [mốc bắt đầu, thời gian chuyển, tư thế hoặc hàm của t] — mỗi mốc hòa dần từ kết quả trước sang tư thế của nó
const CAMK = [
  [0, 0, INTRO],
  [HK.run0 + .4, cH.b - HK.run0 - .4, HOOK_A2],
  [cH.b - .1, 1.2, HOOK_B],
  [P_DE - .15, 1.4, T_DE],
  [P_CHON - .2, 1.6, CHONV],
  [P_B1 - .15, 1.5, T_UP],
  [P_CA + .8, 0, KQV],
  [P_BAY - .15, 1.5, T_UP],
];
function camAt(t) {
  let s = null;
  for (const [t0, d, st] of CAMK) {
    if (t < t0) break;
    const S = typeof st === 'function' ? st(t) : st;
    s = (!s || d <= 0) ? S : mixP(s, S, ease(clamp((t - t0) / d)));
  }
  return s;
}
function applyCam(P) {
  camera.position.copy(P.pos); camera.up.set(0, 1, 0); camera.lookAt(P.tgt);
  camera.fov = P.fov;
  const zs = P.zs ?? 1, zx = P.zx ?? W / 2, zy = P.zy ?? H / 2;
  if (Math.abs(P.sy) > .5 || Math.abs(zs - 1) > 1e-4) camera.setViewOffset(W, H, zx - W / 2 / zs, zy - H / 2 / zs - P.sy, W / zs, H / zs);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  OPEN = null;
}

/* ---------- thời gian của rèm (giây kể từ lúc bấm nút) theo từng cảnh ---------- */
function hookT(t) {
  if (t < HK.run0) return 0;
  if (t < HK.rw0) return t - HK.run0;
  if (t < HK.rw1) return (HK.rw0 - HK.run0) * (1 - ease(prog(t, HK.rw0, HK.rw1)));
  if (t < HK.go0) return clamp(t - HK.run1, 0, T_HALF);
  return lerp(T_HALF, T_BAY_NUA, ease(prog(t, HK.go0, HK.go1)));
}
function deT(t) {
  if (t < DE.run0 - .6) return lerp(T_BAY_NUA, 0, ease(prog(t, P_DE - .1, P_DE + .7)));
  if (t < cD.hoi + .15) return clamp(t - DE.run0, 0, 8);
  return lerp(8, 0, ease(prog(t, cD.hoi + .15, cD.hoi + 1.1)));
}
// "Bạn chọn?": rèm dâng êm từ đáy (cảnh trước kết thúc ở t = 0) rồi dập dềnh quanh 1,9 s — không nhảy trong một khung
const chonT = t => (1.9 + .75 * Math.sin((t - P_CHON) * 1.1 - .5)) * ease(prog(t, P_CHON - .05, P_CHON + .9));
const b1T = t => t < B1.run0 ? lerp(chonT(t), 0, ease(prog(t, P_B1 - .3, P_B1 + .5))) : clamp(t - B1.run0, 0, 8);
const B3H = 16;
function b3T(t) {
  const t16 = tOfH(B3H);
  if (t < c3.thay + .4) return lerp(0, t16, ease(prog(t, c3.con + .2, c3.con + 1.4)));
  // "40 − h = 0,625(8 − t)²": rèm chạy đi chạy lại cho thấy phần còn hở co theo (1 − t/8)³
  const u = t - (c3.thay + .4);
  if (u < 2.2) return lerp(t16, 3.2, eSine(u / 2.2));
  if (u < 4.6) return lerp(3.2, .7, eSine((u - 2.2) / 2.4));
  return lerp(.7, t16, eSine(clamp((u - 4.6) / 2.2)));
}
function b4T(t) {
  if (t < c4.kq) return lerp(tOfH(B3H), 1.0, ease(prog(t, P_B4 - .1, P_B4 + 1.0)));
  return lerp(1.0, T_HALF, ease(prog(t, c4.kq + .05, c4.kq + .9)));
}
const KQ = { run0: c6.t + .25 };
KQ.stop = KQ.run0 + T_HALF;
const kqT = t => clamp(t - KQ.run0, 0, T_HALF);
const BAYS = [[c7.b4, T_BAY_NUA], [c7.b234, T_BAY_H], [c7.b148, T_BAY_DEU]];
function bayT(t) {
  let v = T_HALF;
  for (const [t0, tv] of BAYS) if (t > t0 - .05) v = lerp(v, tv, ease(prog(t, t0 + .05, t0 + .95)));
  return v;
}
function simT(t) {
  if (t < P_DE) return hookT(t);
  if (t < P_CHON) return deT(t);
  if (t < P_B1 - .3) return chonT(t);
  if (t < P_B2) return b1T(t);
  if (t < P_B3) return lerp(8, 0, ease(prog(t, P_B2 - .1, P_B2 + .9)));
  if (t < P_B4) return b3T(t);
  if (t < P_CA + .5) return b4T(t);
  if (t < P_KQ) return 0;
  if (t < P_BAY) return kqT(t);
  return bayT(t);
}
// rèm đang chạy? (đèn nút sáng, tiếng mô tơ)
const movingAt = t => Math.abs(simT(t + .02) - simT(t - .02)) > .004;
// nhịp bấm nút: [mốc bấm]
const PRESSES = [HK.press, HK.run1 - .2, DE.run0 - .2, B1.run0 - .2, KQ.run0 - .2];

/* ---------- chiếu điểm 3D lên khung hình ---------- */
const _pv = V3(), _g = V3();
function proj(v) { _pv.copy(v).project(camera); return [(_pv.x * .5 + .5) * W, (-_pv.y * .5 + .5) * H]; }
const NO = 1.2;                                                   // nét toán nằm trên mặt phẳng trục thanh rèm (n = 1,2 cm) → đường h đi đúng giữa thanh rèm ở mọi góc nhìn
const P2 = (x, y, n = NO) => proj(G3(x, y, n, _g));
// phần kính thấy được: ốp khung che mép kính (xem OPEN_C trong xe-3d.js) — mọi phần tô / viền / mép rèm cắt theo nó
const openScr = () => OPEN || (OPEN = openPoly((x, y, n) => proj(G3(x, y, n, _g))));
// cắt đoạn AB theo đa giác lồi Q (Cyrus–Beck); trả về [A', B'] hoặc null
function clipSeg(A, B, Q) {
  let ar = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; ar += a[0] * b[1] - b[0] * a[1]; }
  const sg = ar < 0 ? -1 : 1, dx = B[0] - A[0], dy = B[1] - A[1]; let t0 = 0, t1 = 1;
  for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], ex = b[0] - a[0], ey = b[1] - a[1];
    if (ex * ex + ey * ey < 1e-12) continue;
    const fA = sg * (ex * (A[1] - a[1]) - ey * (A[0] - a[0])), fd = sg * (ex * dy - ey * dx);
    if (Math.abs(fd) < 1e-12) { if (fA < 0) return null; continue; }
    const tt = -fA / fd; if (fd > 0) t0 = Math.max(t0, tt); else t1 = Math.min(t1, tt);
    if (t0 > t1) return null;
  }
  return [[A[0] + dx * t0, A[1] + dy * t0], [A[0] + dx * t1, A[1] + dy * t1]];
}
// viền ô kính trên màn hình, chia ba đoạn: đỉnh → góc phải, đỉnh → góc trái, góc trái → góc phải (cạnh đáy)
function openParts() {
  const P = openScr(), n = P.length; if (n < 4) return null;
  const near = q => { let b = 0, bd = Infinity; P.forEach((p, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  const ia = near(P2(0, 41, 3.8)), ir = near(P2(64, 0, 3.8)), il = near(P2(-64, 0, 3.8));
  const walk = (i0, i1, d) => { const R = [P[i0]]; for (let i = i0, k = 0; i !== i1 && k <= n; k++) { i = (i + d + n) % n; R.push(P[i]); } return R; };
  let d = 1; for (let i = ia, k = 0; k <= n; k++) { i = (i + 1) % n; if (i === ir) break; if (i === il) { d = -1; break; } }
  return { right: walk(ia, ir, d), left: walk(ia, il, -d), base: walk(il, ir, -d) };
}
// chia đường gấp khúc ở điểm giữa (theo độ dài): [giữa → đầu, giữa → cuối]
function halves(S) {
  let tot = 0; const L = [0]; for (let i = 1; i < S.length; i++) { tot += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); L.push(tot); }
  let i = 1; while (i < S.length - 1 && L[i] < tot / 2) i++;
  const k = (tot / 2 - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), M = [lerp(S[i - 1][0], S[i][0], k), lerp(S[i - 1][1], S[i][1], k)];
  return [[M, ...S.slice(0, i).reverse()], [M, ...S.slice(i)]];
}

/* =====================================================================
   4. NÉT TOÁN TRÊN Ô KÍNH (vẽ 2D)
   ===================================================================== */
function arcSeg(x0, x1, n) { const P = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); P.push([x, yArc(x)]); } return P; }
// vùng tô: dải rộng hơn ô kính (toạ độ đề), cắt theo phần kính thấy được → mép tô trùng mép kính, mép trên trùng thanh rèm
const WIDE = 80;
const covPts = h => [[-WIDE, -4], [WIDE, -4], [WIDE, h], [-WIDE, h]];
const uncPts = h => [[-WIDE, h], [WIDE, h], [WIDE, 50], [-WIDE, 50]];
const ARC = arcSeg(-60, 60, 120), WIN_PTS = [[-WIDE, -4], [WIDE, -4], [WIDE, 50], [-WIDE, 50]];
const regScr = pts => clipConvex(pts.map(([x, y]) => P2(x, y)), openScr());
function pathOf(P2s, close) { const g = ctx; g.beginPath(); P2s.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); }
function fillReg(pts, col, a) {
  if (a <= .005 || pts.length < 3) return;
  const S = regScr(pts); if (S.length < 3) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); pathOf(S, true); g.fillStyle = col; g.fill(); g.restore();
}
// đường gấp khúc (tọa độ đề) vẽ dần tới phần u của độ dài
function strokeCm(pts, col, w, a, u = 1, o = {}) { strokeScr(pts.map(([x, y]) => P2(x, y, o.n ?? NO)), col, w, a, u, o); }
function strokeScr(S, col, w, a, u = 1, o = {}) {
  if (a <= .005 || u <= 0 || !S || S.length < 2) return;
  let tot = 0; const L = [0]; for (let i = 1; i < S.length; i++) { tot += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); L.push(tot); }
  const lim = tot * clamp(u), g = ctx; g.save(); g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
  if (o.dash) g.setLineDash(o.dash);
  if (o.glow !== false) { g.shadowColor = col; g.shadowBlur = o.blur ?? 16; }
  g.beginPath(); g.moveTo(S[0][0], S[0][1]);
  for (let i = 1; i < S.length; i++) {
    if (L[i] <= lim) g.lineTo(S[i][0], S[i][1]);
    else { const k = (lim - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); g.lineTo(lerp(S[i - 1][0], S[i][0], k), lerp(S[i - 1][1], S[i][1], k)); break; }
  }
  g.stroke(); g.restore();
}
// viền ô kính (đúng mép phần kính thấy được); u < 1: vẽ dần từ đỉnh xuống hai bên
function strokeOpen(col, w, a, u = 1) {
  if (a <= .005) return;
  if (u >= 1) { const P = openScr(); strokeScr([...P, P[0], P[1]], col, w, a); return; }
  const O = openParts(); if (O) { strokeScr(O.left, col, w, a, u); strokeScr(O.right, col, w, a, u); }
}
// cạnh đáy thấy được; u < 1: vẽ dần từ giữa ra hai bên
function strokeBase(col, w, a, u = 1) {
  const O = openParts(); if (!O || a <= .005) return;
  if (u >= 1) { strokeScr(O.base, col, w, a); return; }
  const [L, R] = halves(O.base); strokeScr(L, col, w, a, u); strokeScr(R, col, w, a, u);
}
// đường ngang ở độ cao y (toạ độ đề), cắt theo phần kính thấy được; trả về hai đầu mút trên màn hình
function levelLine(y, col, w, a, o = {}) {
  const S = clipSeg(P2(-WIDE, y), P2(WIDE, y), openScr()); if (!S) return null;
  if (a > .01) strokeScr(S, col, w, a, 1, { glow: false, ...o });
  return S;
}
function seg2(A, B, col, w, a, dash) {
  if (a <= .01) return; const g = ctx; g.save(); g.globalAlpha = clamp(a); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); g.restore();
}
function tag(s, X, Y, o = {}) {                                   // chữ có viền tối, đọc rõ trên nền 3D
  txt(s, X, Y, { size: o.size || 34, w: o.w || 700, fill: o.fill || C.ink, a: o.a ?? 1, stroke: 'rgba(10,10,12,.85)', sw: o.sw || 8, shadow: false, it: o.it, font: o.font, align: o.align, ls: o.ls, sc: o.sc });
}
function mtag(tex, X, Y, o = {}) {                                // nhãn công thức (MathJax) có quầng tối
  mtext('$' + tex + '$', X, Y, { ms: o.ms || 40, mc: o.col || C.ink, color: o.col || C.ink, a: o.a ?? 1, shadow: 'rgba(0,0,0,.95)', blur: o.blur ?? 12, align: o.align, sc: o.sc });
}
function vpill(s, X, Y, col, a, o = {}) { if (a > .01) pill(s, X, Y, { size: o.size || 32, w: 700, color: col, border: col, bg: 'rgba(14,13,15,.88)', a, font: o.font, sc: o.sc }); }
function band(cy, h, a, k = .5) {                                 // dải tối mờ sau chữ trên nền 3D sáng
  if (a <= .01) return; const g = ctx, gr = g.createLinearGradient(0, cy - h, 0, cy + h);
  gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.5, `rgba(8,7,10,${k})`); gr.addColorStop(1, 'rgba(8,7,10,0)');
  g.save(); g.globalAlpha = clamp(a); g.fillStyle = gr; g.fillRect(0, cy - h, W, 2 * h); g.restore();
}
function shadeBottom(y0, a, k = .78) {                            // nền tối dần về đáy khung (cho thẻ công thức)
  if (a <= .01) return; const g = ctx, gr = g.createLinearGradient(0, y0, 0, H);
  gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.22, `rgba(8,7,10,${k * .7})`); gr.addColorStop(1, `rgba(8,7,10,${k})`);
  g.save(); g.globalAlpha = clamp(a); g.fillStyle = gr; g.fillRect(0, y0, W, H - y0); g.restore();
}
// hệ trục Oxy trên mặt kính (vẽ dần)
function axes2(a, u = 1) {
  if (a <= .01) return;
  const col = '#ece6da';
  strokeCm([[-67, 0], [67, 0]], col, 3, a, u, { glow: false });
  strokeCm([[0, -7], [0, 51]], col, 3, a, u, { glow: false });
  if (u > .95) {
    const X0 = P2(60, 0), X1 = P2(67, 0), Y0 = P2(0, 44), Y1 = P2(0, 51);
    arrowHead(X1[0], X1[1], Math.atan2(X1[1] - X0[1], X1[0] - X0[0]), col, a, 18);
    arrowHead(Y1[0], Y1[1], Math.atan2(Y1[1] - Y0[1], Y1[0] - Y0[0]), col, a, 18);
  }
}
function axesLabels(a) {
  if (a <= .01) return;
  const O = P2(-3.6, -4.2), X = P2(66, -5.2), Y = P2(3.6, 51);
  mtag('O', O[0], O[1], { a, ms: 38 }); mtag('x', X[0], X[1], { a, ms: 38 }); mtag('y', Y[0] + 6, Y[1], { a, ms: 38 });
}
// số đo: cạnh đáy 120 cm (dưới đáy), chiều cao 40 cm (dọc trục đối xứng)
function dimBase(a, u = 1) {
  if (a <= .01) return;
  const y = -8.5, k = ease(clamp(u)), L = P2(-60 * k, y), R = P2(60 * k, y);
  seg2(L, R, C.ink, 2.6, a); for (const P of [L, R]) seg2([P[0], P[1] - 13], [P[0], P[1] + 13], C.ink, 2.6, a);
  if (k > .98) { arrowHead(L[0], L[1], PI, C.ink, a, 14); arrowHead(R[0], R[1], 0, C.ink, a, 14); }
  const M = P2(0, -13.6); tag('120 cm', M[0], M[1], { a: a * clamp(u * 2 - 1), size: 36, fill: C.goldS });
}
function dimHgt(a, u = 1, o = {}) {
  if (a <= .01) return;
  const x = o.x ?? 0, k = ease(clamp(u)), B = P2(x, .6), T = P2(x, lerp(.6, 39.4, k));
  seg2(B, T, C.ink, 2.6, a, [9, 7]);
  if (k > .98) { arrowHead(T[0], T[1], -PI / 2, C.ink, a, 14); arrowHead(B[0], B[1], PI / 2, C.ink, a, 14); }
  const M = P2(x + (o.lx ?? 4.5), o.ly ?? 21); tag(o.s || '40 cm', M[0], M[1], { a: a * clamp(u * 2 - 1), size: 36, fill: C.goldS, align: 'left' });
}
// mép rèm (nét đứt trắng) + nhãn h
function hLine(h, a, o = {}) {
  if (a <= .01 || h < .25) return;
  levelLine(h, '#ffffff', 3, a, { dash: [12, 9] });
  if (o.label !== false) { const P = P2(Math.max(14, halfW(h) * .68), h); tag(o.s || `h = ${fmt(h, 2)} cm`, P[0], P[1] - 26, { a, size: o.size || 32, fill: o.col || '#ffffff' }); }
}
// dấu song song (hai vạch nghiêng) tại điểm màn hình
function parMark(X, Y, a) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
  for (const [w, col] of [[9, 'rgba(10,10,12,.85)'], [4, CWIN]]) { g.lineWidth = w; g.strokeStyle = col; for (const dx of [-7, 7]) { g.beginPath(); g.moveTo(X + dx - 6, Y + 13); g.lineTo(X + dx + 6, Y - 13); g.stroke(); } }
  g.restore();
}
// mũi tên vận tốc ở giữa thanh rèm (dài theo v)
function vArrow(ts, a, o = {}) {
  if (a <= .01) return;
  const h = hOf(ts), v = vOf(ts), A = P2(0, h + 1.2), B = P2(0, h + 1.2 + v * 1.25);
  if (v > .15) {
    seg2(A, B, CV, 6, a); arrowHead(B[0], B[1], Math.atan2(B[1] - A[1], B[0] - A[0]), CV, a, 22);
  }
  if (o.label === 'v') mtag('v', B[0] + 22, (A[1] + B[1]) / 2, { a: a * clamp(v / 2), ms: 40, col: CV });
  else if (o.label !== false) tag(`v = ${fmt(v, 2)} cm/s`, B[0] + 18, B[1] + 8, { a, size: 30, fill: CV, align: 'left' });
}
// bảng số nhỏ góc trên bên trái ô kính: t, h, v
function readout(ts, a, o = {}) {
  if (a <= .01) return;
  const P = P2(-60, o.y ?? 47), x = Math.max(56, P[0] - 20), y = P[1] - 52;
  const st = { w: 700, font: MONO, align: 'left', a, stroke: 'rgba(8,7,10,.85)', sw: 8, shadow: false };
  txt('t = ' + fmt(ts, 2) + ' s', x, y, { ...st, size: 40, fill: o.tcol || C.ink });
  txt('h = ' + fmt(hOf(ts), 2) + ' cm', x, y + 46, { ...st, size: 30, fill: '#ffffff' });
  txt('v = ' + fmt(vOf(ts), 2) + ' cm/s', x, y + 84, { ...st, size: 30, fill: CV });
}

/* ---------- bảng số liệu (thời gian · tốc độ · phần đã che) ---------- */
function hud(t, o) {
  const a = o.a ?? 1; if (a <= .01) return;
  const g = ctx, x = 90, w = 900, y = o.y ?? 1560, h = 186, ts = o.ts;
  glassCard(x, y, w, h, { a, r: 30, goldTop: true });
  const cols = [x + 160, x + 455, x + 745];
  const lab = (s, cx) => txt(s, cx, y + 42, { size: 21, w: 600, font: MONO, fill: C.ink3, ls: 4, a, shadow: false });
  lab('THỜI GIAN', cols[0]); lab('TỐC ĐỘ RÈM', cols[1]); lab('ĐÃ CHE KÍNH', cols[2]);
  let tStr = fmt(ts, 2) + ' s';
  if (o.hide) { const n = Math.floor(t * 18); tStr = '?,' + (o.hide > 1 ? '??' : String(10 + Math.floor(hash(n) * 89)).slice(0, 2)) + ' s'; }
  txt(tStr, cols[0], y + 98, { size: 52, w: 700, font: MONO, fill: o.tcol || C.ink, a, shadow: false });
  txt(fmt(vOf(ts), 2), cols[1] - 34, y + 98, { size: 46, w: 700, font: MONO, fill: CV, a, shadow: false });
  txt('cm/s', cols[1] + 74, y + 104, { size: 24, w: 500, font: MONO, fill: CV, a: a * .85, shadow: false });
  const cov = 100 * fracOf(ts), half = Math.abs(cov - 50) < .15;
  txt(fmt(cov, 1) + '%', cols[2], y + 98, { size: 52, w: 700, font: MONO, fill: half ? C.ok : o.ccol || CCOV, a, shadow: false });
  const bx = x + 46, bw = w - 92, by = y + 146, bh = 16;
  g.save(); g.globalAlpha = a;
  rrect(bx, by, bw, bh, 8); g.fillStyle = 'rgba(127,214,255,.25)'; g.fill();
  if (cov > .3) { rrect(bx, by, Math.max(bh, bw * cov / 100), bh, 8); const gr = g.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#ff8a3d'); gr.addColorStop(1, '#ffd36b'); g.fillStyle = gr; if (half) { g.shadowColor = C.ok; g.shadowBlur = 18; } g.fill(); g.shadowBlur = 0; }
  g.fillStyle = '#ffffff'; g.fillRect(bx + bw / 2 - 2, by - 9, 4, bh + 18);
  g.restore();
}

/* =====================================================================
   5. CLIP GỐC → DỪNG HÌNH → VIỀN Ô KÍNH → PHÓNG VÀO
   ===================================================================== */
const FR = new Map();                                             // khung clip đã nạp: chỉ số → ảnh
// giờ trong clip: chạy thường tới r0, giảm tốc đều về 0 ở r1 (dừng đúng khung 312); khung lẻ = trộn hai khung kề nhau
const clipT = t => { if (t <= CL.r0) return t; if (t >= CL.r1) return CL.fz; const u = t - CL.r0; return CL.r0 + u - u * u / (2 * (CL.r1 - CL.r0)); };
// khung 304 → 305: máy trong clip giật mạnh (lệch cả khung) — trộn hai khung này thành ảnh nhòe đôi, nên sang thẳng khung sau như clip gốc
const HARD = new Set([304]);
const frameAt = t => {
  const f = Math.min(CLIP.fr, Math.max(0, clipT(t) * 30)), i = Math.floor(f + 1e-4), k = i < CLIP.fr ? clamp(f - i) : 0;
  return HARD.has(i) ? (k < .5 ? [i, 0] : [i + 1, 0]) : [i, k];
};
const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('thiếu ảnh ' + src)); im.src = src; });
const frameSrc = i => `clip/khung/${String(i).padStart(4, '0')}.jpg`;
async function prepare(t) {
  if (t >= CL.x1 + .05) return;
  const [i, k] = frameAt(t), need = k > .01 ? [i, i + 1] : [i];
  for (const j of need) {
    if (FR.has(j)) continue;
    const im = await loadImg(frameSrc(j)); try { await im.decode(); } catch (e) { /* đã nạp */ }
    FR.set(j, im);
  }
  for (const key of [...FR.keys()]) if (FR.size > 8 && key !== CLIP.fr && !need.includes(key)) FR.delete(key);
}
function drawClip(t) {
  const [i, k] = frameAt(t), im = FR.get(i); if (!im) return;
  const g = ctx, Z = pushOf(t), q = prog(t, CL.fz - .1, CL.r1 + .3);         // q: dịu màu khi dừng hình
  g.save(); g.translate(W / 2, H / 2); g.scale(Z.s, Z.s); g.translate(-Z.cx, -Z.cy);
  if (q > 0) g.filter = `saturate(${(1 - .22 * q).toFixed(3)}) contrast(${(1 + .04 * q).toFixed(3)})`;
  g.drawImage(im, 0, 0, W, H);
  const im2 = k > .01 ? FR.get(i + 1) : null;
  if (im2) { g.globalAlpha = k; g.drawImage(im2, 0, 0, W, H); g.globalAlpha = 1; }
  g.filter = 'none'; g.restore();
  const va = .5 * q;                                                       // tối viền khi dừng hình
  if (va > .005) {
    const vg = g.createRadialGradient(W / 2, H * .45, H * .22, W / 2, H * .5, H * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${va.toFixed(3)})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
}
// viền vàng ô kính: vẽ dần quanh ô kính thật, đi theo cú đẩy máy, rồi biến dần thành cung parabol của mô hình 3D (đúng chỗ trên màn hình) và tắt.
// Hai đường viền chia thành hai nhánh tương ứng — nhánh trên (góc dưới trái → lên → qua đỉnh → xuống góc dưới phải) và bậu cửa (phải → trái) —
// lấy mẫu đều theo độ dài rồi nội suy từng điểm.
function resample(P, n) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const out = []; let j = 1;
  for (let k = 0; k <= n; k++) {
    const s = L[L.length - 1] * k / n; while (j < P.length - 1 && L[j] < s) j++;
    const u = (s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]); out.push([lerp(P[j - 1][0], P[j][0], u), lerp(P[j - 1][1], P[j][1], u)]);
  }
  return out;
}
const OL_N = [120, 60];
const OL_CLIP = [resample([CWIN_SILL[CWIN_SILL.length - 1], ...CWIN_TOP, CWIN_SILL[0]], OL_N[0]), resample(CWIN_SILL, OL_N[1])];
const OL_ARC = (() => { const A = OPEN_C.slice().reverse(); return [A, [A[A.length - 1], A[0]]]; })();   // cung (trái → phải), bậu (phải → trái), cm
function outlineAt(t) {
  const Z = pushOf(t), m = smoother(prog(t, CL.m0, CL.m1));
  const scr = ([x, y]) => [W / 2 + (x - Z.cx) * Z.s, H / 2 + (y - Z.cy) * Z.s];
  const out = [];
  OL_CLIP.forEach((Cc, c) => {
    const A = m > 0 ? resample(OL_ARC[c].map(([x, y]) => proj(G3(x, y, OPEN_N[0], _g))), OL_N[c]) : null;
    Cc.forEach((p, k) => {
      if (c === 1 && k === 0) return;                                       // điểm đầu bậu = điểm cuối nhánh trên
      const a = scr(p); out.push(A ? [lerp(a[0], A[k][0], m), lerp(a[1], A[k][1], m)] : a);
    });
  });
  return out;
}
function drawIntroOutline(t) {
  const oa = prog(t, CL.ol0 - .05, CL.ol0 + .2) * (1 - smoother(prog(t, CL.m1, CL.oE)));
  if (oa <= .01) return;
  const g = ctx, P = outlineAt(t), d = ease(prog(t, CL.ol0, CL.ol1));
  g.save();
  g.globalAlpha = oa * (.10 + .06 * Math.sin(t * 9)) * clamp(d * 1.5) * (1 - prog(t, CL.x0, CL.m1));   // phủ nhẹ mặt kính (tắt khi 3D nở)
  pathOf(P, true); g.fillStyle = CWIN; g.fill();
  P.push(P[0]);
  let tot = 0; const L = [0]; for (let i = 1; i < P.length; i++) { tot += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(tot); }
  const lim = tot * d; g.globalAlpha = oa; g.strokeStyle = CWIN; g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round';
  g.shadowColor = CWIN; g.shadowBlur = 22;
  g.beginPath(); g.moveTo(P[0][0], P[0][1]);
  let hx = P[0][0], hy = P[0][1];
  for (let i = 1; i < P.length; i++) {
    if (L[i] <= lim) { g.lineTo(P[i][0], P[i][1]); hx = P[i][0]; hy = P[i][1]; continue; }
    const k = (lim - L[i - 1]) / Math.max(1e-9, L[i] - L[i - 1]); hx = lerp(P[i - 1][0], P[i][0], k); hy = lerp(P[i - 1][1], P[i][1], k); g.lineTo(hx, hy); break;
  }
  g.stroke(); g.restore();
  if (d > 0 && d < 1) dot(hx, hy, '#fff4d6', 8, oa, 1);                     // chấm sáng chạy theo đầu nét
  const la = oa * prog(t, CL.ol0 + .45, CL.ol0 + .8) * (1 - prog(t, CL.z0 + .2, CL.z0 + .7));
  if (la > .01) {
    const Z = pushOf(t), sx = W / 2 + (840 - Z.cx) * Z.s, sy = H / 2 + (400 - Z.cy) * Z.s;
    pill('Ô KÍNH SAU', sx, sy, { size: 30, w: 800, font: MONO, ls: 3, color: '#141210', bg: C.goldS, border: C.goldS, a: la, sc: lerp(1.3, 1, eBack(prog(t, CL.ol0 + .45, CL.ol0 + .85))) });
  }
}
// khoang xe 3D nở ra từ ô kính: mặt nạ tròn mép mềm, tâm ở giữa ô kính (đi theo cú đẩy máy), lan tới mọi góc khung
const REV = mkCanvas(), revx = REV.getContext('2d');
const revealOf = t => { const x = prog(t, CL.x0, CL.x1); return t < CL.x0 ? 0 : x * x * (3 - 2 * x); };
function revealed(t, rv) {
  const Z = pushOf(t), ox = W / 2 + (ZC[0] - Z.cx) * Z.s, oy = H / 2 + (ZC[1] - Z.cy) * Z.s, F = 460;
  const D = Math.max(Math.hypot(ox, oy), Math.hypot(W - ox, oy), Math.hypot(ox, H - oy), Math.hypot(W - ox, H - oy)), R = rv * (D + F);
  const m = revx; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'copy'; m.drawImage(glc, 0, 0);
  m.globalCompositeOperation = 'destination-in';
  const gr = m.createRadialGradient(ox, oy, Math.max(0, R - F), ox, oy, Math.max(1, R));
  [[0, 1], [.25, .84], [.5, .5], [.75, .16], [1, 0]].forEach(([o, a]) => gr.addColorStop(o, `rgba(0,0,0,${a})`));
  m.fillStyle = gr; m.fillRect(0, 0, W, H);
  m.globalCompositeOperation = 'source-over';
  return REV;
}
// phụ đề lời thoại gốc
function drawClipSubs(t) {
  for (const [t0, t1, l1, l2] of CLIP_SUB) {
    if (t < t0 - .05 || t > t1 + .1) continue;
    const a = clamp(prog(t, t0 - .05, t0 + .12)) * (1 - prog(t, t1 - .02, t1 + .1)) * (1 - prog(t, CL.z0, CL.z0 + .3));
    if (a <= .01) continue;
    const ys = l2 ? [1640, 1712] : [1690];
    [l1, l2].forEach((s, i) => { if (s) txt(s, W / 2, ys[i], { size: 46, w: 700, fill: '#ffffff', stroke: 'rgba(8,7,10,.9)', sw: 10, shadow: 'rgba(0,0,0,.6)', blur: 16, a }); });
  }
  // dòng giới thiệu video gốc (góc dưới trái, ngay khi vào)
  const ia = prog(t, .25, .65) * (1 - prog(t, 3.0, 3.5));
  if (ia > .01) pill('VIDEO GỐC · TIẾNG GỐC', W / 2, 1532, { size: 26, w: 700, font: MONO, ls: 3, color: C.goldS, border: 'rgba(241,220,171,.6)', bg: 'rgba(14,13,15,.72)', a: ia });
}

/* =====================================================================
   6. MỞ ĐẦU 3D: bấm nút → rèm chạy nhanh rồi chậm → tua lại → che đúng nửa: mấy giây? → 4 giây? SAI!
   ===================================================================== */
function pressFx(t, a = 1) {                                      // ngón tay chạm nút rèm (vòng sáng loang)
  for (const tp of PRESSES) {
    if (t < tp - .35 || t > tp + .7) continue;
    const B = proj(car.anchor('btn', _g)); if (B[0] < -50 || B[0] > W + 50 || B[1] < -50 || B[1] > H + 50) continue;
    const g = ctx, ap = a * Math.min(eOut(prog(t, tp - .35, tp - .15)), 1 - prog(t, tp + .45, tp + .7));
    const press = prog(t, tp - .08, tp) * (1 - prog(t, tp + .12, tp + .25));
    g.save(); g.globalAlpha = ap;
    g.shadowColor = 'rgba(241,220,171,.7)'; g.shadowBlur = 22;
    g.fillStyle = `rgba(255,252,245,${.18 + .25 * press})`; g.beginPath(); g.arc(B[0], B[1], 30 * (1 - .15 * press), 0, 7); g.fill();
    g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = `rgba(255,250,240,${.75 + .2 * press})`; g.stroke();
    const q = prog(t, tp, tp + .55);
    if (q > 0 && q < 1) { g.globalAlpha = ap * (1 - q); g.strokeStyle = C.goldS; g.lineWidth = 4; g.beginPath(); g.arc(B[0], B[1], lerp(30, 110, eOut(q)), 0, 7); g.stroke(); }
    g.restore();
  }
}
function drawHook(t) {
  const ts = simT(t), h = hOf(ts);
  // lớp toán trên ô kính (lượt 2: tô phần đã che / còn hở)
  const fa = prog(t, HK.rw1 - .1, HK.rw1 + .4) * (1 - prog(t, P_DE - .3, P_DE + .2));
  fillReg(covPts(h), CCOV, .42 * fa); fillReg(uncPts(h), CUNC, .30 * fa);
  strokeOpen(CWIN, 4, .9 * fa);
  const ha = prog(t, HK.run0 + .2, HK.run0 + .6) * (1 - prog(t, P_DE - .3, P_DE));
  hLine(h, ha * (t < HK.rw0 || t > HK.rw1 ? 1 : .4), { label: false });
  if (t > HK.run0 && t < HK.rw0 + .1) vArrow(ts, prog(t, HK.run0 + .3, HK.run0 + .7) * (1 - prog(t, HK.rw0 - .2, HK.rw0 + .05)));
  pressFx(t);
  // nhãn hai miền lúc dừng đúng nửa
  const la = prog(t, HK.stop + .1, HK.stop + .45) * (1 - prog(t, HK.go0, HK.go0 + .25));
  if (la > .01) {
    const A = P2(0, h * .45), B = P2(0, h + (HGT - h) * .4);
    vpill('đã che 50%', A[0], A[1], CCOV, la, { size: 30 }); vpill('còn hở 50%', B[0], B[1], CUNC, la, { size: 30 });
  }
  const l4 = prog(t, HK.go1 - .1, HK.go1 + .25) * (1 - prog(t, P_DE - .3, P_DE));
  if (l4 > .01) {
    const A = P2(0, h * .45), B = P2(halfW(h + 3) * .2, h + (HGT - h) * .45);
    vpill('đã che 87,5%', A[0], A[1], CCOV, l4, { size: 30 }); vpill('12,5%', B[0], B[1], CUNC, l4, { size: 26 });
  }
  // chữ phía trên
  const out = 1 - prog(t, P_DE - .35, P_DE + .05);
  const p1 = eOut(prog(t, cH.a - .1, cH.a + .45)), q1 = ease(prog(t, cH.b - .35, cH.b)), a1 = p1 * (1 - q1) * out;
  if (a1 > .01) {
    const dy = (1 - p1) * 40 - q1 * 30;
    band(470 + dy, 190, a1, .5);
    txt('Rèm chạy', W / 2, 402 + dy, { size: 50, w: 600, a: a1, blur: 22 });
    txt('NHANH rồi CHẬM DẦN', W / 2, 494 + dy, { size: 80, w: 800, gold: true, a: a1, sc: lerp(1.25, 1, eBack(prog(t, cH.a + .05, cH.a + .6))), blur: 30 });
    const s2 = eOut(prog(t, cH.a + 1.6, cH.a + 2.1));
    txt('ô kính hẹp dần lên đỉnh', W / 2, 580 + dy + (1 - s2) * 20, { size: 46, w: 600, fill: C.ink2, a: a1 * s2, blur: 22 });
  }
  const p2 = eOut(prog(t, cH.b - .1, cH.b + .45)), q2 = ease(prog(t, cH.c - .3, cH.c + .05)), a2 = p2 * (1 - q2) * out;
  if (a2 > .01) {
    const dy = (1 - p2) * 40;
    band(470 + dy, 200, a2, .55);
    txt('Sau bao nhiêu giây rèm che', W / 2, 396 + dy, { size: 50, w: 600, a: a2, blur: 22 });
    const pulse = t > HK.stop ? .03 * Math.sin((t - HK.stop) * 8) : 0;
    txt('ĐÚNG MỘT NỬA', W / 2, 492 + dy, { size: 92, w: 800, gold: true, a: a2, sc: lerp(1.3, 1, eBack(prog(t, cH.b + .1, cH.b + .65))) * (1 + pulse), blur: 30 });
    txt('ô kính?', W / 2, 580 + dy, { size: 50, w: 600, a: a2, blur: 22 });
  }
  const p3 = eOut(prog(t, cH.c - .05, cH.c + .4)), a3 = p3 * out;
  if (a3 > .01) {
    band(470, 200, a3, .55);
    txt('4 giây?', W / 2, 440 + (1 - p3) * 30, { size: 100, w: 800, fill: CT, a: a3, sc: lerp(1.3, 1, eBack(prog(t, cH.c, cH.c + .5))), blur: 30 });
    txt('nửa thời gian thì che nửa kính?', W / 2, 540 + (1 - p3) * 30, { size: 44, w: 600, fill: C.ink2, a: a3, blur: 22 });
  }
  stampTxt('SAI!', W / 2, 1310, t, HK.stamp, P_DE - .1, { size: 150, rot: -.14 });
  // bảng số liệu
  const hA = prog(t, HK.run0 - .3, HK.run0 + .2) * out;
  const hide = t > HK.rw1 && t < HK.go0 ? (t > HK.stop ? 2 : 1) : 0;
  hud(t, { ts, a: hA, y: 1560, hide, tcol: t > HK.go0 ? CT : t > HK.stop ? C.goldS : C.ink, ccol: t > HK.go0 ? CT : CCOV });
  // chip "vào mô phỏng 3D"
  const ma = prog(t, CL.pl - .1, CL.pl + .35) * (1 - prog(t, cH.a - .2, cH.a + .2));
  if (ma > .01) pill('VÀO MÔ PHỎNG 3D', W / 2, 1480, { size: 32, w: 800, font: MONO, ls: 4, color: '#141210', bg: C.goldS, border: C.goldS, a: ma, sc: lerp(1.12, 1, ease(prog(t, CL.pl - .1, CL.pl + .45))) });
  // tua lại
  const ra = prog(t, HK.rw0, HK.rw0 + .1) * (1 - prog(t, HK.rw1 - .05, HK.rw1 + .1));
  if (ra > .01) {
    const g = ctx; g.save(); g.globalAlpha = ra * .5;
    for (let i = 0; i < 9; i++) { const y = (hash(i * 7.3 + Math.floor(t * 30)) * H) | 0; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y, W, 2 + 3 * hash(i)); }
    g.restore();
    const tx = W / 2 + 40, ty = 1450;
    txt('TUA LẠI', tx, ty, { size: 44, w: 800, font: MONO, fill: '#ffffff', a: ra, stroke: 'rgba(8,7,10,.8)', sw: 8, shadow: false, ls: 4 });
    g.save(); g.globalAlpha = ra; g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(8,7,10,.8)'; g.lineWidth = 5; g.lineJoin = 'round';
    for (const dx of [0, 30]) { const x0 = tx - 150 + dx; g.beginPath(); g.moveTo(x0 + 30, ty - 20); g.lineTo(x0, ty); g.lineTo(x0 + 30, ty + 20); g.closePath(); g.stroke(); g.fill(); }
    g.restore();
  }
}

/* =====================================================================
   7. ĐỀ BÀI: thẻ đề trong clip (tô sáng từng ý) + ô kính nhìn thẳng, số đo, rèm chạy 8 giây
   Ảnh clip/the-de.png (1570 × 673); hình vẽ trong thẻ đúng tỉ lệ (≈ 4,3 px/cm).
   ===================================================================== */
const DE_IMG = { img: null };
const CR = { x0: 8, y0: 22, w: 1554, h: 626 };                    // phần thẻ trắng trong ảnh (bỏ viền tối, góc bo)
const DCARD = { x: 40, y: 380, w: 1000 }; DCARD.s = DCARD.w / CR.w; DCARD.h = CR.h * DCARD.s;
// dòng chữ cần tô (đường giữa dòng, px ảnh gốc): [x0, y0, x1, y1]
const DE_HL = {
  day: [[452, 56, 1243, 56]],
  cung: [[1252, 56, 1542, 56], [28, 98, 1036, 98]],
  v: [[1044, 98, 1542, 98], [28, 140, 1542, 140]],
  t8: [[906, 182, 1440, 182]],
  hoi: [[28, 270, 1542, 270], [28, 312, 372, 312]],
};
const segLen = s => Math.hypot(s[2] - s[0], s[3] - s[1]);
function drawHL(segs, u, a, X, Y, s) {                           // bút dạ quang: nhân màu vàng lên nền giấy
  const tot = segs.reduce((q, sg) => q + segLen(sg), 0); let rem = tot * u;
  const g = ctx; g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffd24a';
  for (const sg of segs) {
    if (rem <= 0) break;
    const L = segLen(sg), k = Math.min(1, rem / L), hh = 19; rem -= L;
    const x1 = lerp(sg[0], sg[2], k);
    g.fillRect(X + (sg[0] - CR.x0) * s, Y + (sg[1] - hh - CR.y0) * s, (x1 - sg[0]) * s, 2 * hh * s);
  }
  g.restore();
}
function drawDe(t) {
  const ts = simT(t), h = hOf(ts);
  const fin = prog(t, P_DE - .1, P_DE + .5), fout = 1 - prog(t, P_CHON - .4, P_CHON + .1), A = fin * fout;
  // nét toán trên ô kính
  const da = ease(prog(t, cD.day + .1, cD.day + .9));
  strokeBase(CWIN, 5, A, da);
  dimBase(A * prog(t, cD.day + .2, cD.day + .5), prog(t, cD.day + .3, cD.day + 1.2));
  const ca = ease(prog(t, cD.cung + .15, cD.cung + 1.6));
  strokeOpen(CWIN, 5, A, ca);
  if (ca > .98) { const Pk = P2(0, 40); dot(Pk[0], Pk[1], CWIN, 9, A * prog(t, cD.cung + 1.5, cD.cung + 1.8), 1); }
  dimHgt(A * prog(t, cD.cung + 1.7, cD.cung + 2.0) * (1 - prog(t, cD.v + .1, cD.v + .5)), prog(t, cD.cung + 1.8, cD.cung + 2.6));
  // rèm chạy: nét mép rèm, mũi tên vận tốc, đồng hồ
  const ra = A * prog(t, DE.run0 - .3, DE.run0 + .2) * (1 - prog(t, cD.hoi, cD.hoi + .4));
  hLine(h, ra, { label: false });
  if (t < DE.run1 + .2) vArrow(ts, ra * (1 - prog(t, DE.run1 - .3, DE.run1)), { label: 'v' });
  readout(ts, ra, { tcol: t > DE.run1 - .02 ? C.ok : C.ink });
  if (t > DE.run1 - .1 && t < cD.hoi + .5) {
    const Pk = P2(0, 40), q = prog(t, DE.run1, DE.run1 + .5);
    if (q > 0) { V.sparkle(t, DE.run1, Pk[0], Pk[1], 18, .55); vpill('t = 8 s · chạm đỉnh, dừng', Pk[0], Pk[1] - 66, C.ok, A * clamp(q * 2) * (1 - prog(t, cD.hoi, cD.hoi + .4)), { size: 30 }); }
  }
  // câu hỏi: cả ô kính sáng lên, hai nửa?
  const qa = A * prog(t, cD.hoi + .6, cD.hoi + 1.2);
  if (qa > .01) {
    fillReg(WIN_PTS, CWIN, .22 * qa * (.75 + .25 * Math.sin(t * 5)));
    const P = P2(0, 18); vpill('che ½ diện tích: t = ?', P[0], P[1], C.goldS, qa, { size: 34 });
  }
  // thẻ đề (ảnh trong clip)
  if (DE_IMG.img) {
    const [a, dy, sc] = appear(t, DE.card, P_CHON - .05, .6, .65);   // thẻ trắng lớn trên nền tối: mờ dần chậm (.65 s) cho êm
    if (a > .01) {
      const { x, y, w } = DCARD, s = DCARD.s, hh = DCARD.h, g = ctx, Y = y + dy;
      g.save(); g.translate(x + w / 2, Y + hh / 2); g.scale(sc, sc); g.translate(-(x + w / 2), -(Y + hh / 2));
      g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 50; g.shadowOffsetY = 18;
      rrect(x, Y, w, hh, 22); g.fillStyle = '#ffffff'; g.fill(); g.shadowColor = 'transparent';
      g.save(); rrect(x, Y, w, hh, 22); g.clip();
      g.drawImage(DE_IMG.img, CR.x0, CR.y0, CR.w, CR.h, x, Y, w, hh);
      for (const [k, c0] of [['day', cD.day], ['cung', cD.cung], ['v', cD.v], ['t8', cD.t8], ['hoi', cD.hoi]])
        drawHL(DE_HL[k], ease(prog(t, c0 + .05, c0 + 1.25)), .85, x, Y, s);
      g.restore();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(241,220,171,.6)'; rrect(x, Y, w, hh, 22); g.stroke();
      g.restore();
      txt('ĐỀ BÀI TRONG VIDEO GỐC', x + 22, Y - 22, { size: 22, w: 600, font: MONO, fill: C.gold, ls: 4, align: 'left', a, shadow: false });
    }
  }
  // thẻ công thức (chữ to, đọc rõ trên điện thoại)
  shadeBottom(1330, A * prog(t, cD.v - .2, cD.v + .3));
  fcard(t, 1440, [
    { t: cD.v + .1, s: 'Mép rèm $\\parallel$ cạnh đáy · ' + cm('v(t) = 10 - 1{,}25t', 'v') + ' (cm/s)', size: 34, ms: 40 },
    { t: cD.t8 + .1, s: '$t \\in [0;\\,8]$ · $t = 8$: rèm chạm đỉnh kính rồi dừng', size: 34, ms: 40 },
    { t: cD.hoi + .1, s: 'Sau bao nhiêu giây rèm che [[đúng một nửa]] kính?', size: 36, ms: 40, box: 'goldS' },
  ], P_CHON - .05);
}

/* =====================================================================
   8. BẠN CHỌN? (bốn phương án — cách đặt đáp án của video)
   ===================================================================== */
const OPTS = [['A', '1,48 s'], ['B', '1,65 s'], ['C', '2,34 s'], ['D', '4,00 s']];
function drawChon(t) {
  const g = ctx, dk = prog(t, P_CHON, P_CHON + .6) * (1 - prog(t, P_B1 - .3, P_B1 + .2));
  shadeBottom(880, dk, .8);
  const ts = simT(t), h = hOf(ts);
  fillReg(covPts(h), CCOV, .32 * dk); fillReg(uncPts(h), CUNC, .22 * dk);
  OPTS.forEach(([L, v], i) => {
    const t0 = cC.abc + .05 + i * .95, [a, dy, sc] = appear(t, t0, null, .5); if (a <= .01) return;
    const x = i % 2 ? 560 : 80, y = 1130 + Math.floor(i / 2) * 176 + dy * .5, w = 440, hh = 148;
    g.save(); g.translate(x + w / 2, y + hh / 2); g.scale(sc, sc); g.translate(-(x + w / 2), -(y + hh / 2));
    glassCard(x, y, w, hh, { a, r: 30, goldTop: true });
    const gr = g.createLinearGradient(x + 34, 0, x + 106, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
    g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x + 76, y + hh / 2, 40, 0, 7); g.fill(); g.restore();
    txt(L, x + 76, y + hh / 2 + 2, { size: 44, w: 800, fill: '#141210', a, shadow: false, sc });
    txt(v, x + 140, y + hh / 2 + 2, { size: 58, w: 700, font: MONO, align: 'left', a, sc });
  });
  const pc = prog(t, cC.cmt, cC.cmt + .45);
  if (pc > 0) pill('BÌNH LUẬN: A, B, C hay D?', W / 2, 1560, { size: 38, w: 800, color: '#141210', bg: C.goldS, border: C.goldS, a: clamp(pc * 2) * (1 - prog(t, P_B1 - .3, P_B1)), sc: lerp(1.4, 1, eBack(pc)) * (1 + .03 * Math.sin(t * 7)) });
}

/* =====================================================================
   9. BƯỚC 1 → 4 (nét toán trên ô kính + thẻ công thức)
   ===================================================================== */
// đồ thị vận tốc: diện tích dưới đồ thị = quãng đường mép rèm đi được = h(t)
function vGraph(t, ts, a, y0 = 1060) {
  if (a <= .01) return;
  const x = 90, w = 900, hh = 420, g = ctx;
  glassCard(x, y0, w, hh, { a, r: 30, goldTop: true });
  const X = s => x + 120 + s * 90, Y = v => y0 + hh - 86 - v * 25;
  g.save(); g.globalAlpha = a;
  // miền dưới đồ thị tới t
  if (ts > .01) {
    g.beginPath(); g.moveTo(X(0), Y(0)); for (let i = 0; i <= 60; i++) { const s = ts * i / 60; g.lineTo(X(s), Y(vOf(s))); } g.lineTo(X(ts), Y(0)); g.closePath();
    const gr = g.createLinearGradient(0, Y(10), 0, Y(0)); gr.addColorStop(0, 'rgba(255,182,72,.75)'); gr.addColorStop(1, 'rgba(255,140,60,.35)'); g.fillStyle = gr; g.fill();
  }
  // trục
  g.strokeStyle = 'rgba(236,230,218,.8)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(8.55), Y(0)); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(11.4)); g.stroke();
  g.restore();
  arrowHead(X(8.62), Y(0), 0, 'rgba(236,230,218,.9)', a, 16); arrowHead(X(0), Y(11.5), -PI / 2, 'rgba(236,230,218,.9)', a, 16);
  for (const s of [2, 4, 6, 8]) { seg2([X(s), Y(0) - 7], [X(s), Y(0) + 7], C.ink2, 2, a); txt(String(s), X(s), Y(0) + 30, { size: 26, w: 500, font: MONO, fill: C.ink2, a, shadow: false }); }
  for (const v of [5, 10]) { seg2([X(0) - 7, Y(v)], [X(0) + 7, Y(v)], C.ink2, 2, a); txt(String(v), X(0) - 18, Y(v) + 1, { size: 26, w: 500, font: MONO, fill: C.ink2, align: 'right', a, shadow: false }); }
  txt('0', X(0) - 18, Y(0) + 18, { size: 26, w: 500, font: MONO, fill: C.ink2, align: 'right', a, shadow: false });
  txt('t (s)', X(8.55), Y(0) - 28, { size: 26, w: 600, font: MONO, fill: C.ink2, align: 'right', a, shadow: false });
  txt('v (cm/s)', X(0) + 18, Y(11.3), { size: 26, w: 600, font: MONO, fill: C.ink2, align: 'left', a, shadow: false });
  // đường v(t)
  g.save(); g.globalAlpha = a; g.strokeStyle = CV; g.lineWidth = 5; g.shadowColor = CV; g.shadowBlur = 14;
  g.beginPath(); g.moveTo(X(0), Y(10)); g.lineTo(X(8), Y(0)); g.stroke(); g.restore();
  mtag('v(t) = 10 - 1{,}25t', X(5.2), Y(6.9), { a, ms: 36, col: CV, align: 'left' });
  // điểm hiện tại + nhãn diện tích
  if (ts > .01) {
    seg2([X(ts), Y(vOf(ts))], [X(ts), Y(0)], '#ffffff', 2.5, a, [8, 6]);
    dot(X(ts), Y(vOf(ts)), CV, 9, a, .8);
    const cx = X(Math.min(ts, 7.6) * .45), cy = Y(Math.min(4.4, vOf(ts) * .42 + .4));
    if (ts > 1.2) mtag(`h = ${fmt(hOf(ts), 2)}`, cx, cy, { a, ms: 36, col: '#ffffff' });
  }
  txt('diện tích dưới đồ thị = quãng đường rèm đi', x + w / 2, y0 + hh - 30, { size: 26, w: 500, fill: C.ink2, a, shadow: false });
}
// mũi tên độ cao h: từ cạnh đáy lên mép rèm
function hDim(h, a, x = -9) {
  if (a <= .01 || h < 1.2) return;
  const B = P2(x, .5), T = P2(x, h - .5);
  seg2(B, T, '#ffffff', 3, a); arrowHead(T[0], T[1], -PI / 2, '#ffffff', a, 13); arrowHead(B[0], B[1], PI / 2, '#ffffff', a, 13);
  const M = P2(x - 1.5, h / 2); mtag('h', M[0] - 12, M[1], { a: a * clamp((h - 3) / 3), ms: 40, align: 'right' });
}
function drawB1(t) {
  const ts = simT(t), h = hOf(ts), A = prog(t, P_B1 - .2, P_B1 + .4) * (1 - prog(t, P_B2 - .4, P_B2 + .1));
  strokeOpen(CWIN, 4, .8 * A);
  const la = A * prog(t, c1.mep + .2, c1.mep + .6);
  hLine(h, la, { label: false }); hDim(h, la);
  if (ts > .02 && ts < 7.98) vArrow(ts, A * prog(t, c1.mep + .4, c1.mep + .8), { label: 'v' });
  readout(ts, la, { tcol: ts > 7.98 ? C.ok : C.ink });
  // mép rèm song song cạnh đáy: hai dấu ∥
  const pa = A * prog(t, c1.mep + .5, c1.mep + 1.0) * (1 - prog(t, c1.tp, c1.tp + .5));
  if (pa > .01) { const P = P2(halfW(h) * .5, h), Q = P2(30, 0); parMark(P[0], P[1], pa); parMark(Q[0], Q[1], pa); }
  vGraph(t, ts, A * prog(t, c1.tp - .2, c1.tp + .4), 1000);
  if (t > c1.kt - .05) { const Pk = P2(0, 40); V.sparkle(t, c1.kt, Pk[0], Pk[1], 18, .5); }
  shadeBottom(1380, A);
  fcard(t, 1448, [
    { t: c1.mep + .1, s: 'Mép rèm $\\parallel$ cạnh đáy $\\Rightarrow$ chỉ cần độ cao $h(t)$', size: 34, ms: 40 },
    { t: c1.tp + .1, s: '$h(t) = \\displaystyle\\int_0^t v = ' + cg('10t - 0{,}625t^2', 'cov') + '$', size: 34, ms: 42, box: 'goldS' },
    { t: c1.kt + .1, s: '$h(8) = 40$ · $v(8) = 0$: chạm đỉnh, dừng êm', size: 34, ms: 40, box: 'ok' },
  ], P_B2 - .05);
}
function drawB2(t) {
  const A = prog(t, P_B2 - .2, P_B2 + .4) * (1 - prog(t, P_B3 - .4, P_B3 + .1));
  const ax = ease(prog(t, c2.truc + .1, c2.truc + 1.2));
  axes2(A, ax); axesLabels(A * prog(t, c2.truc + 1.0, c2.truc + 1.4));
  const oa = ease(prog(t, c2.pt + .1, c2.pt + 1.5));
  strokeBase(CWIN, 5, A * prog(t, P_B2, P_B2 + .5));
  { const O = openParts(); if (O) strokeScr([...O.left.slice().reverse(), ...O.right.slice(1)], CWIN, 5, A, oa); }
  const la = A * prog(t, c2.pt + 1.3, c2.pt + 1.7);
  if (la > .01) {
    const P = P2(31, yArc(31) + 3); mtag('y = 40 - \\dfrac{x^2}{90}', P[0] + 10, P[1] - 30, { a: la, ms: 40, col: CWIN, align: 'left' });
    const L = P2(-60, 0), R = P2(60, 0), Tp = P2(0, 40);
    mtag('-60', L[0] + 4, L[1] + 34, { a: la, ms: 32 }); mtag('60', R[0] - 4, R[1] + 34, { a: la, ms: 32 }); mtag('(0;\\,40)', Tp[0] + 62, Tp[1] - 22, { a: la, ms: 34, col: CWIN });
    for (const P0 of [L, R, Tp]) dot(P0[0], P0[1], CWIN, 7, la);
  }
  const sa = A * prog(t, c2.S + .1, c2.S + .6);
  fillReg(WIN_PTS, CWIN, .30 * sa * (.85 + .15 * Math.sin(t * 4)));
  if (sa > .01) { const P = P2(0, 15); vpill('S = 3200 cm²', P[0], P[1], C.goldS, sa, { size: 34 }); }
  const na = A * prog(t, c2.nua + .1, c2.nua + .5);
  if (na > .01) { const P = P2(0, 15); vpill('½ S = 1600 cm²', P[0], P[1] + 62, C.ok, na, { size: 30 }); }
  shadeBottom(1150, A);
  fcard(t, 1230, [
    { t: c2.truc + .1, s: 'Gốc $O$ giữa cạnh đáy · $Oy$ là trục đối xứng', size: 34, ms: 40 },
    { t: c2.pt + .1, s: 'Cung parabol: ' + cm('y = 40 - \\dfrac{x^2}{90}', 'win'), size: 34, ms: 42 },
    { t: c2.S + .1, s: '$S = \\displaystyle\\int_{-60}^{60}\\!\\left(40 - \\frac{x^2}{90}\\right)dx = ' + cg('3200') + '$ cm²', size: 34, ms: 42, box: 'goldS' },
    { t: c2.nua + .1, s: 'Một nửa: $\\dfrac{S}{2} = ' + cg('1600', 'ok') + '$ cm²', size: 34, ms: 42, box: 'ok' },
  ], P_B3 - .05);
}
function drawB3(t) {
  const ts = simT(t), h = hOf(ts), A = prog(t, P_B3 - .2, P_B3 + .4) * (1 - prog(t, P_B4 - .4, P_B4 + .1));
  axes2(A * .55); strokeOpen(CWIN, 3.5, .6 * A);
  const ua = A * prog(t, c3.con + .3, c3.con + .8);
  fillReg(uncPts(h), CUNC, .34 * ua);
  { const U = regScr(uncPts(h)); if (U.length > 2) strokeScr([...U, U[0], U[1]], CUNC, 4.5, ua); }
  hLine(h, A * prog(t, c3.con + .2, c3.con + .6), { label: false });
  // chiều cao 40 − h của parabol con
  const da = ua * prog(t, c3.con + 1.4, c3.con + 1.8) * (1 - prog(t, c3.thay + .1, c3.thay + .45));
  if (da > .01) {
    const B = P2(0, h + .4), T = P2(0, 39.6);
    seg2(B, T, '#ffffff', 3, da); arrowHead(T[0], T[1], -PI / 2, '#ffffff', da, 13); arrowHead(B[0], B[1], PI / 2, '#ffffff', da, 13);
    const M = P2(1.5, (h + 40) / 2); mtag('40 - h', M[0] + 8, M[1], { a: da, ms: 36, col: '#ffffff', align: 'left' });
  }
  // cả ô kính co lại (giữ đỉnh): cao × k, rộng × √k → trùng khít phần còn hở
  const mk = ease(prog(t, c3.con + 2.6, c3.con + 4.4)), ma = A * prog(t, c3.con + 2.3, c3.con + 2.6) * (1 - prog(t, c3.tp2 + 2.5, c3.tp2 + 3.0));
  if (ma > .01) {
    const k = lerp(1, (HGT - h) / HGT, mk), sk = Math.sqrt(k);
    const P = [[-60, 0], ...arcSeg(-60, 60, 100), [-60, 0]].map(([x, y]) => [x * sk, HGT - (HGT - y) * k]);
    strokeCm(P, '#ffffff', 3.5, ma, 1, { dash: [12, 8] });
    const C0 = P2(0, 52);
    if (mk > .98) chipM(C0[0], C0[1], 'cao $\\times k$, rộng $\\times\\sqrt{k}$ $\\Rightarrow$ $S \\times k^{3/2}$', ma * prog(t, c3.con + 4.3, c3.con + 4.7), { size: 30, ms: 36, mc: C.ink });
  }
  const la = A * prog(t, c3.thay + .5, c3.thay + .9);
  if (la > .01) {
    const P = P2(0, h + (HGT - h) * .36);
    vpill('S_hở = ' + fmt(areaAbove(h), 0) + ' cm²', P[0], P[1], CUNC, la * clamp((HGT - h - 6) / 4), { size: 28 });
    const Q = P2(-60, 46); txt('t = ' + fmt(ts, 2) + ' s', Q[0] + 8, Q[1] - 30, { size: 38, w: 700, font: MONO, fill: C.ink, align: 'left', a: la, stroke: 'rgba(8,7,10,.8)', sw: 8, shadow: false });
  }
  shadeBottom(1150, A);
  fcard(t, 1230, [
    { t: c3.con + .1, s: 'Phần còn hở: [[parabol con]], cùng đỉnh, cao $40 - h$', size: 34, ms: 40 },
    { t: c3.tp2 + .1, s: '$S_{hở} = ' + cg('3200\\left(\\dfrac{40 - h}{40}\\right)^{3/2}', 'unc') + '$', size: 34, ms: 42, box: 'ice' },
    { t: c3.thay + .1, s: '$40 - h = 0{,}625\\,(8 - t)^2$', size: 34, ms: 42 },
    { t: c3.gon + .1, s: '$S_{hở}(t) = ' + cg('3200\\left(1 - \\dfrac{t}{8}\\right)^{3}', 'unc') + '$', size: 34, ms: 42, box: 'ok' },
  ], P_B4 - .05);
}
function drawB4(t) {
  const ts = simT(t), h = hOf(ts), A = prog(t, P_B4 - .2, P_B4 + .4) * (1 - prog(t, P_CA - .4, P_CA + .1));
  strokeOpen(CWIN, 3.5, .6 * A);
  const fa = A * prog(t, c4.pt + .1, c4.pt + .5);
  fillReg(covPts(h), CCOV, .42 * fa); fillReg(uncPts(h), CUNC, .32 * fa);
  hLine(h, A, { s: `h = ${fmt(h, 2)} cm`, col: t > c4.h ? C.goldS : '#ffffff', size: t > c4.h ? 36 : 30 });
  if (fa > .01) {
    const P = P2(0, h * .42), Q = P2(0, h + (HGT - h) * .38), done = t > c4.kq + .9;
    vpill('đã che ' + fmt(S_KINH - areaAbove(h), 0) + ' cm²', P[0], P[1], done ? C.ok : CCOV, fa * clamp(h / 6 - .5), { size: 28 });
    vpill('còn hở ' + fmt(areaAbove(h), 0) + ' cm²', Q[0], Q[1], done ? C.ok : CUNC, fa, { size: 28 });
  }
  if (t > c4.kq + .9) { const S = levelLine(h, '#fff', 0, 0), P = S ? S[1] : P2(halfW(h), h); V.sparkle(t, c4.kq + .9, P[0], P[1], 22, .7); }
  // so chiều cao: 14,80 / 40 ≈ 37%
  const ha = A * prog(t, c4.h + .2, c4.h + .6);
  if (ha > .01) {
    const x = -halfW(h) - 10, B = P2(x, .5), T = P2(x, h - .5), Tt = P2(x, 39.5);
    seg2(B, Tt, 'rgba(236,230,218,.45)', 3, ha, [8, 6]);
    seg2(B, T, C.goldS, 5, ha); arrowHead(T[0], T[1], -PI / 2, C.goldS, ha, 14);
    const M = P2(x + 3, h / 2); tag('≈ 37%', M[0] + 6, M[1], { a: ha, size: 34, fill: C.goldS, align: 'left' });
  }
  stampTxt('ĐÚNG MỘT NỬA!', W / 2, 1060, t, c4.kq + .95, c4.h - .1, { size: 92, fill: '#2fbf71', rot: -.08 });
  shadeBottom(1150, A);
  fcard(t, 1230, [
    { t: c4.pt + .1, s: 'Che đúng nửa $\\iff S_{hở} = 1600$', size: 34, ms: 40 },
    { t: c4.can + .1, s: '$\\left(1 - \\dfrac{t}{8}\\right)^3 = \\dfrac{1}{2} \\iff t = 8\\left(1 - \\dfrac{1}{\\sqrt[3]{2}}\\right)$', size: 34, ms: 42 },
    { t: c4.kq + .1, s: '$t \\approx ' + cg('1{,}65', 'ok') + '$ s', size: 38, ms: 48, box: 'ok' },
    { t: c4.h + .1, s: '$h \\approx 14{,}80$ cm — chưa tới 40% chiều cao kính', size: 34, ms: 40 },
  ], P_CA - .05);
}

/* =====================================================================
   10. CASIO (fx-580VN X): MENU 1 → nhập phương trình → SHIFT CALC (SOLVE)
   ===================================================================== */
const EQ = '10X-0.625X²=40-40÷∛(4)';
const KEYS = [[c5.nhap + .3, 'MENU'], [c5.nhap + .8, '1'],
  ...Array.from({ length: 12 }, (_, i) => [c5.nhap + 1.15 + i * .42, ['1', '0', 'ALPHA', '−', '0', '.', '6', '2', '5', '=', '4', '÷'][i]]),
  [c5.solve + .15, 'SHIFT'], [c5.solve + .4, 'CALC'], [c5.solve + .95, '0'], [c5.solve + 1.25, '='],
  [c5.loai + .35, 'SHIFT'], [c5.loai + .6, 'CALC'], [c5.loai + 1.0, '1'], [c5.loai + 1.15, '0'], [c5.loai + 1.45, '=']];
const KEY_SET = new Set(KEYS.map(k => k[1]));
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
  const bx = 200, by = 372, bw = 680, bh = 950, g = ctx, T = c5;
  g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
  const bg = g.createLinearGradient(bx, by, bx + bw, by + bh); bg.addColorStop(0, '#2d323a'); bg.addColorStop(1, '#16191d');
  rrect(bx, by, bw, bh, 70); g.fillStyle = bg; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.08)'; g.stroke(); g.restore();
  txt('CASIO', bx + 64, by + 62, { size: 34, w: 700, ls: 6, fill: '#dfe3e8', align: 'left', shadow: false });
  txt('fx-580VN X', bx + bw - 64, by + 64, { size: 24, w: 600, font: MONO, fill: '#9aa3ad', align: 'right', shadow: false });
  const lx = bx + 52, ly = by + 112, lw = bw - 104, lh = 400;
  rrect(lx - 16, ly - 16, lw + 32, lh + 32, 30); g.fillStyle = '#0d0f12'; g.fill();
  const lg = g.createLinearGradient(0, ly, 0, ly + lh); lg.addColorStop(0, '#cfd6c4'); lg.addColorStop(1, '#bcc4b0');
  rrect(lx, ly, lw, lh, 14); g.fillStyle = lg; g.fill();
  g.save(); rrect(lx, ly, lw, lh, 14); g.clip();
  const ink = '#1d2420', T0 = (s, x, y, o = {}) => txt(s, x, y, { size: o.size || 30, w: o.w || 600, font: MONO, fill: o.fill || ink, align: o.align || 'left', shadow: false });
  g.fillStyle = 'rgba(29,36,32,.12)'; g.fillRect(lx, ly, lw, 40);
  T0('Math', lx + 16, ly + 21, { size: 22, w: 700 });
  const ph = t < T.nhap + .3 ? 0 : t < T.nhap + .8 ? 1 : t < T.solve + .4 ? 2 : t < T.solve + 1.25 ? 3 : t < T.loai + .6 ? 4 : t < T.loai + 1.45 ? 5 : 6;
  if (ph === 0) T0('0', lx + lw - 30, ly + lh - 50, { size: 44, align: 'right' });
  else if (ph === 1) {
    const items = ['1:Calculate', '2:Complex', '3:Base-N', '4:Matrix', '5:Vector', '6:Statistics', '7:Distribution', '8:Table'];
    items.forEach((s, i) => { const cx = lx + 24 + (i % 2) * (lw / 2), cy = ly + 84 + Math.floor(i / 2) * 82, hi = i === 0 && t > T.nhap + .6; if (hi) { g.fillStyle = ink; g.fillRect(cx - 10, cy - 28, lw / 2 - 30, 56); } T0(s, cx, cy, { size: 25, fill: hi ? '#cfd6c4' : ink }); });
  } else if (ph === 2) {
    const rv = prog(t, T.nhap + 1.1, T.nhap + 6.2);
    g.save(); g.beginPath(); g.rect(lx, ly + 60, 24 + (lw - 24) * rv, 300); g.clip();
    mtext('$10X - 0.625X^2 = 40 - \\dfrac{40}{\\sqrt[3]{4}}$', lx + lw / 2, ly + 190, { ms: 38, mc: ink, a: 1 });
    g.restore();
    if (Math.floor(t * 3) % 2 === 0 && rv < 1) { g.fillStyle = ink; g.fillRect(lx + 24 + (lw - 48) * rv, ly + 160, 4, 60); }
  } else if (ph === 3 || ph === 5) {
    T0('Solve for X', lx + 26, ly + 90, { size: 32, w: 700 });
    const tk = ph === 3 ? T.solve + .95 : T.loai + 1.0, v = ph === 3 ? '0' : (t >= T.loai + 1.15 ? '10' : '1');
    T0('X=', lx + 40, ly + 190, { size: 38, w: 700 });
    T0(t >= tk ? v : (ph === 3 ? '0' : '1.650395792'), lx + lw - 40, ly + 190, { size: 38, w: 700, align: 'right' });
  } else {
    const x2 = ph === 6, val = x2 ? '14.34960421' : '1.650395792';
    T0('X=', lx + 30, ly + 110, { size: 40, w: 700 });
    T0(val, lx + lw - 30, ly + 110, { size: 46, w: 700, align: 'right' });
    T0('L−R=', lx + 30, ly + 230, { size: 34, w: 600 });
    T0('0', lx + lw - 30, ly + 230, { size: 38, w: 700, align: 'right' });
    if (x2) {
      const q = prog(t, T.loai + 1.6, T.loai + 1.95);
      if (q > 0) { g.save(); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.beginPath(); g.moveTo(lx + 20, ly + 110); g.lineTo(lerp(lx + 20, lx + lw - 20, q), ly + 110); g.stroke(); g.restore(); }
      if (q > .5) T0('loại: t ∉ [0; 8]', lx + lw / 2, ly + 320, { size: 30, w: 700, fill: '#c0392b', align: 'center' });
    } else if (t > T.solve + 1.3) {
      const q = prog(t, T.solve + 1.35, T.solve + 1.7);
      g.save(); g.globalAlpha = q; g.strokeStyle = '#1e8449'; g.lineWidth = 5; rrect(lx + lw - 330, ly + 74, 310, 74, 12); g.stroke(); g.restore();
    }
  }
  g.restore();
  const k0 = ly + lh + 52, kw = 104, kh = 60, gx = 22, kx0 = bx + (bw - (5 * kw + 4 * gx)) / 2;
  const tp = s => { let r = 0; for (const [tk, ks] of KEYS) if (ks === s && t >= tk) r = tk; return r; };
  [['SHIFT', '#c9a227'], ['ALPHA', '#b23b3b'], ['CALC', null], ['MENU', null], ['ON', null]].forEach(([s, c], i) => key(kx0 + i * (kw + gx), k0, kw, kh, s, t, tp(s), { size: s.length > 3 ? 22 : 26, fc: c || '#e9ecef' }));
  [['7', '8', '9', 'DEL', 'AC'], ['4', '5', '6', '×', '÷'], ['1', '2', '3', '+', '−'], ['0', '.', '=', 'Ans', '∛']].forEach((r, j) =>
    r.forEach((s, i) => key(kx0 + i * (kw + gx), k0 + 80 + j * 68, kw, 54, s, t, tp(s), { size: s.length > 2 ? 22 : 30, c0: j === 0 && i > 2 ? '#5a6a7c' : '#e3e6ea', c1: j === 0 && i > 2 ? '#43505e' : '#c3c8ce', fc: j === 0 && i > 2 ? '#ffffff' : '#1c2026' })));
  fcard(t, 1352, [
    { t: T.nhap + .2, s: '[[MENU]] [[1]]: $10X - 0{,}625X^2 = 40 - \\dfrac{40}{\\sqrt[3]{4}}$', size: 34, ms: 40 },
    { t: T.solve + .2, s: '[[SHIFT]] [[CALC]], $X = 0$ $\\to$ $X \\approx ' + cg('1{,}6504', 'ok') + '$', size: 34, ms: 40, box: 'ok' },
    { t: T.loai + .2, s: 'Nghiệm $X \\approx 14{,}35 \\notin [0;\\,8]$ $\\to$ loại', size: 34, ms: 40, box: 'coral' },
  ], P_KQ - .1);
}
void KEY_SET; void EQ;

/* =====================================================================
   11. KẾT QUẢ: bấm nút, rèm chạy đúng 1,65 s rồi dừng — che đúng một nửa
   ===================================================================== */
function drawKQ(t) {
  const ts = simT(t), h = hOf(ts), A = prog(t, P_KQ - .2, P_KQ + .4) * (1 - prog(t, P_BAY - .4, P_BAY + .1));
  fillReg(covPts(h), CCOV, .42 * A); fillReg(uncPts(h), CUNC, .30 * A);
  strokeOpen(CWIN, 4, .8 * A);
  hLine(h, A * prog(t, KQ.run0, KQ.run0 + .3), { label: false });
  pressFx(t, A);
  const done = t > KQ.stop;
  if (done) {
    const la = A * prog(t, KQ.stop + .05, KQ.stop + .4), P = P2(0, h * .45), Q = P2(0, h + (HGT - h) * .4);
    vpill('1600 cm²', P[0], P[1], C.ok, la, { size: 30 }); vpill('1600 cm²', Q[0], Q[1], C.ok, la, { size: 30 });
    const E = levelLine(h, '#fff', 0, 0), S = E ? E[1] : P2(halfW(h), h); V.sparkle(t, KQ.stop + .05, S[0], S[1], 26, .8);
  }
  const [a1, dy1, sc1] = appear(t, c6.t + .1, null, .6);
  if (a1 > .01) {
    band(460 + dy1, 190, a1 * A, .5);
    txt('Sau', W / 2, 382 + dy1, { size: 50, w: 600, a: a1 * A, blur: 22 });
    txt('≈ 1,65 giây', W / 2, 478 + dy1, { size: 104, w: 800, gold: true, a: a1 * A, sc: sc1, blur: 30 });
    txt('rèm che đúng một nửa ô kính', W / 2, 572 + dy1, { size: 46, w: 600, fill: C.ink2, a: a1 * A, blur: 22 });
  }
  hud(t, { ts, a: A * prog(t, KQ.run0 - .4, KQ.run0), y: 1330, tcol: done ? C.ok : C.ink });
  const pb = prog(t, c6.B, c6.B + .45);
  if (pb > 0) pill('ĐÁP ÁN  B', W / 2, 1640, { size: 64, w: 800, color: '#141210', bg: C.goldS, border: C.goldS, a: A * clamp(pb * 2), sc: lerp(1.6, 1, eBack(pb)), ls: 3 });
  if (t > c6.B + .1) sparkle(t, c6.B + .1, W / 2, 1640, 30, 1);
}

/* =====================================================================
   12. BA CÁI BẪY
   ===================================================================== */
const TRAPS = [
  { t0: c7.b4, tv: T_BAY_NUA, n: 1, head: '4 s = nửa thời gian', s1: 'Đã che $1 - \\left(\\tfrac{1}{2}\\right)^3 = ' + cg('87{,}5\\%', 'trap') + '$', s2: 'Rèm đi nhanh lúc đầu: nửa thời gian đầu đã lên 30 cm', stamp: 1.9 },
  { t0: c7.b234, tv: T_BAY_H, n: 2, head: '2,34 s: rèm lên nửa chiều cao', s1: 'Đã che ' + cm('64{,}6\\%', 'trap') + ' — nửa dưới kính rộng hơn', s2: '$h = 20 \\iff t = 8 - 4\\sqrt{2} \\approx 2{,}34$ s', stamp: 2.4 },
  { t0: c7.b148, tv: T_BAY_DEU, n: 3, head: '1,48 s: coi rèm chạy đều 10 cm/s', s1: '$14{,}80 : 10 = 1{,}48$ s — mới che ' + cm('45{,}9\\%', 'trap'), s2: 'Rèm chậm dần nên phải lâu hơn: $1{,}65$ s', stamp: 2.6 },
];
function drawBay(t) {
  const ts = simT(t), h = hOf(ts), A = prog(t, P_BAY - .2, P_BAY + .4) * (1 - prog(t, P_WEB - .4, P_WEB + .1));
  strokeOpen(CWIN, 3.5, .6 * A);
  fillReg(covPts(h), CCOV, .42 * A); fillReg(uncPts(h), CUNC, .30 * A);
  // vạch đúng (14,80 cm) để so
  const ra = A * prog(t, c7.b4 + .5, c7.b4 + 1.0);
  if (ra > .01) { levelLine(H_HALF, C.ok, 3, ra * .9, { dash: [10, 8] }); const P = P2(-halfW(H_HALF) * .6, H_HALF); tag('đúng: 14,80 cm', P[0], P[1] - 22, { a: ra, size: 26, fill: C.ok }); }
  hLine(h, A, { s: `h = ${fmt(h, 2)} cm`, col: CT, size: 30 });
  const [ka, kdy] = appear(t, c7.b0 + .05, c7.b4 - .1, .5);
  if (ka > .01) { band(1300 + kdy, 160, ka * A, .5); txt('3 cái bẫy hay gặp', W / 2, 1300 + kdy, { size: 70, w: 800, fill: CT, a: ka * A, blur: 26 }); }
  TRAPS.forEach((T, i) => {
    const t1 = i < 2 ? TRAPS[i + 1].t0 : P_WEB;
    const [a, dy, sc] = appear(t, T.t0 + .1, t1 - .05, .55); if (a <= .01) return;
    const x = 90, y = 1150 + dy, w = 900, hh = 420, g = ctx;
    g.save(); g.translate(W / 2, y + hh / 2); g.scale(sc, sc); g.translate(-W / 2, -(y + hh / 2));
    glassCard(x, y, w, hh, { a: a * A, r: 32, goldTop: true, topCol: 'rgba(255,143,126,.95)' });
    g.restore();
    const aa = a * A;
    pill('BẪY ' + T.n, x + 110, y + 64, { size: 28, w: 800, font: MONO, ls: 3, color: '#141210', bg: CT, border: CT, a: aa });
    txt(T.head, x + 200, y + 66, { size: 40, w: 700, align: 'left', a: aa });
    const cov = 100 * fracOf(ts);
    txt(fmt(cov, 1) + '%', W / 2, y + 168, { size: 92, w: 800, font: MONO, fill: CT, a: aa });
    mtext(T.s1, W / 2, y + 262, { size: 34, ms: 40, color: C.ink, mc: C.ink, a: aa * prog(t, T.t0 + .6, T.t0 + 1.0) });
    mtext(T.s2, W / 2, y + 336, { size: 30, ms: 36, color: C.ink2, mc: C.ink2, a: aa * prog(t, T.t0 + 1.4, T.t0 + 1.8) });
    stampTxt('≠ 50%', W - 210, y + 182, t, T.t0 + T.stamp, t1 - .1, { size: 80, rot: -.16 });
  });
}

/* =====================================================================
   13. GIỚI THIỆU WEB — màn hình THẬT của trang mô phỏng trong khung điện thoại
   Ảnh chụp bằng chup-web.js (web/*.jpg + web-data.js). Chưa chụp thì cảnh này chỉ hiện dòng nhắc.
   ===================================================================== */
const WEB = window.WEB || null, WIMG = {};
const WV = WEB ? WEB.views : { V_STAGE: 0, V_STEPS: 0 };
const SS = WEB ? WEB.DSF : 1.5;                                  // 1 px CSS của trang = SS px video → ảnh vẽ đúng 1:1
const PH = { sw: (WEB ? WEB.VW : 390) * SS, bar: 118, view: (WEB ? WEB.VIEW : 750) * SS, home: 34, bez: 17, y: 376 };
PH.sh = PH.bar + PH.view + PH.home; PH.w = PH.sw + 2 * PH.bez; PH.h = PH.sh + 2 * PH.bez; PH.x = (W - PH.w) / 2;
const WT = {
  sc0: [cW.mo + 1.0, cW.mo + 2.2],                               // cuộn đầu trang → khung 3D
  drag: [cW.keo + .1, cW.keo + 3.0],                             // kéo thanh thời gian 0 → 1,65 s
  tapH: cW.thang + .2, tapV: cW.thang + .85,                    // mở bảng "Góc nhìn" → bấm "Nhìn thẳng kính"
  view: [cW.thang + 1.0, cW.thang + 2.9],
  sc1: [cW.buoc - .1, cW.buoc + .7], tabs: [cW.buoc + 1.05, cW.buoc + 2.15],
  out: [OUT0 - .5, OUT0 + .1],
};
const last = a => a[a.length - 1];
const flipAt = (arr, u) => { const n = arr.length - 1, i = clamp(Math.floor(u), 0, n); return [i, i < n ? clamp(u - i) : 0]; };
const uKeo = t => (WEB.keo.length - 1) * ease(prog(t, ...WT.drag));
function webScreen(t) {
  const Ls = [], add = (n, y, a = 1) => { if (a > .003 && WEB.shots[n]) Ls.push([n, y ?? WEB.shots[n].top, a]); };
  const flip = (arr, u) => { const [i, f] = flipAt(arr, u); add(arr[i]); if (f > .003) add(arr[i + 1], undefined, f); };
  const scroll = (n, y0, y1, w) => add(n, lerp(y0, y1, ease(prog(t, w[0], w[1]))));
  if (t < WT.drag[0]) scroll('dau', 0, WV.V_STAGE, WT.sc0);
  else if (t < WT.tapH + .05) { flip(WEB.keo, uKeo(t)); add('keo_dung', undefined, prog(t, WT.drag[1] + .12, WT.drag[1] + .24)); }
  else if (t < WT.tapV + .05) add('goc');
  else if (t < WT.sc1[0]) flip(WEB.view, (WEB.view.length - 1) * prog(t, ...WT.view));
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
const TOUCH = WEB ? [
  swipe(WT.sc0, 300, true),
  { t0: WT.drag[0] - .38, t1: WT.drag[0] - .06, t2: WT.drag[1] + .1, t3: WT.drag[1] + .3, at: t => thumbAt(WEB.keo, uKeo(t)), ripple: WT.drag[0] - .06 },
  tap(WT.tapH, WEB.tapHead), tap(WT.tapV, WEB.tapView),
  swipe(WT.sc1, 300, true),
  ...WEB.tabs.map((b, j) => tap(WT.tabs[j], b.finger)),
] : [];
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
const DOMAIN = 'nguyenhuunhan2009.github.io', PATHW = '/Toanhoc/rem-kinh';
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
  const w1 = tw(DOMAIN, { size: 22, w: 500 });
  txt(DOMAIN, lx + 20, uy + uh / 2 + 1, { size: 22, w: 500, fill: C.ink, align: 'left', a: A, shadow: false });
  txt(PATHW, lx + 20 + w1, uy + uh / 2 + 1, { size: 22, w: 400, fill: C.ink3, align: 'left', a: A, shadow: false });
}
const keoL = t => { const [i, f] = flipAt(WEB.keo, uKeo(t)); return WEB.shots[WEB.keo[f > .5 ? i + 1 : i]].L; };
const WCAP = [                                                   // chú thích dưới điện thoại, đổi theo lời dẫn
  [cW.mo + .35, 0, 'Mở ngay trên điện thoại · không cần cài'],
  [cW.keo - .15, 1, 'Kéo thời gian', t => keoL(t), 't = 0,00 s · 00,0%'],
  [cW.thang - .15, 2, 'Nhìn thẳng ô kính · tô màu'],
  [cW.buoc - .15, 3, 'Lời giải từng bước · Casio · Bẫy'],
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
  if (!WEB) { txt('(chưa có ảnh trang web — chạy: node chup-web.js)', W / 2, 960, { size: 30, w: 500, fill: C.ink2, a: A }); return; }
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
  if (!WEB) { console.log('CHÚ Ý: chưa có web-data.js — cảnh giới thiệu web sẽ trống (chạy node chup-web.js)'); return; }
  await Promise.all(Object.entries(WEB.shots).map(([k, s]) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { WIMG[k] = im; res(); };
    im.onerror = () => rej(new Error('thiếu ảnh web/' + s.file + ' — chạy "node chup-web.js" trước'));
    im.src = 'web/' + s.file;
  })));
  for (const im of Object.values(WIMG)) await im.decode();
}

/* =====================================================================
   14. KẾT: địa chỉ trang mô phỏng (KHÔNG mã QR) — ảnh trang thật + địa chỉ gõ dần, đọc là gõ được
   ===================================================================== */
function drawOutro(t) {
  const T0 = OUT0, p = eOut(prog(t, T0, T0 + .7)); if (p <= 0) return;
  const x = 100, w = 880, y = 300 + (1 - p) * 140, h = 1372, a = p, g = ctx;
  g.save(); g.translate(W / 2, y + h / 2); g.scale(.94 + .06 * p, .94 + .06 * p); g.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  const kk = 'MÔ PHỎNG 3D · RÈM KÍNH', kw = tw(kk, { size: 28, font: MONO, ls: 6 });
  g.save(); g.globalAlpha = a; g.fillStyle = C.gold; g.shadowColor = C.gold; g.shadowBlur = 14; g.beginPath(); g.arc(W / 2 - kw / 2 - 26, y + 84, 7, 0, 7); g.fill(); g.restore();
  txt(kk, W / 2, y + 84, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
  txt('Tự tay bấm nút rèm', W / 2, y + 170, { size: 74, w: 300, a, shadow: false });
  txt('ngay trên điện thoại', W / 2, y + 256, { size: 62, w: 400, it: true, font: SERIF, gold: true, a, shadow: false });
  // ảnh trang thật (khung trình duyệt thu nhỏ)
  const q = eOut(prog(t, T0 + .2, T0 + .8)), iw = 780, ih = 452, ix = W / 2 - iw / 2, iy = y + 318 + (1 - q) * 30;
  const im = WEB && WIMG[WEB.outro], s = WEB && WEB.outro && WEB.shots[WEB.outro];
  g.save(); g.globalAlpha = a * q;
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
  rrect(ix, iy, iw, ih + 44, 26); g.fillStyle = '#1b1a1d'; g.fill(); g.shadowColor = 'transparent';
  for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff6b5e', '#f6c04b', '#5fcf6a'][i]; g.beginPath(); g.arc(ix + 28 + i * 24, iy + 22, 7, 0, 7); g.fill(); }
  g.fillStyle = '#2a292d'; rrect(ix + 112, iy + 9, iw - 140, 27, 13.5); g.fill();
  g.restore();
  txt(DOMAIN + PATHW, ix + 112 + (iw - 140) / 2, iy + 23, { size: 17, w: 500, fill: C.ink3, a: a * q, shadow: false });
  if (im) {
    const sy0 = s.cy * SS - (im.width * ih / iw) / 2;
    g.save(); g.globalAlpha = a * q; rrect(ix, iy + 44, iw, ih, [0, 0, 26, 26]); g.clip();
    g.drawImage(im, 0, clamp(sy0, 0, im.height - im.width * ih / iw), im.width, im.width * ih / iw, ix, iy + 44, iw, ih);
    g.restore();
  }
  g.save(); g.globalAlpha = a * q; g.lineWidth = 2; g.strokeStyle = 'rgba(241,220,171,.35)'; rrect(ix, iy, iw, ih + 44, 26); g.stroke(); g.restore();
  // địa chỉ: hai dòng, gõ dần từng ký tự
  const ay = y + 880, full = DOMAIN + PATHW, nT = Math.floor(full.length * prog(t, CO.url - .2, CO.url + 1.5)), typed = full.slice(0, nT);
  const b = eOut(prog(t, T0 + .5, T0 + 1.0));
  g.save(); g.globalAlpha = a * b; rrect(x + 50, ay - 62, w - 100, 196, 30); g.fillStyle = 'rgba(255,255,255,.035)'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = hexA(C.goldS, .35 + .25 * Math.sin(t * 3) ** 2); g.stroke(); g.restore();
  txt('ĐỊA CHỈ TRANG', W / 2, ay - 30, { size: 22, w: 600, font: MONO, fill: C.ink3, ls: 5, a: a * b, shadow: false });
  const l1 = typed.slice(0, DOMAIN.length), l2 = typed.slice(DOMAIN.length);
  txt(l1, W / 2 - tw(DOMAIN, { size: 40, w: 500, font: MONO }) / 2, ay + 24, { size: 40, w: 500, font: MONO, fill: C.ink, align: 'left', a: a * b, shadow: false });
  if (l2) txt(l2, W / 2 - tw(PATHW, { size: 50, w: 700, font: MONO }) / 2, ay + 90, { size: 50, w: 700, font: MONO, fill: C.goldS, align: 'left', a: a * b, shadow: false });
  if (nT < full.length ? true : Math.floor(t * 2.2) % 2 === 0) {          // con trỏ nhấp nháy
    const onL2 = nT > DOMAIN.length, base = onL2 ? W / 2 - tw(PATHW, { size: 50, w: 700, font: MONO }) / 2 + tw(l2, { size: 50, w: 700, font: MONO }) : W / 2 - tw(DOMAIN, { size: 40, w: 500, font: MONO }) / 2 + tw(l1, { size: 40, w: 500, font: MONO });
    if (t > CO.url - .2) { g.save(); g.globalAlpha = a * b; g.fillStyle = C.goldS; g.fillRect(base + 4, (onL2 ? ay + 90 : ay + 24) - 26, 4, 52); g.restore(); }
  }
  const feats = ['Bấm nút rèm', 'Kéo thời gian', 'Tô phần che'], fw = feats.map(s2 => tw(s2, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s2, v) => s2 + v, 0) + gap * 2) / 2;
  feats.forEach((s2, i) => {
    const c = prog(t, T0 + .9 + i * .15, T0 + 1.2 + i * .15);
    pill(s2, fx + fw[i] / 2, y + 1096, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, T0 + 1.6, T0 + 2.0);
  chipM(W / 2, y + 1184, `Đáp án: $t \\approx ${cg('1{,}65')}$ s (B)`, a * d, { size: 32, ms: 38, mc: C.ink, col: C.ink2, border: 'rgba(241,220,171,.55)' });
  const e = prog(t, CO.cmt, CO.cmt + .4), bob = 8 * Math.sin((t - CO.cmt) * 6);
  V.rich([['Bạn chọn đúng chưa? ', { fill: C.ink }], ['Bình luận', { gold: true, it: true, font: SERIF, w: 400, size: 54 }]], W / 2, y + 1270, { size: 44, w: 600, a: a * e });
  txt('↓', W / 2, y + 1324 + bob, { size: 40, w: 700, fill: C.goldS, a: a * e, shadow: false });
  g.restore();
  brand(W / 2 - 190, 212 - (1 - p) * 40, p, t, 1.05);
  txt('Đề + video gốc: @hoctoan_ngochuyenlb (TikTok)', W / 2, 1752, { size: 25, w: 500, fill: C.ink3, a: p * prog(t, T0 + 1.4, T0 + 1.8) });
}

/* =====================================================================
   15. TIÊU ĐỀ, KHUNG CHUNG, GHÉP LỚP, KHUNG HÌNH
   ===================================================================== */
const TITLE_M = { b1: 'Độ cao mép rèm $h(t)$', b3: 'Phần kính còn hở' };
function header(t) {
  for (const s of TL.scenes) {
    if (s.id === 'hook') continue;
    const [a, dy] = appear(t, s.t0, s.t1 + .02, .55);
    if (a <= .01) continue;
    const kc = s.id === 'bay' ? C.coral : s.id === 'kq' ? C.ok : s.id === 'chon' ? C.goldS : C.gold;
    const kk = s.kicker.startsWith('BƯỚC') ? s.kicker + ' / 4' : s.kicker;
    txt(kk, W / 2, 228 + dy, { size: 30, w: 600, font: MONO, fill: kc, ls: 8, a, stroke: 'rgba(8,7,10,.6)', sw: 7, blur: 22 });
    mtext(TITLE_M[s.id] || s.title, W / 2, 300 + dy, { size: 66, w: 700, ms: 70, color: C.ink, mc: C.ink, a, shadow: 'rgba(0,0,0,.75)', blur: 18 });
  }
}
function frameDeco(t) {
  const g = ctx;
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const tg = g.createLinearGradient(0, 0, 0, 480); tg.addColorStop(0, 'rgba(8,7,10,.72)'); tg.addColorStop(.55, 'rgba(8,7,10,.36)'); tg.addColorStop(1, 'rgba(8,7,10,0)');
  g.fillStyle = tg; g.fillRect(0, 0, W, 480);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T_END), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  brand(56, 92, ba, t, .9);
  txt('RÈM KÍNH Ô TÔ · TÍCH PHÂN', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
  V.credit(prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2)));
}
// độ đậm lớp 3D: 0 trong clip gốc; lúc vào thì nở từ ô kính (mặt nạ, xem revealed); tắt ở cảnh Casio, giới thiệu web, kết
function a3D(t) {
  if (t < CL.x0) return 0;
  if (t < P_CA + .8) return 1 - xf(t, P_CA);
  if (t < P_KQ - .5) return 0;
  if (t < P_WEB + .8) return xf(t, P_KQ) * (1 - xf(t, P_WEB));
  return 0;
}
const sharp3D = t => t < CL.x1 + .2;
const fadeIn = (t, t0, t1) => [xf(t, t0) * (1 - xf(t, t1)), 0];
const pushIn = (t, t0, t1) => [xf(t, t0) * (1 - xf(t, t1)), 90 * (1 - xf(t, t0)) - 90 * xf(t, t1)];
const LAYERS = [
  // [đang bật?, t → [độ đậm, dịch dọc], hàm vẽ] — lớp gắn với cảnh 3D chỉ hòa tan, cảnh 2D đẩy nhẹ
  [t => t < CL.x1 + .1, () => [1, 0], drawClipSubs],
  [t => t >= CL.ol0 - .1 && t < CL.oE + .05, () => [1, 0], drawIntroOutline],
  [t => t >= CL.x0 && t < P_DE + .5, () => [1, 0], drawHook],
  [t => t >= P_DE - .3 && t < P_CHON + .5, () => [1, 0], drawDe],
  [t => t >= P_CHON - .5 && t < P_B1 + .5, t => fadeIn(t, P_CHON, P_B1), drawChon],
  [t => t >= P_B1 - .5 && t < P_B2 + .5, t => fadeIn(t, P_B1, P_B2), drawB1],
  [t => t >= P_B2 - .5 && t < P_B3 + .5, t => fadeIn(t, P_B2, P_B3), drawB2],
  [t => t >= P_B3 - .5 && t < P_B4 + .5, t => fadeIn(t, P_B3, P_B4), drawB3],
  [t => t >= P_B4 - .5 && t < P_CA + .5, t => fadeIn(t, P_B4, P_CA), drawB4],
  [t => t >= P_CA - .5 && t < P_KQ + .5, t => pushIn(t, P_CA, P_KQ), drawCasio],
  [t => t >= P_KQ - .5 && t < P_BAY + .5, t => fadeIn(t, P_KQ, P_BAY), drawKQ],
  [t => t >= P_BAY - .5 && t < P_WEB + .5, t => fadeIn(t, P_BAY, P_WEB), drawBay],
  [t => t >= P_WEB - .05 && t < OUT0 + .6, () => [1, 0], drawWeb],
  [t => t >= OUT0 - .05, () => [1, 0], drawOutro],
];
const SHAKES = [[HK.stamp, 14], [c4.kq + .95, 8], ...TRAPS.map(T => [T.t0 + T.stamp, 12])];
const PLATE = mkCanvas();
let PRE = false;
// cảnh ngoài đường: từ sau cảnh Casio (lúc khung 3D đang ẩn) dời quãng đường đi 59 m
// để lúc công bố kết quả, ngoài kính là ruộng/cây — không phải mặt tiền nhà sát kính
const SCN = t => t > P_CA + 1 ? t + 59 / 7 : t;
function update3D(t) {
  applyCam(camAt(t));
  const ts = simT(t), h = hOf(ts);
  car.setShade(h); car.setBeamShade(h);
  let press = 0; for (const tp of PRESSES) { const d = t - tp; if (d >= 0 && d < .32) press = Math.max(press, Math.sin(PI * d / .32)); }
  const mv = movingAt(t), lit = mv ? 1 : ts > .01 ? .5 : .3;
  car.setButton(press, lit + (mv ? .12 * Math.sin(t * 9) : 0));
  car.update(SCN(t));
}
function render(t) {
  const g = main; use(main);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (t < CL.x1 + .05) { use(main); drawClip(t); }
  if (t >= CL.x1 - .05) g.drawImage(PLATE, 0, 0);
  const A3 = a3D(t), [sx, sy] = shakeOf(t, SHAKES);
  if (car) applyCam(camAt(t));
  if (A3 > .002 && !PRE) {
    update3D(t);
    renderer.render(car.scene, camera);
    const bl = sharp3D(t) ? 0 : 1 - A3;                            // mờ dần khi chuyển sang nền mờ
    const rv = revealOf(t);
    g.save(); g.globalAlpha = A3;
    if (rv < 1) g.drawImage(revealed(t, rv), 0, 0);              // khoang xe 3D nở ra từ ô kính, phủ dần clip
    else if (bl > .02) { g.filter = `blur(${(14 * bl).toFixed(1)}px) brightness(${(1 - .5 * bl).toFixed(3)})`; g.drawImage(glc, -30 * bl, -50 * bl, W + 60 * bl, H + 100 * bl); }
    else g.drawImage(glc, sx, sy);
    g.restore(); g.filter = 'none';
  }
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
  const fi = .5 * (1 - prog(t, 0, .35)); if (fi > 0) { g.fillStyle = `rgba(0,0,0,${fi})`; g.fillRect(0, 0, W, H); }
  const fo = prog(t, T_END - .35, T_END); if (fo > 0) { g.fillStyle = `rgba(0,0,0,${.85 * fo})`; g.fillRect(0, 0, W, H); }
}
function makePlate() {                                            // nền mờ cho các cảnh 2D: khoang xe, nắng xiên qua ô kính
  applyCam(PO(V3(-.30, 1.0, .30), G3(3, 15, 0), 72));
  car.setShade(9); car.setBeamShade(9); car.setButton(0, .3); car.update(60);
  renderer.render(car.scene, camera);
  const p = PLATE.getContext('2d');
  p.fillStyle = '#000'; p.fillRect(0, 0, W, H);
  p.filter = 'blur(16px) brightness(.42) saturate(.95)'; p.drawImage(glc, -40, -60, W + 80, H + 120); p.filter = 'none';
}

/* =====================================================================
   16. ÂM THANH (sự kiện → sfx.py)
   ===================================================================== */
// đoạn rèm chạy: [t0, t1] theo giờ video; tốc độ đầu/cuối (cm/s) để mô tơ đổi cao độ
function motorSeg(t0, t1, o = {}) {
  const v0 = Math.abs(hOf(simT(t0 + .03)) - hOf(simT(t0))) / .03, v1 = Math.abs(hOf(simT(t1)) - hOf(simT(t1 - .03))) / .03;
  ev(t0, 'motor', { d: +(t1 - t0).toFixed(3), v0: +v0.toFixed(2), v1: +v1.toFixed(2), ...o });
}
{
  ev(0, 'clip', { d: CLIP.end });                                  // tiếng gốc của clip
  ev(CL.r0, 'settle', { d: CL.r1 - CL.r0 + .5 }); ev(CL.ol0, 'draw', { d: CL.ol1 - CL.ol0 }); ev(CL.ol0 + .5, 'pop', { n: 2 });
  // cầu nối tiếng (không hẫng): ù khoang xe vào rất chậm dưới cuối clip, gió lướt vào ngay khi tiếng gốc tắt rồi dâng tới giữa cú đẩy máy
  { const g0 = CLIP.end - .06, gd = CL.oE + .5 - g0; ev(g0, 'glide', { d: +gd.toFixed(3), pk: +((CL.mu - g0) / gd).toFixed(3) }); }
  { const c0 = CL.r0 + .4; ev(c0, 'cabin', { d: +(P_CA - c0 + .8).toFixed(3), fi: 1 }); } ev(P_KQ - .5, 'cabin', { d: P_WEB - P_KQ + 1.3 });
  ev(CL.pl, 'title');
  // mở đầu 3D
  ev(cH.a, 'title'); ev(HK.press, 'click'); motorSeg(HK.run0, HK.rw0);
  ev(cH.b, 'title'); ev(HK.rw0, 'rewind', { d: HK.rw1 - HK.rw0 }); ev(HK.run1 - .2, 'click'); motorSeg(HK.run1, HK.stop); ev(HK.stop, 'stop');
  ev(HK.stop + .05, 'tick'); ev(HK.stop + .1, 'pop', { n: 2 });
  ev(cH.c, 'buzz'); motorSeg(HK.go0, HK.go1, { ff: 1 }); ev(HK.go1, 'stop'); ev(HK.stamp, 'stamp');
  // đề bài
  ev(P_DE + .05, 'paper');
  for (const c of [cD.day, cD.cung, cD.v, cD.t8, cD.hoi]) ev(c + .05, 'marker', { d: 1.2 });
  ev(cD.day + .3, 'draw', { d: .9 }); ev(cD.cung + .15, 'draw', { d: 1.45 }); ev(cD.cung + 1.6, 'pop', { n: 1 });
  ev(DE.run0 - .2, 'click'); motorSeg(DE.run0, DE.run1); ev(DE.run1, 'stop'); ev(DE.run1 + .05, 'ding', { f: 1318.51 }); ev(DE.run1 + .1, 'shimmer');
  ev(cD.v + .1, 'card'); ev(cD.t8 + .1, 'row'); ev(cD.hoi + .1, 'row'); motorSeg(cD.hoi + .15, cD.hoi + 1.1, { down: 1 }); ev(cD.hoi + .7, 'tick');
  // bạn chọn
  OPTS.forEach((_, i) => ev(cC.abc + .05 + i * .95, 'pop', { n: i + 1 })); ev(cC.cmt, 'title');
  // bước 1
  ev(P_B1 - .1, 'whoosh', { d: .7 }); ev(c1.mep + .1, 'card'); ev(B1.run0 - .2, 'click'); motorSeg(B1.run0, c1.kt); ev(c1.kt, 'stop');
  ev(c1.tp - .1, 'card'); ev(c1.tp + .1, 'row'); ev(c1.kt + .1, 'row'); ev(c1.kt + .15, 'ding', { f: 1318.51 });
  // bước 2
  ev(P_B2 - .1, 'whoosh', { d: .7 }); motorSeg(P_B2 - .1, P_B2 + .9, { down: 1 });
  ev(c2.truc + .1, 'draw', { d: 1.1 }); ev(c2.truc + .1, 'card'); ev(c2.pt + .1, 'draw', { d: 1.4 }); ev(c2.pt + .1, 'row'); ev(c2.pt + 1.4, 'pop', { n: 2 });
  ev(c2.S + .1, 'row'); ev(c2.S + .2, 'shimmer'); ev(c2.nua + .1, 'row'); ev(c2.nua + .2, 'ding', { f: 1318.51 });
  // bước 3
  ev(P_B3 - .1, 'whoosh', { d: .7 }); motorSeg(c3.con + .2, c3.con + 1.4); ev(c3.con + .1, 'card'); ev(c3.con + 1.5, 'tick');
  ev(c3.con + 2.6, 'morph', { d: 1.8 }); ev(c3.con + 4.4, 'pop', { n: 3 });
  ev(c3.tp2 + .1, 'row'); ev(c3.thay + .1, 'row'); ev(c3.gon + .1, 'row'); ev(c3.gon + .2, 'ding', { f: 1567.98 });
  { const u0 = c3.thay + .4; motorSeg(u0, u0 + 2.2); motorSeg(u0 + 2.2, u0 + 4.6, { down: 1 }); motorSeg(u0 + 4.6, u0 + 6.8); }
  // bước 4
  ev(P_B4 - .1, 'whoosh', { d: .7 }); motorSeg(P_B4 - .1, P_B4 + 1.0, { down: 1 }); ev(c4.pt + .1, 'card');
  ev(c4.can + .1, 'row'); motorSeg(c4.kq + .05, c4.kq + .9); ev(c4.kq + .1, 'row'); ev(c4.kq + .9, 'stop');
  ev(c4.kq + .95, 'stamp'); ev(c4.kq + 1.0, 'shimmer'); ev(c4.h + .1, 'row');
  // Casio
  ev(P_CA - .1, 'whoosh', { d: .6 }); KEYS.forEach(([tk]) => ev(tk, 'key'));
  ev(c5.solve + 1.3, 'ding', { f: 1567.98 }); ev(c5.loai + 1.6, 'buzz');
  // kết quả
  ev(P_KQ - .1, 'whoosh', { d: .7 }); ev(KQ.run0 - .2, 'click'); motorSeg(KQ.run0, KQ.stop); ev(KQ.stop, 'stop');
  ev(KQ.stop + .05, 'chime'); ev(KQ.stop + .1, 'pop', { n: 3 }); ev(c6.t + .1, 'title');
  ev(c6.B, 'fanfare'); ev(c6.B + .05, 'pop', { n: 4 });
  // bẫy
  ev(P_BAY - .1, 'whoosh', { d: .6 }); ev(c7.b0 + .05, 'pop', { n: 1 });
  for (const T of TRAPS) { ev(T.t0 + .1, 'card'); motorSeg(T.t0 + .05, T.t0 + .95, { down: T.n > 1 ? 1 : 0 }); ev(T.t0 + .6, 'row'); ev(T.t0 + 1.4, 'row'); ev(T.t0 + T.stamp, 'stamp'); }
  // web
  ev(P_WEB - .1, 'whoosh', { d: .8 }); ev(cW.mo, 'title');
  for (const w of [WT.sc0, WT.sc1]) ev(w[0], 'card');
  ev(WT.drag[0] - .06, 'key'); ev(WT.drag[0], 'slide', { d: WT.drag[1] - WT.drag[0] }); ev(WT.drag[1], 'ding', { f: 1318.51 });
  ev(WT.drag[1] + .14, 'stampsoft'); ev(WT.tapH, 'key'); ev(WT.tapV, 'key'); ev(WT.view[0], 'sweep', { d: WT.view[1] - WT.view[0] });
  WT.tabs.forEach(tt => { ev(tt, 'key'); ev(tt + .06, 'pop', { n: 2 }); });
  // kết
  ev(OUT0 - .55, 'riser', { d: .55 }); ev(OUT0, 'chime');
  { const full = (DOMAIN + PATHW).length; for (let i = 0; i < full; i += 2) ev(CO.url - .2 + 1.7 * i / full, 'type'); }
  ev(CO.url + 1.6, 'beep'); ev(CO.cmt, 'pop', { n: 3 });
}

/* =====================================================================
   17. KHỞI ĐỘNG
   ===================================================================== */
window.render = render;
window.prepare = prepare;
window.EV = EV;
window.INFO = { T_END, FPS: 30, frames: Math.round(T_END * 30), OUT0, scenes: TL.scenes.map(s => [s.id, s.t0, s.t1]), T_HALF, H_HALF, T_NGHIEM2, CL, HK,
  // độ nặng từng giây (khung có cảnh 3D dựng chậm hơn khung 2D cả chục lần) → dung-video.sh chia đoạn cho đều
  wt: Array.from({ length: Math.ceil(T_END) }, (_, i) => +(a3D(i + .5) > .002 ? 1 : i + .5 < CL.x1 ? .2 : .12).toFixed(2)) };
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Rèm kính ô tô Nguyễn Hữu Nhân ữ ↓ ✓ “” ⏪ ∥ ≈ ½'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân ngay trên điện thoại Bình luận'), document.fonts.load('italic 700 40px "Playfair Display"', 'a'));
  for (const w of ['400', '500', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'RÈM KÍNH fx-580VN X 1,65 ≈ t = ?'));
  await Promise.all(loads);
  DE_IMG.img = await loadImg('clip/the-de.png');
  V.setLogo(await loadImg('clip/logo.png'));                       // ảnh đại diện cạnh tên
  FR.set(CLIP.fr, await loadImg(frameSrc(CLIP.fr)));
  car = await createCar(renderer, { q: Q3D, speed: 7, dapple: .35 });
  car.setResolution(W, H);
  car.setOverlay({});                                             // nét toán vẽ 2D (chiếu từ 3D) — tắt lớp nét 3D
  await loadWeb();
  // lượt "khô" để gom mọi công thức cần dựng, rồi dựng MathJax một lần
  PRE = true;
  for (let i = 0; i <= 4; i++) { for (let t = 0; t <= T_END; t += .1) render(t); for (let t = P_CA; t <= P_KQ; t += 1 / 30) render(t); if (!V.MATH_PENDING.length) break; await V.buildMath(); }
  PRE = false;
  makePlate();
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
