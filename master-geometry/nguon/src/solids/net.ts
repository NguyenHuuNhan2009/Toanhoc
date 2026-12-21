// Khai triển khối đa diện thành hình phẳng (và gấp lại) bằng QUAN HỆ HÌNH HỌC thật:
// cây khung của đồ thị kề mặt; mỗi mặt con quay quanh cạnh bản lề chung với mặt cha
// một góc bằng góc ngoài của nhị diện (π − góc nhị diện), nhân với độ khai triển s ∈ [0, 1].

import { faceNormal } from '../geometry-core/polyhedron';
import type { PolyhedronData, RoundData } from '../geometry-core/types';
import { add, cross, dot, norm, planeBasis, signedAngle, sub, centroid, type V3 } from '../geometry-core/vec3';

type M34 = [number, number, number, number, number, number, number, number, number, number, number, number];
const I: M34 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function apply(m: M34, p: V3): V3 {
    return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
}
function mul(a: M34, b: M34): M34 {
    const r = new Array(12).fill(0) as M34;
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j];
        r[i * 4 + 3] = a[i * 4] * b[3] + a[i * 4 + 1] * b[7] + a[i * 4 + 2] * b[11] + a[i * 4 + 3];
    }
    return r;
}
/** Quay quanh trục qua điểm o, phương k (đơn vị), góc t */
function rot(o: V3, k: V3, t: number): M34 {
    const c = Math.cos(t),
        s = Math.sin(t),
        v = 1 - c;
    const [x, y, z] = k;
    const R = [c + x * x * v, x * y * v - z * s, x * z * v + y * s, y * x * v + z * s, c + y * y * v, y * z * v - x * s, z * x * v - y * s, z * y * v + x * s, c + z * z * v];
    const t0 = o[0] - (R[0] * o[0] + R[1] * o[1] + R[2] * o[2]);
    const t1 = o[1] - (R[3] * o[0] + R[4] * o[1] + R[5] * o[2]);
    const t2 = o[2] - (R[6] * o[0] + R[7] * o[1] + R[8] * o[2]);
    return [R[0], R[1], R[2], t0, R[3], R[4], R[5], t1, R[6], R[7], R[8], t2];
}

export interface NetPlan {
    root: number;
    order: number[];
    parent: number[];
    hinge: ([number, number] | null)[];
    angle: number[];
    poly: PolyhedronData;
}

export function planNet(P: PolyhedronData, root?: number): NetPlan {
    const F = P.faces.length;
    let r = root ?? P.bases?.[0] ?? 0;
    if (root === undefined && !P.bases?.length) {
        // mặt lớn nhất làm gốc
        let best = 0;
        P.faces.forEach((f, i) => {
            if (f.length > P.faces[best].length) best = i;
        });
        r = best;
    }
    const edgeMap = new Map<string, number[]>();
    P.faces.forEach((f, fi) =>
        f.forEach((a, i) => {
            const b = f[(i + 1) % f.length];
            const key = a < b ? `${a}-${b}` : `${b}-${a}`;
            edgeMap.set(key, [...(edgeMap.get(key) ?? []), fi]);
        })
    );
    const parent = new Array(F).fill(-1);
    const hinge: ([number, number] | null)[] = new Array(F).fill(null);
    const angle = new Array(F).fill(0);
    const seen = new Set([r]);
    const order = [r];
    const queue = [r];
    const normals = P.faces.map((_, i) => faceNormal(P, i));
    while (queue.length) {
        const fi = queue.shift()!;
        const f = P.faces[fi];
        for (let i = 0; i < f.length; i++) {
            const a = f[i],
                b = f[(i + 1) % f.length];
            const key = a < b ? `${a}-${b}` : `${b}-${a}`;
            for (const g of edgeMap.get(key) ?? []) {
                if (seen.has(g)) continue;
                seen.add(g);
                parent[g] = fi;
                hinge[g] = [a, b];
                const k = norm(sub(P.pts[b], P.pts[a]));
                angle[g] = signedAngle(normals[g], normals[fi], k);
                order.push(g);
                queue.push(g);
            }
        }
    }
    return { root: r, order, parent, hinge, angle, poly: P };
}

/** Vị trí các mặt khi khai triển một phần s ∈ [0, 1] (0: khối gấp kín, 1: hình phẳng). */
export function netAt(plan: NetPlan, s: number): V3[][] {
    const P = plan.poly;
    const M: M34[] = new Array(P.faces.length).fill(I);
    for (const fi of plan.order) {
        const par = plan.parent[fi];
        if (par < 0) continue;
        const [a, b] = plan.hinge[fi]!;
        const o = P.pts[a];
        const k = norm(sub(P.pts[b], o));
        M[fi] = mul(M[par], rot(o, k, s * plan.angle[fi]));
    }
    return P.faces.map((f, fi) => f.map((i) => apply(M[fi], P.pts[i])));
}

