// Đồ thị phụ thuộc: tìm đối tượng cha của mỗi định nghĩa, sắp xếp tô-pô, phát hiện chu trình.

import { variablesOf } from './expr';
import type { Def, GeoDoc, Id, NumExpr } from './types';

const AXES = new Set(['x', 'y', 'z', 'xy', 'yz', 'xz']);
const isRef = (v: unknown): v is Id => typeof v === 'string' && !AXES.has(v);

/** Các biểu thức số trong định nghĩa (có thể tham chiếu tham số theo tên). */
export function defExprs(def: Def): NumExpr[] {
    switch (def.type) {
        case 'coords':
            return [def.x, def.y, def.z];
        case 'ratio':
            return [def.k];
        case 'onPath':
            return def.expr ? [def.expr] : [];
        case 'translate':
            return def.dist !== undefined ? [def.dist] : [];
        case 'rotate':
            return [def.angle];
        case 'lineCoords':
            return [...def.p, ...def.d];
        case 'vecCoords':
            return [...def.v];
        case 'vecOp':
            return def.k !== undefined ? [def.k] : [];
        case 'planeEq':
            return [def.a, def.b, def.c, def.d];
        case 'axisPlane':
            return [def.k];
        case 'shape2d':
            return [def.k];
        case 'circleCNR':
            return [def.r];
        case 'sphereCR':
            return [def.r];
        case 'extrude':
            return [def.length];
        case 'revolve':
            return [def.angle];
        case 'locusCond': {
            const c = def.cond;
            if ('r' in c) return [c.r];
            if ('s' in c) return [c.s];
            if ('k' in c) return [c.k];
            return [];
        }
        default:
            return [];
    }
}

/** ID các đối tượng cha (không tính tham số theo tên). */
export function defRefs(def: Def): Id[] {
    const out: Id[] = [];
    const add = (...v: unknown[]) => v.forEach((x) => isRef(x) && out.push(x));
    switch (def.type) {
        case 'param':
        case 'free':
        case 'coords':
        case 'lineCoords':
        case 'planeEq':
        case 'axisPlane':
        case 'shape2d':
        case 'template':
        case 'curveParam':
            break;
        case 'vertex':
            add(def.of);
            break;
        case 'midpoint':
        case 'ratio':
        case 'through':
        case 'commonPerp':
        case 'planeInter':
        case 'vec2':
        case 'plane2Lines':
        case 'bisectorPlane':
        case 'dihedralBisector':
            add(def.a, def.b);
            break;
        case 'centroid':
            add(...def.pts);
            break;
        case 'triCenter':
        case 'triLine':
        case 'plane3':
        case 'circle3':
        case 'triCircle':
            add(def.a, def.b, def.c);
            break;
        case 'onPath':
            add(def.path);
            break;
        case 'onSurface':
            add(def.surf);
            break;
        case 'project':
            add(def.p, def.target);
            break;
        case 'reflect':
            add(def.p, def.across);
            break;
        case 'intersect':
            add(def.a, def.b);
            break;
        case 'intersect3':
            add(def.a, def.b, def.c);
            break;
        case 'translate':
            add(def.p, def.vec);
            break;
        case 'rotate':
            add(def.p, def.axis);
            break;
        case 'centerOf':
            add(def.obj);
            break;
        case 'parallel':
        case 'perpendicular':
            add(def.p, def.ref);
            break;
        case 'projectLine':
            add(def.line, def.plane);
            break;
        case 'vecCoords':
            add(def.at);
            break;
        case 'vecOp':
            add(def.u, def.v, def.at);
            break;
        case 'planeLinePoint':
            add(def.line, def.p);
            break;
        case 'planeParallel':
            add(def.p, def.ref);
            break;
        case 'planePerpLine':
            add(def.p, def.line);
            break;
        case 'planePerpPlane':
            add(def.line, def.plane);
            break;
        case 'polygon':
            add(...def.pts);
            break;
        case 'circleCNR':
            add(def.center, def.normal);
            break;
        case 'spherePlane':
            add(def.sphere, def.plane);
            break;
        case 'sphereCR':
            add(def.center);
            break;
        case 'sphereCP':
            add(def.center, def.p);
            break;
        case 'circumsphere':
            add(...def.pts);
            break;
        case 'insphere':
            add(def.solid);
            break;
        case 'polyhedron':
            add(...def.vertices);
            break;
        case 'hull':
            add(...def.pts);
            break;
        case 'extrude':
            add(def.base, typeof def.dir === 'string' ? def.dir : undefined);
            break;
        case 'pyramidOn':
            add(def.base, def.apex);
            break;
        case 'revolve':
            add(def.profile, def.axis);
            break;
        case 'clip':
            add(def.solid, def.plane);
            break;
        case 'compose':
            add(...def.parts);
            break;
        case 'section':
            add(def.solid, def.plane);
            break;
        case 'locusTrace':
            add(def.point, def.driver);
            break;
        case 'locusCond': {
            const c = def.cond as unknown as Record<string, unknown>;
            add(c.a, c.b, c.line, c.inPlane);
            break;
        }
        case 'measure':
            add(...def.refs);
            break;
        case 'note':
            add(def.anchor);
            break;
    }
    return out;
}

