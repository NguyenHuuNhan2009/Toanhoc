// Mẫu hình khối có tham số: tứ diện, hình chóp, chóp cụt, lăng trụ, hộp, đa diện đều, khối tròn xoay.
// Mỗi mẫu sinh tọa độ đỉnh từ tham số → ràng buộc (đều, vuông góc, song song…) luôn được bảo toàn
// khi đổi tham số. Dữ kiện (facts) đi kèm được kiểm tra lại bằng tọa độ trong Geometry Inspector.

import { convexHull, orientOutward } from '../geometry-core/polyhedron';
import type { Fact, FactRel, PolyhedronData, RoundData, SolidMeta } from '../geometry-core/types';
import type { V3 } from '../geometry-core/vec3';
import { BASE, BASE_OPTIONS, baseLabel, baseParamLabel, baseShape, fmt, fmtN, isTriangleBase, lenText, usesAng, usesB, usesBh, type BaseKey } from './bases';

export interface Option {
    value: number;
    label: string;
}

export interface ParamSpec {
    key: string;
    /** L: tên thật của các đỉnh (mặc định tên của mẫu) */
    label: string | ((p: Record<string, number>, L?: string[]) => string);
    min: number;
    max: number;
    step: number;
    def: number;
    group: string;
    kind?: 'num' | 'int' | 'choice' | 'deg';
    options?: Option[] | ((p: Record<string, number>, L?: string[]) => Option[]);
    show?: (p: Record<string, number>) => boolean;
    /** đổi tham số này làm thay đổi số đỉnh → phải dựng lại khối */
    structural?: boolean;
}

export type AuxSpec =
    | { op: 'segment'; a: string; b: string }
    | { op: 'foot'; from: string; plane: [string, string, string]; name: string }
    | { op: 'diagInter'; d1: [string, string]; d2: [string, string]; name: string }
    | { op: 'midpoint'; a: string; b: string; name: string; segFrom?: string };

export interface HandleSpec {
    label: string;
    param: string;
    dir: V3;
    factor?: number;
}

export interface TemplateOut {
    pts: V3[];
    faces?: number[][];
    bases?: number[];
    meta?: SolidMeta;
    round?: RoundData;
    error?: string;
}

/** Tên thay cho tên mặc định: chân đường cao, tâm đáy (H, O, G) và tên khối ("solid": tứ diện ABCD) */
export type AuxNames = Record<string, string>;

export interface Template {
    key: string;
    name: string;
    params: ParamSpec[];
    labels: (p: Record<string, number>) => string[];
    build: (p: Record<string, number>) => TemplateOut;
    facts: (p: Record<string, number>, L: string[], N?: AuxNames) => Fact[];
    aux?: (p: Record<string, number>, L: string[], N?: AuxNames) => AuxSpec[];
    handles?: (p: Record<string, number>, L: string[]) => HandleSpec[];
    describe: (p: Record<string, number>, L: string[], N?: AuxNames) => string;
}

const deg = Math.PI / 180;
const S3 = Math.sqrt(3);

export function defaults(t: Template): Record<string, number> {
    const p: Record<string, number> = {};
    for (const s of t.params) p[s.key] = s.def;
    return p;
}

export function paramLabel(s: ParamSpec, p: Record<string, number>, L?: string[]): string {
    return typeof s.label === 'function' ? s.label(p, L) : s.label;
}

export function paramOptions(s: ParamSpec, p: Record<string, number>, L?: string[]): Option[] {
    return (typeof s.options === 'function' ? s.options(p, L) : s.options) ?? [];
}

function poly(pts: V3[], faces: number[][], bases: number[] | undefined, meta: SolidMeta): TemplateOut {
    const o = orientOutward({ pts, faces, bases } as PolyhedronData);
    return { pts, faces: o.faces, bases, meta };
}

// ------------------------------------------------------------------ tham số đáy dùng chung

const g = { base: 'Đáy', size: 'Kích thước đáy', apex: 'Đỉnh & chân đường cao', height: 'Chiều cao', side: 'Cạnh bên', coord: 'Tọa độ' };

type P = Record<string, number>;

/** baseOf: lấy tên các đỉnh đáy từ tên các đỉnh của khối */
function baseParams(defBase: number = BASE.SQUARE, baseOf: (L: string[]) => string[] = (L) => L): ParamSpec[] {
    const lab = (k: BaseKey) => (p: P, L?: string[]) => baseParamLabel(p.base, k, L && baseOf(L));
    const quad = (key: BaseKey, def: number): ParamSpec => ({ key, label: lab(key), min: -10, max: 10, step: 0.25, def, group: g.size, show: (p) => p.base === BASE.QUAD });
    return [
        { key: 'base', label: 'Loại đáy', min: 0, max: 17, step: 1, def: defBase, group: g.base, kind: 'choice', options: BASE_OPTIONS, structural: true },
        { key: 'n', label: 'Số cạnh đáy n', min: 3, max: 12, step: 1, def: 6, group: g.base, kind: 'int', show: (p) => p.base === BASE.REGULAR, structural: true },
        { key: 'a', label: lab('a'), min: 0.5, max: 12, step: 0.5, def: 4, group: g.size },
        { key: 'b', label: lab('b'), min: 0.5, max: 12, step: 0.5, def: 3, group: g.size, show: (p) => usesB(p.base) },
        { key: 'ang', label: lab('ang'), min: 10, max: 170, step: 1, def: 60, group: g.size, kind: 'deg', show: (p) => usesAng(p.base) },
        { key: 'bh', label: lab('bh'), min: 0.5, max: 12, step: 0.5, def: 3, group: g.size, show: (p) => usesBh(p.base) },
        quad('cx', 4),
        quad('cy', 3),
        quad('dx', 0.5),
        quad('dy', 2.5),
        {
            key: 'tc',
            label: 'Tâm của tam giác đáy',
            min: 0,
            max: 3,
            step: 1,
            def: 0,
            group: g.apex,
            kind: 'choice',
            options: [
                { value: 0, label: 'Trọng tâm G' },
                { value: 1, label: 'Tâm ngoại tiếp O' },
                { value: 2, label: 'Tâm nội tiếp I' },
                { value: 3, label: 'Trực tâm H' }
            ],
            show: (p) => isTriangleBase(p.base) && p.base !== BASE.TRI_EQUI && (p.foot === 0 || p.lat === 2)
        }
    ];
}

