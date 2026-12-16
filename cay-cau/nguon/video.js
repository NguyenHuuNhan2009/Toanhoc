/* =====================================================================
   CÂU 6 · BẮC CẦU QUA SÔNG — VIDEO 9:16 (giới thiệu sách → con sông 3D → lời giải từng bước → trang web)
   1080×1920, 30 khung/giây. window.render(t) vẽ đúng khung ở giây t (dựng lại bao nhiêu lần cũng y hệt).
   Đề: Skill Toán Thực Tế – Hàm số và Vecto (tác giả Lê Văn Chiến – Anh Shiper Toán, NXB Dân Trí), Câu 6.
   Lớp 3D: ../song-3d.js — con sông có hai bờ là đồ thị y = f(x), y = f(x) + 2, dùng chung với trang mô phỏng.
   Lớp 2D: ve2d.js — thẻ công thức (MathJax → ảnh), nhãn, dấu đóng.
   Mạch: mở đầu (flycam sát mặt sông lúc bình minh → hai bờ sáng lên thành đồ thị) → sách 3D → ảnh trang đề (tô sáng
         từng ý, phóng to hình vẽ, vẽ lại đúng tỉ lệ thành con sông 3D) → anh Shiper chạy xe ra bờ sông (cầu thẳng
         bắc–nam luôn 20 m) → bạn chọn? → B1 tìm f → B2 tâm đối xứng K (xoay 180°) → B3 cầu ngắn nhất qua K → B4 tìm
         min (kim xoay quanh K, đồ thị độ dài) → Casio → kết quả (xây cầu, xe chạy qua) → 3 bẫy → giới thiệu web
         (ảnh chụp thật trong khung điện thoại) → địa chỉ trang (KHÔNG có mã QR).
   Mốc lời dẫn: timeline-video.js (kichban.py sinh ra). Tiếng: cuối tệp (ev(...)), sfx.py tổng hợp.
   ===================================================================== */
import * as THREE from 'three';
import { PI, U, f, g, fp, PT, T_OPT, L_OPT_M, L_TAN_M, P_OPT, Q_OPT, W3, WATER_Y, bridgeFromP, kmOf, fatLine, makeRider, makeBridge, createWorld } from '../song-3d.js';
import * as V from './ve2d.js';
const { W, H, C, SERIF, MONO, TX, clamp, lerp, prog, ease, eOut, eBack, eSine, hash, fmt, xf, txt, tw, rrect, glassCard, pill, appear, mlayout, mdraw, mtext, fcard, dot, stampTxt, chipM, arrowHead, flash, shakeOf, sparkle, brand, hexA } = V;
TX.f = '8FD0FF'; TX.g = 'C7B8FF'; TX.cau = 'FFC44D'; TX.trap = 'FF8F7E'; TX.k = 'FFD98A';
const cg = V.cg, cm = (s, k) => '$' + cg(s, k) + '$';          // cm: công thức tô màu, đã bọc $…$
const CF = '#8fd0ff', CGV = '#c7b8ff', CB = '#ffc44d', CT = '#ff8f7e', CK = '#ffd98a';

/* =====================================================================
   1. DÒNG THỜI GIAN — mọi mốc lấy từ lời dẫn
   ===================================================================== */
const TL = window.TL, SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const cH = SC.hook.cues, cS = SC.sach.cues, cD = SC.de.cues, cG = SC.song.cues, cC = SC.chon.cues,
  c1 = SC.b1.cues, c2 = SC.b2.cues, c3 = SC.b3.cues, c4 = SC.b4.cues, c5 = SC.casio.cues, c6 = SC.kq.cues, c7 = SC.bay.cues,
  cW = SC.web.cues, CO = TL.outro.cues;
const T_END = TL.end, OUT0 = TL.outro.t0;
const P_SACH = SC.sach.t0, P_DE = SC.de.t0, P_SONG = SC.song.t0, P_CHON = SC.chon.t0, P_B1 = SC.b1.t0, P_B2 = SC.b2.t0,
  P_B3 = SC.b3.t0, P_B4 = SC.b4.t0, P_CA = SC.casio.t0, P_KQ = SC.kq.t0, P_BAY = SC.bay.t0, P_WEB = SC.web.t0;

/* ---------- toán ---------- */
const X_OPT = P_OPT[0], KW = W3(...PT.K, 0);
const lenM = xp => bridgeFromP(xp).L * U;
const BAD = bridgeFromP(1), L_I = BAD.L * U;                    // chân cầu đặt ngay tại điểm uốn I: ≈ 3,41 m
const AZ_RIVER = Math.atan2(-1, 6);                              // hướng dọc dòng sông tại K
const Lsym = t => 2 * kmOf(t) * U;                               // cầu đối xứng qua K: P(1 + t), Q(1 − t), mét
const Psym = t => [1 + t, f(1 + t)], Qsym = t => [1 - t, g(1 - t)];

// mốc riêng từng đoạn
const HK = { draw0: 1.55, draw1: 3.4, rise0: 1.9, rise1: 4.6, sl0: cH.b + .25, sl1: P_SACH - .2 };
const DM = { zm0: cD.hoi + 1.1, zm1: cD.hoi + 2.6, gin: cD.ve - .15, pout: cD.ve + .35, m0: cD.ve + .7, m1: cD.ve + 2.0,
  r0: cD.ve + 1.1, r1: cD.ve + 2.0, l0: cD.ve + 2.1, l1: cD.ve + 2.7, tl0: cD.ve + 2.5, tl1: cD.ve + 5.0 };
const RIDE_A = { t0: cG.vuon + .9, t1: cG.ship + 3.2 };            // xe chạy từ lối Oy vào vườn S₁, dừng sát bờ (đầu cầu Q)
const BUILD = { t0: c6.L + .15, t1: c6.L + 2.7 };                  // lắp cầu
const RIDE_B = { t0: c6.C + .35, v: 3.0 };                         // xe chạy qua cầu
const ROT = { t0: c2.xoay + .25, t1: c2.xoay + 3.1 };              // xoay 180° quanh K
const deg = x => x * 180 / PI;

/* =====================================================================
   2. SỰ KIỆN ÂM THANH (sfx.py đọc từ events-video.json)
   ===================================================================== */
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });

/* =====================================================================
   3. CẢNH 3D: thế giới dùng chung với trang mô phỏng
   ===================================================================== */
const cv = document.getElementById('c'), main = cv.getContext('2d');
let ctx = main; const use = c => { ctx = c; V.setCtx(c); };
const mkCanvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const lay = mkCanvas(), layx = lay.getContext('2d'), glc = mkCanvas();
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
const WD = createWorld(renderer, { shadow: 2048, shadowSize: 100, hi: true });
const scene = WD.scene;
const camera = new THREE.PerspectiveCamera(30, W / H, .3, 6000);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- đường nét 3D (Line2 có quầng) ---------- */
const mkLine = (col, w, o = {}) => { const l = fatLine(col, w, o); l.resolution(W, H); scene.add(l.obj); l.opacity(0); return l; };
const COL = { f: 0x8fd0ff, g: 0xc7b8ff, cau: 0xffc44d, trap: 0xff8f7e, ink: 0xece6da, k: 0xffd98a };
const curvePts = (fn, a, b, n, h) => { const out = []; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; out.push(W3(x, fn(x), h, V3())); } return out; };
const HL = .16, XA = -1.0, XB = 3.3, NC = 360;
const PF = curvePts(f, XA, XB, NC, HL), PG = curvePts(g, XA, XB, NC, HL);
const lF = mkLine(COL.f, 4.6, { glow: 2.5, order: 6 }), lG = mkLine(COL.g, 4.6, { glow: 2.5, order: 6 });
lF.set(PF); lG.set(PG); lF.opacity(0); lG.opacity(0);
const lOx = mkLine(COL.ink, 2.6, { opacity: .9, order: 5 }), lOy = mkLine(COL.ink, 2.6, { opacity: .9, order: 5 });
lOx.set([W3(-1.1, 0, .12), W3(3.6, 0, .12)]); lOy.set([W3(0, -.6, .12), W3(0, 11.3, .12)]); lOx.opacity(0); lOy.opacity(0);
const lAB = mkLine(COL.ink, 2.6, { dash: [1.2, .9], opacity: .85, order: 5 }); lAB.set([W3(0, 10, .14), W3(2, 10, .14)]); lAB.opacity(0);
const lPQ = mkLine(COL.cau, 6.5, { glow: 2.6, order: 8 });
const lVert = mkLine(COL.trap, 4.5, { dash: [.9, .6], order: 8 });
const lT1 = mkLine(COL.f, 3.6, { dash: [1.0, .7], order: 7 }), lT2 = mkLine(COL.g, 3.6, { dash: [1.0, .7], order: 7 });
const lTD = mkLine(COL.g, 4.6, { order: 8, glow: 2.2 });
const lBad = mkLine(COL.trap, 5.6, { glow: 2.4, order: 8 });
const lRotF = mkLine(COL.f, 4.6, { glow: 2.4, order: 9, depthTest: false }), lRotG = mkLine(COL.g, 4.6, { glow: 2.4, order: 9, depthTest: false });
const lArc = mkLine(COL.k, 3.2, { dash: [.7, .5], order: 9, depthTest: false });
const LINES = [lF, lG, lOx, lOy, lAB, lPQ, lVert, lT1, lT2, lTD, lBad, lRotF, lRotG, lArc];
const baseF = curvePts(f, -.35, 2.35, 180, .5), baseG = curvePts(g, -.35, 2.35, 180, .5);
const rotPts = (src, th) => { const c = Math.cos(th), s = Math.sin(th); return src.map(p => { const dx = p.x - KW.x, dz = p.z - KW.z; return V3(KW.x + dx * c + dz * s, p.y, KW.z - dx * s + dz * c); }); };

/* ---------- mốc tròn trên mặt đất ---------- */
const glowMat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...o });
const ringOf = (r0, r1, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), glowMat(col, { side: THREE.DoubleSide, depthTest: false })); m.rotation.x = -PI / 2; m.renderOrder = 9; m.visible = false; scene.add(m); return m; };
const pRing = ringOf(.75, 1.05, COL.cau), pCore = ringOf(0, .32, COL.cau), qRing = ringOf(.75, 1.05, COL.g), qCore = ringOf(0, .32, COL.g);
const kRing = ringOf(.45, .62, COL.k), kDot = ringOf(0, .22, COL.k), iDot = ringOf(0, .3, COL.f), jDot = ringOf(0, .3, COL.g);
const RINGS = [pRing, pCore, qRing, qCore, kRing, kDot, iDot, jDot];
function ringAt(m, x, y, a, s = 1) { W3(x, y, .2, m.position); m.material.opacity = clamp(a); m.visible = a > .01; m.scale.setScalar(s); }

/* ---------- cây cầu gỗ và anh Shiper ---------- */
const bridge = makeBridge(); scene.add(bridge.root); bridge.root.visible = false;
const rider = makeRider(); scene.add(rider.root);
const PV = W3(...P_OPT, 0), QV = W3(...Q_OPT, 0);

/* =====================================================================
   4. CUỐN SÁCH 3D (cảnh riêng, nền trong suốt, ghép lên nền mờ)
   ===================================================================== */
const BOOK = (() => {
  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(24, W / H, .1, 100); cam.position.set(0, 0, 9); cam.lookAt(0, 0, 0);
  sc.add(new THREE.HemisphereLight(0xfff4e6, 0x3a3328, 1.15));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.7); key.position.set(-3, 4, 6); sc.add(key);
  const rim = new THREE.DirectionalLight(0xffc98a, 2.4); rim.position.set(5, 2.5, -4); sc.add(rim);
  const BH = 1.62, BW = BH * 1400 / 1908, BD = .16;
  const cnv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const spine = cnv(128, 1024, (g2, w, h) => {
    const gr = g2.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#163f26'); gr.addColorStop(.5, '#22603a'); gr.addColorStop(1, '#174428'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h);
    g2.fillStyle = '#f2c94c'; g2.fillRect(0, h * .62, w, 10);
    g2.save(); g2.translate(w / 2 + 2, h * .36); g2.rotate(PI / 2); g2.fillStyle = '#ffffff'; g2.font = '800 46px "Be Vietnam Pro"'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText('SKILL TOÁN THỰC TẾ', 0, -14); g2.font = '700 30px "Be Vietnam Pro"'; g2.fillStyle = '#f2c94c'; g2.fillText('HÀM SỐ VÀ VECTO', 0, 30); g2.restore();
    g2.save(); g2.translate(w / 2, h * .82); g2.rotate(PI / 2); g2.fillStyle = '#e8efe9'; g2.font = '600 28px "Be Vietnam Pro"'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('Lê Văn Chiến', 0, 0); g2.restore();
  });
  const pages = (rot) => cnv(512, 64, (g2, w, h) => {
    g2.fillStyle = '#efe8d8'; g2.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g2.fillStyle = `rgba(120,105,80,${.05 + .08 * hash(i * 3.7)})`; g2.fillRect(0, 3 + i * 1.3 * (h - 6) / 60, w, 1); }
    g2.fillStyle = '#20563a'; g2.fillRect(0, 0, w, 3); g2.fillRect(0, h - 3, w, 3);
  });
  const back = cnv(256, 352, (g2, w, h) => { const gr = g2.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d5534'); gr.addColorStop(1, '#123a23'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); g2.fillStyle = '#f2c94c'; g2.fillRect(0, h * .7, w, 4); });
  const M = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .62, metalness: 0, toneMapped: false, transparent: true, ...o });
  const cover = M(null, { roughness: .5 });
  const mats = [M(pages()), M(spine), M(pages()), M(pages()), cover, M(back)];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BD), mats);
  const grp = new THREE.Group(); grp.add(mesh); sc.add(grp);
  return {
    sc, cam, grp, mats, BW, BH,
    async load() {
      const tex = await new THREE.TextureLoader().loadAsync('sach/bia-sach.jpg');
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; cover.map = tex; cover.needsUpdate = true;
      for (const m of mats) if (m.map) m.map.needsUpdate = true;
    },
    setOpacity(a) { for (const m of mats) { m.opacity = a; m.depthWrite = a > .98; } }
  };
})();
// chuyển động của cuốn sách (vị trí màn hình: tâm ở y ≈ 760 px)
const BK = { in0: P_SACH - .3, in1: P_SACH + 1.25, out0: cS.cau + 1.6, out1: P_DE + .55 };
function bookPose(t) {
  const p = eOut(prog(t, BK.in0, BK.in1)), q = ease(prog(t, BK.out0, BK.out1)), u = t - BK.in0;
  const g2 = BOOK.grp;
  g2.position.set(lerp(2.4, 0, p), lerp(-2.2, .38, p) + .03 * Math.sin(1.1 * u), lerp(-3, 0, p));
  g2.rotation.set(lerp(.35, .05, p) + .03 * Math.sin(.8 * u), lerp(-2.4, -.34, p) + .09 * Math.sin(.55 * u), lerp(-.25, .035, p));
  if (q > 0) {                                                  // lao về phía máy quay, quay thẳng mặt bìa
    g2.position.z = lerp(g2.position.z, 7.2, q * q); g2.position.y = lerp(g2.position.y, .05, q); g2.position.x *= 1 - q;
    g2.rotation.y = lerp(g2.rotation.y, 0, q); g2.rotation.x = lerp(g2.rotation.x, 0, q); g2.rotation.z = lerp(g2.rotation.z, 0, q);
  }
  return clamp(prog(t, BK.in0, BK.in0 + .35)) * (1 - prog(t, BK.out1 - .35, BK.out1));
}

