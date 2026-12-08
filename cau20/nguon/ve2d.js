/* =====================================================================
   CÂU 20 · LỚP 2D DÙNG CHUNG CHO VIDEO (mở đầu + lời giải)
   Chữ, thẻ kính, viên nhãn, công thức MathJax (→ SVG → ảnh), nhãn chú thích, dấu đóng,
   nhận diện kênh, nguồn đề, mã QR. Cùng phong cách với Câu 6 và Câu 10.
   Mọi hàm vẽ lên ngữ cảnh hiện hành: setCtx(ctx) trước khi vẽ (lớp chính hoặc lớp phụ).
   ===================================================================== */
export const W = 1080, H = 1920, PI = Math.PI;
export const FONT = '"Be Vietnam Pro", system-ui, sans-serif', SERIF = '"Playfair Display", Georgia, serif', MONO = '"JetBrains Mono", monospace';
export const C = { ink: '#f4f0e8', ink2: '#cdc8be', ink3: '#958f86', gold: '#d6b97c', goldS: '#f1dcab', coral: '#ff7a68', pink: '#f4a3c0', ok: '#9fd8b0',
  ice: '#8fd0ff', red: '#ff5a48', violet: '#b9a6ff', sand: '#e6bf86' };
export const G_GOLD = [[0, '#bf9a56'], [.26, '#f7e8c3'], [.46, '#d8bb7e'], [.64, '#fff4d6'], [.82, '#c8a768'], [1, '#f1dcab']];
// màu trong công thức (MathJax 3: \color{#RRGGBB} là công tắc → bọc trong {} cho gọn phạm vi)
export const TX = { gold: 'F1DCAB', pink: 'F4A3C0', ok: '9FD8B0', coral: 'FF7A68', ice: '8FD0FF', violet: 'B9A6FF', ink2: 'CDC8BE' };
export const cg = (s, k = 'gold') => `{\\color{#${TX[k]}}{${s}}}`;
export const CREDIT = 'Anh Shiper Toán';

