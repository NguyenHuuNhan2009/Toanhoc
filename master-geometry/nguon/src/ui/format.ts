// Định dạng kết quả đo cho giao diện (LaTeX): dạng chính xác (nếu nhận dạng được) + giá trị gần đúng.

import { fmtNum, recognize, withUnit } from '../geometry-core/exact';
import type { MeasureResult } from '../measurements/measure';

export function valueLatex(value: number, dim: 0 | 1 | 2 | 3, unit: string, allowPi = false, trig = false): string {
    if (!Number.isFinite(value)) return '\\text{—}';
    if (dim === 0 && !trig) {
        const d = (value * 180) / Math.PI;
        const near = Math.round(d);
        if (Math.abs(d - near) < 1e-7) return `${near}^\\circ`;
        const f = recognize(value, { allowPi: true, mixed: false });
        return `\\approx ${fmtNum(d, 2).replace(',', '{,}')}^\\circ${f && /pi/.test(f.latex) ? `\\ \\left(${f.latex}\\ \\text{rad}\\right)` : ''}`;
    }
    const f = recognize(value, { allowPi, mixed: true });
    if (f) {
        const u = dim === 0 ? f : withUnit(f, unit, dim);
        const irr = /sqrt|pi|frac/.test(f.latex);
        return irr ? `${u.latex} \\approx ${fmtNum(value, 4).replace(',', '{,}')}${unit && dim ? `\\,${dim === 1 ? unit : `${unit}^${dim}`}` : ''}` : u.latex;
    }
    return `\\approx ${fmtNum(value, 4).replace(',', '{,}')}${unit && dim ? `\\,${dim === 1 ? unit : `${unit}^${dim}`}` : ''}`;
}

export function resultLatex(r: MeasureResult, unit: string): string {
    return valueLatex(r.value, r.dim, unit, r.allowPi);
}

export const fmt = (x: number, d = 3) => fmtNum(x, d);
