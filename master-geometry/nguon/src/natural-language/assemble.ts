// Ghép dữ kiện đã đọc thành hình: chọn mẫu khối và loại đáy, xác định chân đường cao, lập và giải hệ phương trình,
// rồi đổi nghiệm về tham số của mẫu (cạnh, góc, chân đường cao, h…) để người dùng còn chỉnh tiếp được.

import { rationalApprox } from '../geometry-core/exact';
import { isErr, triCircumcenter, triIncenter, triOrthocenter } from '../geometry-core/primitives';
import type { V3 } from '../geometry-core/vec3';
import { BASE, lenText } from '../solids/bases';
import { FOOT, footSegments, LAT, type AuxNames } from '../solids/templates';
import { DISC, type ConItem, type Item, type Shape, type SolidInfo, type Statement } from './facts';
import { isLn, isPl, isPt, type Eq, type FactStatus, type Geo, type ParsedProblem, type PConstruction, type PRef } from './problem';
import { basePts, centerOf, conflicts, needs, orderCons, refNames, solve, type Fallback, type Model, type Params, type Pos, type Solution, type SolveVar } from './solve';

export interface ReadFact {
    at: number;
    end?: number;
    text: string;
    status: FactStatus;
    note?: string;
    param?: true;
}

export interface Assembled {
    template: string;
    params: Params;
    labels: string[];
    names: AuxNames;
    constructions: PConstruction[];
    title: string;
    unit: string;
    facts: ReadFact[];
    warnings: string[];
    alt?: ParsedProblem['alt'];
}

type P2 = [number, number];
type Seg = [string, string];

/** "1,5AB", "AB/2", "2AB/3" */
const times = (r: number, s: Seg | string) => lenText(r, 'x').replace('x', typeof s === 'string' ? s : s.join(''));

const sameSeg = (a: Seg, b: Seg) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const geoNames = (g: Geo): string[] => (isPt(g) ? [g.p] : isLn(g) ? g.l : g.pl);

/** mỗi cụm từ định nghĩa điểm là một dữ kiện (một cụm có thể định nghĩa nhiều điểm) */
export function consFacts(cons: ConItem[]): ReadFact[] {
    const out: ReadFact[] = [];
    for (const c of cons) if (c.text && !out.some((x) => x.at === c.at && x.text === c.text)) out.push({ at: c.at, end: c.end, text: c.text, status: 'used' });
    return out;
}

function eqNames(e: Eq, base: string[]): string[] {
    switch (e.k) {
        case 'len':
            return e.s;
        case 'rel':
        case 'sum':
            return [...e.s, ...e.u];
        case 'angle3':
            return e.p;
        case 'angle':
        case 'perp':
        case 'par':
        case 'dist':
            return [...geoNames(e.a), ...geoNames(e.b)];
        case 'dihedral':
            return [...e.e, e.p, e.q];
        case 'vol':
            return e.pts ?? [];
        case 'volRatio':
            return [...(e.a ?? []), ...(e.b ?? [])];
        case 'area':
            return e.pts;
        case 'is':
            return [e.name, ...needs(e.c, base)];
        case 'height':
            return e.u;
        default:
            return [];
    }
}

// ------------------------------------------------------------------ số đẹp

const ROOTS = [1, 2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30, 31, 33, 34, 35, 37, 39];

/** Nghiệm số → dạng p√n/q hoặc √(p/q) nếu khớp (sai số máy bị loại); không thì giữ 13 chữ số */
export function snap(x: number): number {
    if (Math.abs(x) < 1e-9) return 0;
    const s = Math.sign(x),
        v = Math.abs(x);
    const near = (y: number) => Math.abs(y - v) < 2e-10 * Math.max(1, v);
    for (const n of ROOTS) {
        const r = rationalApprox(v / Math.sqrt(n), 60);
        if (r && r[0] > 0 && near((r[0] / r[1]) * Math.sqrt(n))) return ((s * r[0]) / r[1]) * Math.sqrt(n);
    }
    const r = rationalApprox(v * v, 500);
    if (r && r[0] > 0 && near(Math.sqrt(r[0] / r[1]))) return s * Math.sqrt(r[0] / r[1]);
    return Number(x.toPrecision(13));
}
const snapDeg = (x: number) => (Math.abs(x - Math.round(x)) < 1e-6 ? Math.round(x) : Number(x.toPrecision(12)));

// ------------------------------------------------------------------ mẫu khối, đỉnh, đáy

interface Frame {
    key: string;
    labels: string[];
    apex?: string;
    base: string[];
    top: string[];
    /** tên khối theo đề khi khác tên của mẫu */
    name?: string;
}

const isLine = (g: Geo, a: string, b: string) => isLn(g) && sameSeg(g.l, [a, b]);

function orient(solid: SolidInfo, eqs: Eq[], cons: PConstruction[]): Frame {
    const L = solid.labels;
    const four = solid.key === 'tetra' || (solid.key === 'pyramid' && L.length === 4 && !solid.regular);
    if (four) {
        // ba cạnh chung đỉnh đôi một vuông góc
        for (const v of L) {
            const o = L.filter((x) => x !== v);
            const perp = (a: string, b: string) => eqs.some((e) => e.k === 'perp' && ((isLine(e.a, v, a) && isLine(e.b, v, b)) || (isLine(e.a, v, b) && isLine(e.b, v, a))));
            if (perp(o[0], o[1]) && perp(o[1], o[2]) && perp(o[2], o[0]))
                return { key: 'tetra-trirect', labels: [v, ...o], base: solid.base, top: [], name: solid.key === 'tetra' ? L.join('') : `${L[0]}.${L.slice(1).join('')}` };
        }
    }
    if (solid.key === 'tetra') {
        const rest = (plane: string[]) => (plane.length === 3 && plane.every((x) => L.includes(x)) ? L.find((x) => !plane.includes(x))! : null);
        let apex: string | null = null;
        for (const e of eqs) {
            if (e.k !== 'perp') continue;
            const [l, p] = isLn(e.a) && isPl(e.b) ? [e.a.l, e.b.pl] : isPl(e.a) && isLn(e.b) ? [e.b.l, e.a.pl] : [null, null];
            const v = p && rest(p);
            if (l && v && l.includes(v)) {
                apex = v;
                break;
            }
        }
        for (const c of cons) {
            if (apex || c.kind !== 'project' || !L.includes(c.p)) continue;
            const v = rest(refNames(c.target, solid.base));
            if (v === c.p) apex = v;
        }
        // mặt có góc vuông cho trước làm đáy
        if (!apex) for (const e of eqs) if (!apex && e.k === 'angle3' && e.deg === 90) apex = rest([...e.p]);
        apex ??= L[0];
        const base = L.filter((x) => x !== apex);
        return { key: 'pyramid', labels: [apex, ...base], apex, base, top: [], name: L.join('') };
    }
    return { key: solid.key, labels: L, apex: solid.apex, base: solid.base, top: solid.top };
}

interface Choice {
    base: number;
    n?: number;
    vars: SolveVar[];
    eqs: Eq[];
}

const V = (s: string, kind: SolveVar['kind'] = 'len'): SolveVar => ({ key: s, kind });

