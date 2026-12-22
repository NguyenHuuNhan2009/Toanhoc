// Chiếu mô hình cảnh lên mặt phẳng ảnh: tách nét thấy / nét khuất bằng phép thử tia
// (mặt đa diện, khối tròn xoay giải tích), đường viền khối tròn xoay theo góc nhìn,
// vị trí nhãn, ký hiệu góc vuông, tô mặt theo thuật toán họa sĩ (cho xuất SVG & ảnh xem trước).

import type { Id, RevolveData, RoundData } from '../geometry-core/types';
import { add, addScaled, cross, dot, len, norm, planeBasis, scale, sub, type V3 } from '../geometry-core/vec3';
import type { View } from './camera';
import { shade, type HiddenStyle, type LineRole, type SceneModel } from './scene';
import { labelWidth } from './svg';

export type Pt = [number, number];

export interface DFill {
    id: Id;
    pts: Pt[];
    color: string;
    opacity: number;
    depth: number;
    role: string;
    /** stops: [vị trí, màu, độ đục] — có thì dùng thay cho c0, c1 */
    grad?: { kind: 'linear' | 'radial'; from: Pt; to: Pt; r?: number; c0: string; c1: string; stops?: [number, string, number][] };
    /** gờ sáng bên trong mép mặt kính */
    rim?: { pts: Pt[]; color: string; opacity: number };
    selected?: boolean;
}
/** bóng màu của khối trên sàn: hình chiếu song song của khối (hoặc từng mặt) lên mặt phẳng đáy */
export interface DShadow {
    pts: Pt[];
    color: string;
    opacity: number;
}
export interface DStroke {
    id: Id;
    pts: Pt[];
    closed: boolean;
    color: string;
    width: number;
    hidden: boolean;
    dashed: boolean;
    role: LineRole;
    selected?: boolean;
    pickable?: boolean;
}
export interface DArrow {
    id: Id;
    at: Pt;
    dir: Pt;
    color: string;
    size: number;
}
export interface DDot {
    id: Id;
    at: Pt;
    r: number;
    color: string;
    hidden: boolean;
    selected?: boolean;
    draggable?: boolean;
    aux?: boolean;
    show: boolean;
}
export interface DLabel {
    id: Id;
    at: Pt;
    text: string;
    color: string;
    size: number;
    italic: boolean;
    role: string;
    hidden?: boolean;
    selected?: boolean;
}
export interface DMark {
    id: Id;
    pts: Pt[];
    color: string;
}
export interface DrawList {
    w: number;
    h: number;
    shadows?: DShadow[];
    fills: DFill[];
    grid: DStroke[];
    strokes: DStroke[];
    arrows: DArrow[];
    marks: DMark[];
    dots: DDot[];
    labels: DLabel[];
}

export interface DrawOpts {
    hidden: HiddenStyle;
    /** tô mặt bằng SVG (xuất SVG, ảnh xem trước, máy không có WebGL) */
    fills: boolean;
    grid: boolean;
    /** cỡ chữ nhãn đỉnh */
    labelSize?: number;
    /** vẽ mặt khối đặc (ẩn mặt sau) */
    solid?: boolean;
    /** không ghi nhãn điểm khi số điểm vượt quá */
    maxLabels?: number;
    /** tô khối như kính màu: mặt chuyển sắc theo hướng sáng, gờ sáng ở mép (ảnh xem trước, trang đầu) */
    glass?: 'light' | 'dark';
    /** đổ bóng màu xuống sàn; 'faces' = mỗi mặt một bóng theo màu của mặt đó */
    shadow?: boolean | 'faces';
}

// ------------------------------------------------------------------ phép thử che khuất

function rayAabb(o: V3, d: V3, t0: number, t1: number, min: V3, max: V3): boolean {
    for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-15) {
            if (o[i] < min[i] || o[i] > max[i]) return false;
            continue;
        }
        let a = (min[i] - o[i]) / d[i],
            b = (max[i] - o[i]) / d[i];
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);
        if (t0 > t1) return false;
    }
    return true;
}

function pointInPoly2(x: number, y: number, p: Pt[]): boolean {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i],
            [xj, yj] = p[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-300) + xi) inside = !inside;
    }
    return inside;
}

function insideRound(R: RoundData, p: V3, tol: number): boolean {
    const q = sub(p, R.c);
    const z = dot(q, R.axis);
    const rho = len(sub(q, scale(R.axis, z)));
    switch (R.shape) {
        case 'sphere':
            return len(q) < R.r0 - tol;
        case 'hemisphere':
            return len(q) < R.r0 - tol && z > tol;
        case 'cylinder':
            return z > tol && z < R.h - tol && rho < R.r0 - tol;
        case 'cone':
        case 'frustum': {
            if (z <= tol || z >= R.h - tol) return false;
            const r1 = R.shape === 'cone' ? 0 : R.r1;
            return rho < R.r0 + ((r1 - R.r0) * z) / R.h - tol;
        }
        case 'tube':
            return z > tol && z < R.h - tol && rho < R.r0 - tol && rho > R.r1 + tol;
    }
}

