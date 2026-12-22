// Bộ giải tham số khối: từ các dữ kiện số của đề (độ dài, góc, khoảng cách, thể tích, vuông góc…) tìm tham số của mẫu
// sao cho MỌI dữ kiện cùng đúng. Giải bằng bình phương tối thiểu Levenberg–Marquardt từ nhiều điểm xuất phát,
// rồi kiểm tra lại: sai số của từng phương trình phải ≈ 0, nếu không thì báo dữ kiện mâu thuẫn chứ không vẽ bừa.
// Số bậc tự do còn lại (hạng của ma trận Jacobi) cho biết đề thiếu dữ kiện hay không.

import { convexHull, volume } from '../geometry-core/polyhedron';
import { isErr, sphereThrough4, triCircumcenter, triIncenter, triOrthocenter } from '../geometry-core/primitives';
import { add, cross, dot, len, mid, rotateAround, scale, sub, type V3 } from '../geometry-core/vec3';
import { BASE, basePoints } from '../solids/bases';
import { TEMPLATES } from '../solids/templates';
import { isLn, isPl, isPt, type Eq, type Geo, type PConstruction, type PPlaneDef, type PRef } from './problem';

export type Pos = Map<string, V3>;
export type Params = Record<string, number>;

/** len: độ dài dương · deg: góc 0–180° · pos: tọa độ · unit: tỉ số trong (0; 1) · line: tỉ số bất kỳ */
export interface SolveVar {
    key: string;
    kind: 'len' | 'deg' | 'pos' | 'unit' | 'line';
}

export interface Model {
    /** mẫu khối: pyramid, prism, cube, cuboid, tetra-regular, tetra-trirect, cone, cylinder, sphere… */
    key: string;
    fixed: Params;
    vars: SolveVar[];
    /** tên các đỉnh theo thứ tự của mẫu */
    labels: string[];
    /** tên các đỉnh của mặt đáy */
    base: string[];
    /** điểm phụ (theo thứ tự phụ thuộc) */
    cons: PConstruction[];
    /** cỡ độ dài của bài, để chuẩn hoá */
    size: number;
    /** điểm của mặt đáy (đã đặt tên) là chân đường cao; không có thì chân đường cao là ẩn (fx, fy) hay (vx, vy) */
    foot?: string;
    /** lăng trụ, chóp cụt: đỉnh đáy trên có hình chiếu là foot (0 = A') */
    lifted?: number;
    /** tên chân đường cao khi nó là ẩn */
    footName?: string;
}

// ------------------------------------------------------------------ hình từ tham số

const isRegular = (b: number) => b === BASE.TRI_EQUI || b === BASE.SQUARE || b === BASE.REGULAR;

/** tọa độ đáy trong hệ trục của mẫu (cùng quy ước với templates.ts) */
export function basePts(p: Params): [number, number][] {
    const q = basePoints(p);
    if (!isRegular(p.base)) return q;
    const cx = q.reduce((s, v) => s + v[0], 0) / q.length,
        cy = q.reduce((s, v) => s + v[1], 0) / q.length;
    return q.map((v) => [v[0] - cx, v[1] - cy]);
}

const area2 = (q: [number, number][]) => Math.abs(q.reduce((s, v, i) => s + v[0] * q[(i + 1) % q.length][1] - v[1] * q[(i + 1) % q.length][0], 0)) / 2;

/** các đỉnh theo thứ tự của mẫu (khối không có chân đường cao tùy chọn) */
function plainVertices(key: string, p: Params): V3[] {
    if (key === 'cube' || key === 'cuboid') {
        const [a, b, c] = key === 'cube' ? [p.a, p.a, p.a] : [p.a, p.b, p.c];
        const q: V3[] = [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0]];
        return [...q, ...q.map((v) => [v[0], v[1], c] as V3)];
    }
    if (key === 'tetra-trirect') return [[0, 0, 0], [p.a, 0, 0], [0, p.b, 0], [0, 0, p.c]];
    return TEMPLATES[key].build(p).pts;
}

function closestOfLines(a: V3, b: V3, c: V3, d: V3): V3 | null {
    const u = sub(b, a),
        v = sub(d, c),
        w = sub(a, c);
    const A = dot(u, u),
        B = dot(u, v),
        C = dot(v, v),
        D = dot(u, w),
        E = dot(v, w);
    const den = A * C - B * B;
    if (den <= 1e-14 * A * C) return null;
    const s = (B * E - C * D) / den,
        t = (A * E - B * D) / den;
    return mid(add(a, scale(u, s)), add(c, scale(v, t)));
}

/** ba điểm đầu không thẳng hàng → pháp tuyến đơn vị */
export function normalOf(q: V3[]): V3 | null {
    for (let i = 2; i < q.length; i++) {
        const n = cross(sub(q[1], q[0]), sub(q[i], q[0]));
        const l = len(n);
        if (l > 1e-12) return scale(n, 1 / l);
    }
    return null;
}