/** loại đáy phù hợp với hình dạng đề nêu (nhiều cách hiểu thì thử lần lượt) */
function baseChoices(solid: SolidInfo, B: string[], shapes: Shape[], eqs: Eq[]): Choice[] {
    const has = (k: Shape['kind']) => shapes.find((s) => s.kind === k);
    const n = B.length;
    if (n === 3) {
        if (solid.regular || has('equi')) return [{ base: BASE.TRI_EQUI, vars: [V('a')], eqs: [] }];
        const R = shapes.find((s) => (s.kind === 'right' || s.kind === 'rightIso') && s.at.length);
        const i = R ? B.indexOf(R.at[0]) : -1;
        if (i >= 0) return [{ base: [BASE.TRI_RIGHT_A, BASE.TRI_RIGHT_B, BASE.TRI_RIGHT_C][i], vars: [V('a'), V('b')], eqs: [] }];
        return [{ base: BASE.TRI_GENERAL, vars: [V('a'), V('b'), V('ang', 'deg')], eqs: [] }];
    }
    if (n > 4) return [{ base: BASE.REGULAR, n, vars: [V('a')], eqs: [] }];
    const [a, b, c, d] = B;
    const ln = (x: string, y: string): Geo => ({ l: [x, y] });
    // hai cạnh đối nào song song (hình thang): theo lời đề, theo dữ kiện ∥, hoặc theo hai cạnh bên bằng nhau
    const orientation = (iso: boolean): ('AB' | 'AD')[] => {
        const side = (s: Seg | undefined): 'AB' | 'AD' | null => (!s ? null : sameSeg(s, [a, b]) || sameSeg(s, [c, d]) ? 'AB' : sameSeg(s, [a, d]) || sameSeg(s, [b, c]) ? 'AD' : null);
        for (const s of shapes) {
            const o = side(s.parallel) ?? side(s.diameter);
            if (o) return [o];
        }
        for (const e of eqs)
            if (e.k === 'par' && isLn(e.a) && isLn(e.b)) {
                const o = side(e.a.l);
                if (o && o === side(e.b.l)) return [o];
            }
        if (iso) {
            const v = (s: Seg) => eqs.find((e) => e.k === 'len' && sameSeg(e.s, s)) as { v: number } | undefined;
            const eq = (s: Seg, u: Seg) => (v(s) && v(u) && Math.abs(v(s)!.v - v(u)!.v) < 1e-12) || eqs.some((e) => e.k === 'rel' && e.r === 1 && ((sameSeg(e.s, s) && sameSeg(e.u, u)) || (sameSeg(e.s, u) && sameSeg(e.u, s))));
            const [x, y] = [eq([a, b], [c, d]), eq([a, d], [b, c])];
            if (x !== y) return [x ? 'AD' : 'AB'];
        }
        return ['AB', 'AD'];
    };
    const quad = (extra: Eq[]): Choice => ({ base: BASE.QUAD, vars: [V('a'), V('cx', 'pos'), V('cy', 'pos'), V('dx', 'pos'), V('dy', 'pos')], eqs: extra });
    if (solid.regular || has('square') || (has('rect') && has('rhombus'))) return [{ base: BASE.SQUARE, vars: [V('a')], eqs: [] }];
    if (has('rect')) return [{ base: BASE.RECT, vars: [V('a'), V('b')], eqs: [] }];
    if (has('rhombus')) return [{ base: BASE.RHOMBUS, vars: [V('a'), V('ang', 'deg')], eqs: [] }];
    const abb = [V('a'), V('b'), V('bh')];
    const half = has('halfHex');
    if (half) {
        // nửa lục giác đều: đáy lớn là đường kính, ba cạnh còn lại bằng nửa đường kính
        const o = orientation(true)[0];
        const [big, small, leg]: Seg[] = o === 'AB' && half.diameter ? [[a, b], [c, d], [a, d]] : [[a, d], [b, c], [a, b]];
        return [{ base: o === 'AB' && half.diameter ? BASE.TRAP_ISO : BASE.TRAP_ISO_AD, vars: abb, eqs: [{ k: 'rel', s: big, u: small, r: 2 }, { k: 'rel', s: leg, u: small, r: 1 }] }];
    }
    if (has('trapIso')) return orientation(true).map((o) => ({ base: o === 'AB' ? BASE.TRAP_ISO : BASE.TRAP_ISO_AD, vars: abb, eqs: [] }));
    const right = has('trapRight');
    if (right) {
        const at = right.at.map((x) => B.indexOf(x)).filter((i) => i >= 0).sort();
        const key = at.join();
        if (key === '0,3') return [{ base: BASE.TRAP_RIGHT, vars: abb, eqs: [] }];
        if (key === '0,1') return [{ base: BASE.TRAP_RIGHT_AB, vars: abb, eqs: [] }];
        if (at.length === 2 && (at[1] - at[0] === 1 || at[1] - at[0] === 3))
            return [quad(at.map((i) => ({ k: 'angle3', p: [B[(i + 3) % 4], B[i], B[(i + 1) % 4]], deg: 90 })))];
        return orientation(false).map((o) => ({ base: o === 'AB' ? BASE.TRAP_RIGHT : BASE.TRAP_RIGHT_AB, vars: abb, eqs: [] }));
    }
    if (has('para') || solid.box) return [{ base: BASE.PARA, vars: [V('a'), V('b'), V('ang', 'deg')], eqs: [] }];
    if (has('trap')) return orientation(true).map((o) => quad([o === 'AB' ? { k: 'par', a: ln(a, b), b: ln(d, c) } : { k: 'par', a: ln(a, d), b: ln(b, c) }]));
    return [quad([])];
}

// ------------------------------------------------------------------ giá trị minh họa cho dữ kiện đề không cho

