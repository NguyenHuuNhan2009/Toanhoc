'use strict';
/* =====================================================================
   Câu 10 – dòng thời gian và các cảnh. window.render(t) vẽ khung ở giây t.
   ===================================================================== */
const SC = {}; for (const s of TL.scenes) SC[s.id] = s;
const cue = id => SC[id].cues;
const c1 = cue('de_bai'), c2 = cue('thu_nghiem'), c3 = cue('he_truc'), c4 = cue('tam_banh'), c5 = cue('thang'),
  c6 = cue('khoang_cach'), c7 = cue('dieu_kien'), c8 = cue('casio'), c9 = cue('vi_sao'), c10 = cue('y_nghia');
const T_END = TL.end;
const OUT0 = TL.outro.t0, CO = TL.outro.cues;          // thẻ kết: trang web mới + mã QR
const BADGE0 = SC.thu_nghiem.t0 - .9;                    // huy hiệu kênh bay lên góc trái
const EV = [];                                   // sự kiện âm thanh (xuất ra cho bước trộn tiếng)
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });

/* =========================== MỞ ĐẦU "KÉT! Tua lại" =========================== */
const CH_HOOK = 45;                               // gầm thấp hơn IJ 45 (> 27) → chắc chắn cạ
const P_HIT = bisect(p => pose(p).clear, CH_HOOK, P_TOP, P_TOP + 265);
const { T_HIT, T_FRZ, T_RW0, T_RW1, T_SC0, T_SC1, T_TXT2, T_PILL } = TL.hookT;   // mốc mở đầu bám theo lời dẫn
const SPEED = 205, P_START = P_HIT - SPEED * T_HIT, ST_RW = 1.25;
function sceneT(t) {
  if (t < T_FRZ) return t;
  if (t < T_RW0) return T_FRZ;
  if (t < T_RW1) return lerp(T_FRZ, ST_RW, ease(prog(t, T_RW0, T_RW1)));
  return ST_RW;
}
const hookP1 = st => Math.min(P_START + SPEED * st, P_HIT);
function hookCam(t, P, st) {
  const ctr = [P.I[0] + 350 * P.e[0], P.I[1] + 350 * P.e[1]];
  let k = lerp(0.70, 0.80, eOut(clamp(st / T_HIT)));
  k *= 1 + 0.07 * eOut(clamp((st - T_HIT) / 0.10));
  k *= 1 + 0.06 * ease(prog(t, T_FRZ + .1, T_RW0)) * (1 - ease(prog(t, T_RW0, T_RW1)));
  let sx = 0, sy = 0;
  if (st > T_HIT && t < T_RW1) {
    const amp = 24 * Math.exp(-(st - T_HIT) * 7), n = Math.floor(st * 60);
    sx = (hash(n) - .5) * 2 * amp; sy = (hash(n + 77) - .5) * 2 * amp;
  }
  return { k, camX: 0.75 * ctr[0], camY: 0, cx: 540, cy: 1150, sx, sy };
}
const P_RW = hookP1(ST_RW);
function drawHookColor(g, t) {
  const st = sceneT(t), P = pose(hookP1(st)), cam = hookCam(t, P, st);
  const roll = P_START + SPEED * Math.min(st, T_HIT) + Math.max(0, st - T_HIT) * SPEED * 2.4;
  drawSky(g, st); drawGround(g, cam); drawBeam(g, cam, P);
  drawBody(g, cam, P, 'color', 1, CH_HOOK);
  drawWheel(g, cam, P.J, R2, roll / R2, 'color');
  drawWheel(g, cam, P.I, R1, roll / R1, 'color');
  drawFenders(g, cam, P, 'color');
  drawSmoke(g, cam, st, b => hookP1(b), T_HIT);
  drawSparks(g, cam, st, T_HIT);
  vignette(g);
  return { cam, P, st };
}
function hookOverlays(g, t, H0) {
  // câu hỏi gõ chữ, khớp lời "Máy cày này vượt được đỉnh dốc, hay sẽ cạ gầm?"
  if (t < T_HIT + .1) {
    const l1 = 'Máy cày này vượt được đỉnh dốc,', l2 = 'hay sẽ cạ gầm?';
    const n1 = Math.floor(l1.length * clamp(prog(t, .12, 1.85))), n2 = Math.floor(l2.length * clamp(prog(t, 1.95, 2.75)));
    const a = 1 - prog(t, T_HIT, T_HIT + .08);
    const cur = Math.floor(t * 8) % 2 ? '|' : '';
    text(g, l1.slice(0, n1) + (n1 < l1.length ? cur : ''), W / 2, 290, { size: 58, w: 800, color: '#f8fafc', a, shadow: 'rgba(0,0,0,.9)', blur: 16 });
    if (n2 > 0) text(g, l2.slice(0, n2) + (n2 < l2.length ? cur : ''), W / 2, 372, { size: 66, w: 800, color: '#fbbf24', a, shadow: 'rgba(0,0,0,.9)', blur: 16 });
  }
  // đóng băng: CẠ GẦM!
  if (t >= T_FRZ && t < T_RW0 + .18) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const vg = g.createRadialGradient(W / 2, H * .5, H * .2, W / 2, H * .5, H * .72);
    vg.addColorStop(0, 'rgba(120,0,0,0)'); vg.addColorStop(1, `rgba(150,0,10,${(.42 + .1 * Math.sin((t - T_FRZ) * 6)) * (1 - prog(t, T_RW0, T_RW0 + .18))})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const sA = S(H0.cam, [0, 0]);
    const rr = 70 + 10 * Math.sin((t - T_FRZ) * 10);
    g.save(); g.strokeStyle = 'rgba(255,70,70,.95)'; g.lineWidth = 7; g.shadowColor = 'rgba(255,0,0,.8)'; g.shadowBlur = 20;
    g.globalAlpha = 1 - prog(t, T_RW0, T_RW0 + .12);
    g.beginPath(); g.arc(sA[0], sA[1], rr, 0, 7); g.stroke(); g.restore();
    const inP = prog(t, T_FRZ, T_FRZ + .22), outP = prog(t, T_RW0, T_RW0 + .15);
    const sc = lerp(1.9, 1, eBack(inP)) * (1 - eOut(outP));
    text(g, 'CẠ GẦM!', W / 2, 420, { size: 168, w: 900, font: INTER, color: '#ff3b3b', stroke: '#ffffff', sw: 14, rot: -.11, sc, shadow: 'rgba(0,0,0,.7)', blur: 30 });
    const sa = prog(t, T_TXT2, T_TXT2 + .25) * (1 - outP);
    rich(g, [['Lỗi tài xế… hay lỗi ', '#f8fafc'], ['Toán', '#fbbf24'], ['?', '#f8fafc']], W / 2, 590, { size: 60, w: 800, a: sa, dy: (1 - eOut(sa)) * 16, shadow: 'rgba(0,0,0,.9)' });
    const sb = prog(t, T_PILL, T_PILL + .2) * (1 - outP);
    pill(g, '◀◀  Tua lại xem nào!', W / 2, 700, { a: sb, size: 40, w: 800, font: FONT, border: '#fbbf24', color: '#fde68a', bg: 'rgba(30,20,0,.85)', sc: lerp(.8, 1, eBack(sb)) });
  }
}
function drawOSD(g, t, st) {
  const a = (1 - prog(t, T_RW1 - .05, T_RW1 + .05)) * (Math.floor(t * 6) % 2 ? 1 : .45);
  text(g, '◀◀ TUA LẠI', 64, 170, { size: 64, w: 700, font: OSDF, align: 'left', color: '#ffffff', a, shadow: 'rgba(0,0,0,.9)', blur: 6 });
  const s = st.toFixed(2).padStart(5, '0').replace('.', ':');
  text(g, '00:' + s, W - 64, 170, { size: 46, w: 700, font: OSDF, align: 'right', color: '#ffffff', a: 1 - prog(t, T_RW1 - .05, T_RW1 + .05), shadow: 'rgba(0,0,0,.9)', blur: 6 });
}
function vhs(t, amt) {
  const f = Math.floor(t * 30);
  chRx.globalCompositeOperation = 'copy'; chRx.drawImage(off, 0, 0);
  chRx.globalCompositeOperation = 'multiply'; chRx.fillStyle = '#ff0000'; chRx.fillRect(0, 0, W, H);
  chBx.globalCompositeOperation = 'copy'; chBx.drawImage(off, 0, 0);
  chBx.globalCompositeOperation = 'multiply'; chBx.fillStyle = '#00ffff'; chBx.fillRect(0, 0, W, H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const SL = 16, dx = 8 * amt, tear = (f * 97) % H;
  for (let y = 0; y < H; y += SL) {
    let o = (hash(y * .37 + f * 7.3) - .5) * 12 * amt;
    if (Math.abs(y - tear) < 110) o += 46 * amt * Math.sin(y * .045 + f);
    ctx.drawImage(chR, 0, y, W, SL, o + dx, y, W, SL);
    ctx.drawImage(chB, 0, y, W, SL, o - dx, y, W, SL);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(0,0,0,${.22 * amt})`; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  const ty = (f * 61) % (H + 200) - 100;
  const gr = ctx.createLinearGradient(0, ty - 50, 0, ty + 50);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${.2 * amt})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, ty - 50, W, 100);
  ctx.fillStyle = `rgba(255,255,255,${.55 * amt})`;
  for (let i = 0; i < 160; i++) ctx.fillRect(hash(i + f * 131) * W, hash(i * 3 + f * 71) * H, 2 + 7 * hash(i * 9 + f), 1.5);
  ctx.fillStyle = `rgba(40,90,170,${.14 * amt})`; ctx.fillRect(0, 0, W, H);
}
function drawScanBar(g, xb, dir = 1) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const x0 = dir > 0 ? xb - 140 : xb + 140;
  const gr = g.createLinearGradient(x0, 0, xb + 6 * dir, 0);
  gr.addColorStop(0, 'rgba(56,189,248,0)'); gr.addColorStop(.85, 'rgba(56,189,248,.28)'); gr.addColorStop(1, 'rgba(186,230,253,.9)');
  g.fillStyle = gr; g.fillRect(Math.min(x0, xb), 0, 146, H);
  g.save(); g.shadowColor = '#38bdf8'; g.shadowBlur = 30; g.fillStyle = '#e0f2fe'; g.fillRect(xb - 2, 0, 4, H); g.restore();
}
ev(0.02, 'hook');

