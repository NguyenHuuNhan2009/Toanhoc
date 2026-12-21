// Tính toàn bộ đối tượng theo thứ tự tô-pô của đồ thị phụ thuộc.
// Mỗi đối tượng được tính từ giá trị của đối tượng cha; lỗi (suy biến, thiếu dữ kiện)
// được lan truyền thành { k: 'undef', reason } thay vì kết quả sai.

import { conditionLocus } from '../locus/analytic';
import { computeMeasure, type NameAt } from '../measurements/measure';
import { roundSection } from '../sections/round';
import { defaults, TEMPLATES } from '../solids/templates';
import { evaluate as evalNum } from './expr';
import { parentsOf, topoSort } from './graph';
import { clipConvex, convexHull, isConvex, orientOutward, sectionConvex, volume, intersectConvex } from './polyhedron';
import {
    circlePoint,
    circleThrough3,
    clampParam,
    distPointLine,
    intersect3Planes,
    isErr,
    isPlanar,
    lineLine,
    linePlane,
    lineSphere,
    lineThrough,
    makeLine,
    makePlane,
    newell,
    plane3,
    planeFromPointNormal,
    planePlane,
    planeSphere,
    pointInConvexPolygon,
    polygonArea,
    projectPointLine,
    projectPointPlane,
    reflectPointLine,
    reflectPointPlane,
    scaleOf,
    signedDistPlane,
    sphereThrough4,
    triCircumcenter,
    triIncenter,
    triInradius,
    triOrthocenter,
    type Result
} from './primitives';
import { tolerance } from './tolerance';
import type { AxisKey, Computed, ComputedMap, Def, GeoDoc, GeoObject, Id, LineVal, NumExpr, PlaneKey, PlaneVal, PolyhedronData, RevolveData } from './types';
import {
    add,
    addScaled,
    centroid,
    cross,
    dist,
    dot,
    EX,
    EY,
    EZ,
    len,
    lerp,
    mid,
    norm,
    rotateAround,
    scale,
    sub,
    type V3
} from './vec3';

export class EvalError extends Error {}
const fail = (msg: string): never => {
    throw new EvalError(msg);
};
const unwrap = <T>(r: Result<T>): T => {
    if (isErr(r)) fail(r.err);
    return r as T;
};

export interface EvalCtx {
    doc: GeoDoc;
    c: ComputedMap;
    scope: Record<string, number>;
}

const AXIS: Record<AxisKey, V3> = { x: EX, y: EY, z: EZ };
const isAxis = (v: unknown): v is AxisKey => v === 'x' || v === 'y' || v === 'z';
const isPlaneKey = (v: unknown): v is PlaneKey => v === 'xy' || v === 'yz' || v === 'xz';
export const axisVec = (a: AxisKey): V3 => AXIS[a];
export function coordPlane(k: PlaneKey, off = 0): PlaneVal {
    const n = k === 'xy' ? EZ : k === 'yz' ? EX : EY;
    return makePlane(n, off, scale(n, off));
}

// ------------------------------------------------------------------ truy xuất giá trị cha

function get(ctx: EvalCtx, id: Id): Computed {
    const c = ctx.c[id];
    const o = ctx.doc.objects[id];
    if (!c || !o) fail('Thiếu đối tượng phụ thuộc');
    if (c.k === 'undef') fail(`${o!.name} không xác định`);
    return c!;
}
const nameOf = (ctx: EvalCtx, id: Id) => ctx.doc.objects[id]?.name ?? '?';

function num(ctx: EvalCtx, e: NumExpr): number {
    const v = evalNum(e, ctx.scope);
    if (!Number.isFinite(v)) fail(`Biểu thức "${e}" không cho giá trị hữu hạn`);
    return v;
}

export function getPoint(ctx: EvalCtx, id: Id): V3 {
    const c = get(ctx, id);
    if (c.k === 'point') return c.p;
    return fail(`${nameOf(ctx, id)} không phải là điểm`);
}

export function getLine(ctx: EvalCtx, id: Id | AxisKey): LineVal {
    if (isAxis(id)) return { k: 'line', kind: 'line', p: [0, 0, 0], d: AXIS[id] };
    const c = get(ctx, id);
    if (c.k === 'line') return c;
    if (c.k === 'vector') return { k: 'line', kind: 'line', p: c.from, d: c.v };
    if (c.k === 'locus' && c.shape.type === 'line') return { k: 'line', kind: 'line', p: c.shape.p, d: c.shape.d };
    return fail(`${nameOf(ctx, id)} không phải là đường thẳng`);
}

export function getPlane(ctx: EvalCtx, id: Id | PlaneKey): PlaneVal {
    if (isPlaneKey(id)) return coordPlane(id);
    const c = get(ctx, id);
    if (c.k === 'plane') return c;
    if (c.k === 'polygon') return makePlane(newell(c.pts), dot(newell(c.pts), c.pts[0]), centroid(c.pts), c.pts);
    if (c.k === 'section' && c.pts.length >= 3) return makePlane(newell(c.pts), dot(newell(c.pts), c.pts[0]), centroid(c.pts), c.pts);
    if (c.k === 'circle') return makePlane(c.n, dot(c.n, c.c), c.c);
    if (c.k === 'locus' && c.shape.type === 'plane') return c.shape.plane;
    return fail(`${nameOf(ctx, id)} không phải là mặt phẳng`);
}

function getVector(ctx: EvalCtx, id: Id): { from: V3; v: V3 } {
    const c = get(ctx, id);
    if (c.k === 'vector') return c;
    if (c.k === 'line') return { from: c.p, v: c.d };
    return fail(`${nameOf(ctx, id)} không phải là vectơ`);
}

function getPoly(ctx: EvalCtx, id: Id): PolyhedronData {
    const c = get(ctx, id);
    if (c.k === 'solid' && c.poly) return c.poly;
    return fail(`${nameOf(ctx, id)} không phải là khối đa diện`);
}