/** các cạnh (và đường chéo của tứ giác) có thể chứa chân đường cao: chỉ số hai đầu mút */
export function footSegments(n: number): [number, number][] {
    if (n === 3) return [[0, 1], [1, 2], [2, 0]];
    if (n === 4) return [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    return Array.from({ length: n }, (_, i) => [i, (i + 1) % n] as [number, number]);
}

const segOf = (p: P): [number, number] => {
    const list = footSegments(baseCount(p));
    return list[Math.max(0, Math.min(list.length - 1, Math.round(p.fs ?? 0)))];
};

/** chọn cạnh / đường chéo và tỉ số cho điểm chia */
function ratioParams(group: string, show: (p: P) => boolean, baseOf: (L: string[]) => string[], foot = 'H'): ParamSpec[] {
    const names = (p: P, L?: string[]) => (L ? baseOf(L) : Array.from({ length: baseCount(p) }, (_, i) => baseLabel(i)));
    return [
        {
            key: 'fs',
            label: `${foot} nằm trên`,
            min: 0,
            max: 11,
            step: 1,
            def: 0,
            group,
            kind: 'choice',
            options: (p, L) => footSegments(baseCount(p)).map(([i, j], value) => ({ value, label: `${baseCount(p) === 4 && value > 3 ? 'Đường chéo' : 'Cạnh'} ${names(p, L)[i]}${names(p, L)[j]}` })),
            show
        },
        {
            key: 'fk',
            label: (p, L) => {
                const [i, j] = segOf(p);
                const N = names(p, L);
                return `Tỉ số ${N[i]}${foot} : ${N[i]}${N[j]}`;
            },
            min: -1,
            max: 2,
            step: 0.05,
            def: 0.5,
            group,
            show
        }
    ];
}

function baseCount(p: Record<string, number>): number {
    if (isTriangleBase(p.base)) return 3;
    if (p.base === BASE.REGULAR) return Math.max(3, Math.min(12, Math.round(p.n)));
    return 4;
}

/** Hệ đáy có tâm ở gốc (đa giác đều) hay đỉnh A ở gốc */
const regularBase = (b: number) => b === BASE.TRI_EQUI || b === BASE.SQUARE || b === BASE.REGULAR;

// ------------------------------------------------------------------ HÌNH CHÓP

export const FOOT = { CENTER: 0, A: 1, MID_AB: 2, FREE: 3, B: 4, C: 5, D: 6, RATIO: 7 } as const;
/** chân đường cao là đỉnh thứ mấy của đáy n đỉnh (−1: không phải đỉnh) */
export function footVertex(foot: number, n: number): number {
    const i = foot === FOOT.A ? 0 : foot === FOOT.B ? 1 : foot === FOOT.C ? 2 : foot === FOOT.D ? 3 : -1;
    return i < n ? i : -1;
}

function footParam(label: string, apex: boolean): ParamSpec {
    return {
        key: 'foot',
        label,
        min: 0,
        max: 7,
        step: 1,
        def: 0,
        group: g.apex,
        kind: 'choice',
        options: (p, L) => {
            const n = baseCount(p);
            const N = L ? (apex ? L.slice(1) : L) : Array.from({ length: n }, (_, i) => baseLabel(i));
            const S = apex ? (L?.[0] ?? 'S') : '';
            const vertex = (value: number, i: number) => ({ value, label: apex ? `Đỉnh ${N[i]} (${S}${N[i]} ⊥ đáy)` : `Đỉnh ${N[i]}` });
            return [
                { value: FOOT.CENTER, label: 'Tâm đáy' },
                vertex(FOOT.A, 0),
                vertex(FOOT.B, 1),
                vertex(FOOT.C, 2),
                ...(n > 3 ? [vertex(FOOT.D, 3)] : []),
                { value: FOOT.MID_AB, label: `Trung điểm cạnh ${N[0]}${N[1]}` },
                { value: FOOT.RATIO, label: n === 4 ? 'Điểm chia một cạnh / đường chéo' : 'Điểm chia một cạnh' },
                { value: FOOT.FREE, label: 'Điểm tùy chọn' }
            ];
        }
    };
}

/** điểm P + k(Q − P) trên cạnh / đường chéo đã chọn */
function ratioPoint(p: P, base: V3[]): [number, number] {
    const [i, j] = segOf(p);
    const k = p.fk ?? 0.5;
    return [base[i][0] + k * (base[j][0] - base[i][0]), base[i][1] + k * (base[j][1] - base[i][1])];
}

/** "trung điểm $AB$" hoặc "điểm trên $AC$ với $AH = \\frac14 AC$" */
function ratioText(p: P, base: string[], H: string): string {
    const [i, j] = segOf(p);
    const k = p.fk ?? 0.5;
    if (Math.abs(k - 0.5) < 1e-12) return `trung điểm $${base[i]}${base[j]}$`;
    return `điểm trên $${base[i]}${base[j]}$ với $${base[i]}${H} = ${lenText(k, '')}\\,${base[i]}${base[j]}$`;
}

/** dữ kiện kiểm tra được của điểm chia */
function ratioFact(p: P, base: string[], H: string): Fact[] {
    const [i, j] = segOf(p);
    if (Math.abs(p.fk ?? 0.5) < 1e-9) return [];
    if (Math.abs((p.fk ?? 0.5) - 0.5) < 1e-12) return [{ text: `$${H}$ là trung điểm $${base[i]}${base[j]}$`, check: { rel: 'midpoint', m: H, a: base[i], b: base[j] }, source: 'template' }];
    return [{ text: `$${H}$ thuộc đường thẳng $${base[i]}${base[j]}$`, check: { rel: 'parallel', a: [base[i], H], b: [base[i], base[j]] }, source: 'template' }];
}

/** tọa độ đáy trong hệ trục của mẫu: đáy đều → tâm ở gốc O; còn lại → đỉnh thứ nhất ở gốc O */
export function baseFrame(p: P): { B: ReturnType<typeof baseShape>; base: V3[]; center: [number, number] } {
    const B = baseShape(p);
    const off = regularBase(p.base) ? B.center : [0, 0];
    return { B, base: B.pts.map((q) => [q[0] - off[0], q[1] - off[1], 0]), center: [B.center[0] - off[0], B.center[1] - off[1]] };
}

export function pyramidCore(p: P) {
    const { B, base, center } = baseFrame(p);
    let f: [number, number];
    const v = footVertex(p.foot, base.length);
    if (v >= 0) f = [base[v][0], base[v][1]];
    else if (p.foot === FOOT.MID_AB) f = [(base[0][0] + base[1][0]) / 2, (base[0][1] + base[1][1]) / 2];
    else if (p.foot === FOOT.FREE) f = [p.fx ?? 1, p.fy ?? 1];
    else if (p.foot === FOOT.RATIO) f = ratioPoint(p, base);
    else f = center;
    return { B, base, foot: [f[0], f[1], 0] as V3 };
}

/** "Chiều cao SA" khi chân đường cao là đỉnh A, còn lại không gọi tên chân (O, H… tùy loại đáy) */
function heightLabel(p: Record<string, number>, L?: string[]): string {
    const v = footVertex(p.foot, baseCount(p));
    return v < 0 ? 'Chiều cao' : `Chiều cao ${L?.[0] ?? 'S'}${L?.[v + 1] ?? baseLabel(v)}`;
}

const pyramid: Template = {
    key: 'pyramid',
    name: 'Hình chóp',
    params: [
        ...baseParams(BASE.SQUARE, (L) => L.slice(1)),
        footParam('Chân đường cao', true),
        ...ratioParams(g.apex, (p) => p.foot === FOOT.RATIO, (L) => L.slice(1)),
        { key: 'fx', label: 'Hoành độ chân đường cao', min: -10, max: 10, step: 0.25, def: 1, group: g.apex, show: (p) => p.foot === FOOT.FREE },
        { key: 'fy', label: 'Tung độ chân đường cao', min: -10, max: 10, step: 0.25, def: 1, group: g.apex, show: (p) => p.foot === FOOT.FREE },
        { key: 'h', label: heightLabel, min: 0.5, max: 15, step: 0.5, def: 5, group: g.height }
    ],
    labels: (p) => ['S', ...Array.from({ length: baseCount(p) }, (_, i) => baseLabel(i))],
    build: (p) => {
        const { B, base, foot } = pyramidCore(p);
        const n = base.length;
        const S: V3 = [foot[0], foot[1], p.h];
        const faces = [Array.from({ length: n }, (_, i) => n - i), ...Array.from({ length: n }, (_, i) => [0, 1 + i, 1 + ((i + 1) % n)])];
        const out = poly([S, ...base], faces, [0], { kind: 'pyramid', apex: 0, base: Array.from({ length: n }, (_, i) => i + 1) });
        if (B.error) out.error = B.error;
        if (!(p.h > 0)) out.error = 'Chiều cao phải dương';
        return out;
    },
    facts: (p, L, N) => {
        const base = L.slice(1);
        const S = L[0];
        const B = baseShape(p, base);
        const bs = base.join('');
        const out = baseFacts(`Đáy $${bs}$ là ${B.name}`, B.facts(base));
        const plane: [string, string, string] = [base[0], base[1], base[2]];
        const v = footVertex(p.foot, base.length);
        if (v >= 0) {
            const A = base[v];
            out.push({ text: `$${S}${A} \\perp (${bs})$`, check: { rel: 'perpLinePlane', line: [S, A], plane }, source: 'template' });
            out.push({ text: `$${S}${A} = ${fmt(p.h)}$`, check: { rel: 'len', seg: [S, A], value: p.h }, source: 'template' });
        } else {
            // chân đường cao D của đáy tam giác không có: coi như tâm đáy
            const center = p.foot === FOOT.CENTER || p.foot === FOOT.D;
            const H = center ? (N?.O ?? 'O') : (N?.H ?? 'H');
            const where = center ? B.centerName + ' của đáy' : p.foot === FOOT.MID_AB ? `trung điểm $${base[0]}${base[1]}$` : p.foot === FOOT.RATIO ? ratioText(p, base, H) : 'điểm tùy chọn trên mặt đáy';
            out.push({ text: `$${S}${H} \\perp (${bs})$ với $${H}$ là ${where}`, check: { rel: 'perpLinePlane', line: [S, H], plane }, source: 'template' });
            out.push({ text: `Chiều cao $${S}${H} = ${fmt(p.h)}$`, check: { rel: 'len', seg: [S, H], value: p.h }, source: 'template' });
            if (p.foot === FOOT.MID_AB) out.push({ text: `$${H}$ là trung điểm $${base[0]}${base[1]}$`, check: { rel: 'midpoint', m: H, a: base[0], b: base[1] }, source: 'template' });
            if (p.foot === FOOT.RATIO) out.push(...ratioFact(p, base, H));
            const eqLat = center && (regularBase(p.base) || p.base === BASE.RECT || (isTriangleBase(p.base) && p.tc === 1));
            if (eqLat) {
                out.push({
                    text: regularBase(p.base) ? `$${S}.${bs}$ là hình chóp đều: các cạnh bên bằng nhau` : 'Chân đường cao là tâm đường tròn ngoại tiếp đáy ⇒ các cạnh bên bằng nhau',
                    check: { rel: 'equalLen', segs: base.map((x) => [S, x] as [string, string]) },
                    source: 'template'
                });
            }
        }
        return out;
    },
    aux: (p, L, N) => {
        const base = L.slice(1);
        const S = L[0];
        const out: AuxSpec[] = [];
        if (footVertex(p.foot, base.length) >= 0) return out;
        const O = N?.O ?? 'O',
            H = N?.H ?? 'H';
        const center = p.foot === FOOT.CENTER || p.foot === FOOT.D;
        if (center && base.length === 4) {
            out.push({ op: 'diagInter', d1: [base[0], base[2]], d2: [base[1], base[3]], name: O }, { op: 'segment', a: S, b: O });
        } else if (p.foot === FOOT.MID_AB) {
            out.push({ op: 'midpoint', a: base[0], b: base[1], name: H, segFrom: S });
        } else {
            out.push({ op: 'foot', from: S, plane: [base[0], base[1], base[2]], name: center ? O : H });
        }
        return out;
    },
    handles: (_p, L) => [{ label: L[0], param: 'h', dir: [0, 0, 1] }],
    describe: (p, L, N) => `${N?.solid ? `Tứ diện $${N.solid}$` : `Hình chóp $${L[0]}.${L.slice(1).join('')}$`}, đáy là ${baseShape(p, L.slice(1)).name}, chiều cao ${fmt(p.h)}`
};

// ------------------------------------------------------------------ HÌNH CHÓP CỤT

const frustum: Template = {
    key: 'frustum',
    name: 'Hình chóp cụt',
    params: [
        ...baseParams(BASE.SQUARE, (L) => L.slice(0, L.length / 2)),
        footParam('Hình chiếu đỉnh chóp gốc', false),
        ...ratioParams(g.apex, (p) => p.foot === FOOT.RATIO, (L) => L.slice(0, L.length / 2)),
        { key: 'fx', label: 'Hoành độ', min: -10, max: 10, step: 0.25, def: 1, group: g.apex, show: (p) => p.foot === FOOT.FREE },
        { key: 'fy', label: 'Tung độ', min: -10, max: 10, step: 0.25, def: 1, group: g.apex, show: (p) => p.foot === FOOT.FREE },
        { key: 'h', label: 'Chiều cao chóp cụt', min: 0.5, max: 12, step: 0.5, def: 3, group: g.height },
        { key: 'k', label: 'Tỉ số đáy nhỏ / đáy lớn', min: 0.1, max: 0.9, step: 0.05, def: 0.5, group: g.height }
    ],
    labels: (p) => {
        const n = baseCount(p);
        const b = Array.from({ length: n }, (_, i) => baseLabel(i));
        return [...b, ...b.map((x) => x + "'")];
    },
    build: (p) => {
        const { B, base, foot } = pyramidCore(p);
        const n = base.length;
        const k = Math.min(0.95, Math.max(0.05, p.k));
        const H = p.h / (1 - k);
        const S: V3 = [foot[0], foot[1], H];
        const top = base.map((q) => [S[0] + k * (q[0] - S[0]), S[1] + k * (q[1] - S[1]), S[2] + k * (q[2] - S[2])] as V3);
        const faces = [
            Array.from({ length: n }, (_, i) => n - 1 - i),
            Array.from({ length: n }, (_, i) => n + i),
            ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])
        ];
        const out = poly([...base, ...top], faces, [0, 1], { kind: 'frustum', bottom: [...Array(n).keys()], top: [...Array(n).keys()].map((i) => i + n) });
        if (B.error) out.error = B.error;
        return out;
    },
    facts: (p, L) => {
        const n = L.length / 2;
        const b = L.slice(0, n),
            t = L.slice(n);
        const B = baseShape(p, b);
        return [
            ...baseFacts(`Đáy lớn $${b.join('')}$ là ${B.name}`, B.facts(b)),
            { text: `Hai đáy song song: $(${face(b)}) \\parallel (${face(t)})$`, check: { rel: 'parallelPlanes', a: [b[0], b[1], b[2]], b: [t[0], t[1], t[2]] }, source: 'template' },
            { text: `Đáy nhỏ đồng dạng đáy lớn với tỉ số $k = ${fmtN(p.k)}$`, check: { rel: 'parallel', a: [b[0], b[1]], b: [t[0], t[1]] }, source: 'template' },
            { text: `Chiều cao chóp cụt $h = ${fmt(p.h)}$`, source: 'template' }
        ];
    },
    describe: (p, L) => `Hình chóp cụt $${L.slice(0, L.length / 2).join('')}.${L.slice(L.length / 2).join('')}$, chiều cao ${fmt(p.h)}, tỉ số ${fmtN(p.k)}`
};

