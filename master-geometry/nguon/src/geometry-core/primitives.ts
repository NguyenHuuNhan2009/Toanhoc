// Các phép toán hình học cơ bản trên đường thẳng, mặt phẳng, đường tròn, mặt cầu.
// Mọi hàm trả về giá trị hoặc { err } khi trường hợp suy biến (không có kết quả duy nhất).

import { tolerance } from './tolerance';
import type { LineVal, PlaneVal } from './types';
import {
    add,
    addScaled,
    cross,
    dist,
    dot,
    len,
    len2,
    lerp,
    norm,
    planeBasis,
    scale,
    sub,
    type V3
} from './vec3';

export type Result<T> = T | { err: string };
export const isErr = <T>(r: Result<T>): r is { err: string } => typeof r === 'object' && r !== null && 'err' in (r as object);

/** Thang đo độ dài dùng cho sai số tương đối. */
export function scaleOf(...pts: V3[]): number {
    let m = 1;
    for (const p of pts) m = Math.max(m, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
    return m;
}

const tiny = (x: number, s = 1) => Math.abs(x) <= tolerance.eps * s;

// ------------------------------------------------------------------ đường thẳng

export function makeLine(a: V3, b: V3, kind: LineVal['kind']): Result<LineVal> {
    const d = sub(b, a);
    if (len(d) <= tolerance.eps * scaleOf(a, b)) return { err: 'Hai điểm trùng nhau: không xác định được đường thẳng duy nhất' };
    return { k: 'line', kind, p: a, d, a, b };
}

export function lineThrough(p: V3, d: V3, kind: LineVal['kind'] = 'line'): Result<LineVal> {
    if (len(d) <= 1e-14) return { err: 'Vectơ chỉ phương bằng 0' };
    return { k: 'line', kind, p, d, a: p, b: add(p, d) };
}

/** Tham số t của hình chiếu p lên đường thẳng p0 + t·d */
export const paramOnLine = (p: V3, l: { p: V3; d: V3 }): number => dot(sub(p, l.p), l.d) / len2(l.d);

export const pointOnLine = (l: { p: V3; d: V3 }, t: number): V3 => addScaled(l.p, l.d, t);

export function projectPointLine(p: V3, l: { p: V3; d: V3 }): V3 {
    return pointOnLine(l, paramOnLine(p, l));
}

export function distPointLine(p: V3, l: { p: V3; d: V3 }): number {
    return len(cross(sub(p, l.p), l.d)) / len(l.d);
}

/** Kẹp tham số theo loại đường: đoạn [0,1], tia [0,∞) */
export function clampParam(t: number, kind: LineVal['kind']): number {
    if (kind === 'segment') return Math.min(1, Math.max(0, t));
    if (kind === 'ray') return Math.max(0, t);
    return t;
}

export function lineContainsParam(t: number, kind: LineVal['kind'], eps = 1e-9): boolean {
    if (kind === 'segment') return t >= -eps && t <= 1 + eps;
    if (kind === 'ray') return t >= -eps;
    return true;
}

export type LineLineRel = { rel: 'coincide' } | { rel: 'parallel'; dist: number } | { rel: 'intersect'; p: V3; t: number; s: number } | { rel: 'skew'; dist: number; pa: V3; pb: V3 };

/** Vị trí tương đối hai đường thẳng (vô hạn). */
export function lineLine(l1: { p: V3; d: V3 }, l2: { p: V3; d: V3 }): LineLineRel {
    const s = scaleOf(l1.p, l2.p, add(l1.p, l1.d), add(l2.p, l2.d));
    const u = norm(l1.d),
        v = norm(l2.d);
    const n = cross(u, v);
    const w = sub(l2.p, l1.p);
    if (len(n) <= tolerance.eps) {
        const dd = len(cross(w, u));
        if (dd <= tolerance.eps * s) return { rel: 'coincide' };
        return { rel: 'parallel', dist: dd };
    }
    const dSkew = Math.abs(dot(w, n)) / len(n);
    // tham số điểm gần nhất
    const a = dot(l1.d, l1.d),
        b = dot(l1.d, l2.d),
        c = dot(l2.d, l2.d),
        d = dot(l1.d, w),
        e = dot(l2.d, w);
    const den = a * c - b * b;
    const t = (d * c - b * e) / den;
    const sp = (b * d - a * e) / den;
    const pa = pointOnLine(l1, t),
        pb = pointOnLine(l2, sp);
    if (dSkew <= tolerance.eps * s) return { rel: 'intersect', p: lerp(pa, pb, 0.5), t, s: sp };
    return { rel: 'skew', dist: dSkew, pa, pb };
}

// ------------------------------------------------------------------ mặt phẳng

export function makePlane(n: V3, c: number, o: V3, pts?: V3[]): PlaneVal {
    const l = len(n);
    const nn = scale(n, 1 / l);
    const [e1, e2] = planeBasis(nn);
    return { k: 'plane', n: nn, c: c / l, o, e1, e2, pts };
}

export function planeFromPointNormal(p: V3, n: V3, pts?: V3[]): Result<PlaneVal> {
    if (len(n) <= 1e-14) return { err: 'Pháp tuyến bằng 0' };
    return makePlane(n, dot(n, p), p, pts);
}

export function plane3(a: V3, b: V3, c: V3): Result<PlaneVal> {
    const n = cross(sub(b, a), sub(c, a));
    const s = scaleOf(a, b, c);
    if (len(n) <= tolerance.eps * s * s) return { err: 'Ba điểm thẳng hàng (hoặc trùng nhau): không xác định một mặt phẳng duy nhất' };
    return makePlane(n, dot(n, a), lerp(a, lerp(b, c, 0.5), 2 / 3), [a, b, c]);
}

export const signedDistPlane = (p: V3, P: PlaneVal): number => dot(P.n, p) - P.c;

export const projectPointPlane = (p: V3, P: PlaneVal): V3 => addScaled(p, P.n, -signedDistPlane(p, P));

export const reflectPointPlane = (p: V3, P: PlaneVal): V3 => addScaled(p, P.n, -2 * signedDistPlane(p, P));

export const reflectPointLine = (p: V3, l: { p: V3; d: V3 }): V3 => {
    const h = projectPointLine(p, l);
    return sub(scale(h, 2), p);
};

export type LinePlaneRel = { rel: 'inside' } | { rel: 'parallel'; dist: number } | { rel: 'intersect'; p: V3; t: number };

export function linePlane(l: { p: V3; d: V3 }, P: PlaneVal): LinePlaneRel {
    const s = scaleOf(l.p, P.o);
    const dn = dot(norm(l.d), P.n);
    const d0 = signedDistPlane(l.p, P);
    if (Math.abs(dn) <= tolerance.eps) {
        if (Math.abs(d0) <= tolerance.eps * s) return { rel: 'inside' };
        return { rel: 'parallel', dist: Math.abs(d0) };
    }
    const t = -d0 / dot(l.d, P.n);
    return { rel: 'intersect', p: pointOnLine(l, t), t };
}

export type PlanePlaneRel = { rel: 'coincide' } | { rel: 'parallel'; dist: number } | { rel: 'intersect'; p: V3; d: V3 };

export function planePlane(P: PlaneVal, Q: PlaneVal): PlanePlaneRel {
    const d = cross(P.n, Q.n);
    if (len(d) <= tolerance.eps) {
        // song song: cùng hướng hay ngược hướng
        const sgn = dot(P.n, Q.n) > 0 ? 1 : -1;
        const gap = Math.abs(P.c - sgn * Q.c);
        if (gap <= tolerance.eps * scaleOf(P.o, Q.o)) return { rel: 'coincide' };
        return { rel: 'parallel', dist: gap };
    }
    // điểm trên giao tuyến: p = (c1 (n2×d) + c2 (d×n1)) / |d|²
    const p = scale(add(scale(cross(Q.n, d), P.c), scale(cross(d, P.n), Q.c)), 1 / len2(d));
    return { rel: 'intersect', p, d: norm(d) };
}

export function intersect3Planes(P: PlaneVal, Q: PlaneVal, R: PlaneVal): Result<V3> {
    const det = dot(P.n, cross(Q.n, R.n));
    if (Math.abs(det) <= tolerance.eps) return { err: 'Ba mặt phẳng không cắt nhau tại một điểm duy nhất' };
    const p = add(add(scale(cross(Q.n, R.n), P.c), scale(cross(R.n, P.n), Q.c)), scale(cross(P.n, Q.n), R.c));
    return scale(p, 1 / det);
}

// ------------------------------------------------------------------ tam giác

export function triCircumcenter(a: V3, b: V3, c: V3): Result<V3> {
    const ab = sub(b, a),
        ac = sub(c, a);
    const n = cross(ab, ac);
    const n2 = len2(n);
    if (n2 <= 1e-20 * Math.pow(scaleOf(a, b, c), 4)) return { err: 'Ba điểm thẳng hàng: không có đường tròn ngoại tiếp' };
    const t = add(scale(cross(n, ab), len2(ac)), scale(cross(ac, n), len2(ab)));
    return add(a, scale(t, 1 / (2 * n2)));
}

export function triIncenter(a: V3, b: V3, c: V3): Result<V3> {
    const la = dist(b, c),
        lb = dist(a, c),
        lc = dist(a, b);
    const s = la + lb + lc;
    if (len(cross(sub(b, a), sub(c, a))) <= 1e-12 * scaleOf(a, b, c) ** 2) return { err: 'Ba điểm thẳng hàng: không có đường tròn nội tiếp' };
    return scale(add(add(scale(a, la), scale(b, lb)), scale(c, lc)), 1 / s);
}

export function triOrthocenter(a: V3, b: V3, c: V3): Result<V3> {
    const o = triCircumcenter(a, b, c);
    if (isErr(o)) return o;
    // H = A + B + C − 2O
    return sub(add(add(a, b), c), scale(o, 2));
}

export function triInradius(a: V3, b: V3, c: V3): number {
    const la = dist(b, c),
        lb = dist(a, c),
        lc = dist(a, b);
    const area = len(cross(sub(b, a), sub(c, a))) / 2;
    return (2 * area) / (la + lb + lc);
}

// ------------------------------------------------------------------ đa giác phẳng

/** Pháp tuyến Newell (độ lớn = 2 × diện tích với đa giác phẳng). */
export function newell(pts: V3[]): V3 {
    const n: V3 = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i],
            q = pts[(i + 1) % pts.length];
        n[0] += (p[1] - q[1]) * (p[2] + q[2]);
        n[1] += (p[2] - q[2]) * (p[0] + q[0]);
        n[2] += (p[0] - q[0]) * (p[1] + q[1]);
    }
    return n;
}