/* ---------- tiện ích ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const eOut = t => 1 - Math.pow(1 - t, 3);
export const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const eSine = t => -(Math.cos(PI * t) - 1) / 2;
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const fmt = (x, k = 0) => x.toFixed(k).replace('.', ',');
export const xf = (t, t0, d = .7) => ease(prog(t, t0 - d / 2, t0 + d / 2));         // 0 → 1 quanh mốc t0
export const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

export let ctx = null;
export function setCtx(c) { ctx = c; }

export function txt(s, x, y, o = {}) {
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
export function tw(s, o = {}) { ctx.save(); ctx.font = `${o.it ? 'italic ' : ''}${o.w || 600} ${o.size || 48}px ${o.font || FONT}`; ctx.letterSpacing = (o.ls || 0) + 'px'; const w = ctx.measureText(s).width; ctx.restore(); return w; }
export function rich(parts, x, y, base = {}) {
  const ws = parts.map(([s, o]) => tw(s, { ...base, ...o })), tot = ws.reduce((a, b) => a + b, 0);
  let cx = x - tot / 2;
  parts.forEach(([s, o], i) => { txt(s, cx, y, { ...base, ...o, align: 'left' }); cx += ws[i]; });
}
export function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
export function glassCard(x, y, w, h, o = {}) {
  const g = ctx; g.save(); g.globalAlpha = clamp(o.a ?? 1);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 18;
  rrect(x, y, w, h, o.r || 34); g.fillStyle = o.bg || 'rgba(14,13,15,.86)'; g.fill(); g.shadowColor = 'transparent';
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.4, 'rgba(255,255,255,.015)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  g.lineWidth = 2; g.strokeStyle = o.border || 'rgba(236,232,224,.16)'; g.stroke();
  if (o.goldTop) { const gl = g.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(214,185,124,0)'); gl.addColorStop(.5, o.topCol || 'rgba(241,220,171,.95)'); gl.addColorStop(1, 'rgba(214,185,124,0)'); g.strokeStyle = gl; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 60, y + 1); g.lineTo(x + w - 60, y + 1); g.stroke(); }
  g.restore();
}
export function pill(s, x, y, o = {}) {
  const size = o.size || 34, w = tw(s, { size, w: o.w || 700, font: o.font, ls: o.ls }) + size * 1.3, h = size * 1.75;
  ctx.save(); ctx.globalAlpha = clamp(o.a ?? 1); ctx.translate(x, y); if (o.sc) ctx.scale(o.sc, o.sc); if (o.rot) ctx.rotate(o.rot);
  rrect(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = o.bg || 'rgba(20,18,16,.85)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = o.border || C.gold; ctx.stroke();
  ctx.restore();
  txt(s, x, y + 1, { size, w: o.w || 700, font: o.font, fill: o.color || C.ink, a: o.a, sc: o.sc, rot: o.rot, ls: o.ls, shadow: false });
  return w;
}
// thẻ trượt lên: trả về [alpha, dy, scale]
export const appear = (t, t0, t1, d = .55) => { const p = eOut(prog(t, t0, t0 + d)), q = t1 ? ease(prog(t, t1 - .3, t1)) : 0; return [p * (1 - q), (1 - p) * 70 + q * -34, .9 + .1 * eBack(prog(t, t0, t0 + d))]; };

/* ---------- công thức: MathJax → SVG → ảnh vẽ lên canvas ---------- */
const MATH = new Map();
export const MATH_PENDING = [];
export function needMath(tex, col, fs) {
  const k = tex + '§' + col + '§' + fs;
  if (!MATH.has(k)) { MATH.set(k, null); MATH_PENDING.push([k, tex, col, fs]); }
  return MATH.get(k);
}
export async function buildMath() {
  await window.MathJax.startup.promise;
  const jobs = MATH_PENDING.splice(0).map(([k, tex, col, fs]) => new Promise(res => {
    let node;
    try { node = window.MathJax.tex2svg(tex, { display: false }); } catch (e) { console.log('MATH ERR', tex, e.message); res(); return; }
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
export function mlayout(s, o = {}) {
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
export function mdraw(L, x, y, o = {}) {            // y = đường chân chữ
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
export function mtext(s, x, y, o = {}) { const L = mlayout(s, o); mdraw(L, x, y + (L.asc - L.desc) / 2, o); return L; }   // y = tâm dòng

// thẻ công thức: các dòng hiện dần (trượt lên + rõ dần), thẻ cao dần theo số dòng — không có khung trống chờ sẵn
// rows: [{t, s, size, ms, col, mc, box: 'goldS'|'ok'|'coral'|'ice', tOut, align}]
export function fcard(t, y, rows, t1, o = {}) {
  const x = o.x ?? 90, w = o.w ?? 900;
  const [a, dy, sc] = appear(t, rows[0].t - .12, t1, .6);
  if (a <= .01) return 0;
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
  glassCard(x, y + dy, w, hh, { a, goldTop: true, topCol: o.topCol, border: o.border });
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
  return hh;
}
// nhãn có khung + đường dẫn tới điểm (đường dẫn không cắt qua chữ)
export function callout(px, py, dx, dy, s, t0, t, o = {}) {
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
export function dot(X, Y, col, r = 9, a = 1, halo = 0) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a);
  if (halo > 0) { const gr = g.createRadialGradient(X, Y, 0, X, Y, r * 4.5); gr.addColorStop(0, hexA(col, .5 * halo)); gr.addColorStop(1, hexA(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r * 4.5, 0, 7); g.fill(); }
  g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
  g.shadowBlur = 0; g.lineWidth = 2.5; g.strokeStyle = '#0b0b0d'; g.stroke();
  g.restore();
}
export function stampTxt(s, x, y, t, t0, t1, o = {}) {
  if (t < t0 || t > t1) return;
  const inP = prog(t, t0, t0 + .22), outP = prog(t, t1 - .3, t1);
  txt(s, x, y, { size: o.size || 120, w: 800, fill: o.fill || '#ff4a3a', stroke: '#ffffff', sw: o.sw || 12, rot: o.rot ?? -.12, sc: lerp(1.9, 1, eBack(inP)) * (1 - .3 * outP), a: clamp(inP * 4) * (1 - outP), blur: 30 });
}
export function chipM(X, Y, s, a, o = {}) {                       // viên nhãn có công thức
  if (a <= .01) return;
  const L = mlayout(s, { size: o.size || 28, ms: o.ms || 32, color: o.col || C.ink2, mc: o.mc || C.goldS, w: 500, hl: o.hl });
  const w = L.tw + 40, h = L.asc + L.desc + 20;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(X, Y); if (o.sc) ctx.scale(o.sc, o.sc); ctx.translate(-X, -Y);
  rrect(X - w / 2, Y - h / 2, w, h, h / 2); ctx.fillStyle = o.bg || 'rgba(14,13,15,.88)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = o.border || 'rgba(241,220,171,.45)'; ctx.stroke();
  mdraw(L, X, Y - h / 2 + 10 + L.asc, { a: 1 });
  ctx.restore();
  return w;
}
export function arrowHead(X, Y, ang, col, a, s = 16) {
  if (a <= .01) return;
  const g = ctx; g.save(); g.globalAlpha = clamp(a); g.fillStyle = col; g.translate(X, Y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-s, -s * .55); g.lineTo(-s * .72, 0); g.lineTo(-s, s * .55); g.closePath(); g.fill(); g.restore();
}
export function flash(t, t0, d, col, amax) { const p = prog(t, t0, t0 + d); if (t < t0 || p >= 1) return; ctx.save(); ctx.globalAlpha = amax * (1 - p); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); }
export function shakeOf(t, SHAKES) {
  let sx = 0, sy = 0;
  for (const [t0, A] of SHAKES) { const d = t - t0; if (d < 0 || d > .6) continue; const a = A * Math.exp(-d * 7.5), n = Math.floor(t * 60); sx += (hash(n + t0 * 13) - .5) * 2 * a; sy += (hash(n + 7 + t0 * 17) - .5) * 2 * a; }
  return [sx, sy];
}
// tia lấp lánh bung ra quanh (x, y) từ thời điểm t0
export function sparkle(t, t0, x, y, n = 26, spd = 1) {
  for (let i = 0; i < n; i++) {
    const life = .9, tt = t - t0 - hash(i) * .25; if (tt < 0 || tt > life) continue;
    const an = hash(i * 3.1) * 2 * PI, sp = (260 + 320 * hash(i * 5.7)) * spd, X = x + Math.cos(an) * sp * tt, Y = y + Math.sin(an) * sp * tt * .6;
    ctx.save(); ctx.globalAlpha = 1 - tt / life; ctx.fillStyle = i % 3 ? C.goldS : '#fff8e6'; ctx.translate(X, Y); ctx.rotate(an + tt * 6);
    ctx.fillRect(-7, -2, 14, 4); ctx.fillRect(-2, -7, 4, 14); ctx.restore();
  }
}

/* ---------- nhận diện: biểu tượng quỹ đạo + tên ---------- */
export function orbMark(x, y, s, a, t) {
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
export function brand(x, y, a, t, sc = 1) {
  if (a <= .01) return;
  orbMark(x + 26 * sc, y, 24 * sc, a, t);
  txt('Nguyễn Hữu', x + 68 * sc, y + 1, { size: 36 * sc, w: 300, align: 'left', a, ls: .5 });
  const w = tw('Nguyễn Hữu ', { size: 36 * sc, w: 300, ls: .5 });
  txt('Nhân', x + 68 * sc + w, y - 1, { size: 42 * sc, w: 400, it: true, font: SERIF, gold: true, align: 'left', a });
}
// nguồn đề bài: góc trên bên phải, hiện suốt video
export function credit(a, y = 134) {
  if (a <= .01) return;
  const x = W - 56;
  txt(CREDIT, x, y, { size: 26, w: 600, fill: C.goldS, align: 'right', a });
  txt('Nguồn đề: ', x - tw(CREDIT, { size: 26, w: 600 }), y, { size: 26, w: 400, fill: C.ink2, align: 'right', a });
}

/* ---------- mã QR (mắt định vị giữ lõi đen, viền vàng mảnh; giữa mã là biểu tượng ngọn núi) ---------- */
function inFinder(r, c, n) { return (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8); }
export function drawQR(g, x, y, size, logo = true, fk = .92) {
  const QR = window.QRDATA;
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
    const by = ly + s * .26;
    const cgr = g.createLinearGradient(lx - s * .3, 0, lx + s * .3, 0); G_GOLD.forEach(([p, c]) => cgr.addColorStop(p, c));
    g.strokeStyle = cgr; g.beginPath(); g.moveTo(lx - s * .36, by); g.lineTo(lx, ly - s * .34); g.lineTo(lx + s * .36, by); g.stroke();   // ngọn núi
    g.strokeStyle = C.ice; g.lineWidth = s * .06; g.beginPath(); g.ellipse(lx, by, s * .36, s * .09, 0, .15, PI - .15); g.stroke();          // đi vòng chân núi
    g.strokeStyle = '#f1dcab'; g.setLineDash([s * .07, s * .06]); g.beginPath(); g.moveTo(lx + s * .2, by + s * .07); g.lineTo(lx + s * .1, ly - s * .07); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.coral; g.beginPath(); g.arc(lx + s * .09, ly - s * .1, s * .05, 0, 7); g.fill();                                       // điểm B
  }
  g.restore();
}