export const namesOf = (s: string): string[] => s.match(/[A-Z](?:'{1,2}|\d)?/g) ?? [];

export function refNames(r: PRef, base: string[]): string[] {
    switch (r.type) {
        case 'point':
            return [r.name];
        case 'line':
            return [r.a, r.b];
        case 'plane':
            return r.pts;
        case 'base':
            return base;
        case 'solid':
            return namesOf(r.name);
        case 'named':
            return r.def ? defNames(r.def, base) : [r.name];
    }
}

/** tên các điểm xác định một mặt phẳng có tên */
function defNames(d: PPlaneDef, base: string[]): string[] {
    switch (d.kind) {
        case 'points':
            return d.pts;
        case 'perpLine':
            return [d.p, ...d.line];
        case 'parallel':
            return [d.p, ...refNames(d.plane, base)];
        case 'lineParallel':
            return [...d.line, ...d.par];
        case 'pointParallel':
            return [d.p, ...d.l1, ...d.l2];
        case 'linePerp':
            return [...d.line, ...refNames(d.plane, base)];
    }
}

/** một điểm và pháp tuyến đơn vị của mặt phẳng */
function planeAt(r: PRef, pos: Pos, base: string[]): { o: V3; n: V3 } | null {
    const all = (ns: string[]) => {
        const q = ns.map((n) => pos.get(n));
        return q.length && q.every(Boolean) ? (q as V3[]) : null;
    };
    const from = (o: V3 | undefined, v: V3 | null) => {
        const l = v ? len(v) : 0;
        return o && v && l > 1e-12 ? { o, n: scale(v, 1 / l) } : null;
    };
    const d = r.type === 'named' ? r.def : undefined;
    if (!d || d.kind === 'points') {
        const q = all(d ? d.pts : refNames(r, base));
        return q && from(q[0], normalOf(q));
    }
    const q = all(defNames(d, base));
    if (!q) return null;
    switch (d.kind) {
        case 'perpLine':
            return from(q[0], sub(q[2], q[1]));
        case 'parallel':
            return from(q[0], planeAt(d.plane, pos, base)?.n ?? null);
        case 'lineParallel':
            return from(q[0], cross(sub(q[1], q[0]), sub(q[3], q[2])));
        case 'pointParallel':
            return from(q[0], cross(sub(q[2], q[1]), sub(q[4], q[3])));
        case 'linePerp': {
            const n = planeAt(d.plane, pos, base)?.n;
            return from(q[0], n ? cross(sub(q[1], q[0]), n) : null);
        }
    }
}

/** tên các điểm mà một phép dựng cần */
export function needs(c: PConstruction, base: string[]): string[] {
    switch (c.kind) {
        case 'midpoint':
        case 'ratio':
            return [c.a, c.b];
        case 'centroid':
            return c.pts;
        case 'triCenter':
            return [...c.pts];
        case 'project':
            return [c.p, ...refNames(c.target, base)];
        case 'intersect':
            return [...c.l1, ...c.l2];
        case 'linePlane':
            return [...c.l, ...refNames(c.plane, base)];
        case 'reflect':
            return [c.p, ...refNames(c.across, base)];
        case 'center':
            return c.of ? namesOf(c.of) : base;
        case 'turn':
            return [c.p];
        case 'shift':
            return [c.p, c.from, c.to];
        case 'lift':
            return [c.p];
        case 'ring':
            return [c.o, c.a, c.h];
        case 'coords':
            return [];
    }
}

/** vị trí của một điểm phụ khi đã biết các điểm nó cần */
export function evalPoint(c: PConstruction, pos: Pos, base: string[], k?: number): V3 | null {
    const P = (n: string) => pos.get(n) ?? null;
    const all = (ns: string[]) => {
        const q = ns.map(P);
        return q.length && q.every(Boolean) ? (q as V3[]) : null;
    };
    const onto = (p: V3, r: PRef): V3 | null => {
        if (r.type === 'point' || r.type === 'line') {
            const q = all(refNames(r, base));
            if (!q || q.length === 1) return q && q[0];
            const d = sub(q[1], q[0]);
            return add(q[0], scale(d, dot(sub(p, q[0]), d) / (dot(d, d) || 1)));
        }
        const m = planeAt(r, pos, base);
        return m && sub(p, scale(m.n, dot(sub(p, m.o), m.n)));
    };
    const mean = (q: V3[]) => scale(q.reduce((s, v) => add(s, v), [0, 0, 0] as V3), 1 / q.length);
    switch (c.kind) {
        case 'midpoint': {
            const q = all([c.a, c.b]);
            return q && mid(q[0], q[1]);
        }
        case 'ratio': {
            const q = all([c.a, c.b]);
            return q && add(q[0], scale(sub(q[1], q[0]), k ?? c.k));
        }
        case 'centroid': {
            const q = all(c.pts);
            return q && mean(q);
        }
        case 'triCenter': {
            const q = all([...c.pts]);
            if (!q) return null;
            const f = c.which === 'circum' ? triCircumcenter : c.which === 'in' ? triIncenter : triOrthocenter;
            const r = f(q[0], q[1], q[2]);
            return isErr(r) ? null : r;
        }
        case 'project': {
            const p = P(c.p);
            return p && onto(p, c.target);
        }
        case 'reflect': {
            const p = P(c.p);
            const h = p && onto(p, c.across);
            return h && sub(scale(h, 2), p!);
        }
        case 'intersect': {
            const q = all([...c.l1, ...c.l2]);
            return q && closestOfLines(q[0], q[1], q[2], q[3]);
        }
        case 'linePlane': {
            const l = all([...c.l]);
            const q = planeAt(c.plane, pos, base);
            if (!l || !q) return null;
            const d = sub(l[1], l[0]);
            const den = dot(d, q.n);
            return Math.abs(den) < 1e-14 ? null : add(l[0], scale(d, dot(sub(q.o, l[0]), q.n) / den));
        }
        case 'center': {
            const q = all(c.of ? namesOf(c.of) : base);
            if (!q) return null;
            if (q.length === 4) {
                const x = closestOfLines(q[0], q[2], q[1], q[3]);
                if (x) return x;
            }
            return mean(q);
        }
        case 'turn': {
            const p = P(c.p);
            const deg = k ?? c.deg;
            return p && Number.isFinite(deg) ? rotateAround(p, [0, 0, 0], [0, 0, 1], (deg * Math.PI) / 180) : null;
        }
        case 'shift': {
            const q = all([c.p, c.from, c.to]);
            return q && add(q[0], sub(q[2], q[1]));
        }
        case 'lift': {
            const p = P(c.p);
            const d = k ?? c.d;
            return p && Number.isFinite(d) ? add(p, [0, 0, d]) : null;
        }
        case 'ring': {
            const q = all([c.o, c.a, c.h]);
            if (!q) return null;
            const r2 = dot(sub(q[1], q[0]), sub(q[1], q[0])) - dot(sub(q[2], q[0]), sub(q[2], q[0]));
            // mặt phẳng nằm ngoài mặt cầu: không có giao tuyến
            return r2 > 0 ? add(q[2], [Math.sqrt(r2), 0, 0]) : null;
        }
        case 'coords':
            return [c.x, c.y, c.z];
    }
}

/** sắp các điểm phụ theo thứ tự phụ thuộc; điểm thiếu dữ kiện nằm ở "left" */
export function orderCons(known: Iterable<string>, cons: PConstruction[], base: string[]): { ok: PConstruction[]; left: PConstruction[] } {
    const have = new Set(known);
    const ok: PConstruction[] = [];
    let left = [...cons];
    for (;;) {
        const rest: PConstruction[] = [];
        for (const c of left) {
            if (needs(c, base).every((n) => have.has(n))) {
                ok.push(c);
                have.add(c.name);
            } else rest.push(c);
        }
        if (rest.length === left.length) return { ok, left: rest };
        left = rest;
    }
}

const addCons = (m: Model, p: Params, pos: Pos) => {
    for (const c of m.cons) {
        if (pos.has(c.name)) continue;
        const q = evalPoint(c, pos, m.base, p[`t:${c.name}`]);
        if (q) pos.set(c.name, q);
    }
};

/** chóp cụt: hình chiếu của đỉnh chóp gốc, khi biết hình chiếu f của đỉnh đáy trên thứ i */
const frustumApex = (b: [number, number][], p: Params, f: V3 | undefined, i: number): [number, number] =>
    f ? [(f[0] - p.k * b[i][0]) / (1 - p.k), (f[1] - p.k * b[i][1]) / (1 - p.k)] : [p.fx ?? 0, p.fy ?? 0];

/** vị trí mọi điểm đã đặt tên */
export function positions(m: Model, p: Params): Pos {
    const pos: Pos = new Map();
    if (!planar(m)) {
        plainVertices(m.key, p).forEach((q, i) => m.labels[i] && pos.set(m.labels[i], q));
        // điểm ngầm xác định mặt đáy của hình nón, hình trụ (cùng tâm O và điểm mẫu)
        if (m.key === 'cone' || m.key === 'cylinder') pos.set('_b', [0, p.r, 0]);
        addCons(m, p, pos);
        return pos;
    }
    const b = basePts(p);
    m.base.forEach((l, i) => pos.set(l, [b[i][0], b[i][1], 0]));
    // chân đường cao có tên: tính từ đáy
    let f: V3 | undefined;
    if (m.foot) {
        addCons(m, p, pos);
        f = pos.get(m.foot);
    }
    if (m.key === 'pyramid') {
        const [x, y] = f ?? [p.fx ?? NaN, p.fy ?? NaN];
        pos.set(m.labels[0], [x, y, p.h]);
        if (m.footName) pos.set(m.footName, [x, y, 0]);
    } else if (m.key === 'frustum') {
        const i = m.lifted ?? 0;
        const s = frustumApex(b, p, f, i);
        b.forEach((q, j) => pos.set(m.labels[b.length + j], [s[0] + p.k * (q[0] - s[0]), s[1] + p.k * (q[1] - s[1]), p.h]));
        if (m.footName) pos.set(m.footName, [s[0] + p.k * (b[i][0] - s[0]), s[1] + p.k * (b[i][1] - s[1]), 0]);
    } else {
        const A = b[m.lifted ?? 0];
        const v = f ? [f[0] - A[0], f[1] - A[1]] : [p.vx ?? 0, p.vy ?? 0];
        b.forEach((q, i) => pos.set(m.labels[b.length + i], [q[0] + v[0], q[1] + v[1], p.h]));
        if (m.footName) pos.set(m.footName, [A[0] + v[0], A[1] + v[1], 0]);
    }
    addCons(m, p, pos);
    return pos;
}

const vertices = (m: Model, pos: Pos) => m.labels.map((l) => pos.get(l)!);

export function solidVolume(m: Model, p: Params): number {
    switch (m.key) {
        case 'pyramid':
            return (area2(basePts(p)) * p.h) / 3;
        case 'prism':
            return area2(basePts(p)) * p.h;
        case 'frustum':
            return (area2(basePts(p)) * p.h * (1 + p.k + p.k * p.k)) / 3;
        case 'cube':
            return p.a ** 3;
        case 'cuboid':
            return p.a * p.b * p.c;
        case 'tetra-trirect':
            return (p.a * p.b * p.c) / 6;
        case 'tetra-regular':
            return (p.a ** 3 * Math.SQRT2) / 12;
        case 'octahedron':
            return (p.a ** 3 * Math.SQRT2) / 3;
        case 'cone':
            return (Math.PI * p.r * p.r * p.h) / 3;
        case 'cylinder':
            return Math.PI * p.r * p.r * p.h;
        case 'cone-frustum':
            return (Math.PI * p.h * (p.R * p.R + p.R * p.r + p.r * p.r)) / 3;
        case 'sphere':
            return (4 / 3) * Math.PI * p.R ** 3;
        case 'hemisphere':
            return (2 / 3) * Math.PI * p.R ** 3;
    }
    return NaN;
}

function newellVec(q: V3[]): V3 {
    let s: V3 = [0, 0, 0];
    for (let i = 0; i < q.length; i++) s = add(s, cross(q[i], q[(i + 1) % q.length]));
    return s;
}

function solidSurface(m: Model, p: Params, pos: Pos, which: 'lateral' | 'total'): number {
    switch (m.key) {
        case 'cone': {
            const l = Math.hypot(p.r, p.h);
            return Math.PI * p.r * (which === 'lateral' ? l : l + p.r);
        }
        case 'cylinder':
            return 2 * Math.PI * p.r * (which === 'lateral' ? p.h : p.h + p.r);
        case 'cone-frustum': {
            const l = Math.hypot(p.R - p.r, p.h);
            return Math.PI * ((p.R + p.r) * l + (which === 'total' ? p.R * p.R + p.r * p.r : 0));
        }
        case 'sphere':
            return 4 * Math.PI * p.R * p.R;
        case 'tetra-regular':
            return Math.sqrt(3) * p.a * p.a;
        case 'pyramid': {
            const v = vertices(m, pos);
            const b = v.slice(1);
            const side = b.reduce((s, q, i) => s + len(cross(sub(q, v[0]), sub(b[(i + 1) % b.length], v[0]))) / 2, 0);
            return which === 'lateral' ? side : side + area2(basePts(p));
        }
        case 'frustum': {
            const v = vertices(m, pos);
            const n = v.length / 2;
            let side = 0;
            for (let i = 0; i < n; i++) side += len(newellVec([v[i], v[(i + 1) % n], v[n + ((i + 1) % n)], v[n + i]])) / 2;
            return which === 'lateral' ? side : side + area2(basePts(p)) * (1 + p.k * p.k);
        }
        case 'prism':
        case 'cube':
        case 'cuboid': {
            const v = vertices(m, pos);
            const n = v.length / 2;
            let side = 0;
            for (let i = 0; i < n; i++) side += len(cross(sub(v[(i + 1) % n], v[i]), sub(v[n + i], v[i])));
            return which === 'lateral' ? side : side + len(newellVec(v.slice(0, n)));
        }
    }
    return NaN;
}

/** bốn đỉnh không đồng phẳng của khối */
function fourOf(v: V3[]): [V3, V3, V3, V3] | null {
    let best: [V3, V3, V3, V3] | null = null,
        size = 1e-9;
    for (let i = 3; i < v.length; i++)
        for (let j = 2; j < i; j++) {
            const d = Math.abs(dot(sub(v[1], v[0]), cross(sub(v[j], v[0]), sub(v[i], v[0]))));
            if (d > size) [best, size] = [[v[0], v[1], v[j], v[i]], d];
        }
    return best;
}

// ------------------------------------------------------------------ sai số của từng phương trình

const BAD = 1e3;

export function residual(eq: Eq, m: Model, p: Params, pos: Pos): number[] {
    const L = m.size;
    const P = (n: string) => pos.get(n);
    const seg = (s: [string, string]) => {
        const a = P(s[0]),
            b = P(s[1]);
        return a && b ? sub(b, a) : null;
    };
    const unit = (v: V3 | null) => {
        const l = v ? len(v) : 0;
        return v && l > 1e-12 * L ? scale(v, 1 / l) : null;
    };
    /** hướng của đường thẳng hoặc pháp tuyến của mặt phẳng */
    const dir = (g: Geo): { v: V3; plane: boolean } | null => {
        if (isLn(g)) {
            const u = unit(seg(g.l));
            return u && { v: u, plane: false };
        }
        if (isPl(g)) {
            const q = g.pl.map(P);
            const n = q.every(Boolean) ? normalOf(q as V3[]) : null;
            return n && { v: n, plane: true };
        }
        return null;
    };
    switch (eq.k) {
        case 'len': {
            const s = seg(eq.s);
            return [s ? len(s) / eq.v - 1 : BAD];
        }
        case 'rel': {
            const s = seg(eq.s),
                u = seg(eq.u);
            return [s && u ? (len(s) - eq.r * len(u)) / L : BAD];
        }
        case 'sum': {
            const s = seg(eq.s),
                u = seg(eq.u);
            return [s && u ? (len(s) + len(u)) / eq.v - 1 : BAD];
        }
        case 'angle3': {
            const u = unit(seg([eq.p[1], eq.p[0]])),
                v = unit(seg([eq.p[1], eq.p[2]]));
            return [u && v ? dot(u, v) - Math.cos((eq.deg * Math.PI) / 180) : BAD];
        }
        case 'angle': {
            const a = dir(eq.a),
                b = dir(eq.b);
            if (!a || !b) return [BAD];
            // đường–mặt: góc với pháp tuyến phụ với góc cần tìm
            const deg = a.plane !== b.plane ? 90 - eq.deg : eq.deg;
            if (Math.abs(deg) < 1e-9) return [...cross(a.v, b.v)];
            const d = dot(a.v, b.v);
            return [Math.abs(deg - 90) < 1e-9 ? d : Math.abs(d) - Math.cos((deg * Math.PI) / 180)];
        }
        case 'dihedral': {
            const e = unit(seg(eq.e)),
                a = seg([eq.e[0], eq.p]),
                b = seg([eq.e[0], eq.q]);
            if (!e || !a || !b) return [BAD];
            const u = unit(sub(a, scale(e, dot(a, e)))),
                v = unit(sub(b, scale(e, dot(b, e))));
            return [u && v ? dot(u, v) - Math.cos((eq.deg * Math.PI) / 180) : BAD];
        }
        case 'perp': {
            const a = dir(eq.a),
                b = dir(eq.b);
            if (!a || !b) return [BAD];
            return a.plane === b.plane ? [dot(a.v, b.v)] : [...cross(a.v, b.v)];
        }
        case 'par': {
            const a = dir(eq.a),
                b = dir(eq.b);
            if (!a || !b) return [BAD];
            return a.plane !== b.plane ? [dot(a.v, b.v)] : [...cross(a.v, b.v)];
        }
        case 'dist':
            return [(distance(eq.a, eq.b, P, dir) - eq.v) / L];
        case 'vol': {
            const v = volumeOf(eq.pts, m, p, P);
            return [Number.isFinite(v) ? Math.cbrt(v / eq.v) - 1 : BAD];
        }
        case 'volRatio': {
            const [x, y] = [volumeOf(eq.a, m, p, P), volumeOf(eq.b, m, p, P)];
            return [Number.isFinite(x) && y > 0 ? x / y - eq.r : BAD];
        }
        case 'area': {
            const q = eq.pts.map(P);
            return [q.every(Boolean) ? Math.sqrt(len(newellVec(q.map((x) => sub(x!, q[0]!)))) / 2 / eq.v) - 1 : BAD];
        }
        case 'surface': {
            const s = solidSurface(m, p, pos, eq.which);
            return [Number.isFinite(s) ? Math.sqrt(s / eq.v) - 1 : BAD];
        }
        case 'is': {
            const a = P(eq.name),
                b = evalPoint(eq.c, pos, m.base, p[`u:${eq.name}`]);
            return a && b ? scale(sub(a, b), 1 / L) : [BAD];
        }
        case 'param': {
            const v = p[eq.key];
            if (v === undefined) return [BAD];
            return [eq.v > 0 ? v / eq.v - 1 : (v - eq.v) / L];
        }
        case 'foot': {
            const b = basePts(p);
            let c: [number, number];
            if (eq.at === 'center') c = centerOf(b);
            else if (eq.at[0] === 'mid') {
                const i = eq.at[1],
                    j = (i + 1) % b.length;
                c = [(b[i][0] + b[j][0]) / 2, (b[i][1] + b[j][1]) / 2];
            } else c = b[eq.at[1]];
            return [((p.fx ?? 0) - c[0]) / L, ((p.fy ?? 0) - c[1]) / L];
        }
        case 'height': {
            const u = seg(eq.u);
            return [u && p.h !== undefined ? (p.h - eq.r * len(u)) / L : BAD];
        }
        case 'azimuth': {
            const t = (eq.deg * Math.PI) / 180;
            const r = Math.hypot(p.vx ?? 0, p.vy ?? 0) || 1e-9;
            return [(p.vx ?? 0) / r - Math.cos(t), (p.vy ?? 0) / r - Math.sin(t)];
        }
        case 'circumR': {
            const q = fourOf(vertices(m, pos));
            const s = q && sphereThrough4(...q);
            return [s && !isErr(s) ? s.r / eq.v - 1 : BAD];
        }
    }
}

/** thể tích khối chính (pts = null) hoặc khối có các đỉnh đã nêu */
function volumeOf(pts: string[] | null, m: Model, p: Params, P: (n: string) => V3 | undefined): number {
    if (!pts) return solidVolume(m, p);
    const q = pts.map(P);
    if (!q.every(Boolean)) return NaN;
    if (q.length === 4) return Math.abs(dot(sub(q[1]!, q[0]!), cross(sub(q[2]!, q[0]!), sub(q[3]!, q[0]!)))) / 6;
    const h = convexHull(q as V3[]);
    return 'err' in h ? NaN : volume(h);
}

function distance(a: Geo, b: Geo, P: (n: string) => V3 | undefined, dir: (g: Geo) => { v: V3; plane: boolean } | null): number {
    const at = (g: Geo) => P(isPt(g) ? g.p : isLn(g) ? g.l[0] : g.pl[0]);
    const pa = at(a),
        pb = at(b);
    if (!pa || !pb) return BAD;
    const w = sub(pb, pa);
    if (isPt(a) && isPt(b)) return len(w);
    const da = isPt(a) ? null : dir(a),
        db = isPt(b) ? null : dir(b);
    const plane = da?.plane ? da : db?.plane ? db : null;
    if (plane) return Math.abs(dot(w, plane.v));
    if (da && db) {
        const n = cross(da.v, db.v);
        const l = len(n);
        return l > 1e-9 ? Math.abs(dot(w, n)) / l : len(cross(w, da.v));
    }
    const d = da ?? db;
    return d ? len(cross(w, d.v)) : BAD;
}

/** tâm đáy: tứ giác → giao hai đường chéo; còn lại → trọng tâm các đỉnh */
export function centerOf(b: [number, number][]): [number, number] {
    if (b.length === 4) {
        const q = closestOfLines([...b[0], 0], [...b[2], 0], [...b[1], 0], [...b[3], 0]);
        if (q) return [q[0], q[1]];
    }
    return [b.reduce((s, q) => s + q[0], 0) / b.length, b.reduce((s, q) => s + q[1], 0) / b.length];
}

// ------------------------------------------------------------------ Levenberg–Marquardt

function toParams(m: Model, u: number[]): Params {
    const p: Params = { ...m.fixed };
    m.vars.forEach((v, i) => {
        const x = u[i];
        p[v.key] = v.kind === 'len' ? m.size * Math.exp(x) : v.kind === 'deg' ? 180 / (1 + Math.exp(-x)) : v.kind === 'pos' ? m.size * x : v.kind === 'unit' ? 1 / (1 + Math.exp(-x)) : x;
    });
    return p;
}

function linsolve(A: number[][], b: number[]): number[] | null {
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
        let k = c;
        for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[k][c])) k = i;
        if (Math.abs(M[k][c]) < 1e-300) return null;
        [M[c], M[k]] = [M[k], M[c]];
        for (let i = c + 1; i < n; i++) {
            const f = M[i][c] / M[c][c];
            if (f) for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j];
        }
    }
    const x = new Array<number>(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        let s = M[i][n];
        for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
        x[i] = s / M[i][i];
    }
    return x;
}