/* =====================================================================
   5. MÁY QUAY: trạng thái cầu (tâm, phương vị az, góc ngẩng el, khoảng cách d, fov)
   ===================================================================== */
const angD = a => Math.atan2(Math.sin(a), Math.cos(a));
function sphOf(pos, tgt, fov = 30) { const dx = pos[0] - tgt[0], dy = pos[1] - tgt[1], dz = pos[2] - tgt[2], d = Math.hypot(dx, dy, dz); return { tx: tgt[0], ty: tgt[1], tz: tgt[2], az: Math.atan2(dx, dz), el: Math.asin(dy / d), d, fov }; }
function mixS(A, B, k) {
  return { tx: lerp(A.tx, B.tx, k), ty: lerp(A.ty, B.ty, k), tz: lerp(A.tz, B.tz, k), az: A.az + angD(B.az - A.az) * k, el: lerp(A.el, B.el, k),
    d: Math.exp(lerp(Math.log(A.d), Math.log(B.d), k)), fov: lerp(A.fov ?? 30, B.fov ?? 30, k) };
}
// nhìn thẳng xuống, phía bắc (trục Oy) hướng lên: điểm (cx; cy) của đề nằm ở hàng sy, mỗi đơn vị của đề = ppu điểm ảnh
function topS(cx, cy, ppu, sy = H / 2, fov = 30) {
  const k = ppu / U, d = H / (2 * k * Math.tan(fov * PI / 360));
  return { tx: U * cx, ty: 0, tz: -U * cy - (sy - H / 2) / k, az: 0, el: PI / 2 - .002, d, fov };
}
function applyCam(s) {
  const ce = Math.cos(s.el);
  camera.position.set(s.tx + s.d * ce * Math.sin(s.az), s.ty + s.d * Math.sin(s.el), s.tz + s.d * ce * Math.cos(s.az));
  camera.up.set(0, 1, 0); camera.lookAt(s.tx, s.ty, s.tz);
  if (Math.abs(camera.fov - s.fov) > 1e-4) { camera.fov = s.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}
// các khung nhìn
const HK_A = sphOf([1.6, 2.3, -6.5], [11.5, .3, -62], 44), HK_B = sphOf([6.6, 4.2, -26], [13.5, 0, -76], 44);
const hookDrone = t => mixS(HK_A, HK_B, t / 2.9);                // bay đều về phía trước (đầu video đã đang bay)
const HK_C = { tx: 13.2, ty: 0, tz: -52, az: .1, el: 1.1, d: 170, fov: 30 };
const hookHigh = t => ({ ...HK_C, az: HK_C.az + .018 * (t - HK.rise1), d: HK_C.d * (1 - .012 * (t - HK.rise1)) });
const TOPV = topS(1.5, 5.2, 100, 1010);                          // cả con sông (đề bài, bước 1)
const DE_END = { tx: 12, ty: 0, tz: -53, az: .14, el: .93, d: 150, fov: 30 };
const SONG_V = { tx: 9.5, ty: 0, tz: -52, az: .26, el: .78, d: 118, fov: 30 };
const SONG_HI = { tx: 11, ty: 0, tz: -51, az: .18, el: 1.0, d: 150, fov: 30 };
const SONG_X = { tx: 10.2, ty: 0, tz: -50.5, az: .3, el: .86, d: 58, fov: 30 };
const chonOrbit = t => ({ tx: 10.5, ty: 0, tz: -51, az: .3 + .03 * (t - P_CHON), el: .98, d: 100, fov: 30 });
const TOPB = topS(1.4, 1.5, 150, 1040), TOPU = topS(1.2, 8.7, 150, 880), TOPK = topS(1, 5, 230, 880);
const B3V = { tx: KW.x - .2, ty: .4, tz: KW.z + 1, az: AZ_RIVER + .1, el: .52, d: 36, fov: 30 };
const TOPM = topS(1, 5, 190, 860);
const KQV = { tx: KW.x, ty: .55, tz: KW.z, az: AZ_RIVER - .06, el: .11, d: 23, fov: 34 };
const KQ2 = { tx: KW.x + .6, ty: .5, tz: KW.z + .4, az: AZ_RIVER + .55, el: .34, d: 19, fov: 34 };
const TOPZ = topS(1, 5, 250, 920);
// lộ trình anh Shiper (song: lối Oy → cổng rào → sát bờ; kq: qua cầu → lối vườn S₂)
function routeOf(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, len: cum[cum.length - 1] }; }
function routeAt(R, s, out = V3()) {
  s = clamp(s, 0, R.len); let i = 1; while (i < R.cum.length - 1 && R.cum[i] < s) i++;
  const u = (s - R.cum[i - 1]) / Math.max(1e-6, R.cum[i] - R.cum[i - 1]); return out.lerpVectors(R.pts[i - 1], R.pts[i], clamp(u));
}
const PS1 = WD.PATH_S1, PS2 = WD.PATH_S2;
const RA = (() => {
  const d1 = V3(PS1[2] - PS1[0], 0, PS1[3] - PS1[1]).normalize();
  const A0 = V3(PS1[0], 0, -78), A1 = V3(PS1[0], 0, PS1[1] - 2.6), A2 = V3(PS1[0] + 2.6 * d1.x, 0, PS1[1] + 2.6 * d1.z), A3 = V3(PS1[2], 0, PS1[3]);
  const pts = [A0];
  for (let i = 0; i <= 12; i++) { const u = i / 12, c = V3(PS1[0], 0, PS1[1]); pts.push(V3().addScaledVector(A1, (1 - u) ** 2).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(A2, u * u)); }
  pts.push(A3);
  for (const p of pts) p.y = Math.max(0, WD.heightAt(p.x, p.z));
  return routeOf(pts);
})();
const HEAD_A = V3(PS1[2] - PS1[0], 0, PS1[3] - PS1[1]).normalize();   // hướng xe lúc dừng ở bờ
let RB = null;                                                      // lộ trình qua cầu (dựng sau khi cầu có hình)
function routeB() {
  if (RB) return RB;
  bridge.set(PV, QV, 1);
  const dir = V3().subVectors(PV, QV).setY(0).normalize();
  const pts = [V3(PS1[2], 0, PS1[3]), QV.clone().addScaledVector(dir, -.6)];
  for (let i = 0; i <= 16; i++) pts.push(bridge.deckAt(1 - i / 16, V3()));
  pts.push(PV.clone().addScaledVector(dir, .6), V3(PS2[0], 0, PS2[1]));
  for (const u of [.12, .3]) pts.push(V3(lerp(PS2[0], PS2[2], u), 0, lerp(PS2[1], PS2[3], u)));
  for (const p of pts) if (p.y === 0) p.y = Math.max(0, WD.heightAt(p.x, p.z));
  return (RB = routeOf(pts));
}
// trạng thái anh Shiper tại giây t: { pos, head (hướng), dist (quãng đã chạy, quay bánh), a (độ đậm) }
const _r = V3(), _r2 = V3();
function riderAt(t) {
  if (t < RIDE_A.t0 - .5) return null;
  if (t < P_KQ) {
    const u = prog(t, RIDE_A.t0, RIDE_A.t1), s = RA.len * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)) * .985 + RA.len * .015 * u;
    routeAt(RA, s, _r); routeAt(RA, Math.min(RA.len, s + .8), _r2);
    const head = u >= 1 ? HEAD_A.clone() : V3().subVectors(_r2, _r).setY(0).normalize();
    if (u >= .995) head.copy(HEAD_A);
    return { pos: _r.clone(), head, dist: s, a: clamp(prog(t, RIDE_A.t0 - .5, RIDE_A.t0)), moving: u > 0 && u < 1 };
  }
  const R = routeB(), s = Math.max(0, (t - RIDE_B.t0) * RIDE_B.v);
  routeAt(R, s, _r); routeAt(R, Math.min(R.len, s + .8), _r2);
  const head = s <= 0 ? HEAD_A.clone() : V3().subVectors(_r2, _r).setY(0).normalize();
  if (head.lengthSq() < .5) head.copy(HEAD_A);
  return { pos: _r.clone(), head, dist: RA.len + s, a: 1, moving: s > 0 && s < R.len };
}
// máy quay bám theo xe (sau lưng, cao hơn, lệch phải một chút)
function chaseCam(t) {
  const R = riderAt(Math.max(t, RIDE_A.t0)), h = R.head, side = V3(-h.z, 0, h.x);
  const pos = R.pos.clone().addScaledVector(h, -9).addScaledVector(side, .9); pos.y += 4.8;
  const tgt = R.pos.clone().addScaledVector(h, 6); tgt.y += .2;
  return sphOf([pos.x, pos.y, pos.z], [tgt.x, tgt.y, tgt.z], 42);
}
// [mốc bắt đầu, thời gian chuyển, trạng thái hoặc hàm của t] — mỗi mốc hòa dần từ kết quả trước sang trạng thái của nó
const CAMK = [
  [0, 0, hookDrone],
  [HK.rise0, HK.rise1 - HK.rise0, t => t < HK.rise1 ? HK_C : hookHigh(t)],
  [DM.r0 - .6, 0, TOPV],
  [DM.tl0, DM.tl1 - DM.tl0, DE_END],
  [P_SONG + .1, 2.4, SONG_V],
  [RIDE_A.t0 - .6, 2.0, chaseCam],
  [cG.doc - .4, 2.2, SONG_HI],
  [cG.xien + .2, 1.8, SONG_X],
  [P_CHON, 2.2, chonOrbit],
  [P_B1 - .15, 1.8, TOPV],
  [c1.kep + .5, 1.5, TOPB],
  [c1.dh + .1, 1.5, TOPU],
  [c1.f, 1.4, TOPV],
  [P_B2 - .15, 1.7, TOPK],
  [P_B3 - .15, 2.2, B3V],
  [P_B4 - .15, 2.0, TOPM],
  [P_CA + .8, 0, KQV],
  [c6.C + .2, 2.6, KQ2],
  [P_BAY - .15, 1.9, TOPZ],
];
function camAt(t) {
  let s = null;
  for (const [t0, d, st] of CAMK) {
    if (t < t0) break;
    const S = typeof st === 'function' ? st(t) : st;
    s = (!s || d <= 0) ? S : mixS(s, S, ease(clamp((t - t0) / d)));
  }
  return s;
}

/* =====================================================================
   6. CẬP NHẬT CẢNH 3D THEO THỜI GIAN
   ===================================================================== */
