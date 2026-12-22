// Chụp một khối HTML đã dàn trang (thẻ lời giải có công thức KaTeX) thành ảnh canvas, không qua SVG
// foreignObject (Safari làm "bẩn" canvas nên không mã hóa video được). Cách làm: để trình duyệt tự dàn
// trang, rồi đọc vị trí thật của từng chữ, từng nền, từng đường kẻ (gạch phân số) và từng hình SVG
// nhỏ (dấu căn, mũ, mũi tên vectơ, biểu tượng) và vẽ lại đúng chỗ đó lên canvas.

type Ctx = CanvasRenderingContext2D;

export interface Raster {
    canvas: HTMLCanvasElement;
    /** kích thước theo điểm ảnh CSS */
    w: number;
    h: number;
}

const px = (s: string) => parseFloat(s) || 0;

/** màu có nhìn thấy không (bỏ qua transparent, alpha = 0) */
function visibleColor(c: string): boolean {
    if (!c || c === 'transparent' || c === 'none') return false;
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return true;
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    return parts.length < 4 || parseFloat(parts[3]) > 0;
}

function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: [number, number, number, number]) {
    const lim = Math.min(w, h) / 2;
    const [tl, tr, br, bl] = r.map((v) => Math.max(0, Math.min(v, lim)));
    g.beginPath();
    g.moveTo(x + tl, y);
    g.lineTo(x + w - tr, y);
    if (tr) g.arcTo(x + w, y, x + w, y + tr, tr);
    g.lineTo(x + w, y + h - br);
    if (br) g.arcTo(x + w, y + h, x + w - br, y + h, br);
    g.lineTo(x + bl, y + h);
    if (bl) g.arcTo(x, y + h, x, y + h - bl, bl);
    g.lineTo(x, y + tl);
    if (tl) g.arcTo(x, y, x + tl, y, tl);
    g.closePath();
}