type Res = (u: number[]) => number[];

function jacobian(f: Res, u: number[]): number[][] {
    const h = 1e-6;
    const cols = u.map((x, j) => {
        const a = u.slice(),
            b = u.slice();
        a[j] = x + h;
        b[j] = x - h;
        const fa = f(a),
            fb = f(b);
        return fa.map((v, i) => (v - (fb[i] ?? v)) / (2 * h));
    });
    const rows = cols[0]?.length ?? 0;
    return Array.from({ length: rows }, (_, i) => cols.map((c) => c[i] ?? 0));
}

const maxAbs = (r: number[]) => r.reduce((s, x) => Math.max(s, Number.isFinite(x) ? Math.abs(x) : BAD), 0);
const cost = (r: number[]) => r.reduce((s, x) => s + (Number.isFinite(x) ? x * x : BAD * BAD), 0);

function minimize(f: Res, u0: number[]): { u: number[]; err: number } {
    let u = u0.slice();
    let r = f(u);
    let c = cost(r);
    let lam = 1e-2;
    let slow = 0;
    const n = u.length;
    for (let it = 0; it < 80 && maxAbs(r) > 3e-15; it++) {
        const J = jacobian(f, u);
        const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => J.reduce((s, row) => s + row[i] * row[j], 0)));
        const g = Array.from({ length: n }, (_, i) => -J.reduce((s, row, k) => s + row[i] * r[k], 0));
        let moved = false;
        for (let k = 0; k < 12; k++) {
            const d = linsolve(
                A.map((row, i) => row.map((x, j) => (i === j ? x + lam * Math.max(x, 1e-6) : x))),
                g
            );
            if (d) {
                const big = Math.max(1, maxAbs(d) / 1.5);
                const v = u.map((x, i) => x + d[i] / big);
                const rv = f(v);
                const cv = cost(rv);
                if (cv < c) {
                    const gain = (c - cv) / c;
                    u = v;
                    r = rv;
                    c = cv;
                    lam = Math.max(lam / 8, 1e-14);
                    moved = gain > 1e-13;
                    // sai số giảm quá chậm khi còn lớn: rơi vào cực tiểu địa phương, bỏ sớm
                    slow = gain < 1e-3 && c > 1e-8 ? slow + 1 : 0;
                    break;
                }
            }
            lam = Math.min(lam * 6, 1e8);
        }
        if (!moved || slow > 5) break;
    }
    return { u, err: maxAbs(r) };
}

