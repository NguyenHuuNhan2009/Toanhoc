/* =====================================================================
   GAUSS VS EULER · BẢN DỰNG THÔ (animatic) 48,5 s
   Hình 2D đơn giản để canh nhịp, vị trí đứng (Gauss TRÁI, Euler PHẢI), góc máy, mốc hiệu ứng và quay chậm;
   lớp hiệu ứng toán P1…P6 (vfx.js) ghép đúng mốc như ở bản phim. Dải thông tin dưới đáy: shot, cú máy,
   mốc đang diễn ra, mã thời gian, thanh tiến độ. KHÔNG phải phim hoàn chỉnh: là khung để ghép các cú máy AI vào.
   Thiết kế ở hệ tọa độ 1920×1080 rồi thu về kích thước khung thật.
   ===================================================================== */
import { PLATES } from './vfx.js';

const PI = Math.PI, TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const FONT = '"Be Vietnam Pro", system-ui, sans-serif', MONO = '"JetBrains Mono", monospace';

const PAL = {
  G: { coat: '#1b2542', coatL: '#2b3b66', trim: '#d4dceb', shirt: '#e8edf3', cravat: '#ffffff', trous: '#141a28', low: '#141a28', shoe: '#0c0f15',
    hair: '#8c8379', hairL: '#b5aea6', skin: '#f0d2ba', skinS: '#d9b49a', eye: '#8fd0ff', aura: '96,176,255' },
  E: { coat: '#4b2d1c', coatL: '#6d4630', trim: '#e3bb5c', vest: '#33200f', shirt: '#f4f0e7', cravat: '#fbf8f0', trous: '#3d2718', low: '#efeadf', shoe: '#1a110b',
    hair: '#efede6', hairL: '#ffffff', skin: '#eecfb1', skinS: '#d6ad8d', eye: '#ffcf6a', aura: '255,196,90' },
};

