// Đáy của hình chóp / lăng trụ / chóp cụt: sinh tọa độ 2D trong mặt phẳng Oxy (z = 0).

import type { Fact } from '../geometry-core/types';
import { rationalApprox } from '../geometry-core/exact';

export const BASE = {
    TRI_EQUI: 0,
    TRI_RIGHT_A: 1,
    TRI_RIGHT_B: 2,
    TRI_ISO: 3,
    TRI_GENERAL: 4,
    SQUARE: 5,
    RECT: 6,
    RHOMBUS: 7,
    PARA: 8,
    TRAP_RIGHT: 9,
    TRAP_ISO: 10,
    REGULAR: 11
} as const;

export const BASE_OPTIONS: { value: number; label: string }[] = [
    { value: BASE.TRI_EQUI, label: 'Tam giác đều' },
    { value: BASE.TRI_RIGHT_A, label: 'Tam giác vuông tại A' },
    { value: BASE.TRI_RIGHT_B, label: 'Tam giác vuông tại B' },
    { value: BASE.TRI_ISO, label: 'Tam giác cân tại A' },
    { value: BASE.TRI_GENERAL, label: 'Tam giác bất kỳ' },
    { value: BASE.SQUARE, label: 'Hình vuông' },
    { value: BASE.RECT, label: 'Hình chữ nhật' },
    { value: BASE.RHOMBUS, label: 'Hình thoi' },
    { value: BASE.PARA, label: 'Hình bình hành' },
    { value: BASE.TRAP_RIGHT, label: 'Hình thang vuông tại A, D' },
    { value: BASE.TRAP_ISO, label: 'Hình thang cân' },
    { value: BASE.REGULAR, label: 'Đa giác đều n cạnh' }
];

export const isTriangleBase = (b: number) => b <= BASE.TRI_GENERAL;
const usesB = (b: number) => [BASE.TRI_RIGHT_A, BASE.TRI_RIGHT_B, BASE.TRI_ISO, BASE.TRI_GENERAL, BASE.RECT, BASE.PARA, BASE.TRAP_RIGHT, BASE.TRAP_ISO].includes(b as never);
const usesAng = (b: number) => [BASE.TRI_GENERAL, BASE.RHOMBUS, BASE.PARA].includes(b as never);
const usesBh = (b: number) => b === BASE.TRAP_RIGHT || b === BASE.TRAP_ISO;

/** Tên đỉnh đáy: A, B, C, … (bỏ S, O, H, I dành cho đỉnh/tâm/chân đường cao) */
export const BASE_LETTERS = 'ABCDEFGJKLMNPQRTUVWXYZ'.split('');
export const baseLabel = (i: number) => (i < BASE_LETTERS.length ? BASE_LETTERS[i] : `A${i + 1}`);

export function baseParamLabel(b: number, key: 'a' | 'b' | 'ang' | 'bh'): string {
    switch (key) {
        case 'a':
            if (b === BASE.TRI_ISO) return 'Cạnh đáy BC';
            if (b === BASE.SQUARE || b === BASE.TRI_EQUI || b === BASE.RHOMBUS || b === BASE.REGULAR) return 'Cạnh đáy a';
            return 'Cạnh AB';
        case 'b':
            if (b === BASE.TRI_RIGHT_A || b === BASE.TRI_GENERAL) return 'Cạnh AC';
            if (b === BASE.TRI_RIGHT_B) return 'Cạnh BC';
            if (b === BASE.TRI_ISO) return 'Cạnh bên AB = AC';
            if (b === BASE.TRAP_RIGHT || b === BASE.TRAP_ISO) return 'Đáy nhỏ DC';
            return 'Cạnh AD';
        case 'ang':
            return b === BASE.TRI_GENERAL ? 'Góc BAC (°)' : 'Góc BAD (°)';
        case 'bh':
            return b === BASE.TRAP_RIGHT ? 'Chiều cao AD' : 'Chiều cao hình thang';
    }
}

export interface BaseShape {
    pts: [number, number][];
    /** tâm đáy (chân đường cao của chóp đều, giao hai đường chéo…) */
    center: [number, number];
    centerName: string;
    error?: string;
    name: string;
    facts: (L: string[]) => Fact[];
}

const deg = Math.PI / 180;

function lineInter2(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): [number, number] {
    const r = [b[0] - a[0], b[1] - a[1]],
        s = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-12) return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    return [a[0] + t * r[0], a[1] + t * r[1]];
}

