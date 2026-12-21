// Danh sách vẽ → mã SVG. Dùng cho: lớp phủ tương tác (ủy quyền sự kiện qua data-id),
// ảnh xem trước thư viện, xuất SVG và báo cáo PDF.

import type { DrawList, Pt } from './draw';
import { fmtName, type Palette } from './scene';

const r1 = (x: number) => (Math.round(x * 10) / 10).toString();
const pts = (p: Pt[]) => p.map((q) => `${r1(q[0])},${r1(q[1])}`).join(' ');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** pha màu c về phía màu nền bg theo tỉ lệ t (0 = giữ nguyên); màu không phải dạng #rgb/#rrggbb thì giữ nguyên */
export function mixHex(c: string, bg: string, t: number): string | null {
    const parse = (h: string) => {
        const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h.trim());
        if (!m) return null;
        const x = m[1].length === 3 ? m[1].replace(/./g, (d) => d + d) : m[1];
        return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
    };
    const a = parse(c),
        b = parse(bg);
    if (!a || !b) return null;
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export interface SvgOpts {
    pal: Palette;
    /** thêm vùng bắt sự kiện vô hình */
    interactive?: boolean;
    hover?: string | null;
    /** hệ số cỡ nét (ảnh nhỏ) */
    strokeScale?: number;
    /** tiền tố id gradient (tránh trùng giữa nhiều SVG trên trang) */
    uid?: string;
    /** điểm đang được kéo */
    dragging?: string | null;
}

export const LABEL_FONT = "'KaTeX_Math', 'Cambria Math', 'Times New Roman', serif";
export const VALUE_FONT = "'Be Vietnam Pro', system-ui, sans-serif";

function labelText(text: string, role: string): string {
    if (role === 'point' || role === 'name' || role === 'plane' || role === 'axis') {
        // chữ cái nghiêng (KaTeX_Math), dấu phẩy trên và chỉ số dùng phông thường
        const t = fmtName(text);
        // dấu phẩy trên kiểu TeX: chữ nhỏ, nâng lên như số mũ (chỉ khi đứng cuối tên để không lệch chỉ số)
        const e = esc(t);
        const primeEnd = /^[^′]*[^′\d]′+$/.test(e);
        const sub = e.replace(/(\d+)/g, '<tspan font-size="0.72em" dy="0.25em" font-style="normal">$1</tspan>');
        return primeEnd
            ? sub.replace(/(′+)$/, '<tspan font-family="KaTeX_Main, serif" font-style="normal" font-size="0.78em" dy="-0.42em" dx="0.04em">$1</tspan>')
            : sub.replace(/(′+)/g, '<tspan font-family="KaTeX_Main, serif" font-style="normal">$1</tspan>');
    }
    return esc(text);
}

