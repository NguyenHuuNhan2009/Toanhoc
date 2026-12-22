// Đa diện: thể tích, diện tích, cạnh, định hướng mặt, bao lồi, thiết diện và cắt khối bởi mặt phẳng.

import { tolerance } from './tolerance';
import { closestOnConvexPolygon, newell, polygonArea, scaleOf, signedDistPlane } from './primitives';
import type { PlaneVal, PolyhedronData } from './types';
import { add, centroid, cross, dist, dot, len, lerp, norm, planeBasis, scale, sub, type V3 } from './vec3';

/** Thể tích có dấu theo định lý Gauss (mặt định hướng ra ngoài → dương). */
export function signedVolume(P: PolyhedronData): number {
    let v = 0;
    const o = P.pts[0] ?? [0, 0, 0];
    for (const f of P.faces) {
        const a = sub(P.pts[f[0]], o);
        for (let i = 1; i + 1 < f.length; i++) {
            const b = sub(P.pts[f[i]], o),
                c = sub(P.pts[f[i + 1]], o);
            v += dot(a, cross(b, c));
        }
    }
    return v / 6;
}

export const volume = (P: PolyhedronData): number => Math.abs(signedVolume(P));

export const faceArea = (P: PolyhedronData, i: number): number => polygonArea(P.faces[i].map((k) => P.pts[k]));

export const surfaceArea = (P: PolyhedronData): number => P.faces.reduce((s, _f, i) => s + faceArea(P, i), 0);

export function lateralArea(P: PolyhedronData): number {
    const bases = new Set(P.bases ?? []);
    return P.faces.reduce((s, _f, i) => s + (bases.has(i) ? 0 : faceArea(P, i)), 0);
}

/** mặt cầu tiếp xúc với mọi mặt của khối đa diện lồi: giải n_i·x + r = c_i với bốn mặt rồi kiểm tra các mặt còn lại */
export function inscribedSphere(P: PolyhedronData): { c: V3; r: number } | { err: string } {
    const G = centroid(P.pts);
    const F = P.faces.map((f) => {
        const q = f.map((i) => P.pts[i]);
        let n = norm(newell(q));
        const c = centroid(q);
        if (dot(n, sub(c, G)) < 0) n = scale(n, -1);
        return { n, c: dot(n, c) };
    });
    const size = Math.max(...P.pts.map((p) => len(sub(p, G))));
    for (let i = 0; i < F.length; i++)
        for (let j = i + 1; j < F.length; j++)
            for (let k = j + 1; k < F.length; k++)
                for (let l = k + 1; l < F.length; l++) {
                    // trừ mặt i: (n_m − n_i)·x = c_m − c_i
                    const [a, b, c] = [F[j], F[k], F[l]].map((m) => sub(m.n, F[i].n));
                    const [u, v, w] = [F[j], F[k], F[l]].map((m) => m.c - F[i].c);
                    const det = dot(a, cross(b, c));
                    if (Math.abs(det) < 1e-9) continue;
                    const x = scale(add(add(scale(cross(b, c), u), scale(cross(c, a), v)), scale(cross(a, b), w)), 1 / det);
                    const r = F[i].c - dot(F[i].n, x);
                    if (F.every((m) => Math.abs(m.c - dot(m.n, x) - r) < 1e-7 * size) && r > 0) return { c: x, r };
                    return { err: 'Khối không có mặt cầu tiếp xúc với tất cả các mặt' };
                }
    return { err: 'Khối không có mặt cầu nội tiếp' };
}

export function edges(P: PolyhedronData): [number, number][] {
    const seen = new Set<string>();
    const out: [number, number][] = [];
    for (const f of P.faces) {
        for (let i = 0; i < f.length; i++) {
            const a = f[i],
                b = f[(i + 1) % f.length];
            const key = a < b ? `${a}-${b}` : `${b}-${a}`;
            if (!seen.has(key)) {
                seen.add(key);
                out.push(a < b ? [a, b] : [b, a]);
            }
        }
    }
    return out;
}