// ------------------------------------------------------------------ LĂNG TRỤ

export const LAT = { RIGHT: 0, TILT: 1, CENTER: 2, MID_BC: 3, RATIO: 4, FREE: 5 } as const;

const latOptions = (p: P, L?: string[]): Option[] => {
    const n = baseCount(p);
    const N = L ?? prismLabels(n);
    const T = N[n + topVertex(p)];
    return [
        { value: LAT.RIGHT, label: 'Lăng trụ đứng (cạnh bên ⊥ đáy)' },
        { value: LAT.TILT, label: 'Xiên: cho góc với đáy' },
        { value: LAT.CENTER, label: `Xiên: ${T} chiếu xuống tâm đáy` },
        { value: LAT.MID_BC, label: `Xiên: ${T} chiếu xuống trung điểm ${N[1]}${N[2]}` },
        { value: LAT.RATIO, label: `Xiên: ${T} chiếu xuống điểm chia một cạnh` },
        { value: LAT.FREE, label: 'Xiên: hướng tùy chọn' }
    ];
};

/** đỉnh đáy trên được chiếu xuống đáy (0 = A') */
const topVertex = (p: P) => Math.max(0, Math.min(baseCount(p) - 1, Math.round(p.lv ?? 0)));
const projected = (lat: number) => lat === LAT.CENTER || lat === LAT.MID_BC || lat === LAT.RATIO;

export function prismCore(p: P) {
    const { B, base, center } = baseFrame(p);
    let v: V3;
    const h = p.h;
    const A = base[topVertex(p)];
    if (p.lat === LAT.TILT) {
        const t = Math.max(5, Math.min(90, p.tilt ?? 60)) * deg;
        const az = (p.az ?? 30) * deg;
        const r = h / Math.tan(t);
        v = [r * Math.cos(az), r * Math.sin(az), h];
    } else if (p.lat === LAT.CENTER) {
        v = [center[0] - A[0], center[1] - A[1], h];
    } else if (p.lat === LAT.MID_BC) {
        v = [(base[1][0] + base[2][0]) / 2 - A[0], (base[1][1] + base[2][1]) / 2 - A[1], h];
    } else if (p.lat === LAT.RATIO) {
        const f = ratioPoint(p, base);
        v = [f[0] - A[0], f[1] - A[1], h];
    } else if (p.lat === LAT.FREE) {
        v = [p.lx ?? 1, p.ly ?? 1, h];
    } else v = [0, 0, h];
    return { B, base, v };
}

