/* =====================================================================
   Khảo sát hàm số — giao diện: ô nhập, lời giải, bảng biến thiên, đồ thị
   ===================================================================== */
import { analyze, parse, show, ParseError } from './math.js';

const $ = (s, r = document) => r.querySelector(s);
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MINUS = '−';

const EXAMPLES = [
    ['x^3 - 3x + 1', 'x³ − 3x + 1'],
    ['-x^4 + 2x^2 + 3', '−x⁴ + 2x² + 3'],
    ['(2x + 1)/(x - 1)', '(2x + 1)/(x − 1)'],
    ['(x^2 - 2x + 2)/(x - 1)', '(x² − 2x + 2)/(x − 1)'],
    ['x*e^x', 'x·eˣ'],
    ['ln(x)/x', 'ln x / x'],
    ['sqrt(4 - x^2)', '√(4 − x²)'],
    ['sin x + cos x', 'sin x + cos x']
];
const DEFAULT = EXAMPLES[0][0];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* số thập phân kiểu Việt Nam */
function num(v, d = 3) {
    if (!isFinite(v)) return v > 0 ? '+∞' : MINUS + '∞';
    let s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s.replace('-', MINUS).replace('.', ',');
}

/* giá trị dạng chữ (−3π/4, (9 + 4√6)/9, 1/e…) → HTML có phân số xếp tầng */
function valueHtml(t) {
    if (t == null) return '';
    let s = String(t);
    if (s.startsWith('≈ ')) return esc(s);
    let depth = 0, idx = -1;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '(') depth++;
        else if (c === ')') depth--;
        else if (c === '/' && depth === 0) {
            idx = i;
            break;
        }
    }
    if (idx < 0) return esc(s);
    let top = s.slice(0, idx), bot = s.slice(idx + 1);
    let sign = '';
    if (top.startsWith(MINUS) && !top.includes(' ')) {
        sign = MINUS;
        top = top.slice(1);
    }
    const strip = (x) => (x.startsWith('(') && x.endsWith(')') ? x.slice(1, -1) : x);
    return `${sign}<span class="fr"><span class="fr-n">${esc(strip(top))}</span><span class="fr-d">${esc(strip(bot))}</span></span>`;
}

/* ---------------------------------------------------------------------
   Thông báo nhỏ, giao diện sáng / tối, thanh trên
   --------------------------------------------------------------------- */
let toastTimer = 0;
function toast(msg, ms = 2200) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), ms);
}

function setThemeColor() {
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', root.getAttribute('data-theme') === 'light' ? '#f3efe7' : '#0a0a0b');
}
$('#themeToggle').addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try {
        localStorage.setItem('nhn-theme', next);
    } catch (e) {
        /* chế độ riêng tư */
    }
    setThemeColor();
});
setThemeColor();

const bar = $('.bar');
const onScroll = () => bar.classList.toggle('is-scrolled', scrollY > 150);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (e2) {
            ok = false;
        }
        ta.remove();
        return ok;
    }
}

/* ---------------------------------------------------------------------
   Bảng biến thiên (HTML + mũi tên SVG vẽ theo vị trí thật của các giá trị)
   --------------------------------------------------------------------- */