function triCenter2(A: [number, number], B: [number, number], C: [number, number], which: number): [[number, number], string] {
    if (which === 1) {
        const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
        const a2 = A[0] ** 2 + A[1] ** 2,
            b2 = B[0] ** 2 + B[1] ** 2,
            c2 = C[0] ** 2 + C[1] ** 2;
        return [[(a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d, (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d], 'tâm đường tròn ngoại tiếp'];
    }
    if (which === 2) {
        const la = Math.hypot(B[0] - C[0], B[1] - C[1]),
            lb = Math.hypot(A[0] - C[0], A[1] - C[1]),
            lc = Math.hypot(A[0] - B[0], A[1] - B[1]);
        const s = la + lb + lc;
        return [[(la * A[0] + lb * B[0] + lc * C[0]) / s, (la * A[1] + lb * B[1] + lc * C[1]) / s], 'tâm đường tròn nội tiếp'];
    }
    if (which === 3) {
        const [O] = triCenter2(A, B, C, 1);
        return [[A[0] + B[0] + C[0] - 2 * O[0], A[1] + B[1] + C[1] - 2 * O[1]], 'trực tâm'];
    }
    return [[(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3], 'trọng tâm'];
}

/** Số gần đúng 3 chữ số thập phân, dấu phẩy (góc, tỉ số, tọa độ). */
export const fmtN = (x: number) => {
    const r = Math.round(x * 1000) / 1000;
    return String(r).replace('.', ',');
};

let LEN_UNIT = '';
/** Chạy fn với đơn vị độ dài đang dùng (vd. 'a'): fmt(√2) → "a√2", fmt(1,5) → "3a/2". */
export function withLengthUnit<T>(unit: string | undefined, fn: () => T): T {
    const prev = LEN_UNIT;
    LEN_UNIT = unit ?? '';
    try {
        return fn();
    } finally {
        LEN_UNIT = prev;
    }
}

const SQF = [1, 2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30];
/** Độ dài dạng gọn: p·√n/q (theo đơn vị nếu có); không nhận dạng được thì số gần đúng. */
export function lenText(x: number, unit = LEN_UNIT): string {
    if (!Number.isFinite(x)) return '?';
    if (Math.abs(x) < 1e-12) return '0';
    const neg = x < 0;
    const ax = Math.abs(x);
    for (const n of SQF) {
        const q = ax / Math.sqrt(n);
        const r = rationalApprox(q, 12);
        if (!r) continue;
        const [pn, pd] = r;
        if (pn <= 0 || Math.abs((pn / pd) * Math.sqrt(n) - ax) > 1e-9 * Math.max(1, ax)) continue;
        // không có đơn vị: số hữu tỉ không nguyên giữ dạng thập phân quen thuộc
        if (!unit && n === 1 && pd !== 1) break;
        const sq = n > 1 ? `√${n}` : '';
        const u = unit.length > 1 ? '' : unit;
        let body = `${pn === 1 && (u || sq) ? '' : pn}${u}${sq}`;
        if (pd !== 1) body += `/${pd}`;
        if (unit.length > 1) body += ` ${unit}`;
        return (neg ? '−' : '') + body;
    }
    return fmtN(x) + (unit ? (unit.length > 1 ? ` ${unit}` : unit) : '');
}

/** Độ dài trong mô tả và giả thiết của mẫu. */
export const fmt = (x: number) => lenText(x);

export function baseShape(p: Record<string, number>): BaseShape {
    const b = p.base ?? BASE.SQUARE;
    const a = p.a ?? 4,
        bb = p.b ?? 3,
        ang = (p.ang ?? 60) * deg,
        bh = p.bh ?? 3,
        n = Math.max(3, Math.min(12, Math.round(p.n ?? 6)));
    const tc = Math.round(p.tc ?? 0);
    let pts: [number, number][] = [];
    let name = '';
    let error: string | undefined;
    let facts: (L: string[]) => Fact[] = () => [];
    switch (b) {
        case BASE.TRI_EQUI:
            pts = [
                [0, 0],
                [a, 0],
                [a / 2, (a * Math.sqrt(3)) / 2]
            ];
            name = `tam giác đều cạnh ${fmt(a)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ là tam giác đều cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[0]]] }, source: 'template' }];
            break;
        case BASE.TRI_RIGHT_A:
            pts = [
                [0, 0],
                [a, 0],
                [0, bb]
            ];
            name = `tam giác vuông tại A, AB = ${fmt(a)}, AC = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ vuông tại $${L[0]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[2]] }, source: 'template' }];
            break;
        case BASE.TRI_RIGHT_B:
            pts = [
                [0, 0],
                [a, 0],
                [a, bb]
            ];
            name = `tam giác vuông tại B, AB = ${fmt(a)}, BC = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ vuông tại $${L[1]}$`, check: { rel: 'perp', a: [L[1], L[0]], b: [L[1], L[2]] }, source: 'template' }];
            break;
        case BASE.TRI_ISO: {
            const t2 = bb * bb - (a * a) / 4;
            if (t2 <= 0) error = 'Cạnh bên phải lớn hơn nửa cạnh đáy';
            const t = Math.sqrt(Math.max(t2, 1e-6));
            pts = [
                [0, 0],
                [t, -a / 2],
                [t, a / 2]
            ];
            name = `tam giác cân tại A, BC = ${fmt(a)}, AB = AC = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ cân tại $${L[0]}$`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[0], L[2]]] }, source: 'template' }];
            break;
        }
        case BASE.TRI_GENERAL:
            pts = [
                [0, 0],
                [a, 0],
                [bb * Math.cos(ang), bb * Math.sin(ang)]
            ];
            if (Math.sin(ang) < 1e-6) error = 'Góc phải nằm trong (0°; 180°)';
            name = `tam giác có AB = ${fmt(a)}, AC = ${fmt(bb)}, góc A = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [{ text: `$\\widehat{${L[1]}${L[0]}${L[2]}} = ${fmtN(p.ang ?? 60)}^\\circ$`, check: { rel: 'angle', pts: [L[1], L[0], L[2]], deg: p.ang ?? 60 }, source: 'template' }];
            break;
        case BASE.SQUARE:
            pts = [
                [0, 0],
                [a, 0],
                [a, a],
                [0, a]
            ];
            name = `hình vuông cạnh ${fmt(a)}`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình vuông cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[3]], [L[3], L[0]]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' }
            ];
            break;
        case BASE.RECT:
            pts = [
                [0, 0],
                [a, 0],
                [a, bb],
                [0, bb]
            ];
            name = `hình chữ nhật AB = ${fmt(a)}, AD = ${fmt(bb)}`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình chữ nhật`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' }
            ];
            break;
        case BASE.RHOMBUS:
            pts = [
                [0, 0],
                [a, 0],
                [a + a * Math.cos(ang), a * Math.sin(ang)],
                [a * Math.cos(ang), a * Math.sin(ang)]
            ];
            name = `hình thoi cạnh ${fmt(a)}, góc BAD = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình thoi cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[3]], [L[3], L[0]]] }, source: 'template' },
                { text: `$\\widehat{${L[1]}${L[0]}${L[3]}} = ${fmtN(p.ang ?? 60)}^\\circ$`, check: { rel: 'angle', pts: [L[1], L[0], L[3]], deg: p.ang ?? 60 }, source: 'template' }
            ];
            break;
        case BASE.PARA:
            pts = [
                [0, 0],
                [a, 0],
                [a + bb * Math.cos(ang), bb * Math.sin(ang)],
                [bb * Math.cos(ang), bb * Math.sin(ang)]
            ];
            name = `hình bình hành AB = ${fmt(a)}, AD = ${fmt(bb)}, góc BAD = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} \\parallel ${L[1]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[3]], b: [L[1], L[2]] }, source: 'template' }
            ];
            break;
        case BASE.TRAP_RIGHT:
            pts = [
                [0, 0],
                [a, 0],
                [bb, bh],
                [0, bh]
            ];
            name = `hình thang vuông tại A và D, AB = ${fmt(a)}, DC = ${fmt(bb)}, AD = ${fmt(bh)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} \\perp ${L[0]}${L[1]}$`, check: { rel: 'perp', a: [L[0], L[3]], b: [L[0], L[1]] }, source: 'template' }
            ];
            break;
        case BASE.TRAP_ISO:
            pts = [
                [0, 0],
                [a, 0],
                [(a + bb) / 2, bh],
                [(a - bb) / 2, bh]
            ];
            name = `hình thang cân, AB = ${fmt(a)}, DC = ${fmt(bb)}, cao ${fmt(bh)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} = ${L[1]}${L[2]}$`, check: { rel: 'equalLen', segs: [[L[0], L[3]], [L[1], L[2]]] }, source: 'template' }
            ];
            break;
        case BASE.REGULAR:
        default: {
            const R = a / (2 * Math.sin(Math.PI / n));
            for (let i = 0; i < n; i++) {
                const t = -Math.PI / 2 - Math.PI / n + (2 * Math.PI * i) / n;
                pts.push([R * Math.cos(t), R * Math.sin(t)]);
            }
            name = `đa giác đều ${n} cạnh, cạnh ${fmt(a)}`;
            facts = (L) => [
                {
                    text: `Đáy là đa giác đều ${n} cạnh, cạnh ${fmt(a)}`,
                    check: { rel: 'equalLen', segs: L.slice(0, n).map((x, i) => [x, L[(i + 1) % n]] as [string, string]) },
                    source: 'template'
                }
            ];
        }
    }
    let center: [number, number];
    let centerName = 'tâm đáy';
    if (pts.length === 3) {
        const [c, nm] = triCenter2(pts[0], pts[1], pts[2], b === BASE.TRI_EQUI ? 0 : tc);
        center = c;
        centerName = b === BASE.TRI_EQUI ? 'tâm tam giác đều' : nm;
    } else if (b === BASE.TRAP_RIGHT || b === BASE.TRAP_ISO) {
        center = lineInter2(pts[0], pts[2], pts[1], pts[3]);
        centerName = 'giao điểm hai đường chéo';
    } else {
        center = [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
        centerName = pts.length === 4 ? 'giao điểm hai đường chéo' : 'tâm đa giác đều';
    }
    return { pts, center, centerName, error, name, facts };
}

export { usesB, usesAng, usesBh };