/* =========================== CAMERA + VỊ TRÍ XE =========================== */
const CAM0 = (() => { const P = pose(P_RW), c = hookCam(T_RW1 + .01, P, ST_RW); return { k: c.k, wx: c.camX, wy: 0, sy: c.cy }; })();
const CAMS = [
  [T_SC1 + .05, 1.5, { k: .48, wx: 0, wy: 0, sy: 700 }],
  [c1.ask + .1, 1.4, { k: .75, wx: 0, wy: 80, sy: 700 }],
  [c2.go - .4, 1.2, { k: .58, wx: 70, wy: 275, sy: 640 }],
  [c3.s - .2, 1.3, { k: .46, wx: 0, wy: 0, sy: 600 }],
  [c4.s - .3, 1.3, { k: .55, wx: 60, wy: 250, sy: 640 }],
  [c5.theta - .2, 1.4, { k: 1.05, wx: -20, wy: 70, sy: 650 }],
  [c7.cond - .4, 1.3, { k: .55, wx: 60, wy: 230, sy: 640 }],
  [c8.graph + .8, .01, { k: 1.0, wx: 130, wy: 70, sy: 560 }],
];
const camTracks = ['k', 'wx', 'wy', 'sy'].map(key => track(CAM0[key], CAMS.map(([t0, d, v]) => [t0, d, v[key], eio])));
function camAt(t) { const [k, wx, wy, sy] = camTracks.map(f => f(t)); return { k, camX: wx, camY: wy, cx: 540, cy: sy }; }
const D8 = 8 * DEG;
const P1 = track(P_RW, [
  [T_SC1 + .2, 1.7, p1Of(0)],
  [c2.go + .05, 1.2, P_TOP - 140],
  [c2.go + 1.45, c2.m1 - c2.go - 1.45, P_TOP, eio],
  [c2.m1 + 1.45, c2.m2 - c2.m1 - 1.45, p1Of(0), eio],
  [c2.m2 + 1.45, c2.m3 - c2.m2 - 1.45, p1Of(TH_HI), eio],
  [c2.more + .05, 1.6, p1Of(TH_MIN)],
  [c3.s + 1.4, 1.0, p1Of(0)],
  [c4.l1 + .2, 1.7, p1Of(TH_LO)],
  [c4.l1 + 2.1, 3.4, p1Of(TH_HI)],
  [c4.l2 + .2, 3.4, p1Of(TH_LO)],
  [c4.l2 + 3.8, 2.0, p1Of(0)],
  [c5.ladder + .1, 1.3, p1Of(16 * DEG)],
  [c5.ladder + 1.5, 1.4, p1Of(-6 * DEG)],
  [c5.theta - .2, 1.4, p1Of(D8)],
  [c5.one + .1, 1.2, p1Of(14 * DEG)],
  [c5.one + 1.4, 1.5, p1Of(1 * DEG)],
  [c5.one + 3.0, 1.2, p1Of(D8)],
  [c7.lo, 1.6, p1Of(TH_LO)],
  [c7.hi, 1.9, p1Of(TH_HI)],
  [c7.hi + 2.4, 1.2, p1Of(TH_MIN)],
  [c8.graph + .8, .01, p1Of(0)],
  [c9.tilt + .1, 3.8, p1Of(TH_MIN), eio],
]);
const lvl = (init, moves) => track(init, moves.map(m => [m[0], m[1], m[2], eio]));
const BODY = lvl(1, [[c3.s, 1.2, .07], [c4.s - .3, 1.0, 1], [c5.s + .3, 1.6, 0], [c7.cond - .3, 1.0, .55], [c8.s, .6, 0]]);
const WHEELS = lvl(1, [[c3.s, 1.2, .1], [c4.s - .3, 1.0, 1], [c5.s + .3, 1.6, .22], [c7.cond - .3, 1.0, 1], [c8.s, .6, .15]]);
function figAlpha(t) {
  if (t < c8.graph + 1) return 1 - prog(t, c8.graph - .25, c8.graph + .5);
  return prog(t, c9.why - .4, c9.why + .3);
}