/** nền dạng linear-gradient(<góc>deg, màu1, màu2) — dạng duy nhất thẻ lời giải dùng */
function gradientFill(g: Ctx, img: string, x: number, y: number, w: number, h: number): CanvasGradient | null {
    const m = /linear-gradient\(\s*([-\d.]+)deg\s*,\s*(rgba?\([^)]*\)|#[0-9a-f]+)[^,]*,\s*(rgba?\([^)]*\)|#[0-9a-f]+)/i.exec(img);
    if (!m) return null;
    const a = (parseFloat(m[1]) * Math.PI) / 180;
    const dx = Math.sin(a),
        dy = -Math.cos(a);
    const L = Math.abs(w * dx) + Math.abs(h * dy);
    const cx = x + w / 2,
        cy = y + h / 2;
    const gr = g.createLinearGradient(cx - (dx * L) / 2, cy - (dy * L) / 2, cx + (dx * L) / 2, cy + (dy * L) / 2);
    gr.addColorStop(0, m[2]);
    gr.addColorStop(1, m[3]);
    return gr;
}

function paintBox(g: Ctx, cs: CSSStyleDeclaration, r: DOMRect) {
    const radius: [number, number, number, number] = [px(cs.borderTopLeftRadius), px(cs.borderTopRightRadius), px(cs.borderBottomRightRadius), px(cs.borderBottomLeftRadius)];
    const hasBg = visibleColor(cs.backgroundColor);
    const grad = cs.backgroundImage && cs.backgroundImage !== 'none' ? gradientFill(g, cs.backgroundImage, r.left, r.top, r.width, r.height) : null;
    if (hasBg || grad) {
        roundRect(g, r.left, r.top, r.width, r.height, radius);
        if (hasBg) {
            g.fillStyle = cs.backgroundColor;
            g.fill();
        }
        if (grad) {
            g.fillStyle = grad;
            g.fill();
        }
    }
    const sides = [
        { w: px(cs.borderTopWidth), c: cs.borderTopColor, s: cs.borderTopStyle },
        { w: px(cs.borderRightWidth), c: cs.borderRightColor, s: cs.borderRightStyle },
        { w: px(cs.borderBottomWidth), c: cs.borderBottomColor, s: cs.borderBottomStyle },
        { w: px(cs.borderLeftWidth), c: cs.borderLeftColor, s: cs.borderLeftStyle }
    ].map((b) => ({ ...b, on: b.w > 0 && b.s !== 'none' && b.s !== 'hidden' && visibleColor(b.c) }));
    if (!sides.some((b) => b.on)) return;
    const same = sides.every((b) => b.on && b.w === sides[0].w && b.c === sides[0].c);
    if (same && radius.some((v) => v > 0)) {
        const w = sides[0].w;
        roundRect(
            g,
            r.left + w / 2,
            r.top + w / 2,
            r.width - w,
            r.height - w,
            radius.map((v) => Math.max(0, v - w / 2)) as [number, number, number, number]
        );
        g.strokeStyle = sides[0].c;
        g.lineWidth = w;
        g.stroke();
        return;
    }
    const [t, rt, b, l] = sides;
    const fill = (on: boolean, c: string, x: number, y: number, w: number, h: number) => {
        if (!on) return;
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
    };
    fill(t.on, t.c, r.left, r.top, r.width, t.w);
    fill(b.on, b.c, r.left, r.bottom - b.w, r.width, b.w);
    fill(l.on, l.c, r.left, r.top, l.w, r.height);
    fill(rt.on, rt.c, r.right - rt.w, r.top, rt.w, r.height);
}

function applyTransform(s: string, t: string): string {
    if (t === 'uppercase') return s.toLocaleUpperCase('vi');
    if (t === 'lowercase') return s.toLocaleLowerCase('vi');
    return s;
}

/** vẽ một nút chữ: từng từ (hoặc từng ký tự khi có giãn chữ) đúng vị trí trình duyệt đã đặt */
function paintText(g: Ctx, node: Text, range: Range) {
    const el = node.parentElement;
    if (!el || !node.data.trim()) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || !visibleColor(cs.color)) return;
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    const spaced = cs.letterSpacing !== 'normal' && px(cs.letterSpacing) !== 0;
    const draw = (s: string, rect: DOMRect, fit: boolean) => {
        const m = g.measureText(s);
        const desc = m.fontBoundingBoxDescent ?? rect.height * 0.22;
        const y = rect.bottom - desc;
        const ratio = m.width > 0 ? rect.width / m.width : 1;
        if (fit && Math.abs(ratio - 1) > 0.004 && Math.abs(ratio - 1) < 0.12) {
            // chênh lệch nhỏ do làm tròn/kerning: kéo giãn nhẹ cho khớp đúng chỗ chữ trên trang
            g.save();
            g.translate(rect.left, y);
            g.scale(ratio, 1);
            g.fillText(s, 0, 0);
            g.restore();
        } else g.fillText(s, rect.left, y);
    };
    const data = node.data;
    for (const m of data.matchAll(/\S+/g)) {
        const start = m.index ?? 0;
        range.setStart(node, start);
        range.setEnd(node, start + m[0].length);
        const rects = range.getClientRects();
        if (!rects.length) continue;
        if (rects.length === 1 && !spaced) {
            draw(applyTransform(m[0], cs.textTransform), rects[0], true);
            continue;
        }
        // giãn chữ hoặc một từ bị ngắt dòng: vẽ từng ký tự
        for (let i = 0; i < m[0].length; i++) {
            const code = m[0].charCodeAt(i);
            const len = code >= 0xd800 && code <= 0xdbff ? 2 : 1;
            range.setStart(node, start + i);
            range.setEnd(node, start + i + len);
            const r = range.getBoundingClientRect();
            if (r.width > 0) draw(applyTransform(m[0].slice(i, i + len), cs.textTransform), r, false);
            i += len - 1;
        }
    }
}