function buildBBT(table) {
    const { cols, segs } = table;
    const wrap = document.createElement('div');
    wrap.className = 'bbt-wrap';
    const g = document.createElement('div');
    g.className = 'bbt';
    g.setAttribute('role', 'img');
    wrap.appendChild(g);

    const tracks = ['auto'];
    cols.forEach((c, i) => {
        tracks.push('minmax(var(--bc, 58px), auto)');
        if (i < segs.length) tracks.push(segs[i].sign === 'gap' ? 'minmax(var(--bg-gap, 44px), 0.5fr)' : 'minmax(var(--bs, 64px), 1fr)');
    });
    g.style.gridTemplateColumns = tracks.join(' ');

    const cell = (row, colIdx, cls, html) => {
        const d = document.createElement('div');
        d.className = 'bbt__cell ' + cls;
        d.style.gridRow = String(row);
        d.style.gridColumn = String(colIdx);
        if (html != null) d.innerHTML = html;
        g.appendChild(d);
        return d;
    };
    cell(1, 1, 'bbt__lab bbt__row-x', '<i>x</i>');
    cell(2, 1, 'bbt__lab bbt__row-d', '<i>y</i>′');
    cell(3, 1, 'bbt__lab', '<i>y</i>');

    const last = cols.length - 1;
    const segSign = (i) => (segs[i] && segs[i].sign !== 'gap' ? segs[i].sign : null);
    const place = (val, sIn, sOut) => {
        if (val && val.text === '+∞') return 't';
        if (val && val.text === MINUS + '∞') return 'b';
        if (sIn && sOut) {
            if (sIn === '+' && sOut === '−') return 't';
            if (sIn === '−' && sOut === '+') return 'b';
            return 'm';
        }
        if (sOut) return sOut === '+' ? 'b' : sOut === '−' ? 't' : 'm';
        if (sIn) return sIn === '+' ? 't' : sIn === '−' ? 'b' : 'm';
        return 'm';
    };
    const valEls = []; // [{ left: el, right: el }] theo cột
    const aria = [];

    cols.forEach((c, i) => {
        const gc = 2 + i * 2;
        const sIn = segSign(i - 1), sOut = segSign(i);
        const isBreak = c.kind === 'break';
        // đầu mút hở (hàm không xác định tại đó): vạch kép ở mép trong của cột
        const openL = c.kind === 'end' && c.closed === false && !!c.r && !c.l;
        const openR = c.kind === 'end' && c.closed === false && !!c.l && !c.r;
        cell(1, gc, 'bbt__row-x', valueHtml(c.xText));
        const dCls = isBreak || openL || openR || c.yp === '‖' ? 'bbt__row-d bbt__bar' : 'bbt__row-d';
        cell(2, gc, dCls, c.yp === '0' ? '0' : '');
        const yc = cell(3, gc, 'bbt__ycol' + (isBreak || openL || openR ? ' is-break' : ''), null);
        const mkVal = (val, cls) => {
            const w = document.createElement('div');
            w.className = 'bbt__v ' + cls;
            const s = document.createElement('span');
            s.className = 'bbt__val';
            s.innerHTML = valueHtml(val ? val.text : '');
            w.appendChild(s);
            yc.appendChild(w);
            return s;
        };
        if (isBreak) {
            const L = mkVal(c.l, 'l ' + place(c.l, sIn, null));
            const sep = document.createElement('span');
            sep.className = 'bbt__sep';
            yc.appendChild(sep);
            const R = mkVal(c.r, 'r ' + place(c.r, null, sOut));
            valEls.push({ left: L, right: R });
            aria.push(`x = ${c.xText}: ${c.hole ? 'điểm khuyết' : 'không xác định'}, giới hạn trái ${c.l.text}, phải ${c.r.text}`);
        } else if (openL || openR) {
            // đầu mút hở: vạch kép ngay dưới giá trị x, giá trị (giới hạn) nằm phía trong khoảng
            const v = c.l || c.r;
            const sep = document.createElement('span');
            sep.className = 'bbt__sep';
            let el;
            if (openL) {
                mkVal(null, 'l m');
                yc.appendChild(sep);
                el = mkVal(v, 'r ' + place(v, null, sOut));
            } else {
                el = mkVal(v, 'l ' + place(v, sIn, null));
                yc.appendChild(sep);
                mkVal(null, 'r m');
            }
            valEls.push({ left: el, right: el });
            aria.push(`x = ${c.xText}: không xác định, giới hạn ${v ? v.text : ''}`);
        } else {
            const v = c.l || c.r;
            const pos = place(v, sIn, sOut);
            const el = mkVal(v, pos);
            valEls.push({ left: el, right: el });
            aria.push(`x = ${c.xText}: y ${i === 0 || i === last ? (c.kind === 'inf' ? 'dần tới' : '=') : '='} ${v ? v.text : ''}`);
        }
        if (i < segs.length) {
            const s = segs[i].sign;
            const sc = gc + 1;
            if (s === 'gap') {
                cell(1, sc, 'bbt__row-x bbt__gap', '');
                cell(2, sc, 'bbt__row-d bbt__gap', '');
                cell(3, sc, 'bbt__gap', '');
            } else {
                cell(1, sc, 'bbt__row-x', '');
                cell(2, sc, 'bbt__row-d bbt__seg ' + (s === '+' ? 'is-plus' : s === '−' ? 'is-minus' : ''), s === '0' ? '0' : s);
                cell(3, sc, '', '');
            }
        }
    });
    g.setAttribute(
        'aria-label',
        'Bảng biến thiên. ' +
            aria.join('; ') +
            '. Dấu y′ trên các khoảng: ' +
            segs
                .filter((s) => s.sign !== 'gap')
                .map((s) => s.sign)
                .join(', ')
    );

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'bbt__arrows');
    svg.setAttribute('aria-hidden', 'true');
    g.appendChild(svg);

    function drawArrows() {
        const box = g.getBoundingClientRect();
        if (!box.width) return;
        svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
        let out = '';
        segs.forEach((s, i) => {
            if (s.sign === 'gap') return;
            const A = valEls[i].right.getBoundingClientRect(), B = valEls[i + 1].left.getBoundingClientRect();
            const x1 = A.right - box.left + 6, y1 = A.top + A.height / 2 - box.top;
            const x2 = B.left - box.left - 6, y2 = B.top + B.height / 2 - box.top;
            if (x2 - x1 < 8) return;
            const ang = Math.atan2(y2 - y1, x2 - x1);
            const hx = x2 - Math.cos(ang) * 1.5, hy = y2 - Math.sin(ang) * 1.5;
            const L = 8, Wd = 3.6;
            const bx = hx - Math.cos(ang) * L, by = hy - Math.sin(ang) * L;
            const px = -Math.sin(ang) * Wd, py = Math.cos(ang) * Wd;
            out += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)}"/>`;
            out += `<path class="head" d="M${hx.toFixed(1)} ${hy.toFixed(1)} L${(bx + px).toFixed(1)} ${(by + py).toFixed(1)} L${(bx - px).toFixed(1)} ${(by - py).toFixed(1)} Z"/>`;
        });
        svg.innerHTML = out;
    }
    const ro = new ResizeObserver(() => drawArrows());
    ro.observe(g);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawArrows);
    wrap._dispose = () => ro.disconnect();
    return wrap;
}