// chân cầu (nét vàng) theo cảnh: trả về { P, Q, a } (tọa độ đề) hoặc null
function hookXp(t) { const u = prog(t, HK.sl0, HK.sl1); return u < .55 ? lerp(.85, 1.56, eSine(u / .55)) : lerp(1.56, X_OPT, ease((u - .55) / .45)); }
function b4T(t) {                                                 // tham số t của cầu đối xứng ở bước 4: 0,32 → 0,02 → 0,28 → t₀
  const k0 = c4.keo + .1;
  if (t < k0) return .3;
  const a = prog(t, k0, k0 + 1.6), b = prog(t, k0 + 1.6, k0 + 3.1), c = prog(t, k0 + 3.1, k0 + 4.3);
  if (a < 1) return lerp(.3, .015, eSine(a));
  if (b < 1) return lerp(.015, .28, eSine(b));
  return lerp(.28, T_OPT, ease(c));
}
function bridgeLine(t) {
  if (t < HK.sl0 - .3) return null;
  if (t < P_SACH + .6) { const B = bridgeFromP(hookXp(t)); return { P: B.P, Q: B.Q, a: prog(t, HK.sl0 - .3, HK.sl0 + .1) }; }
  if (t < cG.xien) return null;
  if (t < P_B1 + .6) return { P: P_OPT, Q: Q_OPT, a: prog(t, cG.xien + .3, cG.xien + .8) * (1 - prog(t, P_B1, P_B1 + .5)) };
  if (t < P_B3 - .2) return null;
  if (t < P_B4 + .1) return { P: P_OPT, Q: Q_OPT, a: prog(t, c3.vg + .2, c3.vg + .7) };
  if (t < P_CA + .6) { const tt = b4T(t); return { P: Psym(tt), Q: Qsym(tt), a: 1 }; }
  if (t < P_KQ - .1) return null;
  if (t < P_BAY + .6) return { P: P_OPT, Q: Q_OPT, a: prog(t, c6.L - .2, c6.L + .3) * (1 - prog(t, c6.C, c6.C + .5)) };
  if (t < P_WEB) return { P: P_OPT, Q: Q_OPT, a: .55 * prog(t, c7.b0, c7.b0 + .5) };
  return null;
}
// độ đậm hệ trục, hai bờ
function axesA(t) {
  if (t < DM.l0) return 0;
  if (t < P_SONG + 2) return ease(prog(t, DM.l0, DM.l1)) * (1 - ease(prog(t, P_SONG + .4, P_SONG + 1.6)));
  if (t < P_B1 + 2) return ease(prog(t, P_B1 - .2, P_B1 + .8));
  if (t < P_B3 + 1) return 1 - .7 * ease(prog(t, P_B3, P_B3 + 1));
  if (t < P_KQ) return .3 + .7 * ease(prog(t, P_B4, P_B4 + 1));
  if (t < P_BAY) return 0;
  return .6 * ease(prog(t, P_BAY, P_BAY + 1));
}
function curvesA(t) {
  if (t < P_SACH + .6) return 1;                                  // mở đầu: vẽ dần (độ dài điều khiển riêng)
  if (t < DM.l0) return 0;
  if (t < P_SONG + 2) return ease(prog(t, DM.l0, DM.l1)) * (1 - .55 * ease(prog(t, P_SONG + .4, P_SONG + 1.6)));
  if (t < P_B1) return .45 + .2 * ease(prog(t, cG.doc, cG.doc + 1));
  if (t < P_KQ) return ease(prog(t, P_B1 - .2, P_B1 + .8)) * .55 + .45;
  if (t < P_BAY) return .35 * (1 - prog(t, P_KQ, P_KQ + .8)) + .0;
  return ease(prog(t, P_BAY, P_BAY + 1));
}
const _cp = V3();
function update3D(t) {
  const S = camAt(t); applyCam(S);
  const rs = v => clamp(camera.position.distanceTo(v) / 55, .28, 3);
  // hai bờ: mở đầu vẽ dần theo hoành độ
  const ca = curvesA(t);
  if (t < P_SACH + .6) {
    const u = ease(prog(t, HK.draw0, HK.draw1)), n = Math.max(2, Math.round(NC * u));
    lF.set(PF.slice(0, n)); lG.set(PG.slice(0, n)); lF.opacity(u > 0 ? 1 : 0); lG.opacity(u > 0 ? 1 : 0);
  } else { lF.set(PF); lG.set(PG); lF.opacity(ca); lG.opacity(ca); }
  const ax = axesA(t); lOx.opacity(ax); lOy.opacity(ax); lAB.opacity(ax);
  // cầu (nét vàng) + vòng P, Q
  const BL = bridgeLine(t);
  for (const m of RINGS) m.visible = false;
  if (BL && BL.a > .01) {
    const Pw = W3(...BL.P, 0), Qw = W3(...BL.Q, 0);
    lPQ.set([W3(...BL.P, .3), W3(...BL.Q, .3)]).opacity(BL.a).width(6.5 + 3 * Math.max(0, Math.sin((t - c6.L) * 9)) * (t > c6.L && t < c6.L + 1 ? 1 : 0));
    const sp = rs(Pw);
    ringAt(pRing, ...BL.P, BL.a, sp * (1 + .12 * Math.sin(t * 4))); ringAt(pCore, ...BL.P, BL.a, sp);
    ringAt(qRing, ...BL.Q, BL.a * .9, rs(Qw) * (1 + .12 * Math.sin(t * 4 + 1))); ringAt(qCore, ...BL.Q, BL.a, rs(Qw));
  } else lPQ.opacity(0);
  // tâm K và hai điểm uốn
  const kA = (t > P_B2 && t < P_KQ + .5 ? ease(prog(t, c2.K - .2, c2.K + .3)) : 0) * (1 - prog(t, P_CA - .3, P_CA)) + (t > P_KQ && t < P_BAY + .5 ? ease(prog(t, c6.vg, c6.vg + .4)) * (1 - prog(t, c6.C, c6.C + .5)) : 0)
    + (t > P_BAY ? .9 * prog(t, c7.b329, c7.b329 + .4) * (1 - prog(t, c7.b341, c7.b341 + .4)) : 0);
  if (kA > .01) { const s = rs(KW); ringAt(kRing, ...PT.K, kA, s * (1 + .18 * Math.sin(t * 3) + (t > ROT.t0 && t < ROT.t1 + .6 ? .4 : 0))); ringAt(kDot, ...PT.K, kA, s); }
  const ijA = (t > P_B2 - .5 && t < P_B3 + .6 ? ease(prog(t, c2.uon + 1.0, c2.uon + 1.5)) * (1 - prog(t, P_B3, P_B3 + .5)) : 0)
    + (t > P_BAY ? prog(t, c7.b329, c7.b329 + .4) * (1 - prog(t, c7.b341 + .6, c7.b341 + 1)) : 0) + (t > P_BAY ? prog(t, c7.b341, c7.b341 + .4) : 0) * 0;
  if (ijA > .01) { ringAt(iDot, ...PT.I, ijA, rs(W3(...PT.I, 0))); ringAt(jDot, ...PT.J, ijA, rs(W3(...PT.J, 0))); }
  if (t > c7.b341 - .1 && t < P_WEB) ringAt(iDot, ...PT.I, prog(t, c7.b341, c7.b341 + .4), rs(W3(...PT.I, 0)));
  // xoay 180° quanh K (bước 2)
  const rf = t > ROT.t0 - .2 && t < ROT.t1 + 1.8 ? prog(t, ROT.t0 - .2, ROT.t0 + .1) * (1 - prog(t, ROT.t1 + 1.2, ROT.t1 + 1.8)) : 0;
  if (rf > .01) {
    const th = PI * ease(prog(t, ROT.t0, ROT.t1));
    lRotF.set(rotPts(baseF, th)).opacity(rf); lRotG.set(rotPts(baseG, th)).opacity(rf);
    const arc = []; for (let i = 0; i <= 28; i++) { const a = th * i / 28; arc.push(V3(KW.x + 2.6 * Math.sin(a), .6, KW.z - 2.6 * Math.cos(a))); }
    lArc.set(arc).opacity(rf);
  } else { lRotF.opacity(0); lRotG.opacity(0); lArc.opacity(0); }
  // tiếp tuyến: bước 3 (tại P, Q), bẫy 3,29 (tại I, J)
  const tanP = t > P_B3 && t < P_B4 + .3 ? prog(t, c3.ss + .1, c3.ss + .6) * (1 - prog(t, P_B4 - .2, P_B4 + .3)) : 0;
  const tanI = t > P_BAY && t < P_WEB ? prog(t, c7.b329 + .1, c7.b329 + .6) * (1 - prog(t, c7.b341, c7.b341 + .5)) : 0;
  if (tanP > .01 || tanI > .01) {
    const [A, B, L] = tanP > .01 ? [P_OPT, Q_OPT, .95] : [PT.I, PT.J, 1.1];
    const dA = Math.hypot(1, fp(A[0])), dB = Math.hypot(1, fp(B[0]));
    lT1.set([W3(A[0] - L / dA, A[1] - L * fp(A[0]) / dA, .3), W3(A[0] + L / dA, A[1] + L * fp(A[0]) / dA, .3)]).opacity(Math.max(tanP, tanI));
    lT2.set([W3(B[0] - L / dB, B[1] - L * fp(B[0]) / dB, .3), W3(B[0] + L / dB, B[1] + L * fp(B[0]) / dB, .3)]).opacity(Math.max(tanP, tanI));
  } else { lT1.opacity(0); lT2.opacity(0); }
  if (tanI > .01) { const tv = 1 / Math.sqrt(37), nx = 6 * tv, ny = -tv, dd = 2 * tv; lTD.set([W3(1 - nx * dd / 2, 5 - ny * dd / 2, .36), W3(1 + nx * dd / 2, 5 + ny * dd / 2, .36)]).opacity(tanI * prog(t, c7.b329 + .5, c7.b329 + 1)); }
  else lTD.opacity(0);
  // cầu thẳng đứng 20 m: câu chuyện (trượt dọc sông), bước 3 (p = q), bẫy 20 m
  let vx = null, va = 0;
  if (t > cG.doc && t < cG.xien + .6) { vx = lerp(.22, 1.82, eSine(prog(t, cG.doc + .35, cG.doc + 3.6))); va = prog(t, cG.doc + .1, cG.doc + .5) * (1 - prog(t, cG.xien, cG.xien + .5)); }
  else if (t > c3.pq && t < c3.K + .6) { vx = X_OPT; va = prog(t, c3.pq + .1, c3.pq + .5) * (1 - prog(t, c3.K, c3.K + .5)); }
  else if (t > c7.b20 && t < c7.b329 + .6) { vx = X_OPT; va = prog(t, c7.b20 + .1, c7.b20 + .5) * (1 - prog(t, c7.b329, c7.b329 + .5)); }
  if (vx !== null && va > .01) lVert.set([W3(vx, f(vx), .34), W3(vx, g(vx), .34)]).opacity(va); else lVert.opacity(0);
  // bẫy 3,41: chân cầu tại I
  const ba = t > c7.b341 && t < P_WEB ? prog(t, c7.b341 + .1, c7.b341 + .6) : 0;
  if (ba > .01) lBad.set([W3(...BAD.P, .32), W3(...BAD.Q, .32)]).opacity(ba); else lBad.opacity(0);
  // cây cầu gỗ: lắp ở phần kết quả, giữ tới hết phần bẫy
  const bu = t >= P_KQ - .2 && t < P_WEB ? clamp((t - BUILD.t0) / (BUILD.t1 - BUILD.t0)) : 0;
  if (bu > 0) bridge.set(PV, QV, bu); else bridge.root.visible = false;
  // anh Shiper
  const R = t < P_WEB ? riderAt(t) : null;
  if (R && R.a > .01) {
    rider.root.position.copy(R.pos); rider.root.rotation.y = Math.atan2(R.head.x, R.head.z);
    rider.pose(R.dist, .15 * Math.sin(t * 1.3), 0, R.moving ? .012 * Math.sin(R.dist * 9) : 0); rider.setOpacity(R.a);
    rider.halo.material.opacity = .45 * R.a * (R.moving ? 1 : .6) * clamp((camera.position.distanceTo(R.pos) - 14) / 30);
  } else rider.setOpacity(0);
  // bóng đổ dồn vào vùng đang quay; bụi nắng quanh tâm khung
  const close = S.d < 45;
  if (close) WD.setShadow(S.tx, S.tz, 26); else WD.setShadow(15, -50, 100);
  WD.motes.update(t, S.tx, S.tz, close ? 22 : 60);
  WD.update(t, camera);
}
// chim: mở đầu bay ngang trước flycam, sau đó lượn vòng rộng quanh khu vườn
WD.setBirdPath(t => {
  if (t < 9) return [V3(44 - 10.5 * t, 9 + .4 * Math.sin(t * 1.7), -40 + 1.6 * t), V3(-1, 0, .15).normalize()];
  const a = t * .05 + 1.2;
  return [V3(15 + Math.cos(a) * 95, 30 + 4 * Math.sin(t * .3), -60 + Math.sin(a) * 120), V3(-Math.sin(a) * 95, 0, Math.cos(a) * 120).normalize()];
});

/* ---------- chiếu điểm 3D lên khung hình ---------- */
const _pv = V3();
function proj(X, Y, Z) { _pv.set(X, Y, Z).project(camera); return [(_pv.x * .5 + .5) * W, (-_pv.y * .5 + .5) * H, _pv.z < 1 && _pv.z > -1]; }
const pm = (x, y, h = 0) => proj(U * x, h, -U * y);

/* =====================================================================
   7. TIỆN ÍCH 2D
   ===================================================================== */
function tag(s, X, Y, o = {}) {                                   // chữ có viền tối, đọc rõ trên nền 3D
  txt(s, X, Y, { size: o.size || 34, w: o.w || 700, fill: o.fill || C.ink, a: o.a ?? 1, stroke: 'rgba(10,10,12,.82)', sw: o.sw || 8, shadow: false, it: o.it, font: o.font, align: o.align, ls: o.ls, sc: o.sc });
}
function mtag(tex, X, Y, o = {}) {                                // nhãn công thức (MathJax) có quầng tối
  mtext('$' + tex + '$', X, Y, { ms: o.ms || 42, mc: o.col || C.ink, color: o.col || C.ink, a: o.a ?? 1, shadow: 'rgba(0,0,0,.95)', blur: o.blur ?? 12, align: o.align, sc: o.sc });
}
function vpill(s, X, Y, col, a, o = {}) { if (a > .01) pill(s, X, Y, { size: o.size || 32, w: 700, color: col, border: col, bg: 'rgba(14,13,15,.88)', a, font: o.font, sc: o.sc }); }
function seg2(A, B, col, w, a, dash) {
  if (a <= .01) return; const g = ctx; g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); g.restore();
}
function poly2(P, col, w, a) { if (a <= .01) return; const g = ctx; g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore(); }
// góc vuông tại điểm A của đề (hướng u, v đơn vị trong hệ trục đề), cạnh s đơn vị
function rightMark(A, u, v, s, col, a, h = .32) {
  const p = (k, l) => pm(A[0] + s * (k * u[0] + l * v[0]), A[1] + s * (k * u[1] + l * v[1]), h);
  poly2([p(1, 0), p(1, 1), p(0, 1)], col, 3, a);
}
const unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
// cầu thẳng đứng (đỏ): vị trí x và độ đậm — dùng chung cho hình 3D và nhãn
function vertAt(t) {
  if (t > cG.doc && t < cG.xien + .6) return { x: lerp(.22, 1.7, eSine(prog(t, cG.doc + .8, cG.doc + 3.7))), a: prog(t, cG.doc + .5, cG.doc + .9) * (1 - prog(t, cG.xien - .2, cG.xien + .3)) };
  if (t > c3.pq && t < c3.K + .6) return { x: X_OPT, a: prog(t, c3.pq + .1, c3.pq + .5) * (1 - prog(t, c3.K, c3.K + .5)) };
  if (t > c7.b20 && t < c7.b329 + .6) return { x: X_OPT, a: prog(t, c7.b20 + .1, c7.b20 + .5) * (1 - prog(t, c7.b329, c7.b329 + .5)) };
  return null;
}

/* =====================================================================
   8. MỞ ĐẦU: flycam trên sông → hai bờ sáng lên thành đồ thị → cầu nào ngắn nhất?
   ===================================================================== */
