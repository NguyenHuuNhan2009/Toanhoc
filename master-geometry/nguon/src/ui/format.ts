// Định dạng kết quả đo cho giao diện (LaTeX): dạng chính xác (nếu nhận dạng được) + giá trị gần đúng.

import { fmtApprox, fmtNum, recognize, unitLatex, withUnit } from '../geometry-core/exact';
import type { MeasureResult } from '../measurements/measure';

/** round: số chữ số thập phân đề yêu cầu làm tròn */
export function valueLatex(value: number, dim: 0 | 1 | 2 | 3, unit: string, allowPi = false, trig = false, round?: number): string {
    if (!Number.isFinite(value)) return '\\text{—}';
    const near = (x: number, digits: number) => fmtApprox(x, digits, round).replace(',', '{,}');
    if (dim === 0 && !trig) {
        const d = (value * 180) / Math.PI;
        if (Math.abs(d - Math.round(d)) < 1e-7) return `${Math.round(d)}^\\circ`;
        const f = recognize(value, { allowPi: true, mixed: false });
        return `\\approx ${near(d, 2)}^\\circ${f && /pi/.test(f.latex) ? `\\ \\left(${f.latex}\\ \\text{rad}\\right)` : ''}`;
    }
    const tail = unit && dim ? `\\,${unitLatex(unit, dim)}` : '';
    const f = recognize(value, { allowPi, mixed: true });
    if (f) {
        const u = dim === 0 ? f : withUnit(f, unit, dim);
        const irr = /sqrt|pi|frac/.test(f.latex);
        if (!irr) return u.latex;
        // 13/2 = 6,5: số thập phân hữu hạn thì viết dấu bằng
        const same = !/sqrt|pi/.test(f.latex) && Math.abs(value * 10 ** (round ?? 4) - Math.round(value * 10 ** (round ?? 4))) < 1e-7;
        return `${u.latex} ${same ? '=' : '\\approx'} ${near(value, 4)}${tail}`;
    }
    return `\\approx ${near(value, 4)}${tail}`;
}

export function resultLatex(r: MeasureResult, unit: string): string {
    return valueLatex(r.value, r.dim, unit, r.allowPi, r.pure, r.fn ? undefined : r.round);
}

/**
 * Dòng kết quả đầy đủ của một phép đo: kí hiệu = giá trị.
 * Đề hỏi cos, sin, tan, cot của góc thì nêu giá trị đó trước, số đo góc để trong ngoặc.
 */
export function answerLatex(r: MeasureResult, unit: string): string {
    const label = r.label.replace(/′/g, "'");
    // giá trị không nhận dạng được dạng chính xác đã mở đầu bằng dấu ≈
    const is = (name: string, v: string) => (name ? `${name} ${v.startsWith('\\approx') ? '' : '= '}${v}` : v);
    // ngoặc nhọn: phương trình mặt phẳng không bị ngắt giữa chừng ("… − 6 =" rồi "0" ở dòng dưới)
    if (r.tex) return label ? `${label}:\\ ${/^[^()\\]*= 0$/.test(r.tex) ? `{${r.tex}}` : r.tex}` : r.tex;
    if (r.fn) return `${is(`\\${r.fn.name}\\,${label || '\\varphi'}`, valueLatex(r.fn.value, 0, '', false, true, r.round))}\\quad\\left(${resultLatex(r, unit)}\\right)`;
    return is(label, resultLatex(r, unit));
}

export const fmt = (x: number, d = 3) => fmtNum(x, d);