/* ---------------------------------------------------------------- nhân vật (cao 100 đơn vị, chân ở gốc) */
function limb(c, x0, y0, a, L1, L2, bend, w1, w2, col, trim, hand, skin) {
  const r = d => d * PI / 180;
  const x1 = x0 + Math.sin(r(a)) * L1, y1 = y0 + Math.cos(r(a)) * L1;
  const x2 = x1 + Math.sin(r(a + bend)) * L2, y2 = y1 + Math.cos(r(a + bend)) * L2;
  c.lineCap = 'round'; c.strokeStyle = col;
  c.lineWidth = w1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.lineWidth = w2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  if (trim) { c.strokeStyle = trim; c.lineWidth = 1; c.beginPath(); const ux = Math.sin(r(a + bend)), uy = Math.cos(r(a + bend)); c.moveTo(x2 - ux * 2.4 - uy * 1.8, y2 - uy * 2.4 + ux * 1.8); c.lineTo(x2 - ux * 2.4 + uy * 1.8, y2 - uy * 2.4 - ux * 1.8); c.stroke(); }
  if (hand) { c.fillStyle = skin; c.beginPath(); c.arc(x2 + Math.sin(r(a + bend)) * 1.2, y2 + Math.cos(r(a + bend)) * 1.2, 1.9, 0, TAU); c.fill(); }
  return [x2, y2];
}
function fig(c, o) {
  const P = PAL[o.who], E = o.who === 'E', t = o.t || 0;
  c.save();
  c.translate(o.x, o.y); c.scale(o.h / 100 * (o.f || 1), o.h / 100);
  c.rotate((o.lean || 0) * PI / 180);
  if (o.aura) {
    const g = c.createRadialGradient(0, -55, 5, 0, -55, 75);
    g.addColorStop(0, `rgba(${P.aura},${.45 * o.aura})`); g.addColorStop(1, `rgba(${P.aura},0)`);
    c.fillStyle = g; c.fillRect(-80, -140, 160, 150);
  }
  const wind = o.wind ?? .3, fl = Math.sin(t * 7.3) * wind;
  // vạt áo sau bay theo gió
  c.fillStyle = P.coat;
  c.beginPath(); c.moveTo(-8, -60); c.lineTo(-13 - 7 * wind - 2 * fl, E ? -33 : -27); c.lineTo(-3, E ? -31 : -26); c.closePath(); c.fill();
  // chân
  const walk = o.walk == null ? 0 : Math.sin(o.walk) * 7;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const fx = s * 3.6 + s * walk * .6;
    c.strokeStyle = P.trous; c.lineWidth = 5.2; c.beginPath(); c.moveTo(s * 2.4, -47); c.lineTo((s * 2.4 + fx) / 2, -23); c.stroke();
    c.strokeStyle = P.low; c.lineWidth = 4.3; c.beginPath(); c.moveTo((s * 2.4 + fx) / 2, -23); c.lineTo(fx, -2); c.stroke();
    c.fillStyle = P.shoe; c.beginPath(); c.ellipse(fx + 1.6, -1.2, 3.6, 1.6, 0, 0, TAU); c.fill();
    if (E) { c.fillStyle = P.trim; c.fillRect(fx + .6, -2.3, 1.6, 1.1); }
  }
  // tay phía sau
  limb(c, -2.5, -79, o.la ?? 8, 15, 14, o.lb ?? 8, 4.6, 3.8, P.coatL, P.trim, true, P.skin);
  // thân áo khoác
  const hem = E ? -32 : -27;
  c.fillStyle = P.coat;
  c.beginPath(); c.moveTo(-9.5, -81); c.lineTo(9.5, -81); c.lineTo(8.4, -56); c.lineTo(12 + 2 * fl, hem); c.lineTo(-12 + fl, hem); c.lineTo(-8.4, -56); c.closePath(); c.fill();
  // phần trước: sơ mi / gile
  if (E) {
    c.fillStyle = P.vest; c.beginPath(); c.moveTo(-3.5, -81); c.lineTo(5.5, -81); c.lineTo(6, -50); c.lineTo(1, -46); c.lineTo(-3, -50); c.closePath(); c.fill();
    c.fillStyle = P.trim; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(1.6, -75 + k * 6.5, .7, 0, TAU); c.fill(); }
  } else {
    c.fillStyle = P.shirt; c.beginPath(); c.moveTo(-2.5, -81); c.lineTo(5, -81); c.lineTo(1.5, -58); c.closePath(); c.fill();
  }
  // viền trang trí
  c.strokeStyle = P.trim; c.lineWidth = .9;
  c.beginPath(); c.moveTo(-12 + fl, hem + .2); c.lineTo(12 + 2 * fl, hem + .2); c.stroke();
  c.beginPath(); c.moveTo(-3.5, -81); c.lineTo(-1, -60); c.moveTo(5.5, -81); c.lineTo(3, -60); c.stroke();
  // khăn cổ / jabot
  c.fillStyle = P.cravat;
  c.beginPath(); c.moveTo(-2.4, -83); c.lineTo(4.4, -83); c.lineTo(E ? 2.8 : 1.6, E ? -73 : -76); c.lineTo(E ? -.6 : .2, E ? -73 : -76); c.closePath(); c.fill();
  if (E) { for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(1.2, -80 + k * 2.6, 1.6, 0, TAU); c.fill(); } }
  // đầu (gật đầu xoay quanh cổ)
  c.save(); c.translate(0, -84); c.rotate((o.nod || 0) * .22 + (o.tilt || 0)); c.translate(0, 84);
  c.fillStyle = P.skinS; c.fillRect(-2, -86, 4.6, 4);
  c.fillStyle = P.skin; c.beginPath(); c.ellipse(.8, -90.3, 6.1, 6.9, 0, 0, TAU); c.fill();
  // tóc
  c.fillStyle = P.hair;
  if (E) {
    c.beginPath(); c.moveTo(-5.8, -88); c.quadraticCurveTo(-7, -97.5, .5, -97.8); c.quadraticCurveTo(7.5, -97.6, 7, -92.5); c.lineTo(5.2, -93.5); c.quadraticCurveTo(0, -95, -3.6, -90.5); c.lineTo(-4.2, -85); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(-4.6, -88.5, 2.4, 3.2, 0, 0, TAU); c.fill();                 // lọn tóc cuộn bên tai
    c.beginPath(); c.ellipse(-4.4, -84.6, 2, 2.6, 0, 0, TAU); c.fill();
    c.strokeStyle = P.hair; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-5.5, -87); c.quadraticCurveTo(-9.5, -82 + fl * .5, -8.5, -77); c.stroke();   // đuôi tóc buộc sau gáy
    c.fillStyle = '#111'; c.beginPath(); c.ellipse(-6.4, -84.4, 1.6, .9, .6, 0, TAU); c.fill();       // nơ đen
  } else {
    c.beginPath(); c.moveTo(-5.6, -87.5); c.quadraticCurveTo(-7, -96.8, .4, -97.4);
    for (let k = 0; k < 4; k++) c.quadraticCurveTo(1.8 + k * 1.6, -98.2 + (k % 2) * .9, 2.6 + k * 1.6, -97 + (k % 2) * .5);
    c.quadraticCurveTo(7.6, -95, 6.6, -92.8); c.quadraticCurveTo(1, -95.2, -3.4, -91.5); c.lineTo(-4.4, -86.5); c.closePath(); c.fill();
    c.fillStyle = P.hairL; c.globalAlpha = .55; c.beginPath(); c.ellipse(-2.6, -94.5, 2.4, 1, -.3, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  // mặt (nhìn 3/4 sang phải)
  const ex = o.expr || 'calm', lk = (o.look || 0) * .7, ly = (o.lookY || 0) * .6;
  c.fillStyle = '#fff'; for (const xx of [1.6, 5.0]) { c.beginPath(); c.ellipse(xx, -90.6, 1.25, .85, 0, 0, TAU); c.fill(); }
  c.fillStyle = o.eyeGlow ? P.eye : '#3a3a44';
  for (const xx of [1.6, 5.0]) { c.beginPath(); c.arc(xx + .35 + lk, -90.6 + ly, .62, 0, TAU); c.fill(); }
  if (o.eyeGlow) { c.fillStyle = `rgba(${P.aura},${.5 * o.eyeGlow})`; for (const xx of [1.6, 5.0]) { c.beginPath(); c.arc(xx + .3, -90.6, 2.2, 0, TAU); c.fill(); } }
  c.strokeStyle = E ? '#cfc8bd' : '#5d554c'; c.lineWidth = .7;
  const bd = ex === 'frown' ? .9 : ex === 'focus' ? .5 : ex === 'smile' ? -.4 : 0;
  c.beginPath(); c.moveTo(.2, -92.6 + (ex === 'frown' ? -.3 : 0)); c.lineTo(2.9, -92.4 + bd); c.moveTo(4.1, -92.4 + bd); c.lineTo(6.5, -92.7); c.stroke();
  c.strokeStyle = P.skinS; c.lineWidth = .55; c.beginPath(); c.moveTo(6.3, -90.2); c.lineTo(7.2, -88.3); c.lineTo(6.2, -87.9); c.stroke();
  c.strokeStyle = '#8b5a4a'; c.lineWidth = .6; c.beginPath();
  if (ex === 'smile') { c.moveTo(2.4, -86.3); c.quadraticCurveTo(4.1, -85.2, 5.6, -86.6); } else if (ex === 'frown') { c.moveTo(2.6, -85.8); c.lineTo(5.3, -86); } else { c.moveTo(2.6, -86); c.lineTo(5.4, -86.1); }
  c.stroke();
  if (E) { c.strokeStyle = 'rgba(150,110,90,.5)'; c.lineWidth = .35; c.beginPath(); c.moveTo(6.4, -89.3); c.lineTo(7.2, -88.6); c.moveTo(-.2, -89.8); c.lineTo(.4, -88.7); c.stroke(); }
  c.restore();
  // tay phía trước
  const hp = limb(c, 2.5, -79, o.ra ?? 6, 15, 14, o.rb ?? 8, 4.8, 4, P.coat, P.trim, true, P.skin);
  if (o.finger) { c.strokeStyle = P.skin; c.lineWidth = .9; c.beginPath(); c.moveTo(hp[0], hp[1]); c.lineTo(hp[0] + Math.sin((o.ra + o.rb) * PI / 180) * 3.5, hp[1] + Math.cos((o.ra + o.rb) * PI / 180) * 3.5); c.stroke(); }
  if (o.handGlow) { const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 9); g.addColorStop(0, `rgba(${P.aura},${.9 * o.handGlow})`); g.addColorStop(1, `rgba(${P.aura},0)`); c.fillStyle = g; c.fillRect(hp[0] - 10, hp[1] - 10, 20, 20); }
  c.restore();
}

