// Đáy của hình chóp / lăng trụ / chóp cụt: sinh tọa độ 2D trong mặt phẳng Oxy (z = 0).

import type { Fact } from '../geometry-core/types';
import { isLetterUnit, rationalApprox, simplifySqrt } from '../geometry-core/exact';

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
    REGULAR: 11,
    TRI_RIGHT_C: 12,
    TRI_ISO_B: 13,
    TRI_ISO_C: 14,
    TRAP_RIGHT_AB: 15,
    TRAP_ISO_AD: 16,
    QUAD: 17
} as const;

export const BASE_OPTIONS: { value: number; label: string }[] = [
    { value: BASE.TRI_EQUI, label: 'Tam giác đều' },
    { value: BASE.TRI_RIGHT_A, label: 'Tam giác vuông tại A' },
    { value: BASE.TRI_RIGHT_B, label: 'Tam giác vuông tại B' },
    { value: BASE.TRI_RIGHT_C, label: 'Tam giác vuông tại C' },
    { value: BASE.TRI_ISO, label: 'Tam giác cân tại A' },
    { value: BASE.TRI_ISO_B, label: 'Tam giác cân tại B' },
    { value: BASE.TRI_ISO_C, label: 'Tam giác cân tại C' },
    { value: BASE.TRI_GENERAL, label: 'Tam giác bất kỳ' },
    { value: BASE.SQUARE, label: 'Hình vuông' },
    { value: BASE.RECT, label: 'Hình chữ nhật' },
    { value: BASE.RHOMBUS, label: 'Hình thoi' },
    { value: BASE.PARA, label: 'Hình bình hành' },
    { value: BASE.TRAP_RIGHT, label: 'Hình thang vuông tại A, D' },
    { value: BASE.TRAP_RIGHT_AB, label: 'Hình thang vuông tại A, B' },
    { value: BASE.TRAP_ISO, label: 'Hình thang cân (AB ∥ CD)' },
    { value: BASE.TRAP_ISO_AD, label: 'Hình thang cân (AD ∥ BC)' },
    { value: BASE.QUAD, label: 'Tứ giác bất kỳ' },
    { value: BASE.REGULAR, label: 'Đa giác đều n cạnh' }
];

const oneOf = (list: readonly number[]) => {
    const set = new Set<number>(list);
    return (b: number) => set.has(b);
};
export const isTriangleBase = oneOf([BASE.TRI_EQUI, BASE.TRI_RIGHT_A, BASE.TRI_RIGHT_B, BASE.TRI_ISO, BASE.TRI_GENERAL, BASE.TRI_RIGHT_C, BASE.TRI_ISO_B, BASE.TRI_ISO_C]);
const usesB = oneOf([
    BASE.TRI_RIGHT_A,
    BASE.TRI_RIGHT_B,
    BASE.TRI_RIGHT_C,
    BASE.TRI_ISO,
    BASE.TRI_ISO_B,
    BASE.TRI_ISO_C,
    BASE.TRI_GENERAL,
    BASE.RECT,
    BASE.PARA,
    BASE.TRAP_RIGHT,
    BASE.TRAP_ISO,
    BASE.TRAP_RIGHT_AB,
    BASE.TRAP_ISO_AD
]);
const usesAng = oneOf([BASE.TRI_GENERAL, BASE.RHOMBUS, BASE.PARA]);
const usesBh = oneOf([BASE.TRAP_RIGHT, BASE.TRAP_ISO, BASE.TRAP_RIGHT_AB, BASE.TRAP_ISO_AD]);

/** Tên đỉnh đáy: A, B, C, … (bỏ S, O, H, I dành cho đỉnh/tâm/chân đường cao) */
export const BASE_LETTERS = 'ABCDEFGJKLMNPQRTUVWXYZ'.split('');
export const baseLabel = (i: number) => (i < BASE_LETTERS.length ? BASE_LETTERS[i] : `A${i + 1}`);

export type BaseKey = 'a' | 'b' | 'ang' | 'bh' | 'cx' | 'cy' | 'dx' | 'dy';