function bbtText(table) {
    const { cols, segs } = table;
    const xs = [], ds = [], ys = [];
    cols.forEach((c, i) => {
        xs.push(c.xText);
        ds.push(c.yp === '0' ? '0' : c.yp ? '||' : '');
        if (c.kind === 'break') ys.push(`${c.l.text} || ${c.r.text}`);
        else ys.push((c.l || c.r)?.text ?? '');
        if (i < segs.length) {
            const s = segs[i].sign;
            xs.push('');
            ds.push(s === 'gap' ? '///' : s);
            ys.push(s === '+' ? '↗' : s === '−' ? '↘' : s === 'gap' ? '///' : '→');
        }
    });
    const w = xs.map((_, i) => Math.max(xs[i].length, ds[i].length, ys[i].length, 1) + 2);
    const line = (lab, arr) => lab + ' | ' + arr.map((t, i) => t.padStart(Math.ceil((w[i] + t.length) / 2)).padEnd(w[i])).join('');
    return [line('x ', xs), line("y'", ds), line('y ', ys)].join('\n');
}

/* ---------------------------------------------------------------------
   Đồ thị (canvas 2D)
   --------------------------------------------------------------------- */
function niceStep(range, px, target = 76) {
    const raw = (range * target) / Math.max(px, 1);
    const mag = 10 ** Math.floor(Math.log10(raw));
    const n = raw / mag;
    return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}
function piLabel(k, q) {
    // k·π/q, rút gọn
    const g = (a, b) => (b ? g(b, a % b) : Math.abs(a));
    const d = g(k, q);
    k /= d;
    q /= d;
    if (k === 0) return '0';
    const s = k < 0 ? MINUS : '';
    const a = Math.abs(k);
    return s + (a === 1 ? '' : a) + 'π' + (q === 1 ? '' : '/' + q);
}

const HINT = matchMedia('(pointer: coarse)').matches
    ? 'Chạm rồi kéo ngang trên đồ thị để xem tọa độ và tiếp tuyến · chụm hai ngón để phóng to.'
    : 'Rê chuột trên đồ thị để xem tọa độ và tiếp tuyến · kéo để di chuyển, cuộn để phóng to.';