/* =========================== HÌNH VẼ (BẢN VẼ X-QUANG) =========================== */
function arc(g, cam, C, a0, a1, rpx, col, lw = 3.5, a = 1, fill) {
  if (a <= .003) return;
  setWorld(g, cam); g.save(); g.globalAlpha = a;
  const r = rpx / cam.k;
  if (fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(C[0], C[1]); g.arc(C[0], C[1], r, a0, a1, a1 < a0); g.closePath(); g.fill(); }
  g.strokeStyle = col; g.lineWidth = lw / cam.k; g.beginPath(); g.arc(C[0], C[1], r, a0, a1, a1 < a0); g.stroke(); g.restore();
}
function seg(g, cam, P, Q, col, lw, a = 1, dash, glow) {
  if (a <= .003) return;
  setWorld(g, cam); g.save(); g.globalAlpha = a; g.lineCap = 'round';
  if (dash) g.setLineDash(dash.map(x => x / cam.k));
  if (glow) { g.shadowColor = glow; g.shadowBlur = 16; }
  g.strokeStyle = col; g.lineWidth = lw / cam.k; g.beginPath(); g.moveTo(P[0], P[1]); g.lineTo(Q[0], Q[1]); g.stroke(); g.restore();
}
function rightMark(g, cam, Pt, d1, d2, col, a = 1, s = 16) {
  if (a <= .003) return;
  const q = s / cam.k; setWorld(g, cam); g.save(); g.globalAlpha = a;
  g.strokeStyle = col; g.lineWidth = 2.5 / cam.k;
  g.beginPath(); g.moveTo(Pt[0] + q * d1[0], Pt[1] + q * d1[1]);
  g.lineTo(Pt[0] + q * d1[0] + q * d2[0], Pt[1] + q * d1[1] + q * d2[1]);
  g.lineTo(Pt[0] + q * d2[0], Pt[1] + q * d2[1]); g.stroke(); g.restore();
}
function dot(g, cam, Pt, col, r = 8, a = 1) {
  if (a <= .003) return;
  const [x, y] = S(cam, Pt);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = col; g.lineWidth = 3.5; g.stroke(); g.restore();
}
function lbl(g, cam, Pt, s, dx, dy, col, a = 1, size = 40) {
  if (a <= .003) return;
  const [x, y] = S(cam, Pt);
  if (s.includes('$')) mtext(g, s, x + dx, y + dy, { size, ms: size * 1.15, color: col, mc: col, a, shadow: 'rgba(0,0,0,.95)', blur: 8 });
  else text(g, s, x + dx, y + dy, { size, w: 800, color: col, a, shadow: 'rgba(0,0,0,.95)', blur: 10 });
}
function ladder(g, cam, P, a) {
  if (a <= .003) return;
  setLocal(g, cam, P); g.save(); g.globalAlpha = a;
  const px = 1 / cam.k, rw = 15 / cam.k;
  g.strokeStyle = '#e2e8f0'; g.lineWidth = 5 * px; g.lineCap = 'round';
  g.shadowColor = 'rgba(125,211,252,.8)'; g.shadowBlur = 12;
  g.beginPath(); g.moveTo(-8, rw); g.lineTo(708, rw); g.moveTo(-8, -rw); g.lineTo(708, -rw); g.stroke();
  g.lineWidth = 4 * px; g.strokeStyle = '#cbd5e1';
  for (let x = 30; x < 700; x += 48) { g.beginPath(); g.moveTo(x, rw); g.lineTo(x, -rw); g.stroke(); }
  g.restore();
}
function trailRange(t0, t, fn) {          // min/max của fn(p1) đã đi qua trong [t0, t]
  let lo = 1e9, hi = -1e9;
  for (let s = t0; s <= t + 1e-6; s += .05) { const v = fn(P1(Math.min(s, t))); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const v = fn(P1(t)); lo = Math.min(lo, v); hi = Math.max(hi, v);
  return [lo, hi];
}
const KIofP = p1 => p1 - P_TOP + 500 / 3;          // trên miền: KI = AM + 500/3
const KJofP = p1 => -pose(p1).p2 - 220 / 3;         // KJ = AN − 220/3

function buildF(t) {
  const F = { cam: camAt(t), p1: P1(t) };
  F.P = pose(F.p1);
  F.A = figAlpha(t);
  F.tri = 1;
  F.triGlow = pulse(t, c1.abc, 1.5);
  F.ticks = vis(t, c1.abc + .5, c2.go);
  F.inside = vis(t, c1.out + .2, c1.ask, .4, .5);
  F.lblABC = vis(t, c1.abc, 1e9, .3);
  F.phiA = vis(t, c1.phi, c2.go) + vis(t, c3.cos, c3.half + .3);
  F.half = vis(t, c3.half, c4.s);
  F.bis = vis(t, c3.half, c3.beta + 1.5);
  F.betaA = vis(t, c3.beta, c4.s);
  F.slope = vis(t, c3.beta + .9, c4.s);
  F.axes = vis(t, c3.axes, c5.theta, .4, .7) * lerp(1, .3, prog(t, c4.s - .3, c4.s + .6));
  F.axesDraw = eOut(prog(t, c3.axes, c3.axes + 1.1));
  F.body = BODY(t); F.wheels = WHEELS(t);
  F.hlI = pulse(t, c1.i, 1.8) + pulse(t, c4.i100, 1.8);
  F.hlJ = pulse(t, c1.j, 1.8);
  F.rIM = vis(t, c1.m, c2.go) + vis(t, c4.i100, c5.s + .4) + vis(t, c7.cond, c8.s);
  F.rJN = vis(t, c1.n, c2.go) + vis(t, c4.l2, c5.s + .4) + vis(t, c7.cond, c8.s);
  F.r100 = vis(t, c4.i100 + .3, c4.l1 + 1);
  F.lblI = vis(t, c1.i, 1e9, .3); F.lblJ = vis(t, c1.j, 1e9, .3);
  F.ijLine = vis(t, c1.ij, c3.s + .4) + .4 * vis(t, c6.split, c7.cond) + .4 * vis(t, c9.flat, 1e9);
  F.ladder = vis(t, c5.ladder - .3, c5.theta + 1.2, .5, .8);
  F.ijSeg = clamp((t - c4.s) / .5) * (1 - .9 * F.ladder);
  F.l1 = vis(t, c4.l1 + 2.6, c8.s, .8) + (t > c8.graph + 1 ? .55 : 0);
  F.l2 = vis(t, c4.l2 + 2.6, c8.s, .8) + (t > c8.graph + 1 ? .55 : 0);
  F.tr1 = t >= c4.l1 && t < c5.s ? trailRange(c4.l1, t, KIofP) : null;
  F.tr2 = t >= c4.l2 && t < c5.s ? trailRange(c4.l2, t, KJofP) : null;
  F.trA = vis(t, c4.l1, c5.s + .3);
  F.K = vis(t, c4.k, 1e9, .3);
  F.Kglow = pulse(t, c4.k, 2.2) + pulse(t, c4.kco, 1.5);
  F.kij = vis(t, c5.angK, c7.cond, .6) + .8 * vis(t, c9.flat, 1e9);
  F.angK = vis(t, c5.angK, c5.one);
  F.angI = vis(t, c5.angI, c5.one) + vis(t, c6.h, c6.final);
  F.angJ = vis(t, c5.angJ, c5.one);
  F.theta = vis(t, c5.theta + .9, SC.khoang_cach.t1 - .3);
  F.KI = vis(t, c5.ki, c5.one) + .7 * vis(t, c6.h, c6.final);
  F.KJ = vis(t, c5.kj, c5.one);
  F.delta = vis(t, c6.delta, c7.cond) + vis(t, c9.flat - .5, 1e9);
  F.split = vis(t, c6.split, c7.cond) + vis(t, c9.flat, 1e9);
  F.dad = vis(t, c6.dad, c6.h) + vis(t, c9.tilt, 1e9);
  F.hK = vis(t, c6.h - .2, c7.cond) + vis(t, c9.flat, 1e9);
  F.MN = vis(t, c7.cond, c8.s);
  F.lblIJ700 = vis(t, c5.s + .3, c5.theta);
  // đường vuông góc A → IJ (đo d)
  F.dPerp = 0; F.dPill = null;
  if (t >= c1.ask && t < c2.go + .4) { F.dPerp = vis(t, c1.ask, c2.go + .2); F.dPill = { s: 'd = ?', a: F.dPerp, hot: true, dx: 235, dy: 70 }; }
  const stops = [[c2.m1, c2.m1 + 1.45, 'd ≈ 87,75'], [c2.m2, c2.m2 + 1.45, 'd ≈ 30,91'], [c2.m3, c2.more + .05, 'd ≈ 136,93']];
  for (const [a, b, s] of stops) if (t >= a - .1 && t < b + .3) { const q = vis(t, a - .05, b, .2, .25); F.dPerp = q; F.dPill = { s, a: q, t0: a }; }
  if (t >= c2.more + 1.55 && t < c3.s + .5) {
    const q = vis(t, c2.more + 1.6, c3.s + .3, .25, .4);
    const f = Math.floor(t * 20), gl = '?#%▒░█', ch = i => gl[Math.floor(hash(f * 3 + i) * gl.length)];
    F.dPerp = q; F.dPill = { s: 'd = ' + ch(1) + ch(2) + ',' + ch(3) + ch(4), a: q, hot: true };
  }
  return F;
}

function drawFigure(g, t, F) {
  const cam = F.cam, P = F.P, A0 = F.A, k = cam.k, px = 1 / k;
  if (A0 <= .003) return;
  drawGrid(g, cam, A0);
  // --- tam giác ABC
  setWorld(g, cam); g.save(); g.globalAlpha = A0 * F.tri;
  g.strokeStyle = 'rgba(147,197,253,.18)'; g.lineWidth = 3 * px;
  g.beginPath(); g.moveTo(PB[0] * 2.6, PB[1] * 2.6); g.lineTo(0, 0); g.lineTo(PC[0] * 2.6, PC[1] * 2.6); g.stroke();
  g.fillStyle = `rgba(56,189,248,${.05 + .08 * F.triGlow})`; poly(g, [[0, 0], PB, PC]); g.fill();
  if (F.inside > 0) {
    g.save(); poly(g, [[0, 0], PB, PC]); g.clip();
    g.strokeStyle = `rgba(248,113,113,${.25 * F.inside})`; g.lineWidth = 2.5 * px;
    for (let x = -1400; x < 1000; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 400, -400); g.stroke(); }
    g.restore();
  }
  g.save(); if (F.triGlow > 0) { g.shadowColor = 'rgba(147,197,253,.95)'; g.shadowBlur = 24 * F.triGlow; }
  g.strokeStyle = '#93c5fd'; g.lineWidth = (5 + 3 * F.triGlow) * px;
  g.beginPath(); g.moveTo(PB[0], PB[1]); g.lineTo(0, 0); g.lineTo(PC[0], PC[1]); g.stroke(); g.restore();
  g.setLineDash([14 * px, 12 * px]); g.strokeStyle = 'rgba(148,163,184,.45)'; g.lineWidth = 3 * px;
  g.beginPath(); g.moveTo(PB[0], PB[1]); g.lineTo(PC[0], PC[1]); g.stroke(); g.setLineDash([]);
  g.restore();
  if (F.ticks > 0) for (const [D, Nn] of [[U, N1], [V, N2]]) {
    const m = [D[0] * 500, D[1] * 500], q = 16 * px;
    seg(g, cam, [m[0] - Nn[0] * q, m[1] - Nn[1] * q], [m[0] + Nn[0] * q, m[1] + Nn[1] * q], '#fde68a', 4.5, A0 * F.ticks);
    seg(g, cam, [m[0] - Nn[0] * q + D[0] * 14 * px, m[1] - Nn[1] * q + D[1] * 14 * px], [m[0] + Nn[0] * q + D[0] * 14 * px, m[1] + Nn[1] * q + D[1] * 14 * px], '#fde68a', 4.5, A0 * F.ticks);
  }
  // --- hệ trục
  if (F.axes > 0) {
    const q = F.axesDraw, X0 = -1100, X1 = 1060, Y0 = -470, Y1 = 600, a = A0 * F.axes;
    seg(g, cam, [X0 * q, 0], [X1 * q, 0], '#e2e8f0', 3, a);
    seg(g, cam, [0, Y0 * q], [0, Y1 * q], '#e2e8f0', 3, a);
    if (q > .9) {
      const ah = (P0, d) => { setWorld(g, cam); g.save(); g.globalAlpha = a * prog(q, .9, 1); g.fillStyle = '#e2e8f0'; const s = 22 * px, n = [-d[1], d[0]];
        g.beginPath(); g.moveTo(P0[0] + d[0] * s, P0[1] + d[1] * s); g.lineTo(P0[0] + n[0] * s * .5, P0[1] + n[1] * s * .5); g.lineTo(P0[0] - n[0] * s * .5, P0[1] - n[1] * s * .5); g.closePath(); g.fill(); g.restore(); };
      ah([X1, 0], [1, 0]); ah([0, Y1], [0, 1]);
      lbl(g, cam, [X1, 0], '$x$', -22, 34, '#e2e8f0', a * prog(q, .9, 1), 40);
      lbl(g, cam, [0, Y1], '$y$', 34, 8, '#e2e8f0', a * prog(q, .9, 1), 40);
      lbl(g, cam, [0, 0], 'O', -40, -34, '#e2e8f0', a * prog(q, .9, 1) * (t < c4.s ? 1 : 0), 36);
    }
  }
  if (F.bis > 0) seg(g, cam, [0, 0], [0, PB[1]], '#fbd069', 4, A0 * F.bis, [12, 10]);
  // --- ℓ1, ℓ2 và vết tâm bánh
  const lines = [['l1', U, '56,189,248', F.tr1, '\\ell_1', N1], ['l2', V, '251,191,36', F.tr2, '\\ell_2', N2]];
  for (const [key, D, rgb, tr, tex, Nn] of lines) {
    const a = A0 * clamp(F[key]);
    if (a > .003) {
      seg(g, cam, add(KP, D, -760), add(KP, D, 1700), `rgba(${rgb},.85)`, 3, a);
      lbl(g, cam, add(add(KP, D, key === 'l1' ? 1180 : 1100), Nn, 34 / k), `$${tex}$`, 0, 0, `rgb(${rgb})`, a, 40);
    }
    if (tr && F.trA > 0) seg(g, cam, add(KP, D, tr[0]), add(KP, D, tr[1]), `rgba(${rgb},1)`, 9, A0 * F.trA, null, `rgba(${rgb},.9)`);
  }
  // --- Δ qua K song song IJ
  if (F.delta > 0) {
    const a = A0 * clamp(F.delta);
    seg(g, cam, add(KP, P.e, -820), add(KP, P.e, 760), COL.D, 3.5, a, [16, 11]);
    lbl(g, cam, add(add(KP, P.e, 330), P.f, 34 / k), '$\\Delta$', 0, 0, COL.D, a, 42);
  }
  // --- tam giác KIJ
  if (F.kij > 0) { setWorld(g, cam); g.save(); g.globalAlpha = A0 * clamp(F.kij); g.fillStyle = 'rgba(167,139,250,.13)'; poly(g, [KP, P.I, P.J]); g.fill(); g.restore(); }
  if (F.KI > 0) seg(g, cam, KP, P.I, COL.I, 9, A0 * clamp(F.KI), null, 'rgba(56,189,248,.9)');
  if (F.KJ > 0) seg(g, cam, KP, P.J, COL.J, 9, A0 * clamp(F.KJ), null, 'rgba(251,191,36,.9)');
  // --- máy cày X-quang
  drawBody(g, cam, P, 'xray', A0 * .9 * F.body);
  drawWheel(g, cam, P.J, R2, P.p2 / R2, 'xray', AMBER, A0 * F.wheels);
  drawWheel(g, cam, P.I, R1, P.p1 / R1, 'xray', CYAN, A0 * F.wheels);
  drawFenders(g, cam, P, 'xray', A0 * .9 * F.body);
  for (const [C, r, h, rgb] of [[P.I, R1, F.hlI, '56,189,248'], [P.J, R2, F.hlJ, '251,191,36']]) if (h > 0) {
    setWorld(g, cam); g.save(); g.globalAlpha = A0 * clamp(h); g.shadowColor = `rgba(${rgb},1)`; g.shadowBlur = 30;
    g.strokeStyle = `rgba(${rgb},1)`; g.lineWidth = 8 * px; g.beginPath(); g.arc(C[0], C[1], r + 10 * px, 0, 7); g.stroke(); g.restore();
  }
  // bán kính tới tiếp điểm
  const rI = A0 * clamp(F.rIM) * F.wheels, rJ = A0 * clamp(F.rJN) * F.wheels;
  if (rI > .003) {
    seg(g, cam, P.I, P.M, COL.I, 3.5, rI);
    if (P.onAB) rightMark(g, cam, P.M, [-U[0], -U[1]], N1, COL.I, rI); else if (P.p1 < 0) rightMark(g, cam, P.M, [-V[0], -V[1]], N2, COL.I, rI);
  }
  if (rJ > .003) { seg(g, cam, P.J, P.N, COL.J, 3.5, rJ); if (P.onAC) rightMark(g, cam, P.N, [-V[0], -V[1]], N2, COL.J, rJ); }
  if (F.r100 > 0) { const m = [(P.I[0] + P.M[0]) / 2, (P.I[1] + P.M[1]) / 2]; pill(g, '100', ...add(S(cam, m), [-42, -8]), { a: A0 * F.r100, size: 30, border: COL.I, color: '#bae6fd' }); }
  // --- IJ: đường kéo dài, đoạn thẳng, cái thang
  if (F.ijLine > 0) seg(g, cam, add(P.I, P.e, -2200), add(P.J, P.e, 2200), 'rgba(255,255,255,.95)', 4, A0 * clamp(F.ijLine), null, 'rgba(125,211,252,.9)');
  if (F.ijSeg > 0) seg(g, cam, P.I, P.J, '#f8fafc', 7, A0 * F.ijSeg, null, 'rgba(125,211,252,.8)');
  ladder(g, cam, P, A0 * F.ladder);
  // --- đoạn d, h, d(A,Δ)
  const F2 = add(KP, P.e, -dot2(KP, P.e));         // chân đường vuông góc từ A xuống Δ
  const H1 = add(P.I, P.e, dot2([KP[0] - P.I[0], KP[1] - P.I[1]], P.e));   // chân đường cao từ K
  if (F.dad > 0) {
    const a = A0 * clamp(F.dad), o = add([0, 0], P.e, -58 / k), o2 = add(F2, P.e, -58 / k);
    seg(g, cam, o, o2, COL.D, 4, a);
    seg(g, cam, add(o, P.e, -12 / k), add(o, P.e, 12 / k), COL.D, 4, a); seg(g, cam, add(o2, P.e, -12 / k), add(o2, P.e, 12 / k), COL.D, 4, a);
    lbl(g, cam, [(o[0] + o2[0]) / 2, (o[1] + o2[1]) / 2], '$d(A,\\Delta)$', -88, 0, COL.D, a, 34);
  }
  if (F.split > 0) {
    const a = A0 * clamp(F.split);
    seg(g, cam, [0, 0], P.foot, COL.d, 7, a, null, 'rgba(248,113,113,.8)');
    seg(g, cam, P.foot, F2, COL.h, 7, a, null, 'rgba(74,222,128,.7)');
    rightMark(g, cam, F2, P.e, [-P.f[0], -P.f[1]], COL.h, a, 14);
    lbl(g, cam, [P.foot[0] / 2, P.foot[1] / 2], '$d$', 30, 0, COL.d, a, 40);
    lbl(g, cam, [(P.foot[0] + F2[0]) / 2, (P.foot[1] + F2[1]) / 2], '$h$', 30, 0, COL.h, a, 40);
  }
  if (F.hK > 0) {
    const a = A0 * clamp(F.hK);
    seg(g, cam, KP, H1, COL.h, 4.5, a, [10, 8]);
    rightMark(g, cam, H1, [-P.e[0], -P.e[1]], P.f, COL.h, a, 14);
    lbl(g, cam, [(KP[0] + H1[0]) / 2, (KP[1] + H1[1]) / 2], '$h$', 28, 0, COL.h, a, 40);
  }
  if (F.dPerp > 0 && P.clear > 0) {
    const a = A0 * F.dPerp;
    setWorld(g, cam); g.save(); g.globalAlpha = a; g.setLineDash([10 * px, 8 * px]); g.strokeStyle = COL.d; g.lineWidth = 4.5 * px;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(P.foot[0], P.foot[1]); g.stroke(); g.restore();
    rightMark(g, cam, P.foot, P.e, [-P.f[0], -P.f[1]], COL.d, a);
  }
  // --- góc
  const sK = S(cam, KP);
  if (F.phiA > 0) {
    const a = A0 * clamp(F.phiA);
    arc(g, cam, [0, 0], Math.atan2(V[1], V[0]), Math.atan2(U[1], U[0]), 40, COL.gold, 3.5, a, 'rgba(251,208,105,.16)');
    lbl(g, cam, [0, 0], '$\\varphi$', 0, 66, COL.gold, a, 38);
  }
  if (F.half > 0) {
    const a = A0 * clamp(F.half);
    arc(g, cam, [0, 0], -Math.PI / 2, Math.atan2(V[1], V[0]), 84, '#fde68a', 3, a);
    arc(g, cam, [0, 0], Math.atan2(U[1], U[0]), -Math.PI / 2, 92, '#fde68a', 3, a);
    lbl(g, cam, [0, 0], '$\\frac{\\varphi}{2}$', 62, 112, '#fde68a', a, 34);
    lbl(g, cam, [0, 0], '$\\frac{\\varphi}{2}$', -62, 112, '#fde68a', a, 34);
  }
  if (F.betaA > 0) {
    const a = A0 * clamp(F.betaA);
    arc(g, cam, [0, 0], Math.PI, Math.PI + BETA, 128, COL.th, 3.5, a, 'rgba(244,114,182,.14)');
    lbl(g, cam, [0, 0], '$\\beta$', -158, 24, COL.th, a, 38);
  }
  if (F.slope > 0) {
    const a = A0 * clamp(F.slope), T1 = [-750, -250], T2 = [-450, -250], T3 = [-450, -150];
    seg(g, cam, T1, T2, '#fde68a', 3.5, a); seg(g, cam, T2, T3, '#fde68a', 3.5, a);
    rightMark(g, cam, T2, [-1, 0], [0, 1], '#fde68a', a, 12);
    arc(g, cam, T1, 0, BETA, 58, COL.th, 3, a);
    lbl(g, cam, [-600, -250], '3', 0, 30, '#fde68a', a, 34);
    lbl(g, cam, [-450, -200], '1', 26, 0, '#fde68a', a, 34);
  }
  if (F.angK > 0) { const a = A0 * clamp(F.angK); arc(g, cam, KP, Math.atan2(U[1], U[0]), Math.atan2(V[1], V[0]), 46, COL.gold, 3.5, a, 'rgba(251,208,105,.18)'); lbl(g, cam, KP, '$\\varphi$', 0, 64, COL.gold, a, 32); }
  if (F.angI > 0) { const a = A0 * clamp(F.angI); arc(g, cam, P.I, P.th, BETA, 96, COL.I, 3.5, a, 'rgba(56,189,248,.16)'); lbl(g, cam, P.I, '$\\beta-\\theta$', 150, -62, COL.I, a, 32); }
  if (F.angJ > 0) { const a = A0 * clamp(F.angJ); arc(g, cam, P.J, Math.PI - BETA, Math.PI + P.th, 70, COL.J, 3.5, a, 'rgba(251,191,36,.16)'); lbl(g, cam, P.J, '$\\beta+\\theta$', -56, 62, COL.J, a, 32); }
  if (F.theta > 0) {
    const a = A0 * clamp(F.theta);
    seg(g, cam, P.I, add(P.I, [1, 0], 260 / k), 'rgba(244,114,182,.9)', 3, a, [10, 8]);
    arc(g, cam, P.I, 0, P.th, 190, COL.th, 3.5, a);
    const m = P.th / 2;
    lbl(g, cam, P.I, '$\\theta$', 222 * Math.cos(m) + 16, -222 * Math.sin(m) + 4, COL.th, a, 38);
  }
  // --- M, N trên hai cạnh (điều kiện)
  if (F.MN > 0) {
    const a = A0 * clamp(F.MN);
    if (P.onAB) seg(g, cam, [0, 0], P.M, COL.I, 10, a * .85, null, 'rgba(56,189,248,.9)');
    if (P.onAC) seg(g, cam, [0, 0], P.N, COL.J, 10, a * .85, null, 'rgba(251,191,36,.9)');
    dot(g, cam, P.M, COL.I, 9, a); dot(g, cam, P.N, COL.J, 9, a);
  }
  // --- điểm + tên điểm
  const la = A0 * F.lblABC;
  const sA = S(cam, [0, 0]);
  if (la > .003) {
    dot(g, cam, [0, 0], '#f87171', 8, A0);
    lbl(g, cam, [0, 0], 'A', -40, 30, '#fca5a5', la, 40);
    lbl(g, cam, PB, 'B', 28, 38, '#cbd5e1', la, 40); lbl(g, cam, PC, 'C', -28, 38, '#cbd5e1', la, 40);
  }
  if (F.K > 0) {
    const a = A0 * F.K;
    if (F.Kglow > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a * clamp(F.Kglow); g.strokeStyle = '#f8fafc'; g.shadowColor = '#fff'; g.shadowBlur = 24; g.lineWidth = 4; g.beginPath(); g.arc(sK[0], sK[1], 26 + 8 * Math.sin(t * 8), 0, 7); g.stroke(); g.restore(); }
    dot(g, cam, KP, '#a78bfa', 9, a); lbl(g, cam, KP, 'K', 0, -38, '#f8fafc', a, 40);
  }
  const wl = A0 * Math.max(F.wheels, F.ijSeg, F.ladder);
  if (F.lblI > 0 && wl > .003) { dot(g, cam, P.I, CYAN, 8, wl * F.lblI); lbl(g, cam, P.I, 'I', -30, -34, '#7dd3fc', wl * F.lblI, 42); }
  if (F.lblJ > 0 && wl > .003) { dot(g, cam, P.J, AMBER, 8, wl * F.lblJ); lbl(g, cam, P.J, 'J', 32, -34, '#fcd34d', wl * F.lblJ, 42); }
  const mA = A0 * Math.max(clamp(F.rIM) * F.wheels, clamp(F.MN)), nA = A0 * Math.max(clamp(F.rJN) * F.wheels, clamp(F.MN));
  if (mA > .003 && dst(P.M, [0, 0]) > 30) lbl(g, cam, P.M, 'M', 10, 40, '#7dd3fc', mA, 36);
  if (nA > .003 && dst(P.N, [0, 0]) > 30) lbl(g, cam, P.N, 'N', -6, 42, '#fcd34d', nA, 36);
  if (F.lblIJ700 > 0) { const mid = S(cam, [(P.I[0] + P.J[0]) / 2, (P.I[1] + P.J[1]) / 2]); pill(g, 'IJ = 700', mid[0], mid[1] - 52, { a: A0 * F.lblIJ700, size: 32, border: '#e2e8f0', color: '#fff' }); }
  // --- nhãn đo d
  if (F.dPill && F.dPill.a > .003) {
    const m = S(cam, [P.foot[0] / 2, P.foot[1] / 2]);
    const q = F.dPill.t0 ? popA(t, F.dPill.t0) : { a: 1, sc: 1 };
    const pxx = sA[0] + (F.dPill.dx ?? 210), pyy = sA[1] + (F.dPill.dy ?? 150);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = A0 * F.dPill.a; g.strokeStyle = 'rgba(248,113,113,.75)'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(m[0] + 6, m[1]); g.lineTo(pxx - 90, pyy - 18); g.stroke(); g.restore();
    pill(g, F.dPill.s, pxx, pyy, { a: A0 * F.dPill.a * q.a, sc: q.sc, size: 40, w: 800, border: '#f87171', color: F.dPill.hot ? '#fecaca' : '#fff', bg: 'rgba(40,6,10,.92)', glow: F.dPill.hot ? 'rgba(248,113,113,.6)' : null });
  }
}

