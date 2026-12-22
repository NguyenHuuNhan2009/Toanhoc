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
    /** độ nhoè của bóng trên sàn */
    shadowBlur?: number;
}

export const LABEL_FONT = "'KaTeX_Math', 'Cambria Math', 'Times New Roman', serif";
const MAIN_FONT = "'KaTeX_Main', 'Cambria Math', 'Times New Roman', serif";
const VALUE_FONT = "'Be Vietnam Pro', system-ui, sans-serif";

/** một đoạn chữ của nhãn: kiểu chữ, cỡ (tỉ lệ so với cỡ nhãn), độ lệch so với đường chân chữ và khe trước nó (theo cỡ nhãn) */
export interface Run {
    s: string;
    italic: boolean;
    family: string;
    k: number;
    dy: number;
    dx: number;
}
/** đường chân chữ nằm dưới tâm nhãn chừng này (nửa chiều cao chữ hoa) */
export const BASELINE = 0.345;
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** nhãn viết như trong sách: chữ cái nghiêng, số thẳng, chỉ số nhỏ hạ xuống, số mũ và dấu phẩy trên nhỏ nâng lên */
export function labelRuns(l: { text: string; role: string; italic?: boolean }): Run[] {
    const main = (s: string, k = 1, dy = 0, dx = 0): Run => ({ s, italic: false, family: MAIN_FONT, k, dy, dx });
    const letters = (s: string): Run => ({ s, italic: true, family: LABEL_FONT, k: 1, dy: 0, dx: 0 });
    if (l.role === 'measure' && !/[a-zà-ỹ]{3}/i.test(l.text)) {
        const out: Run[] = [];
        for (const m of l.text.matchAll(/([⁰¹²³⁴-⁹]+)|([A-Za-zα-ωΑ-Ω]+)|([^⁰¹²³⁴-⁹A-Za-zα-ωΑ-Ω]+)/g)) {
            // đơn vị đứng sau số (3 cm) để thẳng, mọi chữ khác là đại lượng nên nghiêng
            const unit = /^(?:cm|dm|mm|km|m)$/.test(m[2] ?? '') && /[\d√] ?$/.test(l.text.slice(0, m.index));
            if (m[1]) out.push(main([...m[1]].map((c) => SUPS.indexOf(c)).join(''), 0.7, -0.38, 0.03));
            else if (m[2]) out.push(unit ? main(m[2]) : letters(m[2]));
            // chữ hoa nghiêng ngả sang phải: chừa thêm khe trước dấu = để không dính
            else out.push(main(m[3], 1, 0, m[3][0] === ' ' && out.at(-1)?.italic ? 0.12 : 0));
        }
        return out;
    }
    if (l.role === 'measure' || l.role === 'locus' || l.role === 'note') return [{ s: l.text, italic: !!l.italic, family: VALUE_FONT, k: 0.92, dy: 0, dx: 0 }];
    return [...fmtName(l.text).matchAll(/(\d+)|(′+)|([^\d′]+)/g)].map((m) => (m[1] ? main(m[1], 0.72, 0.18) : m[2] ? main(m[2], 0.8, -0.32, 0.03) : l.italic ? letters(m[3]) : main(m[3])));
}