function quadRoots(a: number, b: number, c: number, out: number[]) {
    if (Math.abs(a) < 1e-14) {
        if (Math.abs(b) > 1e-14) out.push(-c / b);
        return;
    }
    const D = b * b - 4 * a * c;
    if (D < 0) return;
    const s = Math.sqrt(D);
    out.push((-b - s) / (2 * a), (-b + s) / (2 * a));
}

function roundBreaks(R: RoundData, o: V3, d: V3): number[] {
    const q = sub(o, R.c);
    const qz = dot(q, R.axis),
        dz = dot(d, R.axis);
    const qp = sub(q, scale(R.axis, qz)),
        dp = sub(d, scale(R.axis, dz));
    const out: number[] = [];
    if (Math.abs(dz) > 1e-14) {
        out.push(-qz / dz);
        if (R.shape !== 'sphere' && R.shape !== 'hemisphere') out.push((R.h - qz) / dz);
    }
    if (R.shape === 'sphere' || R.shape === 'hemisphere') {
        quadRoots(dot(d, d), 2 * dot(q, d), dot(q, q) - R.r0 * R.r0, out);
        return out;
    }
    const cyl = (r: number) => quadRoots(dot(dp, dp), 2 * dot(qp, dp), dot(qp, qp) - r * r, out);
    if (R.shape === 'cylinder') cyl(R.r0);
    else if (R.shape === 'tube') {
        cyl(R.r0);
        cyl(R.r1);
    } else {
        const r1 = R.shape === 'cone' ? 0 : R.r1;
        const k = (r1 - R.r0) / R.h;
        // |qp + t dp|² = (r0 + k (qz + t dz))²
        const A = dot(dp, dp) - k * k * dz * dz;
        const B = 2 * dot(qp, dp) - 2 * k * dz * (R.r0 + k * qz);
        const C = dot(qp, qp) - (R.r0 + k * qz) ** 2;
        quadRoots(A, B, C, out);
    }
    return out;
}

function insideRevolve(Rv: RevolveData, p: V3): boolean {
    const q = sub(p, Rv.axisP);
    const z = dot(q, Rv.axisD);
    const rho = len(sub(q, scale(Rv.axisD, z)));
    const prof: Pt[] = Rv.profile.map((v) => {
        const w = sub(v, Rv.axisP);
        const zz = dot(w, Rv.axisD);
        return [len(sub(w, scale(Rv.axisD, zz))), zz];
    });
    return pointInPoly2(rho, z, prof);
}

export function makeOccluder(scene: SceneModel, view: View) {
    const R = scene.bounds.R;
    const eps = R * 1e-6;
    const epsP = R * 2.5e-3;
    const far = view.cam.dist * 3 + R * 8;
    return function occluded(p: V3, skip?: Id): boolean {
        let o: V3, d: V3, tP: number;
        if (view.cam.ortho) {
            d = view.f;
            o = addScaled(p, d, -far);
            tP = far;
        } else {
            const q = sub(p, view.eye);
            tP = len(q);
            if (tP < 1e-9) return false;
            d = scale(q, 1 / tP);
            o = view.eye;
        }
        const t0 = eps,
            t1 = tP - epsP;
        if (t1 <= t0) return false;
        for (const oc of scene.occ) {
            if (skip && oc.id === skip) continue;
            if (!rayAabb(o, d, t0, t1, oc.min, oc.max)) continue;
            if (oc.type === 'poly') {
                for (const f of oc.faces) {
                    const den = dot(f.n, d);
                    if (Math.abs(den) < 1e-12) continue;
                    const t = (f.c - dot(f.n, o)) / den;
                    if (t <= t0 || t >= t1) continue;
                    const h = addScaled(o, d, t);
                    if (pointInPoly2(dot(h, f.e1), dot(h, f.e2), f.p2)) return true;
                }
            } else if (oc.type === 'round') {
                const br = roundBreaks(oc.data, o, d).filter((t) => t > t0 && t < t1);
                br.push(t0, t1);
                br.sort((a, b) => a - b);
                const tol = R * 1e-7;
                for (let i = 0; i + 1 < br.length; i++) {
                    if (br[i + 1] - br[i] < epsP * 0.25) continue;
                    if (insideRound(oc.data, addScaled(o, d, (br[i] + br[i + 1]) / 2), tol)) return true;
                }
            } else {
                const N = 48;
                for (let i = 1; i < N; i++) {
                    const t = t0 + ((t1 - t0) * i) / N;
                    if (insideRevolve(oc.data, addScaled(o, d, t))) return true;
                }
            }
        }
        return false;
    };
}

// ------------------------------------------------------------------ đường viền khối tròn xoay

function tangentPoints(c: V3, axis: V3, r: number, qPerp: V3): V3[] {
    const m = len(qPerp);
    if (m <= r * (1 + 1e-9)) return [];
    const e = scale(qPerp, 1 / m);
    const ep = cross(axis, e);
    const a = (r * r) / m,
        b = r * Math.sqrt(1 - (r * r) / (m * m));
    return [add(c, add(scale(e, a), scale(ep, b))), add(c, add(scale(e, a), scale(ep, -b)))];
}