function getPolygonPts(ctx: EvalCtx, id: Id): V3[] {
    const c = get(ctx, id);
    if (c.k === 'polygon') return c.pts;
    if (c.k === 'section') return c.pts;
    if (c.k === 'line' && c.kind === 'segment') return [c.a!, c.b!];
    if (c.k === 'curve') return c.pts;
    return fail(`${nameOf(ctx, id)} không phải là đa giác`);
}

/** Phương của một tham chiếu: đường, vectơ, trục, pháp tuyến mặt phẳng. */
function getDirection(ctx: EvalCtx, ref: Id | AxisKey | V3): V3 {
    if (Array.isArray(ref)) return ref;
    if (isAxis(ref)) return AXIS[ref];
    const c = get(ctx, ref);
    if (c.k === 'line') return c.d;
    if (c.k === 'vector') return c.v;
    if (c.k === 'plane') return c.n;
    if (c.k === 'polygon') return norm(newell(c.pts));
    return fail(`${nameOf(ctx, ref)} không cho một phương`);
}

// ------------------------------------------------------------------ điểm trên đường đi

/** Điểm trên đối tượng 1 chiều theo tham số t (đoạn: [0,1]; đường tròn/đa giác: tỉ lệ chu vi). */
export function pointOnPath(c: Computed, t: number): V3 | null {
    switch (c.k) {
        case 'line': {
            const tt = clampParam(t, c.kind);
            return addScaled(c.p, c.d, tt);
        }
        case 'circle':
            return circlePoint(c.c, c.n, c.r, t * 2 * Math.PI);
        case 'polygon':
        case 'section':
            return polylineAt(c.pts, t, true);
        case 'curve':
            return polylineAt(c.pts, t, false);
        case 'locus': {
            const s = c.shape;
            if (s.type === 'circle') return circlePoint(s.c, s.n, s.r, t * 2 * Math.PI);
            if (s.type === 'line') return addScaled(s.p, norm(s.d), (t - 0.5) * 20);
            if (s.type === 'polyline') return polylineAt(s.pts, t, !!s.closed);
            if (s.type === 'ellipse' || s.type === 'hyperbola') return conicPoint(s, t);
            return null;
        }
        default:
            return null;
    }
}

export function conicPoint(s: { type: 'ellipse' | 'hyperbola'; c: V3; u: V3; v: V3; a: number; b: number }, t: number): V3 {
    if (s.type === 'ellipse') {
        const th = t * 2 * Math.PI;
        return add(s.c, add(scale(s.u, s.a * Math.cos(th)), scale(s.v, s.b * Math.sin(th))));
    }
    // hypebol: hai nhánh, t∈[0,0.5) nhánh phải, [0.5,1) nhánh trái
    const branch = t < 0.5 ? 1 : -1;
    const tt = ((t < 0.5 ? t : t - 0.5) * 2 - 0.5) * 4;
    return add(s.c, add(scale(s.u, branch * s.a * Math.cosh(tt)), scale(s.v, s.b * Math.sinh(tt))));
}

function polylineAt(pts: V3[], t: number, closed: boolean): V3 | null {
    if (pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    const segs: [V3, V3, number][] = [];
    let total = 0;
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
        const a = pts[i],
            b = pts[(i + 1) % pts.length];
        const l = dist(a, b);
        segs.push([a, b, l]);
        total += l;
    }
    let target = (closed ? ((t % 1) + 1) % 1 : Math.min(1, Math.max(0, t))) * total;
    for (const [a, b, l] of segs) {
        if (target <= l) return lerp(a, b, l > 0 ? target / l : 0);
        target -= l;
    }
    return segs[segs.length - 1][1];
}

// ------------------------------------------------------------------ tính một đối tượng