function band(cy, h, a, k = .5) {                                 // dải tối mờ dọc sau chữ trên nền 3D sáng
  if (a <= .01) return; const g = ctx, gr = g.createLinearGradient(0, cy - h, 0, cy + h);
  gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.5, `rgba(8,7,10,${k})`); gr.addColorStop(1, 'rgba(8,7,10,0)');
  g.save(); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, cy - h, W, 2 * h); g.restore();
}
function drawHook(t) {
  const out = 1 - prog(t, P_SACH - .3, P_SACH + .2);
  const p1 = eOut(prog(t, cH.a - .1, cH.a + .5)), q1 = ease(prog(t, cH.b - .4, cH.b - .05)), a1 = p1 * (1 - q1) * out;
  if (a1 > .01) {
    const dy = (1 - p1) * 40 - q1 * 30;
    band(530 + dy, 200, a1, .42);
    txt('Con sông này chính là', W / 2, 470 + dy, { size: 52, w: 600, a: a1, blur: 24 });
    const glow = prog(t, HK.draw0, HK.draw0 + .4) * (1 - prog(t, HK.draw1, HK.draw1 + .8));
    txt('ĐỒ THỊ HÀM BẬC BA!', W / 2, 574 + dy, { size: 84, w: 800, gold: true, a: a1, sc: lerp(1.25, 1, eBack(prog(t, cH.a + .15, cH.a + .7))) * (1 + .04 * glow), blur: 30 + 30 * glow, shadow: glow > .05 ? 'rgba(241,220,171,.55)' : undefined });
  }
  const p2 = eOut(prog(t, cH.b - .1, cH.b + .45)), a2 = p2 * out;
  if (a2 > .01) {
    const dy = (1 - p2) * 40;
    band(1540 + dy, 210, a2, .4);
    txt('Bắc cầu chỗ nào thì', W / 2, 1476 + dy, { size: 52, w: 600, a: a2, blur: 24 });
    txt('NGẮN NHẤT?', W / 2, 1584 + dy, { size: 100, w: 800, gold: true, a: a2, sc: lerp(1.3, 1, eBack(prog(t, cH.b + .1, cH.b + .65))), blur: 30 });
  }
  // tên hai bờ khi vừa vẽ xong
  const la = prog(t, HK.draw1 - .4, HK.draw1 + .2) * (1 - prog(t, HK.sl0 - .2, HK.sl0 + .3)) * out;
  if (la > .01) {
    const [fx, fy] = pm(2.72, f(2.72)), [gx, gy] = pm(-.62, g(-.62));
    chipM(Math.min(W - 120, fx + 120), fy, cm('y = f(x)', 'f'), la, { size: 30, ms: 36, border: hexA(CF, .6) });
    chipM(Math.max(150, gx - 140), gy, cm('y = f(x) + 2', 'g'), la, { size: 30, ms: 36, border: hexA(CGV, .6) });
  }
  // độ dài cây cầu đang trượt dọc sông
  if (t > HK.sl0 - .3) {
    const B = bridgeFromP(hookXp(t)), [x1, y1] = pm(...B.P), [x2, y2] = pm(...B.Q), a = prog(t, HK.sl0 - .2, HK.sl0 + .2) * out;
    vpill('PQ = ' + fmt(B.L * U, 1) + ' m', Math.min(W - 190, (x1 + x2) / 2 + 175), (y1 + y2) / 2 + 6, CB, a, { font: MONO, size: 34 });
  }
}

/* =====================================================================
   9. GIỚI THIỆU SÁCH (cuốn sách 3D vẽ ở render(); ở đây chữ và các ý trên bìa)
   ===================================================================== */
function bookShadow(t, a) {                                       // bóng mềm dưới sách
  const g = ctx, y = 1185, k = 1 - ease(prog(t, BK.out0, BK.out1));
  g.save(); g.globalAlpha = a * .75 * k; const gr = g.createRadialGradient(W / 2, y, 10, W / 2, y, 330);
  gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.translate(W / 2, y); g.scale(1, .16); g.translate(-W / 2, -y);
  g.beginPath(); g.arc(W / 2, y, 330, 0, 7); g.fill(); g.restore();
}
function drawSach(t) {
  const A = clamp(prog(t, P_SACH - .25, P_SACH + .35)) * (1 - prog(t, BK.out0, BK.out0 + .45));
  if (A <= .01) return;
  const [ka, kdy] = appear(t, P_SACH - .1, null, .6);
  txt('GIỚI THIỆU SÁCH', W / 2, 228 + kdy, { size: 30, w: 600, font: MONO, fill: C.gold, ls: 8, a: ka * A });
  const L = (t0, s, y, o) => { const [a, dy, sc] = appear(t, t0, null, .55); if (a > .01) txt(s, W / 2, y + dy * .6, { ...o, a: a * A * (o.a ?? 1), sc: o.sc ?? 1 }); };
  L(cS.ten + .1, '“Skill Toán Thực Tế – Hàm số và Vecto”', 1268, { size: 40, w: 700, fill: C.goldS, it: true });
  L(cS.tg, 'Tác giả: Lê Văn Chiến (Anh Shiper Toán)', 1340, { size: 36, w: 600 });
  L(cS.tg + .6, 'Nhà xuất bản Dân Trí', 1398, { size: 31, w: 500, fill: C.ink2 });
  const items = ['Rèn kỹ năng giải toán thực tế', 'Nhiều dạng bài tập có lời giải chi tiết', 'Ứng dụng trong học tập và cuộc sống'];
  items.forEach((s, i) => {
    const t0 = cS.ky + .1 + i * .55, [a, dy] = appear(t, t0, null, .5); if (a <= .01) return;
    const y = 1490 + i * 76 + dy * .5, w = tw(s, { size: 32, w: 600 }) + 100, x0 = W / 2 - w / 2, g = ctx;
    g.save(); g.globalAlpha = a * A; rrect(x0, y - 32, w, 64, 32); g.fillStyle = 'rgba(14,13,15,.82)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(241,220,171,.42)'; g.stroke();
    const gr = g.createLinearGradient(x0 + 18, 0, x0 + 58, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.beginPath(); g.arc(x0 + 38, y, 17, 0, 7); g.fill(); g.restore();
    txt('✓', x0 + 38, y + 1, { size: 24, w: 800, fill: '#141210', a: a * A, shadow: false });
    txt(s, x0 + 70, y + 1, { size: 32, w: 600, align: 'left', a: a * A, shadow: false });
  });
  const pp = prog(t, cS.cau, cS.cau + .45);
  if (pp > 0) pill('CÂU 6 · BẮC CẦU QUA SÔNG', W / 2, 1745, { size: 38, w: 800, color: '#141210', bg: C.goldS, border: C.goldS, a: A * clamp(pp * 2), sc: lerp(1.5, 1, eBack(pp)), ls: 2 });
}

/* =====================================================================
   10. ĐỀ BÀI: ảnh trang sách → tô sáng từng ý → phóng to hình vẽ → vẽ lại đúng tỉ lệ → con sông 3D
   Tọa độ đo trên ảnh gốc sach/trang-de.jpg (1542 × 1008): gốc O ≈ (1095; 810), x = 3 ở 1355 px (86,67 px/đơn vị),
   AB (y = 10) ở 437 px (37,3 px/đơn vị). Hình trong sách là hình minh họa (không đúng tỉ lệ) nên vẽ lại cho đúng.
   ===================================================================== */
const PHOTO = { img: null };
const PT0 = { ax: 771, ay: 524, cx: 540, cy: 848, s: .64, r: -.026 }, PT1 = { ax: 1160, ay: 612, cx: 540, cy: 1010, s: 1.52, r: 0 };
function photoT(t) {
  const k = ease(prog(t, DM.zm0, DM.zm1));
  return { ax: lerp(PT0.ax, PT1.ax, k), ay: lerp(PT0.ay, PT1.ay, k), cx: lerp(PT0.cx, PT1.cx, k), cy: lerp(PT0.cy, PT1.cy, k), s: Math.exp(lerp(Math.log(PT0.s), Math.log(PT1.s), k)), r: lerp(PT0.r, PT1.r, k) };
}
const p2s = (T, sx, sy) => { const dx = (sx - T.ax) * T.s, dy = (sy - T.ay) * T.s, c = Math.cos(T.r), s = Math.sin(T.r); return [T.cx + dx * c - dy * s, T.cy + dx * s + dy * c]; };
// dòng chữ của đề (đường giữa dòng, px ảnh gốc): [x0, y0, x1, y1]
const HLS = {
  v: [[51, 186, 1446, 227], [49, 255, 1457, 292]],
  bo: [[52, 314, 797, 334], [52, 384, 798, 404], [47, 472, 600, 487]],
  B: [[600, 487, 801, 492], [40, 567, 796, 587], [51, 649, 592, 663]],
  hoi: [[598, 663, 807, 669], [40, 709, 807, 730], [53, 776, 809, 797], [43, 844, 615, 859]],
};
const segLen = s => Math.hypot(s[2] - s[0], s[3] - s[1]);
function drawHL(T, segs, u, a) {                                  // bút dạ quang: nhân màu vàng lên giấy
  const tot = segs.reduce((q, s) => q + segLen(s), 0); let rem = tot * u;
  const g = ctx; g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffd24a';
  for (const s of segs) {
    if (rem <= 0) break;
    const L = segLen(s), k = Math.min(1, rem / L), h = 19; rem -= L;
    const x1 = lerp(s[0], s[2], k), y1 = lerp(s[1], s[3], k);
    const P = [[s[0], s[1] - h], [x1, y1 - h], [x1, y1 + h], [s[0], s[1] + h]].map(([x, y]) => p2s(T, x, y));
    g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
  }
  g.restore();
}
const bookMap = T => (x, y) => p2s(T, 1095 + 86.67 * x, 810 - 37.3 * y);
function graphMap(t) {
  const B = bookMap(photoT(t)), k = ease(prog(t, DM.m0, DM.m1));
  if (k <= 0) return B;
  if (k >= 1) return (x, y) => pm(x, y);
  return (x, y) => { const a = B(x, y), b = pm(x, y); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
}
// đồ thị 2D vẽ qua phép đặt M(x, y) → điểm ảnh: nền sông, hệ trục, hai bờ, tên các điểm
function graph2D(M, o) {
  const g = ctx, a = o.a ?? 1, path = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
  const N = 220, cf = [], cgg = [], nd = Math.round(N * (o.draw ?? 1));
  for (let i = 0; i <= nd; i++) { const x = XA + (XB - XA) * i / N; cf.push(M(x, f(x))); cgg.push(M(x, f(x) + 2)); }
  const fa = a * (o.fill ?? 0), la = a * (o.lines ?? 0);
  if (fa > .01 || la > .01) {
    g.save(); path([[-1.15, -.38], [3.75, -.38], [3.75, 10.95], [-1.15, 10.95]].map(([x, y]) => M(x, y))); g.closePath(); g.clip();
    if (fa > .01) { g.globalAlpha = fa; path(cf.concat(cgg.slice().reverse())); g.closePath(); g.fillStyle = 'rgba(96,160,205,.4)'; g.fill(); }
    if (la > .01) {
      g.globalAlpha = la; g.lineJoin = 'round'; g.lineCap = 'round';
      for (const [pts, col] of [[cf, CF], [cgg, CGV]]) { g.shadowColor = col; g.shadowBlur = 16; g.strokeStyle = col; g.lineWidth = 5; path(pts); g.stroke(); }
      g.shadowBlur = 0; g.setLineDash([12, 9]); g.strokeStyle = 'rgba(236,230,218,.85)'; g.lineWidth = 2.5; path([M(0, 10), M(2, 10)]); g.stroke(); g.setLineDash([]);
    }
    g.restore();
  }
  if (la > .01) {                                                 // hệ trục + vạch chia
    const O = M(0, 0), X1 = M(3.62, 0), Y1 = M(0, 11.35);
    seg2(M(-1.12, 0), X1, '#ece6da', 3, la); seg2(M(0, -.55), Y1, '#ece6da', 3, la);
    arrowHead(X1[0], X1[1], Math.atan2(X1[1] - O[1], X1[0] - O[0]), '#ece6da', la, 18); arrowHead(Y1[0], Y1[1], Math.atan2(Y1[1] - O[1], Y1[0] - O[0]), '#ece6da', la, 18);
    for (const x of [1, 2, 3]) { const P = M(x, 0); seg2([P[0], P[1] - 7], [P[0], P[1] + 7], '#ece6da', 2.5, la); }
    for (const y of [2, 4, 6, 8, 10]) { const P = M(0, y); seg2([P[0] - 7, P[1]], [P[0] + 7, P[1]], '#ece6da', 2.5, la); }
  }
  const lb = a * (o.labels ?? 0);
  if (lb > .01) {
    const at = (x, y, dx, dy) => { const P = M(x, y); return [clamp(P[0] + dx, 135, W - 135), P[1] + dy]; };
    const vis = (x, y) => { const P = M(x, y); return clamp((P[1] - 380) / 70) * clamp((1860 - P[1]) / 70); };
    mtag('O', ...at(0, 0, -26, 30), { a: lb * vis(0, -.3), ms: 40 }); mtag('3', ...at(3, 0, 4, 32), { a: lb * vis(3, -.3), ms: 38 });
    mtag('x', ...at(3.62, 0, -4, -30), { a: lb, ms: 38 }); mtag('y', ...at(0, 11.35, 26, 8), { a: lb * vis(0, 11.35), ms: 38 });
    mtag('A', ...at(0, 10, -30, -4), { a: lb * vis(0, 10), ms: 40 }); mtag(o.bLabel || 'B', ...at(2, 10, 0, -34), { a: lb * vis(2, 10.6), ms: 40, col: o.bLabel ? C.goldS : C.ink });
    mtag('S_1', ...at(.55, 8.25, 0, 0), { a: lb * (o.sA ?? 1) * vis(.55, 8.25), ms: 46 }); mtag('S_2', ...at(2.05, 3.0, 0, 0), { a: lb * (o.sA ?? 1) * vis(2.05, 3), ms: 46 });
    if (o.names !== false) { mtag('y = f(x)', ...at(2.78, f(2.78), 92, 0), { a: lb, ms: 34, col: CF }); mtag('y = f(x) + 2', ...at(-.66, f(-.66) + 2, -100, 0), { a: lb, ms: 34, col: CGV }); }
  }
}
const DE_CH = [[cD.v, 'Hai vườn $S_1,\\ S_2$ · đơn vị $10$ m'], [cD.bo, 'Hai bờ: ' + cm('y = f(x)', 'f') + ' và ' + cm('y = f(x) + 2', 'g') + ', $f$ bậc ba'],
  [cD.B, '$B(a;\\,10)$ là cực đại · $AB \\parallel Ox$'], [cD.hoi, 'Cầu nối hai vườn ngắn nhất: $\\,?$ m']];
function drawDe(t) {
  const T = photoT(t), pe = eOut(prog(t, P_DE + .05, P_DE + .8)), pa = pe * (1 - prog(t, DM.pout, DM.pout + .55));
  if (pa > .01 && PHOTO.img) {
    const g = ctx, s = T.s * lerp(1.2, 1, pe), r = T.r + (1 - pe) * .05, T2 = { ...T, s, r };
    // phóng to thì ảnh nằm gọn trong một thẻ bo góc dưới tiêu đề (không đè chữ "Câu 6")
    const kz = ease(prog(t, DM.zm0, DM.zm1)), cx0 = lerp(-80, 28, kz), cy0 = lerp(-80, 372, kz), cx1 = lerp(W + 80, W - 28, kz), cy1 = lerp(H + 80, 1606, kz);
    g.save(); if (kz > 0) { rrect(cx0, cy0, cx1 - cx0, cy1 - cy0, 38 * kz); g.clip(); }
    g.globalAlpha = pa; g.translate(T.cx, T.cy); g.rotate(r); g.scale(s, s); g.translate(-T.ax, -T.ay);
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60 / s; g.shadowOffsetY = 22 / s;
    g.drawImage(PHOTO.img, 0, 0); g.restore();
    if (kz > .7) { g.save(); g.globalAlpha = pa * (kz - .7) / .3; rrect(cx0, cy0, cx1 - cx0, cy1 - cy0, 38 * kz); g.lineWidth = 3; g.strokeStyle = 'rgba(241,220,171,.55)'; g.stroke(); g.restore(); }
    const hlA = pa * (1 - prog(t, DM.zm0, DM.zm0 + .5));
    if (hlA > .01) [['v', cD.v], ['bo', cD.bo], ['B', cD.B], ['hoi', cD.hoi]].forEach(([k, c]) => { const u = prog(t, c + .1, c + 1.6); if (u > 0) drawHL(T2, HLS[k], ease(u), hlA * .8); });
    // khung vàng quanh hình vẽ trước khi phóng to
    const fa = pa * prog(t, cD.hoi + .3, cD.hoi + .8) * (1 - prog(t, DM.zm0 + .3, DM.zm1));
    if (fa > .01) { const Q = [[842, 352], [1488, 352], [1488, 872], [842, 872]].map(([x, y]) => p2s(T2, x, y)); g.save(); g.globalAlpha = fa; g.strokeStyle = C.goldS; g.lineWidth = 4; g.shadowColor = C.goldS; g.shadowBlur = 16; g.beginPath(); Q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke(); g.restore(); }
  }
  // các ý rút ra từ đề (dưới ảnh)
  const chA = 1 - prog(t, DM.zm0 - .3, DM.zm0 + .2);
  DE_CH.forEach(([c, s], i) => { const [a, dy, sc] = appear(t, c + .3, null, .5); if (a * chA > .01) chipM(W / 2, 1268 + i * 92 + dy * .5, s, a * chA, { size: 32, ms: 36, col: C.ink, sc }); });
  // đồ thị vẽ lại đúng tỉ lệ, biến thành con sông 3D
  const ga = prog(t, DM.gin, DM.gin + .6) * (1 - prog(t, P_SONG - .4, P_SONG + .2));
  if (ga > .01) {
    const M = graphMap(t), k3 = ease(prog(t, DM.r0, DM.r1)), lo = 1 - ease(prog(t, DM.l0, DM.l1));
    graph2D(M, { a: ga, fill: .9 * (1 - k3) * prog(t, DM.gin + 1.0, DM.gin + 1.5), lines: lo, draw: ease(prog(t, DM.gin, DM.gin + 1.1)),
      labels: prog(t, DM.pout + .35, DM.pout + .85) * (1 - prog(t, DM.tl0 + 1.2, DM.tl0 + 1.8)), names: true });
    const ca = prog(t, DM.m0, DM.m0 + .4) * (1 - prog(t, DM.l1, DM.l1 + .5));
    if (ca > .01) chipM(W / 2, 1720, 'Vẽ đúng tỉ lệ · $1$ đơn vị $= 10$ m', ca * ga, { size: 32, ms: 36, col: C.goldS });
  }
}

/* =====================================================================
   11. CÂU CHUYỆN: hai vườn, anh Shiper, cầu thẳng bắc–nam 20 m, cầu chéo ngắn hơn
   ===================================================================== */
function drawSong(t) {
  const va = prog(t, cG.vuon + .1, cG.vuon + .6) * (1 - prog(t, cG.ship + .6, cG.ship + 1.2));
  if (va > .01) {
    const [x1, y1] = pm(.6, 7.4), [x2, y2] = pm(2.05, 2.6);
    chipM(x1, y1, '$S_1$ · vườn rau', va, { size: 32, ms: 38, col: C.ink, sc: lerp(.8, 1, eBack(prog(t, cG.vuon + .1, cG.vuon + .6))) });
    const vb = va * prog(t, cG.vuon + 1.4, cG.vuon + 1.9);
    if (vb > .01) chipM(x2, y2, '$S_2$ · vườn cây ăn trái', vb, { size: 32, ms: 38, col: C.ink, sc: lerp(.8, 1, eBack(prog(t, cG.vuon + 1.4, cG.vuon + 1.9))) });
  }
  const R = riderAt(t), ra = prog(t, RIDE_A.t0, RIDE_A.t0 + .4) * (1 - prog(t, cG.doc - .2, cG.doc + .3));
  if (R && ra > .01) { const [x, y, ok] = proj(R.pos.x, R.pos.y + 2.1, R.pos.z); if (ok) vpill('Anh Shiper', x, y - 30, C.goldS, ra, { size: 28 }); }
  const VT = vertAt(t);
  if (VT && VT.a > .01) { const [x, y] = pm(VT.x, f(VT.x) + 1, .4); vpill('20 m', Math.min(W - 110, x + 78), y, CT, VT.a * clamp((y - 380) / 100), { font: MONO }); }
  const xa = prog(t, cG.xien + .5, cG.xien + .9);
  if (xa > .01) {
    const [x1, y1] = pm(...P_OPT), [x2, y2] = pm(...Q_OPT), pu = 1 + .06 * Math.sin(t * 6);
    vpill('? m', (x1 + x2) / 2 + 90, (y1 + y2) / 2 - 40, CB, xa, { font: MONO, size: 36, sc: pu });
    if (t < cG.xien + 1.6) sparkle(t, cG.xien + .5, (x1 + x2) / 2, (y1 + y2) / 2, 18, .5);
  }
  const ba = prog(t, cG.doc + .9, cG.doc + 1.4) * (1 - prog(t, cG.xien - .2, cG.xien + .2));
  if (ba > .01) chipM(W / 2, 1640, 'Thẳng bắc – nam: $g(x) - f(x) = 2$ → luôn $20$ m', ba, { size: 32, ms: 36, col: C.ink, border: hexA(CT, .6) });
  const bb = prog(t, cG.xien + .3, cG.xien + .8);
  if (bb > .01) chipM(W / 2, 1640, 'Bắc chéo, vuông góc dòng sông → ngắn hơn nhiều!', bb, { size: 32, ms: 36, col: C.ink, border: hexA(CB, .7) });
}

/* =====================================================================
   12. BẠN CHỌN? (bốn phương án — cách đặt đáp án của video, không phải của sách)
   ===================================================================== */
const OPTS = [['A', '20 m'], ['B', '3,29 m'], ['C', '3,32 m'], ['D', '3,41 m']];
function drawChon(t) {
  const g = ctx, dk = prog(t, P_CHON, P_CHON + .6) * (1 - prog(t, P_B1 - .3, P_B1 + .2));
  if (dk > .01) { const gr = g.createLinearGradient(0, 900, 0, H); gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.3, 'rgba(8,7,10,.55)'); gr.addColorStop(1, 'rgba(8,7,10,.8)'); g.save(); g.globalAlpha = dk; g.fillStyle = gr; g.fillRect(0, 900, W, H - 900); g.restore(); }
  OPTS.forEach(([L, v], i) => {
    const t0 = cC.abc + .05 + i * 1.05, [a, dy, sc] = appear(t, t0, null, .5); if (a <= .01) return;
    const x = i % 2 ? 560 : 80, y = 1150 + Math.floor(i / 2) * 176 + dy * .5, w = 440, h = 148;
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-(x + w / 2), -(y + h / 2));
    glassCard(x, y, w, h, { a, r: 30, goldTop: true });
    const gr = g.createLinearGradient(x + 34, 0, x + 106, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
    g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x + 76, y + h / 2, 40, 0, 7); g.fill(); g.restore();
    txt(L, x + 76, y + h / 2 + 2, { size: 44, w: 800, fill: '#141210', a, shadow: false, sc });
    txt(v, x + 140, y + h / 2 + 2, { size: 58, w: 700, font: MONO, align: 'left', a, sc });
  });
  const pc = prog(t, cC.cmt, cC.cmt + .45);
  if (pc > 0) pill('BÌNH LUẬN: A, B, C hay D?', W / 2, 1580, { size: 38, w: 800, color: '#141210', bg: C.goldS, border: C.goldS, a: clamp(pc * 2) * (1 - prog(t, P_B1 - .3, P_B1)), sc: lerp(1.4, 1, eBack(pc)) * (1 + .03 * Math.sin(t * 7)) });
}