export function roundSilhouettes(R: RoundData, view: View): V3[][] {
    const out: V3[][] = [];
    const top = addScaled(R.c, R.axis, R.h);
    const ortho = view.cam.ortho;
    const E = view.eye;
    const perpOf = (v: V3) => sub(v, scale(R.axis, dot(v, R.axis)));
    if (R.shape === 'sphere' || R.shape === 'hemisphere') {
        let cc: V3, n: V3, rr: number;
        if (ortho) {
            cc = R.c;
            n = view.f;
            rr = R.r0;
        } else {
            const q = sub(E, R.c);
            const dd = len(q);
            if (dd <= R.r0) return out;
            n = scale(q, 1 / dd);
            cc = addScaled(R.c, n, (R.r0 * R.r0) / dd);
            rr = R.r0 * Math.sqrt(1 - (R.r0 * R.r0) / (dd * dd));
        }
        const [e1, e2] = planeBasis(n);
        const pts: V3[] = [];
        const N = 120;
        for (let i = 0; i < N; i++) {
            const t = (2 * Math.PI * i) / N;
            pts.push(add(cc, add(scale(e1, rr * Math.cos(t)), scale(e2, rr * Math.sin(t)))));
        }
        if (R.shape === 'sphere') out.push([...pts, pts[0]]);
        else {
            // phần có z ≥ 0 (theo trục), tách thành các cung liên tục
            let cur: V3[] = [];
            const ring = [...pts, pts[0]];
            const start = ring.findIndex((p) => dot(sub(p, R.c), R.axis) < 0);
            const rot = start < 0 ? ring : [...ring.slice(start), ...ring.slice(1, start + 1)];
            for (const p of rot) {
                if (dot(sub(p, R.c), R.axis) >= -1e-9) cur.push(p);
                else if (cur.length) {
                    if (cur.length > 1) out.push(cur);
                    cur = [];
                }
            }
            if (cur.length > 1) out.push(cur);
        }
        return out;
    }
    if (R.shape === 'cylinder' || R.shape === 'tube' || (R.shape === 'frustum' && Math.abs(R.r0 - R.r1) < 1e-12)) {
        let tp: V3[];
        if (ortho) {
            const w = cross(R.axis, view.f);
            if (len(w) < 1e-6) return out;
            const wn = norm(w);
            tp = [addScaled(R.c, wn, R.r0), addScaled(R.c, wn, -R.r0)];
        } else tp = tangentPoints(R.c, R.axis, R.r0, perpOf(sub(E, R.c)));
        for (const p of tp) out.push([p, addScaled(p, R.axis, R.h)]);
        return out;
    }
    // nón / nón cụt: đỉnh (ảo) của mặt nón
    const r1 = R.shape === 'cone' ? 0 : R.r1;
    const hA = (R.h * R.r0) / (R.r0 - r1);
    const A = addScaled(R.c, R.axis, hA);
    let Q: V3 | null = null;
    const dirLine = ortho ? view.f : sub(A, E);
    const den = dot(dirLine, R.axis);
    if (Math.abs(den) > 1e-9) {
        const s = -dot(sub(A, R.c), R.axis) / den;
        Q = addScaled(A, dirLine, s);
    }
    let tp: V3[];
    if (!Q) {
        const w = cross(R.axis, dirLine);
        if (len(w) < 1e-9) return out;
        const wn = norm(w);
        tp = [addScaled(R.c, wn, R.r0), addScaled(R.c, wn, -R.r0)];
    } else tp = tangentPoints(R.c, R.axis, R.r0, perpOf(sub(Q, R.c)));
    for (const p of tp) {
        if (R.shape === 'cone') out.push([p, top]);
        else out.push([p, add(A, scale(sub(p, A), (hA - R.h) / hA))]);
    }
    return out;
}

function sphereSilhouette(c: V3, r: number, view: View): V3[] {
    return roundSilhouettes({ shape: 'sphere', c, axis: [0, 0, 1], h: 0, r0: r, r1: r }, view)[0] ?? [];
}

// ------------------------------------------------------------------ hình bao lồi 2D