function evalDef(ctx: EvalCtx, o: GeoObject): Computed {
    const d = o.def;
    const P = (id: Id) => getPoint(ctx, id);
    switch (d.type) {
        case 'param': {
            const v = d.value;
            ctx.scope[o.name] = v;
            return { k: 'param', value: v };
        }
        // ------------------------------------------------ điểm
        case 'free':
            return { k: 'point', p: d.p };
        case 'coords':
            return { k: 'point', p: [num(ctx, d.x), num(ctx, d.y), num(ctx, d.z)] };
        case 'vertex': {
            const c = get(ctx, d.of);
            const pts = c.k === 'solid' ? c.vpts : c.k === 'polygon' ? c.pts : undefined;
            const p = pts?.[d.index];
            if (!p) return fail('Đỉnh không còn tồn tại trong khối');
            return { k: 'point', p };
        }
        case 'midpoint':
            return { k: 'point', p: mid(P(d.a), P(d.b)) };
        case 'ratio':
            return { k: 'point', p: lerp(P(d.a), P(d.b), num(ctx, d.k)) };
        case 'centroid':
            if (d.pts.length < 1) fail('Cần ít nhất một điểm');
            return { k: 'point', p: centroid(d.pts.map(P)) };
        case 'triCenter': {
            const [a, b, c] = [P(d.a), P(d.b), P(d.c)];
            const r = d.which === 'circum' ? triCircumcenter(a, b, c) : d.which === 'in' ? triIncenter(a, b, c) : triOrthocenter(a, b, c);
            return { k: 'point', p: unwrap(r) };
        }
        case 'onPath': {
            const c = get(ctx, d.path);
            const t = d.expr ? num(ctx, d.expr) : d.t;
            const p = pointOnPath(c, t);
            if (!p) fail('Không đặt được điểm trên đối tượng này');
            return { k: 'point', p: p! };
        }
        case 'onSurface': {
            const c = get(ctx, d.surf);
            if (c.k === 'sphere' || (c.k === 'locus' && c.shape.type === 'sphere')) {
                const cc = c.k === 'sphere' ? c : (c.shape as { c: V3; r: number });
                const lat = d.v,
                    lon = d.u;
                return { k: 'point', p: add(cc.c, scale([Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], cc.r)) };
            }
            const pl = getPlane(ctx, d.surf);
            return { k: 'point', p: add(pl.o, add(scale(pl.e1, d.u), scale(pl.e2, d.v))) };
        }
        case 'project': {
            const p = P(d.p);
            const c = get(ctx, d.target);
            if (c.k === 'line' || c.k === 'vector') return { k: 'point', p: projectPointLine(p, getLine(ctx, d.target)) };
            return { k: 'point', p: projectPointPlane(p, getPlane(ctx, d.target)) };
        }
        case 'reflect': {
            const p = P(d.p);
            const c = get(ctx, d.across);
            if (c.k === 'point') return { k: 'point', p: sub(scale(c.p, 2), p) };
            if (c.k === 'line') return { k: 'point', p: reflectPointLine(p, c) };
            return { k: 'point', p: reflectPointPlane(p, getPlane(ctx, d.across)) };
        }
        case 'intersect':
            return { k: 'point', p: intersectObjects(ctx, d.a, d.b, d.which ?? 0) };
        case 'intersect3':
            return { k: 'point', p: unwrap(intersect3Planes(getPlane(ctx, d.a), getPlane(ctx, d.b), getPlane(ctx, d.c))) };
        case 'translate': {
            const p = P(d.p);
            if (d.vec) return { k: 'point', p: add(p, getVector(ctx, d.vec).v) };
            const dir = norm(getDirection(ctx, d.axis ?? 'x'));
            return { k: 'point', p: addScaled(p, dir, num(ctx, d.dist ?? 0)) };
        }
        case 'rotate': {
            const p = P(d.p);
            const ang = (num(ctx, d.angle) * Math.PI) / 180;
            const l = getLine(ctx, d.axis);
            return { k: 'point', p: rotateAround(p, l.p, norm(l.d), ang) };
        }
        case 'centerOf': {
            const c = get(ctx, d.obj);
            if (c.k === 'circle' || c.k === 'sphere') return { k: 'point', p: c.c };
            if (c.k === 'polygon' || c.k === 'section') return { k: 'point', p: centroid(c.pts) };
            if (c.k === 'solid' && c.poly) return { k: 'point', p: centroid(c.poly.pts) };
            return fail('Đối tượng không có tâm');
        }
        // ------------------------------------------------ đường
        case 'through':
            return unwrap(makeLine(P(d.a), P(d.b), o.kind as LineVal['kind']));
        case 'parallel': {
            const p = P(d.p);
            const dir = getDirection(ctx, d.ref);
            return unwrap(lineThrough(p, dir, o.kind as LineVal['kind']));
        }
        case 'perpendicular': {
            const p = P(d.p);
            const c = get(ctx, d.ref);
            if (c.k === 'line' || c.k === 'vector') {
                const l = getLine(ctx, d.ref);
                const h = projectPointLine(p, l);
                if (dist(h, p) <= tolerance.eps * scaleOf(p, h)) fail('Điểm nằm trên đường thẳng: cần thêm một mặt phẳng để xác định đường vuông góc duy nhất');
                return unwrap(makeLine(p, h, o.kind as LineVal['kind']));
            }
            const pl = getPlane(ctx, d.ref);
            if (o.kind === 'segment') {
                const h = projectPointPlane(p, pl);
                return unwrap(makeLine(p, h, 'segment'));
            }
            return unwrap(lineThrough(p, pl.n, o.kind as LineVal['kind']));
        }
        case 'commonPerp': {
            const r = lineLine(getLine(ctx, d.a), getLine(ctx, d.b));
            if (r.rel === 'skew') return unwrap(makeLine(r.pa, r.pb, o.kind as LineVal['kind']));
            if (r.rel === 'intersect') return fail('Hai đường thẳng cắt nhau: đường vuông góc chung suy biến (khoảng cách bằng 0)');
            if (r.rel === 'parallel') return fail('Hai đường thẳng song song: có vô số đường vuông góc chung');
            return fail('Hai đường thẳng trùng nhau');
        }
        case 'planeInter': {
            const r = planePlane(getPlane(ctx, d.a), getPlane(ctx, d.b));
            if (r.rel === 'intersect') return unwrap(lineThrough(r.p, r.d, 'line'));
            return fail(r.rel === 'parallel' ? 'Hai mặt phẳng song song: không có giao tuyến' : 'Hai mặt phẳng trùng nhau');
        }
        case 'lineCoords': {
            const p: V3 = [num(ctx, d.p[0]), num(ctx, d.p[1]), num(ctx, d.p[2])];
            const v: V3 = [num(ctx, d.d[0]), num(ctx, d.d[1]), num(ctx, d.d[2])];
            return unwrap(lineThrough(p, v, o.kind as LineVal['kind']));
        }
        case 'triLine': {
            const [a, b, c] = [P(d.a), P(d.b), P(d.c)];
            if (len(cross(sub(b, a), sub(c, a))) <= 1e-12 * scaleOf(a, b, c) ** 2) fail('Ba điểm thẳng hàng');
            let q: V3;
            if (d.which === 'median') q = mid(b, c);
            else if (d.which === 'altitude') q = projectPointLine(a, { p: b, d: sub(c, b) });
            else {
                const ab = dist(a, b),
                    ac = dist(a, c);
                q = lerp(b, c, ab / (ab + ac));
            }
            return unwrap(makeLine(a, q, 'segment'));
        }
        case 'projectLine': {
            const l = getLine(ctx, d.line);
            const pl = getPlane(ctx, d.plane);
            const a = projectPointPlane(l.a ?? l.p, pl),
                b = projectPointPlane(l.b ?? add(l.p, l.d), pl);
            if (dist(a, b) <= tolerance.eps * scaleOf(a, b)) fail('Đường thẳng vuông góc với mặt phẳng: hình chiếu là một điểm');
            return unwrap(makeLine(a, b, o.kind as LineVal['kind']));
        }
        // ------------------------------------------------ vectơ
        case 'vec2': {
            const a = P(d.a);
            return { k: 'vector', from: a, v: sub(P(d.b), a) };
        }
        case 'vecCoords':
            return { k: 'vector', from: d.at ? P(d.at) : [0, 0, 0], v: [num(ctx, d.v[0]), num(ctx, d.v[1]), num(ctx, d.v[2])] };
        case 'vecOp': {
            const u = getVector(ctx, d.u);
            const v = d.v ? getVector(ctx, d.v) : null;
            let r: V3;
            if (d.op === 'scale') r = scale(u.v, num(ctx, d.k ?? 1));
            else {
                if (!v) fail('Thiếu vectơ thứ hai');
                r = d.op === 'add' ? add(u.v, v!.v) : d.op === 'sub' ? sub(u.v, v!.v) : cross(u.v, v!.v);
            }
            return { k: 'vector', from: d.at ? P(d.at) : u.from, v: r };
        }
        // ------------------------------------------------ mặt phẳng
        case 'plane3':
            return unwrap(plane3(P(d.a), P(d.b), P(d.c)));
        case 'planeLinePoint': {
            const l = getLine(ctx, d.line);
            const p = P(d.p);
            if (distPointLine(p, l) <= tolerance.eps * scaleOf(p, l.p)) fail('Điểm nằm trên đường thẳng: có vô số mặt phẳng chứa chúng');
            return unwrap(plane3(l.p, add(l.p, l.d), p));
        }
        case 'plane2Lines': {
            const l1 = getLine(ctx, d.a),
                l2 = getLine(ctx, d.b);
            const r = lineLine(l1, l2);
            if (r.rel === 'skew') fail('Hai đường thẳng chéo nhau: không có mặt phẳng chứa cả hai');
            if (r.rel === 'coincide') fail('Hai đường thẳng trùng nhau: có vô số mặt phẳng chứa chúng');
            if (r.rel === 'parallel') return unwrap(plane3(l1.p, add(l1.p, l1.d), l2.p));
            const ip = (r as { p: V3 }).p;
            return unwrap(planeFromPointNormal(ip, cross(l1.d, l2.d), [l1.p, l2.p, ip]));
        }
        case 'planeParallel': {
            const p = P(d.p);
            const ref = isPlaneKey(d.ref) ? coordPlane(d.ref) : getPlane(ctx, d.ref);
            return unwrap(planeFromPointNormal(p, ref.n));
        }
        case 'planePerpLine': {
            const p = P(d.p);
            return unwrap(planeFromPointNormal(p, getDirection(ctx, d.line)));
        }
        case 'planePerpPlane': {
            const l = getLine(ctx, d.line);
            const pl = getPlane(ctx, d.plane);
            const n = cross(l.d, pl.n);
            if (len(n) <= tolerance.eps * len(l.d)) fail('Đường thẳng vuông góc với mặt phẳng: có vô số mặt phẳng thỏa mãn');
            return unwrap(planeFromPointNormal(l.p, n, [l.p, add(l.p, l.d)]));
        }
        case 'bisectorPlane': {
            const a = P(d.a),
                b = P(d.b);
            if (dist(a, b) <= tolerance.eps * scaleOf(a, b)) fail('Hai điểm trùng nhau');
            return unwrap(planeFromPointNormal(mid(a, b), sub(b, a)));
        }
        case 'dihedralBisector': {
            const p1 = getPlane(ctx, d.a),
                p2 = getPlane(ctx, d.b);
            const r = planePlane(p1, p2);
            if (r.rel !== 'intersect') fail('Hai mặt phẳng không cắt nhau: không có mặt phẳng phân giác');
            const n = d.which === 0 ? add(p1.n, p2.n) : sub(p1.n, p2.n);
            return unwrap(planeFromPointNormal((r as { p: V3 }).p, n));
        }
        case 'planeEq': {
            const n: V3 = [num(ctx, d.a), num(ctx, d.b), num(ctx, d.c)];
            const dd = num(ctx, d.d);
            if (len(n) <= 1e-14) fail('Hệ số a, b, c không đồng thời bằng 0');
            // ax + by + cz + d = 0 → n·x = −d
            const p0 = scale(n, -dd / dot(n, n));
            return makePlane(n, -dd, p0);
        }
        case 'axisPlane': {
            const k = num(ctx, d.k);
            const n = AXIS[d.axis];
            return makePlane(n, k, scale(n, k));
        }
        // ------------------------------------------------ đa giác
        case 'polygon': {
            if (d.pts.length < 3) fail('Đa giác cần ít nhất 3 đỉnh');
            const pts = d.pts.map(P);
            const n = newell(pts);
            if (len(n) <= 1e-12 * scaleOf(...pts) ** 2) fail('Các đỉnh thẳng hàng: đa giác suy biến');
            return { k: 'polygon', pts, n: norm(n), planar: isPlanar(pts) };
        }
        case 'shape2d': {
            const pts = shape2dPoints(d, num(ctx, d.k));
            return { k: 'polygon', pts, n: norm(newell(pts)), planar: true };
        }
        // ------------------------------------------------ đường tròn
        case 'circle3': {
            const r = unwrap(circleThrough3(P(d.a), P(d.b), P(d.c)));
            return { k: 'circle', ...r };
        }
        case 'circleCNR': {
            const c = P(d.center);
            const n = norm(getDirection(ctx, d.normal));
            const r = num(ctx, d.r);
            if (!(r > 0)) fail('Bán kính phải dương');
            return { k: 'circle', c, n, r };
        }
        case 'triCircle': {
            const [a, b, c] = [P(d.a), P(d.b), P(d.c)];
            const n = norm(cross(sub(b, a), sub(c, a)));
            if (d.which === 'circum') return { k: 'circle', ...unwrap(circleThrough3(a, b, c)) };
            return { k: 'circle', c: unwrap(triIncenter(a, b, c)), n, r: triInradius(a, b, c) };
        }
        case 'spherePlane': {
            const s = get(ctx, d.sphere);
            if (s.k !== 'sphere') fail('Cần một mặt cầu');
            const r = unwrap(planeSphere(getPlane(ctx, d.plane), (s as { c: V3 }).c, (s as { r: number }).r));
            if (r.r <= tolerance.eps) fail('Mặt phẳng tiếp xúc mặt cầu: giao là một điểm');
            return { k: 'circle', ...r };
        }
        // ------------------------------------------------ mặt cầu
        case 'sphereCR': {
            const r = num(ctx, d.r);
            if (!(r > 0)) fail('Bán kính phải dương');
            return { k: 'sphere', c: P(d.center), r };
        }
        case 'sphereCP': {
            const c = P(d.center);
            const r = dist(c, P(d.p));
            if (r <= tolerance.eps) fail('Tâm trùng với điểm: bán kính bằng 0');
            return { k: 'sphere', c, r };
        }
        case 'circumsphere': {
            const pts = d.pts.map(P);
            if (pts.length < 4) fail('Cần ít nhất 4 điểm');
            const s = unwrap(sphereThrough4(pts[0], pts[1], pts[2], pts[3]));
            for (const p of pts.slice(4)) if (Math.abs(dist(p, s.c) - s.r) > tolerance.eps * 100 * scaleOf(p, s.c)) fail('Các điểm không cùng nằm trên một mặt cầu: khối không có mặt cầu ngoại tiếp');
            return { k: 'sphere', ...s };
        }
        case 'insphere': {
            const poly = getPoly(ctx, d.solid);
            if (poly.pts.length !== 4) fail('Mặt cầu nội tiếp: hiện chỉ hỗ trợ tứ diện');
            const [A, B, C, D] = poly.pts;
            const area = (a: V3, b: V3, c: V3) => len(cross(sub(b, a), sub(c, a))) / 2;
            const sA = area(B, C, D),
                sB = area(A, C, D),
                sC = area(A, B, D),
                sD = area(A, B, C);
            const S = sA + sB + sC + sD;
            const V = volume(poly);
            const c = scale(add(add(scale(A, sA), scale(B, sB)), add(scale(C, sC), scale(D, sD))), 1 / S);
            return { k: 'sphere', c, r: (3 * V) / S };
        }
        // ------------------------------------------------ khối
        case 'template': {
            const T = TEMPLATES[d.key];
            if (!T) fail(`Không có mẫu "${d.key}"`);
            const params = { ...defaults(T!), ...d.params };
            const out = T!.build(params);
            if (out.error) fail(out.error);
            if (out.round) return { k: 'solid', round: out.round, vpts: out.pts };
            const pd: PolyhedronData = { pts: out.pts, faces: out.faces ?? [], bases: out.bases, meta: out.meta };
            return { k: 'solid', poly: pd, vpts: out.pts, convex: isConvex(pd) };
        }
        case 'polyhedron': {
            const pts = d.vertices.map(P);
            const pd: PolyhedronData = { pts, faces: d.faces, bases: d.bases, meta: d.meta };
            const convex = isConvex(pd);
            return { k: 'solid', poly: convex ? { ...pd, faces: orientOutward(pd).faces } : pd, vpts: pts, convex, note: convex ? undefined : 'Khối không còn lồi (do kéo điểm tự do): một số phép tính có thể không áp dụng' };
        }
        case 'hull': {
            const pts = d.pts.map(P);
            const h = convexHull(pts);
            if ('err' in h) fail(h.err);
            const hp = h as PolyhedronData;
            return { k: 'solid', poly: { ...hp, meta: { kind: 'poly' } }, vpts: hp.pts, convex: true };
        }
        case 'extrude': {
            const base = getPolygonPts(ctx, d.base);
            if (base.length < 3) fail('Cần một hình phẳng (đa giác) để kéo đùn');
            const L = num(ctx, d.length);
            let dir: V3;
            if (Array.isArray(d.dir)) dir = d.dir;
            else if (isAxis(d.dir)) dir = AXIS[d.dir];
            else dir = getDirection(ctx, d.dir);
            if (len(dir) < 1e-14) fail('Hướng kéo đùn bằng 0');
            const v = scale(norm(dir), L * d.sign);
            if (Math.abs(L) <= tolerance.eps) fail('Chiều dài kéo đùn bằng 0');
            const bn = norm(newell(base));
            if (Math.abs(dot(bn, norm(dir))) <= 1e-9) fail('Hướng kéo đùn nằm trong mặt phẳng đáy: khối suy biến');
            const n = base.length;
            const top = base.map((q) => add(q, v));
            const right = Math.abs(Math.abs(dot(bn, norm(dir))) - 1) <= 1e-12;
            const faces = [
                Array.from({ length: n }, (_, i) => n - 1 - i),
                Array.from({ length: n }, (_, i) => n + i),
                ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])
            ];
            const pd: PolyhedronData = { pts: [...base, ...top], faces, bases: [0, 1], meta: { kind: 'prism', bottom: [...Array(n).keys()], top: [...Array(n).keys()].map((i) => i + n), right } };
            const convex = isConvex(pd);
            return { k: 'solid', poly: convex ? { ...pd, faces: orientOutward(pd).faces } : pd, vpts: pd.pts, convex };
        }
        case 'pyramidOn': {
            const base = getPolygonPts(ctx, d.base);
            const S = P(d.apex);
            const n = base.length;
            const bn = newell(base);
            if (Math.abs(dot(norm(bn), sub(S, base[0]))) <= tolerance.eps * scaleOf(S, ...base)) fail('Đỉnh nằm trên mặt phẳng đáy: khối chóp suy biến');
            const pd: PolyhedronData = {
                pts: [S, ...base],
                faces: [Array.from({ length: n }, (_, i) => n - i), ...Array.from({ length: n }, (_, i) => [0, 1 + i, 1 + ((i + 1) % n)])],
                bases: [0],
                meta: { kind: 'pyramid', apex: 0, base: Array.from({ length: n }, (_, i) => i + 1) }
            };
            const convex = isConvex(pd);
            return { k: 'solid', poly: convex ? { ...pd, faces: orientOutward(pd).faces } : pd, vpts: pd.pts, convex };
        }
        case 'revolve':
            return { k: 'solid', revolve: revolveData(ctx, d), vpts: [] };
        case 'clip': {
            const poly = getPoly(ctx, d.solid);
            const pl = getPlane(ctx, d.plane);
            const part = clipConvex(poly, pl, d.side);
            if (!part) fail('Mặt phẳng không cắt khối: phần này rỗng');
            return { k: 'solid', poly: { ...part!, meta: { kind: 'poly' } }, vpts: part!.pts, convex: true };
        }
        case 'compose': {
            const parts = d.parts.map((id) => getPoly(ctx, id));
            let overlap = 0;
            for (let i = 0; i < parts.length; i++)
                for (let j = i + 1; j < parts.length; j++) {
                    const x = intersectConvex(parts[i], parts[j]);
                    if (x) overlap += volume(x);
                }
            return {
                k: 'solid',
                parts,
                vpts: [],
                note: overlap > 1e-9 ? `Các khối chồng lên nhau (phần chung ≈ ${overlap.toFixed(4)}): thể tích khối ghép = tổng − phần chung` : 'Các khối không chồng lên nhau',
                overlap
            };
        }
        case 'curveParam': {
            const pts: V3[] = [];
            const N = 240;
            for (let i = 0; i <= N; i++) {
                const t = d.t0 + ((d.t1 - d.t0) * i) / N;
                const sc = { ...ctx.scope, [d.varName]: t };
                const p: V3 = [evalNum(d.x, sc), evalNum(d.y, sc), evalNum(d.z, sc)];
                if (p.every(Number.isFinite)) pts.push(p);
            }
            if (pts.length < 2) fail('Đường cong không có điểm hợp lệ');
            return { k: 'curve', pts };
        }
        case 'section': {
            const sc = get(ctx, d.solid);
            const pl = getPlane(ctx, d.plane);
            if (sc.k !== 'solid') fail('Cần một khối để cắt');
            const s = sc as Extract<Computed, { k: 'solid' }>;
            if (s.round) return roundSection(s.round, pl);
            if (!s.poly) fail('Thiết diện: chưa hỗ trợ loại khối này');
            if (s.convex === false) fail('Khối không lồi: thiết diện tổng quát chưa được hỗ trợ');
            const r = sectionConvex(s.poly!, pl);
            return { k: 'section', pts: r.pts, status: r.status, message: r.message, edges: r.src };
        }
        case 'locusTrace':
            return sampleTrace(ctx, d.point, d.driver, d.samples);
        case 'locusCond':
            return conditionLocus(d.cond, { point: P, plane: (id) => getPlane(ctx, id), line: (id) => getLine(ctx, id), num: (e) => num(ctx, e) });
        case 'measure': {
            const refs = d.refs.map((id) => {
                const c = get(ctx, id);
                return { id, obj: ctx.doc.objects[id], c };
            });
            const names: NameAt = (q) => {
                for (const o of Object.values(ctx.doc.objects)) {
                    if (o.kind !== 'point' || o.aux || !o.visible || !o.name) continue;
                    const v = ctx.c[o.id];
                    if (v?.k === 'point' && dist(v.p, q) < 1e-7) return o.name;
                }
                return undefined;
            };
            return { k: 'measure', result: computeMeasure(d.what, refs, ctx.doc, d.opts, names) };
        }
        case 'note':
            return { k: 'note', text: d.text, at: d.anchor ? anchorOf(get(ctx, d.anchor)) : undefined };
    }
}