function createGraph(canvas, readEl) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    let R = null;
    let view = { x0: -5, x1: 5, y0: -5, y1: 5 };
    let moved = false;
    let trace = null;
    let reveal = 1, revealRaf = 0;
    let C = {};

    const X = (x) => ((x - view.x0) / (view.x1 - view.x0)) * W;
    const Y = (y) => H - ((y - view.y0) / (view.y1 - view.y0)) * H;
    const IX = (px) => view.x0 + (px / W) * (view.x1 - view.x0);
    const IY = (py) => view.y0 + ((H - py) / H) * (view.y1 - view.y0);

    function readColors() {
        const cs = getComputedStyle(root);
        const v = (n) => cs.getPropertyValue(n).trim();
        C = { ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line'), line2: v('--line-2'), gold: v('--gold'), goldS: v('--gold-strong'), asym: v('--asym'), bg: v('--bg') };
    }

    function fit() {
        if (!R) return;
        let { x0, x1, y0, y1 } = R.view;
        const sx = W / (x1 - x0), sy = H / (y1 - y0);
        const ratio = sx / sy;
        if (ratio > 1 / 2.2 && ratio < 2.2) {
            const s = Math.min(sx, sy);
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            x0 = cx - W / s / 2;
            x1 = cx + W / s / 2;
            y0 = cy - H / s / 2;
            y1 = cy + H / s / 2;
        }
        view = { x0, x1, y0, y1 };
        moved = false;
    }

    function resize() {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const oldW = W, oldH = H;
        dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        W = r.width;
        H = r.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        if (!moved || !oldW) fit();
        else {
            // giữ tỉ lệ (đơn vị / điểm ảnh) và tâm khi khung đổi kích thước
            const ux = (view.x1 - view.x0) / oldW, uy = (view.y1 - view.y0) / oldH;
            const cx = (view.x0 + view.x1) / 2, cy = (view.y0 + view.y1) / 2;
            view = { x0: cx - (ux * W) / 2, x1: cx + (ux * W) / 2, y0: cy - (uy * H) / 2, y1: cy + (uy * H) / 2 };
        }
        draw();
    }

    /* ---- vẽ ---- */
    function fmtTick(v, step) {
        if (Math.abs(v) < step * 1e-6) return '0';
        const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
        return num(v, Math.min(d, 6));
    }
    function grid() {
        const piMode = !!(R && R.periodic);
        let sx;
        let piQ = 0;
        if (piMode) {
            const raw = ((view.x1 - view.x0) * 76) / W;
            const opts = [6, 4, 2, 1, 0.5, 0.25];
            let best = opts[0];
            for (const q of opts) if (Math.abs(Math.log(Math.PI / q / raw)) < Math.abs(Math.log(Math.PI / best / raw))) best = q;
            piQ = best;
            sx = Math.PI / best;
        } else sx = niceStep(view.x1 - view.x0, W);
        const sy = niceStep(view.y1 - view.y0, H);
        ctx.lineWidth = 1;
        // lưới phụ
        ctx.strokeStyle = C.line;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        for (let x = Math.ceil(view.x0 / (sx / 2)) * (sx / 2); x <= view.x1; x += sx / 2) {
            const p = Math.round(X(x)) + 0.5;
            ctx.moveTo(p, 0);
            ctx.lineTo(p, H);
        }
        for (let y = Math.ceil(view.y0 / (sy / 2)) * (sy / 2); y <= view.y1; y += sy / 2) {
            const p = Math.round(Y(y)) + 0.5;
            ctx.moveTo(0, p);
            ctx.lineTo(W, p);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        // lưới chính
        ctx.strokeStyle = C.line2;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        for (let x = Math.ceil(view.x0 / sx) * sx; x <= view.x1; x += sx) {
            const p = Math.round(X(x)) + 0.5;
            ctx.moveTo(p, 0);
            ctx.lineTo(p, H);
        }
        for (let y = Math.ceil(view.y0 / sy) * sy; y <= view.y1; y += sy) {
            const p = Math.round(Y(y)) + 0.5;
            ctx.moveTo(0, p);
            ctx.lineTo(W, p);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;

        // trục
        const ax = Math.min(Math.max(Y(0), 0), H), ay = Math.min(Math.max(X(0), 0), W);
        ctx.strokeStyle = C.ink3;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (Y(0) >= 0 && Y(0) <= H) {
            ctx.moveTo(0, Math.round(ax) + 0.5);
            ctx.lineTo(W, Math.round(ax) + 0.5);
        }
        if (X(0) >= 0 && X(0) <= W) {
            ctx.moveTo(Math.round(ay) + 0.5, 0);
            ctx.lineTo(Math.round(ay) + 0.5, H);
        }
        ctx.stroke();
        ctx.fillStyle = C.ink3;
        // mũi tên trục
        if (Y(0) >= 0 && Y(0) <= H) {
            ctx.beginPath();
            ctx.moveTo(W - 2, ax + 0.5);
            ctx.lineTo(W - 10, ax - 3.5);
            ctx.lineTo(W - 10, ax + 4.5);
            ctx.fill();
        }
        if (X(0) >= 0 && X(0) <= W) {
            ctx.beginPath();
            ctx.moveTo(ay + 0.5, 2);
            ctx.lineTo(ay - 3.5, 10);
            ctx.lineTo(ay + 4.5, 10);
            ctx.fill();
        }
        // nhãn số
        ctx.font = '11.5px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = C.ink3;
        const labY = Math.min(Math.max(ax + 15, 14), H - 6);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        for (let x = Math.ceil(view.x0 / sx) * sx; x <= view.x1; x += sx) {
            if (Math.abs(x) < sx * 1e-6) continue;
            const p = X(x);
            if (p < 14 || p > W - 14) continue;
            const t = piMode ? piLabel(Math.round(x / sx), piQ) : fmtTick(x, sx);
            ctx.fillText(t, p, labY);
        }
        ctx.textAlign = ay > W - 40 ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        const labX = ay > W - 40 ? ay - 7 : Math.max(ay + 7, 6);
        for (let y = Math.ceil(view.y0 / sy) * sy; y <= view.y1; y += sy) {
            if (Math.abs(y) < sy * 1e-6) continue;
            const p = Y(y);
            if (p < 12 || p > H - 12) continue;
            ctx.fillText(fmtTick(y, sy), labX, p);
        }
        // tên trục
        ctx.font = 'italic 15px "Playfair Display", Georgia, serif';
        ctx.fillStyle = C.ink2;
        if (Y(0) >= 0 && Y(0) <= H) {
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillText('x', W - 8, ax - 6);
        }
        if (X(0) >= 0 && X(0) <= W) {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('y', ay + 9, 4);
            if (Y(0) >= 0 && Y(0) <= H) {
                ctx.textAlign = 'right';
                ctx.fillText('O', ay - 5, ax + 3);
            }
        }
    }

    function asymptotes() {
        if (!R) return;
        ctx.save();
        ctx.strokeStyle = C.asym;
        ctx.fillStyle = C.asym;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([6, 5]);
        ctx.font = '12px "Be Vietnam Pro", system-ui, sans-serif';
        for (const v of R.asym.v) {
            const p = X(v.x);
            if (p < -2 || p > W + 2) continue;
            ctx.beginPath();
            ctx.moveTo(p, 0);
            ctx.lineTo(p, H);
            ctx.stroke();
            const nearTools = p > W - 120;
            ctx.textAlign = nearTools ? 'right' : 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(`x = ${v.text}`, p + (nearTools ? -6 : 6), Math.abs(p - X(0)) < 3 ? 30 : 8);
        }
        for (const h of R.asym.h) {
            const p = Y(h.y);
            if (p < -2 || p > H + 2) continue;
            ctx.beginPath();
            ctx.moveTo(0, p);
            ctx.lineTo(W, p);
            ctx.stroke();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`y = ${shortNum(h.y)}`, 8, p - 4);
        }
        for (const o of R.asym.o) {
            ctx.beginPath();
            ctx.moveTo(0, Y(o.a * view.x0 + o.b));
            ctx.lineTo(W, Y(o.a * view.x1 + o.b));
            ctx.stroke();
            // nhãn đặt tránh cụm nút phóng to / thu nhỏ ở góc trên bên phải
            let lx = W - 12, ly = Y(o.a * IX(lx) + o.b);
            if (ly < 170) {
                lx = W - 64;
                ly = Y(o.a * IX(lx) + o.b);
            }
            if (ly > 16 && ly < H - 8) {
                ctx.textAlign = 'right';
                ctx.textBaseline = o.a > 0 ? 'top' : 'bottom';
                ctx.fillText(`y = ${o.text.text}`, lx, ly + (o.a > 0 ? 8 : -8));
            }
        }
        ctx.restore();
    }
    const shortNum = (v) => {
        const t = R.table ? R.table.cols.flatMap((c) => [c.l, c.r]).find((q) => q && isFinite(q.v) && Math.abs(q.v - v) < 1e-9) : null;
        return t ? t.text : num(v);
    };

    function curve() {
        if (!R) return;
        const f = R.f;
        const xEnd = view.x0 + (view.x1 - view.x0) * reveal;
        const vas = R.asym.v.map((v) => v.x);
        const step = 1 / 1.5;
        const lim = (py) => Math.max(-4 * H, Math.min(5 * H, py));
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = C.gold;
        ctx.shadowBlur = root.getAttribute('data-theme') === 'light' ? 0 : 8;
        ctx.beginPath();
        let px = null, py = null, pxv = null, pyv = null, down = false;
        const edge = (a, b, toFinite) => {
            // biên miền xác định giữa a và b
            for (let k = 0; k < 40; k++) {
                const m = (a + b) / 2;
                if (isFinite(f(m)) === toFinite) b = m;
                else a = m;
            }
            return toFinite ? b : a;
        };
        for (let sx = 0; sx <= W + step; sx += step) {
            const x = Math.min(IX(sx), xEnd);
            const y = f(x);
            const ok = isFinite(y);
            if (!ok) {
                if (down && pxv != null) {
                    const e = edge(pxv, x, false);
                    const ye = f(e);
                    if (isFinite(ye)) ctx.lineTo(X(e), lim(Y(ye)));
                }
                down = false;
                pxv = x;
                pyv = null;
                if (x >= xEnd) break;
                continue;
            }
            const cy = lim(Y(y));
            const cx = X(x);
            let brk = !down;
            if (down && vas.some((a) => a > pxv && a <= x)) brk = true;
            if (down && Math.abs(cy - py) > H * 1.6) brk = true;
            if (brk) {
                if (!down && pxv != null && pyv == null && sx > 0) {
                    // vừa vào miền xác định: bắt đầu đúng tại biên
                    const e = edge(pxv, x, true);
                    const ye = f(e);
                    if (isFinite(ye)) {
                        ctx.moveTo(X(e), lim(Y(ye)));
                        ctx.lineTo(cx, cy);
                    } else ctx.moveTo(cx, cy);
                } else ctx.moveTo(cx, cy);
            } else ctx.lineTo(cx, cy);
            down = true;
            px = cx;
            py = cy;
            pxv = x;
            pyv = y;
            if (x >= xEnd) break;
        }
        ctx.stroke();
        ctx.restore();
        void px;
    }

    function dot(x, y, fill, r = 4) {
        const cx = X(x), cy = Y(y);
        if (cx < -10 || cx > W + 10 || cy < -10 || cy > H + 10) return null;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (fill === 'hole') {
            ctx.fillStyle = C.bg;
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = C.gold;
            ctx.stroke();
        } else {
            ctx.fillStyle = fill;
            ctx.fill();
        }
        return [cx, cy];
    }
    function marks() {
        if (!R || reveal < 1) return;
        const m = R.marks;
        ctx.save();
        for (const o of m.ox) dot(o.x, 0, C.ink2, 3);
        if (m.oy) dot(0, m.oy.y, C.ink2, 3);
        ctx.font = '12px "Be Vietnam Pro", system-ui, sans-serif';
        for (const e of m.extrema) {
            const p = dot(e.x, e.y, C.goldS, 4.5);
            if (!p) continue;
            const label = `${e.type === 'max' ? 'CĐ' : 'CT'} (${e.xText}; ${e.yText})`;
            ctx.textAlign = 'center';
            const above = e.type === 'max';
            ctx.textBaseline = above ? 'bottom' : 'top';
            const tw = ctx.measureText(label).width;
            const lx = Math.min(Math.max(p[0], tw / 2 + 6), W - tw / 2 - 52);
            const ly = p[1] + (above ? -10 : 10);
            ctx.fillStyle = C.bg;
            ctx.globalAlpha = 0.72;
            ctx.fillRect(lx - tw / 2 - 4, above ? ly - 16 : ly - 1, tw + 8, 17);
            ctx.globalAlpha = 1;
            ctx.fillStyle = C.ink;
            ctx.fillText(label, lx, ly);
        }
        for (const h of m.holes) dot(h.x, h.y, 'hole', 4.5);
        ctx.restore();
    }

    function tracer() {
        if (!R || trace == null || reveal < 1) return;
        const x = trace.x;
        const y = R.f(x);
        if (!isFinite(y)) return;
        const cx = X(x), cy = Y(y);
        ctx.save();
        ctx.strokeStyle = C.ink3;
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, H);
        ctx.stroke();
        ctx.setLineDash([]);
        const m = R.df(x);
        if (isFinite(m) && Math.abs(m) < 1e6) {
            ctx.strokeStyle = C.ink;
            ctx.globalAlpha = 0.75;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, Y(y + m * (view.x0 - x)));
            ctx.lineTo(W, Y(y + m * (view.x1 - x)));
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = C.gold;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = C.bg;
        ctx.stroke();
        ctx.restore();
    }

    function draw() {
        if (!W) return;
        readColors();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        grid();
        asymptotes();
        curve();
        marks();
        tracer();
    }

    /* ---- đọc tọa độ + tiếp tuyến ---- */
    function readout() {
        if (!R || trace == null) {
            readEl.innerHTML = `<span class="graph__hint">${HINT}</span>`;
            return;
        }
        const x = trace.x, y = R.f(x);
        if (!isFinite(y)) {
            readEl.innerHTML = `<span><i>x</i> = <b>${trace.label || num(x)}</b></span><span class="graph__hint">Hàm số không xác định tại đây.</span>`;
            return;
        }
        const m = R.df(x);
        const xs = trace.label || num(x);
        const ys = trace.yLabel || num(y);
        let tan = '';
        if (isFinite(m) && Math.abs(m) < 1e6) {
            const b = y - m * x;
            const mm = Math.abs(m) < 5e-10 ? 0 : m;
            const bs = Math.abs(b) < 5e-10 ? '' : (b < 0 ? ' − ' : ' + ') + num(Math.abs(b));
            const eq = mm === 0 ? `<i>y</i> = ${num(y)}` : `<i>y</i> = ${num(mm) === '1' ? '' : num(mm) === MINUS + '1' ? MINUS : num(mm)}<i>x</i>${bs}`;
            tan = `<span class="tan">Tiếp tuyến: ${eq}</span>`;
        } else tan = '<span class="graph__hint">Không có tiếp tuyến xác định (y′ không tồn tại).</span>';
        const tag = trace.tag ? `<span class="tan">${trace.tag}</span>` : '';
        readEl.innerHTML = `${tag}<span><i>x</i> = <b>${xs}</b></span><span><i>y</i> = <b>${ys}</b></span><span><i>y</i>′ = <b>${isFinite(m) ? num(Math.abs(m) < 5e-10 ? 0 : m) : '—'}</b></span>${tan}`;
    }

    function setTrace(px) {
        if (!R) return;
        let x = IX(px);
        let snap = null;
        const cand = [];
        for (const e of R.marks.extrema) cand.push({ x: e.x, tag: e.type === 'max' ? 'Điểm cực đại' : 'Điểm cực tiểu', label: e.xText, yLabel: e.yText });
        for (const o of R.marks.ox) cand.push({ x: o.x, tag: 'Giao với Ox', label: o.text, yLabel: '0' });
        if (R.marks.oy) cand.push({ x: 0, tag: 'Giao với Oy', label: '0', yLabel: R.marks.oy.text.replace(/^\(0; |\)$/g, '') });
        for (const c of cand) if (Math.abs(X(c.x) - px) < 9 && (!snap || Math.abs(X(c.x) - px) < Math.abs(X(snap.x) - px))) snap = c;
        trace = snap ? { ...snap } : { x };
        draw();
        readout();
    }

    /* ---- tương tác ---- */
    const pts = new Map();
    let pan = null, pinch = null;
    const local = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    function zoomAt(px, py, k) {
        const x = IX(px), y = IY(py);
        view = { x0: x + (view.x0 - x) * k, x1: x + (view.x1 - x) * k, y0: y + (view.y0 - y) * k, y1: y + (view.y1 - y) * k };
        moved = true;
        draw();
    }
    canvas.addEventListener('pointerdown', (e) => {
        const p = local(e);
        pts.set(e.pointerId, p);
        if (e.pointerType === 'mouse') {
            if (e.button !== 0) return;
            pan = { ...p, v: { ...view } };
            canvas.classList.add('is-grabbing');
            canvas.setPointerCapture(e.pointerId);
        } else if (pts.size === 1) {
            setTrace(p.x);
        } else if (pts.size === 2) {
            const [a, b] = [...pts.values()];
            pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: { ...view } };
            trace = null;
            readout();
        }
    });
    canvas.addEventListener('pointermove', (e) => {
        const p = local(e);
        if (e.pointerType === 'mouse') {
            if (pan) {
                const dx = ((p.x - pan.x) / W) * (pan.v.x1 - pan.v.x0), dy = ((p.y - pan.y) / H) * (pan.v.y1 - pan.v.y0);
                view = { x0: pan.v.x0 - dx, x1: pan.v.x1 - dx, y0: pan.v.y0 + dy, y1: pan.v.y1 + dy };
                moved = true;
                draw();
            } else setTrace(p.x);
            return;
        }
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, p);
        if (pts.size === 1) setTrace(p.x);
        else if (pts.size === 2 && pinch) {
            const [a, b] = [...pts.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            const k = pinch.d / d;
            const v = pinch.v;
            // giữ điểm dưới tâm hai ngón ban đầu đi theo tâm hiện tại
            const ax = v.x0 + (pinch.m.x / W) * (v.x1 - v.x0), ay = v.y0 + ((H - pinch.m.y) / H) * (v.y1 - v.y0);
            const nw = (v.x1 - v.x0) * k, nh = (v.y1 - v.y0) * k;
            const x0 = ax - (m.x / W) * nw, y0 = ay - ((H - m.y) / H) * nh;
            view = { x0, x1: x0 + nw, y0, y1: y0 + nh };
            moved = true;
            draw();
        }
    });
    const end = (e) => {
        pts.delete(e.pointerId);
        if (pts.size < 2) pinch = null;
        if (e.pointerType === 'mouse') {
            pan = null;
            canvas.classList.remove('is-grabbing');
        }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && !pan) {
            trace = null;
            draw();
            readout();
        }
    });
    canvas.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            const p = local(e);
            zoomAt(p.x, p.y, Math.exp(Math.max(-1, Math.min(1, e.deltaY / 240)) * 0.45));
        },
        { passive: false }
    );
    canvas.addEventListener('dblclick', () => {
        fit();
        draw();
    });
    canvas.addEventListener('keydown', (e) => {
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'ArrowRight') {
            e.preventDefault();
            const cur = trace ? X(trace.x) : W / 2;
            setTrace(Math.min(W, Math.max(0, cur + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 24 : 6))));
        } else if (k === '+' || k === '=') {
            zoomAt(W / 2, H / 2, 1 / 1.4);
        } else if (k === '-' || k === '_') {
            zoomAt(W / 2, H / 2, 1.4);
        } else if (k === '0') {
            fit();
            draw();
        }
    });

    new ResizeObserver(() => resize()).observe(canvas);
    new MutationObserver(() => draw()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => draw());

    return {
        set(r) {
            R = r;
            trace = null;
            fit();
            readout();
            cancelAnimationFrame(revealRaf);
            if (reduceMotion || !W) {
                reveal = 1;
                draw();
                return;
            }
            const t0 = performance.now();
            const tick = (t) => {
                const k = Math.min(1, (t - t0) / 900);
                reveal = 1 - (1 - k) ** 3;
                draw();
                if (k < 1) revealRaf = requestAnimationFrame(tick);
            };
            reveal = 0;
            revealRaf = requestAnimationFrame(tick);
        },
        zoom(k) {
            zoomAt(W / 2, H / 2, k);
        },
        fit() {
            fit();
            draw();
        },
        resize
    };
}