/* =====================================================================
   13. BƯỚC 1 → 4 (nhãn trên cảnh 3D + thẻ công thức)
   ===================================================================== */
const CARD_Y = 1436;
function cardShade(t, a) {                                         // dải tối dưới thẻ công thức (mặt đất sáng)
  if (a <= .01) return; const g = ctx, gr = g.createLinearGradient(0, 1180, 0, H); gr.addColorStop(0, 'rgba(8,7,10,0)'); gr.addColorStop(.35, 'rgba(8,7,10,.45)'); gr.addColorStop(1, 'rgba(8,7,10,.78)');
  g.save(); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, 1180, W, H - 1180); g.restore();
}
function drawB1(t) {
  cardShade(t, prog(t, P_B1, P_B1 + .6));
  const lb = prog(t, P_B1 + .2, P_B1 + .8);
  graph2D(pm, { a: lb, fill: 0, lines: 0, labels: 1, bLabel: t > c1.k + .4 ? 'B(2;\\,10)' : null, names: t < c1.kep + .3 || t > c1.f });
  // tiếp xúc tại O, cắt tại x = 3
  const ka = prog(t, c1.kep + 1.6, c1.kep + 2.0) * (1 - prog(t, c1.dh - .2, c1.dh + .2));
  if (ka > .01) {
    const O = pm(0, 0), X3 = pm(3, 0);
    dot(O[0], O[1], CF, 11, ka, 1); dot(X3[0], X3[1], CF, 11, ka * prog(t, c1.kep + 2.6, c1.kep + 3.0), 1);
    V.callout(O[0], O[1], 60, -95, 'tiếp xúc: nghiệm kép $x = 0$', c1.kep + 1.7, t, { col: CF, t1: c1.dh - .3 });
    V.callout(X3[0], X3[1], -40, -250, 'cắt $Ox$ tại $x = 3$', c1.kep + 2.7, t, { col: CF, t1: c1.dh - .3 });
  }
  // cực đại B: tiếp tuyến nằm ngang
  const ba = prog(t, c1.dh + 1.4, c1.dh + 1.8) * (1 - prog(t, c1.f - .2, c1.f + .2));
  if (ba > .01) {
    const B = pm(2, 10), A1 = pm(1.55, 10), A2 = pm(2.45, 10), F2 = pm(2, 8);
    seg2(A1, A2, CB, 4, ba, [14, 10]); dot(B[0], B[1], CB, 12, ba, 1); dot(F2[0], F2[1], CF, 9, ba * .9, .6);
    V.callout(B[0], B[1], -60, -100, "cực đại: $f'(2) = 0 \\Rightarrow a = 2$", c1.dh + 1.5, t, { col: CB, t1: c1.f - .3 });
  }
  fcard(t, CARD_Y, [
    { t: c1.kep + .2, s: 'Tiếp xúc $Ox$ tại $O$, cắt $Ox$ tại $x = 3$', size: 34, ms: 38, tOut: c1.dh },
    { t: c1.dang + .1, s: '$f(x) = k\\,x^2(x - 3)$', ms: 52, box: 'ice' },
    { t: c1.dh + .2, s: "$f'(x) = 3kx(x - 2) = 0 \\iff x = 0;\\ x = 2$", ms: 42, tOut: c1.f },
    { t: c1.k + .1, s: '$g(2) = -4k + 2 = 10 \\;\\Rightarrow\\; k = -2$', ms: 44 },
    { t: c1.f + .1, s: '$f(x) = -2x^3 + 6x^2$', ms: 54, box: 'goldS' },
  ], P_B2 - .1);
}
function drawB2(t) {
  cardShade(t, prog(t, P_B2 - .3, P_B2 + .3));
  const ia = prog(t, c2.uon + 1.0, c2.uon + 1.5);
  if (ia > .01) { const I = pm(...PT.I), J = pm(...PT.J); mtag('I(1;\\,4)', I[0] + 112, I[1] + 4, { a: ia, col: CF, ms: 40 }); mtag('J(1;\\,6)', J[0] - 112, J[1] - 4, { a: ia, col: CGV, ms: 40 }); }
  const ka = prog(t, c2.K + .1, c2.K + .6);
  if (ka > .01) { const K = pm(...PT.K); mtag('K(1;\\,5)', K[0] - 150, K[1] + 46, { a: ka, col: CK, ms: 44 }); if (t < c2.K + 1.4) sparkle(t, c2.K + .1, K[0], K[1], 22, .55); }
  const ra = prog(t, ROT.t0, ROT.t0 + .3) * (1 - prog(t, ROT.t1 + 1.2, ROT.t1 + 1.8));
  if (ra > .01) { const th = PI * ease(prog(t, ROT.t0, ROT.t1)), K = pm(...PT.K); vpill(Math.round(deg(th)) + '°', K[0] + 150, K[1] - 130, CK, ra, { font: MONO, size: 34 }); }
  stampTxt('TRÙNG KHÍT!', W / 2, 560, t, ROT.t1 + .05, ROT.t1 + 2.2, { size: 104, fill: '#2fbf71', rot: -.08 });
  fcard(t, CARD_Y, [
    { t: c2.uon + .2, s: "$f''(x) = -12x + 12 = 0 \\iff x = 1$", ms: 44 },
    { t: c2.uon + 1.3, s: cm('I(1;\\,4)', 'f') + ' thuộc bờ dưới, ' + cm('J(1;\\,6)', 'g') + ' thuộc bờ trên', size: 34, ms: 40 },
    { t: c2.K + .2, s: '$f(1 + u) + g(1 - u) = 10$', ms: 48, box: 'goldS' },
    { t: c2.K + 1.6, s: '→ ' + cm('K(1;\\,5)', 'k') + ' là tâm đối xứng của con sông', size: 34, ms: 40 },
  ], P_B3 - .1);
}
function drawB3(t) {
  cardShade(t, prog(t, P_B3 - .3, P_B3 + .3));
  const pa = prog(t, c3.vg + .3, c3.vg + .8);
  if (pa > .01) {
    const P = pm(...P_OPT, .3), Q = pm(...Q_OPT, .3);
    tag('P', P[0] + 46, P[1] + 4, { a: pa, fill: CB, size: 40 }); tag('Q', Q[0] - 46, Q[1] + 4, { a: pa, fill: CGV, size: 40 });
    const u = unit(Q_OPT[0] - P_OPT[0], Q_OPT[1] - P_OPT[1]), vP = unit(1, fp(P_OPT[0])), vQ = unit(1, fp(Q_OPT[0]));
    const ma = pa * prog(t, c3.vg + .9, c3.vg + 1.4) * (1 - prog(t, c3.pq, c3.pq + .4));
    rightMark(P_OPT, u, vP, .06, '#fff4d6', ma); rightMark(Q_OPT, [-u[0], -u[1]], [-vQ[0], -vQ[1]], .06, '#fff4d6', ma);
  }
  const ta = prog(t, c3.ss + .4, c3.ss + .9) * (1 - prog(t, c3.pq, c3.pq + .4));
  if (ta > .01) { const A = pm(P_OPT[0] + .1, P_OPT[1] + .1 * fp(P_OPT[0]), .3); chipM(Math.min(W - 190, A[0] + 150), A[1] - 30, 'tiếp tuyến song song', ta, { size: 28, ms: 32, col: C.ink, border: hexA(CGV, .6) }); }
  const VT = vertAt(t);
  if (VT && VT.a > .01 && t < P_B4) { const [x, y] = pm(VT.x, f(VT.x) + .6, .4); vpill('20 m ✗', x + 92, y, CT, VT.a, { font: MONO }); }
  const ka = prog(t, c3.K + .3, c3.K + .8);
  if (ka > .01) { const K = pm(...PT.K, .3); dot(K[0], K[1], CK, 12, ka, 1); chipM(K[0], K[1] - 92, 'trung điểm $PQ$ là ' + cm('K', 'k'), ka, { size: 30, ms: 36, col: C.ink, border: hexA(CK, .7) }); if (t < c3.K + 1.6) sparkle(t, c3.K + .3, K[0], K[1], 22, .5); }
  fcard(t, CARD_Y, [
    { t: c3.vg + .1, s: 'Cầu ngắn nhất $\\perp$ cả hai bờ', size: 34, ms: 40, tOut: c3.pq },
    { t: c3.ss + .1, s: "$\\Rightarrow\\ f'(p) = f'(q)$", ms: 46 },
    { t: c3.pt + .1, s: '$(p - q)(p + q - 2) = 0$', ms: 48, box: 'goldS' },
    { t: c3.pq + .1, s: '$p = q$: cầu thẳng đứng, $20$ m ✗', size: 34, ms: 40, col: C.coral, mc: C.coral },
    { t: c3.K + .1, s: '$p + q = 2$: trung điểm $PQ$ là $K$ ✓', size: 34, ms: 40, box: 'ok' },
  ], P_B4 - .1);
}
// đồ thị độ dài cầu đối xứng L(t) = 2·KP (mét), t ∈ [0; 0,34]
function drawLGraph(t, a) {
  if (a <= .01) return;
  const x = 90, y = CARD_Y + 6, w = 900, h = 390, g = ctx;
  glassCard(x, y, w, h, { a, goldTop: true });
  const pl = x + 96, pr = x + w - 40, pt = y + 56, pb = y + h - 66, T1 = .34, L1 = 21;
  const X = u => pl + u / T1 * (pr - pl), Y = v => pb - v / L1 * (pb - pt);
  g.save(); g.globalAlpha = a;
  g.strokeStyle = 'rgba(236,232,224,.1)'; g.lineWidth = 1.5; for (const v of [5, 10, 15, 20]) { g.beginPath(); g.moveTo(pl, Y(v)); g.lineTo(pr, Y(v)); g.stroke(); }
  g.strokeStyle = 'rgba(236,232,224,.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(pl, pt - 10); g.lineTo(pl, pb); g.lineTo(pr + 10, pb); g.stroke();
  const gr = g.createLinearGradient(0, pt, 0, pb); gr.addColorStop(0, CT); gr.addColorStop(.7, CB); gr.addColorStop(1, '#fff4d6');
  g.strokeStyle = gr; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i <= 200; i++) { const u = T1 * i / 200; const P = [X(u), Y(Math.min(L1, Lsym(u)))]; i ? g.lineTo(...P) : g.moveTo(...P); } g.stroke();
  g.restore();
  for (const v of [0, 10, 20]) txt(String(v), pl - 16, Y(v), { size: 26, w: 500, font: MONO, fill: C.ink3, align: 'right', a, shadow: false });
  for (const u of [0, .1, .2, .3]) txt(fmt(u, 1), X(u), pb + 28, { size: 26, w: 500, font: MONO, fill: C.ink3, a, shadow: false });
  txt('PQ (m)', x + 30, y + 30, { size: 26, w: 600, fill: C.ink2, align: 'left', a, shadow: false });
  txt('t', pr + 22, pb + 2, { size: 30, w: 600, it: true, font: SERIF, fill: C.ink2, a, shadow: false });
  const tt = b4T(t), Lt = Lsym(tt), mn = prog(t, c4.keo + 4.2, c4.keo + 4.6);
  if (mn > .01) { seg2([X(T_OPT), Y(L_OPT_M)], [X(T_OPT), pb], CK, 2, a * mn, [6, 6]); txt('min ≈ 3,32 m tại t ≈ 0,163', X(T_OPT) + 26, Y(L_OPT_M) - 34, { size: 28, w: 700, fill: '#fff4d6', align: 'left', a: a * mn, shadow: false }); }
  dot(X(tt), Y(Math.min(L1, Lt)), CB, 11, a, 1);
  txt(fmt(Lt, 2) + ' m', x + w - 34, y + 30, { size: 30, w: 700, font: MONO, fill: CB, align: 'right', a, shadow: false });
}
function drawB4(t) {
  cardShade(t, prog(t, P_B4 - .3, P_B4 + .3));
  const tt = b4T(t), P = Psym(tt), Q = Qsym(tt), la = prog(t, P_B4 + .3, P_B4 + .8);
  if (la > .01) {
    const Ps = pm(...P, .3), Qs = pm(...Q, .3), K = pm(...PT.K, .3);
    tag('P', Ps[0] + 40, Ps[1] + 30, { a: la, fill: CB, size: 38 }); tag('Q', Qs[0] - 40, Qs[1] - 30, { a: la, fill: CGV, size: 38 });
    tag('K', K[0] - 44, K[1] + 4, { a: la, fill: CK, size: 38 });
    const ln = prog(t, c4.keo, c4.keo + .3);
    if (ln > .01) { const best = Math.abs(tt - T_OPT) < .004; vpill('PQ = ' + fmt(Lsym(tt), 2) + ' m', Math.min(W - 180, Math.max(Ps[0], Qs[0]) + 150), (Ps[1] + Qs[1]) / 2, best ? C.ok : CB, ln, { font: MONO, size: 34 }); }
  }
  fcard(t, CARD_Y, [
    { t: c4['2kp'] + .1, s: '$PQ = 2\\,KP,\\quad P(1 + t;\\ 4 + 6t - 2t^3)$', ms: 40 },
    { t: c4.h + .1, s: '$KP^2 = t^2 + \\left(2t^3 - 6t + 1\\right)^2$', ms: 46, box: 'goldS' },
  ], c4.keo + .1);
  drawLGraph(t, prog(t, c4.keo + .1, c4.keo + .6));
}