function anchorOf(c: Computed): V3 | undefined {
    if (c.k === 'point') return c.p;
    if (c.k === 'line') return c.a && c.b ? mid(c.a, c.b) : c.p;
    if (c.k === 'polygon' || c.k === 'section') return centroid(c.pts);
    if (c.k === 'plane') return c.o;
    if (c.k === 'circle' || c.k === 'sphere') return c.c;
    if (c.k === 'solid' && c.poly) return centroid(c.poly.pts);
    return undefined;
}

// ------------------------------------------------------------------ giao điểm

function intersectObjects(ctx: EvalCtx, a: Id, b: Id, which: number): V3 {
    const ca = get(ctx, a),
        cb = get(ctx, b);
    const isLin = (c: Computed) => c.k === 'line' || c.k === 'vector';
    const isPl = (c: Computed) => c.k === 'plane' || c.k === 'polygon' || (c.k === 'locus' && c.shape.type === 'plane');
    if (isLin(ca) && isLin(cb)) {
        const r = lineLine(getLine(ctx, a), getLine(ctx, b));
        if (r.rel === 'intersect') return r.p;
        if (r.rel === 'skew') fail('Hai đường thẳng chéo nhau: không có giao điểm');
        if (r.rel === 'parallel') fail('Hai đường thẳng song song: không có giao điểm');
        fail('Hai đường thẳng trùng nhau: vô số giao điểm');
    }
    const lineId = isLin(ca) ? a : isLin(cb) ? b : null;
    const other = lineId === a ? cb : ca;
    const otherId = lineId === a ? b : a;
    if (lineId) {
        const l = getLine(ctx, lineId);
        if (isPl(other)) {
            const r = linePlane(l, getPlane(ctx, otherId));
            if (r.rel === 'intersect') {
                if (other.k === 'polygon' && !pointInConvexPolygon(r.p, other.pts, other.n, 1e-9 * scaleOf(...other.pts))) fail('Giao điểm nằm ngoài đa giác');
                return r.p;
            }
            fail(r.rel === 'parallel' ? 'Đường thẳng song song với mặt phẳng: không có giao điểm' : 'Đường thẳng nằm trong mặt phẳng: vô số giao điểm');
        }
        if (other.k === 'sphere') {
            const pts = lineSphere(l, other.c, other.r);
            if (!pts.length) fail('Đường thẳng không cắt mặt cầu');
            return pts[Math.min(which, pts.length - 1)];
        }
        if (other.k === 'circle') {
            const pl = makePlane(other.n, dot(other.n, other.c), other.c);
            const r = linePlane(l, pl);
            if (r.rel === 'inside') {
                const pts = lineSphere(l, other.c, other.r);
                if (!pts.length) fail('Đường thẳng không cắt đường tròn');
                return pts[Math.min(which, pts.length - 1)];
            }
            if (r.rel === 'intersect' && Math.abs(dist(r.p, other.c) - other.r) <= tolerance.eps * 1000 * scaleOf(r.p)) return r.p;
            fail('Đường thẳng không cắt đường tròn');
        }
    }
    if (isPl(ca) && isPl(cb)) fail('Hai mặt phẳng cắt nhau theo một đường thẳng (dùng công cụ Giao tuyến)');
    return fail('Chưa hỗ trợ giao điểm của hai loại đối tượng này');
}