/* ---------------------------------------------------------------- bối cảnh */
function sky(c, cam, mode) {
  const g = c.createLinearGradient(0, 0, 0, 1080);
  if (mode === 'sunset') { g.addColorStop(0, '#2c3c7c'); g.addColorStop(.45, '#c9727a'); g.addColorStop(.75, '#f59a58'); g.addColorStop(1, '#ffd49a'); }
  else { g.addColorStop(0, '#2f7fe0'); g.addColorStop(.6, '#7fbcf4'); g.addColorStop(1, '#c4e4ff'); }
  c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  const ox = -(cam.x - 960) * .06, oy = -(cam.y - 540) * .05;
  for (let k = 0; k < 7; k++) {
    const x = ((hash(k) * 2600 + ox + cam.t * 6) % 2600) - 340, y = 80 + hash(k + 9) * 330 + oy, s = 110 + hash(k + 3) * 150;
    c.fillStyle = mode === 'sunset' ? 'rgba(255,214,190,.55)' : 'rgba(255,255,255,.9)';
    for (let j = 0; j < 5; j++) { c.beginPath(); c.ellipse(x + j * s * .45, y - Math.sin(j * 1.3) * s * .25, s * .45, s * .3, 0, 0, TAU); c.fill(); }
    c.fillStyle = mode === 'sunset' ? 'rgba(160,90,110,.25)' : 'rgba(170,200,235,.45)';
    c.beginPath(); c.ellipse(x + s * .9, y + s * .12, s * 1.2, s * .12, 0, 0, TAU); c.fill();
  }
}
function W(c, cam, fn) {       // vẽ trong hệ tọa độ thế giới theo máy quay
  c.save(); c.translate(960, 540); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y); fn(); c.restore();
}
function sea(c, y0, y1, mode, t) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  if (mode === 'sunset') { g.addColorStop(0, '#f0a560'); g.addColorStop(1, '#a5574a'); } else { g.addColorStop(0, '#45d3d4'); g.addColorStop(1, '#0f8fb0'); }
  c.fillStyle = g; c.fillRect(-3000, y0, 9000, y1 - y0);
  c.strokeStyle = mode === 'sunset' ? 'rgba(255,230,180,.45)' : 'rgba(255,255,255,.45)'; c.lineWidth = 2;
  for (let k = 0; k < 40; k++) { const y = y0 + 6 + (k * 37 % (y1 - y0 - 10)), x = ((hash(k) * 4800 + t * 20 * (1 + k % 3)) % 4800) - 1500; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + hash(k + 1) * 80, y); c.stroke(); }
}
function balustrade(c, y) {
  c.fillStyle = '#f3efe7'; c.fillRect(-3000, y, 9000, 18);
  c.fillStyle = '#e3ddd1'; for (let x = -3000; x < 6000; x += 42) { c.beginPath(); c.ellipse(x, y + 52, 9, 34, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#f3efe7'; c.fillRect(-3000, y + 84, 9000, 16);
}
function floor(c, y, col = '#ecdfc6', vp = 960) {
  c.fillStyle = col; c.fillRect(-3000, y, 9000, 1400);
  c.strokeStyle = 'rgba(150,130,100,.25)'; c.lineWidth = 2;
  for (let k = -24; k <= 24; k++) { c.beginPath(); c.moveTo(vp + k * 12, y); c.lineTo(vp + k * 260, y + 1200); c.stroke(); }
  for (let k = 1; k < 9; k++) { const yy = y + k * k * 14; c.beginPath(); c.moveTo(-3000, yy); c.lineTo(6000, yy); c.stroke(); }
}
function tree(c, t, apple = true) {
  c.fillStyle = '#6b4a30';
  c.beginPath(); c.moveTo(920, 770); c.quadraticCurveTo(935, 520, 900, 330); c.lineTo(1020, 330); c.quadraticCurveTo(985, 520, 1000, 770); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,25,15,.4)'; c.lineWidth = 3; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(935 + k * 11, 760); c.quadraticCurveTo(945 + k * 9, 560, 925 + k * 14, 360); c.stroke(); }
  const sw = Math.sin(t * 1.3) * 6;
  for (let k = 0; k < 26; k++) {
    const a = hash(k) * TAU, r = 60 + hash(k + 5) * 290;
    const x = 960 + Math.cos(a) * r * 1.25 + sw * (r / 300), y = 230 + Math.sin(a) * r * .55;
    c.fillStyle = k % 3 ? '#3f8a35' : '#5daa45'; c.beginPath(); c.arc(x, y, 70 + hash(k + 2) * 60, 0, TAU); c.fill();
  }
  c.fillStyle = 'rgba(255,255,210,.18)'; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(860 + hash(k + 40) * 420 + sw, 120 + hash(k + 41) * 160, 30, 0, TAU); c.fill(); }
  c.fillStyle = '#c8252b'; for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(700 + hash(k + 60) * 520 + sw, 200 + hash(k + 61) * 190, 11, 0, TAU); c.fill(); }
}
function appleAt(c, x, y, s = 1, glow = 0) {
  if (glow) { const g = c.createRadialGradient(x, y, 0, x, y, 70 * s); g.addColorStop(0, `rgba(255,240,200,${.6 * glow})`); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(x - 80 * s, y - 80 * s, 160 * s, 160 * s); }
  c.fillStyle = '#d4232b'; c.beginPath(); c.arc(x - 7 * s, y, 17 * s, 0, TAU); c.arc(x + 7 * s, y, 17 * s, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - 9 * s, y - 7 * s, 5 * s, 3 * s, -.5, 0, TAU); c.fill();
  c.strokeStyle = '#5a3a1e'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x, y - 14 * s); c.lineTo(x + 3 * s, y - 26 * s); c.stroke();
  c.fillStyle = '#4c9a3a'; c.beginPath(); c.ellipse(x + 11 * s, y - 24 * s, 9 * s, 4 * s, -.4, 0, TAU); c.fill();
}
function column(c, x, y0, y1, w = 70) {
  const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#d9d3c6'); g.addColorStop(.4, '#fbf8f2'); g.addColorStop(1, '#c9c1b2');
  c.fillStyle = g; c.fillRect(x - w / 2, y0, w, y1 - y0);
  c.fillStyle = '#efe9de'; c.fillRect(x - w * .75, y0 - 26, w * 1.5, 26); c.fillRect(x - w * .7, y1 - 6, w * 1.4, 22);
  c.strokeStyle = 'rgba(120,110,95,.25)'; c.lineWidth = 2; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * w / 6, y0); c.lineTo(x + k * w / 6, y1); c.stroke(); }
}
function rock(c, pts, col = '#e7dccb') {
  c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(140,120,95,.35)'; c.lineWidth = 3;
  const ys = pts.map(p => p[1]), top = Math.min(...ys), xs = pts.map(p => p[0]);
  for (let k = 1; k < 9; k++) { const y = top + k * 55; c.beginPath(); c.moveTo(Math.min(...xs) + 20, y); c.lineTo(Math.max(...xs) - 20, y + 12 * Math.sin(k)); c.stroke(); }
}
const ROCK_L = [[-400, 640], [120, 610], [420, 600], [640, 650], [720, 1500], [-400, 1500]];
const ROCK_R = [[1220, 660], [1420, 630], [1720, 625], [2400, 660], [2400, 1500], [1180, 1500]];
function zone(c, z, cam, t, mode) {
  sky(c, { ...cam, t }, mode);
  W(c, cam, () => {
    if (z === 'A') {
      sea(c, 520, 700, mode, t);
      c.fillStyle = mode === 'sunset' ? '#7a5a6a' : '#7fa7a0'; c.beginPath(); c.ellipse(-200, 525, 520, 40, 0, PI, TAU); c.fill();
      balustrade(c, 640); floor(c, 740, mode === 'sunset' ? '#e2b996' : '#ecdfc6'); tree(c, t);
    } else if (z === 'AB') {
      sea(c, 500, 720, mode, t); balustrade(c, 640); floor(c, 740, '#efe6d4');
      c.save(); c.translate(-900, 0); tree(c, t); c.restore(); column(c, 1650, 150, 745); column(c, 1950, 150, 745);
    } else if (z === 'B') {
      sea(c, 480, 760, mode, t);
      for (const x of [-420, 160, 1760, 2340]) column(c, x, 60, 765, 90);
      c.fillStyle = '#f3efe7'; c.fillRect(-3000, 40, 9000, 30);
      floor(c, 760, '#f1ece2');
    } else if (z === 'C') {
      sea(c, 430, 1500, mode, t);
      c.fillStyle = 'rgba(255,255,255,.7)'; for (const [x, w] of [[700, 60], [1190, 70]]) { c.beginPath(); c.ellipse(x, 1060, w, 14, 0, 0, TAU); c.fill(); }
      rock(c, ROCK_L); rock(c, ROCK_R, '#e2d5c2');
    }
  });
}
function ring(c, x, y, rx, col, a, t, kind) {
  c.save(); c.globalCompositeOperation = 'screen';
  c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = 5;
  c.beginPath(); c.ellipse(x, y, rx, rx * .22, 0, 0, TAU); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, rx * .7, rx * .7 * .22, 0, 0, TAU); c.stroke();
  if (kind === 'grid') { for (let k = 0; k < 8; k++) { const q = TAU * k / 8 + t * .4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q) * rx, y + Math.sin(q) * rx * .22); c.stroke(); } }
  else { const q = t * 2.2; c.fillStyle = `rgba(255,240,200,${a})`; c.beginPath(); c.arc(x + Math.cos(q) * rx * .7, y + Math.sin(q) * rx * .7 * .22, 7, 0, TAU); c.fill(); }
  c.restore();
}