/** hạng của ma trận (khử Gauss, chọn trụ toàn phần) */
function rankOf(J: number[][]): number {
    const M = J.map((r) => r.slice());
    const rows = M.length,
        cols = M[0]?.length ?? 0;
    let rank = 0;
    for (let c = 0; c < Math.min(rows, cols); c++) {
        let best = 0,
            bi = -1,
            bj = -1;
        for (let i = rank; i < rows; i++) for (let j = rank; j < cols; j++) if (Math.abs(M[i][j]) > best) [best, bi, bj] = [Math.abs(M[i][j]), i, j];
        if (best < 1e-5) break;
        [M[rank], M[bi]] = [M[bi], M[rank]];
        for (const r of M) [r[rank], r[bj]] = [r[bj], r[rank]];
        for (let i = rank + 1; i < rows; i++) {
            const f = M[i][rank] / M[rank][rank];
            if (f) for (let j = rank; j < cols; j++) M[i][j] -= f * M[rank][j];
        }
        rank++;
    }
    return rank;
}

function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ------------------------------------------------------------------ giải

export const TOL = 1e-9;

/** khối có đáy tùy chọn: tọa độ tính từ đáy và chân đường cao */
function planar(m: Model): boolean {
    return m.key === 'pyramid' || m.key === 'prism' || m.key === 'frustum';
}