/** Bản đồ cạnh → các mặt kề. */
export function edgeFaces(P: PolyhedronData): Map<string, number[]> {
    const m = new Map<string, number[]>();
    P.faces.forEach((f, fi) => {
        for (let i = 0; i < f.length; i++) {
            const a = f[i],
                b = f[(i + 1) % f.length];
            const key = a < b ? `${a}-${b}` : `${b}-${a}`;
            const arr = m.get(key);
            if (arr) arr.push(fi);
            else m.set(key, [fi]);
        }
    });
    return m;
}

export function faceNormal(P: PolyhedronData, i: number): V3 {
    return norm(newell(P.faces[i].map((k) => P.pts[k])));
}

/** Định hướng lại các mặt để pháp tuyến hướng ra ngoài (dùng cho khối lồi). */
export function orientOutward(P: PolyhedronData): PolyhedronData {
    const c = centroid(P.pts);
    const faces = P.faces.map((f) => {
        const pts = f.map((k) => P.pts[k]);
        const n = newell(pts);
        const fc = centroid(pts);
        return dot(n, sub(fc, c)) < 0 ? [...f].reverse() : f;
    });
    return { ...P, faces };
}

export function isConvex(P: PolyhedronData): boolean {
    const s = scaleOf(...P.pts);
    for (let i = 0; i < P.faces.length; i++) {
        const n = faceNormal(P, i);
        const c = dot(n, P.pts[P.faces[i][0]]);
        for (const p of P.pts) if (dot(n, p) - c > tolerance.eps * s * 100 + 1e-9 * s) return false;
    }
    return true;
}

/** Điểm nằm trong / trên / ngoài khối lồi. */
export function pointInConvex(P: PolyhedronData, p: V3): 'inside' | 'boundary' | 'outside' {
    const s = scaleOf(...P.pts, p);
    let onB = false;
    for (let i = 0; i < P.faces.length; i++) {
        const n = faceNormal(P, i);
        const d = dot(n, p) - dot(n, P.pts[P.faces[i][0]]);
        if (d > tolerance.eps * s) return 'outside';
        if (d >= -tolerance.eps * s) onB = true;
    }
    return onB ? 'boundary' : 'inside';
}

export function distPointConvex(P: PolyhedronData, p: V3): { d: number; q: V3; where: 'inside' | 'boundary' | 'outside' } {
    const where = pointInConvex(P, p);
    if (where !== 'outside') return { d: 0, q: p, where };
    let best: V3 = P.pts[0],
        bd = Infinity;
    for (const f of P.faces) {
        const q = closestOnConvexPolygon(
            p,
            f.map((k) => P.pts[k])
        );
        const d = dist(p, q);
        if (d < bd) {
            bd = d;
            best = q;
        }
    }
    return { d: bd, q: best, where };
}

// ------------------------------------------------------------------ thiết diện

export interface SectionResult {
    pts: V3[];
    /** nguồn của từng đỉnh thiết diện: chỉ số đỉnh của khối, hoặc cạnh [i, j] */
    src: (number | [number, number])[];
    status: 'ok' | 'empty' | 'vertex' | 'edge' | 'face';
    message: string;
}

/**
 * Thiết diện của khối đa diện LỒI với mặt phẳng: tìm giao điểm của mặt phẳng với từng cạnh
 * (kể cả đỉnh nằm trên mặt phẳng), loại điểm trùng, rồi sắp theo góc quanh trọng tâm
 * trong cơ sở của mặt phẳng (đúng với đa giác lồi — thiết diện của khối lồi luôn lồi).
 */