function fallbacks(m: Model, F: Frame): Fallback[] {
    const B = F.base;
    const out: Fallback[] = [];
    const par = (key: string, v: number): Eq => ({ k: 'param', key, v });
    const rel = (s: Seg, u: Seg, r: number): Eq => ({ k: 'rel', s, u, r });
    const ratio = (group: string, s: Seg, u: Seg, r: number) =>
        out.push({ group, eqs: [rel(s, u, r)], alt: [rel(s, u, r * 1.31)], note: `${s.join('')} = ${times(r, u)}` });
    const has = (k: string) => m.vars.some((v) => v.key === k);
    if (m.key !== 'prism' && has('fx')) {
        const S = F.apex ?? 'đỉnh chóp gốc';
        const say = (where: string) => `Hình chiếu của ${S} lên đáy là ${where}`;
        const shift: Eq[] = [par('fx', 0.17 * m.size), par('fy', 0.29 * m.size)];
        out.push({ group: 'foot', eqs: [{ k: 'foot', at: 'center' }], alt: shift, note: say(B.length === 3 ? 'trọng tâm đáy' : 'tâm đáy') });
        B.forEach((x, i) => out.push({ group: 'foot', eqs: [{ k: 'foot', at: ['mid', i] }], alt: [{ k: 'foot', at: ['vertex', i] }], note: say(`trung điểm ${x}${B[(i + 1) % B.length]}`) }));
        B.forEach((x, i) => out.push({ group: 'foot', eqs: [{ k: 'foot', at: ['vertex', i] }], note: say(`đỉnh ${x}`) }));
    }
    if (m.key === 'prism' && has('vx')) {
        out.push({ group: 'lat', eqs: [par('vx', 0), par('vy', 0)], alt: [par('vx', 0.31 * m.size), par('vy', 0.17 * m.size)], note: 'Lăng trụ đứng' });
        out.push({ group: 'lat', eqs: [{ k: 'azimuth', deg: 30 }], alt: [{ k: 'azimuth', deg: 77 }], note: `Hướng nghiêng của cạnh bên: lệch 30° so với ${B[0]}${B[1]}` });
    }
    if (B.length) {
        const [a, b, c, d] = B;
        const AB: Seg = [a, b];
        switch (m.fixed.base) {
            case BASE.TRI_GENERAL:
                out.push({ group: 'ang', eqs: [par('ang', 70)], alt: [par('ang', 83)], note: `Góc ${b}${a}${c} = 70°` });
                ratio('b', [a, c], AB, 1.2);
                break;
            case BASE.TRI_RIGHT_A:
                ratio('b', [a, c], AB, 1.25);
                break;
            case BASE.TRI_RIGHT_B:
                ratio('b', [b, c], AB, 1.25);
                break;
            case BASE.TRI_RIGHT_C:
                ratio('b', [b, c], [a, c], 1.25);
                break;
            case BASE.RECT:
                ratio('b', [a, d], AB, 1.5);
                break;
            case BASE.RHOMBUS:
            case BASE.PARA:
                out.push({ group: 'ang', eqs: [par('ang', 60)], alt: [par('ang', 73)], note: `Góc ${b}${a}${d} = 60°` });
                if (m.fixed.base === BASE.PARA) ratio('b', [a, d], AB, 1.4);
                break;
            case BASE.TRAP_RIGHT:
                ratio('b', [d, c], AB, 0.5);
                ratio('bh', [a, d], AB, 0.75);
                break;
            case BASE.TRAP_RIGHT_AB:
                ratio('b', [b, c], [a, d], 0.5);
                ratio('bh', AB, [a, d], 0.6);
                break;
            case BASE.TRAP_ISO:
                ratio('b', [d, c], AB, 0.5);
                ratio('bh', [a, d], AB, 0.6);
                break;
            case BASE.TRAP_ISO_AD:
                ratio('b', [b, c], [a, d], 0.5);
                ratio('bh', AB, [a, d], 0.6);
                break;
            case BASE.QUAD:
                ratio('q1', [b, c], AB, 0.8);
                out.push({ group: 'q2', eqs: [{ k: 'angle3', p: [a, b, c], deg: 100 }], alt: [{ k: 'angle3', p: [a, b, c], deg: 93 }], note: `Góc ${a}${b}${c} = 100°` });
                out.push({ group: 'q3', eqs: [{ k: 'angle3', p: [b, a, d], deg: 85 }], alt: [{ k: 'angle3', p: [b, a, d], deg: 79 }], note: `Góc ${b}${a}${d} = 85°` });
                ratio('q4', [a, d], AB, 0.9);
                break;
        }
    }
    for (const v of m.vars)
        if (v.key.startsWith('t:')) {
            const n = v.key.slice(2);
            const found = m.cons.find((x) => x.name === n)!;
            if (found.kind === 'lift') {
                const s: Seg = [found.p, found.name];
                out.push({ group: v.key, eqs: [{ k: 'rel', s, u: [F.labels[0], F.labels[1]], r: 0.6 }], alt: [{ k: 'rel', s, u: [F.labels[0], F.labels[1]], r: 0.45 }], note: `${s.join('')} = 3R/5` });
                continue;
            }
            if (found.kind === 'turn') {
                const [c0, r] = [F.labels[0], F.labels[F.labels.indexOf(found.p) === 3 ? 2 : F.labels.indexOf(found.p)]];
                out.push({ group: v.key, eqs: [par(v.key, 100)], alt: [par(v.key, 77)], note: F.labels.indexOf(found.p) === 3 ? `${n} trên đường tròn đáy kia, lệch 100° so với ${r}` : `Góc ở tâm ${r}${c0}${n} = 100°` });
                continue;
            }
            const c = found as Extract<PConstruction, { kind: 'ratio' }>;
            out.push({ group: v.key, eqs: [par(v.key, 0.5)], alt: [par(v.key, 0.37)], note: `${n} là trung điểm của ${c.a}${c.b}${c.free ? ' (điểm di động: kéo được trên hình)' : ''}` });
        }
    const L = F.labels;
    const height = (u: Seg, r: number) =>
        out.push({ group: 'h', eqs: [{ k: 'height', u, r }], alt: [{ k: 'height', u, r: r * 1.37 }], note: `Chiều cao = ${times(r, u)}` });
    const scale = (s: Seg, what: string) => out.push({ group: 'scale', eqs: [{ k: 'len', s, v: 1 }], note: `Đặt ${what} = a (đề không cho độ dài)` });
    switch (m.key) {
        case 'frustum':
            out.push({ group: 'k', eqs: [par('k', 0.5)], alt: [par('k', 0.37)], note: `${F.top[0]}${F.top[1]} = ${B[0]}${B[1]}/2` });
            height([B[0], B[1]], 0.8);
            scale([B[0], B[1]], `${B[0]}${B[1]}`);
            break;
        case 'pyramid':
        case 'prism':
            height([B[0], B[1]], 1.3);
            scale([B[0], B[1]], `${B[0]}${B[1]}`);
            break;
        case 'cuboid':
            ratio('b', [L[0], L[3]], [L[0], L[1]], 0.75);
            ratio('h', [L[0], L[4]], [L[0], L[1]], 0.6);
            scale([L[0], L[1]], `${L[0]}${L[1]}`);
            break;
        case 'tetra-trirect':
            ratio('b', [L[0], L[2]], [L[0], L[1]], 1.25);
            ratio('h', [L[0], L[3]], [L[0], L[1]], 1.5);
            scale([L[0], L[1]], `${L[0]}${L[1]}`);
            break;
        case 'cone':
            height([L[0], L[2]], 1.5);
            scale([L[0], L[2]], 'bán kính đáy');
            break;
        case 'cylinder':
            height([L[0], L[2]], 2);
            scale([L[0], L[2]], 'bán kính đáy');
            break;
        case 'cone-frustum':
            ratio('b', [L[1], L[3]], [L[0], L[2]], 0.5);
            height([L[0], L[2]], 1.2);
            scale([L[0], L[2]], 'bán kính đáy lớn');
            break;
        case 'sphere':
        case 'hemisphere':
            scale([L[0], L[1]], 'bán kính');
            break;
        default:
            scale([L[0], L[1]], `cạnh ${L[0]}${L[1]}`);
    }
    return out;
}

// ------------------------------------------------------------------ nghiệm → tham số của mẫu