function prismLabels(n: number): string[] {
    const b = Array.from({ length: n }, (_, i) => baseLabel(i));
    return [...b, ...b.map((x) => x + "'")];
}

function prismBuild(base: V3[], v: V3, right: boolean): TemplateOut {
    const n = base.length;
    const top = base.map((q) => [q[0] + v[0], q[1] + v[1], q[2] + v[2]] as V3);
    const faces = [
        Array.from({ length: n }, (_, i) => n - 1 - i),
        Array.from({ length: n }, (_, i) => n + i),
        ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])
    ];
    return poly([...base, ...top], faces, [0, 1], { kind: 'prism', bottom: [...Array(n).keys()], top: [...Array(n).keys()].map((i) => i + n), right });
}

function prismFacts(L: string[], right: boolean, extra: Fact[] = []): Fact[] {
    const n = L.length / 2;
    const b = L.slice(0, n),
        t = L.slice(n);
    const out: Fact[] = [];
    if (right) out.push({ text: `Lăng trụ đứng: $${b[0]}${t[0]} \\perp (${b.join('')})$`, check: { rel: 'perpLinePlane', line: [b[0], t[0]], plane: [b[0], b[1], b[2]] }, source: 'template' });
    out.push({ text: `Hai đáy song song: $(${face(b)}) \\parallel (${face(t)})$`, check: { rel: 'parallelPlanes', a: [b[0], b[1], b[2]], b: [t[0], t[1], t[2]] }, source: 'template' });
    out.push({
        text: 'Hai đáy bằng nhau (các cạnh tương ứng bằng nhau)',
        check: { rel: 'equalLen', segs: b.flatMap((x, i) => [[x, b[(i + 1) % n]] as [string, string], [t[i], t[(i + 1) % n]] as [string, string]]).slice(0, 2) },
        source: 'template'
    });
    out.push({ text: `Các cạnh bên song song và bằng nhau: $${b[0]}${t[0]} \\parallel ${b[1]}${t[1]}$`, check: { rel: 'parallel', a: [b[0], t[0]], b: [b[1], t[1]] }, source: 'template' });
    out.push({ text: `$${b[0]}${t[0]} = ${b[1]}${t[1]}$`, check: { rel: 'equalLen', segs: b.map((x, i) => [x, t[i]] as [string, string]) }, source: 'template' });
    return [...out, ...extra];
}

const half = (L: string[]) => L.slice(0, L.length / 2);

const prism: Template = {
    key: 'prism',
    name: 'Hình lăng trụ',
    params: [
        ...baseParams(BASE.TRI_EQUI, half),
        { key: 'lat', label: 'Cạnh bên', min: 0, max: 5, step: 1, def: 0, group: g.side, kind: 'choice', options: latOptions },
        {
            key: 'lv',
            label: 'Đỉnh có hình chiếu cho trước',
            min: 0,
            max: 11,
            step: 1,
            def: 0,
            group: g.side,
            kind: 'choice',
            options: (p, L) => (L ? L.slice(L.length / 2) : prismLabels(baseCount(p)).slice(baseCount(p))).map((label, value) => ({ value, label })),
            show: (p) => projected(p.lat)
        },
        ...ratioParams(g.side, (p) => p.lat === LAT.RATIO, half),
        { key: 'h', label: 'Chiều cao', min: 0.5, max: 15, step: 0.5, def: 5, group: g.height },
        { key: 'tilt', label: 'Góc giữa cạnh bên và đáy', min: 10, max: 89, step: 1, def: 60, group: g.side, kind: 'deg', show: (p) => p.lat === LAT.TILT },
        { key: 'az', label: 'Hướng nghiêng', min: 0, max: 359, step: 1, def: 30, group: g.side, kind: 'deg', show: (p) => p.lat === LAT.TILT },
        { key: 'lx', label: 'Độ lệch cạnh bên theo x', min: -10, max: 10, step: 0.25, def: 1, group: g.side, show: (p) => p.lat === LAT.FREE },
        { key: 'ly', label: 'Độ lệch cạnh bên theo y', min: -10, max: 10, step: 0.25, def: 1, group: g.side, show: (p) => p.lat === LAT.FREE }
    ],
    labels: (p) => prismLabels(baseCount(p)),
    build: (p) => {
        const { B, base, v } = prismCore(p);
        const out = prismBuild(base, v, p.lat === LAT.RIGHT);
        if (B.error) out.error = B.error;
        if (!(p.h > 0)) out.error = 'Chiều cao phải dương';
        return out;
    },
    facts: (p, L, N) => {
        const n = L.length / 2;
        const b = half(L);
        const B = baseShape(p, b);
        const extra: Fact[] = [];
        if (p.lat === LAT.TILT) extra.push({ text: `Góc giữa cạnh bên $${b[0]}${L[n]}$ và đáy bằng $${fmtN(p.tilt)}^\\circ$`, source: 'template' });
        if (projected(p.lat)) {
            const H = N?.H ?? 'H';
            const T = L[n + topVertex(p)];
            const where = p.lat === LAT.CENTER ? B.centerName + ' của đáy' : p.lat === LAT.MID_BC ? `trung điểm $${b[1]}${b[2]}$` : ratioText(p, b, H);
            extra.push({ text: `Hình chiếu vuông góc của $${T}$ lên $(${b.join('')})$ là $${H}$ — ${where}`, check: { rel: 'perpLinePlane', line: [T, H], plane: [b[0], b[1], b[2]] }, source: 'template' });
            if (p.lat === LAT.RATIO) extra.push(...ratioFact(p, b, H));
        }
        return [...baseFacts(`Đáy $${b.join('')}$ là ${B.name}`, B.facts(b)), ...prismFacts(L, p.lat === LAT.RIGHT, extra)];
    },
    aux: (p, L, N) => {
        const n = L.length / 2;
        if (projected(p.lat)) return [{ op: 'foot', from: L[n + topVertex(p)], plane: [L[0], L[1], L[2]], name: N?.H ?? 'H' }];
        return [];
    },
    handles: (p, L) => (p.lat === LAT.RIGHT ? [{ label: L[L.length / 2], param: 'h', dir: [0, 0, 1] }] : []),
    describe: (p, L) => `${p.lat === LAT.RIGHT ? 'Lăng trụ đứng' : 'Lăng trụ'} $${half(L).join('')}.${L.slice(L.length / 2).join('')}$, đáy là ${baseShape(p, half(L)).name}, chiều cao ${fmt(p.h)}`
};

const prismTrunc: Template = {
    key: 'prism-trunc',
    name: 'Lăng trụ cụt',
    params: [
        { key: 'base', label: 'Loại đáy', min: 0, max: 17, step: 1, def: BASE.TRI_EQUI, group: g.base, kind: 'choice', options: BASE_OPTIONS.filter((o) => isTriangleBase(o.value)), structural: true },
        { key: 'a', label: (p) => baseParamLabel(p.base, 'a'), min: 0.5, max: 12, step: 0.5, def: 4, group: g.size },
        { key: 'b', label: (p) => baseParamLabel(p.base, 'b'), min: 0.5, max: 12, step: 0.5, def: 3, group: g.size, show: (p) => usesB(p.base) },
        { key: 'ang', label: (p) => baseParamLabel(p.base, 'ang'), min: 10, max: 170, step: 1, def: 60, group: g.size, kind: 'deg', show: (p) => usesAng(p.base) },
        { key: 'h1', label: "Cạnh bên AA'", min: 0.5, max: 12, step: 0.5, def: 3, group: g.side },
        { key: 'h2', label: "Cạnh bên BB'", min: 0.5, max: 12, step: 0.5, def: 5, group: g.side },
        { key: 'h3', label: "Cạnh bên CC'", min: 0.5, max: 12, step: 0.5, def: 4, group: g.side }
    ],
    labels: () => prismLabels(3),
    build: (p) => {
        const B = baseShape(p);
        const base: V3[] = B.pts.map((q) => [q[0], q[1], 0]);
        const hs = [p.h1, p.h2, p.h3];
        const top = base.map((q, i) => [q[0], q[1], hs[i]] as V3);
        const faces = [
            [2, 1, 0],
            [3, 4, 5],
            [0, 1, 4, 3],
            [1, 2, 5, 4],
            [2, 0, 3, 5]
        ];
        const out = poly([...base, ...top], faces, [0, 1], { kind: 'truncPrism', bottom: [0, 1, 2], top: [3, 4, 5] });
        if (B.error) out.error = B.error;
        return out;
    },
    facts: (p, L) => [
        { text: `Đáy $ABC$ là ${baseShape(p).name}`, source: 'template' },
        { text: "Các cạnh bên $AA', BB', CC'$ cùng vuông góc với $(ABC)$", check: { rel: 'perpLinePlane', line: [L[0], L[3]], plane: [L[0], L[1], L[2]] }, source: 'template' },
        { text: `$AA' = ${fmt(p.h1)},\\ BB' = ${fmt(p.h2)},\\ CC' = ${fmt(p.h3)}$`, source: 'template' }
    ],
    describe: (p) => `Lăng trụ đứng cụt ABC.A'B'C', cạnh bên ${fmt(p.h1)}, ${fmt(p.h2)}, ${fmt(p.h3)}`
};

