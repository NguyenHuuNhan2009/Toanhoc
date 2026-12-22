// Vẽ danh sách vẽ (DrawList) thẳng lên canvas 2D — cùng quy ước với bản SVG (renderer-2d/svg.ts):
// nét khuất đứt và nhạt, chữ nghiêng KaTeX_Math có viền giấy, chỉ số dưới nhỏ, dấu phẩy trên kiểu TeX.
// Dùng để dựng từng khung hình của video trình chiếu (nhanh hơn nhiều so với vẽ SVG thành ảnh).

import type { DLabel, DrawList, Pt } from '../renderer-2d/draw';
import type { Palette } from '../renderer-2d/scene';
import { BASELINE, labelRuns, mixHex, type Run } from '../renderer-2d/svg';

type Ctx = CanvasRenderingContext2D;

function polyline(g: Ctx, pts: Pt[], close = false) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    if (close) g.closePath();
}

const fontOf = (r: Run, size: number) => `${r.italic ? 'italic ' : ''}${(size * r.k).toFixed(2)}px ${r.family}`;

function drawLabel(g: Ctx, l: DLabel, pal: Palette, k: number) {
    const runs = labelRuns(l);
    const size = l.size * k;
    const math = !runs[0]?.family.includes('Vietnam');
    // đo chiều rộng cả nhãn để căn giữa
    const widths = runs.map((r) => {
        g.font = fontOf(r, size);
        return g.measureText(r.s).width + r.dx * size;
    });
    const total = widths.reduce((a, b) => a + b, 0);
    const soft = l.hidden ? mixHex(l.color, pal.paper, 0.28) : null;
    const color = soft ?? l.color;
    g.save();
    if (l.hidden && !soft) g.globalAlpha *= 0.8;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.lineJoin = 'round';
    for (const pass of math ? ['halo', 'fill', 'seal'] : ['halo', 'fill']) {
        let x = l.at[0] - total / 2;
        runs.forEach((r, i) => {
            g.font = fontOf(r, size);
            const px = x + r.dx * size;
            const py = l.at[1] + (BASELINE + r.dy) * size;
            if (pass === 'halo') {
                g.strokeStyle = pal.paper;
                g.lineWidth = (math ? 2.7 : 3.2) * k;
                g.strokeText(r.s, px, py);
            } else if (pass === 'fill') {
                g.fillStyle = color;
                g.fillText(r.s, px, py);
            } else {
                // chữ toán có khe giữa các nét chồng nhau: phủ một nét mảnh cùng màu để chữ đặc
                g.strokeStyle = color;
                g.lineWidth = (l.role === 'measure' ? 0.5 : 0.25) * k;
                g.strokeText(r.s, px, py);
            }
            x += widths[i];
        });
    }
    g.restore();
}

/** vẽ danh sách vẽ lên ngữ cảnh g (đơn vị: điểm ảnh của danh sách vẽ; phép biến đổi đặt sẵn bên ngoài) */
export function paintDrawList(g: Ctx, list: DrawList, pal: Palette, k = 1) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of list.grid) {
        polyline(g, s.pts);
        g.strokeStyle = s.color;
        g.lineWidth = s.width * k;
        g.stroke();
    }
    for (const f of list.fills) {
        polyline(g, f.pts, true);
        if (f.grad) {
            const gr = f.grad.kind === 'linear' ? g.createLinearGradient(f.grad.from[0], f.grad.from[1], f.grad.to[0], f.grad.to[1]) : g.createRadialGradient(f.grad.from[0], f.grad.from[1], 0, f.grad.to[0], f.grad.to[1], f.grad.r ?? 50);
            gr.addColorStop(0, f.grad.c0);
            gr.addColorStop(1, f.grad.c1);
            g.fillStyle = gr;
        } else g.fillStyle = f.color;
        g.globalAlpha = f.opacity;
        g.fill();
    }
    g.globalAlpha = 1;
    // nét khuất trước, nét thấy sau
    const ordered = [...list.strokes].sort((a, b) => Number(b.hidden) - Number(a.hidden));
    for (const s of ordered) {
        polyline(g, s.pts);
        g.strokeStyle = s.color;
        g.lineWidth = (s.hidden ? Math.max(0.9, s.width * 0.82) : s.width) * k;
        g.setLineDash(s.dashed ? [5.5 * k, 4 * k] : []);
        g.globalAlpha = s.hidden ? 0.78 : 1;
        g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
    for (const a of list.arrows) {
        const L = a.size * k;
        const [dx, dy] = a.dir;
        const bx = a.at[0] - dx * L,
            by = a.at[1] - dy * L;
        const px = -dy * L * 0.42,
            py = dx * L * 0.42;
        polyline(g, [a.at, [bx + px, by + py], [bx - px, by - py]], true);
        g.fillStyle = a.color;
        g.fill();
    }
    for (const m of list.marks) {
        polyline(g, m.pts);
        g.strokeStyle = m.color;
        g.lineWidth = 1.3 * k;
        g.lineCap = 'butt';
        g.lineJoin = 'miter';
        g.stroke();
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const d of list.dots) {
        if (!d.show) continue;
        g.beginPath();
        g.arc(d.at[0], d.at[1], d.r * k, 0, Math.PI * 2);
        g.fillStyle = d.color;
        g.globalAlpha = d.hidden ? 0.55 : 1;
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = pal.paper;
        g.lineWidth = 1.1 * k;
        g.stroke();
    }
    for (const l of list.labels) drawLabel(g, l, pal, k);
    g.restore();
}