/* ---------------------------------------------------------------- bàn tay pha lê khổng lồ (tọa độ riêng: lòng bàn tay ở gốc, ngón hướng lên) */
const FING = [[-128, 300], [-44, 345], [42, 325], [124, 265]];
function crystalHand(c, x, y, s, o) {
  const build = o.build ?? 1, curl = o.curl || 0, crack = o.crack || 0, alpha = o.alpha ?? 1, t = o.t || 0;
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(o.rot || 0); c.globalAlpha = alpha;
  const fill = 'rgba(150,212,255,.28)', edge = 'rgba(225,244,255,.95)', inner = 'rgba(120,190,255,.55)';
  const shape = (pts, a) => { if (a <= 0) return; c.save(); c.globalAlpha = alpha * a; c.fillStyle = fill; c.strokeStyle = edge; c.lineWidth = 5; c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = inner; c.lineWidth = 2; const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    pts.forEach(([px, py]) => { c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke(); }); c.restore(); };
  // cổ tay (hiện từ dưới lên), lòng bàn tay, rồi năm ngón lần lượt
  const wA = prog(build, 0, .25);
  shape([[-118, 160], [110, 160], [96, 160 + 280 * wA], [-104, 160 + 280 * wA]], wA > 0 ? 1 : 0);
  const pA = prog(build, .2, .5);
  shape([[-170, -40], [-150, -235], [155, -245], [190, -40], [160, 160], [-140, 165]].map(([px, py]) => [px * (.4 + .6 * pA), py * (.4 + .6 * pA)]), pA);
  FING.forEach(([fx, L], k) => {
    const fA = prog(build, .5 + k * .1, .62 + k * .1); if (fA <= 0) return;
    const th = [curl * 80, curl * 170, curl * 250].map(d => d * PI / 180), Ls = [L * .42, L * .32, L * .26].map(v => v * fA);
    let px = fx, py = -238; const w = 66 - k * 4;
    for (let j = 0; j < 3; j++) {
      const ny = py - Ls[j] * Math.cos(th[j]);
      const ww = w * (1 - j * .12) * (1 + .25 * Math.sin(th[j]));
      shape([[px - ww / 2, py], [px + ww / 2, py], [px + ww / 2 * .92, ny], [px - ww / 2 * .92, ny]], 1);
      py = ny;
    }
  });
  const tA = prog(build, .9, 1);
  if (tA > 0) { const tx = lerp(-330, -60, curl), ty = lerp(-170, -40, curl); shape([[-160, 30], [-120, -80], [tx + 20, ty - 20], [tx - 30, ty + 25]], tA); }
  // ánh sáng chạy trên mặt tinh thể
  if (o.glint) { c.save(); c.globalCompositeOperation = 'screen'; const gx = lerp(-400, 400, o.glint); const g = c.createLinearGradient(gx - 80, -600, gx + 80, -560); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-500, -700, 1000, 1200); c.restore(); }
  if (crack > 0) {
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 6;
    for (let k = 0; k < 9; k++) { let px = 0, py = -40, a = TAU * k / 9; c.beginPath(); c.moveTo(px, py); const n = Math.ceil(6 * crack); for (let j = 0; j < n; j++) { a += (hash(k * 9 + j) - .5) * .9; px += Math.cos(a) * 60; py += Math.sin(a) * 60; c.lineTo(px, py); } c.stroke(); }
  }
  c.restore();
}
function particles(c, x, y, n, spread, age, col, seed = 1) {
  c.save(); c.globalCompositeOperation = 'screen';
  for (let k = 0; k < n; k++) {
    const a = hash(k + seed) * TAU, v = (.3 + hash(k + seed + 7)) * spread;
    const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age - 60 * age * age;
    c.fillStyle = `rgba(${col},${clamp(1 - age) * (.5 + .5 * hash(k + 3))})`;
    c.beginPath(); c.arc(px, py, 3 + 5 * hash(k + 11), 0, TAU); c.fill();
  }
  c.restore();
}
function eyeECU(c, t) {
  const g = c.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#d8b394'); g.addColorStop(1, '#c69b7c'); c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  c.strokeStyle = 'rgba(140,95,70,.45)'; c.lineWidth = 5;
  for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(1380 + k * 30, 600 + k * 60); c.quadraticCurveTo(1560, 560 + k * 70, 1700, 520 + k * 90); c.stroke(); }
  c.fillStyle = '#e7e4dd'; for (let k = 0; k < 60; k++) { c.beginPath(); c.ellipse(560 + k * 15, 250 - Math.sin(k / 60 * PI) * 70 + hash(k) * 10, 14, 4, -.3 + hash(k) * .3, 0, TAU); c.fill(); }
  c.fillStyle = '#fbf8f4'; c.beginPath(); c.moveTo(480, 560); c.quadraticCurveTo(960, 230, 1450, 520); c.quadraticCurveTo(960, 780, 480, 560); c.fill();
  const gl = prog(t, .1, .6);
  const ig = c.createRadialGradient(960, 520, 10, 960, 520, 190); ig.addColorStop(0, '#2a1640'); ig.addColorStop(.35, `rgb(${Math.round(lerp(110, 255, gl))},${Math.round(lerp(90, 196, gl))},${Math.round(lerp(70, 90, gl))})`); ig.addColorStop(.8, `rgb(${Math.round(lerp(80, 165, gl))},${Math.round(lerp(70, 90, gl))},${Math.round(lerp(60, 255, gl))})`); ig.addColorStop(1, '#2a1a30');
  c.save(); c.beginPath(); c.moveTo(480, 560); c.quadraticCurveTo(960, 230, 1450, 520); c.quadraticCurveTo(960, 780, 480, 560); c.clip();
  c.fillStyle = ig; c.beginPath(); c.arc(960, 520, 190, 0, TAU); c.fill();
  c.fillStyle = '#0b0710'; c.beginPath(); c.arc(960, 520, 62, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(900, 455, 34, 22, -.4, 0, TAU); c.fill();
  c.globalCompositeOperation = 'screen';
  const hg = c.createRadialGradient(960, 520, 0, 960, 520, 260); hg.addColorStop(0, `rgba(255,210,120,${.5 * gl})`); hg.addColorStop(1, 'rgba(160,90,255,0)'); c.fillStyle = hg; c.fillRect(600, 200, 720, 640);
  c.restore();
  c.strokeStyle = '#3a2418'; c.lineWidth = 16; c.beginPath(); c.moveTo(470, 565); c.quadraticCurveTo(960, 215, 1460, 520); c.stroke();
  c.strokeStyle = 'rgba(90,55,40,.6)'; c.lineWidth = 6; c.beginPath(); c.moveTo(500, 575); c.quadraticCurveTo(960, 790, 1440, 530); c.stroke();
}
function darken(c, a) { if (a <= 0) return; const g = c.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, `rgba(10,20,45,${a})`); g.addColorStop(1, `rgba(10,20,45,${a * .4})`); c.fillStyle = g; c.fillRect(0, 0, 1920, 1080); }