// ------------------------------------------------------------------ HỘP

const cube: Template = {
    key: 'cube',
    name: 'Hình lập phương',
    params: [{ key: 'a', label: 'Cạnh a', min: 0.5, max: 12, step: 0.5, def: 4, group: g.size }],
    labels: () => prismLabels(4),
    build: (p) => {
        const a = p.a;
        const out = prismBuild(
            [
                [0, 0, 0],
                [a, 0, 0],
                [a, a, 0],
                [0, a, 0]
            ],
            [0, 0, a],
            true
        );
        out.meta = { kind: 'box', a, b: a, c: a };
        return out;
    },
    facts: (p, L) => [
        { text: `Hình lập phương $${L.slice(0, 4).join('')}.${L.slice(4).join('')}$ cạnh ${fmt(p.a)}`, source: 'template' },
        {
            text: 'Mười hai cạnh bằng nhau',
            check: {
                rel: 'equalLen',
                segs: [
                    [L[0], L[1]],
                    [L[1], L[2]],
                    [L[2], L[3]],
                    [L[3], L[0]],
                    [L[0], L[4]],
                    [L[1], L[5]],
                    [L[2], L[6]],
                    [L[3], L[7]],
                    [L[4], L[5]],
                    [L[5], L[6]],
                    [L[6], L[7]],
                    [L[7], L[4]]
                ]
            },
            source: 'template'
        },
        { text: `$${L[0]}${L[4]} \\perp (${L[0]}${L[1]}${L[2]}${L[3]})$`, check: { rel: 'perpLinePlane', line: [L[0], L[4]], plane: [L[0], L[1], L[2]] }, source: 'template' },
        { text: `$${L[0]}${L[1]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' }
    ],
    handles: (_p, L) => [{ label: L[1], param: 'a', dir: [1, 0, 0] }],
    describe: (p, L) => `Hình lập phương $${L.slice(0, 4).join('')}.${L.slice(4).join('')}$ cạnh ${fmt(p.a)}`
};

const cuboid: Template = {
    key: 'cuboid',
    name: 'Hình hộp chữ nhật',
    params: [
        { key: 'a', label: (_p, L) => `Chiều dài ${L ? L[0] + L[1] : 'AB'}`, min: 0.5, max: 12, step: 0.5, def: 5, group: g.size },
        { key: 'b', label: (_p, L) => `Chiều rộng ${L ? L[0] + L[3] : 'AD'}`, min: 0.5, max: 12, step: 0.5, def: 3, group: g.size },
        { key: 'c', label: "Chiều cao AA'", min: 0.5, max: 12, step: 0.5, def: 4, group: g.height }
    ],
    labels: () => prismLabels(4),
    build: (p) => {
        const out = prismBuild(
            [
                [0, 0, 0],
                [p.a, 0, 0],
                [p.a, p.b, 0],
                [0, p.b, 0]
            ],
            [0, 0, p.c],
            true
        );
        out.meta = { kind: 'box', a: p.a, b: p.b, c: p.c };
        return out;
    },
    facts: (p, L) => [
        { text: `Hình hộp chữ nhật, $${L[0]}${L[1]} = ${fmt(p.a)},\\ ${L[0]}${L[3]} = ${fmt(p.b)},\\ ${L[0]}${L[4]} = ${fmt(p.c)}$`, source: 'template' },
        { text: `$${L[0]}${L[1]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[3]] }, source: 'template' },
        { text: `$${L[0]}${L[4]} \\perp (${L[0]}${L[1]}${L[2]}${L[3]})$`, check: { rel: 'perpLinePlane', line: [L[0], L[4]], plane: [L[0], L[1], L[2]] }, source: 'template' },
        { text: `Đường chéo $${L[0]}${L[6]} = \\sqrt{a^2+b^2+c^2}$`, check: { rel: 'len', seg: [L[0], L[6]], value: Math.hypot(p.a, p.b, p.c) }, source: 'template' }
    ],
    handles: (_p, L) => [
        { label: L[1], param: 'a', dir: [1, 0, 0] },
        { label: L[3], param: 'b', dir: [0, 1, 0] },
        { label: L[4], param: 'c', dir: [0, 0, 1] }
    ],
    describe: (p, L) => `Hình hộp chữ nhật $${L.slice(0, 4).join('')}.${L.slice(4).join('')}$ với kích thước ${fmt(p.a)} × ${fmt(p.b)} × ${fmt(p.c)}`
};

const boxVectors: Template = {
    key: 'box-vectors',
    name: 'Hình hộp từ ba vectơ',
    params: [
        { key: 'ux', label: 'u = AB: x', min: -10, max: 10, step: 0.5, def: 4, group: g.coord },
        { key: 'uy', label: 'u: y', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'uz', label: 'u: z', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'vx', label: 'v = AD: x', min: -10, max: 10, step: 0.5, def: 1.5, group: g.coord },
        { key: 'vy', label: 'v: y', min: -10, max: 10, step: 0.5, def: 3, group: g.coord },
        { key: 'vz', label: 'v: z', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'wx', label: "w = AA': x", min: -10, max: 10, step: 0.5, def: 1, group: g.coord },
        { key: 'wy', label: 'w: y', min: -10, max: 10, step: 0.5, def: 1, group: g.coord },
        { key: 'wz', label: 'w: z', min: -10, max: 10, step: 0.5, def: 3.5, group: g.coord }
    ],
    labels: () => prismLabels(4),
    build: (p) => {
        const u: V3 = [p.ux, p.uy, p.uz],
            v: V3 = [p.vx, p.vy, p.vz],
            w: V3 = [p.wx, p.wy, p.wz];
        const base: V3[] = [[0, 0, 0], u, [u[0] + v[0], u[1] + v[1], u[2] + v[2]], v];
        const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
        const out = prismBuild(base, w, false);
        if (Math.abs(det) < 1e-9) out.error = 'Ba vectơ đồng phẳng: không tạo thành hình hộp';
        return out;
    },
    facts: (p, L) => [
        { text: `$\\vec u = \\overrightarrow{${L[0]}${L[1]}} = (${fmtN(p.ux)}; ${fmtN(p.uy)}; ${fmtN(p.uz)})$`, source: 'template' },
        { text: `$\\vec v = \\overrightarrow{${L[0]}${L[3]}} = (${fmtN(p.vx)}; ${fmtN(p.vy)}; ${fmtN(p.vz)})$`, source: 'template' },
        { text: `$\\vec w = \\overrightarrow{${L[0]}${L[4]}} = (${fmtN(p.wx)}; ${fmtN(p.wy)}; ${fmtN(p.wz)})$`, source: 'template' },
        { text: 'Các mặt đối diện song song', check: { rel: 'parallelPlanes', a: [L[0], L[1], L[2]], b: [L[4], L[5], L[6]] }, source: 'template' }
    ],
    describe: () => 'Hình hộp xác định bởi ba vectơ cạnh u, v, w'
};