/* =========================== NHÃN TRÊN HÌNH THEO CẢNH =========================== */
function figurePills(g, t, F) {
  const cam = F.cam, A0 = F.A;
  if (A0 <= .003) return;
  let q;
  // đề bài
  const end1 = c2.go;
  q = popA(t, c1.ab); { const p = S(cam, [PB[0] * .74, PB[1] * .74]); pill(g, 'AB = AC = 1000', p[0] + 16, p[1] + 50, { a: A0 * q.a * vis(t, c1.ab, c1.ask), sc: q.sc, rot: Math.atan2(-1, 3), border: '#93c5fd', color: '#dbeafe', size: 30 }); }
  q = popA(t, c1.phi); { const p = S(cam, [0, 0]); pill(g, 'tan φ = −3/4', p[0] + 215, p[1] + 140, { a: A0 * q.a * vis(t, c1.phi, c1.ask), sc: q.sc, border: '#fbbf24', color: '#fde68a', size: 32 }); }
  q = popA(t, c1.i); { const p = S(cam, F.P.I); pill(g, 'r = 100', p[0], p[1] - R1 * cam.k - 46, { a: A0 * q.a * vis(t, c1.i, end1), sc: q.sc, border: '#38bdf8', color: '#bae6fd', size: 32 }); }
  q = popA(t, c1.j); { const p = S(cam, F.P.J); pill(g, 'r = 180', p[0], p[1] - R2 * cam.k - 46, { a: A0 * q.a * vis(t, c1.j, end1), sc: q.sc, border: '#fbbf24', color: '#fde68a', size: 32 }); }
  q = popA(t, c1.ij); { const P = F.P, mid = S(cam, [(P.I[0] + P.J[0]) / 2, (P.I[1] + P.J[1]) / 2]); pill(g, 'IJ = 700', mid[0] + 40, mid[1] - 64, { a: A0 * q.a * vis(t, c1.ij, end1), sc: q.sc, border: '#e2e8f0', color: '#fff', size: 32 }); }
  q = popA(t, c1.out + .3); { const p = S(cam, [0, -175]); pill(g, 'bên trong △ABC', p[0], p[1], { a: A0 * q.a * vis(t, c1.out + .3, c1.ask), sc: q.sc, border: '#f87171', color: '#fecaca', size: 28, bg: 'rgba(40,6,10,.85)' }); }
  // hệ trục: phương trình hai sườn
  q = popA(t, c3.eqs); { const p = S(cam, [PB[0] * .8, PB[1] * .8]); pill(g, 'AB: x − 3y = 0', p[0] - 14, p[1] - 46, { a: A0 * q.a * vis(t, c3.eqs, c4.s), sc: q.sc, rot: Math.atan2(-1, 3), border: '#38bdf8', color: '#bae6fd', size: 30 }); }
  q = popA(t, c3.eqs2); { const p = S(cam, [PC[0] * .8, PC[1] * .8]); pill(g, 'AC: x + 3y = 0', p[0] + 14, p[1] - 46, { a: A0 * q.a * vis(t, c3.eqs2, c4.s), sc: q.sc, rot: Math.atan2(1, 3), border: '#fbbf24', color: '#fde68a', size: 30 }); }
  // toạ độ K
  q = popA(t, c4.kco); { const p = S(cam, KP); pill(g, 'K(40√10 ; 140√10/3)', p[0] + 10, p[1] - 96, { a: A0 * q.a * vis(t, c4.kco, c5.s + .5), sc: q.sc, border: '#a78bfa', color: '#ede9fe', size: 30 }); }
  // thang: θ đang chạy
  if (t > c5.one && t < c5.one + 4.6) { pill(g, 'θ = ' + fmt(F.P.th / DEG, 1) + '°', W / 2, 905, { a: A0 * vis(t, c5.one, c5.one + 4.6, .3, .4), size: 34, border: COL.th, color: '#fbcfe8', font: FONT }); }
  // điều kiện: M ≡ A, N ≡ A
  q = popA(t, c7.lo + 1.5); { const p = S(cam, [0, 0]); pill(g, 'M ≡ A', p[0] - 120, p[1] + 70, { a: A0 * q.a * vis(t, c7.lo + 1.5, c7.hi + .2), sc: q.sc, border: COL.I, color: '#bae6fd', size: 32 }); }
  q = popA(t, c7.hi + 1.8); { const p = S(cam, [0, 0]); pill(g, 'N ≡ A', p[0] + 120, p[1] + 70, { a: A0 * q.a * vis(t, c7.hi + 1.8, c7.hi + 3.4), sc: q.sc, border: COL.J, color: '#fde68a', size: 32 }); }
}
// âm thanh cho nhãn bật lên
[c1.ab, c1.phi, c1.i, c1.j, c1.ij, c1.out + .3, c1.ask, c3.eqs, c3.eqs2, c4.kco, c7.lo + 1.5, c7.hi + 1.8].forEach((t, i) => ev(t, 'pop', { n: i % 5 }));
[c1.abc, c3.axes, c4.k, c5.angK, c5.angI, c5.angJ, c6.delta, c6.split].forEach(t => ev(t, 'shimmer'));