/** Tất cả đối tượng cha (cả tham số được nhắc tên trong biểu thức). */
export function parentsOf(doc: GeoDoc, id: Id, paramByName?: Map<string, Id>): Id[] {
    const o = doc.objects[id];
    if (!o) return [];
    const ids = defRefs(o.def).filter((r) => doc.objects[r]);
    const byName = paramByName ?? paramIndex(doc);
    for (const e of defExprs(o.def))
        for (const v of variablesOf(e)) {
            const pid = byName.get(v);
            if (pid && pid !== id) ids.push(pid);
        }
    if (o.def.type === 'curveParam') {
        for (const s of [o.def.x, o.def.y, o.def.z])
            for (const v of variablesOf(s)) {
                const pid = byName.get(v);
                if (pid && v !== o.def.varName) ids.push(pid);
            }
    }
    return ids;
}

export function paramIndex(doc: GeoDoc): Map<string, Id> {
    const m = new Map<string, Id>();
    for (const id of doc.order) {
        const o = doc.objects[id];
        if (o?.kind === 'param') m.set(o.name, id);
    }
    return m;
}

export interface TopoResult {
    order: Id[];
    /** các đối tượng nằm trong chu trình phụ thuộc (không thể tính) */
    cycle: Id[];
}

/** Sắp xếp tô-pô (Kahn), giữ thứ tự tạo khi có thể. */
export function topoSort(doc: GeoDoc): TopoResult {
    const byName = paramIndex(doc);
    const ids = doc.order.filter((id) => doc.objects[id]);
    const indeg = new Map<Id, number>();
    const children = new Map<Id, Id[]>();
    for (const id of ids) {
        indeg.set(id, 0);
        children.set(id, []);
    }
    for (const id of ids) {
        const ps = [...new Set(parentsOf(doc, id, byName))];
        for (const p of ps) {
            if (!indeg.has(p)) continue;
            indeg.set(id, indeg.get(id)! + 1);
            children.get(p)!.push(id);
        }
    }
    const pos = new Map(ids.map((id, i) => [id, i]));
    const ready = ids.filter((id) => indeg.get(id) === 0);
    const order: Id[] = [];
    while (ready.length) {
        // lấy phần tử tạo sớm nhất
        let bi = 0;
        for (let i = 1; i < ready.length; i++) if (pos.get(ready[i])! < pos.get(ready[bi])!) bi = i;
        const id = ready.splice(bi, 1)[0];
        order.push(id);
        for (const c of children.get(id)!) {
            indeg.set(c, indeg.get(c)! - 1);
            if (indeg.get(c) === 0) ready.push(c);
        }
    }
    const done = new Set(order);
    return { order, cycle: ids.filter((id) => !done.has(id)) };
}

/** Tập con cháu (phụ thuộc trực tiếp hoặc gián tiếp) của các id. */
export function descendants(doc: GeoDoc, roots: Id[]): Set<Id> {
    const byName = paramIndex(doc);
    const children = new Map<Id, Id[]>();
    for (const id of doc.order) {
        for (const p of parentsOf(doc, id, byName)) {
            const arr = children.get(p);
            if (arr) arr.push(id);
            else children.set(p, [id]);
        }
    }
    const out = new Set<Id>();
    const stack = [...roots];
    while (stack.length) {
        const id = stack.pop()!;
        for (const c of children.get(id) ?? [])
            if (!out.has(c)) {
                out.add(c);
                stack.push(c);
            }
    }
    return out;
}

/** Thêm cạnh cha → con có tạo chu trình không. */
export function wouldCycle(doc: GeoDoc, child: Id, newParents: Id[]): boolean {
    const desc = descendants(doc, [child]);
    return newParents.some((p) => p === child || desc.has(p));
}