const dist2 = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mid2 = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** loại đáy đặc biệt nhất đúng với tọa độ đã giải */
function classify(q: P2[], tol: number): Params {
    const d = (i: number, j: number) => dist2(q[i], q[j]);
    const same = (x: number, y: number) => Math.abs(x - y) < tol;
    const v = (i: number, j: number): P2 => [q[j][0] - q[i][0], q[j][1] - q[i][1]];
    const dot = (a: P2, b: P2) => (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
    const crs = (a: P2, b: P2) => (a[0] * b[1] - a[1] * b[0]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
    const right = (i: number, j: number, k: number) => Math.abs(dot(v(j, i), v(j, k))) < 1e-8;
    const ang = (i: number, j: number, k: number) => (Math.acos(Math.max(-1, Math.min(1, dot(v(j, i), v(j, k))))) * 180) / Math.PI;
    if (q.length === 3) {
        const [c, b, a] = [d(0, 1), d(0, 2), d(1, 2)];
        if (same(a, b) && same(b, c)) return { base: BASE.TRI_EQUI, a: c };
        if (right(1, 0, 2)) return { base: BASE.TRI_RIGHT_A, a: c, b };
        if (right(0, 1, 2)) return { base: BASE.TRI_RIGHT_B, a: c, b: a };
        if (right(0, 2, 1)) return { base: BASE.TRI_RIGHT_C, a: b, b: a };
        if (same(b, c)) return { base: BASE.TRI_ISO, a, b };
        if (same(a, c)) return { base: BASE.TRI_ISO_B, a: b, b: a };
        if (same(a, b)) return { base: BASE.TRI_ISO_C, a: c, b: a };
        return { base: BASE.TRI_GENERAL, a: c, b, ang: ang(1, 0, 2) };
    }
    if (q.length > 4) return { base: BASE.REGULAR, n: q.length, a: d(0, 1) };
    const ab = Math.abs(crs(v(0, 1), v(3, 2))) < 1e-8,
        ad = Math.abs(crs(v(0, 3), v(1, 2))) < 1e-8;
    const [AB, BC, CD, DA] = [d(0, 1), d(1, 2), d(2, 3), d(3, 0)];
    if (ab && ad) {
        const r = right(1, 0, 3),
            e = same(AB, DA);
        if (r) return e ? { base: BASE.SQUARE, a: AB } : { base: BASE.RECT, a: AB, b: DA };
        return e ? { base: BASE.RHOMBUS, a: AB, ang: ang(1, 0, 3) } : { base: BASE.PARA, a: AB, b: DA, ang: ang(1, 0, 3) };
    }
    const high = (i: number, j: number, k: number) => Math.abs(crs(v(i, j), v(i, k))) * d(i, k);
    if (ab && right(1, 0, 3)) return { base: BASE.TRAP_RIGHT, a: AB, b: CD, bh: DA };
    if (ab && same(DA, BC)) return { base: BASE.TRAP_ISO, a: AB, b: CD, bh: high(0, 1, 3) };
    if (ad && right(1, 0, 3)) return { base: BASE.TRAP_RIGHT_AB, a: AB, b: BC, bh: DA };
    if (ad && same(AB, CD)) return { base: BASE.TRAP_ISO_AD, a: DA, b: BC, bh: high(0, 3, 1) };
    // hệ trục của mẫu: A ở gốc, AB theo Ox
    const ex: P2 = [v(0, 1)[0] / AB, v(0, 1)[1] / AB];
    const to = (i: number): P2 => {
        const w = v(0, i);
        return [w[0] * ex[0] + w[1] * ex[1], -w[0] * ex[1] + w[1] * ex[0]];
    };
    const [C, D] = [to(2), to(3)];
    return { base: BASE.QUAD, a: AB, cx: C[0], cy: C[1], dx: D[0], dy: D[1] };
}

/** đưa điểm từ hệ trục đáy cũ sang hệ trục đáy mới (hai đáy bằng nhau) */
function carry(f: P2, from: P2[], to: P2[]): P2 {
    const n = from.length - 1;
    const [a, b, c] = [from[0], from[1], from[n]];
    const u: P2 = [b[0] - a[0], b[1] - a[1]],
        w: P2 = [c[0] - a[0], c[1] - a[1]],
        x: P2 = [f[0] - a[0], f[1] - a[1]];
    const det = u[0] * w[1] - u[1] * w[0];
    const s = (x[0] * w[1] - x[1] * w[0]) / det,
        t = (u[0] * x[1] - u[1] * x[0]) / det;
    const [A, B, C] = [to[0], to[1], to[n]];
    return [A[0] + s * (B[0] - A[0]) + t * (C[0] - A[0]), A[1] + s * (B[1] - A[1]) + t * (C[1] - A[1])];
}

type Spot = { at: 'vertex'; i: number } | { at: 'center'; tc: number } | { at: 'ratio'; fs: number; k: number } | { at: 'free' };

/** nhận ra vị trí đặc biệt của chân đường cao trên đáy. how: cách đề xác định điểm đó. equal: ba cạnh bên bằng nhau */
function locate(f: P2, q: P2[], tol: number, how: PConstruction | undefined, equal: boolean): Spot {
    const near = (x: P2) => dist2(f, x) < tol;
    const n = q.length;
    const vi = q.findIndex(near);
    if (vi >= 0) return { at: 'vertex', i: vi };
    const segs = footSegments(n);
    const mids = (): Spot | null => {
        const fs = segs.findIndex(([i, j], k) => (n !== 4 || k < 4) && near(mid2(q[i], q[j])));
        return fs >= 0 ? { at: 'ratio', fs, k: 0.5 } : null;
    };
    const centers = (): Spot | null => {
        if (n !== 3) return near(centerOf(q)) ? { at: 'center', tc: 0 } : null;
        const three = q.map((x) => [x[0], x[1], 0] as V3);
        const all = [
            [0, centerOf(q)],
            [1, triCircumcenter(three[0], three[1], three[2])],
            [2, triIncenter(three[0], three[1], three[2])],
            [3, triOrthocenter(three[0], three[1], three[2])]
        ] as [number, P2 | V3 | { err: string }][];
        const want = how?.kind === 'triCenter' ? { circum: 1, in: 2, ortho: 3 }[how.which] : how?.kind === 'centroid' ? 0 : equal ? 1 : -1;
        const ok = all.filter(([, c]) => !isErr(c as V3) && near([(c as V3)[0], (c as V3)[1]])).map(([tc]) => tc);
        return ok.length ? { at: 'center', tc: ok.includes(want) ? want : ok[0] } : null;
    };
    const first = how?.kind === 'midpoint' || (n === 3 && !how && !equal) ? [mids, centers] : [centers, mids];
    for (const g of first) {
        const r = g();
        if (r) return r;
    }
    let best: Spot | null = null;
    segs.forEach(([i, j], fs) => {
        const u: P2 = [q[j][0] - q[i][0], q[j][1] - q[i][1]];
        const w: P2 = [f[0] - q[i][0], f[1] - q[i][1]];
        const L = Math.hypot(...u);
        if (Math.abs(u[0] * w[1] - u[1] * w[0]) / L > tol) return;
        const k = (u[0] * w[0] + u[1] * w[1]) / (L * L);
        if (k < -1 || k > 2) return;
        if (!best || (best.at === 'ratio' && (best.k < 0 || best.k > 1) && k >= 0 && k <= 1)) best = { at: 'ratio', fs, k };
    });
    return best ?? { at: 'free' };
}

interface Shaped {
    template: string;
    params: Params;
    labels: string[];
    names: AuxNames;
    constructions: PConstruction[];
}

function shape(m: Model, F: Frame, s: Solution, cons: PConstruction[], used: Set<string>, how: { equal: boolean; edgesOnly: boolean; order: string[] }): Shaped {
    const p = s.params;
    const tol = 1e-6 * m.size;
    const done = cons.map((c): PConstruction => {
        const t = p[`t:${c.name}`];
        return t === undefined ? c : c.kind === 'ratio' ? { ...c, k: snap(t) } : c.kind === 'turn' ? { ...c, deg: snapDeg(t) } : c.kind === 'lift' ? { ...c, d: snap(t) } : c;
    });
    const names: AuxNames = {};
    const fresh = (list: string[]) => {
        const n = [...list, 'H', 'O', 'K', 'I', 'E', 'F', 'T', 'J', 'L', 'P', 'Q', 'U', 'V', 'W'].find((x) => !used.has(x)) ?? 'H0';
        used.add(n);
        return n;
    };
    /** chân đường cao có tên riêng trong đề: đổi mẫu chân đường cao thì điểm đó vẫn dựng được */
    const lead: PConstruction[] = m.footName ? [{ kind: 'project', name: m.footName, p: m.key === 'pyramid' ? F.apex! : F.top[m.lifted ?? 0], target: { type: 'base' } }] : [];
    const out = (template: string, params: Params): Shaped => ({ template, params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, k === 'ang' || k === 'tilt' || k === 'az' ? snapDeg(v) : snap(v)])), labels: F.labels, names, constructions: [...lead, ...done] });
    /** tên của điểm trùng chân đường cao: theo đề nếu có, không thì tên chưa dùng */
    const nameAt = (f: V3, prefs: string[]): string => {
        if (m.footName) return m.footName;
        const c = done.find((x) => x.name === m.foot) ?? done.find((x) => {
            const q = s.pos.get(x.name);
            return q && Math.hypot(q[0] - f[0], q[1] - f[1], q[2] - f[2]) < tol;
        });
        return c ? c.name : fresh(prefs);
    };
    if (m.key !== 'pyramid' && m.key !== 'prism' && m.key !== 'frustum') {
        if (F.name) names.solid = F.name;
        if (m.key === 'tetra-regular') {
            const [A, B, C] = F.labels.slice(0, 3).map((x) => s.pos.get(x)!);
            names.G = nameAt([(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3], ['G']);
            return out(m.key, Object.fromEntries(m.vars.map((v) => [v.key, p[v.key]]).filter(([k]) => !String(k).startsWith('t:'))) as Params);
        }
        const params = Object.fromEntries(m.vars.filter((v) => !v.key.startsWith('t:')).map((v) => [v.key, p[v.key]]));
        if (m.key === 'tetra-trirect') params.lbl = ['OABC', 'ABCD'].indexOf(F.labels.join(''));
        return out(m.key, params);
    }
    const old = basePts(p);
    const base = classify(old, tol);
    const q = basePts(base);
    const con = done.find((c) => c.name === m.foot);
    if (m.key === 'pyramid') {
        const S = s.pos.get(F.apex!)!;
        const f = carry([S[0], S[1]], old, q);
        if (F.name) names.solid = F.name;
        const at = locate(f, q, tol, con, how.equal);
        const params: Params = { ...base, h: p.h };
        // tứ diện chỉ cho độ dài các cạnh: mẫu sáu cạnh
        if (F.name && how.edgesOnly && at.at === 'free') {
            const L = how.order;
            const d = (i: number, j: number) => {
                const [x, y] = [s.pos.get(L[i])!, s.pos.get(L[j])!];
                return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
            };
            delete names.solid;
            return { ...out('tetra-edges', { ab: d(0, 1), ac: d(0, 2), ad: d(0, 3), bc: d(1, 2), bd: d(1, 3), cd: d(2, 3) }), labels: L };
        }
        if (at.at === 'vertex' && at.i < 4) params.foot = [FOOT.A, FOOT.B, FOOT.C, FOOT.D][at.i];
        else {
            const centre = at.at === 'center';
            names[centre ? 'O' : 'H'] = nameAt([S[0], S[1], 0], centre ? ['O', 'I'] : ['H', 'K']);
            if (at.at === 'center') {
                params.foot = FOOT.CENTER;
                if (q.length === 3 && base.base !== BASE.TRI_EQUI) params.tc = at.tc;
            } else if (at.at === 'ratio') {
                params.foot = at.fs === 0 && Math.abs(at.k - 0.5) < 1e-9 ? FOOT.MID_AB : FOOT.RATIO;
                if (params.foot === FOOT.RATIO) [params.fs, params.fk] = [at.fs, at.k];
            } else [params.foot, params.fx, params.fy] = [FOOT.FREE, f[0], f[1]];
        }
        return out('pyramid', params);
    }
    if (m.key === 'frustum') {
        // chân đường cao của chóp gốc, tính ngược từ một đỉnh của đáy nhỏ
        const t = s.pos.get(F.top[0])!;
        const o = old[0];
        const at = locate(carry([(t[0] - p.k * o[0]) / (1 - p.k), (t[1] - p.k * o[1]) / (1 - p.k)], old, q), q, tol, undefined, false);
        const params: Params = { ...base, h: p.h, k: p.k };
        if (at.at === 'vertex' && at.i < 4) params.foot = [FOOT.A, FOOT.B, FOOT.C, FOOT.D][at.i];
        else if (at.at === 'center') params.foot = FOOT.CENTER;
        else if (at.at === 'ratio') [params.foot, params.fs, params.fk] = [FOOT.RATIO, at.fs, at.k];
        else {
            const f = carry([(t[0] - p.k * o[0]) / (1 - p.k), (t[1] - p.k * o[1]) / (1 - p.k)], old, q);
            [params.foot, params.fx, params.fy] = [FOOT.FREE, f[0], f[1]];
        }
        return out('frustum', params);
    }
    // ---- lăng trụ: hình chiếu của một đỉnh đáy trên
    const n = q.length;
    const params: Params = { ...base, h: p.h };
    const shiftOf = (i: number): P2 => {
        const t = s.pos.get(F.top[i])!;
        return carry([t[0], t[1]], old, q);
    };
    const A = shiftOf(0);
    const v: P2 = [A[0] - q[0][0], A[1] - q[0][1]];
    if (Math.hypot(...v) < tol) return out('prism', { ...params, lat: LAT.RIGHT });
    if (s.used.some((x) => x.group === 'lat')) {
        const r = Math.hypot(...v);
        return out('prism', { ...params, lat: LAT.TILT, tilt: (Math.atan2(p.h, r) * 180) / Math.PI, az: ((Math.atan2(v[1], v[0]) * 180) / Math.PI + 360) % 360 });
    }
    const tops = m.lifted !== undefined ? [m.lifted] : Array.from({ length: n }, (_, i) => i);
    let pick: { i: number; at: Spot } | null = null;
    for (const i of tops) {
        const at = locate(shiftOf(i), q, tol, m.lifted === i ? con : undefined, how.equal);
        if (at.at === 'center' || (at.at === 'ratio' && at.k === 0.5)) {
            pick = { i, at };
            break;
        }
        if (at.at === 'ratio' && !pick) pick = { i, at };
    }
    if (pick) {
        const t = s.pos.get(F.top[pick.i])!;
        names.H = nameAt([t[0], t[1], 0], ['H', 'K', 'O']);
        const { at } = pick;
        params.lv = pick.i;
        if (at.at === 'center') {
            params.lat = LAT.CENTER;
            if (n === 3 && base.base !== BASE.TRI_EQUI) params.tc = at.tc;
        } else if (at.at === 'ratio') {
            params.lat = at.fs === 1 && at.k === 0.5 ? LAT.MID_BC : LAT.RATIO;
            if (params.lat === LAT.RATIO) [params.fs, params.fk] = [at.fs, at.k];
        }
        return out('prism', params);
    }
    return out('prism', { ...params, lat: LAT.FREE, lx: v[0], ly: v[1] });
}