/* =========================== TIÊU ĐỀ, THẺ, CHÚ THÍCH =========================== */
const TITLES = [
  [c1.title, BADGE0 + .35, ['Câu 10 · Toán thực tế', 'Máy cày vượt đỉnh dốc']],
  [SC.thu_nghiem.t0 + .2, SC.he_truc.t0 + .25, ['Thử nghiệm: đo khoảng cách d']],
  [SC.he_truc.t0 + .2, SC.tam_banh.t0 + .25, ['Bước 1 · Đặt hệ trục']],
  [SC.tam_banh.t0 + .2, SC.thang.t0 + .25, ['Bước 2 · Tâm bánh xe', 'chạy trên đường thẳng']],
  [SC.thang.t0 + .2, SC.khoang_cach.t0 + .25, ['Bước 3 · Cái thang trượt']],
  [SC.khoang_cach.t0 + .2, SC.dieu_kien.t0 + .25, ['Bước 4 · Công thức khoảng cách']],
  [SC.dieu_kien.t0 + .2, SC.casio.t0 + .25, ['Miền giá trị của θ']],
  [SC.casio.t0 + .2, SC.vi_sao.t0 + .25, ['Bước 5 · Tìm giá trị nhỏ nhất']],
  [SC.vi_sao.t0 + .2, SC.y_nghia.t0 + .25, ['Vì sao không phải', 'lúc nằm ngang?']],
  [SC.y_nghia.t0 + .3, OUT0 + .45, ['Ý nghĩa thực tế']],
];
TITLES.forEach(([t0]) => ev(t0, 'whoosh'));
function drawTitles(g, t) {
  for (const [t0, t1, lines] of TITLES) {
    if (t < t0 - .01 || t > t1) continue;
    const a = clamp((t - t0) / .35) * clamp((t1 - t) / .3);
    drawTitle(g, lines, a, prog(t, t0 + .1, t0 + .7), (1 - eOut(clamp((t - t0) / .4))) * -14);
  }
}
const CARDS = [
  { t0: c1.abc - .25, t1: c2.go + .1, top: 958, lines: [
    { t: c1.abc, s: '$\\triangle ABC$ cân tại $A$,  $AB = AC = 1000$' },
    { t: c1.phi, s: 'Góc ở đỉnh $\\varphi$:  $\\tan\\varphi = -\\tfrac{3}{4}$' },
    { t: c1.i, s: 'Bánh trước: tâm $\\color{#0b6aa2}{I}$, $r = 100$, tiếp xúc $AB$ tại $\\color{#0b6aa2}{M}$', size: 33, ms: 38 },
    { t: c1.j, s: 'Bánh sau: tâm $\\color{#b45309}{J}$, $r = 180$, tiếp xúc $AC$ tại $\\color{#b45309}{N}$', size: 33, ms: 38 },
    { t: c1.ij, s: '$IJ = 700$, hai bánh nằm ngoài tam giác' },
    { t: c1.ask, s: '[[Hỏi:]]  $d\\left(A,\\, IJ\\right)$ nhỏ nhất $= \\ ?$', ms: 44 },
  ] },
  { t0: c3.cos - .3, t1: c4.s + .1, top: 948, lines: [
    { t: c3.cos, s: '$\\varphi$ tù, $\\tan\\varphi = -\\tfrac34 \\;\\Rightarrow\\; \\cos\\varphi = -\\tfrac45$' },
    { t: c3.half, s: '$\\tan^2\\dfrac{\\varphi}{2} = \\dfrac{1-\\cos\\varphi}{1+\\cos\\varphi} = \\dfrac{1+\\frac45}{1-\\frac45} = 9$', ms: 40 },
    { t: c3.tan3, s: '$\\Rightarrow\\ \\tan\\tfrac{\\varphi}{2} = 3$   (vì $\\tfrac{\\varphi}{2}$ nhọn)' },
    { t: c3.beta, s: '$\\beta = 90^\\circ - \\tfrac{\\varphi}{2} \\;\\Rightarrow\\; \\color{#be185d}{\\tan\\beta = \\tfrac{1}{3}}$' },
    { items: [{ t: c3.eqs, s: '$\\color{#0b6aa2}{AB:\\ x - 3y = 0}$' }, { t: c3.eqs2, s: '$\\color{#b45309}{AC:\\ x + 3y = 0}$' }], gap: 70 },
  ] },
  { t0: c4.l1 + 4.0, t1: c5.s + .1, top: 975, lines: [
    { t: c4.l1 + 4.2, s: '$\\color{#0b6aa2}{d(I, AB) = 100} \\;\\Rightarrow\\; I \\in \\color{#0b6aa2}{\\ell_1}:\\ x - 3y + 100\\sqrt{10} = 0$', ms: 38 },
    { t: c4.l2 + 4.6, s: '$\\color{#b45309}{d(J, AC) = 180} \\;\\Rightarrow\\; J \\in \\color{#b45309}{\\ell_2}:\\ x + 3y - 180\\sqrt{10} = 0$', ms: 38 },
    { t: c4.kco, s: '$\\ell_1 \\cap \\ell_2 = K\\left(40\\sqrt{10};\\ \\dfrac{140\\sqrt{10}}{3}\\right)$', ms: 44 },
  ] },
  { t0: c5.angK - .3, t1: c6.s + .1, top: 958, lines: [
    { items: [{ t: c5.angK, s: '$\\widehat{K} = \\varphi$' }, { t: c5.angI, s: '$\\color{#0b6aa2}{\\widehat{I} = \\beta - \\theta}$' }, { t: c5.angJ, s: '$\\color{#b45309}{\\widehat{J} = \\beta + \\theta}$' }], gap: 54 },
    { t: c5.sine, s: '$\\dfrac{KI}{\\sin\\widehat{J}} = \\dfrac{KJ}{\\sin\\widehat{I}} = \\dfrac{IJ}{\\sin\\varphi} = \\dfrac{700}{\\,3/5\\,} = \\dfrac{3500}{3}$', ms: 40 },
    { t: c5.ki, s: '$\\color{#0b6aa2}{KI = \\dfrac{3500}{3}\\sin(\\beta + \\theta)}$' },
    { t: c5.kj, s: '$\\color{#b45309}{KJ = \\dfrac{3500}{3}\\sin(\\beta - \\theta)}$' },
  ] },
  { t0: c6.split - .25, t1: c6.final + .15, top: 958, lines: [
    { t: c6.split, s: '$\\color{#c0262d}{d} = d(A, \\Delta) - \\color{#15803d}{h}$', ms: 46 },
    { t: c6.dad, s: '$d(A,\\Delta) = \\dfrac{140\\sqrt{10}}{3}\\cos\\theta - 40\\sqrt{10}\\sin\\theta$', ms: 40 },
    { t: c6.h, s: '$\\color{#15803d}{h} = KI\\cdot\\sin\\widehat{I} = \\tfrac{3500}{3}\\sin(\\beta+\\theta)\\sin(\\beta-\\theta)$', ms: 38 },
    { t: c6.h + 2.6, s: '$= \\tfrac{3500}{3}\\left(\\sin^2\\beta - \\sin^2\\theta\\right) = \\dfrac{350}{3} - \\dfrac{3500}{3}\\sin^2\\theta$', ms: 38 },
  ] },
  { t0: c6.final - .05, t1: SC.khoang_cach.t1 + .1, top: 1010, noBand: true, padY: 44, lines: [
    { t: c6.final + .05, s: '$\\boxed{\\;\\begin{aligned} \\color{#c0262d}{d(\\theta)} &= \\tfrac{140\\sqrt{10}}{3}\\cos\\theta - 40\\sqrt{10}\\sin\\theta \\\\ &\\quad + \\tfrac{3500}{3}\\sin^2\\theta - \\tfrac{350}{3} \\end{aligned}\\;}$', ms: 46 },
    { t: c6.final + 1.4, s: 'Đúng với mọi vị trí của xe trong miền xét', size: 28, color: '#475569', w: 500, gap: 16 },
  ] },
  { t0: c7.cond - .2, t1: SC.dieu_kien.t1 + .1, top: 985, lines: [
    { t: c7.cond + .3, s: '$M \\in AB:\\ \\ \\color{#0b6aa2}{AM = KI - \\tfrac{500}{3} \\ge 0}$' },
    { t: c7.cond + 1.7, s: '$N \\in AC:\\ \\ \\color{#b45309}{AN = KJ + \\tfrac{220}{3} \\ge 0}$' },
    { t: c7.lo, s: '$\\Rightarrow\\ -10{,}22^\\circ \\le \\theta \\le 22{,}04^\\circ$', ms: 46 },
  ] },
];
CARDS.forEach(C => C.lines.forEach(l => (l.items || [l]).forEach(it => ev(it.t, 'tick'))));
const CAPS = [
  [c2.go, c2.guess, 'Đo $d$ = khoảng cách từ [[A]] đến đường thẳng [[IJ]]'],
  [c2.guess, c2.math, 'Nằm ngang là sát đỉnh nhất?'],
  [c2.math, SC.thu_nghiem.t1, 'Muốn chính xác ⇒ [[dùng Toán!]]'],
  [c3.axes, c3.cos, 'Gốc toạ độ tại [[A]], [[Oy]] là trục đối xứng'],
  [c3.cos, c3.half, 'Góc $\\varphi$ tù ⇒ $\\cos\\varphi < 0$'],
  [c3.half, c3.beta, 'Công thức nửa góc'],
  [c3.beta, c3.eqs, 'Sườn dốc nghiêng góc $\\beta$ so với phương ngang'],
  [c3.eqs, SC.he_truc.t1, 'Phương trình hai sườn dốc'],
  [c4.i100, c4.l1, 'Bánh luôn tiếp xúc $AB$ ⇒ [[IM = 100]]'],
  [c4.l1, c4.l2, '$I$ chạy trên đường thẳng $\\ell_1 \\parallel AB$'],
  [c4.l2, c4.k, '$J$ chạy trên đường thẳng $\\ell_2 \\parallel AC$'],
  [c4.k, SC.tam_banh.t1, '$\\ell_1$ cắt $\\ell_2$ tại điểm [[K cố định]]'],
  [c5.ladder, c5.theta, 'Đoạn $IJ = 700$ trượt trên $\\ell_1,\\ \\ell_2$: [[cái thang!]]'],
  [c5.theta, c5.sine, '$\\theta$ = góc nghiêng của $IJ$ so với phương ngang'],
  [c5.sine, c5.one, 'Định lí sin trong tam giác $KIJ$'],
  [c5.one, SC.thang.t1, 'Biết $\\theta$ ⇒ [[biết hết vị trí chiếc xe]]'],
  [c6.delta, c6.split, '$\\Delta$ đi qua $K$, song song với $IJ$'],
  [c6.split, c6.h, '[[d]] = khoảng cách tới $\\Delta$ trừ chiều cao [[h]]'],
  [c6.h, c6.final, '$h$ = chiều cao của tam giác $KIJ$'],
  [c6.final, SC.khoang_cach.t1, '$d$ chỉ còn là hàm của [[một biến θ]]'],
  [c7.lo, c7.hi, 'Bánh trước ở đỉnh: $\\theta \\approx -10{,}2^\\circ$'],
  [c7.hi, SC.dieu_kien.t1, 'Bánh sau ở đỉnh: $\\theta \\approx 22{,}0^\\circ$'],
  [c8.table, c8.range1, 'Chế độ [[Bảng]] (TABLE), đơn vị góc: [[Độ]]'],
  [c8.range1, c8.refine, 'Lần 1: X từ 0 đến 10, bước 1'],
  [c8.refine, c8.res, 'Lần 2: X từ 2 đến 4, bước 0,1'],
  [c8.res, c8.ans, '$d_{\\min} \\approx 27{,}25$ tại $\\theta \\approx 3{,}3^\\circ$'],
  [c8.ans, SC.casio.t1, 'Làm tròn đến hàng đơn vị: [[27]]'],
  [c9.flat, c9.tilt, 'Nằm ngang: [[h lớn nhất]]'],
  [c9.tilt, c9.bal, 'Nghiêng thêm: $d(A,\\Delta)$ giảm [[nhanh hơn]] $h$'],
  [c9.bal, SC.vi_sao.t1, 'Cân bằng tại $\\theta \\approx 3{,}3^\\circ$ ⇒ [[d nhỏ nhất]]'],
  [c10.real, c10.q, 'Gầm cách $IJ$ [[dưới 27]] ⇒ qua đỉnh an toàn'],
];
function drawCaptions(g, t) {
  for (const [t0, t1, s] of CAPS) {
    if (t < t0 - .05 || t > t1 + .3) { mlayout(g, s.split('\n')[0], { size: 40, ms: 44, color: '#f1f5f9', mc: '#ffffff' }); continue; }
    const a = clamp((t - t0) / .3) * clamp((t1 + .15 - t) / .25);
    drawCaption(g, s, a, t0, t);
  }
}