// ------------------------------------------------------------------ hình phẳng trên mặt phẳng tọa độ

export function shape2dPoints(d: Extract<Def, { type: 'shape2d' }>, k: number): V3[] {
    const p = d.params;
    const [ox, oy] = d.origin;
    let pts2: [number, number][];
    switch (d.shape) {
        case 'square':
            pts2 = [
                [0, 0],
                [p.a, 0],
                [p.a, p.a],
                [0, p.a]
            ];
            break;
        case 'rectangle':
            pts2 = [
                [0, 0],
                [p.a, 0],
                [p.a, p.b],
                [0, p.b]
            ];
            break;
        case 'rightTriangle':
            pts2 = [
                [0, 0],
                [p.a, 0],
                [0, p.b]
            ];
            break;
        case 'equilateral':
            pts2 = [
                [0, 0],
                [p.a, 0],
                [p.a / 2, (p.a * Math.sqrt(3)) / 2]
            ];
            break;
        case 'triangle':
            pts2 = [
                [0, 0],
                [p.a, 0],
                [p.cx ?? 1, p.cy ?? 2]
            ];
            break;
        case 'regular':
        case 'circle': {
            const n = d.shape === 'circle' ? 96 : Math.max(3, Math.round(p.n ?? 6));
            const R = d.shape === 'circle' ? p.r : p.a / (2 * Math.sin(Math.PI / n));
            pts2 = Array.from({ length: n }, (_, i) => {
                const t = (2 * Math.PI * i) / n - Math.PI / 2;
                return [R * Math.cos(t), R * Math.sin(t)] as [number, number];
            });
            break;
        }
    }
    return pts2.map(([u, v]) => planeEmbed(d.plane, u + ox, v + oy, k));
}