const rangeBox: Template = {
    key: 'range-box',
    name: 'Miền a ≤ x ≤ b, c ≤ y ≤ d, e ≤ z ≤ f',
    params: [
        { key: 'x0', label: 'x ≥', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'x1', label: 'x ≤', min: -10, max: 10, step: 0.5, def: 3, group: g.coord },
        { key: 'y0', label: 'y ≥', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'y1', label: 'y ≤', min: -10, max: 10, step: 0.5, def: 4, group: g.coord },
        { key: 'z0', label: 'z ≥', min: -10, max: 10, step: 0.5, def: 0, group: g.coord },
        { key: 'z1', label: 'z ≤', min: -10, max: 10, step: 0.5, def: 2, group: g.coord }
    ],
    labels: () => prismLabels(4),
    build: (p) => {
        const [x0, x1] = [Math.min(p.x0, p.x1), Math.max(p.x0, p.x1)];
        const [y0, y1] = [Math.min(p.y0, p.y1), Math.max(p.y0, p.y1)];
        const [z0, z1] = [Math.min(p.z0, p.z1), Math.max(p.z0, p.z1)];
        const out = prismBuild(
            [
                [x0, y0, z0],
                [x1, y0, z0],
                [x1, y1, z0],
                [x0, y1, z0]
            ],
            [0, 0, z1 - z0],
            true
        );
        out.meta = { kind: 'box', a: x1 - x0, b: y1 - y0, c: z1 - z0 };
        if (x1 - x0 < 1e-9 || y1 - y0 < 1e-9 || z1 - z0 < 1e-9) out.error = 'Miền suy biến: cần a < b, c < d, e < f';
        return out;
    },
    facts: (p) => [{ text: `Miền $${fmtN(p.x0)} \\le x \\le ${fmtN(p.x1)},\\ ${fmtN(p.y0)} \\le y \\le ${fmtN(p.y1)},\\ ${fmtN(p.z0)} \\le z \\le ${fmtN(p.z1)}$`, source: 'template' }],
    describe: (p) => `Khối hộp giới hạn bởi ${fmtN(p.x0)} ≤ x ≤ ${fmtN(p.x1)}, ${fmtN(p.y0)} ≤ y ≤ ${fmtN(p.y1)}, ${fmtN(p.z0)} ≤ z ≤ ${fmtN(p.z1)}`
};

// ------------------------------------------------------------------ TỨ DIỆN

const tetraRegular: Template = {
    key: 'tetra-regular',
    name: 'Tứ diện đều',
    params: [{ key: 'a', label: 'Cạnh a', min: 0.5, max: 12, step: 0.5, def: 4, group: g.size }],
    labels: () => ['A', 'B', 'C', 'D'],
    build: (p) => {
        const a = p.a;
        const R = a / S3;
        const pts: V3[] = [0, 1, 2].map((i) => {
            const t = -Math.PI / 2 - Math.PI / 3 + (2 * Math.PI * i) / 3;
            return [R * Math.cos(t), R * Math.sin(t), 0] as V3;
        });
        pts.push([0, 0, a * Math.sqrt(2 / 3)]);
        return poly(
            pts,
            [
                [0, 1, 2],
                [0, 1, 3],
                [1, 2, 3],
                [2, 0, 3]
            ],
            [0],
            { kind: 'tetra' }
        );
    },
    facts: (p, L, N) => [
        {
            text: `Tứ diện đều $${N?.solid ?? L.join('')}$: sáu cạnh bằng ${fmt(p.a)}`,
            check: {
                rel: 'equalLen',
                segs: [
                    [L[0], L[1]],
                    [L[0], L[2]],
                    [L[0], L[3]],
                    [L[1], L[2]],
                    [L[1], L[3]],
                    [L[2], L[3]]
                ]
            },
            source: 'template'
        },
        { text: `$${L[0]}${L[1]} = ${fmt(p.a)}$`, check: { rel: 'len', seg: [L[0], L[1]], value: p.a }, source: 'template' },
        { text: `Bốn mặt là tam giác đều; chân đường cao từ $${L[3]}$ là tâm $${N?.G ?? 'G'}$ của $${L[0]}${L[1]}${L[2]}$`, check: { rel: 'perpLinePlane', line: [L[3], N?.G ?? 'G'], plane: [L[0], L[1], L[2]] }, source: 'template' }
    ],
    aux: (_p, L, N) => [{ op: 'foot', from: L[3], plane: [L[0], L[1], L[2]], name: N?.G ?? 'G' }],
    describe: (p, L, N) => `Tứ diện đều $${N?.solid ?? L.join('')}$ cạnh ${fmt(p.a)}`
};

const tetraTrirect: Template = {
    key: 'tetra-trirect',
    name: 'Tứ diện vuông',
    params: [
        { key: 'a', label: (_p, L) => (L ? `Cạnh ${L[0]}${L[1]}` : 'Cạnh thứ nhất (trên Ox)'), min: 0.5, max: 12, step: 0.5, def: 4, group: g.size },
        { key: 'b', label: (_p, L) => (L ? `Cạnh ${L[0]}${L[2]}` : 'Cạnh thứ hai (trên Oy)'), min: 0.5, max: 12, step: 0.5, def: 3, group: g.size },
        { key: 'c', label: (_p, L) => (L ? `Cạnh ${L[0]}${L[3]}` : 'Cạnh thứ ba (trên Oz)'), min: 0.5, max: 12, step: 0.5, def: 5, group: g.size },
        {
            key: 'lbl',
            label: 'Cách gọi tên',
            min: 0,
            max: 1,
            step: 1,
            def: 0,
            group: g.base,
            kind: 'choice',
            // tên đỉnh lấy theo đề thì không còn gì để chọn
            show: (p) => p.lbl !== -1,
            options: [
                { value: 0, label: 'O.ABC (vuông tại O)' },
                { value: 1, label: 'ABCD (AB, AC, AD đôi một vuông góc)' }
            ]
        }
    ],
    labels: (p) => (p.lbl === 1 ? ['A', 'B', 'C', 'D'] : ['O', 'A', 'B', 'C']),
    build: (p) =>
        poly(
            [
                [0, 0, 0],
                [p.a, 0, 0],
                [0, p.b, 0],
                [0, 0, p.c]
            ],
            [
                [0, 1, 2],
                [0, 1, 3],
                [0, 2, 3],
                [1, 2, 3]
            ],
            [3],
            { kind: 'tetra' }
        ),
    facts: (p, L) => [
        { text: `$${L[0]}${L[1]}, ${L[0]}${L[2]}, ${L[0]}${L[3]}$ đôi một vuông góc`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[2]] }, source: 'template' },
        { text: `$${L[0]}${L[2]} \\perp ${L[0]}${L[3]}$`, check: { rel: 'perp', a: [L[0], L[2]], b: [L[0], L[3]] }, source: 'template' },
        { text: `$${L[0]}${L[3]} \\perp ${L[0]}${L[1]}$`, check: { rel: 'perp', a: [L[0], L[3]], b: [L[0], L[1]] }, source: 'template' },
        { text: `$${L[0]}${L[1]} = ${fmt(p.a)},\\ ${L[0]}${L[2]} = ${fmt(p.b)},\\ ${L[0]}${L[3]} = ${fmt(p.c)}$`, source: 'template' }
    ],
    handles: (_p, L) => [
        { label: L[1], param: 'a', dir: [1, 0, 0] },
        { label: L[2], param: 'b', dir: [0, 1, 0] },
        { label: L[3], param: 'c', dir: [0, 0, 1] }
    ],
    describe: (p, L, N) => `Tứ diện $${N?.solid ?? L.join('')}$ có ba cạnh tại $${L[0]}$ đôi một vuông góc (${fmt(p.a)}, ${fmt(p.b)}, ${fmt(p.c)})`
};