function hull2(points: Pt[]): Pt[] {
    const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const crossZ = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower: Pt[] = [];
    for (const q of p) {
        while (lower.length >= 2 && crossZ(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
        lower.push(q);
    }
    const upper: Pt[] = [];
    for (let i = p.length - 1; i >= 0; i--) {
        const q = p[i];
        while (upper.length >= 2 && crossZ(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
        upper.push(q);
    }
    upper.pop();
    lower.pop();
    return lower.concat(upper);
}

function roundSurfaceSamples(R: RoundData): V3[] {
    const [e1, e2] = planeBasis(R.axis);
    const out: V3[] = [];
    const ring = (c: V3, r: number, n = 48) => {
        for (let i = 0; i < n; i++) {
            const t = (2 * Math.PI * i) / n;
            out.push(add(c, add(scale(e1, r * Math.cos(t)), scale(e2, r * Math.sin(t)))));
        }
    };
    if (R.shape === 'sphere' || R.shape === 'hemisphere') {
        const lat0 = R.shape === 'sphere' ? -Math.PI / 2 : 0;
        for (let j = 0; j <= 12; j++) {
            const lat = lat0 + ((Math.PI / 2 - lat0) * j) / 12;
            ring(addScaled(R.c, R.axis, R.r0 * Math.sin(lat)), R.r0 * Math.cos(lat), 36);
        }
        return out;
    }
    ring(R.c, R.r0);
    const top = addScaled(R.c, R.axis, R.h);
    if (R.shape === 'cone') out.push(top);
    else ring(top, R.shape === 'frustum' ? R.r1 : R.r0);
    return out;
}

// ------------------------------------------------------------------ chất kính (ảnh xem trước, trang đầu)

/** hướng ánh sáng trên màn hình: từ trên, lệch trái */
const LIT: Pt = [-0.42, -0.9];

/** chuyển sắc của một mặt kính: sáng ở phía gần nguồn sáng, đậm màu dần về phía xa */
function glassGrad(pts: Pt[], color: string, front: boolean, lam: number, dark: boolean): DFill['grad'] {
    let a = pts[0],
        da = Infinity,
        db = -Infinity;
    for (const p of pts) {
        const t = -(p[0] * LIT[0] + p[1] * LIT[1]);
        if (t < da) [da, a] = [t, p];
        db = Math.max(db, t);
    }
    // trục chuyển sắc song song hướng sáng, dài vừa khít mặt
    const to: Pt = [a[0] - LIT[0] * (db - da), a[1] - LIT[1] * (db - da)];
    const k = lam * 0.3;
    const stops: [number, string, number][] = dark
        ? front
            ? [[0, shade(color, 0.42 + k), 0.46], [0.5, shade(color, 0.12), 0.26], [1, shade(color, -0.1), 0.34]]
            : [[0, shade(color, 0.1), 0.3], [1, shade(color, -0.3), 0.4]]
        : front
          ? [[0, shade(color, 0.62 + k), 0.62], [0.55, shade(color, 0.3 + k), 0.4], [1, shade(color, 0.02), 0.5]]
          : [[0, shade(color, 0.34), 0.42], [1, shade(color, -0.05), 0.6]];
    return { kind: 'linear', from: a, to, c0: stops[0][1], c1: stops[stops.length - 1][1], stops };
}

/** thu đa giác lồi vào trong d điểm ảnh (null nếu mặt quá hẹp) */
export function insetPoly(pts: Pt[], d: number): Pt[] | null {
    const n = pts.length;
    if (n < 3) return null;
    let area = 0;
    for (let i = 0; i < n; i++) {
        const p = pts[i],
            q = pts[(i + 1) % n];
        area += p[0] * q[1] - q[0] * p[1];
    }
    if (Math.abs(area) < 40 * d) return null;
    const sg = area > 0 ? 1 : -1;
    const lines = pts.map((p, i) => {
        const q = pts[(i + 1) % n];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const nx = (-(q[1] - p[1]) / L) * sg,
            ny = ((q[0] - p[0]) / L) * sg;
        return { x: p[0] + nx * d, y: p[1] + ny * d, dx: (q[0] - p[0]) / L, dy: (q[1] - p[1]) / L };
    });
    const out: Pt[] = [];
    for (let i = 0; i < n; i++) {
        const A = lines[(i + n - 1) % n],
            B = lines[i];
        const den = A.dx * B.dy - A.dy * B.dx;
        if (Math.abs(den) < 1e-6) {
            out.push([B.x, B.y]);
            continue;
        }
        const t = ((B.x - A.x) * B.dy - (B.y - A.y) * B.dx) / den;
        const q: Pt = [A.x + A.dx * t, A.y + A.dy * t];
        // góc rất nhọn: không cho gờ chạy quá xa đỉnh
        if (Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) > 14 * d) return null;
        out.push(q);
    }
    return out;
}

/** hình chiếu của khối lên sàn z = z₀ theo hướng sáng (nguồn sáng ở sau, bên trái người xem) */
function floorShadows(scene: SceneModel, view: View, perFace: boolean): DShadow[] {
    const z0 = scene.bounds.min[2];
    const fl = Math.hypot(view.f[0], view.f[1]) || 1;
    // mặt trời thấp hay cao tuỳ khối, để bóng của đỉnh luôn ngả sang phải khoảng 0,8 bán kính hình
    const k = scene.bounds.R / Math.max(scene.bounds.max[2] - z0, scene.bounds.R * 0.5);
    const lx = ((-view.f[0] / fl) * 0.36 + view.r[0] * 0.8) * k,
        ly = ((-view.f[1] / fl) * 0.36 + view.r[1] * 0.8) * k;
    const drop = (p: V3): Pt => {
        const h = p[2] - z0;
        const [x, y] = view.project([p[0] + lx * h, p[1] + ly * h, z0]);
        return [x, y];
    };
    const out: DShadow[] = [];
    if (perFace) {
        for (const f of scene.faces) if (f.role === 'solid') out.push({ pts: hull2(f.pts.map(drop)), color: f.color, opacity: 0.34 });
    } else {
        const by = new Map<Id, { pts: Pt[]; color: string }>();
        for (const f of scene.faces) {
            if (f.role !== 'solid') continue;
            const g = by.get(f.id) ?? { pts: [], color: f.color };
            g.pts.push(...f.pts.map(drop));
            by.set(f.id, g);
        }
        for (const g of by.values()) out.push({ pts: hull2(g.pts), color: g.color, opacity: 0.4 });
    }
    for (const r of scene.rounds) out.push({ pts: hull2(roundSurfaceSamples(r.data).map(drop)), color: r.color, opacity: 0.4 });
    return out;
}

// ------------------------------------------------------------------ vẽ

/** các vị trí thử cho chữ kết quả đo, tính theo bước ngang/dọc quanh điểm neo (thứ tự = ưu tiên khi điểm số bằng nhau) */
const TEXT_SPOTS: [number, number][] = [
    [0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1],
    [0, -2], [0, 2], [2, 0], [-2, 0], [2, -1], [-2, -1], [2, 1], [-2, 1], [0, -3], [0, 3],
    [1, -2], [-1, -2], [1, 2], [-1, 2], [2, -2], [-2, -2], [2, 2], [-2, 2], [3, 0], [-3, 0], [1, -3], [-1, -3], [1, 3], [-1, 3], [0, -4], [0, 4],
];
/** chữ đo độ dài nằm trên chính đoạn nó đo: chấp nhận được, nhưng đứng cạnh thì tốt hơn */
const OWN_LINE = 4;

/** đoạn thẳng (x1,y1,x2,y2) có cắt hoặc nằm trong hộp [x0,y0,x1,y1] không (Liang–Barsky) */
export function segHitsBox(s: [number, number, number, number], b: [number, number, number, number]): boolean {
    const dx = s[2] - s[0],
        dy = s[3] - s[1];
    let t0 = 0,
        t1 = 1;
    const clip = (p: number, q: number) => {
        if (Math.abs(p) < 1e-12) return q >= 0;
        const r = q / p;
        if (p < 0) {
            if (r > t1) return false;
            if (r > t0) t0 = r;
        } else {
            if (r < t0) return false;
            if (r < t1) t1 = r;
        }
        return true;
    };
    return clip(-dx, s[0] - b[0]) && clip(dx, b[2] - s[0]) && clip(-dy, s[1] - b[1]) && clip(dy, b[3] - s[1]) && t0 <= t1;
}

export function drawScene(scene: SceneModel, view: View, opts: DrawOpts): DrawList {
    const P = (p: V3): Pt => {
        const [x, y] = view.project(p);
        return [x, y];
    };
    const out: DrawList = { w: view.w, h: view.h, fills: [], grid: [], strokes: [], arrows: [], marks: [], dots: [], labels: [] };
    const occluded = makeOccluder(scene, view);
    const testHidden = opts.hidden !== 'solid' && scene.occ.length > 0;
    const pal = scene.pal;
    const labelSize = opts.labelSize ?? 15;

    // ---- lưới Oxy (chỉ vẽ bằng SVG khi không có lớp WebGL)
    if (opts.grid && scene.grid) {
        const { half, step } = scene.grid;
        for (let k = -half; k <= half + 1e-9; k += step) {
            const major = Math.abs(k) < 1e-9;
            out.grid.push({ id: 'grid', pts: [P([k, -half, 0]), P([k, half, 0])], closed: false, color: pal.grid, width: major ? 1 : 0.7, hidden: false, dashed: false, role: 'grid' });
            out.grid.push({ id: 'grid', pts: [P([-half, k, 0]), P([half, k, 0])], closed: false, color: pal.grid, width: major ? 1 : 0.7, hidden: false, dashed: false, role: 'grid' });
        }
    }

    // ---- tô mặt (thuật toán họa sĩ)
    if (opts.fills) {
        const light = norm(add(scale(view.f, -0.6), add(scale(view.u, 0.7), scale(view.r, -0.35))));
        for (const f of scene.faces) {
            if (f.opacity <= 0.001) continue;
            const depth = f.pts.reduce((s, p) => s + view.project(p)[2], 0) / f.pts.length;
            const facing = dot(f.n, view.dirTo(f.pts[0]));
            if (opts.solid && f.role === 'solid' && facing > 1e-9) continue;
            const lam = Math.abs(dot(f.n, light));
            const pts = f.pts.map(P);
            if (opts.glass && (f.role === 'solid' || f.role === 'net')) {
                const front = facing < 0;
                const rim = front ? insetPoly(pts, 1.7) : null;
                out.fills.push({
                    id: f.id, pts, color: f.color, opacity: 1, depth, role: f.role, selected: f.selected,
                    grad: glassGrad(pts, f.color, front, lam, opts.glass === 'dark'),
                    ...(rim ? { rim: { pts: rim, color: opts.glass === 'dark' ? shade(f.color, 0.6) : '#ffffff', opacity: opts.glass === 'dark' ? 0.32 : 0.75 } } : {})
                });
                continue;
            }
            const color = f.role === 'solid' || f.role === 'net' ? shade(f.color, 0.28 * lam - 0.12) : f.color;
            out.fills.push({ id: f.id, pts, color, opacity: f.opacity, depth, role: f.role, selected: f.selected });
        }
        for (const r of scene.rounds) {
            if (r.opacity <= 0.001) continue;
            const pts2 = roundSurfaceSamples(r.data).map(P);
            const h = hull2(pts2);
            const center = r.data.shape === 'sphere' || r.data.shape === 'hemisphere' ? r.data.c : addScaled(r.data.c, r.data.axis, r.data.h / 2);
            const cP = P(center);
            const isBall = r.data.shape === 'sphere' || r.data.shape === 'hemisphere';
            const w = h.reduce((m, q) => Math.max(m, Math.hypot(q[0] - cP[0], q[1] - cP[1])), 1);
            const grad = isBall
                ? { kind: 'radial' as const, from: [cP[0] - w * 0.35, cP[1] - w * 0.4] as Pt, to: cP, r: w * 1.25, c0: shade(r.color, 0.65), c1: shade(r.color, -0.18) }
                : (() => {
                      const side = norm(cross(r.data.axis, view.f));
                      const a = P(addScaled(center, side, -r.data.r0)),
                          b = P(addScaled(center, side, r.data.r0));
                      return { kind: 'linear' as const, from: a, to: b, c0: shade(r.color, 0.5), c1: shade(r.color, -0.2) };
                  })();
            if (opts.glass) {
                const dk = opts.glass === 'dark';
                Object.assign(grad, {
                    stops: isBall
                        ? dk
                            ? [[0, shade(r.color, 0.75), 0.6], [0.4, shade(r.color, 0.2), 0.34], [1, shade(r.color, -0.2), 0.42]]
                            : [[0, '#ffffff', 0.95], [0.4, shade(r.color, 0.45), 0.5], [1, shade(r.color, -0.04), 0.62]]
                        : dk
                          ? [[0, shade(r.color, 0.05), 0.42], [0.24, shade(r.color, 0.62), 0.48], [0.6, shade(r.color, 0.1), 0.24], [1, shade(r.color, -0.1), 0.46]]
                          : [[0, shade(r.color, 0.12), 0.62], [0.24, shade(r.color, 0.86), 0.66], [0.6, shade(r.color, 0.4), 0.4], [1, shade(r.color, 0), 0.66]]
                });
            }
            out.fills.push({ id: r.id, pts: h, color: r.color, opacity: opts.glass ? 1 : Math.min(0.95, r.opacity + 0.12), depth: view.project(center)[2], role: 'round', grad, selected: r.selected });
            if (r.data.shape === 'tube') {
                const top = addScaled(r.data.c, r.data.axis, r.data.h);
                const rimIn = roundSurfaceSamples({ ...r.data, shape: 'cylinder', r0: r.data.r1, h: 0, c: top }).slice(0, 48).map(P);
                out.fills.push({ id: r.id, pts: rimIn, color: shade(r.color, -0.22), opacity: 0.42, depth: view.project(top)[2] - 1e-6, role: 'round' });
            }
        }
        for (const s of scene.spheres) {
            if (s.opacity <= 0.001) continue;
            const sil = sphereSilhouette(s.c, s.r, view).map(P);
            const cP = P(s.c);
            const w = sil.reduce((m, q) => Math.max(m, Math.hypot(q[0] - cP[0], q[1] - cP[1])), 1);
            // quả cầu kính bao quanh hình: gần như trong ở giữa, đậm màu dần ra mép
            const stops: [number, string, number][] | undefined =
                opts.glass === 'light' ? [[0, '#ffffff', 0.7], [0.5, shade(s.color, 0.55), 0.16], [1, shade(s.color, 0.1), 0.46]] : opts.glass === 'dark' ? [[0, shade(s.color, 0.6), 0.36], [0.5, s.color, 0.1], [1, s.color, 0.36]] : undefined;
            out.fills.push({ id: s.id, pts: sil, color: s.color, opacity: stops ? 1 : s.opacity + 0.05, depth: view.project(s.c)[2], role: 'sphere', grad: { kind: 'radial', from: [cP[0] - w * 0.35, cP[1] - w * 0.4], to: cP, r: w * (stops ? 1.05 : 1.3), c0: shade(s.color, 0.7), c1: shade(s.color, -0.1), stops }, selected: s.selected });
        }
        out.fills.sort((a, b) => b.depth - a.depth);
    }
    if (opts.shadow) out.shadows = floorShadows(scene, view, opts.shadow === 'faces');

    // ---- nét (tách thấy / khuất)
    const strokes: { id: Id; pts: V3[]; closed?: boolean; color: string; width: number; dashed?: boolean; role: LineRole; arrow?: boolean; noOcc?: boolean; skipOcc?: Id; selected?: boolean; pickable?: boolean }[] = [...scene.lines];
    // đường viền khối tròn xoay & mặt cầu theo góc nhìn
    for (const r of scene.rounds) for (const s of roundSilhouettes(r.data, view)) strokes.push({ id: r.id, pts: s, color: pal.ink, width: 1.6, role: 'silhouette', skipOcc: r.id, selected: r.selected, pickable: true });
    for (const s of scene.spheres) {
        const sil = sphereSilhouette(s.c, s.r, view);
        if (sil.length) strokes.push({ id: s.id, pts: sil, color: s.role === 'locus' ? s.color : shade(s.color, -0.45), width: s.role === 'locus' ? 1.8 : 1.4, role: 'silhouette', noOcc: true, selected: s.selected, pickable: true });
    }

    const pushRun = (src: (typeof strokes)[number], pts: V3[], hidden: boolean) => {
        if (pts.length < 2) return;
        if (hidden && opts.hidden === 'hide') return;
        out.strokes.push({ id: src.id, pts: pts.map(P), closed: false, color: src.color, width: src.width, hidden, dashed: !!src.dashed || hidden, role: src.role, selected: src.selected, pickable: src.pickable });
    };

    for (const s of strokes) {
        const raw = s.closed ? [...s.pts, s.pts[0]] : s.pts;
        if (raw.length < 2) continue;
        // làm mịn: chèn điểm trên các đoạn dài (theo pixel)
        if (!testHidden || s.noOcc) {
            out.strokes.push({ id: s.id, pts: raw.map(P), closed: false, color: s.color, width: s.width, hidden: false, dashed: !!s.dashed, role: s.role, selected: s.selected, pickable: s.pickable });
        } else {
            const dense: V3[] = [];
            for (let i = 0; i + 1 < raw.length; i++) {
                const a = raw[i],
                    b = raw[i + 1];
                const pa = P(a),
                    pb = P(b);
                const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
                const n = Math.min(90, Math.max(1, Math.ceil(L / 4)));
                for (let k = 0; k < n; k++) dense.push(addScaled(a, sub(b, a), k / n));
            }
            dense.push(raw[raw.length - 1]);
            // trạng thái tại trung điểm mỗi đoạn con
            const hid: boolean[] = [];
            for (let i = 0; i + 1 < dense.length; i++) hid.push(occluded(addScaled(dense[i], sub(dense[i + 1], dense[i]), 0.5), s.skipOcc));
            // lọc nhiễu: một đoạn con lẻ loi khác hai bên → theo hai bên
            for (let i = 1; i + 1 < hid.length; i++) if (hid[i - 1] === hid[i + 1] && hid[i] !== hid[i - 1]) hid[i] = hid[i - 1];
            let start = 0;
            for (let i = 1; i <= hid.length; i++) {
                if (i === hid.length || hid[i] !== hid[start]) {
                    pushRun(s, dense.slice(start, i + 1), hid[start]);
                    start = i;
                }
            }
        }
        if (s.arrow) {
            const a = P(raw[raw.length - 2]),
                b = P(raw[raw.length - 1]);
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            out.arrows.push({ id: s.id, at: b, dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], color: s.color, size: s.role === 'axis' ? 9 : 10 });
        }
    }

    // ---- ký hiệu góc vuông & cung góc
    for (const m of scene.marks) {
        if (m.type === 'right') {
            const u = scale(norm(m.u), m.size),
                v = scale(norm(m.v), m.size);
            out.marks.push({ id: m.id, pts: [P(add(m.at, u)), P(add(add(m.at, u), v)), P(add(m.at, v))], color: m.color });
        } else {
            const u = norm(m.u);
            let v = norm(m.v);
            const ang = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
            const w = norm(sub(v, scale(u, dot(u, v))));
            if (!Number.isFinite(w[0])) continue;
            v = w;
            const pts: Pt[] = [];
            const N = 24;
            for (let i = 0; i <= N; i++) {
                const t = (ang * i) / N;
                pts.push(P(add(m.at, add(scale(u, m.size * Math.cos(t)), scale(v, m.size * Math.sin(t))))));
            }
            out.marks.push({ id: m.id, pts, color: m.color });
        }
    }

    // ---- điểm & nhãn
    const centerP = P(scene.bounds.c);
    // đặt nhãn: thử 16 hướng quanh điểm, chọn vị trí xa các nét & nhãn khác nhất, ưu tiên hướng ra ngoài hình
    const segs: [number, number, number, number][] = [];
    for (const s of out.strokes) for (let i = 0; i + 1 < s.pts.length; i++) segs.push([s.pts[i][0], s.pts[i][1], s.pts[i + 1][0], s.pts[i + 1][1]]);
    for (const m of out.marks) for (let i = 0; i + 1 < m.pts.length; i++) segs.push([m.pts[i][0], m.pts[i][1], m.pts[i + 1][0], m.pts[i + 1][1]]);
    const segDist = (x: number, y: number, s: [number, number, number, number]) => {
        const vx = s[2] - s[0],
            vy = s[3] - s[1];
        const L2 = vx * vx + vy * vy;
        let t = L2 > 0 ? ((x - s[0]) * vx + (y - s[1]) * vy) / L2 : 0;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(x - s[0] - t * vx, y - s[1] - t * vy);
    };
    const placed: Pt[] = [];
    const dotsAt: Pt[] = scene.points.map((p) => P(p.p));
    const showLabels = opts.maxLabels == null || scene.points.length <= opts.maxLabels;
    const off = 11 + labelSize * 0.3;
    const cap = labelSize * 1.1;
    scene.points.forEach((p, pi) => {
        const at = dotsAt[pi];
        const hidden = testHidden ? occluded(p.p) : false;
        out.dots.push({ id: p.id, at, r: p.size, color: p.color, hidden, selected: p.selected, draggable: p.draggable, aux: p.aux, show: p.dot });
        if (!(p.label && p.name && showLabels)) return;
        // điểm phụ trùng (trên màn hình) với một điểm đã có tên → không ghi thêm nhãn chồng lên
        if (p.aux && scene.points.some((q, j) => j !== pi && q.label && !q.aux && Math.hypot(dotsAt[j][0] - at[0], dotsAt[j][1] - at[1]) < 4)) return;
        const awayP = p.away ? P(p.away) : centerP;
        let ax = at[0] - awayP[0],
            ay = at[1] - awayP[1];
        const L = Math.hypot(ax, ay);
        const useAway = L > 4;
        if (useAway) {
            ax /= L;
            ay /= L;
        }
        let best: Pt = [at[0] + off * 0.7, at[1] - off * 0.7],
            bestScore = -Infinity;
        const wide = p.name.length > 1 ? 1 + (p.name.length - 1) * 0.35 : 1;
        for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8;
            const cx = Math.cos(a),
                cy = Math.sin(a);
            const x = at[0] + cx * off * (Math.abs(cx) > 0.5 ? wide : 1),
                y = at[1] + cy * off;
            let d = cap;
            for (const s of segs) {
                const dd = segDist(x, y, s);
                if (dd < d) d = dd;
            }
            for (const q of placed) d = Math.min(d, Math.hypot(x - q[0], y - q[1]) * 0.6);
            for (let j = 0; j < dotsAt.length; j++) if (j !== pi) d = Math.min(d, Math.hypot(x - dotsAt[j][0], y - dotsAt[j][1]));
            if (x < 8 || y < 8 || x > out.w - 8 || y > out.h - 8) d -= 6;
            const score = d + (useAway ? 4 * (cx * ax + cy * ay) : 0) + (cy < 0 ? 0.3 : 0);
            if (score > bestScore) {
                bestScore = score;
                best = [x, y];
            }
        }
        placed.push(best);
        out.labels.push({ id: p.id, at: best, text: p.name, color: p.aux ? p.color : pal.label, size: labelSize, italic: true, role: 'point', hidden, selected: p.selected });
    });
    // chữ (kết quả đo, tên mặt phẳng…): thử các vị trí quanh điểm neo, chọn chỗ không đè lên nhãn khác,
    // không che chấm điểm và cắt ít nét nhất, càng gần điểm neo càng tốt
    type Box = [number, number, number, number];
    // chừa thêm một khe nhỏ quanh tên điểm để "C" và "45°" không dính thành một chữ
    const boxes: Box[] = out.labels.map((l) => [l.at[0] - l.size * 0.45 - 4, l.at[1] - l.size * 0.6, l.at[0] + l.size * 0.45 + 4, l.at[1] + l.size * 0.6]);
    const dotBoxes: Box[] = out.dots.filter((d) => d.show).map((d) => [d.at[0] - d.r - 3, d.at[1] - d.r - 3, d.at[0] + d.r + 3, d.at[1] + d.r + 3]);
    // chữ nằm trong vùng nhìn (không chui xuống dưới bảng, thẻ hay thanh điều khiển)
    const { frame } = view;
    const room: Box = [Math.max(4, frame.x - 6), Math.max(4, frame.y - 10), Math.min(out.w - 4, frame.x + frame.w + 6), Math.min(out.h - 4, frame.y + frame.h - 2)];
    const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    for (const t of scene.texts) {
        const size = t.role === 'measure' ? labelSize * 1.04 : t.role === 'axis' ? labelSize * 0.9 : labelSize * 0.92;
        const base = P(t.at);
        const hw = (labelWidth(t) * size) / 2 + 4,
            hh = size * 0.62;
        let at: Pt = base;
        if (t.role !== 'axis') {
            const sx = hw * 0.6 + 6,
                sy = hh * 2.1;
            let bestScore = Infinity;
            const own = segs.map((sg) => segDist(base[0], base[1], sg) < 1.2);
            for (const [dx, dy] of TEXT_SPOTS) {
                const c: Pt = [base[0] + dx * sx, base[1] + dy * sy];
                const b: Box = [c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh];
                let sc = Math.hypot(c[0] - base[0], c[1] - base[1]) * 0.12;
                // đè lên chữ hay chấm điểm: phạt nặng (kể cả chạm nhẹ), cắt nét chỉ phạt nhẹ vì chữ có viền trắng
                for (const q of boxes) {
                    const a = overlap(b, q);
                    if (a > 0) sc += 40 + a * 2;
                }
                for (const q of dotBoxes) {
                    const a = overlap(b, q);
                    if (a > 0) sc += 30 + a * 2;
                }
                // cạnh khác cắt ngang chữ thì dễ đọc nhầm là số đo của cạnh đó; nằm trên đúng đoạn được đo thì không
                let onOwn = false;
                segs.forEach((sg, i) => {
                    if (!segHitsBox(sg, b)) return;
                    if (own[i]) onOwn = true;
                    else sc += 12;
                });
                if (onOwn) sc += OWN_LINE;
                if (b[0] < room[0] || b[1] < room[1] || b[2] > room[2] || b[3] > room[3]) sc += 400;
                if (sc < bestScore - 1e-9) {
                    bestScore = sc;
                    at = c;
                }
            }
            boxes.push([at[0] - hw, at[1] - hh, at[0] + hw, at[1] + hh]);
        }
        out.labels.push({ id: t.id, at, text: t.text, color: t.color, size, italic: !!t.italic, role: t.role });
    }
    return out;
}