/** khối không suy biến */
function valid(m: Model, p: Params): boolean {
    const L = m.size;
    if (m.vars.some((v) => !Number.isFinite(p[v.key]) || Math.abs(p[v.key]) > 1e4 * (v.kind === 'pos' || v.kind === 'len' ? L : 1))) return false;
    if (m.vars.some((v) => v.kind === 'unit' && (p[v.key] < 1e-6 || p[v.key] > 1 - 1e-6))) return false;
    if (m.vars.some((v) => v.kind === 'len' && p[v.key] < 1e-5 * L)) return false;
    if (planar(m)) {
        const b = basePts(p);
        if (area2(b) < 1e-6 * L * L) return false;
        if (p.base === BASE.QUAD) {
            for (let i = 0; i < 4; i++) {
                const [A, B, C] = [b[i], b[(i + 1) % 4], b[(i + 2) % 4]];
                if ((B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]) < 1e-6 * L * L) return false;
            }
        }
    }
    return true;
}

/** hình chiếu của đỉnh (hoặc của đỉnh đáy trên) xuống mặt đáy */
function footAt(m: Model, p: Params): [number, number] {
    if (m.key === 'frustum') return frustumApex(basePts(p), p, m.foot ? positions(m, p).get(m.foot) : undefined, m.lifted ?? 0);
    const q = positions(m, p).get(m.key === 'pyramid' ? m.labels[0] : m.labels[m.base.length + (m.lifted ?? 0)])!;
    return [q[0], q[1]];
}