/* ---------------------------------------------------------------------
   Ghép lại
   --------------------------------------------------------------------- */
const input = $('#ks-input');
const form = $('#ks-form');
const preview = $('#ks-preview');
const errBox = $('#ks-error');
const result = $('#ks-result');
const stepsEl = $('#ks-steps');
const graph = createGraph($('#ks-canvas'), $('#ks-read'));
$('#ks-zin').addEventListener('click', () => graph.zoom(1 / 1.4));
$('#ks-zout').addEventListener('click', () => graph.zoom(1.4));
$('#ks-fit').addEventListener('click', () => graph.fit());

const chipWrap = $('#ks-examples');
for (const [src, label] of EXAMPLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.src = src;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
        input.value = src;
        run(src, { scroll: true });
    });
    chipWrap.appendChild(b);
}

let current = null;
let lastSrc = null;
let bbtEl = null;
const norm = (s) => s.replace(/\s+/g, '');

function run(src, opts = {}) {
    src = src.trim();
    if (!src) return;
    let r;
    try {
        r = analyze(src);
    } catch (e) {
        const msg = e instanceof ParseError ? e.message : 'Chưa khảo sát được hàm số này — thử viết lại gọn hơn nhé.';
        if (!(e instanceof ParseError)) console.error(e);
        errBox.textContent = msg;
        errBox.hidden = false;
        return;
    }
    errBox.hidden = true;
    lastSrc = src;
    current = r;
    render(r, src, opts);
}