/** Tên tham số đáy, gọi theo tên đỉnh thật L (mặc định A, B, C, D) */
export function baseParamLabel(b: number, key: BaseKey, L: string[] = BASE_LETTERS): string {
    const s = (i: number, j: number) => `${L[i]}${L[j]}`;
    switch (key) {
        case 'a':
            if (b === BASE.TRI_ISO) return `Cạnh đáy ${s(1, 2)}`;
            if (b === BASE.TRI_ISO_B || b === BASE.TRI_RIGHT_C) return `Cạnh ${s(0, 2)}`;
            if (b === BASE.TRAP_ISO_AD) return `Đáy lớn ${s(0, 3)}`;
            if (b === BASE.SQUARE || b === BASE.TRI_EQUI || b === BASE.RHOMBUS || b === BASE.REGULAR) return 'Cạnh đáy a';
            return `Cạnh ${s(0, 1)}`;
        case 'b':
            if (b === BASE.TRI_RIGHT_A || b === BASE.TRI_GENERAL) return `Cạnh ${s(0, 2)}`;
            if (b === BASE.TRI_RIGHT_B || b === BASE.TRI_RIGHT_C) return `Cạnh ${s(1, 2)}`;
            if (b === BASE.TRI_ISO) return `Cạnh bên ${s(0, 1)} = ${s(0, 2)}`;
            if (b === BASE.TRI_ISO_B) return `Cạnh bên ${s(1, 0)} = ${s(1, 2)}`;
            if (b === BASE.TRI_ISO_C) return `Cạnh bên ${s(2, 0)} = ${s(2, 1)}`;
            if (b === BASE.TRAP_RIGHT_AB || b === BASE.TRAP_ISO_AD) return `Đáy nhỏ ${s(1, 2)}`;
            if (b === BASE.TRAP_RIGHT || b === BASE.TRAP_ISO) return `Đáy nhỏ ${s(3, 2)}`;
            return `Cạnh ${s(0, 3)}`;
        case 'ang':
            return b === BASE.TRI_GENERAL ? `Góc ${L[1]}${L[0]}${L[2]}` : `Góc ${L[1]}${L[0]}${L[3]}`;
        case 'bh':
            return b === BASE.TRAP_RIGHT ? `Chiều cao ${s(0, 3)}` : b === BASE.TRAP_RIGHT_AB ? `Đáy lớn ${s(0, 3)}` : 'Chiều cao hình thang';
        case 'cx':
            return `Hoành độ ${L[2]}`;
        case 'cy':
            return `Tung độ ${L[2]}`;
        case 'dx':
            return `Hoành độ ${L[3]}`;
        case 'dy':
            return `Tung độ ${L[3]}`;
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

/** x = k√m/q với m không chính phương, q ≤ 60; null nếu không khớp (sai số tương đối 1e-9) */
function radical(x: number): { k: number; m: number; q: number } | null {
    const near = (y: number) => Math.abs(y - x) <= 1e-9 * Math.max(1, x);
    const r = rationalApprox(x, 60);
    if (r && r[0] > 0 && near(r[0] / r[1])) return { k: r[0], m: 1, q: r[1] };
    // x² = p/q → x = √(pq)/q
    const s = rationalApprox(x * x, 3600);
    if (!s || s[0] <= 0 || !near(Math.sqrt(s[0] / s[1]))) return null;
    const [k, m] = simplifySqrt(s[0] * s[1]);
    let [u, v] = [k, s[1]];
    while (v) [u, v] = [v, u % v];
    const q = s[1] / u;
    return q <= 60 && m <= 1000 && k / u <= 1000 ? { k: k / u, m, q } : null;
}

/** Độ dài dạng gọn: p·√n/q (theo đơn vị nếu có); không nhận dạng được thì số gần đúng. */
export function lenText(x: number, unit = LEN_UNIT): string {
    if (!Number.isFinite(x)) return '?';
    if (Math.abs(x) < 1e-12) return '0';
    const ax = Math.abs(x);
    const sign = x < 0 ? '−' : '';
    /** a, x: chữ làm đơn vị; cm, dm: đơn vị đo */
    const letter = isLetterUnit(unit);
    const tail = unit && !letter ? ` ${unit}` : '';
    const r = radical(ax);
    // số thập phân gọn (2,5; 0,35a) giữ dạng quen thuộc; 7/3, 3a/2 viết phân số
    const short = Math.abs(Math.round(ax * 1000) / 1000 - ax) < 1e-12;
    if (!r || (r.m === 1 && r.q !== 1 && short && (!letter || r.q > 8))) return `${sign}${fmtN(ax)}${letter ? unit : tail}`;
    const u = letter ? unit : '';
    const sq = r.m > 1 ? `√${r.m}` : '';
    return `${sign}${r.k === 1 && (u || sq) ? '' : r.k}${u}${sq}${r.q !== 1 ? `/${r.q}` : ''}${tail}`;
}

/** Độ dài trong mô tả và giả thiết của mẫu. */
export const fmt = (x: number) => lenText(x);

/** Tọa độ các đỉnh đáy (A ở gốc, AB dọc Ox với phần lớn loại đáy), thứ tự ngược chiều kim đồng hồ */
export function basePoints(p: Record<string, number>): [number, number][] {
    const b = p.base ?? BASE.SQUARE;
    const a = p.a ?? 4,
        bb = p.b ?? 3,
        ang = (p.ang ?? 60) * deg,
        bh = p.bh ?? 3;
    /** nửa cạnh đáy và chiều cao của tam giác cân (cạnh đáy a, cạnh bên b) */
    const iso = Math.sqrt(Math.max(bb * bb - (a * a) / 4, 1e-6));
    switch (b) {
        case BASE.TRI_EQUI:
            return [
                [0, 0],
                [a, 0],
                [a / 2, (a * Math.sqrt(3)) / 2]
            ];
        case BASE.TRI_RIGHT_A:
            return [
                [0, 0],
                [a, 0],
                [0, bb]
            ];
        case BASE.TRI_RIGHT_B:
            return [
                [0, 0],
                [a, 0],
                [a, bb]
            ];
        case BASE.TRI_RIGHT_C: {
            // AB nằm trên Ox, C ở phía trên: CA = a, CB = b
            const c = Math.hypot(a, bb);
            return [
                [0, 0],
                [c, 0],
                [(a * a) / c, (a * bb) / c]
            ];
        }
        case BASE.TRI_ISO:
            return [
                [0, 0],
                [iso, -a / 2],
                [iso, a / 2]
            ];
        case BASE.TRI_ISO_B:
            return [
                [0, 0],
                [a / 2, -iso],
                [a, 0]
            ];
        case BASE.TRI_ISO_C:
            return [
                [0, 0],
                [a, 0],
                [a / 2, iso]
            ];
        case BASE.TRI_GENERAL:
            return [
                [0, 0],
                [a, 0],
                [bb * Math.cos(ang), bb * Math.sin(ang)]
            ];
        case BASE.SQUARE:
            return [
                [0, 0],
                [a, 0],
                [a, a],
                [0, a]
            ];
        case BASE.RECT:
            return [
                [0, 0],
                [a, 0],
                [a, bb],
                [0, bb]
            ];
        case BASE.RHOMBUS:
            return [
                [0, 0],
                [a, 0],
                [a + a * Math.cos(ang), a * Math.sin(ang)],
                [a * Math.cos(ang), a * Math.sin(ang)]
            ];
        case BASE.PARA:
            return [
                [0, 0],
                [a, 0],
                [a + bb * Math.cos(ang), bb * Math.sin(ang)],
                [bb * Math.cos(ang), bb * Math.sin(ang)]
            ];
        case BASE.TRAP_RIGHT:
            return [
                [0, 0],
                [a, 0],
                [bb, bh],
                [0, bh]
            ];
        case BASE.TRAP_RIGHT_AB:
            return [
                [0, 0],
                [a, 0],
                [a, bb],
                [0, bh]
            ];
        case BASE.TRAP_ISO:
            return [
                [0, 0],
                [a, 0],
                [(a + bb) / 2, bh],
                [(a - bb) / 2, bh]
            ];
        case BASE.TRAP_ISO_AD:
            return [
                [0, 0],
                [bh, (a - bb) / 2],
                [bh, (a + bb) / 2],
                [0, a]
            ];
        case BASE.QUAD:
            return [
                [0, 0],
                [a, 0],
                [p.cx ?? 4, p.cy ?? 3],
                [p.dx ?? 0.5, p.dy ?? 2.5]
            ];
        case BASE.REGULAR:
        default: {
            const n = regularCount(p);
            const R = a / (2 * Math.sin(Math.PI / n));
            return Array.from({ length: n }, (_, i) => {
                const t = -Math.PI / 2 - Math.PI / n + (2 * Math.PI * i) / n;
                return [R * Math.cos(t), R * Math.sin(t)] as [number, number];
            });
        }
    }
}

const regularCount = (p: Record<string, number>) => Math.max(3, Math.min(12, Math.round(p.n ?? 6)));

/** tứ giác lồi (các đỉnh theo thứ tự ngược chiều kim đồng hồ) */
function convexQuad(q: [number, number][]): boolean {
    return q.every((_, i) => {
        const [a, b, c] = [q[i], q[(i + 1) % 4], q[(i + 2) % 4]];
        return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 1e-9;
    });
}

/** Đáy: tọa độ, tâm, tên gọi và dữ kiện, viết theo tên đỉnh L */
export function baseShape(p: Record<string, number>, L: string[] = BASE_LETTERS): BaseShape {
    const s = (i: number, j: number) => `${L[i]}${L[j]}`;
    const b = p.base ?? BASE.SQUARE;
    const a = p.a ?? 4,
        bb = p.b ?? 3,
        ang = (p.ang ?? 60) * deg,
        bh = p.bh ?? 3,
        n = regularCount(p);
    const tc = Math.round(p.tc ?? 0);
    const pts = basePoints(p);
    let name = '';
    let error: string | undefined;
    let facts: (L: string[]) => Fact[] = () => [];
    switch (b) {
        case BASE.TRI_EQUI:
            name = `tam giác đều cạnh ${fmt(a)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ là tam giác đều cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[0]]] }, source: 'template' }];
            break;
        case BASE.TRI_RIGHT_A:
            name = `tam giác vuông tại ${L[0]}, ${s(0, 1)} = ${fmt(a)}, ${s(0, 2)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ vuông tại $${L[0]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[2]] }, source: 'template' }];
            break;
        case BASE.TRI_RIGHT_B:
            name = `tam giác vuông tại ${L[1]}, ${s(0, 1)} = ${fmt(a)}, ${s(1, 2)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ vuông tại $${L[1]}$`, check: { rel: 'perp', a: [L[1], L[0]], b: [L[1], L[2]] }, source: 'template' }];
            break;
        case BASE.TRI_ISO: {
            if (bb * bb - (a * a) / 4 <= 0) error = 'Cạnh bên phải lớn hơn nửa cạnh đáy';
            name = `tam giác cân tại ${L[0]}, ${s(1, 2)} = ${fmt(a)}, ${s(0, 1)} = ${s(0, 2)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ cân tại $${L[0]}$`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[0], L[2]]] }, source: 'template' }];
            break;
        }
        case BASE.TRI_RIGHT_C:
            name = `tam giác vuông tại ${L[2]}, ${s(0, 2)} = ${fmt(a)}, ${s(1, 2)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ vuông tại $${L[2]}$`, check: { rel: 'perp', a: [L[2], L[0]], b: [L[2], L[1]] }, source: 'template' }];
            break;
        case BASE.TRI_ISO_B:
            if (bb * bb - (a * a) / 4 <= 0) error = 'Cạnh bên phải lớn hơn nửa cạnh đáy';
            name = `tam giác cân tại ${L[1]}, ${s(0, 2)} = ${fmt(a)}, ${s(1, 0)} = ${s(1, 2)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ cân tại $${L[1]}$`, check: { rel: 'equalLen', segs: [[L[1], L[0]], [L[1], L[2]]] }, source: 'template' }];
            break;
        case BASE.TRI_ISO_C:
            if (bb * bb - (a * a) / 4 <= 0) error = 'Cạnh bên phải lớn hơn nửa cạnh đáy';
            name = `tam giác cân tại ${L[2]}, ${s(0, 1)} = ${fmt(a)}, ${s(2, 0)} = ${s(2, 1)} = ${fmt(bb)}`;
            facts = (L) => [{ text: `$${L[0]}${L[1]}${L[2]}$ cân tại $${L[2]}$`, check: { rel: 'equalLen', segs: [[L[2], L[0]], [L[2], L[1]]] }, source: 'template' }];
            break;
        case BASE.TRI_GENERAL:
            if (Math.sin(ang) < 1e-6) error = 'Góc phải nằm trong (0°; 180°)';
            name = `tam giác có ${s(0, 1)} = ${fmt(a)}, ${s(0, 2)} = ${fmt(bb)}, góc ${L[0]} = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [{ text: `$\\widehat{${L[1]}${L[0]}${L[2]}} = ${fmtN(p.ang ?? 60)}^\\circ$`, check: { rel: 'angle', pts: [L[1], L[0], L[2]], deg: p.ang ?? 60 }, source: 'template' }];
            break;
        case BASE.SQUARE:
            name = `hình vuông cạnh ${fmt(a)}`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình vuông cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[3]], [L[3], L[0]]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' }
            ];
            break;
        case BASE.RECT:
            name = `hình chữ nhật ${s(0, 1)} = ${fmt(a)}, ${s(0, 3)} = ${fmt(bb)}`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình chữ nhật`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' }
            ];
            break;
        case BASE.RHOMBUS:
            name = `hình thoi cạnh ${fmt(a)}, góc ${L[1]}${L[0]}${L[3]} = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [
                { text: `$${L.slice(0, 4).join('')}$ là hình thoi cạnh ${fmt(a)}`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[1], L[2]], [L[2], L[3]], [L[3], L[0]]] }, source: 'template' },
                { text: `$\\widehat{${L[1]}${L[0]}${L[3]}} = ${fmtN(p.ang ?? 60)}^\\circ$`, check: { rel: 'angle', pts: [L[1], L[0], L[3]], deg: p.ang ?? 60 }, source: 'template' }
            ];
            break;
        case BASE.PARA:
            name = `hình bình hành ${s(0, 1)} = ${fmt(a)}, ${s(0, 3)} = ${fmt(bb)}, góc ${L[1]}${L[0]}${L[3]} = ${fmtN(p.ang ?? 60)}°`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} \\parallel ${L[1]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[3]], b: [L[1], L[2]] }, source: 'template' }
            ];
            break;
        case BASE.TRAP_RIGHT:
            name = `hình thang vuông tại ${L[0]} và ${L[3]}, ${s(0, 1)} = ${fmt(a)}, ${s(3, 2)} = ${fmt(bb)}, ${s(0, 3)} = ${fmt(bh)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} \\perp ${L[0]}${L[1]}$`, check: { rel: 'perp', a: [L[0], L[3]], b: [L[0], L[1]] }, source: 'template' }
            ];
            break;
        case BASE.TRAP_RIGHT_AB:
            name = `hình thang vuông tại ${L[0]} và ${L[1]}, ${s(0, 1)} = ${fmt(a)}, ${s(1, 2)} = ${fmt(bb)}, ${s(0, 3)} = ${fmt(bh)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[3]} \\parallel ${L[1]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[3]], b: [L[1], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' }
            ];
            break;
        case BASE.TRAP_ISO_AD: {
            const leg = Math.hypot(bh, (a - bb) / 2);
            name = `hình thang cân, ${s(0, 3)} = ${fmt(a)}, ${s(1, 2)} = ${fmt(bb)}, ${s(0, 1)} = ${s(2, 3)} = ${fmt(leg)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[3]} \\parallel ${L[1]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[3]], b: [L[1], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[1]} = ${L[3]}${L[2]}$`, check: { rel: 'equalLen', segs: [[L[0], L[1]], [L[3], L[2]]] }, source: 'template' }
            ];
            break;
        }
        case BASE.QUAD:
            if (!convexQuad(pts)) error = 'Bốn đỉnh đáy phải tạo thành tứ giác lồi';
            name = `tứ giác, ${[0, 1, 2, 3].map((i) => `${s(i, (i + 1) % 4)} = ${fmt(Math.hypot(pts[(i + 1) % 4][0] - pts[i][0], pts[(i + 1) % 4][1] - pts[i][1]))}`).join(', ')}`;
            break;
        case BASE.TRAP_ISO:
            name = `hình thang cân, ${s(0, 1)} = ${fmt(a)}, ${s(3, 2)} = ${fmt(bb)}, cao ${fmt(bh)}`;
            facts = (L) => [
                { text: `$${L[0]}${L[1]} \\parallel ${L[3]}${L[2]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[3], L[2]] }, source: 'template' },
                { text: `$${L[0]}${L[3]} = ${L[1]}${L[2]}$`, check: { rel: 'equalLen', segs: [[L[0], L[3]], [L[1], L[2]]] }, source: 'template' }
            ];
            break;
        case BASE.REGULAR:
        default: {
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
    } else if (usesBh(b) || b === BASE.QUAD) {
        center = lineInter2(pts[0], pts[2], pts[1], pts[3]);
        centerName = 'giao điểm hai đường chéo';
    } else {
        center = [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
        centerName = pts.length === 4 ? 'giao điểm hai đường chéo' : 'tâm đa giác đều';
    }
    return { pts, center, centerName, error, name, facts };
}

export { usesB, usesAng, usesBh };
