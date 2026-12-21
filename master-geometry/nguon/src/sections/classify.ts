// Nhận dạng hình dạng của đa giác (thiết diện) từ tọa độ, với dung sai tương đối 1e-6.
// Chỉ dùng để mô tả; giao diện ghi rõ đây là kết luận suy ra từ tọa độ.

import type { V3 } from '../geometry-core/vec3';

/** Nhận dạng đa giác thiết diện từ tọa độ (có dung sai) — chỉ để mô tả, ghi rõ là suy ra từ tọa độ. */
export function classifyPolygon(P: V3[]): string {
    const n = P.length;
    const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const v = (a: number[], b: number[]) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const dt = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const L = P.map((p, i) => d(p, P[(i + 1) % n]));
    const scale = Math.max(...L, 1e-9);
    const eq = (a: number, b: number) => Math.abs(a - b) < 1e-6 * scale;
    const par = (a: number[], b: number[]) => {
        const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        return Math.hypot(c[0], c[1], c[2]) < 1e-6 * Math.hypot(...a) * Math.hypot(...b);
    };
    const perp = (a: number[], b: number[]) => Math.abs(dt(a, b)) < 1e-6 * Math.hypot(...a) * Math.hypot(...b);
    if (n === 3) {
        const [a, b, c] = L;
        const right = [0, 1, 2].some((i) => perp(v(P[i], P[(i + 1) % 3]), v(P[i], P[(i + 2) % 3])));
        if (eq(a, b) && eq(b, c)) return 'tam giác đều';
        const iso = eq(a, b) || eq(b, c) || eq(a, c);
        return right ? (iso ? 'tam giác vuông cân' : 'tam giác vuông') : iso ? 'tam giác cân' : 'tam giác';
    }
    if (n === 4) {
        const e = [0, 1, 2, 3].map((i) => v(P[i], P[(i + 1) % 4]));
        const p02 = par(e[0], e[2]),
            p13 = par(e[1], e[3]);
        if (p02 && p13) {
            const rect = perp(e[0], e[1]);
            const rh = eq(L[0], L[1]);
            return rect && rh ? 'hình vuông' : rect ? 'hình chữ nhật' : rh ? 'hình thoi' : 'hình bình hành';
        }
        if (p02 || p13) {
            const legsEq = p02 ? eq(L[1], L[3]) : eq(L[0], L[2]);
            const right = perp(e[0], e[1]) || perp(e[1], e[2]) || perp(e[2], e[3]) || perp(e[3], e[0]);
            return right ? 'hình thang vuông' : legsEq ? 'hình thang cân' : 'hình thang';
        }
        return 'tứ giác';
    }
    return ['', '', '', '', '', 'ngũ giác', 'lục giác'][n] ?? `đa giác ${n} đỉnh`;
}