/* ---------------------------------------------------------------- từng cú máy (lt = giây trong cú máy, T = giây toàn phim) */
const GX = 640, EX = 1280, FY = 900, FH = 430;
const camLerp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
const SCENES = {
  '1A': (c, lt, T) => {
    const cam = lt < 1.6 ? camLerp({ x: 960, y: 150, z: 1.7 }, { x: 960, y: 420, z: 1.7 }, ease(prog(lt, 0, 1.6))) : camLerp({ x: 960, y: 420, z: 1.7 }, { x: 960, y: 560, z: 1 }, ease(prog(lt, 1.6, 3.0)));
    zone(c, 'A', cam, T);
    W(c, cam, () => {
      appleAt(c, 960, 420, 1.1, .3);
      const a = ease(prog(T, 2.4, 2.9));
      fig(c, { who: 'G', x: GX, y: FY, h: FH, f: 1, ra: lerp(6, 72, a), rb: lerp(8, -20, a), look: .6, t: T });
      fig(c, { who: 'E', x: EX, y: FY, h: FH, f: -1, ra: lerp(6, 128, a), rb: lerp(8, 4, a), finger: a > .5, look: .6, lookY: -.5, t: T });
    });
  },
  '1B': (c, lt, T) => {
    const cam = { x: GX + 10, y: FY - .885 * FH, z: lerp(4.2, 4.5, lt) };
    zone(c, 'A', cam, T);
    W(c, cam, () => fig(c, { who: 'G', x: GX, y: FY, h: FH, f: 1, ra: 72, rb: -20, expr: lt > .25 ? 'frown' : 'calm', look: .8, t: T }));
  },
  '1C': (c, lt, T) => {
    const cam = { x: EX - 10, y: FY - .885 * FH, z: lerp(4.2, 4.45, lt / 1.4) };
    zone(c, 'A', cam, T);
    W(c, cam, () => {
      fig(c, { who: 'E', x: EX, y: FY, h: FH, f: -1, ra: 128, rb: 4, finger: true, expr: lt > .2 ? 'smile' : 'calm', look: .4, lookY: lt > .8 ? -1 : 0, t: T });
      if (lt > .8) appleAt(c, EX - 95 + Math.sin((T - 5.4) * 7) * 6, FY - FH * 1.07, .5);
    });
  },
  '2A': (c, lt, T) => {
    const cam = { x: 960, y: 600, z: 1.22 };
    zone(c, 'A', cam, T);
    W(c, cam, () => {
      const f = ease(prog(T, 6.2, 7.2)), ay = lerp(420, 590, f) + Math.sin(T * 3) * 6 * f;
      appleAt(c, 960, ay, 1.1, .6 * f);
      if (T > 7.0) ring(c, GX, FY + 4, 150 * eOut(prog(T, 7.0, 7.4)), '110,190,255', .9, T, 'grid');
      if (T > 7.4) ring(c, EX, FY + 4, 150 * eOut(prog(T, 7.4, 7.8)), '255,200,90', .9, T, 'circle');
      fig(c, { who: 'G', x: GX, y: FY, h: FH, f: 1, ra: 20, look: .5, lookY: -.3, aura: prog(T, 7.0, 7.4) * .5, t: T });
      fig(c, { who: 'E', x: EX, y: FY, h: FH, f: -1, ra: 15, look: .5, lookY: -.3, aura: prog(T, 7.4, 7.8) * .5, t: T });
    });
  },
  '2B': (c, lt, T) => {
    const cam = { x: 960, y: 520, z: 1.45 };
    zone(c, 'A', { ...cam, y: 470 }, T);
    W(c, cam, () => {
      appleAt(c, 960, 520 + Math.sin(T * 3) * 6, 1.1, .7);
      const p = ease(prog(T, 8.05, 8.4));
      ring(c, 760, FY + 4, 150, '110,190,255', .8, T, 'grid'); ring(c, 1160, FY + 4, 150, '255,200,90', .8, T, 'circle');
      fig(c, { who: 'G', x: 760, y: FY, h: FH, f: 1, ra: lerp(20, 90, p), rb: lerp(8, -4, p), lean: 4 * p, expr: 'focus', handGlow: p, aura: .5, t: T });
      fig(c, { who: 'E', x: 1160, y: FY, h: FH, f: -1, ra: lerp(15, 90, p), rb: lerp(8, -4, p), lean: 4 * p, expr: 'focus', handGlow: p, aura: .5, t: T });
      const s = prog(T, 8.8, 9.2);
      if (s > 0 && T < 9.95) {
        c.save(); c.globalCompositeOperation = 'screen'; c.lineCap = 'round';
        const hx = 760 + .27 * FH, hy = FY - .785 * FH;
        c.strokeStyle = 'rgba(110,190,255,.95)'; c.lineWidth = 14; c.beginPath(); c.moveTo(hx, hy); c.lineTo(lerp(hx, 960, s), lerp(hy, 590, s)); c.stroke();
        c.strokeStyle = 'rgba(255,200,90,.95)'; c.beginPath(); c.moveTo(1920 - hx, hy); c.lineTo(lerp(1920 - hx, 960, s), lerp(hy, 590, s)); c.stroke();
        c.restore();
      }
      if (T > 9.9) {
        const a = prog(T, 9.9, 10.8);
        c.save(); c.globalCompositeOperation = 'screen'; c.strokeStyle = `rgba(255,255,255,${.9 * (1 - a)})`; c.lineWidth = 10 * (1 - a) + 2;
        c.beginPath(); c.ellipse(960, 590, 40 + 900 * eOut(a), (40 + 900 * eOut(a)) * .35, 0, 0, TAU); c.stroke(); c.restore();
        for (let k = 0; k < 40; k++) { const age = prog(T, 9.9 + hash(k) * .2, 11.2); const x = 700 + hash(k + 1) * 520 + Math.sin(T * 3 + k) * 40 * age, y = 300 + hash(k + 2) * 200 - 500 * age; c.fillStyle = k % 2 ? '#4f9a3c' : '#73b852'; c.save(); c.translate(x, y); c.rotate(T * 4 + k); c.beginPath(); c.ellipse(0, 0, 13, 6, 0, 0, TAU); c.fill(); c.restore(); }
      }
    });
  },
  '3A': (c, lt, T) => {
    const cam = { x: 760, y: 560, z: 1.35 + .05 * lt / 2.9 };
    zone(c, 'AB', cam, T);
    W(c, cam, () => {
      const wk = prog(T, 11.2, 11.8), x = lerp(640, 740, ease(wk));
      const up = ease(prog(T, 11.9, 12.3)), down = ease(prog(T, 13.6, 13.85));
      fig(c, { who: 'G', x, y: FY, h: FH * 1.05, f: 1, walk: wk > 0 && wk < 1 ? wk * TAU : null, ra: lerp(lerp(10, 168, up), 92, down), rb: lerp(lerp(6, 4, up), -6, down), expr: 'focus', eyeGlow: up, aura: .3 + .5 * up, wind: .5, t: T });
    });
  },
  '3B': (c, lt, T) => {
    const k = ease(prog(T, 13.9, 15.0));
    const cam = { x: lerp(860, 1260, k), y: 560, z: 1.3 };
    zone(c, 'AB', cam, T);
    W(c, cam, () => {
      fig(c, { who: 'G', x: 740, y: FY, h: FH * 1.05, f: 1, ra: 92, rb: -6, expr: 'focus', aura: .5, t: T });
      const d = ease(prog(T, 14.6, 14.95)) * (1 - .6 * ease(prog(T, 15.6, 16.2)));
      const w = ease(prog(T, 15.2, 15.6));
      fig(c, { who: 'E', x: 1340 + 25 * d, y: FY, h: FH, f: -1, lean: -16 * d, ra: lerp(10, 85, w), rb: lerp(8, -30 + 25 * Math.sin((T - 15.3) * 9), w), expr: 'smile', handGlow: w, aura: .4 * w, wind: .9, t: T });
      if (T < 16.2) {                                          // đợt sóng xanh (trong phim là lớp P1) + bị bẻ hướng
        const wx = lerp(800, 1300, prog(T, 13.9, 15.5)), dv = prog(T, 15.6, 16.2);
        c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = 'rgba(90,170,255,.35)';
        c.beginPath(); c.ellipse(wx + dv * 120, 620 - dv * 420, 70, 200 - 100 * dv, -dv * 1.2, 0, TAU); c.fill(); c.restore();
      }
    });
  },
  '3C': (c, lt) => eyeECU(c, lt),
  '4A': (c, lt, T) => {
    const cam = { x: 960, y: 520, z: .82 };
    zone(c, 'B', cam, T);
    darken(c, .35 * ease(prog(T, 18.6, 19.2)));
    W(c, cam, () => {
      const up = ease(prog(T, 17.8, 19.1));
      fig(c, { who: 'G', x: 960, y: 900, h: 330, f: 1, ra: lerp(8, 160, up), rb: lerp(8, -10, up), expr: 'focus', eyeGlow: up, aura: .2 + .5 * up, t: T });
      fig(c, { who: 'E', x: 1640, y: 910, h: 320, f: -1, ra: 8, look: -.2, lookY: -.4 * up, t: T });
      if (T > 18.6) { c.fillStyle = `rgba(20,35,70,${.25 * prog(T, 18.6, 19.2)})`; c.beginPath(); c.ellipse(1300, 120, 900, 260, -.1, 0, TAU); c.fill(); }
    });
  },
  '4B': (c, lt, T) => {
    const cam = { x: 960, y: 540, z: 1 };
    sky(c, { ...cam, t: T }); darken(c, .3);
    W(c, cam, () => {
      sea(c, 960, 1100, 'day', T);
      const b = prog(T, 19.5, 22.0), turn = .12 * Math.sin(prog(T, 22.5, 22.8) * PI);
      crystalHand(c, 1060, 430, .85 + .05 * lt / 3.6, { build: b, glint: prog(T, 22.0, 22.6), rot: turn, t: T });
      fig(c, { who: 'G', x: 640, y: 1250, h: 900, f: 1, ra: 162, rb: -10 + 25 * Math.sin(prog(T, 22.5, 22.8) * PI), lookY: -1, expr: 'focus', eyeGlow: 1, aura: .6, t: T });
    });
  },
  '4C': (c, lt, T) => {
    const cam = { x: 960, y: 540, z: 1 };
    zone(c, 'B', cam, T); darken(c, .32);
    W(c, cam, () => {
      const k = ease(prog(T, 22.8, 24.0));
      crystalHand(c, lerp(560, 760, k), lerp(380, 430, k), lerp(.45, .62, k), { build: 1, t: T });
      fig(c, { who: 'E', x: 1500, y: 1500, h: 1050, f: -1, ra: 10, lookY: -1, look: -.3, tilt: -.12, expr: 'calm', wind: .8, t: T });
    });
  },
  '5A': (c, lt, T) => {
    const cam = { x: 960, y: 560, z: 1.15 };
    zone(c, 'B', cam, T); darken(c, .2);
    W(c, cam, () => {
      crystalHand(c, 500, 300, .4, { build: 1, alpha: .8, t: T });
      const sp = ease(prog(T, 24.2, 24.6)), mv = prog(T, 25.6, 26.4);
      fig(c, { who: 'E', x: 960 + 90 * Math.sin(mv * 2.2), y: FY - 60 * mv, h: FH, f: -1, ra: lerp(8, 100, sp), la: lerp(8, -100, sp), rb: 0, lb: 0, lean: 10 * Math.sin(mv * 3), expr: 'smile', eyeGlow: sp, aura: .5 * sp, wind: .8, t: T });
    });
  },
  '5B': (c, lt, T) => {
    const cam = { x: 960, y: 520, z: 1 };
    zone(c, 'B', cam, T); darken(c, .25);
    W(c, cam, () => {
      const cl = ease(prog(T, 26.4, 27.2));
      if (T > 27.7) { c.save(); c.globalCompositeOperation = 'screen'; c.strokeStyle = `rgba(255,200,90,${.9 * prog(T, 27.7, 28.0)})`; c.lineWidth = 14; c.beginPath(); c.arc(960, 470, 430 * eOut(prog(T, 27.7, 28.1)), 0, TAU); c.stroke(); c.restore(); }
      crystalHand(c, 960, 520, .72, { build: 1, curl: cl, t: T });
      const e = ease(prog(T, 26.6, 28.4)), th = lerp(0, 4.2, e), r = lerp(20, 360, e);
      fig(c, { who: 'E', x: 960 + Math.cos(th) * r, y: 640 - Math.sin(th) * r * .55 - 120 * e, h: 300, f: Math.cos(th) > 0 ? -1 : 1, ra: 100, la: -100, rb: 0, lb: 0, lean: 18 * Math.sin(th), expr: 'smile', aura: .7, wind: 1, t: T });
      if (T > 28.1) { c.save(); c.globalCompositeOperation = 'screen'; for (const [col, s] of [['255,200,90', 1], ['165,90,255', -1]]) { c.strokeStyle = `rgba(${col},.8)`; c.lineWidth = 6; c.beginPath(); c.ellipse(960, 470, 470, 150, s * (T - 28.1) * 2.5, 0, TAU); c.stroke(); } c.restore(); }
    });
  },
  '5C': (c, lt, T) => {
    const o = ease(prog(T, 28.8, 30.0));
    const cam = { x: 960 + 700 * Math.sin(o * PI) * (o < .5 ? 1 : -1) * 0, y: 520, z: 1 };
    zone(c, 'B', { ...cam, x: 960 + o * 1400 }, T); darken(c, .25);
    W(c, cam, () => {
      const cr = prog(T, 30.0, 30.4), dis = prog(T, 30.4, 31.0);
      if (dis < 1) crystalHand(c, 960, 640, .62, { build: 1, curl: 1, crack: cr, alpha: 1 - dis, t: T });
      if (T > 30.4) particles(c, 960, 520, 140, 520, dis, '140,205,255', 5);
      fig(c, { who: 'E', x: 960, y: 450, h: 270, f: o < .5 ? -1 : 1, ra: lerp(100, 150, prog(T, 29.4, 29.6)), la: -60, rb: 0, finger: T > 29.4, expr: 'smile', eyeGlow: 1, aura: .7, wind: 1, t: T });
      if (T > 29.6 && T < 30.6) { c.save(); c.globalCompositeOperation = 'screen'; const a = 1 - prog(T, 30.2, 30.6); const g = c.createLinearGradient(940, 300, 980, 900); g.addColorStop(0, `rgba(255,210,110,${a})`); g.addColorStop(1, `rgba(170,100,255,${a})`); c.strokeStyle = g; c.lineWidth = 26; c.beginPath(); c.moveTo(960, 330); c.lineTo(960, 980); c.stroke(); c.restore(); }
    });
  },
  '6A': (c, lt, T) => {
    const k = ease(prog(T, 32.1, 33.2));
    if (k < 1) {
      c.fillStyle = '#1aa2c0'; c.fillRect(0, 0, 1920, 1080);
      c.save(); c.translate(960, 540); c.scale(lerp(1.5, 1.0, prog(T, 31.0, 32.2)), lerp(1.5, 1.0, prog(T, 31.0, 32.2))); c.translate(-960, -540);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (let j = 0; j < 30; j++) { const x = (hash(j) * 2200 + T * 30) % 2200 - 140, y = hash(j + 3) * 1080; c.beginPath(); c.arc(x, y, 30 + hash(j + 5) * 60, .2, 1.4); c.stroke(); }
      rock(c, [[-100, 200], [520, 260], [640, 620], [380, 900], [-100, 980]]); rock(c, [[2000, 180], [1380, 300], [1290, 660], [1560, 940], [2000, 990]], '#e2d5c2');
      c.fillStyle = PAL.G.coat; c.beginPath(); c.arc(470, 560, 16, 0, TAU); c.fill(); c.fillStyle = PAL.G.hair; c.beginPath(); c.arc(470, 560, 8, 0, TAU); c.fill();
      c.fillStyle = PAL.E.coat; c.beginPath(); c.arc(1450, 580, 16, 0, TAU); c.fill(); c.fillStyle = PAL.E.hair; c.beginPath(); c.arc(1450, 580, 8, 0, TAU); c.fill();
      c.restore();
    }
    if (k > 0) { c.save(); c.globalAlpha = k; SCENES._cliff(c, T, { x: 960, y: 560, z: 1 }); c.restore(); }
  },
  _cliff: (c, T, cam, o = {}) => {
    zone(c, 'C', cam, T);
    W(c, cam, () => {
      const g = ease(prog(T, 32.6, 33.1));
      fig(c, { who: 'G', x: 380, y: 612, h: 230, f: 1, ra: lerp(10, 150, g), la: lerp(8, -40, g), expr: 'focus', eyeGlow: g, aura: .6 * g, wind: 1, t: T, ...(o.G || {}) });
      const e = ease(prog(T, 33.5, 34.0));
      fig(c, { who: 'E', x: 1560, y: 628, h: 230, f: -1, ra: lerp(10, 105, e), la: lerp(8, -105, e), rb: 0, lb: 0, expr: 'smile', eyeGlow: e, aura: .6 * e, wind: 1, t: T, ...(o.E || {}) });
      if (T > 34.4) {
        c.save(); c.globalCompositeOperation = 'screen';
        for (let k = 0; k < 14; k++) { const y = 760 + k * 22; c.strokeStyle = `rgba(110,190,255,${.25 * prog(T, 34.4, 35.5)})`; c.lineWidth = 6; c.beginPath(); c.moveTo(200 + hash(k) * 300, y); c.lineTo(700 + hash(k + 1) * 200, y); c.stroke(); c.strokeStyle = `rgba(255,200,90,${.25 * prog(T, 34.4, 35.5)})`; c.beginPath(); c.moveTo(1150 + hash(k + 2) * 200, y); c.lineTo(1500 + hash(k + 3) * 400, y); c.stroke(); }
        c.restore();
      }
    });
  },
  '6B': (c, lt, T) => {
    const o = prog(T, 35.2, 38.0);
    const cam = { x: 960 + 160 * Math.sin(o * PI * .8), y: 560, z: 1 + .08 * o };
    SCENES._cliff(c, T, cam);
    if (T > 36.3 && T < 37.3) {                              // khối hình học bay qua sát ống kính
      for (let k = 0; k < 3; k++) {
        const p = prog(T, 36.3 + k * .28, 36.75 + k * .28); if (p <= 0 || p >= 1) continue;
        const x = lerp(-500, 2400, p) * (k % 2 ? -1 : 1) + (k % 2 ? 1920 : 0), y = 300 + k * 260, s = 360 - k * 60;
        c.save(); c.translate(x, y); c.rotate(T * 3 + k); c.globalAlpha = .55; c.fillStyle = 'rgba(160,215,255,.35)'; c.strokeStyle = 'rgba(230,245,255,.9)'; c.lineWidth = 8;
        c.beginPath(); c.rect(-s / 2, -s / 2, s, s); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-s / 2, -s / 2); c.lineTo(-s / 4, -s * .75); c.lineTo(s * .75, -s * .75); c.lineTo(s / 2, -s / 2); c.stroke(); c.restore();
      }
    }
  },
  '7A': (c, lt, T) => {
    const cam = { x: 420, y: 470, z: 2.0 };
    SCENES._cliff(c, T, cam, { G: { ra: 120, la: -120, rb: 0, lb: 0, aura: .9, eyeGlow: 1, expr: 'focus' } });
  },
  '7B': (c, lt, T) => {
    const cam = { x: 1520, y: 480, z: 2.0 };
    const f = ease(prog(T, 39.4, 39.7));
    SCENES._cliff(c, T, cam, { E: { ra: lerp(30, 160, f), rb: lerp(0, -8, f), la: -30, finger: f > .5, aura: .8, eyeGlow: 1, expr: 'smile' } });
  },
  '7C': (c, lt, T) => {
    const front = T >= 42.3;
    const cam = front ? { x: 960, y: 520, z: 1.6 } : { x: 960, y: 560, z: lerp(.85, .95, prog(T, 41.4, 42.3)) };
    SCENES._cliff(c, T, cam, { G: { ra: 100, la: -40, aura: 1, eyeGlow: 1, expr: 'focus' }, E: { ra: 150, finger: true, la: -30, aura: 1, eyeGlow: 1, expr: 'focus' } });
    W(c, cam, () => {
      const r = ease(prog(T, 42.0, 43.0));
      const hx = lerp(330, 880, r);
      if (T < 43.2) crystalHand(c, hx, 330, .35 + .1 * r, { build: prog(T, 41.4, 41.9), rot: PI / 2, t: T });
      if (T > 41.6 && T < 43.2) {
        c.save(); c.globalCompositeOperation = 'screen'; c.strokeStyle = 'rgba(255,200,90,.9)'; c.lineWidth = 7; c.beginPath();
        const cx = lerp(1600, 1040, r);
        for (let k = 0; k < 220; k++) { const th = k / 18, rr = 6 + k * .9 * prog(T, 41.6, 42.0); const x = cx + Math.cos(th + T * 4) * rr, y = 330 + Math.sin(th + T * 4) * rr * .8; k ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke(); c.restore();
      }
    });
  },
  '8A': (c, lt, T) => {
    const cam = { x: 960, y: 600, z: lerp(1.0, 1.25, ease(prog(T, 44.6, 46.8))) };
    zone(c, 'A', cam, T, 'sunset');
    W(c, cam, () => {
      fig(c, { who: 'G', x: GX + 60, y: FY, h: FH, f: 1, ra: 6, nod: Math.sin(prog(T, 46.4, 46.75) * PI), look: .5, t: T, wind: .25 });
      fig(c, { who: 'E', x: EX - 60, y: FY, h: FH, f: -1, ra: 6, expr: T > 45.8 ? 'smile' : 'calm', look: .5, t: T, wind: .25 });
    });
    if (T < 44.8) { c.fillStyle = `rgba(255,250,235,${1 - prog(T, 44.0, 44.8)})`; c.fillRect(0, 0, 1920, 1080); }
  },
  '8B': (c, lt, T) => {
    const cam = { x: 960, y: lerp(600, 540, ease(prog(T, 47.4, 48.5))), z: lerp(1.25, .86, ease(prog(T, 47.4, 48.5))) };
    zone(c, 'A', cam, T, 'sunset');
    W(c, cam, () => {
      appleAt(c, 960, 560 + Math.sin(T * 2) * 4, 1.1, .7 * prog(T, 47.0, 47.4));
      fig(c, { who: 'G', x: GX + 60, y: FY, h: FH, f: 1, ra: 6, look: .5, t: T, wind: .25 });
      fig(c, { who: 'E', x: EX - 60, y: FY, h: FH, f: -1, ra: 6, expr: 'smile', look: .5, t: T, wind: .25 });
    });
  },
};