export const polygonArea = (pts: V3[]): number => len(newell(pts)) / 2;

export function isPlanar(pts: V3[]): boolean {
    if (pts.length <= 3) return true;
    const n = norm(newell(pts));
    const c = dot(n, pts[0]);
    const s = scaleOf(...pts);
    return pts.every((p) => Math.abs(dot(n, p) - c) <= tolerance.eps * s * 10);
}

/** Điểm p (đã nằm trên mặt phẳng đa giác lồi) có nằm trong đa giác không. */
export function pointInConvexPolygon(p: V3, pts: V3[], n: V3, eps = 1e-9): boolean {
    let sign = 0;
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
            b = pts[(i + 1) % pts.length];
        const s = dot(cross(sub(b, a), sub(p, a)), n);
        if (Math.abs(s) <= eps) continue;
        const sg = s > 0 ? 1 : -1;
        if (sign === 0) sign = sg;
        else if (sg !== sign) return false;
    }
    return true;
}

/** Điểm gần nhất trên đoạn ab. */
export function closestOnSegment(p: V3, a: V3, b: V3): V3 {
    const d = sub(b, a);
    const l2 = len2(d);
    if (l2 === 0) return a;
    const t = Math.min(1, Math.max(0, dot(sub(p, a), d) / l2));
    return addScaled(a, d, t);
}