/** (u, v) trên mặt phẳng tọa độ → tọa độ 3D. Oxy: (u, v, k); Oyz: (k, u, v); Oxz: (u, k, v). */
export function planeEmbed(pl: PlaneKey, u: number, v: number, k: number): V3 {
    if (pl === 'xy') return [u, v, k];
    if (pl === 'yz') return [k, u, v];
    return [u, k, v];
}

// ------------------------------------------------------------------ khối tròn xoay (định lý Pappus)

function revolveData(ctx: EvalCtx, d: Extract<Def, { type: 'revolve' }>): RevolveData {
    const c = get(ctx, d.profile);
    let profile: V3[];
    let closed = false;
    if (c.k === 'polygon') {
        profile = c.pts;
        closed = true;
    } else if (c.k === 'line' && c.kind === 'segment') profile = [c.a!, c.b!];
    else if (c.k === 'curve') profile = c.pts;
    else return fail('Biên dạng quay phải là đoạn thẳng, đa giác hoặc đường cong');
    const ax = getLine(ctx, d.axis);
    const axisD = norm(ax.d);
    const angle = (num(ctx, d.angle) * Math.PI) / 180;
    if (!(angle > 0)) fail('Góc quay phải dương');
    const ang = Math.min(angle, 2 * Math.PI);
    const r = (p: V3) => len(cross(sub(p, ax.p), axisD));
    // kiểm tra đồng phẳng với trục & cùng một phía
    const s = scaleOf(...profile, ax.p);
    let coplanar = true,
        oneSide = true;
    let refN: V3 | null = null;
    for (const p of profile) {
        const w = sub(p, ax.p);
        const nn = cross(axisD, w);
        if (len(nn) > tolerance.eps * s) {
            if (!refN) refN = norm(nn);
            else {
                const dd = dot(norm(nn), refN);
                if (Math.abs(Math.abs(dd) - 1) > 1e-7) coplanar = false;
                else if (dd < 0) oneSide = false;
            }
        }
    }
    const res: RevolveData = { profile, closed, axisP: ax.p, axisD, angle: ang, note: '' };
    if (!coplanar) {
        res.note = 'Biên dạng không đồng phẳng với trục quay: chỉ hiển thị mô hình minh họa, không tính diện tích/thể tích';
        return res;
    }
    if (!oneSide) {
        res.note = 'Biên dạng nằm ở cả hai phía của trục: định lý Pappus không áp dụng trực tiếp — chỉ hiển thị mô hình minh họa';
        return res;
    }
    // diện tích mặt sinh bởi các cạnh (bỏ cạnh nằm trên trục): S = θ · Σ r̄ᵢ · ℓᵢ
    let lateral = 0;
    const m = closed ? profile.length : profile.length - 1;
    for (let i = 0; i < m; i++) {
        const a = profile[i],
            b = profile[(i + 1) % profile.length];
        const ra = r(a),
            rb = r(b);
        if (ra <= tolerance.eps * s && rb <= tolerance.eps * s) continue;
        lateral += ((ra + rb) / 2) * dist(a, b);
    }
    res.lateral = ang * lateral;
    if (closed) {
        const A = polygonArea(profile);
        const rc = r(centroidPolygon(profile));
        res.volume = ang * rc * A;
        res.note = `Pappus: V = θ · d · S với S = ${A.toFixed(4)} là diện tích biên dạng, d = ${rc.toFixed(4)} là khoảng cách từ trọng tâm biên dạng đến trục`;
    } else {
        res.note = 'Biên dạng là đường (không khép kín): sinh ra một MẶT tròn xoay — chỉ tính diện tích mặt theo Pappus, không có thể tích';
    }
    return res;
}