/* ---------------------------------------------------------------- ghép: bản dựng thô + lớp toán + dải thông tin */
export function makeGuide(ctx, vfx, W0, H0, TL) {
  const S = W0 / 1920;
  const clips = TL.shots.flatMap(s => s.clips.map(c => ({ ...c, shot: s })));
  const beats = TL.shots.flatMap(s => s.beats.map(b => ({ ...b, shot: s.id })));
  const plates = {};
  const plate = id => plates[id] || (plates[id] = new PLATES[id]());
  const shake = T => { let a = 0; for (const [t0, s, d] of [[9.2, 10, .5], [43.3, 26, .7], [13.9, 4, .3], [26.4, 6, .5]]) a += T > t0 && T < t0 + d ? s * (1 - (T - t0) / d) : 0; return a; };
  return T => {
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = '#000'; c.fillRect(0, 0, W0, H0);
    const clip = clips.find(k => T >= k.t0 && T < k.t1) || clips[clips.length - 1];
    const sh = shake(T);
    c.setTransform(S, 0, 0, S, Math.sin(T * 97) * sh * S, Math.cos(T * 83) * sh * S);
    c.save(); SCENES[clip.id](c, T - clip.t0, T); c.restore();
    // lớp hiệu ứng toán đúng mốc (hòa trộn Screen như khi ghép phim)
    c.setTransform(1, 0, 0, 1, 0, 0);
    const act = TL.lop_toan.filter(o => T >= o.t0 && T < o.t1);
    for (const o of act) {
      const lt = T - o.t0 + (o.vao || 0);
      const cv = vfx.draw(plate(o.lop), lt);
      const [cx, cy, sc] = o.vi_tri || [.5, .5, 1];
      const fade = Math.min(1, (T - o.t0) / .12, (o.t1 - T) / .15);
      c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = clamp(fade) * (o.manh ?? 1);
      c.drawImage(cv, cx * W0 - sc * W0 / 2, cy * H0 - sc * H0 / 2, sc * W0, sc * H0); c.restore();
    }
    // dải thông tin (chỉ có ở bản dựng thô)
    c.setTransform(S, 0, 0, S, 0, 0);
    const bar = 962;
    const g = c.createLinearGradient(0, bar - 40, 0, 1080); g.addColorStop(0, 'rgba(4,8,18,0)'); g.addColorStop(.3, 'rgba(4,8,18,.82)'); g.addColorStop(1, 'rgba(4,8,18,.92)');
    c.fillStyle = g; c.fillRect(0, bar - 40, 1920, 160);
    const s = clip.shot;
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillStyle = s.id % 2 ? '#8fd0ff' : '#ffcf6a'; c.font = `800 30px ${FONT}`; c.fillText(`SHOT ${s.id}`, 40, bar + 30);
    c.fillStyle = '#fff'; c.font = `800 30px ${FONT}`; c.fillText(`${s.ten.toUpperCase()} · ${s.ten_vi}`, 180, bar + 30);
    c.fillStyle = '#c9d3e2'; c.font = `600 22px ${FONT}`; c.fillText(`${clip.id} · ${clip.vao === 'NOI' ? 'NỐI tiếp khung cuối cú trước' : clip.vao === 'CAT' ? 'CẮT sang góc mới' : 'Mở cảnh'} · ${clip.may}`, 40, bar + 64);
    const cur = beats.filter(b => b.t <= T + 1e-6).pop();
    if (cur && T - cur.t < 1.6) { c.fillStyle = `rgba(255,255,255,${1 - prog(T - cur.t, 1.2, 1.6)})`; c.font = `600 22px ${FONT}`; c.fillText(`▸ ${cur.vi}`, 40, bar + 96); }
    c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = `500 30px ${MONO}`;
    const tc = x => `${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(2).padStart(5, '0')}`;
    c.fillText(`${tc(T)} / ${tc(TL.thoi_luong)}`, 1880, bar + 30);
    if (act.length) { c.fillStyle = '#ffe49a'; c.font = `600 20px ${FONT}`; c.fillText('Lớp toán: ' + [...new Set(act.map(o => o.lop))].join(' + '), 1880, bar + 64); }
    const slow = TL.quay_cham.find(q => T >= q.t0 && T < q.t1);
    if (slow) { c.fillStyle = '#ff9d5c'; c.font = `800 22px ${FONT}`; c.fillText('QUAY CHẬM · ' + slow.ly_do, 1880, bar + 96); }
    // thanh tiến độ: 8 shot, vạch cú máy, quay chậm, lớp toán
    const x0 = 40, x1 = 1880, y = bar - 18, X = t => x0 + (x1 - x0) * t / TL.thoi_luong;
    TL.shots.forEach(sh => { c.fillStyle = sh.id % 2 ? 'rgba(143,208,255,.45)' : 'rgba(255,207,106,.45)'; c.fillRect(X(sh.t0) + 1, y, X(sh.t1) - X(sh.t0) - 2, 8); });
    TL.quay_cham.forEach(q => { c.fillStyle = '#ff9d5c'; c.fillRect(X(q.t0), y - 6, X(q.t1) - X(q.t0), 4); });
    clips.forEach(k => { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(X(k.t0), y, 2, 8); });
    c.fillStyle = '#fff'; c.fillRect(X(T) - 2, y - 10, 4, 22);
    c.textAlign = 'left'; c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `600 18px ${FONT}`;
    c.fillText('BẢN DỰNG THÔ · canh nhịp, vị trí, góc máy — thay từng cú máy bằng clip AI', 30, 40);
  };
}