/** Hình khai triển phẳng 2D (trong cơ sở của mặt gốc) + kiểm tra chồng lấn. */
export function flatNet(plan: NetPlan): { polys: [number, number][][]; overlap: boolean } {
    const faces = netAt(plan, 1);
    const rootPts = faces[plan.root];
    const n = faceNormal(plan.poly, plan.root);
    const [e1, e2] = planeBasis(n);
    const o = centroid(rootPts);
    const polys = faces.map((f) => f.map((p) => [dot(sub(p, o), e1), dot(sub(p, o), e2)] as [number, number]));
    return { polys, overlap: hasOverlap(polys) };
}

function hasOverlap(polys: [number, number][][]): boolean {
    // co nhỏ từng đa giác về tâm rồi kiểm tra trục phân tách (đa giác lồi)
    const shrink = polys.map((pl) => {
        const cx = pl.reduce((s, p) => s + p[0], 0) / pl.length,
            cy = pl.reduce((s, p) => s + p[1], 0) / pl.length;
        return pl.map(([x, y]) => [cx + (x - cx) * 0.98, cy + (y - cy) * 0.98] as [number, number]);
    });
    const sep = (a: [number, number][], b: [number, number][]) => {
        for (const poly of [a, b])
            for (let i = 0; i < poly.length; i++) {
                const p = poly[i],
                    q = poly[(i + 1) % poly.length];
                const nx = q[1] - p[1],
                    ny = p[0] - q[0];
                let amin = Infinity,
                    amax = -Infinity,
                    bmin = Infinity,
                    bmax = -Infinity;
                for (const v of a) {
                    const d = v[0] * nx + v[1] * ny;
                    amin = Math.min(amin, d);
                    amax = Math.max(amax, d);
                }
                for (const v of b) {
                    const d = v[0] * nx + v[1] * ny;
                    bmin = Math.min(bmin, d);
                    bmax = Math.max(bmax, d);
                }
                if (amax <= bmin || bmax <= amin) return true;
            }
        return false;
    };
    for (let i = 0; i < shrink.length; i++) for (let j = i + 1; j < shrink.length; j++) if (!sep(shrink[i], shrink[j])) return true;
    return false;
}

/** Khai triển mặt xung quanh của trụ / nón / nón cụt (2D, số đo chính xác). */
export function roundNet(R: RoundData): { kind: string; text: string; parts: { type: 'rect' | 'circle' | 'sector' | 'annulus'; [k: string]: number | string }[] } | null {
    const { r0, r1, h } = R;
    if (R.shape === 'cylinder') {
        return {
            kind: 'cylinder',
            text: `Mặt xung quanh trải ra là hình chữ nhật ${(2 * Math.PI * r0).toFixed(3)} × ${h} (chiều dài = chu vi đáy 2πr), cộng hai hình tròn bán kính ${r0}`,
            parts: [
                { type: 'rect', w: 2 * Math.PI * r0, h },
                { type: 'circle', r: r0, at: 'top' },
                { type: 'circle', r: r0, at: 'bottom' }
            ]
        };
    }
    if (R.shape === 'cone') {
        const l = Math.hypot(r0, h);
        const ang = (360 * r0) / l;
        return {
            kind: 'cone',
            text: `Mặt xung quanh trải ra là hình quạt bán kính l = ${l.toFixed(3)}, góc ở tâm ${ang.toFixed(2)}° (= 360°·r/l), cộng hình tròn đáy bán kính ${r0}`,
            parts: [
                { type: 'sector', r: l, angle: ang },
                { type: 'circle', r: r0, at: 'below' }
            ]
        };
    }
    if (R.shape === 'frustum') {
        const l = Math.hypot(r0 - r1, h);
        const L = (l * r0) / (r0 - r1);
        const ang = (360 * r0) / L;
        return {
            kind: 'frustum',
            text: `Mặt xung quanh trải ra là hình quạt khuyên: bán kính ngoài ${L.toFixed(3)}, bán kính trong ${(L - l).toFixed(3)}, góc ${ang.toFixed(2)}°`,
            parts: [{ type: 'annulus', R: L, r: L - l, angle: ang }]
        };
    }
    return null;
}

export { add, cross };