/** Trọng tâm miền đa giác phẳng (không phải trọng tâm các đỉnh). */
export function centroidPolygon(pts: V3[]): V3 {
    const o = pts[0];
    let A = 0;
    let c: V3 = [0, 0, 0];
    const n = norm(newell(pts));
    for (let i = 1; i + 1 < pts.length; i++) {
        const a = dot(cross(sub(pts[i], o), sub(pts[i + 1], o)), n) / 2;
        const g = scale(add(add(o, pts[i]), pts[i + 1]), 1 / 3);
        c = add(c, scale(g, a));
        A += a;
    }
    return Math.abs(A) < 1e-15 ? centroid(pts) : scale(c, 1 / A);
}

// ------------------------------------------------------------------ vệt quỹ tích (lấy mẫu)

function sampleTrace(ctx: EvalCtx, pointId: Id, driverId: Id, samples: number): Computed {
    const driver = ctx.doc.objects[driverId];
    if (!driver) return fail('Thiếu điểm điều khiển');
    const isParam = driver.def.type === 'param';
    if (driver.def.type !== 'onPath' && !isParam) fail('Điểm điều khiển phải là điểm trên đường (hoặc một tham số)');
    // đồ thị con: con cháu của driver, theo thứ tự tô-pô
    const { order } = topoSort(ctx.doc);
    const affected = new Set<Id>([driverId]);
    for (const id of order) {
        if (affected.has(id)) continue;
        if (parentsOf(ctx.doc, id).some((r) => affected.has(r))) affected.add(id);
    }
    if (!affected.has(pointId)) fail('Điểm được theo dõi không phụ thuộc vào điểm điều khiển: vệt chỉ là một điểm');
    const sub = order.filter((id) => affected.has(id) && id !== driverId && ctx.doc.objects[id].def.type !== 'locusTrace');
    const N = Math.max(8, Math.min(2000, samples | 0));
    const pts: V3[] = [];
    const local: ComputedMap = { ...ctx.c };
    const lctx: EvalCtx = { doc: ctx.doc, c: local, scope: { ...ctx.scope } };
    let range: [number, number] = [0, 1];
    if (isParam && driver.def.type === 'param') range = [driver.def.min, driver.def.max];
    let closed = false;
    if (driver.def.type === 'onPath') {
        const path = ctx.c[driver.def.path];
        closed = !!path && (path.k === 'circle' || path.k === 'polygon');
        if (path && path.k === 'line' && path.kind !== 'segment') range = path.kind === 'ray' ? [0, 3] : [-2, 3];
    }
    for (let i = 0; i <= N; i++) {
        const t = range[0] + ((range[1] - range[0]) * i) / N;
        if (isParam) {
            local[driverId] = { k: 'param', value: t };
            lctx.scope[driver.name] = t;
        } else {
            const path = ctx.c[(driver.def as { path: Id }).path];
            const p = path ? pointOnPath(path, t) : null;
            if (!p) continue;
            local[driverId] = { k: 'point', p };
        }
        for (const id of sub) {
            try {
                local[id] = evalDef(lctx, ctx.doc.objects[id]);
            } catch (e) {
                local[id] = { k: 'undef', reason: e instanceof Error ? e.message : String(e) };
            }
        }
        const r = local[pointId];
        if (r && r.k === 'point') pts.push(r.p);
    }
    if (pts.length < 2) fail('Không lấy được mẫu nào hợp lệ');
    return {
        k: 'locus',
        shape: { type: 'polyline', pts, closed },
        name: 'Vệt quỹ tích (lấy mẫu)',
        equation: `${pts.length} điểm mẫu khi điểm điều khiển chạy hết miền tham số`,
        theorem: 'Vệt được LẤY MẪU từ chuyển động — không tự kết luận tên đường cong. Muốn khẳng định, hãy dùng quỹ tích theo điều kiện (định lý) hoặc chứng minh.',
        sampled: true
    };
}