/** Điểm gần nhất trên đa giác lồi phẳng (kể cả miền trong). */
export function closestOnConvexPolygon(p: V3, pts: V3[]): V3 {
    const n = norm(newell(pts));
    const h = addScaled(p, n, -dot(n, sub(p, pts[0])));
    if (pointInConvexPolygon(h, pts, n)) return h;
    let best = pts[0],
        bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
        const q = closestOnSegment(p, pts[i], pts[(i + 1) % pts.length]);
        const d = dist(p, q);
        if (d < bd) {
            bd = d;
            best = q;
        }
    }
    return best;
}

// ------------------------------------------------------------------ đường tròn & mặt cầu

export function circleThrough3(a: V3, b: V3, c: V3): Result<{ c: V3; n: V3; r: number }> {
    const o = triCircumcenter(a, b, c);
    if (isErr(o)) return o;
    return { c: o, n: norm(cross(sub(b, a), sub(c, a))), r: dist(o, a) };
}

/** Mặt cầu qua 4 điểm không đồng phẳng. */
export function sphereThrough4(a: V3, b: V3, c: V3, d: V3): Result<{ c: V3; r: number }> {
    // 2(B−A)·X = |B|²−|A|², …
    const r1 = sub(b, a),
        r2 = sub(c, a),
        r3 = sub(d, a);
    const det = dot(r1, cross(r2, r3));
    if (Math.abs(det) <= 1e-12 * scaleOf(a, b, c, d) ** 3) return { err: 'Bốn điểm đồng phẳng: không có mặt cầu ngoại tiếp duy nhất' };
    const k1 = (len2(b) - len2(a)) / 2,
        k2 = (len2(c) - len2(a)) / 2,
        k3 = (len2(d) - len2(a)) / 2;
    const x = scale(add(add(scale(cross(r2, r3), k1), scale(cross(r3, r1), k2)), scale(cross(r1, r2), k3)), 1 / det);
    return { c: x, r: dist(x, a) };
}