// ------------------------------------------------------------------ ghép

const TITLE: Record<string, (F: Frame, s: SolidInfo) => string> = {
    pyramid: (F, s) => (F.name ? `Tứ diện ${F.name}` : `${s.title} ${F.apex}.${F.base.join('')}`),
    prism: (F, s) => `${s.title} ${F.base.join('')}.${F.top.join('')}`,
    frustum: (F, s) => `${s.title} ${F.base.join('')}.${F.top.join('')}`,
    cube: (F, s) => `${s.title} ${F.base.join('')}.${F.top.join('')}`,
    cuboid: (F, s) => `${s.title} ${F.base.join('')}.${F.top.join('')}`,
    'tetra-regular': (F, s) => `${s.title} ${F.labels.join('')}`,
    'tetra-trirect': (F) => `Tứ diện ${F.name?.replace('.', '') ?? F.labels.join('')}`
};

export function assemble(solid: SolidInfo, st: Statement): Assembled {
    const facts: ReadFact[] = [];
    const warnings: string[] = [];
    let items: Item[] = st.items.map((it) => ({ ...it, eqs: [...it.eqs] }));
    let cons: PConstruction[] = [];
    const bad = new Map<Item, string>();

    // ---- điểm được định nghĩa hai lần: cách thứ hai thành phương trình
    const again: Eq[] = [];
    const coll = (n: string, a: string, b: string): Eq => ({ k: 'dist', a: { p: n }, b: { l: [a, b] }, v: 0 });
    for (const { c } of st.cons) {
        const i = cons.findIndex((x) => x.name === c.name);
        if (i < 0) cons.push({ ...c });
        else {
            const old = cons[i];
            const loose = (x: PConstruction) => x.kind === 'ratio' && Number.isNaN(x.k);
            const [keep, extra] = loose(old) && !loose(c) ? [c, old] : [old, c];
            cons[i] = { ...keep };
            if (JSON.stringify(keep) !== JSON.stringify(extra)) again.push(extra.kind === 'ratio' && loose(extra) ? coll(extra.name, extra.a, extra.b) : { k: 'is', name: extra.name, c: extra });
        }
    }
    items.forEach((it) => (it.eqs = it.eqs.map((e) => (e.k === 'is' && e.c.kind === 'ratio' && Number.isNaN(e.c.k) ? coll(e.name, e.c.a, e.c.b) : e))));
    if (again.length) items.push({ at: -1, end: -1, text: '', eqs: again });

    const eqsNow = () => items.flatMap((it) => it.eqs);
    const F = orient(solid, eqsNow(), cons);
    const { apex, base, top, labels } = F;
    const spatial = F.key === 'pyramid' || F.key === 'prism' || F.key === 'frustum';

    // ---- hình hộp chữ nhật, lập phương: chiều cao là cạnh bên
    if (F.key === 'cuboid' || F.key === 'cube') for (const it of items) it.eqs = it.eqs.map((e) => (e.k === 'param' && e.key === 'h' ? { k: 'len', s: [labels[0], labels[4]], v: e.v } : e));

    // ---- chân đường cao
    let foot: string | undefined, footName: string | undefined, lifted: number | undefined;
    const flat = () => new Set([...base, ...orderCons(base, cons, base).ok.map((c) => c.name)]);
    const known = () => new Set([...labels, ...cons.map((c) => c.name), ...(footName ? [footName] : []), ...(F.key === 'cone' || F.key === 'cylinder' ? [DISC] : [])]);
    const up = (n: string) => n === apex || top.includes(n);
    const setFoot = (p: string, h: string) => {
        if (foot || footName) return;
        if (flat().has(h)) foot = h;
        else footName = h;
        if (F.key !== 'pyramid') lifted = top.indexOf(p);
    };
    const free = spatial && (F.key === 'prism' ? !solid.right : !solid.regular);
    if (spatial) {
        const onBase = (names: string[]) => names.length >= 3 && names.every((n) => flat().has(n));
        for (const c of [...cons])
            if (c.kind === 'project' && up(c.p) && onBase(refNames(c.target, base))) {
                // "H là hình chiếu của S trên (ABC)": H chính là chân đường cao
                if (free) {
                    cons = cons.filter((x) => x !== c);
                    setFoot(c.p, c.name);
                    if (footName !== c.name && foot !== c.name) cons.push(c);
                }
            }
        const all = eqsNow();
        for (const e of all) {
            if (e.k !== 'perp' || !free) continue;
            const [l, pl] = isLn(e.a) && isPl(e.b) ? [e.a.l, e.b.pl] : isPl(e.a) && isLn(e.b) ? [e.b.l, e.a.pl] : [null, null];
            if (!l || !pl || !onBase(pl)) continue;
            const p = l.find(up),
                h = l.find((x) => !up(x));
            if (p && h && (flat().has(h) || !known().has(h))) setFoot(p, h);
        }
        // hai mặt phẳng qua đỉnh cùng vuông góc với đáy: chân đường cao ở giao tuyến
        if (free && F.key === 'pyramid' && !foot && !footName) {
            const traces: Seg[] = [];
            for (const e of all) {
                if (e.k !== 'perp' || !isPl(e.a) || !isPl(e.b)) continue;
                const [s, b] = e.a.pl.includes(apex!) ? [e.a.pl, e.b.pl] : [e.b.pl, e.a.pl];
                if (!s.includes(apex!) || !onBase(b)) continue;
                const t = s.filter((x) => flat().has(x));
                if (t.length >= 2 && !traces.some((x) => sameSeg(x, [t[0], t[1]]))) traces.push([t[0], t[1]]);
            }
            if (traces.length >= 2) {
                const [t, u] = traces;
                const common = t.find((x) => u.includes(x));
                if (common) foot = common;
                else {
                    const n = ['O', 'H', 'I', 'K', 'E'].find((x) => !st.names.includes(x)) ?? 'H0';
                    cons.push({ kind: 'intersect', name: n, l1: t, l2: u });
                    foot = n;
                }
            }
        }
    }

    // ---- điểm xác định ngầm: "AH ⊥ SB" (H trên SB hoặc H chưa định nghĩa) → H là hình chiếu của A
    for (const it of items) {
        it.eqs = it.eqs.filter((e) => {
            if (e.k !== 'perp') return true;
            for (const [x, y] of [
                [e.a, e.b],
                [e.b, e.a]
            ] as [Geo, Geo][]) {
                if (!isLn(x)) continue;
                const K = known();
                const target: PRef = isLn(y) ? { type: 'line', a: y.l[0], b: y.l[1] } : { type: 'plane', pts: (y as { pl: string[] }).pl };
                for (const [p, h] of [x.l, [x.l[1], x.l[0]]]) {
                    const c = cons.find((q) => q.name === h);
                    const onLine = c?.kind === 'ratio' && Number.isNaN(c.k) && isLn(y) && sameSeg([c.a, c.b], y.l);
                    if (!(onLine || !K.has(h)) || !K.has(p) || h === foot || geoNames(y).includes(h) || p === h) continue;
                    if (c) cons = cons.filter((q) => q !== c);
                    cons.push({ kind: 'project', name: h, p, target });
                    return false;
                }
            }
            return true;
        });
    }
    // ---- điểm chia: tỉ số tính thẳng từ hệ thức trên cùng một đường thẳng
    for (const c of cons) {
        if (c.kind !== 'ratio' || !Number.isNaN(c.k)) continue;
        const XM: Seg = [c.a, c.name],
            MY: Seg = [c.name, c.b],
            XY: Seg = [c.a, c.b];
        const part = (s: Seg) => (sameSeg(s, XM) ? 0 : sameSeg(s, MY) ? 1 : sameSeg(s, XY) ? 2 : -1);
        for (const it of items) {
            const i = it.eqs.findIndex((e) => e.k === 'rel' && part(e.s) >= 0 && part(e.u) >= 0 && part(e.s) !== part(e.u));
            if (i < 0) continue;
            const e = it.eqs[i] as Extract<Eq, { k: 'rel' }>;
            const [x, y] = [part(e.s), part(e.u)];
            // |s| = r|u|
            const k = x === 0 && y === 1 ? e.r / (1 + e.r) : x === 1 && y === 0 ? 1 / (1 + e.r) : x === 0 && y === 2 ? e.r : x === 2 && y === 0 ? 1 / e.r : x === 1 && y === 2 ? 1 - e.r : 1 - 1 / e.r;
            if (!(k > 0 && k < 1)) continue;
            c.k = k;
            c.text = it.text;
            it.eqs = it.eqs.filter((_, j) => j !== i);
            break;
        }
    }

    // ---- điểm dựng được và chưa dựng được
    const start = [...labels, ...(footName ? [footName] : [])];
    const { ok, left } = orderCons(start, cons, base);
    cons = ok;
    for (const c of left) warnings.push(`Chưa dựng được điểm ${c.name}: thiếu ${needs(c, base).filter((n) => !known().has(n)).join(', ') || 'dữ kiện'}`);
    const K = known();
    for (const it of items) {
        const miss = [...new Set([...it.eqs, ...(it.alts?.flat() ?? [])].flatMap((e) => eqNames(e, base)).filter((n) => !K.has(n)))];
        const odd = it.eqs.some((e) => (e.k === 'param' && e.key === 'h' && !spatial && !['cone', 'cylinder', 'cone-frustum'].includes(F.key)) || (e.k === 'height' && !spatial && !['cone', 'cylinder', 'cone-frustum'].includes(F.key)));
        if (miss.length) bad.set(it, `Chưa rõ điểm ${miss.join(', ')}`);
        else if (odd) bad.set(it, 'Chưa dùng được cho khối này');
    }
    const good = items.filter((it) => !bad.has(it));

    // ---- lập mô hình
    const eqs = good.flatMap((it) => it.eqs);
    const lens: number[] = [];
    for (const e of eqs) {
        if (e.k === 'len' || e.k === 'circumR' || ((e.k === 'dist' || (e.k === 'param' && e.key !== 'ang')) && e.v > 0)) lens.push(e.v);
        else if (e.k === 'vol') lens.push(Math.cbrt(e.v));
        else if (e.k === 'area' || e.k === 'surface') lens.push(Math.sqrt(e.v));
    }
    const size = lens.length ? Math.exp(lens.reduce((s, x) => s + Math.log(x), 0) / lens.length) : 1;
    const shapes = sameSet(base, solid.base) ? st.baseShapes : [];
    const choices: Choice[] = spatial ? baseChoices(solid, base, shapes, eqs) : [{ base: 0, vars: [], eqs: [] }];
    const extra: SolveVar[] = cons.flatMap((c) => (c.kind === 'ratio' && Number.isNaN(c.k) ? [V(`t:${c.name}`, 'unit')] : c.kind === 'turn' && Number.isNaN(c.deg) ? [V(`t:${c.name}`, 'deg')] : c.kind === 'lift' && Number.isNaN(c.d) ? [V(`t:${c.name}`)] : []));
    const plain: Record<string, string[]> = { cuboid: ['a', 'b', 'c'], 'tetra-trirect': ['a', 'b', 'c'], cone: ['r', 'h'], cylinder: ['r', 'h'], 'cone-frustum': ['R', 'r', 'h'], sphere: ['R'], hemisphere: ['R'] };
    const model = (c: Choice): Model => {
        const fixed: Params = spatial ? { base: c.base, ...(c.n ? { n: c.n } : {}) } : {};
        let vars: SolveVar[];
        if (F.key === 'pyramid') {
            vars = [...c.vars, V('h')];
            if (free && !foot) vars.push(V('fx', 'pos'), V('fy', 'pos'));
            else if (!foot) [fixed.fx, fixed.fy] = [0, 0];
        } else if (F.key === 'frustum') {
            vars = [...c.vars, V('h'), V('k', 'unit')];
            if (free && !foot) vars.push(V('fx', 'pos'), V('fy', 'pos'));
            else if (!foot) [fixed.fx, fixed.fy] = [0, 0];
        } else if (F.key === 'prism') {
            vars = [...c.vars, V('h')];
            if (free && !foot) vars.push(V('vx', 'pos'), V('vy', 'pos'));
            else if (!foot) [fixed.vx, fixed.vy] = [0, 0];
        } else vars = (plain[F.key] ?? ['a']).map((k) => V(k));
        return { key: F.key, fixed, vars: [...vars, ...extra], labels, base, cons, size, ...(foot ? { foot } : {}), ...(footName ? { footName } : {}), ...(lifted !== undefined ? { lifted } : {}) };
    };

    // ---- các cách hiểu: tam giác vuông / cân không nói đỉnh
    let combos: Eq[][] = [[]];
    for (const it of good) if (it.alts?.length) combos = combos.flatMap((c) => preferred(it.alts!, eqs).map((a) => [...c, ...a])).slice(0, 9);

    let m = model(choices[0]);
    let sol: Solution | null = null;
    let sys: Eq[] = [];
    find: for (const c of choices)
        for (const a of combos) {
            const mm = model(c);
            const all = [...c.eqs, ...eqs, ...a];
            const s = solve(mm, all, fallbacks(mm, F));
            if (s) {
                [m, sol, sys] = [mm, s, all];
                break find;
            }
        }
    if (!sol) {
        // dữ kiện mâu thuẫn: tìm dữ kiện gây mâu thuẫn, nói rõ và dựng theo phần còn lại
        const groups = good.map((it) => [...it.eqs, ...(it.alts?.[0] ?? [])]);
        const out = conflicts(m, [choices[0].eqs, ...groups]).map((i) => i - 1);
        for (const i of out) if (i >= 0) bad.set(good[i], 'Mâu thuẫn với các dữ kiện còn lại nên không dùng');
        sys = [...choices[0].eqs, ...groups.filter((_, i) => !out.includes(i)).flat()];
        sol = solve(m, sys, fallbacks(m, F));
        const names = out.filter((i) => i >= 0 && good[i].text).map((i) => `“${good[i].text}”`);
        warnings.push(names.length ? `Dữ kiện ${names.join(', ')} mâu thuẫn với các dữ kiện còn lại. Hãy xem lại đề hoặc sửa tham số.` : 'Các dữ kiện của đề mâu thuẫn với nhau. Hãy xem lại đề.');
        if (!sol) sol = solve(m, choices[0].eqs, fallbacks(m, F));
    }
    if (!sol) throw new Error('Không dựng được khối');

    // ---- đổi về tham số của mẫu
    // ba cạnh bên bằng nhau theo lời đề (hoặc cùng tạo với đáy một góc): chân đường cao gọi là tâm đường tròn ngoại tiếp
    const spoke = (x: string) => (e: Eq) => (e.k === 'len' && sameSeg(e.s, [apex!, x])) || (e.k === 'rel' && (sameSeg(e.s, [apex!, x]) || sameSeg(e.u, [apex!, x]))) || (e.k === 'angle' && (isLine(e.a, apex!, x) || isLine(e.b, apex!, x)));
    const equal = !!apex && base.length === 3 && base.every((x) => sys.some(spoke(x))) && allEqual(base.map((x) => far(sol!.pos, apex, x)), size);
    const edgesOnly = eqs.every((e) => (e.k === 'len' || e.k === 'rel') && eqNames(e, base).every((n) => labels.includes(n)));
    const how = { equal, edgesOnly, order: solid.labels };
    const names0 = () => new Set([...st.names, ...labels, ...cons.map((c) => c.name)]);
    const R = shape(m, F, sol, cons, names0(), how);
    // cùng đề, đổi các giá trị minh họa
    let alt: Shaped | undefined;
    if (sol.used.some((f) => f.alt)) {
        const s = solve(m, [...sys, ...sol.used.flatMap((f) => f.alt ?? f.eqs)], []);
        if (s) alt = shape(m, F, { ...s, used: sol.used }, cons, names0(), how);
    }

    // ---- dữ kiện
    const unit = st.usesA || sol.used.some((f) => f.group === 'scale') ? 'a' : st.metric.length === 1 ? st.metric[0] : '';
    if (st.metric.length > 1) warnings.push(`Đề dùng nhiều đơn vị đo (${st.metric.join(', ')}). Hãy đổi về cùng một đơn vị rồi đọc lại.`);
    if (st.solidText) facts.push({ at: solid.at, text: st.solidText, status: 'used' });
    facts.push(...consFacts(st.cons));
    for (const it of items) if (it.text) facts.push({ at: it.at, end: it.end, text: it.text, ...(bad.has(it) ? { status: 'unsupported', note: bad.get(it) } : { status: it.status ?? 'used', ...(it.note ? { note: it.note } : {}) }) });
    // cụm từ nằm gọn trong một dữ kiện khác đã hiện ("hình thang có AD ∥ BC" và "AD ∥ BC")
    const inner = (f: ReadFact) => f.status === 'used' && facts.some((g) => g !== f && g.end !== undefined && f.end !== undefined && g.at <= f.at && g.end >= f.end && g.end - g.at > f.end - f.at && g.text.includes(f.text));
    facts.splice(0, facts.length, ...facts.filter((f) => !inner(f)));
    facts.push(...derived(m, F, sol, R, alt, sys, unit));
    for (const f of sol.used) facts.push({ at: 1e6, text: f.note, status: f.group === 'scale' ? 'info' : 'illustrative', ...(f.group.startsWith('t:') ? {} : { param: true }) });
    return { ...R, title: TITLE[F.key]?.(F, solid) ?? solid.title, unit, facts, warnings, ...(alt ? { alt } : {}) };
}