/* =====================================================================
   14. CASIO (fx-580VN X): MENU 8 (Bảng) → nhập độ dài cầu → bảng giá trị
   ===================================================================== */
const casioNum = v => String(Number(v.toPrecision(7)));
const TAB = []; for (let i = 0; i <= 30; i++) { const x = +(0.1 + 0.005 * i).toFixed(3); TAB.push([String(x), 20 * kmOf(x)]); }
const ROW_MIN = 13;                                               // X = 0,165
const KEYS = [[c5.menu + .35, 'MENU'], [c5.menu + .85, '8'], [c5.menu + 3.0, '='],
  [c5.rng + .2, '0'], [c5.rng + .35, '.'], [c5.rng + .5, '1'], [c5.rng + .75, '='],
  [c5.rng + 1.1, '0'], [c5.rng + 1.25, '.'], [c5.rng + 1.4, '2'], [c5.rng + 1.55, '5'], [c5.rng + 1.8, '='],
  [c5.rng + 2.15, '0'], [c5.rng + 2.3, '.'], [c5.rng + 2.45, '0'], [c5.rng + 2.6, '0'], [c5.rng + 2.75, '5'], [c5.rng + 3.0, '='],
  [c5.min + .05, '▼'], [c5.min + .35, '▼'], [c5.min + .65, '▼']];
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
  const ink = '#1d2420';
  g.fillStyle = 'rgba(29,36,32,.12)'; g.fillRect(lx, ly, lw, 40);
  txt('Math', lx + 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
  const ph = t < T.menu + .35 ? 0 : t < T.menu + .85 ? 1 : t < T.rng ? 2 : t < T.min ? 3 : 4;
  if (ph >= 2) txt('TABLE', lx + lw - 16, ly + 21, { size: 22, w: 700, font: MONO, fill: ink, align: 'right', shadow: false });
  if (ph === 0) txt('0', lx + lw - 30, ly + lh - 50, { size: 44, w: 600, font: MONO, fill: ink, align: 'right', shadow: false });
  else if (ph === 1) {
    const items = ['1:Calculate', '2:Complex', '3:Base-N', '4:Matrix', '5:Vector', '6:Statistics', '7:Distribution', '8:Table'];
    items.forEach((s, i) => { const cx = lx + 24 + (i % 2) * (lw / 2), cy = ly + 84 + Math.floor(i / 2) * 82, hi = i === 7 && t > T.menu + .7; if (hi) { g.fillStyle = ink; g.fillRect(cx - 10, cy - 28, lw / 2 - 30, 56); } txt(s, cx, cy, { size: 25, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, align: 'left', shadow: false }); });
  } else if (ph === 2) {
    txt('f(X)=', lx + 24, ly + 94, { size: 32, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    const rv = prog(t, T.menu + 1.05, T.menu + 2.8);
    g.save(); g.beginPath(); g.rect(lx, ly + 120, 24 + (lw - 24) * rv, 220); g.clip();
    mtext('$20\\sqrt{X^2 + \\left(2X^3 - 6X + 1\\right)^2}$', lx + lw / 2, ly + 222, { ms: 40, mc: ink, a: 1 });
    g.restore();
    if (Math.floor(t * 3) % 2 === 0 && rv < 1) { g.fillStyle = ink; g.fillRect(lx + 24 + (lw - 48) * rv, ly + 196, 4, 54); }
  } else if (ph === 3) {
    txt('Table Range', lx + 26, ly + 84, { size: 30, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    const vals = [['Start:', '0.1', T.rng + .2], ['End  :', '0.25', T.rng + 1.1], ['Step :', '0.005', T.rng + 2.15]];
    vals.forEach(([k, v, tv], i) => {
      const y = ly + 170 + i * 82, n = t >= tv ? Math.min(v.length, 1 + Math.floor((t - tv) / .15)) : 0;
      txt(k, lx + 40, y, { size: 36, w: 600, font: MONO, fill: ink, align: 'left', shadow: false });
      txt(v.slice(0, n), lx + 250, y, { size: 36, w: 700, font: MONO, fill: ink, align: 'left', shadow: false });
    });
  } else {
    const rh = 62, head = ly + 40, sp = ease(prog(t, T.min + .05, T.min + .95)), first = lerp(0, ROW_MIN - 2.5, sp);
    g.fillStyle = 'rgba(29,36,32,.85)'; g.fillRect(lx, head, lw, 44);
    txt('X', lx + 170, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    txt('f(X)', lx + 410, head + 23, { size: 28, w: 700, font: MONO, fill: '#cfd6c4', shadow: false });
    g.save(); g.beginPath(); g.rect(lx, head + 44, lw, lh - 84); g.clip();
    TAB.forEach(([x, v], i) => {
      const y = head + 44 + (i - first) * rh + rh / 2; if (y < head || y > ly + lh + rh) return;
      const hi = i === ROW_MIN && t > T.min + 1.0;
      if (hi) { g.fillStyle = ink; g.fillRect(lx + 6, y - rh / 2 + 4, lw - 12, rh - 8); }
      txt(String(i + 1), lx + 22, y, { size: 22, w: 500, font: MONO, fill: hi ? '#cfd6c4' : 'rgba(29,36,32,.6)', align: 'left', shadow: false });
      txt(x, lx + 170, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, shadow: false });
      txt(casioNum(v), lx + 410, y, { size: 34, w: 600, font: MONO, fill: hi ? '#cfd6c4' : ink, shadow: false });
    });
    g.restore();
  }
  g.restore();
  const k0 = ly + lh + 52, kw = 104, kh = 60, gx = 22, kx0 = bx + (bw - (5 * kw + 4 * gx)) / 2;
  const tp = s => { let r = 0; for (const [tk, ks] of KEYS) if (ks === s && t >= tk) r = tk; return r; };
  [['SHIFT', '#c9a227'], ['ALPHA', '#b23b3b'], ['▼', null], ['MENU', null], ['ON', null]].forEach(([s, c], i) => key(kx0 + i * (kw + gx), k0, kw, kh, s, t, tp(s), { size: s.length > 3 ? 22 : 26, fc: c || '#e9ecef' }));
  [['7', '8', '9', 'DEL', 'AC'], ['4', '5', '6', '×', '÷'], ['1', '2', '3', '+', '−'], ['0', '.', '×10ˣ', 'Ans', '=']].forEach((r, j) =>
    r.forEach((s, i) => key(kx0 + i * (kw + gx), k0 + 80 + j * 68, kw, 54, s, t, tp(s), { size: s.length > 2 ? 22 : 30, c0: j === 0 && i > 2 ? '#5a6a7c' : '#e3e6ea', c1: j === 0 && i > 2 ? '#43505e' : '#c3c8ce', fc: j === 0 && i > 2 ? '#ffffff' : '#1c2026' })));
  fcard(t, 1352, [
    { t: T.menu + .2, s: '[[MENU]] [[8]] (Bảng) → nhập độ dài cầu theo mét', size: 34, ms: 38 },
    { t: T.rng + .2, s: 'Bắt đầu $0{,}1$ · Kết thúc $0{,}25$ · Bước $0{,}005$', size: 34, ms: 38 },
    { t: T.min + 1.0, s: 'Nhỏ nhất tại $X = 0{,}165$: $\\;\\approx 3{,}3218 \\to 3{,}32$ m', size: 34, ms: 38, box: 'ok' },
  ], P_KQ - .1);
}

/* =====================================================================
   15. KẾT QUẢ: lắp cầu, anh Shiper chạy xe qua sông
   ===================================================================== */
function drawKQ(t) {
  cardShade(t, prog(t, P_KQ, P_KQ + .6));
  const ma = prog(t, c6.L + .2, c6.L + .6) * (1 - prog(t, c6.C + .1, c6.C + .6));
  if (ma > .01) {
    const M = proj((PV.x + QV.x) / 2, 2.4, (PV.z + QV.z) / 2), sc = lerp(1.6, 1, eBack(prog(t, c6.L + .2, c6.L + .7)));
    pill('≈ 3,32 m', M[0], M[1] - 30, { size: 64, w: 800, font: MONO, color: '#141210', bg: C.goldS, border: C.goldS, a: ma, sc });
    if (t < c6.L + 1.4) sparkle(t, c6.L + .25, M[0], M[1] - 30, 30, 1);
  }
  const va = prog(t, c6.vg + .2, c6.vg + .6) * (1 - prog(t, c6.C, c6.C + .4));
  if (va > .01) {
    const u = unit(Q_OPT[0] - P_OPT[0], Q_OPT[1] - P_OPT[1]), vP = unit(1, fp(P_OPT[0])), vQ = unit(1, fp(Q_OPT[0]));
    rightMark(P_OPT, u, vP, .05, '#fff4d6', va, .45); rightMark(Q_OPT, [-u[0], -u[1]], [-vQ[0], -vQ[1]], .05, '#fff4d6', va, .45);
  }
  const h = fcard(t, CARD_Y, [
    { t: c6.L + .2, s: '$PQ_{\\min} = 2\\,KP \\approx 3{,}3167$ m $\\approx 3{,}32$ m', size: 36, ms: 44, box: 'goldS' },
    { t: c6.vg + .1, s: 'vuông góc hai bờ · trung điểm đúng tại ' + cm('K(1;\\,5)', 'k'), size: 34, ms: 38 },
  ], P_BAY - .1);
  const q = prog(t, c6.C, c6.C + .4);
  if (q > 0) pill('ĐÁP ÁN C ✓', 860, CARD_Y - 34, { size: 36, w: 800, color: '#0d0d0f', bg: C.ok, border: C.ok, a: q * (1 - prog(t, P_BAY - .4, P_BAY)), sc: lerp(1.7, 1, eBack(q)), rot: -.05 });
}

/* =====================================================================
   16. BA CÁI BẪY
   ===================================================================== */
function drawBay(t) {
  cardShade(t, prog(t, P_BAY - .2, P_BAY + .4));
  const ga = prog(t, c7.b0, c7.b0 + .5);                         // cây cầu thật (đúng) để so
  if (ga > .01) { const [x1, y1] = pm(...P_OPT), [x2, y2] = pm(...Q_OPT); vpill('3,32 m ✓', x1 + 132, (y1 + y2) / 2 + 52, C.ok, ga * .95, { font: MONO, size: 30 }); }
  const VT = vertAt(t);
  if (VT && VT.a > .01) { const [x, y] = pm(VT.x, f(VT.x) + .75); vpill('20 m', x + 84, y, CT, VT.a, { font: MONO, size: 34 }); }
  stampTxt('XIÊN!', 700, 480, t, c7.b20 + 1.0, c7.b329 - .1, { size: 110, rot: -.1 });
  const tA = prog(t, c7.b329 + .6, c7.b329 + 1.0) * (1 - prog(t, c7.b341, c7.b341 + .4));
  if (tA > .01) {
    const K = pm(...PT.K); vpill('3,29 m', K[0] - 150, K[1] - 10, CGV, tA, { font: MONO, size: 34 });
    const A = pm(1.3, f(1.3));                                   // bờ thật cong khỏi tiếp tuyến
    V.callout(A[0], A[1], 70, 60, 'bờ thật cong ra xa', c7.b329 + 1.4, t, { col: CF, t1: c7.b341 - .3, size: 28, ms: 32 });
  }
  stampTxt('BỜ CONG!', 420, 480, t, c7.b329 + 2.2, c7.b341 - .1, { size: 96, rot: -.08, fill: '#8a6dff' });
  const bA = prog(t, c7.b341 + .5, c7.b341 + .9);
  if (bA > .01) { const P = pm(...BAD.P), Q = pm(...BAD.Q); vpill('3,41 m', Math.min(P[0], Q[0]) - 120, (P[1] + Q[1]) / 2 + 40, CT, bA, { font: MONO, size: 34 }); tag('I', P[0] + 36, P[1] + 30, { a: bA, fill: CF, size: 36 }); }
  stampTxt('CHƯA NGẮN NHẤT', W / 2, 480, t, c7.b341 + 1.4, P_WEB, { size: 84, rot: -.06 });
  const cards = [
    [c7.b20, c7.b329, '[[20 m]]: lấy hiệu hai bờ $g(x) - f(x) = 2$', 'cầu thẳng đứng — xiên so với dòng sông'],
    [c7.b329, c7.b341, '[[3,29 m]]: khoảng cách 2 tiếp tuyến tại $I, J$', '$\\dfrac{20}{\\sqrt{37}} \\approx 3{,}29$ m — nhưng bờ thật cong ra xa'],
    [c7.b341, P_WEB, '[[3,41 m]]: chân cầu ngay tại điểm uốn $I$', 'chưa vuông góc với bờ bên kia — chưa ngắn nhất'],
  ];
  for (const [t0, t1, s1, s2] of cards) fcard(t, CARD_Y + 20, [{ t: t0 + .15, s: s1, size: 36, ms: 40, hl: CT }, { t: t0 + .6, s: s2, size: 32, ms: 40, col: C.ink2, mc: C.ink2 }], t1 - .05, { topCol: 'rgba(255,143,126,.95)' });
}

/* =====================================================================
   17. GIỚI THIỆU WEB — màn hình THẬT của trang mô phỏng trong khung điện thoại
   Ảnh chụp bằng chup-web.js (web/*.jpg + web-data.js). Chưa chụp thì cảnh này chỉ hiện dòng nhắc.
   ===================================================================== */
const WEB = window.WEB || null, WIMG = {};
const WV = WEB ? WEB.views : { V_STAGE: 0, V_STEPS: 0 };
const SS = WEB ? WEB.DSF : 1.5;                                  // 1 px CSS của trang = SS px video → ảnh vẽ đúng 1:1
const PH = { sw: (WEB ? WEB.VW : 390) * SS, bar: 118, view: (WEB ? WEB.VIEW : 750) * SS, home: 34, bez: 17, y: 376 };
PH.sh = PH.bar + PH.view + PH.home; PH.w = PH.sw + 2 * PH.bez; PH.h = PH.sh + 2 * PH.bez; PH.x = (W - PH.w) / 2;
const WT = {
  sc0: [cW.mo + 1.2, cW.mo + 2.3],                               // cuộn đầu trang → khung 3D
  drag: [cW.keo + .05, cW.keo + 2.6],                            // kéo chân cầu P về chỗ ngắn nhất
  tapR: cW.xoay + .3, rot: [cW.xoay + .45, cW.xoay + 2.6],      // bấm "Xoay 180° quanh K"
  tapB: cW.xay + .25, xay: [cW.xay + .4, cW.buoc - .2],         // bấm "Xây cầu & chạy qua"
  sc1: [cW.buoc - .1, cW.buoc + .75], tabs: [cW.buoc + 1.15, cW.buoc + 2.3],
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
  else if (t < WT.tapR + .05) flip(WEB.keo, uKeo(t));
  else if (t < WT.tapB + .05) flip(WEB.rot, (WEB.rot.length - 1) * prog(t, ...WT.rot));
  else if (t < WT.sc1[0]) flip(WEB.xay, (WEB.xay.length - 1) * prog(t, ...WT.xay));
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
  tap(WT.tapR, WEB.tapRot),
  tap(WT.tapB, WEB.tapBuild),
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
const DOMAIN = 'nguyenhuunhan2009.github.io', PATHW = '/Toanhoc/cay-cau';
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
  [cW.keo - .15, 1, 'Kéo chân cầu P', t => 'PQ = ' + keoL(t), 'PQ = 00,00 m'],
  [cW.xoay - .15, 2, 'Xoay 180° quanh K: trùng khít'],
  [cW.xay - .15, 3, 'Xây cầu, anh Shiper chạy qua'],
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
   18. KẾT: địa chỉ trang mô phỏng (KHÔNG mã QR) — ảnh trang thật + địa chỉ gõ dần, đọc là gõ được
   ===================================================================== */
function drawOutro(t) {
  const T0 = OUT0, p = eOut(prog(t, T0, T0 + .7)); if (p <= 0) return;
  const x = 100, w = 880, y = 300 + (1 - p) * 140, h = 1372, a = p, g = ctx;
  g.save(); g.translate(W / 2, y + h / 2); g.scale(.94 + .06 * p, .94 + .06 * p); g.translate(-W / 2, -(y + h / 2));
  glassCard(x, y, w, h, { a, r: 52, bg: 'rgba(14,13,15,.86)', goldTop: true });
  const kk = 'MÔ PHỎNG 3D · CÂU 6', kw = tw(kk, { size: 28, font: MONO, ls: 6 });
  g.save(); g.globalAlpha = a; g.fillStyle = C.gold; g.shadowColor = C.gold; g.shadowBlur = 14; g.beginPath(); g.arc(W / 2 - kw / 2 - 26, y + 84, 7, 0, 7); g.fill(); g.restore();
  txt(kk, W / 2, y + 84, { size: 28, w: 600, font: MONO, fill: C.ink3, ls: 6, a, shadow: false });
  txt('Tự tay bắc cầu', W / 2, y + 170, { size: 80, w: 300, a, shadow: false });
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
  const feats = ['Kéo chân cầu P', 'Xoay 180°', 'Xây cầu, chạy xe'], fw = feats.map(s2 => tw(s2, { size: 30, w: 500 }) + 46), gap = 16;
  let fx = W / 2 - (fw.reduce((s2, v) => s2 + v, 0) + gap * 2) / 2;
  feats.forEach((s2, i) => {
    const c = prog(t, T0 + .9 + i * .15, T0 + 1.2 + i * .15);
    pill(s2, fx + fw[i] / 2, y + 1096, { size: 30, w: 500, color: C.ink, border: 'rgba(236,232,224,.28)', bg: 'rgba(255,255,255,.04)', a: a * c, sc: lerp(.8, 1, eBack(c)) });
    fx += fw[i] + gap;
  });
  const d = prog(t, T0 + 1.6, T0 + 2.0);
  chipM(W / 2, y + 1184, `Đáp án: $PQ_{\\min} \\approx ${cg('3{,}32')}$ m (C)`, a * d, { size: 32, ms: 38, mc: C.ink, col: C.ink2, border: 'rgba(241,220,171,.55)' });
  const e = prog(t, CO.cmt, CO.cmt + .4), bob = 8 * Math.sin((t - CO.cmt) * 6);
  V.rich([['Bạn chọn đúng chưa? ', { fill: C.ink }], ['Bình luận', { gold: true, it: true, font: SERIF, w: 400, size: 54 }]], W / 2, y + 1270, { size: 44, w: 600, a: a * e });
  txt('↓', W / 2, y + 1324 + bob, { size: 40, w: 700, fill: C.goldS, a: a * e, shadow: false });
  g.restore();
  brand(W / 2 - 190, 212 - (1 - p) * 40, p, t, 1.05);
  txt('Đề: sách “Skill Toán Thực Tế – Hàm số và Vecto” · Anh Shiper Toán', W / 2, 1752, { size: 25, w: 500, fill: C.ink3, a: p * prog(t, T0 + 1.4, T0 + 1.8) });
}

/* =====================================================================
   19. TIÊU ĐỀ, KHUNG CHUNG, GHÉP LỚP, KHUNG HÌNH
   ===================================================================== */
const TITLE_M = { b1: 'Tìm hàm số $f(x)$', b2: 'Tâm đối xứng $K$', b3: 'Cầu ngắn nhất đi qua $K$' };
function header(t) {
  for (const s of TL.scenes) {
    if (s.id === 'hook' || s.id === 'sach') continue;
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
  const vg = g.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const tg = g.createLinearGradient(0, 0, 0, 480); tg.addColorStop(0, 'rgba(8,7,10,.7)'); tg.addColorStop(.55, 'rgba(8,7,10,.38)'); tg.addColorStop(1, 'rgba(8,7,10,0)');
  g.fillStyle = tg; g.fillRect(0, 0, W, 480);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 7);
  const gr = g.createLinearGradient(0, 0, W, 0); V.G_GOLD.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr; g.fillRect(0, 0, W * clamp(t / T_END), 7);
  const ba = prog(t, .3, .8) * (1 - prog(t, OUT0 - .2, OUT0 + .2));
  brand(56, 92, ba, t, .9);
  txt('CÂU 6 · BẮC CẦU QUA SÔNG', W - 56, 94, { size: 24, w: 600, font: MONO, fill: C.ink3, align: 'right', ls: 4, a: ba * .9 });
  V.credit(prog(t, .3, .8));
}
// độ đậm lớp 3D: 1 = cảnh 3D rõ nét; giữa chừng = mờ dần vào nền tối (trừ lúc đề bài hóa thành con sông: hiện rõ, không mờ)
function a3D(t) {
  if (t < P_SACH + .5) return 1 - ease(prog(t, P_SACH - .35, P_SACH + .25));
  if (t < DM.r0) return 0;
  if (t < P_CA + .8) return ease(prog(t, DM.r0, DM.r1)) * (1 - xf(t, P_CA));
  if (t < P_KQ - .5) return 0;
  if (t < P_WEB + .8) return xf(t, P_KQ) * (1 - xf(t, P_WEB));
  return 0;
}
const sharp3D = t => t > DM.r0 - .1 && t < DM.r1 + .1;
const fadeIn = (t, t0, t1) => [xf(t, t0) * (1 - xf(t, t1)), 0];
const pushIn = (t, t0, t1) => [xf(t, t0) * (1 - xf(t, t1)), 90 * (1 - xf(t, t0)) - 90 * xf(t, t1)];
const LAYERS = [
  // [đang bật?, t → [độ đậm, dịch dọc], hàm vẽ] — lớp gắn với cảnh 3D chỉ hòa tan, cảnh 2D đẩy nhẹ
  [t => t < P_SACH + .5, () => [1, 0], drawHook],
  [t => t >= P_SACH - .5 && t < P_DE + 1, () => [1, 0], drawSach],
  [t => t >= P_DE - .3 && t < P_SONG + .5, () => [1, 0], drawDe],
  [t => t >= P_SONG - .3 && t < P_CHON + .5, t => fadeIn(t, P_SONG, P_CHON), drawSong],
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
const SHAKES = [[ROT.t1 + .05, 9], [c7.b20 + 1.0, 14], [c7.b329 + 2.2, 12], [c7.b341 + 1.4, 14]];
const PLATE = mkCanvas();
let PRE = false;
function render(t) {
  const g = main; use(main);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.drawImage(PLATE, 0, 0);
  applyCam(camAt(t));
  const A3 = a3D(t), [sx, sy] = shakeOf(t, SHAKES);
  if (A3 > .002 && !PRE) {
    update3D(t);
    renderer.render(scene, camera);
    const bl = sharp3D(t) ? 0 : 1 - A3;                            // mờ dần khi chuyển sang nền mờ
    g.save(); g.globalAlpha = A3;
    if (bl > .02) { g.filter = `blur(${(14 * bl).toFixed(1)}px) brightness(${(1 - .5 * bl).toFixed(3)})`; g.drawImage(glc, -30 * bl, -50 * bl, W + 60 * bl, H + 100 * bl); }
    else g.drawImage(glc, sx * .5, sy * .5);
    g.restore(); g.filter = 'none';
  }
  // cuốn sách 3D (cảnh riêng, cùng bộ dựng)
  if (t > BK.in0 && t < BK.out1 && !PRE) {
    const ba = bookPose(t);
    if (ba > .01) {
      bookShadow(t, ba);
      BOOK.setOpacity(1); renderer.render(BOOK.sc, BOOK.cam);
      g.save(); g.globalAlpha = ba; g.drawImage(glc, 0, 0); g.restore();
    }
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
  flash(t, DM.r1 - .1, .4, '#fff4d6', .1);
  flash(t, c6.L + .2, .3, '#fff4d6', .2);
  flash(t, OUT0, .25, '#fff4d6', .16);
  const fi = .45 * (1 - prog(t, 0, .4)); if (fi > 0) { g.fillStyle = `rgba(0,0,0,${fi})`; g.fillRect(0, 0, W, H); }
  const fo = prog(t, T_END - .35, T_END); if (fo > 0) { g.fillStyle = `rgba(0,0,0,${.85 * fo})`; g.fillRect(0, 0, W, H); }
}
function makePlate() {                                            // nền mờ cho các cảnh 2D: cả khu vườn bên sông lúc sáng sớm
  const hide = [...LINES.map(l => l.obj), ...RINGS, bridge.root, rider.root].map(o => [o, o.visible]);
  hide.forEach(([o]) => { o.visible = false; });
  applyCam({ tx: 12, ty: 0, tz: -56, az: .38, el: .6, d: 150, fov: 30 });
  WD.setShadow(15, -50, 100); WD.motes.update(40, 12, -56, 60); WD.update(40, camera);
  renderer.render(scene, camera);
  const p = PLATE.getContext('2d');
  p.fillStyle = '#000'; p.fillRect(0, 0, W, H);
  p.filter = 'blur(16px) brightness(.45) saturate(.95)'; p.drawImage(glc, -40, -60, W + 80, H + 120); p.filter = 'none';
  hide.forEach(([o, v]) => { o.visible = v; });
}

/* =====================================================================
   20. ÂM THANH (sự kiện → sfx.py)
   ===================================================================== */
{
  ev(.05, 'open', { d: 1.3 });
  ev(HK.draw0, 'draw', { d: HK.draw1 - HK.draw0 }); ev(HK.draw0 + .1, 'shimmer'); ev(cH.a, 'title'); ev(HK.draw1, 'pop', { n: 2 });
  ev(cH.b, 'title'); ev(HK.sl0, 'slide', { d: HK.sl1 - HK.sl0 - .3 });
  ev(P_SACH - .3, 'whoosh', { d: 1.0 }); ev(BK.in1 - .2, 'card'); ev(cS.ten + .1, 'shimmer'); ev(cS.tg, 'pop', { n: 1 }); ev(cS.tg + .6, 'pop', { n: 2 });
  [0, 1, 2].forEach(i => ev(cS.ky + .1 + i * .55, 'pop', { n: i + 2 })); ev(cS.cau, 'title'); ev(cS.cau + .05, 'stampsoft');
  ev(BK.out0, 'whoosh', { d: BK.out1 - BK.out0 });
  ev(P_DE + .05, 'paper');
  for (const c of [cD.v, cD.bo, cD.B, cD.hoi]) { ev(c + .1, 'marker', { d: 1.5 }); ev(c + .3, 'pop', { n: 1 }); }
  ev(cD.hoi + .3, 'tick'); ev(DM.zm0, 'whoosh', { d: DM.zm1 - DM.zm0 }); ev(DM.gin, 'draw', { d: .6 });
  ev(DM.m0, 'morph', { d: DM.m1 - DM.m0 }); ev(DM.r0, 'shimmer'); ev(DM.r1 - .1, 'flash'); ev(DM.tl0, 'whoosh', { d: DM.tl1 - DM.tl0 });
  ev(cG.vuon + .1, 'pop', { n: 1 }); ev(cG.vuon + 1.4, 'pop', { n: 2 });
  ev(RIDE_A.t0, 'engine', { d: RIDE_A.t1 - RIDE_A.t0 });
  ev(cG.doc + .1, 'draw', { d: .4 }); ev(cG.doc + .35, 'slide', { d: 3.25 }); ev(cG.doc + .4, 'card');
  ev(cG.xien + .3, 'card'); ev(cG.xien + .5, 'ding', { f: 1318.51 }); ev(cG.xien + .55, 'shimmer');
  OPTS.forEach((_, i) => ev(cC.abc + .05 + i * 1.05, 'pop', { n: i + 1 })); ev(cC.cmt, 'title');
  // bước 1
  ev(P_B1 - .1, 'whoosh', { d: .7 }); ev(c1.kep + .2, 'card'); ev(c1.kep + 1.7, 'tick'); ev(c1.kep + 2.7, 'tick');
  ev(c1.dang + .1, 'row'); ev(c1.dh + .2, 'row'); ev(c1.dh + 1.5, 'tick'); ev(c1.k + .1, 'row'); ev(c1.k + .5, 'pop', { n: 2 });
  ev(c1.f + .1, 'row'); ev(c1.f + .35, 'ding', { f: 1318.51 });
  // bước 2
  ev(P_B2 - .1, 'whoosh', { d: .7 }); ev(c2.uon + .2, 'card'); ev(c2.uon + 1.0, 'pop', { n: 1 }); ev(c2.uon + 1.3, 'row');
  ev(c2.K + .1, 'pop', { n: 3 }); ev(c2.K + .2, 'row'); ev(c2.K + 1.6, 'row');
  ev(ROT.t0, 'sweep', { d: ROT.t1 - ROT.t0 }); ev(ROT.t1 + .05, 'stamp'); ev(ROT.t1 + .1, 'chime');
  // bước 3
  ev(P_B3 - .1, 'whoosh', { d: .7 }); ev(c3.vg + .1, 'card'); ev(c3.vg + .3, 'pop', { n: 1 }); ev(c3.vg + .9, 'tick');
  ev(c3.ss + .1, 'row'); ev(c3.ss + .2, 'draw', { d: .5 }); ev(c3.pt + .1, 'row'); ev(c3.pt + .3, 'pop', { n: 2 });
  ev(c3.pq + .1, 'row'); ev(c3.pq + .2, 'buzz'); ev(c3.K + .1, 'row'); ev(c3.K + .3, 'ding', { f: 1567.98 });
  // bước 4
  ev(P_B4 - .1, 'whoosh', { d: .7 }); ev(c4['2kp'] + .1, 'card'); ev(c4.h + .1, 'row'); ev(c4.keo + .1, 'card');
  ev(c4.keo + .1, 'slide', { d: 1.6 }); ev(c4.keo + 1.7, 'slide', { d: 1.5 }); ev(c4.keo + 3.1, 'slide', { d: 1.2 });
  ev(c4.keo + 4.3, 'ding', { f: 1567.98 }); ev(c4.keo + 4.35, 'shimmer');
  // Casio
  ev(P_CA - .1, 'whoosh', { d: .6 }); KEYS.forEach(([tk]) => ev(tk, 'key'));
  ev(c5.min + .05, 'scroll', { d: .9 }); ev(c5.min + 1.0, 'row'); ev(c5.min + 1.05, 'ding', { f: 1567.98 });
  // kết quả: lắp cầu (tiếng gõ ván), xe chạy qua
  ev(P_KQ - .1, 'whoosh', { d: .7 });
  for (let i = 0; i < 9; i++) ev(BUILD.t0 + (BUILD.t1 - BUILD.t0) * (i + .5) / 9, 'plank', { n: i });
  ev(c6.L + .2, 'fanfare'); ev(c6.L + .25, 'pop', { n: 4 }); ev(c6.vg + .1, 'row'); ev(c6.vg + .2, 'tick');
  ev(c6.C, 'chime'); ev(c6.C + .05, 'pop', { n: 4 });
  ev(RIDE_B.t0, 'engine', { d: Math.min(P_BAY - .4, RIDE_B.t0 + routeB().len / RIDE_B.v) - RIDE_B.t0 });
  // bẫy
  ev(P_BAY - .1, 'whoosh', { d: .6 }); ev(c7.b0 + .1, 'pop', { n: 1 });
  ev(c7.b20 + .15, 'card'); ev(c7.b20 + .2, 'draw', { d: .4 }); ev(c7.b20 + 1.0, 'stamp');
  ev(c7.b329 + .15, 'card'); ev(c7.b329 + .2, 'draw', { d: .5 }); ev(c7.b329 + 2.2, 'stamp');
  ev(c7.b341 + .15, 'card'); ev(c7.b341 + .2, 'draw', { d: .5 }); ev(c7.b341 + 1.4, 'stamp');
  // web
  ev(P_WEB - .1, 'whoosh', { d: .8 }); ev(cW.mo, 'title');
  for (const w of [WT.sc0, WT.sc1]) ev(w[0], 'card');
  ev(WT.drag[0] - .06, 'key'); ev(WT.drag[0], 'slide', { d: WT.drag[1] - WT.drag[0] }); ev(WT.drag[1], 'ding', { f: 1318.51 });
  ev(WT.tapR, 'key'); ev(WT.rot[0], 'sweep', { d: WT.rot[1] - WT.rot[0] });
  ev(WT.tapB, 'key'); for (let i = 0; i < 5; i++) ev(WT.xay[0] + i * .22, 'plank', { n: i, soft: 1 });
  ev(WT.xay[0] + 1.2, 'engine', { d: WT.xay[1] - WT.xay[0] - 1.2, soft: 1 });
  WT.tabs.forEach(tt => { ev(tt, 'key'); ev(tt + .06, 'pop', { n: 2 }); });
  // kết
  ev(OUT0 - .55, 'riser', { d: .55 }); ev(OUT0, 'chime');
  { const full = (DOMAIN + PATHW).length; for (let i = 0; i < full; i += 2) ev(CO.url - .2 + 1.7 * i / full, 'type'); }
  ev(CO.url + 1.6, 'beep'); ev(CO.cmt, 'pop', { n: 3 });
}

/* =====================================================================
   21. KHỞI ĐỘNG
   ===================================================================== */
window.render = render;
window.EV = EV;
window.INFO = { T_END, FPS: 30, frames: Math.round(T_END * 30), OUT0, scenes: TL.scenes.map(s => [s.id, s.t0, s.t1]), L_OPT_M, L_TAN_M, L_I, X_OPT, T_OPT,
  // độ nặng từng giây (khung có cảnh 3D dựng chậm hơn khung 2D cả chục lần) → dung-video.sh chia đoạn cho đều
  wt: Array.from({ length: Math.ceil(T_END) }, (_, i) => +(a3D(i + .5) > .002 || (i + .5 > BK.in0 && i + .5 < BK.out1) ? 1 : .12).toFixed(2)) };
const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('thiếu ảnh ' + src)); im.src = src; });
(async () => {
  const loads = ['300', '400', '500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Lời giải bắc cầu qua sông Nhân ữ ↓ ✓ “”'));
  loads.push(document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân ngay trên điện thoại Bình luận'), document.fonts.load('italic 700 40px "Playfair Display"', 'a'));
  for (const w of ['400', '500', '600', '700']) loads.push(document.fonts.load(`${w} 40px "JetBrains Mono"`, 'CÂU 6 fx-580VN X 3,32 ≈ PQ'));
  await Promise.all(loads);
  PHOTO.img = await loadImg('sach/trang-de.jpg');
  V.setLogo(await loadImg('sach/logo.png'));                       // ảnh đại diện cạnh tên
  await Promise.all([BOOK.load(), loadWeb()]);
  // lượt "khô" để gom mọi công thức cần dựng, rồi dựng MathJax một lần
  PRE = true;
  for (let i = 0; i <= 4; i++) { for (let t = 0; t <= T_END; t += .1) render(t); for (let t = P_CA; t <= P_KQ; t += 1 / 30) render(t); if (!V.MATH_PENDING.length) break; await V.buildMath(); }
  PRE = false;
  makePlate();
  render(0); render(P_SONG + 3); render(P_KQ + 2); render(0);
  window.READY = true;
})().catch(e => console.log('INIT ERROR', e.message, e.stack));