export function sectionConvex(P: PolyhedronData, plane: PlaneVal): SectionResult {
    const s = scaleOf(...P.pts);
    const eps = Math.max(tolerance.eps, 1e-10) * s;
    const d = P.pts.map((p) => signedDistPlane(p, plane));
    const on = d.map((x) => Math.abs(x) <= eps);
    const pos = d.some((x, i) => !on[i] && x > 0);
    const negS = d.some((x, i) => !on[i] && x < 0);
    const pts: V3[] = [];
    const src: (number | [number, number])[] = [];
    const push = (p: V3, sr: number | [number, number]) => {
        if (pts.some((q) => dist(p, q) <= eps * 10)) return;
        pts.push(p);
        src.push(sr);
    };
    d.forEach((_x, i) => on[i] && push(P.pts[i], i));
    if (!(pos && negS)) {
        // mặt phẳng không cắt vào trong khối
        if (pts.length === 0) return { pts: [], src: [], status: 'empty', message: 'Mặt phẳng không cắt khối: không có thiết diện' };
        if (pts.length === 1) return { pts, src, status: 'vertex', message: 'Mặt phẳng chỉ đi qua một đỉnh của khối (tiếp xúc tại đỉnh): thiết diện suy biến thành một điểm' };
        if (pts.length === 2) return { pts, src, status: 'edge', message: 'Mặt phẳng chỉ chứa một cạnh của khối: thiết diện suy biến thành một đoạn thẳng' };
        const ordered = orderOnPlane(pts, src, plane);
        return { pts: ordered.pts, src: ordered.src, status: 'face', message: 'Mặt phẳng chứa một mặt của khối: thiết diện chính là mặt đó' };
    }
    for (const [i, j] of edges(P)) {
        if (on[i] || on[j]) continue;
        if ((d[i] > 0 && d[j] < 0) || (d[i] < 0 && d[j] > 0)) {
            const t = d[i] / (d[i] - d[j]);
            push(lerp(P.pts[i], P.pts[j], t), [i, j]);
        }
    }
    if (pts.length < 3) return { pts, src, status: 'edge', message: 'Thiết diện suy biến (ít hơn ba đỉnh)' };
    const ordered = orderOnPlane(pts, src, plane);
    return { pts: ordered.pts, src: ordered.src, status: 'ok', message: `Thiết diện là đa giác ${ordered.pts.length} đỉnh` };
}

export function orderOnPlane<T>(pts: V3[], tags: T[], plane: { n: V3 }): { pts: V3[]; src: T[] } {
    const c = centroid(pts);
    const [e1, e2] = planeBasis(plane.n);
    const idx = pts.map((_, i) => i);
    const ang = pts.map((p) => {
        const v = sub(p, c);
        return Math.atan2(dot(v, e2), dot(v, e1));
    });
    idx.sort((a, b) => ang[a] - ang[b]);
    return { pts: idx.map((i) => pts[i]), src: idx.map((i) => tags[i]) };
}

// ------------------------------------------------------------------ cắt khối

/** Cắt đa giác (Sutherland–Hodgman) giữ phần side·(n·x − c) ≥ 0. */
function clipPolygon(poly: V3[], plane: PlaneVal, side: 1 | -1, eps: number): V3[] {
    const out: V3[] = [];
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
            b = poly[(i + 1) % poly.length];
        const da = side * signedDistPlane(a, plane),
            db = side * signedDistPlane(b, plane);
        if (da >= -eps) out.push(a);
        if ((da > eps && db < -eps) || (da < -eps && db > eps)) out.push(lerp(a, b, da / (da - db)));
    }
    // bỏ điểm trùng liên tiếp
    return out.filter((p, i) => dist(p, out[(i + 1) % out.length]) > eps * 10);
}

/** Phần của khối lồi ở phía side của mặt phẳng — vẫn là khối lồi. null nếu rỗng. */
export function clipConvex(P: PolyhedronData, plane: PlaneVal, side: 1 | -1): PolyhedronData | null {
    const s = scaleOf(...P.pts);
    const eps = 1e-10 * s;
    const ds = P.pts.map((p) => side * signedDistPlane(p, plane));
    if (ds.every((x) => x >= -eps)) return P;
    if (ds.every((x) => x <= eps)) return null;
    const polys: V3[][] = [];
    for (const f of P.faces) {
        const c = clipPolygon(
            f.map((k) => P.pts[k]),
            plane,
            side,
            eps
        );
        if (c.length >= 3 && polygonArea(c) > eps * eps) polys.push(c);
    }
    const sec = sectionConvex(P, plane);
    if (sec.pts.length >= 3) {
        // mặt nắp: pháp tuyến ra ngoài phần giữ lại là −side·n
        let cap = sec.pts;
        const n = newell(cap);
        if (dot(n, plane.n) * side > 0) cap = [...cap].reverse();
        polys.push(cap);
    }
    return fromPolygons(polys, s);
}