/** nghiệm đẹp hơn: chân đường cao nằm trong đáy, gần tâm; lăng trụ ít nghiêng */
function untidy(m: Model, p: Params): number {
    if (!planar(m)) return 0;
    const b = basePts(p);
    const f = footAt(m, p);
    if (m.key !== 'prism') {
        const c = centerOf(b);
        return outside(f, b) * 100 + Math.hypot(f[0] - c[0], f[1] - c[1]) / m.size;
    }
    const A = b[m.lifted ?? 0];
    return Math.hypot(f[0] - A[0], f[1] - A[1]) / m.size + (outside(f, b) > 1e-7 ? 0.01 : 0);
}

/** khoảng cách từ điểm tới đa giác lồi (0 nếu nằm trong hoặc trên biên) */
function outside(f: [number, number], b: [number, number][]): number {
    const s = Math.sign(b.reduce((t, v, i) => t + v[0] * b[(i + 1) % b.length][1] - v[1] * b[(i + 1) % b.length][0], 0)) || 1;
    let worst = 0;
    b.forEach((A, i) => {
        const B = b[(i + 1) % b.length];
        const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
        const d = (s * ((B[0] - A[0]) * (f[1] - A[1]) - (B[1] - A[1]) * (f[0] - A[0]))) / l;
        if (d < -1e-7) worst = Math.max(worst, -d);
    });
    return worst;
}