/** bề rộng ước lượng của nhãn (theo cỡ chữ), dùng khi tìm chỗ đặt */
export function labelWidth(l: { text: string; role: string }): number {
    const w = (c: string) => (/[ ,.;:']/.test(c) ? 0.28 : /[A-Z]/.test(c) ? 0.74 : /[=≈√−+<>]/.test(c) ? 0.8 : /[()°]/.test(c) ? 0.4 : 0.52);
    return labelRuns(l).reduce((t, r) => t + r.dx + r.k * [...r.s].reduce((a, c) => a + w(c), 0), 0);
}

const r2 = (x: number) => (Math.round(x * 100) / 100).toString();
function labelText(l: DrawList['labels'][number], size: number): string {
    const runs = labelRuns(l);
    let at = 0;
    return runs
        .map((r, i) => {
            const dy = (r.dy - at) * size;
            at = r.dy;
            const attr = (i || r.family !== runs[0].family ? ` font-family="${esc(r.family)}" font-style="${r.italic ? 'italic' : 'normal'}"` : '') + (r.k !== 1 ? ` font-size="${r1(size * r.k)}"` : '') + (Math.abs(dy) > 0.01 ? ` dy="${r2(dy)}"` : '') + (r.dx ? ` dx="${r2(r.dx * size)}"` : '');
            return attr ? `<tspan${attr}>${esc(r.s)}</tspan>` : esc(r.s);
        })
        .join('');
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
    // bóng màu trên sàn
    if (list.shadows?.length) {
        const blur = r1((o.shadowBlur ?? 6) * k);
        defs += `<filter id="${uid}-sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${blur}"/></filter>`;
        body += `<g class="shadows" filter="url(#${uid}-sh)">`;
        for (const s of list.shadows) if (s.pts.length > 2) body += `<polygon points="${pts(s.pts)}" fill="${s.color}" fill-opacity="${s.opacity.toFixed(2)}"/>`;
        body += `</g>`;
    }
    // mặt
    list.fills.forEach((f, i) => {
        let fill = f.color;
        if (f.grad) {
            const id = `${uid}-gr${i}`;
            const stops = f.grad.stops
                ? f.grad.stops.map(([t, c, op]) => `<stop offset="${t}" stop-color="${c}" stop-opacity="${op}"/>`).join('')
                : `<stop offset="0" stop-color="${f.grad.c0}"/><stop offset="1" stop-color="${f.grad.c1}"/>`;
            if (f.grad.kind === 'linear') defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r1(f.grad.from[0])}" y1="${r1(f.grad.from[1])}" x2="${r1(f.grad.to[0])}" y2="${r1(f.grad.to[1])}">${stops}</linearGradient>`;
            else defs += `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${r1(f.grad.to[0])}" cy="${r1(f.grad.to[1])}" fx="${r1(f.grad.from[0])}" fy="${r1(f.grad.from[1])}" r="${r1(f.grad.r ?? 50)}">${stops}</radialGradient>`;
            fill = `url(#${id})`;
        }
        const sel = f.selected ? ` stroke="${o.pal.select}" stroke-width="${2 * k}" stroke-opacity="0.6"` : '';
        body += `<polygon points="${pts(f.pts)}" fill="${fill}" fill-opacity="${f.opacity.toFixed(3)}"${sel}${o.interactive ? ` data-id="${esc(f.id)}" class="face"` : ''}/>`;
        if (f.rim) body += `<polygon points="${pts(f.rim.pts)}" fill="none" stroke="${f.rim.color}" stroke-opacity="${f.rim.opacity}" stroke-width="${r1(1.5 * k)}" stroke-linejoin="round"/>`;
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
        const size = l.size * k;
        const [lead] = labelRuns(l);
        if (!lead) continue;
        const math = lead.family !== VALUE_FONT;
        // viền trắng của chữ toán mảnh hơn để không lấp kín lòng chữ (H, A, B trông như chữ rỗng)
        const halo = `stroke="${o.pal.paper}" stroke-width="${r1((math ? 2.7 : 3.2) * k)}" stroke-linejoin="round" paint-order="stroke"`;
        // nhãn khuất: pha nhạt màu (đặc) thay vì làm trong suốt, để viền trắng bên dưới không lộ qua chữ
        const soft = l.hidden ? mixHex(l.color, o.pal.paper, 0.28) : null;
        const color = soft ?? l.color;
        const op = l.hidden && !soft ? ' fill-opacity="0.8"' : '';
        const head = `<text x="${r1(l.at[0])}" y="${r1(l.at[1] + BASELINE * size)}" text-anchor="middle" font-family="${esc(lead.family)}" font-size="${r1(size)}"${lead.italic ? ' font-style="italic"' : ''} fill="${color}"${op}`;
        const inner = labelText(l, size);
        body += `${head} ${halo}${o.interactive && l.role !== 'axis' ? ` data-id="${esc(l.id)}" class="lbl"` : ''}>${inner}</text>`;
        // chữ toán có các nét chồng nhau tạo khe hở trong thân chữ: phủ thêm một lớp nét mảnh cùng màu; số đo phủ dày hơn cho đậm
        if (math) body += `${head} stroke="${color}" stroke-width="${r2((l.role === 'measure' ? 0.5 : 0.25) * k)}" stroke-linejoin="round" pointer-events="none">${inner}</text>`;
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