const far = (pos: Pos, a: string, b: string) => {
    const [x, y] = [pos.get(a)!, pos.get(b)!];
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const allEqual = (v: number[], size: number) => v.every((x) => Math.abs(x - v[0]) < 1e-7 * size);

/** cách hiểu đã được dữ kiện khác xác nhận (AB = AC cho sẵn → cân tại A) đứng trước */
function preferred(alts: Eq[][], eqs: Eq[]): Eq[][] {
    const val = (s: Seg) => (eqs.find((e) => e.k === 'len' && sameSeg(e.s, s)) as { v: number } | undefined)?.v;
    const holds = (e: Eq) => {
        if (e.k !== 'rel') return false;
        const [x, y] = [val(e.s), val(e.u)];
        if (x !== undefined && y !== undefined) return Math.abs(x - e.r * y) < 1e-9;
        return eqs.some((q) => q.k === 'rel' && Math.abs(q.r - e.r) < 1e-12 && ((sameSeg(q.s, e.s) && sameSeg(q.u, e.u)) || (e.r === 1 && sameSeg(q.s, e.u) && sameSeg(q.u, e.s))));
    };
    const score = (a: Eq[]) => (a.some(holds) ? 1 : 0);
    return [...alts].sort((x, y) => score(y) - score(x));
}

// ------------------------------------------------------------------ kết quả suy ra

/** cạnh ứng với từng tham số của đáy */
const SIDES: Record<number, [string, number, number][]> = {
    [BASE.TRI_EQUI]: [['a', 0, 1]],
    [BASE.TRI_RIGHT_A]: [['a', 0, 1], ['b', 0, 2]],
    [BASE.TRI_RIGHT_B]: [['a', 0, 1], ['b', 1, 2]],
    [BASE.TRI_RIGHT_C]: [['a', 0, 2], ['b', 1, 2]],
    [BASE.TRI_ISO]: [['a', 1, 2], ['b', 0, 1]],
    [BASE.TRI_ISO_B]: [['a', 0, 2], ['b', 0, 1]],
    [BASE.TRI_ISO_C]: [['a', 0, 1], ['b', 0, 2]],
    [BASE.TRI_GENERAL]: [['a', 0, 1], ['b', 0, 2]],
    [BASE.SQUARE]: [['a', 0, 1]],
    [BASE.RECT]: [['a', 0, 1], ['b', 0, 3]],
    [BASE.RHOMBUS]: [['a', 0, 1]],
    [BASE.PARA]: [['a', 0, 1], ['b', 0, 3]],
    [BASE.TRAP_RIGHT]: [['a', 0, 1], ['b', 3, 2], ['bh', 0, 3]],
    [BASE.TRAP_RIGHT_AB]: [['a', 0, 1], ['b', 1, 2], ['bh', 0, 3]],
    [BASE.TRAP_ISO]: [['a', 0, 1], ['b', 3, 2]],
    [BASE.TRAP_ISO_AD]: [['a', 0, 3], ['b', 1, 2]],
    [BASE.REGULAR]: [['a', 0, 1]]
};

/** các số đo tính được từ đề mà đề không cho trực tiếp (chiều cao, cạnh đáy…) */
function derived(m: Model, F: Frame, s: Solution, R: Shaped, alt: Shaped | undefined, sys: Eq[], unit: string): ReadFact[] {
    const out: ReadFact[] = [];
    const say = (text: string) => out.push({ at: 1e5 + out.length, text, status: 'derived', param: true });
    const L = (x: number) => lenText(x, unit);
    const tol = 1e-7 * m.size;
    // giá trị minh họa cũng đã hiện ra ở dòng riêng
    const eqs = [...sys, ...s.used.flatMap((f) => f.eqs)];
    const len = (g: Seg) => far(s.pos, g[0], g[1]);
    /** đề đã cho độ dài này: đúng đoạn đó, hoặc một đoạn bằng nó trong cùng nhóm (AB và CD của hình bình hành) */
    const given = (g: Seg, peers: string[][] = [], keys: string[] = []) =>
        eqs.some(
            (e) =>
                (e.k === 'len' && (sameSeg(e.s, g) || (peers.some((p) => e.s.every((n) => p.includes(n))) && Math.abs(e.v - len(g)) < tol))) ||
                (e.k === 'param' && keys.includes(e.key)) ||
                (e.k === 'height' && keys.includes('h'))
        );
    /** tham số không đổi khi thay giá trị minh họa */
    const firm = (key: string) => !alt || Math.abs((alt.params[key] ?? NaN) - (R.params[key] ?? NaN)) < tol;
    const p = R.params;
    const T = F.labels;
    if (R.template === 'pyramid' || R.template === 'prism' || R.template === 'frustum') {
        const B = F.base;
        const peers = R.template === 'frustum' ? [B] : [B, F.top];
        if (R.template === 'frustum') {
            const g: Seg = [F.top[0], F.top[1]];
            if ((!alt || Math.abs(alt.params.k - p.k) < 1e-9) && !given(g, [F.top])) say(`${g.join('')} = ${L(len(g))}`);
            if (firm('h') && !eqs.some((e) => e.k === 'param' && e.key === 'h')) say(`Chiều cao chóp cụt = ${L(p.h)}`);
            for (const [key, x, y] of SIDES[p.base] ?? []) if (firm(key) && !given([B[x], B[y]], peers)) say(`${B[x]}${B[y]} = ${L(p[key])}`);
            return out;
        }
        for (const [key, i, j] of SIDES[p.base] ?? []) if (firm(key) && !given([B[i], B[j]], peers)) say(`${B[i]}${B[j]} = ${L(p[key])}`);
        if (firm('h')) {
            const H = R.names.O ?? R.names.H;
            if (R.template === 'pyramid') {
                const v = [FOOT.A, FOOT.B, FOOT.C, FOOT.D].indexOf(p.foot as 1);
                const f = v >= 0 ? B[v] : H;
                if (!eqs.some((e) => e.k === 'param' && e.key === 'h') && !(f && s.pos.has(f) && given([F.apex!, f]))) say(`${f ? `Chiều cao ${F.apex}${f}` : 'Chiều cao'} = ${L(p.h)}`);
            } else if (p.lat === LAT.RIGHT) {
                if (!B.some((x, i) => given([x, F.top[i]], [], ['h']))) say(`Cạnh bên ${B[0]}${F.top[0]} = ${L(p.h)}`);
            } else if (!eqs.some((e) => e.k === 'param' && e.key === 'h') && !(H && s.pos.has(H) && given([F.top[p.lv ?? 0], H]))) say(`${H ? `Chiều cao ${F.top[p.lv ?? 0]}${H}` : 'Chiều cao'} = ${L(p.h)}`);
        }
    } else {
        const half = T.length / 2;
        const boxSides = (i: number): Seg[] => T.slice(0, half).flatMap((x, k) => (i === 2 ? [[x, T[half + k]] as Seg] : [[x, T[(k + 1) % half]] as Seg, [T[half + k], T[half + ((k + 1) % half)]] as Seg]));
        const edges: Record<string, Record<string, [string, Seg]>> = {
            cube: { a: ['Cạnh', [T[0], T[1]]] },
            'tetra-regular': { a: ['Cạnh', [T[0], T[1]]] },
            octahedron: { a: ['Cạnh', [T[0], T[1]]] },
            cone: { r: ['Bán kính đáy', [T[0], T[2]]], h: ['Chiều cao', [T[0], T[1]]] },
            cylinder: { r: ['Bán kính đáy', [T[0], T[2]]], h: ['Chiều cao', [T[0], T[1]]] },
            'cone-frustum': { R: ['Bán kính đáy lớn', [T[0], T[2]]], r: ['Bán kính đáy nhỏ', [T[1], T[3]]], h: ['Chiều cao', [T[0], T[1]]] },
            sphere: { R: ['Bán kính', [T[0], T[1]]] },
            hemisphere: { R: ['Bán kính', [T[0], T[1]]] },
            cuboid: { a: ['', [T[0], T[1]]], b: ['', [T[0], T[3]]], c: ['', [T[0], T[4]]] },
            'tetra-trirect': { a: ['', [T[0], T[1]]], b: ['', [T[0], T[2]]], c: ['', [T[0], T[3]]] }
        };
        const same = (g: Seg): string[][] => {
            const all = R.template === 'cube' ? [0, 2].flatMap(boxSides) : R.template === 'cuboid' ? boxSides(sameSeg(g, [T[0], T[4]]) ? 2 : 0) : R.template === 'tetra-regular' ? T.flatMap((x, i) => T.slice(i + 1).map((y) => [x, y] as Seg)) : [];
            return all;
        };
        for (const [key, [word, g]] of Object.entries(edges[R.template] ?? {})) if (firm(key) && !given(g, same(g), [key])) say(`${word || g.join('')} = ${L(p[key])}`);
    }
    // dây cung trên đường tròn đáy
    for (const c of R.constructions) {
        if (c.kind !== 'turn' || c.p !== T[2] || s.params[`t:${c.name}`] === undefined || s.used.some((f) => f.group === `t:${c.name}`)) continue;
        const g: Seg = [c.p, c.name];
        if (!given(g) && (!alt || Math.abs(len(g) - 2 * alt.params.r * Math.sin(((alt.constructions.find((x) => x.name === c.name) as typeof c).deg * Math.PI) / 360)) < tol)) say(`${g.join('')} = ${L(len(g))}`);
    }
    // mặt phẳng cắt mặt cầu: khoảng cách từ tâm và bán kính giao tuyến
    for (const c of R.constructions) {
        if (c.kind !== 'ring' || !s.pos.has(c.h) || !s.pos.has(c.name) || s.used.length) continue;
        for (const [g, word] of [
            [[c.o, c.h] as Seg, `Khoảng cách từ ${c.o} đến ${c.plane}`],
            [[c.h, c.name] as Seg, 'Bán kính đường tròn giao tuyến']
        ] as [Seg, string][]) if (!given(g)) say(`${word} = ${L(len(g))}`);
    }
    for (const c of R.constructions) if (c.kind === 'ratio' && s.params[`t:${c.name}`] !== undefined && !s.used.some((f) => f.group === `t:${c.name}`)) out.push({ at: 1e5 + out.length, text: `${c.a}${c.name} = ${times(c.k, `${c.a}${c.b}`)}`, status: 'derived' });
    return out;
}