const resOf =
    (m: Model, eqs: Eq[]): Res =>
    (u) => {
        const p = toParams(m, u);
        const pos = positions(m, p);
        const out: number[] = [];
        for (const e of eqs) for (const x of residual(e, m, p, pos)) out.push(x);
        return out.length ? out : [0];
    };

interface Attempt {
    u: number[];
    p: Params;
}

/** các nghiệm khác nhau của hệ (đã loại nghiệm suy biến), nghiệm đẹp nhất đứng đầu */
function search(m: Model, eqs: Eq[], quick = false): Attempt[] {
    const f = resOf(m, eqs);
    if (!m.vars.length) return maxAbs(f([])) < TOL ? [{ u: [], p: { ...m.fixed } }] : [];
    const rand = rng(20240607 + m.vars.length * 131 + eqs.length);
    const found: Attempt[] = [];
    const starts = quick ? 6 : 12;
    const limit = quick ? 18 : 60;
    let same = 0;
    // chóp: chân đường cao rơi ngoài đáy (tâm bàng tiếp chẳng hạn) thì tìm tiếp xem có nghiệm nằm trong không
    let inside = !planar(m) || m.key === 'prism';
    for (let i = 0; i < limit; i++) {
        // đủ số lần thử, hoặc nhiều lần liên tiếp chỉ gặp lại nghiệm cũ
        if (found.length && (i >= starts || same >= 5) && (inside || i >= 3 * starts)) break;
        const u0 = m.vars.map((v) => (v.kind === 'len' ? rand() * 1.8 - 0.9 : v.kind === 'deg' ? rand() * 2.4 - 1.2 : v.kind === 'pos' ? rand() * 2.4 - 0.7 : v.kind === 'unit' ? rand() * 3 - 1.5 : rand()));
        const r = minimize(f, u0);
        if (r.err > TOL) continue;
        const p = toParams(m, r.u);
        if (!valid(m, p)) continue;
        if (found.some((a) => a.u.every((x, k) => Math.abs(x - r.u[k]) < 1e-5))) {
            same++;
            continue;
        }
        same = 0;
        found.push({ u: r.u, p });
        inside ||= outside(footAt(m, p), basePts(p)) === 0;
        if (found.length > 10) break;
    }
    return found.map((a) => ({ a, k: untidy(m, a.p) })).sort((x, y) => x.k - y.k).map((x) => x.a);
}