/** hình SVG nhỏ (dấu căn, mũ, mũi tên của KaTeX; biểu tượng): dựng lại các hình con bằng Path2D */
function paintSvg(g: Ctx, svg: SVGSVGElement) {
    const r = svg.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const vb = svg.viewBox?.baseVal;
    let sx = 1,
        sy = 1,
        tx = r.left,
        ty = r.top;
    if (vb && vb.width > 0 && vb.height > 0) {
        const par = svg.preserveAspectRatio.baseVal;
        sx = r.width / vb.width;
        sy = r.height / vb.height;
        if (par.align === 1) {
            tx = r.left - vb.x * sx;
            ty = r.top - vb.y * sy;
        } else {
            const s = par.meetOrSlice === 2 ? Math.max(sx, sy) : Math.min(sx, sy);
            const a = par.align || 6;
            const ax = [0, 0.5, 1][(a - 2) % 3],
                ay = [0, 0.5, 1][Math.floor((a - 2) / 3)];
            tx = r.left + (r.width - vb.width * s) * ax - vb.x * s;
            ty = r.top + (r.height - vb.height * s) * ay - vb.y * s;
            sx = sy = s;
        }
    }
    g.save();
    g.beginPath();
    g.rect(r.left, r.top, r.width, r.height);
    g.clip();
    g.translate(tx, ty);
    g.scale(sx, sy);
    const num = (el: Element, a: string) => parseFloat(el.getAttribute(a) ?? '0') || 0;
    for (const el of svg.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const p = new Path2D();
        const tag = el.tagName.toLowerCase();
        if (tag === 'path') p.addPath(new Path2D(el.getAttribute('d') ?? ''));
        else if (tag === 'line') {
            p.moveTo(num(el, 'x1'), num(el, 'y1'));
            p.lineTo(num(el, 'x2'), num(el, 'y2'));
        } else if (tag === 'polyline' || tag === 'polygon') {
            const v = (el.getAttribute('points') ?? '').trim().split(/[\s,]+/).map(Number);
            for (let i = 0; i + 1 < v.length; i += 2) (i ? p.lineTo(v[i], v[i + 1]) : p.moveTo(v[i], v[i + 1]));
            if (tag === 'polygon') p.closePath();
        } else if (tag === 'circle') p.arc(num(el, 'cx'), num(el, 'cy'), num(el, 'r'), 0, Math.PI * 2);
        else if (tag === 'ellipse') p.ellipse(num(el, 'cx'), num(el, 'cy'), num(el, 'rx'), num(el, 'ry'), 0, 0, Math.PI * 2);
        else p.rect(num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height'));
        const color = (c: string) => (c.toLowerCase() === 'currentcolor' ? cs.color : c);
        const op = px(cs.opacity || '1') || (cs.opacity === '0' ? 0 : 1);
        if (cs.fill !== 'none' && !cs.fill.startsWith('url(') && visibleColor(color(cs.fill))) {
            g.globalAlpha = op * (cs.fillOpacity ? parseFloat(cs.fillOpacity) : 1);
            g.fillStyle = color(cs.fill);
            g.fill(p, cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
        }
        if (cs.stroke !== 'none' && !cs.stroke.startsWith('url(') && visibleColor(color(cs.stroke))) {
            g.globalAlpha = op * (cs.strokeOpacity ? parseFloat(cs.strokeOpacity) : 1);
            g.strokeStyle = color(cs.stroke);
            g.lineWidth = px(cs.strokeWidth) || 1;
            g.lineCap = (cs.strokeLinecap as CanvasLineCap) || 'butt';
            g.lineJoin = (cs.strokeLinejoin as CanvasLineJoin) || 'miter';
            g.stroke(p);
        }
        g.globalAlpha = 1;
    }
    g.restore();
}

function paintNode(g: Ctx, node: Node, range: Range) {
    if (node.nodeType === Node.TEXT_NODE) {
        paintText(g, node as Text, range);
        return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    const opacity = parseFloat(cs.opacity);
    if (opacity === 0) return;
    if (el instanceof SVGSVGElement) {
        if (cs.visibility !== 'hidden') paintSvg(g, el);
        return;
    }
    const rects = cs.display === 'inline' ? [...el.getClientRects()] : [el.getBoundingClientRect()];
    if (cs.visibility !== 'hidden') for (const r of rects) paintBox(g, cs, r);
    const clip = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
    const fade = opacity < 1;
    if (clip || fade) g.save();
    if (clip) {
        const r = el.getBoundingClientRect();
        g.beginPath();
        g.rect(r.left, r.top, r.width, r.height);
        g.clip();
    }
    if (fade) g.globalAlpha *= opacity;
    for (const ch of el.childNodes) paintNode(g, ch, range);
    if (clip || fade) g.restore();
}

/** chụp phần tử root (đã gắn vào trang và dàn trang xong) thành canvas ở tỉ lệ scale */
export function rasterize(root: HTMLElement, scale: number): Raster {
    const box = root.getBoundingClientRect();
    const w = Math.max(1, Math.ceil(box.width));
    const h = Math.max(1, Math.ceil(box.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const g = canvas.getContext('2d')!;
    g.scale(scale, scale);
    g.translate(-box.left, -box.top);
    const range = document.createRange();
    paintNode(g, root, range);
    range.detach?.();
    return { canvas, w, h };
}