/* =========================== THỬ NGHIỆM: bảng đo =========================== */
function drawMeasure(g, t) {
  const a = vis(t, c2.go + .3, SC.thu_nghiem.t1 + .2, .4, .4);
  if (a <= .003) return;
  const x = 90, y = 980, w = 900, rowH = 84;
  const rows = [
    [c2.m1, '1', 'Bánh trước ở đỉnh', '87,75', '#e2e8f0'],
    [c2.m2, '2', 'Thân xe nằm ngang', '30,91', '#e2e8f0'],
    [c2.m3, '3', 'Bánh sau ở đỉnh', '136,93', '#e2e8f0'],
    [c2.more + 1.6, '?', 'Một vị trí khác…', '< 30,91 ?!', '#fca5a5'],
  ];
  const nShown = rows.filter(r => t >= r[0] - .05).length;
  const h = 96 + Math.max(1, nShown) * rowH + 20;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30;
  g.fillStyle = 'rgba(9,14,32,.92)'; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); g.shadowBlur = 0;
  g.strokeStyle = 'rgba(148,163,184,.35)'; g.lineWidth = 2; g.stroke();
  g.font = `800 30px ${FONT}`; g.fillStyle = '#93c5fd'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText('BẢNG ĐO THỬ', x + 34, y + 50);
  g.textAlign = 'right'; g.fillStyle = '#fca5a5'; g.fillText('d', x + w - 40, y + 50);
  g.fillStyle = 'rgba(148,163,184,.3)'; g.fillRect(x + 28, y + 86, w - 56, 2);
  g.restore();
  rows.forEach(([t0, n, label, val, col], i) => {
    const ra = a * clamp((t - t0) / .3); if (ra <= .003) return;
    const cy = y + 96 + i * rowH + rowH / 2, dx = (1 - eOut(clamp((t - t0) / .35))) * 40;
    const hot = i === 1 && t >= c2.guess;
    if (hot) {
      const hp = clamp((t - c2.guess) / .3);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = ra * hp;
      g.strokeStyle = t >= c2.sai ? '#f87171' : '#fbd069'; g.lineWidth = 4; g.shadowColor = g.strokeStyle; g.shadowBlur = 16;
      g.beginPath(); g.roundRect(x + 18, cy - rowH / 2 + 6, w - 36, rowH - 12, 16); g.stroke(); g.restore();
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = ra;
    g.fillStyle = i === 3 ? 'rgba(248,113,113,.2)' : 'rgba(56,189,248,.16)'; g.beginPath(); g.arc(x + 62 + dx, cy, 26, 0, 7); g.fill();
    g.strokeStyle = i === 3 ? '#f87171' : '#38bdf8'; g.lineWidth = 3; g.stroke();
    g.font = `800 30px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 62 + dx, cy + 1);
    g.font = `600 36px ${FONT}`; g.textAlign = 'left'; g.fillStyle = col; g.fillText(label, x + 112 + dx, cy + 1);
    g.font = `800 40px ${FONT}`; g.textAlign = 'right'; g.fillStyle = i === 3 ? '#fca5a5' : '#ffffff';
    g.fillText(val, x + w - 40 + dx, cy + 1);
    g.restore();
    if (hot && t >= c2.guess && t < c2.sai) text(g, 'nhỏ nhất?', x + w - 250, cy - 1, { size: 30, w: 800, color: '#fbd069', a: ra * clamp((t - c2.guess) / .3) });
    if (hot && t >= c2.sai) {   // gạch bỏ
      const sp = eOut(prog(t, c2.sai + .05, c2.sai + .35));
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = ra; g.strokeStyle = '#ef4444'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + 100, cy); g.lineTo(x + 100 + (w - 140) * sp, cy); g.stroke(); g.restore();
    }
  });
  stamp(g, 'SAI RỒI!', W / 2, 520, t, c2.sai, c2.math + .2, { size: 150, rot: -.08 });
}
[c2.m1, c2.m2, c2.m3].forEach(t => ev(t, 'ding'));
ev(c2.guess, 'hmm'); ev(c2.sai, 'buzz'); ev(c2.more + .05, 'riser', { d: 1.6 }); ev(c2.math, 'whoosh');
ev(c2.go + .05, 'drive', { d: 1.2 }); ev(c2.go + 1.45, 'drive', { d: c2.m1 - c2.go - 1.45 });
ev(c2.m1 + 1.45, 'drive', { d: c2.m2 - c2.m1 - 1.45 }); ev(c2.m2 + 1.45, 'drive', { d: c2.m3 - c2.m2 - 1.45 });
ev(c4.l1 + 2.1, 'sweep', { d: 3.4 }); ev(c4.l2 + .2, 'sweep', { d: 3.4 });
ev(c5.ladder + .1, 'slide', { d: 1.3 }); ev(c5.ladder + 1.5, 'slide', { d: 1.4 });

/* =========================== MIỀN GIÁ TRỊ: trục số θ =========================== */
function drawThetaLine(g, t, F) {
  const a = vis(t, c7.lo - .2, SC.dieu_kien.t1 + .1, .4, .3);
  if (a <= .003) return;
  const y = 1415, X = th => 150 + (th + 15) * 20;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.strokeStyle = '#94a3b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-15), y); g.lineTo(X(25), y); g.stroke();
  g.font = `600 26px ${FONT}`; g.fillStyle = '#cbd5e1'; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const v of [-10, 0, 10, 20]) { g.fillRect(X(v) - 1.5, y - 10, 3, 20); g.fillText((v < 0 ? '−' : '') + Math.abs(v) + '°', X(v), y + 16); }
  const lo = TH_LO / DEG, hi = TH_HI / DEG;
  const r = eOut(prog(t, c7.hi, c7.hi + 1.6));
  const xr = lerp(X(lo) + 2, X(hi), r);
  g.strokeStyle = COL.gold; g.lineWidth = 9; g.lineCap = 'round'; g.shadowColor = 'rgba(251,208,105,.8)'; g.shadowBlur = 12;
  g.beginPath(); g.moveTo(X(lo), y); g.lineTo(xr, y); g.stroke(); g.shadowBlur = 0;
  for (const [xx, show] of [[X(lo), 1], [X(hi), r > .98 ? 1 : 0]]) if (show) { g.fillStyle = COL.gold; g.beginPath(); g.arc(xx, y, 10, 0, 7); g.fill(); }
  const th = F.P.th / DEG, xm = X(clamp(th, -15, 25));
  g.fillStyle = COL.th; g.beginPath(); g.moveTo(xm, y - 16); g.lineTo(xm - 13, y - 38); g.lineTo(xm + 13, y - 38); g.closePath(); g.fill();
  g.restore();
}

/* =========================== CASIO: đồ thị + bảng =========================== */
const GX = th => 150 + (th + 12) * (800 / 36), GY = d => 850 - d * 3.6;
function drawGraph(g, t) {
  const a = vis(t, c8.graph - .3, SC.casio.t1 + .1, .45, .3);
  if (a <= .003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.fillStyle = 'rgba(9,14,32,.82)'; g.beginPath(); g.roundRect(90, 290, 900, 610, 26); g.fill();
  g.strokeStyle = 'rgba(148,163,184,.3)'; g.lineWidth = 2; g.stroke();
  // vùng 0°–10°
  const za = vis(t, c8.graph + 2.4, c8.res, .5, .5);
  if (za > 0) {
    g.fillStyle = `rgba(251,208,105,${.07 * za})`; g.fillRect(GX(0), 330, GX(10) - GX(0), 520);
    g.setLineDash([8, 8]); g.strokeStyle = `rgba(251,208,105,${.8 * za})`; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(GX(0), 330); g.lineTo(GX(0), 850); g.moveTo(GX(10), 330); g.lineTo(GX(10), 850); g.stroke(); g.setLineDash([]);
    g.font = `700 28px ${FONT}`; g.fillStyle = `rgba(253,230,138,${za})`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0° → 10°', GX(5), GY(0) - 24);
  }
  g.strokeStyle = 'rgba(148,163,184,.18)'; g.lineWidth = 1.5;
  for (const v of [-10, 0, 10, 20]) { g.beginPath(); g.moveTo(GX(v), 330); g.lineTo(GX(v), 850); g.stroke(); }
  for (const v of [50, 100, 150]) { g.beginPath(); g.moveTo(GX(-12), GY(v)); g.lineTo(GX(24), GY(v)); g.stroke(); }
  g.strokeStyle = '#cbd5e1'; g.lineWidth = 3; g.beginPath(); g.moveTo(GX(-12), GY(0)); g.lineTo(GX(24), GY(0)); g.moveTo(GX(0), GY(0)); g.lineTo(GX(0), 318); g.stroke();
  g.font = `600 24px ${FONT}`; g.fillStyle = '#94a3b8'; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const v of [-10, 10, 20]) g.fillText((v < 0 ? '−' : '') + Math.abs(v) + '°', GX(v), GY(0) + 10);
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const v of [50, 100, 150]) g.fillText(v, GX(0) - 10, GY(v));
  g.restore();
  mtext(g, '$\\theta$', GX(24) - 14, GY(0) - 26, { size: 34, color: COL.th, mc: COL.th, a });
  mtext(g, '$d(\\theta)$', GX(0) + 62, 338, { size: 32, color: COL.d, mc: COL.d, a });
  // đường cong vẽ dần
  const lo = TH_LO / DEG, hi = TH_HI / DEG, pr = ease(prog(t, c8.graph, c8.graph + 2.2));
  const thE = lerp(lo, hi, pr);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.strokeStyle = COL.d; g.lineWidth = 6; g.lineJoin = 'round'; g.shadowColor = 'rgba(248,113,113,.7)'; g.shadowBlur = 14;
  g.beginPath();
  for (let th = lo; th <= thE + 1e-9; th += .1) { const x = GX(th), y = GY(dTh(th * DEG)); th === lo ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.lineTo(GX(thE), GY(dTh(thE * DEG))); g.stroke(); g.shadowBlur = 0;
  if (pr > 0 && pr < 1) { g.fillStyle = '#fff'; g.beginPath(); g.arc(GX(thE), GY(dTh(thE * DEG)), 9, 0, 7); g.fill(); }
  g.fillStyle = COL.d; for (const th of [lo, hi]) if (pr >= (th === lo ? 0 : 1)) { g.beginPath(); g.arc(GX(th), GY(dTh(th * DEG)), 7, 0, 7); g.fill(); }
  // điểm thấp nhất
  const ma = vis(t, c8.res, 1e9, .4);
  if (ma > 0) {
    const mx = GX(TH_MIN / DEG), my = GY(D_MIN);
    g.globalAlpha = a * ma; g.setLineDash([8, 7]); g.strokeStyle = COL.gold; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(GX(-12), my); g.lineTo(mx, my); g.moveTo(mx, my); g.lineTo(mx, GY(0)); g.stroke(); g.setLineDash([]);
    g.fillStyle = COL.gold; g.shadowColor = COL.gold; g.shadowBlur = 20; g.beginPath(); g.arc(mx, my, 11 + 2 * Math.sin(t * 7), 0, 7); g.fill();
  }
  g.restore();
  if (ma > 0) pill(g, '(3,3° ; 27,25)', GX(TH_MIN / DEG) + 120, GY(D_MIN) - 48, { a: a * ma, size: 30, border: COL.gold, color: '#fde68a' });
}
const TAB1 = Array.from({ length: 11 }, (_, i) => [String(i), dTh(i * DEG)]);
const TAB2 = Array.from({ length: 11 }, (_, i) => { const x = 2.8 + .1 * i; return [x.toFixed(1).replace('.', ','), dTh(x * DEG)]; });
function drawCasio(g, t) {
  const a = vis(t, c8.table - .2, SC.casio.t1 + .1, .4, .3) * (1 - .55 * prog(t, c8.ans, c8.ans + .4));
  if (a <= .003) return;
  const x = 110, y = 935, w = 860, h = 560;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 36; g.shadowOffsetY = 10;
  const bg = g.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#2a2f3a'); bg.addColorStop(1, '#171a21');
  g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, w, h, 40); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.strokeStyle = '#454b59'; g.lineWidth = 2; g.stroke();
  const lx = x + 34, ly = y + 30, lw = w - 68, lh = h - 60;
  g.fillStyle = '#c9d4bd'; g.beginPath(); g.roundRect(lx, ly, lw, lh, 14); g.fill();
  const ig = g.createLinearGradient(0, ly, 0, ly + 30); ig.addColorStop(0, 'rgba(0,0,0,.18)'); ig.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ig; g.fillRect(lx, ly, lw, 30);
  // thanh trạng thái
  g.font = `700 24px ${MONO}`; g.fillStyle = '#26302a'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillRect(lx + 18, ly + 14, 30, 30); g.fillStyle = '#c9d4bd'; g.textAlign = 'center'; g.fillText('D', lx + 33, ly + 30);
  g.fillStyle = '#26302a'; g.textAlign = 'right'; g.fillText('BẢNG  (TABLE)', lx + lw - 20, ly + 30);
  g.restore();
  const ph1 = vis(t, c8.table, c8.range1, .3, .2);
  const ph2 = vis(t, c8.range1, c8.range1 + 1.3, .2, .2), ph3 = vis(t, c8.range1 + 1.3, c8.refine, .2, .2);
  const ph4 = vis(t, c8.refine, c8.refine + 1.3, .2, .2), ph5 = vis(t, c8.refine + 1.3, 1e9, .2);
  if (ph1 > 0) {
    mtext(g, '$f(X) = \\tfrac{140\\sqrt{10}}{3}\\cos X - 40\\sqrt{10}\\sin X$', lx + 30, ly + 150, { size: 34, ms: 40, color: '#1c2420', mc: '#1c2420', a: a * ph1, align: 'left' });
    mtext(g, '$+\\ \\tfrac{3500}{3}\\sin^2 X - \\tfrac{350}{3}$', lx + 170, ly + 245, { size: 34, ms: 40, color: '#1c2420', mc: '#1c2420', a: a * ph1 * clamp((t - c8.table - .8) / .3), align: 'left' });
    text(g, '(X đóng vai trò θ, đơn vị độ)', lx + lw / 2, ly + 350, { size: 28, w: 600, color: '#3f4a42', a: a * ph1 * clamp((t - c8.table - 1.6) / .3) });
  }
  const prompt = (ph, s0, s1, s2, tt) => {
    if (ph <= 0) return;
    [['Start', s0], ['End', s1], ['Step', s2]].forEach(([k, v], i) => {
      const q = a * ph * clamp((t - tt - i * .28) / .2);
      text(g, k + ' = ' + v, lx + 60, ly + 140 + i * 72, { size: 40, w: 700, font: MONO, align: 'left', color: '#1c2420', a: q });
    });
  };
  prompt(ph2, '0', '10', '1', c8.range1); prompt(ph4, '2', '4', '0,1', c8.refine);
  const table = (ph, rows, t0, hiIdx, tHi) => {
    if (ph <= 0) return;
    const rx = lx + 20, ry = ly + 62, rh = 35, cw = lw - 40;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a * ph;
    g.fillStyle = '#26302a'; g.fillRect(rx, ry, cw, 40);
    g.font = `700 26px ${MONO}`; g.fillStyle = '#c9d4bd'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText('X', rx + 120, ry + 20); g.fillText('f(X)', rx + cw - 230, ry + 20);
    rows.forEach(([xs, v], i) => {
      const ra = clamp((t - t0 - i * .09) / .12); if (ra <= 0) return;
      const yy = ry + 44 + i * rh;
      const isHi = i === hiIdx && t >= tHi;
      if (isHi) { g.globalAlpha = a * ph * clamp((t - tHi) / .25); g.fillStyle = '#fbd069'; g.fillRect(rx, yy, cw, rh - 3); }
      g.globalAlpha = a * ph * ra;
      g.font = `${isHi ? 800 : 600} 28px ${MONO}`; g.fillStyle = '#1c2420';
      g.fillText(xs, rx + 120, yy + rh / 2); g.fillText(v.toFixed(4).replace('.', ','), rx + cw - 230, yy + rh / 2);
      g.fillStyle = 'rgba(38,48,42,.25)'; g.fillRect(rx, yy + rh - 2, cw, 1.5);
    });
    g.restore();
    if (hiIdx >= 0 && t >= tHi) {
      const yy = ry + 44 + hiIdx * rh + rh / 2;
      pill(g, 'nhỏ nhất', lx + lw - 70, yy, { a: a * ph * clamp((t - tHi - .1) / .25), size: 26, border: '#b45309', color: '#fff', bg: '#b45309' });
    }
  };
  table(ph3, TAB1, c8.range1 + 1.35, 3, c8.at3);
  table(ph5, TAB2, c8.refine + 1.35, 5, c8.res - .4);
  // kết quả
}
function drawAnswer(g, t, t0, y, sc0 = 1, t1 = 1e9) {
  const a = vis(t, t0, t1, .25, .35);
  if (a <= .003) return;
  const p = prog(t, t0, t0 + .45), sc = sc0 * lerp(.6, 1, eBack(p));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.translate(W / 2, y); g.scale(sc, sc);
  const w = 640, h = 230;
  g.shadowColor = 'rgba(251,191,36,.7)'; g.shadowBlur = 40;
  g.fillStyle = 'rgba(20,16,4,.95)'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26); g.fill(); g.shadowBlur = 0;
  g.strokeStyle = '#f2c14e'; g.lineWidth = 5; g.stroke();
  g.strokeStyle = 'rgba(242,193,78,.5)'; g.lineWidth = 2; g.beginPath(); g.roundRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 18); g.stroke();
  g.font = `800 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const gr = g.createLinearGradient(0, -60, 0, 40); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(1, '#f2b20f');
  g.fillStyle = gr; g.fillText('ĐÁP ÁN: 27', 0, -18);
  g.font = `600 32px ${FONT}`; g.fillStyle = '#fde68a'; g.fillText('d nhỏ nhất ≈ 27,25 → làm tròn 27', 0, 66);
  // vệt sáng quét
  const sp = prog(t, t0 + .4, t0 + 1.2);
  if (sp > 0 && sp < 1) {
    g.save(); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26); g.clip();
    const sx = lerp(-w / 2 - 150, w / 2 + 150, sp), sg = g.createLinearGradient(sx - 90, 0, sx + 90, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
  }
  g.restore();
  // hạt sáng
  if (t < t0 + 1.6) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const age = t - t0 - .05 * hash(i * 3.3); if (age < 0) continue;
      const an = hash(i * 7.1) * Math.PI * 2, sp2 = 260 + 420 * hash(i * 2.2);
      const px = W / 2 + Math.cos(an) * sp2 * age, py = y + Math.sin(an) * sp2 * age + 300 * age * age;
      const f = clamp(1 - age / 1.5);
      g.fillStyle = `rgba(255,${200 + 40 * hash(i)},${90 + 80 * hash(i * 5)},${f})`;
      g.beginPath(); g.arc(px, py, 3 + 4 * hash(i * 9), 0, 7); g.fill();
    }
    g.restore();
  }
}
ev(c8.table, 'keys', { n: 6 }); ev(c8.range1, 'keys', { n: 4 }); ev(c8.refine, 'keys', { n: 5 });
for (let i = 0; i < 11; i++) { ev(c8.range1 + 1.35 + i * .09, 'row'); ev(c8.refine + 1.35 + i * .09, 'row'); }
ev(c8.at3, 'ding'); ev(c8.res - .4, 'ding'); ev(c8.ans, 'fanfare'); ev(c8.graph, 'draw', { d: 2.2 });