export interface Fallback {
    /** phương trình minh họa cho dữ kiện đề không cho */
    eqs: Eq[];
    note: string;
    /** nhóm: chỉ dùng một giá trị trong mỗi nhóm */
    group: string;
    /** giá trị khác, để xem đáp số có phụ thuộc vào dữ kiện đề chưa cho không */
    alt?: Eq[];
}

export interface Solution {
    params: Params;
    pos: Pos;
    /** dữ kiện minh họa đã phải thêm */
    used: Fallback[];
    /** hình đã được xác định hoàn toàn */
    full: boolean;
}

/** Giải hệ; nếu thiếu dữ kiện thì thêm lần lượt các giá trị minh họa cho tới khi hình được xác định. null: vô nghiệm. */
export function solve(m: Model, eqs: Eq[], fallbacks: Fallback[]): Solution | null {
    const n = m.vars.length;
    let sys = [...eqs];
    let sols = search(m, sys);
    if (!sols.length) return null;
    const used: Fallback[] = [];
    let rank = n ? rankOf(jacobian(resOf(m, sys), sols[0].u)) : 0;
    for (const fb of fallbacks) {
        if (rank >= n) break;
        if (used.some((x) => x.group === fb.group)) continue;
        const next = [...sys, ...fb.eqs];
        // giá trị minh họa có thêm thông tin và không mâu thuẫn với đề?
        if (rankOf(jacobian(resOf(m, next), sols[0].u)) <= rank) continue;
        const s = search(m, next, true);
        if (!s.length) continue;
        const r = rankOf(jacobian(resOf(m, next), s[0].u));
        if (r <= rank) continue;
        sys = next;
        sols = s;
        rank = r;
        used.push(fb);
    }
    return { params: sols[0].p, pos: positions(m, sols[0].p), used, full: rank >= n };
}

/** Hệ vô nghiệm: tìm (các) dữ kiện mâu thuẫn. Trả về chỉ số các nhóm phương trình bị loại. */
export function conflicts(m: Model, groups: Eq[][]): number[] {
    // bỏ đúng một nhóm mà hệ giải được: ưu tiên nhóm đọc sau
    for (let i = groups.length - 1; i >= 0; i--) {
        if (!groups[i].length) continue;
        if (search(m, groups.filter((_, k) => k !== i).flat(), true).length) return [i];
    }
    const bad: number[] = [];
    let sys: Eq[] = [];
    groups.forEach((g, i) => {
        if (!g.length) return;
        if (search(m, [...sys, ...g], true).length) sys = [...sys, ...g];
        else bad.push(i);
    });
    return bad;
}

/** sai số lớn nhất của các phương trình trên hình đã giải */
export function errorOf(m: Model, eqs: Eq[], p: Params): number {
    const pos = positions(m, p);
    return maxAbs(eqs.flatMap((e) => residual(e, m, p, pos)));
}