const COORD_DEF = [0, 0, 0, 4, 0, 0, 1.2, 3.4, 0, 1.6, 1.3, 3.8];
const tetraCoords: Template = {
    key: 'tetra-coords',
    name: 'Tứ diện bất kỳ (bốn tọa độ)',
    params: ['A', 'B', 'C', 'D'].flatMap((P, i) =>
        ['x', 'y', 'z'].map((c, j) => ({ key: `${c}${P}`, label: `${P}: ${c}`, min: -10, max: 10, step: 0.25, def: COORD_DEF[i * 3 + j], group: g.coord }))
    ),
    labels: () => ['A', 'B', 'C', 'D'],
    build: (p) => {
        const pts: V3[] = ['A', 'B', 'C', 'D'].map((P) => [p[`x${P}`], p[`y${P}`], p[`z${P}`]] as V3);
        const [a, b, c, d] = pts;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
            w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
        const out = poly(
            pts,
            [
                [0, 1, 2],
                [0, 1, 3],
                [1, 2, 3],
                [2, 0, 3]
            ],
            [0],
            { kind: 'tetra' }
        );
        if (Math.abs(det) < 1e-9) out.error = 'Bốn điểm đồng phẳng: không tạo thành tứ diện';
        return out;
    },
    facts: (_p, L) => [{ text: `Tứ diện $${L.join('')}$ xác định bởi tọa độ bốn đỉnh`, check: { rel: 'info' }, source: 'template' }],
    describe: (_p, L) => `Tứ diện $${L.join('')}$ cho bởi bốn tọa độ`
};

const tetraEdges: Template = {
    key: 'tetra-edges',
    name: 'Tứ diện cho bởi sáu cạnh',
    params: (
        [
            ['ab', 0, 1, 4],
            ['ac', 0, 2, 4],
            ['ad', 0, 3, 4.5],
            ['bc', 1, 2, 3.5],
            ['bd', 1, 3, 4],
            ['cd', 2, 3, 4]
        ] as [string, number, number, number][]
    ).map(([key, i, j, def]) => ({ key, label: (_p, L) => (L ? `${L[i]}${L[j]}` : key.toUpperCase()), min: 0.5, max: 12, step: 0.25, def, group: g.size })),
    labels: () => ['A', 'B', 'C', 'D'],
    build: (p) => {
        const { ab, ac, ad, bc, bd, cd } = p;
        const xc = (ab * ab + ac * ac - bc * bc) / (2 * ab);
        const yc = Math.sqrt(ac * ac - xc * xc);
        const xd = (ab * ab + ad * ad - bd * bd) / (2 * ab);
        const yd = (ad * ad + ac * ac - cd * cd - 2 * xd * xc) / (2 * yc);
        const zd2 = ad * ad - xd * xd - yd * yd;
        const ok = Number.isFinite(yc) && yc > 1e-9 && zd2 > 1e-9;
        const zd = Math.sqrt(Math.max(zd2, 1e-6));
        const pts: V3[] = [
            [0, 0, 0],
            [ab, 0, 0],
            [xc, Number.isFinite(yc) ? yc : 1, 0],
            [xd, Number.isFinite(yd) ? yd : 0.5, zd]
        ];
        const out = poly(
            pts,
            [
                [0, 1, 2],
                [0, 1, 3],
                [1, 2, 3],
                [2, 0, 3]
            ],
            [0],
            { kind: 'tetra' }
        );
        if (!ok) out.error = 'Sáu độ dài này không tạo thành một tứ diện (vi phạm bất đẳng thức tam giác hoặc định thức Cayley–Menger ≤ 0)';
        return out;
    },
    facts: (p, [A, B, C, D]) => [
        { text: `$${A}${B} = ${fmt(p.ab)},\\ ${A}${C} = ${fmt(p.ac)},\\ ${A}${D} = ${fmt(p.ad)}$`, check: { rel: 'len', seg: [A, D], value: p.ad }, source: 'template' },
        { text: `$${B}${C} = ${fmt(p.bc)},\\ ${B}${D} = ${fmt(p.bd)},\\ ${C}${D} = ${fmt(p.cd)}$`, check: { rel: 'len', seg: [C, D], value: p.cd }, source: 'template' }
    ],
    describe: (_p, L) => `Tứ diện $${L.join('')}$ dựng từ sáu độ dài cạnh`
};

// ------------------------------------------------------------------ ĐA DIỆN ĐỀU & KHỐI GHÉP

const PHI = (1 + Math.sqrt(5)) / 2;
function hullTemplate(key: string, name: string, raw: V3[], edgeRaw: number, letters: string): Template {
    return {
        key,
        name,
        params: [{ key: 'a', label: 'Cạnh a', min: 0.5, max: 12, step: 0.5, def: key === 'dodecahedron' ? 2 : 3, group: g.size }],
        labels: () => raw.map((_, i) => letters[i] ?? `P${i + 1}`),
        build: (p) => {
            const k = p.a / edgeRaw;
            const pts = raw.map((q) => [q[0] * k, q[1] * k, q[2] * k] as V3);
            const h = convexHull(pts);
            if ('err' in h) return { pts, error: h.err };
            // giữ thứ tự đỉnh ban đầu
            const remap = h.pts.map((q) => pts.findIndex((r) => Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) < 1e-9));
            return { pts, faces: h.faces.map((f) => f.map((i) => remap[i])), meta: { kind: 'poly' } };
        },
        facts: (p) => [{ text: `${name} cạnh ${fmt(p.a)}: mọi cạnh bằng nhau, mọi mặt là đa giác đều bằng nhau`, check: { rel: 'info' }, source: 'template' }],
        describe: (p) => `${name} cạnh ${fmt(p.a)}`
    };
}

const octa = hullTemplate(
    'octahedron',
    'Bát diện đều',
    [
        [1, 0, 0],
        [0, 1, 0],
        [-1, 0, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
    ].map((q) => [q[0], q[1], q[2] + 1] as V3),
    Math.SQRT2,
    'ABCDEF'
);
const icosaRaw: V3[] = [];
for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) icosaRaw.push([0, s1, s2 * PHI], [s1, s2 * PHI, 0], [s2 * PHI, 0, s1]);
const icosa = hullTemplate(
    'icosahedron',
    'Hai mươi mặt đều',
    icosaRaw.map((q) => [q[0], q[1], q[2] + PHI] as V3),
    2,
    'ABCDEFGJKLMN'
);
const dodRaw: V3[] = [];
for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dodRaw.push([a, b, c]);
for (const a of [-1, 1])
    for (const b of [-1, 1]) {
        dodRaw.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]);
    }
const dodeca = hullTemplate(
    'dodecahedron',
    'Mười hai mặt đều',
    dodRaw.map((q) => [q[0], q[1], q[2] + PHI] as V3),
    2 / PHI,
    'ABCDEFGJKLMNPQRTUVWX'
);

const house: Template = {
    key: 'house',
    name: 'Khối ghép: lập phương + chóp đều',
    params: [
        { key: 'a', label: 'Cạnh lập phương a', min: 0.5, max: 12, step: 0.5, def: 4, group: g.size },
        { key: 'h', label: 'Chiều cao khối chóp', min: 0.5, max: 12, step: 0.5, def: 2.5, group: g.height }
    ],
    labels: () => [...prismLabels(4), 'S'],
    build: (p) => {
        const a = p.a;
        const pts: V3[] = [
            [0, 0, 0],
            [a, 0, 0],
            [a, a, 0],
            [0, a, 0],
            [0, 0, a],
            [a, 0, a],
            [a, a, a],
            [0, a, a],
            [a / 2, a / 2, a + p.h]
        ];
        return poly(
            pts,
            [
                [3, 2, 1, 0],
                [0, 1, 5, 4],
                [1, 2, 6, 5],
                [2, 3, 7, 6],
                [3, 0, 4, 7],
                [4, 5, 8],
                [5, 6, 8],
                [6, 7, 8],
                [7, 4, 8]
            ],
            undefined,
            { kind: 'poly' }
        );
    },
    facts: (p) => [
        { text: `Khối ghép từ lập phương $ABCD.A'B'C'D'$ cạnh ${fmt(p.a)} và khối chóp đều $S.A'B'C'D'$ cao ${fmt(p.h)}`, source: 'template' },
        { text: '$V = a^3 + \\tfrac13 a^2 h$ (hai khối chỉ chung mặt $A\'B\'C\'D\'$)', check: { rel: 'info' }, source: 'template' }
    ],
    handles: () => [{ label: 'S', param: 'h', dir: [0, 0, 1] }],
    describe: (p) => `Khối ghép lập phương cạnh ${fmt(p.a)} và chóp cao ${fmt(p.h)}`
};

// ------------------------------------------------------------------ KHỐI TRÒN XOAY