/* =========================== VÌ SAO: hai cột so sánh =========================== */
function drawBars(g, t, F) {
  const a = vis(t, c9.flat - .2, SC.vi_sao.t1 + .1, .4, .3);
  if (a <= .003) return;
  const base = 1420, sc = 2.35, bw = 150, X1 = 290, X2 = 620;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.fillStyle = 'rgba(9,14,32,.85)'; g.beginPath(); g.roundRect(90, 880, 900, 600, 26); g.fill();
  g.strokeStyle = 'rgba(148,163,184,.3)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(148,163,184,.35)'; g.fillRect(140, base, 800, 3);
  g.restore();
  const geo = th => { const D = dadTh(th), hh = hTh(th), dd = D - hh; return { D, hh, dd }; };
  const bar = (cx, th, ba, label, hot) => {
    if (ba <= .003) return null;
    const { D, hh, dd } = geo(th);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a * clamp(ba * 2);
    const yd = base - dd * sc * ba, yh = yd - hh * sc * ba;
    g.fillStyle = 'rgba(248,113,113,.85)'; g.fillRect(cx - bw / 2, yd, bw, base - yd);
    g.fillStyle = 'rgba(74,222,128,.75)'; g.fillRect(cx - bw / 2, yh, bw, yd - yh);
    g.strokeStyle = COL.D; g.lineWidth = 3; g.strokeRect(cx - bw / 2, yh, bw, base - yh);
    if (hot > 0) { g.globalAlpha = a * hot; g.strokeStyle = COL.gold; g.lineWidth = 6; g.shadowColor = COL.gold; g.shadowBlur = 20; g.strokeRect(cx - bw / 2 - 4, yd - 4, bw + 8, base - yd + 8); g.shadowBlur = 0; }
    g.restore();
    const la = a * clamp((ba - .6) / .4);
    text(g, fmt(dd), cx, (yd + base) / 2, { size: 34, w: 800, color: '#fff', a: la, shadow: 'rgba(0,0,0,.8)', blur: 6 });
    text(g, fmt(hh), cx, (yh + yd) / 2, { size: 32, w: 700, color: '#052e16', a: la });
    mtext(g, label, cx, base + 32, { size: 32, ms: 36, color: '#e2e8f0', mc: COL.th, a: la });
    text(g, fmt(D), cx, yh - 26, { size: 30, w: 800, color: '#c4b5fd', a: la });
    return { yd, yh };
  };
  bar(X1, 0, eOut(prog(t, c9.flat + .2, c9.flat + 1.2)), '$\\theta = 0^\\circ$', 0);
  const th2 = Math.max(0, F.P.th);
  const r2 = bar(X2, th2, eOut(prog(t, c9.tilt, c9.tilt + .6)), '$\\theta = ' + fmt(th2 / DEG, 1).replace(',', '{,}') + '^\\circ$', vis(t, c9.bal, 1e9, .4));
  // chú thích màu
  const la = a * clamp((t - c9.flat - .8) / .4);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = la;
  g.fillStyle = 'rgba(74,222,128,.75)'; g.fillRect(130, 914, 26, 26); g.fillStyle = 'rgba(248,113,113,.85)'; g.fillRect(250, 914, 26, 26);
  g.strokeStyle = COL.D; g.lineWidth = 3; g.strokeRect(370, 914, 26, 26);
  g.restore();
  text(g, 'h', 170, 927, { size: 32, w: 800, color: COL.h, a: la, align: 'left' });
  text(g, 'd', 290, 927, { size: 32, w: 800, color: COL.d, a: la, align: 'left' });
  mtext(g, 'cả cột $= d(A,\\Delta)$', 410, 927, { size: 28, ms: 32, color: '#c4b5fd', mc: '#c4b5fd', a: la, align: 'left' });
  // độ giảm khi nghiêng từ 0° tới θ
  const da = a * clamp((t - c9.tilt - .8) / .5);
  if (r2 && da > 0) {
    const g0 = geo(0), g1 = geo(th2), xs = X2 + bw / 2 + 24;
    const r1 = { yd: base - g0.dd * sc, yh: base - g0.dd * sc - g0.hh * sc };
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = da * .7; g.setLineDash([6, 6]); g.strokeStyle = '#94a3b8'; g.lineWidth = 2;
    for (const y of [r1.yh, r1.yd]) { g.beginPath(); g.moveTo(X1 + bw / 2, y); g.lineTo(X2 + bw / 2, y); g.stroke(); }
    g.restore();
    const row = (y, s, col) => text(g, s, xs, y, { size: 32, w: 800, color: col, a: da, align: 'left' });
    row(r2.yh - 26, '−' + fmt(g0.D - g1.D), '#c4b5fd');
    row((r2.yh + r2.yd) / 2, '−' + fmt(g0.hh - g1.hh), '#86efac');
    row((r2.yd + base) / 2, '−' + fmt(g0.dd - g1.dd), '#fca5a5');
  }
  const sa = a * vis(t, c9.tilt + 3.9, 1e9, .4);
  if (sa > 0) mtext(g, '$d(A,\\Delta)$ giảm [[nhanh hơn]] $h$  ⇒  $d$ giảm tiếp', W / 2, 990, { size: 30, ms: 34, color: '#e2e8f0', mc: '#e2e8f0', hl: '#fde68a', a: sa });
}
ev(c9.flat + .2, 'swoosh'); ev(c9.tilt, 'swoosh'); ev(c9.bal, 'ding');