/** mặt cầu qua mọi điểm (n ≥ 4): lấy bốn điểm không đồng phẳng rồi kiểm tra các điểm còn lại */
export function sphereThrough(pts: V3[]): Result<{ c: V3; r: number }> {
    if (pts.length < 4) return { err: 'Cần ít nhất 4 điểm' };
    const [a, b] = pts;
    // hai điểm còn lại cho thể tích lớn nhất: ổn định nhất về số
    let best: [number, number] | null = null,
        top = 0;
    for (let i = 2; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++) {
            const v = Math.abs(dot(sub(b, a), cross(sub(pts[i], a), sub(pts[j], a))));
            if (v > top) [top, best] = [v, [i, j]];
        }
    if (!best) return { err: 'Các điểm đồng phẳng: không có mặt cầu ngoại tiếp duy nhất' };
    const s = sphereThrough4(a, b, pts[best[0]], pts[best[1]]);
    if ('err' in s) return s;
    if (pts.some((p) => Math.abs(dist(p, s.c) - s.r) > 1e-7 * Math.max(1, scaleOf(p, s.c)))) return { err: 'Các đỉnh không cùng nằm trên một mặt cầu: khối không có mặt cầu ngoại tiếp' };
    return s;
}

export function lineSphere(l: { p: V3; d: V3 }, c: V3, r: number): V3[] {
    const f = sub(l.p, c);
    const A = len2(l.d),
        B = 2 * dot(f, l.d),
        C = len2(f) - r * r;
    const disc = B * B - 4 * A * C;
    const s = scaleOf(c, l.p) * r;
    if (disc < -tolerance.eps * s) return [];
    if (Math.abs(disc) <= tolerance.eps * s) return [pointOnLine(l, -B / (2 * A))];
    const q = Math.sqrt(disc);
    return [pointOnLine(l, (-B - q) / (2 * A)), pointOnLine(l, (-B + q) / (2 * A))];
}

export function planeSphere(P: PlaneVal, c: V3, r: number): Result<{ c: V3; n: V3; r: number }> {
    const d = signedDistPlane(c, P);
    if (Math.abs(d) > r + tolerance.eps * r) return { err: 'Mặt phẳng không cắt mặt cầu' };
    const rr = Math.sqrt(Math.max(0, r * r - d * d));
    return { c: addScaled(c, P.n, -d), n: P.n, r: rr };
}

/** Điểm trên đường tròn (tâm c, pháp tuyến n, bán kính r) theo góc θ. */
export function circlePoint(c: V3, n: V3, r: number, theta: number): V3 {
    const [e1, e2] = planeBasis(n);
    return add(c, add(scale(e1, r * Math.cos(theta)), scale(e2, r * Math.sin(theta))));
}

export function circleAngleOf(p: V3, c: V3, n: V3): number {
    const [e1, e2] = planeBasis(n);
    const v = sub(p, c);
    return Math.atan2(dot(v, e2), dot(v, e1));
}

export const isTiny = tiny;