function render(r, src, opts) {
    $('#ks-fx').innerHTML = `<i>y</i> = ${r.fx.html}`;
    if (bbtEl && bbtEl._dispose) bbtEl._dispose();
    bbtEl = null;
    stepsEl.textContent = '';
    for (const st of r.steps) {
        const li = document.createElement('li');
        li.className = 'step' + (st.title === 'Kết luận' ? ' step--conclude' : '');
        const h = document.createElement('h2');
        h.textContent = st.title;
        li.appendChild(h);
        if (st.table && r.table) {
            bbtEl = buildBBT(r.table);
            li.appendChild(bbtEl);
        } else
            for (const it of st.items) {
                const p = document.createElement('p');
                p.innerHTML = it.html;
                li.appendChild(p);
            }
        stepsEl.appendChild(li);
    }
    const allText = r.steps.flatMap((s) => s.items.map((i) => i.text)).join(' ') + (r.table ? r.table.cols.map((c) => [c.xText, c.l?.text, c.r?.text].join(' ')).join(' ') : '');
    $('#ks-note').hidden = !allText.includes('≈');

    const wasHidden = result.hidden;
    result.hidden = false;
    result.classList.remove('is-fresh');
    void result.offsetWidth;
    result.classList.add('is-fresh');
    if (wasHidden) graph.resize();
    graph.set(r);

    for (const b of chipWrap.querySelectorAll('button')) b.setAttribute('aria-pressed', String(norm(b.dataset.src) === norm(src)));
    try {
        const u = new URL(location.href);
        u.searchParams.set('f', src);
        history.replaceState(null, '', u);
    } catch (e) {
        /* bỏ qua */
    }
    if (opts.scroll && innerWidth < 980) {
        const top = result.getBoundingClientRect().top + scrollY - 70;
        scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
}

/* xem trước công thức khi gõ + tự khảo sát khi ngừng gõ */
let typeTimer = 0, errTimer = 0;
function livePreview() {
    const src = input.value.trim();
    clearTimeout(errTimer);
    preview.classList.remove('is-error');
    if (!src) {
        preview.innerHTML = '<span class="muted">Gõ hàm số, ví dụ x^3 - 3x + 1</span>';
        return;
    }
    try {
        const ast = parse(src);
        preview.innerHTML = `<i>y</i> = ${show(ast, 'html')}`;
        clearTimeout(typeTimer);
        typeTimer = setTimeout(() => {
            if (src !== lastSrc) run(src);
        }, 650);
    } catch (e) {
        if (!(e instanceof ParseError)) return;
        errTimer = setTimeout(() => {
            preview.classList.add('is-error');
            preview.textContent = e.message;
        }, 700);
    }
}
input.addEventListener('input', livePreview);
form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(typeTimer);
    run(input.value, { scroll: true });
    if (matchMedia('(pointer: coarse)').matches) input.blur();
});