/* =========================== Ý NGHĨA: xe gầm 20 vượt đỉnh =========================== */
const CH_OK = 20;
const YN0 = SC.y_nghia.t0, YN_P0 = -330, YN_T1 = YN0 + 8.6, YN_P1 = P_TOP + 1000;
const ynP1 = tt => lerp(YN_P0, YN_P1, eio(prog(tt, YN0 + .2, YN_T1)) * .15 + prog(tt, YN0 + .2, YN_T1) * .85);
let CLEAR_OK = 1e9;
for (let p = -400; p < P_TOP + 1100; p += 1) {
  const P = pose(p), fx = P.fx;
  if (fx >= 40 && fx <= 600) CLEAR_OK = Math.min(CLEAR_OK, P.clear - CH_OK);
}
function ynCam(tt, P) {
  const ctr = [P.I[0] + 350 * P.e[0], P.I[1] + 350 * P.e[1]];
  return { k: .66, camX: .7 * ctr[0], camY: 0, cx: 540, cy: 1060 };
}
function drawYN(g, t) {
  const p1 = ynP1(t), P = pose(p1), cam = ynCam(t, P), st = t - YN0;
  drawSky(g, st + 10); drawGround(g, cam); drawBeam(g, cam, P);
  drawBody(g, cam, P, 'color', 1, CH_OK);
  drawWheel(g, cam, P.J, R2, P.p2 / R2, 'color');
  drawWheel(g, cam, P.I, R1, p1 / R1, 'color');
  drawFenders(g, cam, P, 'color');
  drawSmoke(g, cam, st, b => ynP1(YN0 + b));
  vignette(g, .5);
  // tia X-quang lúc qua điểm sát nhất
  const xa = vis(t, c10.pass - 1.3, c10.pass + 1.2, .4, .5);
  if (xa > 0) {
    seg(g, cam, add(P.I, P.e, -260), add(P.J, P.e, 260), 'rgba(255,255,255,.95)', 3.5, xa, [12, 9], 'rgba(125,211,252,.9)');
    seg(g, cam, add(add(P.I, P.e, 40), P.f, -CH_OK), add(add(P.I, P.e, 600), P.f, -CH_OK), '#4ade80', 5, xa, null, 'rgba(74,222,128,.9)');
    const sA = S(cam, [0, 0]);
    pill(g, 'gầm 20 < 27  ✓', sA[0] + 40, sA[1] + 120, { a: xa, size: 34, border: '#4ade80', color: '#bbf7d0', bg: 'rgba(4,30,14,.9)' });
  }
  return { cam, P };
}
function ynOverlays(g, t) {
  stamp(g, 'QUA!', W / 2, 470, t, c10.pass, c10.q - .1, { size: 190, color: '#22c55e', rot: -.09 });
  // câu hỏi cho người xem
  const qa = vis(t, c10.q, 1e9, .35);
  if (qa > 0) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = qa * .55; g.fillStyle = '#020617'; g.fillRect(0, 0, W, H); g.restore();
    const y0 = 900, p = eOut(prog(t, c10.q, c10.q + .4));
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = qa;
    g.translate(0, (1 - p) * 40);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 34;
    g.fillStyle = 'rgba(9,14,32,.95)'; g.beginPath(); g.roundRect(80, y0, 920, 560, 32); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = '#fbd069'; g.lineWidth = 3; g.stroke();
    g.restore();
    const dy = (1 - p) * 40;
    text(g, 'CÂU HỎI CHO BẠN', W / 2, y0 + 62 + dy, { size: 34, w: 800, color: '#fbd069', a: qa, ls: '3px' });
    rich(g, [['Đổi ', '#f8fafc'], ['bánh TO', '#fbbf24'], [' lên trước…', '#f8fafc']], W / 2, y0 + 150 + dy, { size: 56, w: 800, a: qa });
    rich(g, [['xe ', '#f8fafc'], ['sát đỉnh hơn', '#f87171'], [' hay ', '#f8fafc'], ['xa hơn', '#4ade80'], ['?', '#f8fafc']], W / 2, y0 + 232 + dy, { size: 52, w: 800, a: qa * clamp((t - c10.q - .5) / .3) });
    const oa = qa * clamp((t - c10.q - 1.4) / .3);
    pill(g, 'A. Sát đỉnh hơn', 330, y0 + 350 + dy, { a: oa, size: 36, border: '#f87171', color: '#fecaca', sc: lerp(.7, 1, eBack(clamp((t - c10.q - 1.4) / .3))) });
    pill(g, 'B. Xa đỉnh hơn', 750, y0 + 350 + dy, { a: qa * clamp((t - c10.q - 1.7) / .3), size: 36, border: '#4ade80', color: '#bbf7d0', sc: lerp(.7, 1, eBack(clamp((t - c10.q - 1.7) / .3))) });
    const ca = qa * vis(t, c10.cmt, 1e9, .3);
    if (ca > 0) {
      const bob = Math.sin((t - c10.cmt) * 5) * 4;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = ca;
      const bx = 205, by = y0 + 468 + dy + bob;
      g.fillStyle = '#fbd069'; g.beginPath(); g.roundRect(bx - 38, by - 30, 76, 54, 14); g.fill();
      g.beginPath(); g.moveTo(bx - 14, by + 22); g.lineTo(bx - 26, by + 40); g.lineTo(bx + 4, by + 22); g.fill();
      g.fillStyle = '#1f2937'; for (const ox of [-18, 0, 18]) { g.beginPath(); g.arc(bx + ox, by - 3, 5, 0, 7); g.fill(); }
      g.restore();
      text(g, 'Bình luận dự đoán của bạn nhé!', 580, y0 + 468 + dy, { size: 42, w: 800, color: '#fde68a', a: ca });
    }
  }
}
ev(YN0 + .2, 'drive', { d: 8.4, loud: 1 }); ev(c10.pass, 'chime'); ev(c10.q, 'pop', { n: 2 }); ev(c10.q + 1.4, 'pop', { n: 3 }); ev(c10.q + 1.7, 'pop', { n: 4 }); ev(c10.cmt, 'pop', { n: 1 });

ev(OUT0 + .05, 'outro'); ev(CO.qr, 'qrscan', { d: 1.3 }); ev(CO.follow - .12, 'pop', { n: 4 });

/* =========================== HUY HIỆU KÊNH =========================== */
function badgeState(t) {
  const a = clamp((t - T_SC1 - .3) / .5) * (1 - prog(t, OUT0, OUT0 + .4));
  const m = ease(prog(t, BADGE0, BADGE0 + .9));
  return { a, cx: lerp(325, 63, m), cy: lerp(1813, 63, m), sc: lerp(1, .52, m) };
}

/* =========================== KHUNG HÌNH =========================== */
function drawSolution(g, t) {
  drawNavy(g);
  const F = buildF(t);
  drawFigure(g, t, F);
  figurePills(g, t, F);
  for (const C of CARDS) drawCard(g, C, t);
  drawMeasure(g, t);
  drawThetaLine(g, t, F);
  drawGraph(g, t);
  drawCasio(g, t);
  drawAnswer(g, t, c8.ans, 1215, 1, SC.casio.t1 + .05);
  drawBars(g, t, F);
  return F;
}
function render(t) {
  const g = offx;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  let H0 = null;
  if (t < T_SC0) H0 = drawHookColor(g, t);
  else if (t < T_SC1) {
    const xb = W * ease(prog(t, T_SC0, T_SC1));
    g.save(); g.beginPath(); g.rect(xb, 0, W - xb, H); g.clip(); H0 = drawHookColor(g, t); g.restore();
    g.save(); g.beginPath(); g.rect(0, 0, xb, H); g.clip(); drawSolution(g, t); g.restore();
    drawScanBar(g, xb);
  } else if (t < YN0) drawSolution(g, t);
  else if (t < YN0 + .9) {
    const xb = W * (1 - ease(prog(t, YN0, YN0 + .9)));
    g.save(); g.beginPath(); g.rect(0, 0, xb, H); g.clip(); drawSolution(g, t); g.restore();
    g.save(); g.beginPath(); g.rect(xb, 0, W - xb, H); g.clip(); drawYN(g, t); g.restore();
    drawScanBar(g, xb, -1);
  } else if (t < OUT0 + OUT_XF) drawYN(g, t);
  if (t < T_SC0) hookOverlays(g, t, H0);
  if (t >= T_SC0 && t < OUT0 + OUT_XF) {
    drawTitles(g, t);
    drawCaptions(g, t);
    if (t >= YN0) { ynOverlays(g, t); }
    const b = badgeState(t); drawBadge(g, b.cx, b.cy, b.sc, b.a);
  }
  if (t >= OUT0) drawOutro(g, t, clamp((t - OUT0) / OUT_XF));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (t >= T_RW0 && t < T_RW1 + .08) {
    const amt = clamp(prog(t, T_RW0, T_RW0 + .1)) * (1 - prog(t, T_RW1 - .04, T_RW1 + .08));
    vhs(t, amt); drawOSD(ctx, t, sceneT(t));
  } else ctx.drawImage(off, 0, 0);
  flash(ctx, t, T_HIT, .07, '#ffd9a0', .45);
  flash(ctx, t, T_FRZ, .16, '#ffffff', .75);
  flash(ctx, t, T_RW1, .18, '#7dd3fc', .35);
  flash(ctx, t, c2.sai, .14, '#ef4444', .25);
  flash(ctx, t, c8.ans, .2, '#fff3c4', .35);
  flash(ctx, t, c10.pass, .16, '#bbf7d0', .3);
}
window.render = render;
window.T_END = T_END;
window.EV = EV;
window.INFO = { P_HIT, P_TOP, D_MIN, TH_MIN: TH_MIN / DEG, TH_LO: TH_LO / DEG, TH_HI: TH_HI / DEG, CLEAR_OK, T_END, p1min: p1Of(TH_MIN), HOOK: TL.hookT, OUT0, YN0 };
(async () => {
  AVATAR.src = window.ASSETS.avatar;
  await new Promise(r => { if (AVATAR.complete) r(); else { AVATAR.onload = r; AVATAR.onerror = r; } });
  const fams = ['500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, 'Aaữ'));
  fams.push(document.fonts.load('300 40px "Be Vietnam Pro"', 'Nguyễn Hữu'), document.fonts.load('400 40px "Be Vietnam Pro"', 'Thêm nhiều mẹo'),
    document.fonts.load('italic 400 40px "Playfair Display"', 'Nhân Think Create'), document.fonts.load('400 40px "JetBrains Mono"', 'nguyenhuunhan2009'));
  fams.push(document.fonts.load('700 40px "JetBrains Mono"', 'X0'), document.fonts.load('600 40px "JetBrains Mono"', 'X0'), document.fonts.load('900 100px Inter', 'A'), document.fonts.load('700 60px "DejaVu Sans Mono"', '◀'));
  await Promise.all(fams);
  for (let t = 0; t < T_END; t += .5) render(t);      // lượt 1: ghi nhận mọi công thức cần dựng
  await buildMath();
  if (MATH_PENDING.length) await buildMath();
  for (let t = 0; t < T_END; t += .5) render(t);
  if (MATH_PENDING.length) await buildMath();
  render(0);
  window.READY = true;
})().catch(e => { console.log('INIT ERROR', e.message, e.stack); });