// ------------------------------------------------------------------ toàn bộ tài liệu

export interface EvalResult {
    computed: ComputedMap;
    order: Id[];
    cycle: Id[];
}

export function evaluateDoc(doc: GeoDoc): EvalResult {
    const { order, cycle } = topoSort(doc);
    const ctx: EvalCtx = { doc, c: {}, scope: {} };
    for (const id of order) {
        const o = doc.objects[id];
        try {
            ctx.c[id] = evalDef(ctx, o);
        } catch (e) {
            ctx.c[id] = { k: 'undef', reason: e instanceof Error ? e.message : String(e) };
        }
    }
    for (const id of cycle) ctx.c[id] = { k: 'undef', reason: 'Chu trình phụ thuộc: đối tượng phụ thuộc (gián tiếp) vào chính nó' };
    return { computed: ctx.c, order, cycle };
}

/** Tính lại giả định một đối tượng có định nghĩa mới (dùng khi kéo điểm). */
export function evaluateWith(doc: GeoDoc, overrides: Record<Id, Def>): EvalResult {
    const objects = { ...doc.objects };
    for (const [id, def] of Object.entries(overrides)) if (objects[id]) objects[id] = { ...objects[id], def };
    return evaluateDoc({ ...doc, objects });
}

export { signedDistPlane, volume };