/** "Đáy ABCD là hình vuông cạnh a" và "ABCD là hình vuông cạnh a" là một: giữ dòng đầu, kèm phép kiểm tra của các dòng nhắc lại ý đó */
function baseFacts(head: string, own: Fact[]): Fact[] {
    const again = own.filter((f) => /(?:^|\s)(?:là|vuông tại|cân tại)\s|widehat/.test(f.text));
    const checks = again.flatMap((f) => (f.check ? [f.check] : []));
    const check: FactRel | undefined = checks.length > 1 ? { rel: 'all', of: checks } : checks[0];
    return [{ text: head, ...(check ? { check } : {}), source: 'template' }, ...own.filter((f) => !again.includes(f))];
}

/** tên mặt phẳng đáy: đủ các đỉnh, đa giác nhiều cạnh thì chỉ cần ba đỉnh */
const face = (v: string[]) => (v.length <= 6 ? v : v.slice(0, 3)).join('');

function roundTemplate(key: string, name: string, params: ParamSpec[], labels: string[], mk: (p: Record<string, number>) => { pts: V3[]; round: RoundData; error?: string }, facts: (p: Record<string, number>, L: string[]) => Fact[]): Template {
    return {
        key,
        name,
        params,
        labels: () => labels,
        build: (p) => mk(p),
        facts,
        describe: (p) => `${name} (${params.map((s) => `${s.key} = ${fmt(p[s.key])}`).join(', ')})`
    };
}

const cylinder = roundTemplate(
    'cylinder',
    'Hình trụ',
    [
        { key: 'r', label: 'Bán kính đáy r', min: 0.25, max: 10, step: 0.25, def: 2, group: g.size },
        { key: 'h', label: 'Chiều cao h', min: 0.25, max: 15, step: 0.25, def: 5, group: g.height }
    ],
    ['O', "O'", 'A', "A'"],
    (p) => ({
        pts: [
            [0, 0, 0],
            [0, 0, p.h],
            [p.r, 0, 0],
            [p.r, 0, p.h]
        ],
        round: { shape: 'cylinder', c: [0, 0, 0], axis: [0, 0, 1], h: p.h, r0: p.r, r1: p.r }
    }),
    (p, L) => [
        { text: `Hình trụ trục $${L[0]}${L[1]}$, bán kính đáy $r = ${fmt(p.r)}$, chiều cao $h = ${fmt(p.h)}$`, source: 'template' },
        { text: `$${L[0]}${L[1]} \\perp$ hai đáy; đường sinh $${L[2]}${L[3]} \\parallel ${L[0]}${L[1]}$`, check: { rel: 'parallel', a: [L[0], L[1]], b: [L[2], L[3]] }, source: 'template' }
    ]
);

const cone = roundTemplate(
    'cone',
    'Hình nón',
    [
        { key: 'r', label: 'Bán kính đáy r', min: 0.25, max: 10, step: 0.25, def: 3, group: g.size },
        { key: 'h', label: 'Chiều cao h', min: 0.25, max: 15, step: 0.25, def: 4, group: g.height }
    ],
    ['O', 'S', 'A'],
    (p) => ({
        pts: [
            [0, 0, 0],
            [0, 0, p.h],
            [p.r, 0, 0]
        ],
        round: { shape: 'cone', c: [0, 0, 0], axis: [0, 0, 1], h: p.h, r0: p.r, r1: 0 }
    }),
    (p, L) => [
        { text: `Hình nón đỉnh $${L[1]}$, tâm đáy $${L[0]}$, $r = ${fmt(p.r)}$, $h = ${fmt(p.h)}$`, source: 'template' },
        { text: `Đường sinh $l = ${L[1]}${L[2]} = \\sqrt{r^2 + h^2}$`, check: { rel: 'len', seg: [L[1], L[2]], value: Math.hypot(p.r, p.h) }, source: 'template' },
        { text: `$${L[1]}${L[0]} \\perp ${L[0]}${L[2]}$`, check: { rel: 'perp', a: [L[0], L[1]], b: [L[0], L[2]] }, source: 'template' }
    ]
);

const coneFrustum = roundTemplate(
    'cone-frustum',
    'Hình nón cụt',
    [
        { key: 'R', label: 'Bán kính đáy lớn R', min: 0.5, max: 10, step: 0.25, def: 3, group: g.size },
        { key: 'r', label: 'Bán kính đáy nhỏ r', min: 0.25, max: 10, step: 0.25, def: 1.5, group: g.size },
        { key: 'h', label: 'Chiều cao h', min: 0.25, max: 15, step: 0.25, def: 3, group: g.height }
    ],
    ['O', "O'", 'A', "A'"],
    (p) => ({
        pts: [
            [0, 0, 0],
            [0, 0, p.h],
            [p.R, 0, 0],
            [p.r, 0, p.h]
        ],
        round: { shape: 'frustum', c: [0, 0, 0], axis: [0, 0, 1], h: p.h, r0: p.R, r1: p.r },
        error: p.r >= p.R ? 'Bán kính đáy nhỏ phải nhỏ hơn bán kính đáy lớn' : undefined
    }),
    (p) => [{ text: `Nón cụt: $R = ${fmt(p.R)},\\ r = ${fmt(p.r)},\\ h = ${fmt(p.h)}$`, source: 'template' }]
);

const sphere = roundTemplate(
    'sphere',
    'Hình cầu',
    [{ key: 'R', label: 'Bán kính R', min: 0.25, max: 10, step: 0.25, def: 3, group: g.size }],
    ['O', 'A'],
    (p) => ({
        pts: [
            [0, 0, p.R],
            [p.R, 0, p.R]
        ],
        round: { shape: 'sphere', c: [0, 0, p.R], axis: [0, 0, 1], h: 0, r0: p.R, r1: p.R }
    }),
    (p, L) => [{ text: `Mặt cầu tâm $${L[0]}$, bán kính $R = ${L[0]}${L[1]} = ${fmt(p.R)}$`, check: { rel: 'len', seg: [L[0], L[1]], value: p.R }, source: 'template' }]
);

const hemisphere = roundTemplate(
    'hemisphere',
    'Bán cầu',
    [{ key: 'R', label: 'Bán kính R', min: 0.25, max: 10, step: 0.25, def: 3, group: g.size }],
    ['O', 'A'],
    (p) => ({
        pts: [
            [0, 0, 0],
            [p.R, 0, 0]
        ],
        round: { shape: 'hemisphere', c: [0, 0, 0], axis: [0, 0, 1], h: p.R, r0: p.R, r1: p.R }
    }),
    (p) => [{ text: `Nửa khối cầu tâm $O$, bán kính $R = ${fmt(p.R)}$`, source: 'template' }]
);

const tube = roundTemplate(
    'tube',
    'Hình trụ rỗng',
    [
        { key: 'R', label: 'Bán kính ngoài R', min: 0.5, max: 10, step: 0.25, def: 3, group: g.size },
        { key: 'r', label: 'Bán kính trong r', min: 0.25, max: 10, step: 0.25, def: 2, group: g.size },
        { key: 'h', label: 'Chiều cao h', min: 0.25, max: 15, step: 0.25, def: 4, group: g.height }
    ],
    ['O', "O'"],
    (p) => ({
        pts: [
            [0, 0, 0],
            [0, 0, p.h]
        ],
        round: { shape: 'tube', c: [0, 0, 0], axis: [0, 0, 1], h: p.h, r0: p.R, r1: p.r },
        error: p.r >= p.R ? 'Bán kính trong phải nhỏ hơn bán kính ngoài' : undefined
    }),
    (p) => [{ text: `Ống trụ: $R = ${fmt(p.R)},\\ r = ${fmt(p.r)},\\ h = ${fmt(p.h)}$`, source: 'template' }]
);

export const TEMPLATES: Record<string, Template> = Object.fromEntries(
    [pyramid, frustum, prism, prismTrunc, cube, cuboid, boxVectors, rangeBox, tetraRegular, tetraTrirect, tetraCoords, tetraEdges, octa, icosa, dodeca, house, cylinder, cone, coneFrustum, sphere, hemisphere, tube].map((t) => [t.key, t])
);

export function templateLabels(key: string, params: Record<string, number>): string[] {
    const t = TEMPLATES[key];
    return t ? t.labels({ ...defaults(t), ...params }) : [];
}