/** Gộp các đa giác (tọa độ) thành đa diện có đỉnh dùng chung. */
export function fromPolygons(polys: V3[][], s = 1): PolyhedronData {
    const pts: V3[] = [];
    const eps = 1e-9 * s;
    const idx = (p: V3) => {
        for (let i = 0; i < pts.length; i++) if (dist(pts[i], p) <= eps) return i;
        pts.push(p);
        return pts.length - 1;
    };
    const faces = polys.map((poly) => {
        const f = poly.map(idx);
        return f.filter((k, i) => k !== f[(i + 1) % f.length]);
    });
    return { pts, faces: faces.filter((f) => f.length >= 3) };
}

/** Giao của hai khối lồi (cắt liên tiếp bởi các mặt của khối thứ hai). */
export function intersectConvex(A: PolyhedronData, B: PolyhedronData): PolyhedronData | null {
    let cur: PolyhedronData | null = A;
    for (let i = 0; i < B.faces.length && cur; i++) {
        const n = faceNormal(B, i);
        const p0 = B.pts[B.faces[i][0]];
        const plane: PlaneVal = { k: 'plane', n, c: dot(n, p0), o: p0, e1: [1, 0, 0], e2: [0, 1, 0] };
        cur = clipConvex(cur, plane, -1);
    }
    return cur;
}

// ------------------------------------------------------------------ bao lồi

/**
 * Bao lồi 3D (thuật toán tăng dần, O(n²)) — đủ cho vài trăm điểm.
 * Trả về đa diện với các mặt tam giác đồng phẳng đã được gộp thành đa giác.
 */