/* hàng phím ký hiệu */
for (const b of document.querySelectorAll('.keys button')) {
    b.addEventListener('pointerdown', (e) => e.preventDefault()); // giữ bàn phím và con trỏ trong ô nhập
    b.addEventListener('click', () => {
        const ins = b.dataset.ins;
        const back = Number(b.dataset.back || 0);
        const s = input.selectionStart ?? input.value.length, e2 = input.selectionEnd ?? s;
        const v = input.value;
        input.value = v.slice(0, s) + ins + v.slice(e2);
        const pos = s + ins.length - back;
        input.focus({ preventScroll: true });
        input.setSelectionRange(pos, pos);
        livePreview();
    });
}

/* sao chép lời giải / liên kết */
$('#ks-copy').addEventListener('click', async () => {
    if (!current) return;
    const r = current;
    const lines = [`Khảo sát hàm số y = ${r.fx.text}`, ''];
    r.steps.forEach((st, i) => {
        lines.push(`${i + 1}. ${st.title}`);
        if (st.table && r.table) lines.push(bbtText(r.table));
        else for (const it of st.items) lines.push('   ' + it.text);
    });
    lines.push('', 'Lời giải tạo bởi trang Khảo sát hàm số — ' + location.origin + location.pathname);
    toast((await copyText(lines.join('\n'))) ? 'Đã sao chép lời giải' : 'Không sao chép được — hãy thử lại');
});
$('#ks-share').addEventListener('click', async () => {
    const u = new URL(location.href);
    if (lastSrc) u.searchParams.set('f', lastSrc);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try {
            await navigator.share({ title: 'Khảo sát hàm số y = ' + (current ? current.fx.text : ''), url: u.href });
            return;
        } catch (e) {
            if (e && e.name === 'AbortError') return;
        }
    }
    toast((await copyText(u.href)) ? 'Đã chép liên kết tới lời giải này' : 'Không chép được liên kết');
});

/* khởi động */
const q = new URLSearchParams(location.search).get('f');
const start = q && q.trim() ? q : DEFAULT;
input.value = start;
livePreview();
clearTimeout(typeTimer);
run(start);