export function svgInner(list: DrawList, o: SvgOpts): { defs: string; body: string } {
    const k = o.strokeScale ?? 1;
    const uid = o.uid ?? 'g';
    let defs = '';
    let body = '';
    // lưới
    if (list.grid.length) {
        body += `<g class="grid" stroke-linecap="round">`;
        for (const g of list.grid) body += `<polyline points="${pts(g.pts)}" fill="none" stroke="${g.color}" stroke-width="${r1(g.width * k)}"/>`;
        body += `</g>`;
    }
    // mặt
    list.fills.forEach((f, i) => {
        let fill = f.color;
        if (f.grad) {
            const id = `${uid}-gr${i}`;
            if (f.grad.kind === 'linear') defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r1(f.grad.from[0])}" y1="${r1(f.grad.from[1])}" x2="${r1(f.grad.to[0])}" y2="${r1(f.grad.to[1])}"><stop offset="0" stop-color="${f.grad.c0}"/><stop offset="1" stop-color="${f.grad.c1}"/></linearGradient>`;
            else defs += `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${r1(f.grad.to[0])}" cy="${r1(f.grad.to[1])}" fx="${r1(f.grad.from[0])}" fy="${r1(f.grad.from[1])}" r="${r1(f.grad.r ?? 50)}"><stop offset="0" stop-color="${f.grad.c0}"/><stop offset="1" stop-color="${f.grad.c1}"/></radialGradient>`;
            fill = `url(#${id})`;
        }
        const sel = f.selected ? ` stroke="${o.pal.select}" stroke-width="${2 * k}" stroke-opacity="0.6"` : '';
        body += `<polygon points="${pts(f.pts)}" fill="${fill}" fill-opacity="${f.opacity.toFixed(3)}"${sel}${o.interactive ? ` data-id="${esc(f.id)}" class="face"` : ''}/>`;
    });
    // quầng chọn / di chuột
    for (const s of list.strokes) {
        if (!s.selected && !(o.hover && s.id === o.hover)) continue;
        const c = s.selected ? o.pal.select : o.pal.hover;
        body += `<polyline points="${pts(s.pts)}" fill="none" stroke="${c}" stroke-opacity="0.35" stroke-width="${r1((s.width + 6) * k)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    // nét khuất trước, nét thấy sau
    const ordered = [...list.strokes].sort((a, b) => Number(b.hidden) - Number(a.hidden));
    for (const s of ordered) {
        const w = s.hidden ? Math.max(0.9, s.width * 0.82) : s.width;
        const dash = s.dashed ? ` stroke-dasharray="${r1(5.5 * k)} ${r1(4 * k)}"` : '';
        const op = s.hidden ? ' stroke-opacity="0.78"' : '';
        body += `<polyline points="${pts(s.pts)}" fill="none" stroke="${s.color}" stroke-width="${r1(w * k)}"${dash}${op} stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    for (const a of list.arrows) {
        const L = a.size * k;
        const [dx, dy] = a.dir;
        const bx = a.at[0] - dx * L,
            by = a.at[1] - dy * L;
        const px = -dy * L * 0.42,
            py = dx * L * 0.42;
        body += `<polygon points="${r1(a.at[0])},${r1(a.at[1])} ${r1(bx + px)},${r1(by + py)} ${r1(bx - px)},${r1(by - py)}" fill="${a.color}"/>`;
    }
    for (const m of list.marks) body += `<polyline points="${pts(m.pts)}" fill="none" stroke="${m.color}" stroke-width="${r1(1.3 * k)}"/>`;
    // vùng bắt sự kiện cho nét
    if (o.interactive) {
        body += `<g class="hits">`;
        const seen = new Set<string>();
        for (const s of list.strokes) {
            if (!s.pickable) continue;
            body += `<polyline points="${pts(s.pts)}" fill="none" stroke="transparent" stroke-width="12" data-id="${esc(s.id)}" class="hit"/>`;
            seen.add(s.id);
        }
        body += `</g>`;
    }
    // điểm
    for (const d of list.dots) {
        if (!d.show && !d.selected && !(o.hover && o.hover === d.id)) continue;
        const r = d.r * k;
        if (d.selected || (o.hover && o.hover === d.id)) body += `<circle cx="${r1(d.at[0])}" cy="${r1(d.at[1])}" r="${r1(r + 5)}" fill="${d.selected ? o.pal.select : o.pal.hover}" fill-opacity="0.3"/>`;
        body += `<circle cx="${r1(d.at[0])}" cy="${r1(d.at[1])}" r="${r1(r)}" fill="${d.color}"${d.hidden ? ' fill-opacity="0.55"' : ''} stroke="${o.pal.paper}" stroke-width="${r1(1.1 * k)}"/>`;
    }
    // nhãn
    for (const l of list.labels) {
        const fam = l.role === 'measure' || l.role === 'locus' || l.role === 'note' ? VALUE_FONT : LABEL_FONT;
        const weight = l.role === 'measure' ? ' font-weight="600"' : '';
        const style = l.italic ? ' font-style="italic"' : '';
        const math = fam === LABEL_FONT;
        // viền trắng của chữ nghiêng mảnh hơn để không lấp kín lòng chữ (H, A, B trông như chữ rỗng)
        const halo = `stroke="${o.pal.paper}" stroke-width="${r1((math ? 2.6 : 3.2) * k)}" stroke-linejoin="round" paint-order="stroke"`;
        // nhãn khuất: pha nhạt màu (đặc) thay vì làm trong suốt, để viền trắng bên dưới không lộ qua chữ
        const soft = l.hidden ? mixHex(l.color, o.pal.paper, 0.28) : null;
        const color = soft ?? l.color;
        const op = l.hidden && !soft ? ' fill-opacity="0.8"' : '';
        const head = `<text x="${r1(l.at[0])}" y="${r1(l.at[1])}" font-family="${esc(fam)}" font-size="${r1(l.size * k)}"${style}${weight} fill="${color}"${op}`;
        const inner = labelText(l.text, l.role);
        body += `${head} ${halo} text-anchor="middle" dominant-baseline="central"${o.interactive && l.role !== 'axis' ? ` data-id="${esc(l.id)}" class="lbl"` : ''}>${inner}</text>`;
        // phông KaTeX_Math có các nét chồng nhau tạo khe hở trong thân chữ: phủ thêm một lớp chữ có nét mảnh cùng màu để lấp khe
        if (math) body += `${head} stroke="${color}" stroke-width="${r1(0.25 * k)}" stroke-linejoin="round" text-anchor="middle" dominant-baseline="central" pointer-events="none">${inner}</text>`;
    }
    if (o.interactive) {
        body += `<g class="hits">`;
        for (const d of list.dots) {
            if (d.id.includes(':')) continue;
            body += `<circle cx="${r1(d.at[0])}" cy="${r1(d.at[1])}" r="11" fill="transparent" data-id="${esc(d.id)}" class="hit-pt${d.draggable ? ' drag' : ''}"/>`;
        }
        body += `</g>`;
    }
    return { defs, body };
}

export function svgDocument(list: DrawList, o: SvgOpts & { background?: string; title?: string }): string {
    const { defs, body } = svgInner(list, o);
    const bg = o.background ? `<rect width="100%" height="100%" fill="${o.background}"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${list.w} ${list.h}" width="${list.w}" height="${list.h}">${o.title ? `<title>${esc(o.title)}</title>` : ''}<defs>${defs}</defs>${bg}${body}</svg>`;
}