export function convexHull(input: V3[]): PolyhedronData | { err: string } {
    const s = scaleOf(...input);
    const eps = 1e-9 * s;
    // loại điểm trùng
    const pts: V3[] = [];
    for (const p of input) if (!pts.some((q) => dist(p, q) <= eps)) pts.push(p);
    if (pts.length < 4) return { err: 'Cần ít nhất 4 điểm phân biệt không đồng phẳng' };
    // tứ diện ban đầu
    const i0 = 0;
    let i1 = -1,
        i2 = -1,
        i3 = -1;
    for (let i = 1; i < pts.length; i++)
        if (dist(pts[i], pts[i0]) > eps) {
            i1 = i;
            break;
        }
    if (i1 < 0) return { err: 'Các điểm trùng nhau' };
    for (let i = 1; i < pts.length; i++)
        if (len(cross(sub(pts[i1], pts[i0]), sub(pts[i], pts[i0]))) > eps * s) {
            i2 = i;
            break;
        }
    if (i2 < 0) return { err: 'Các điểm thẳng hàng: không tạo thành khối' };
    const n0 = cross(sub(pts[i1], pts[i0]), sub(pts[i2], pts[i0]));
    for (let i = 1; i < pts.length; i++)
        if (Math.abs(dot(n0, sub(pts[i], pts[i0]))) > eps * s * s) {
            i3 = i;
            break;
        }
    if (i3 < 0) return { err: 'Các điểm đồng phẳng: không tạo thành khối' };

    type F = [number, number, number];
    let faces: F[] = [
        [i0, i1, i2],
        [i0, i2, i3],
        [i0, i3, i1],
        [i1, i3, i2]
    ];
    const inner = centroid([pts[i0], pts[i1], pts[i2], pts[i3]]);
    const fix = (f: F): F => {
        const n = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]));
        return dot(n, sub(pts[f[0]], inner)) < 0 ? [f[0], f[2], f[1]] : f;
    };
    faces = faces.map(fix);
    const visible = (f: F, p: V3) => {
        const n = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]));
        return dot(n, sub(p, pts[f[0]])) > eps * len(n);
    };
    for (let i = 0; i < pts.length; i++) {
        if (i === i0 || i === i1 || i === i2 || i === i3) continue;
        const p = pts[i];
        const vis = faces.map((f) => visible(f, p));
        if (!vis.some(Boolean)) continue;
        // biên của vùng nhìn thấy
        const edgeCount = new Map<string, [number, number]>();
        faces.forEach((f, fi) => {
            if (!vis[fi]) return;
            for (let k = 0; k < 3; k++) {
                const a = f[k],
                    b = f[(k + 1) % 3];
                const rev = `${b}-${a}`;
                if (edgeCount.has(rev)) edgeCount.delete(rev);
                else edgeCount.set(`${a}-${b}`, [a, b]);
            }
        });
        faces = faces.filter((_f, fi) => !vis[fi]);
        for (const [a, b] of edgeCount.values()) faces.push([a, b, i]);
    }
    // gộp tam giác đồng phẳng kề nhau thành đa giác
    const used = new Set<number>();
    const merged: number[][] = [];
    const nrm = faces.map((f) => norm(cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))));
    for (let fi = 0; fi < faces.length; fi++) {
        if (used.has(fi)) continue;
        const group = [fi];
        used.add(fi);
        for (let fj = fi + 1; fj < faces.length; fj++) {
            if (used.has(fj)) continue;
            if (dot(nrm[fi], nrm[fj]) > 1 - 1e-9 && Math.abs(dot(nrm[fi], sub(pts[faces[fj][0]], pts[faces[fi][0]]))) <= eps * 10) {
                group.push(fj);
                used.add(fj);
            }
        }
        // biên của nhóm
        const ec = new Map<string, [number, number]>();
        for (const g of group) {
            const f = faces[g];
            for (let k = 0; k < 3; k++) {
                const a = f[k],
                    b = f[(k + 1) % 3];
                const rev = `${b}-${a}`;
                if (ec.has(rev)) ec.delete(rev);
                else ec.set(`${a}-${b}`, [a, b]);
            }
        }
        const next = new Map<number, number>();
        for (const [a, b] of ec.values()) next.set(a, b);
        const start = ec.values().next().value![0];
        const loop = [start];
        let cur = next.get(start)!;
        let guard = 0;
        while (cur !== start && guard++ < 1000) {
            loop.push(cur);
            cur = next.get(cur)!;
        }
        // bỏ đỉnh thẳng hàng trên cạnh của đa giác
        const clean = loop.filter((k, j) => {
            const a = pts[loop[(j - 1 + loop.length) % loop.length]],
                b = pts[k],
                c = pts[loop[(j + 1) % loop.length]];
            return len(cross(sub(b, a), sub(c, b))) > eps * s;
        });
        merged.push(clean);
    }
    // chỉ giữ đỉnh được dùng
    const usedPts = [...new Set(merged.flat())].sort((a, b) => a - b);
    const remap = new Map(usedPts.map((k, i) => [k, i]));
    return { pts: usedPts.map((k) => pts[k]), faces: merged.map((f) => f.map((k) => remap.get(k)!)) };
}

export function bbox(pts: V3[]): { min: V3; max: V3; size: number; center: V3 } {
    const min: V3 = [Infinity, Infinity, Infinity],
        max: V3 = [-Infinity, -Infinity, -Infinity];
    for (const p of pts)
        for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], p[i]);
            max[i] = Math.max(max[i], p[i]);
        }
    if (!pts.length) return { min: [0, 0, 0], max: [0, 0, 0], size: 1, center: [0, 0, 0] };
    return { min, max, size: Math.max(dist(min, max), 1e-9), center: scale(add(min, max), 0.5) };
}
