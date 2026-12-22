// Kiểm tra quan hệ hình học. Mọi kết luận dựa trên tọa độ (có sai số kiểm soát) hoặc
// trên phép dựng; luôn ghi rõ mức độ chắc chắn:
//  - 'construct' : được ĐẢM BẢO bởi phép dựng/cấu hình (ví dụ đường thẳng dựng song song)
//  - 'exact'     : suy ra từ tọa độ, sai lệch trong sai số máy
//  - 'tolerance' : suy ra từ tọa độ, sai lệch trong dung sai cấu hình
//  - 'near'      : CHỈ GẦN ĐÚNG — không được kết luận (thường do kéo tay)
//  - 'no'        : không thỏa mãn

import { fmtNum } from '../geometry-core/exact';
import { lineLine, linePlane, makePlane, newell, planePlane, scaleOf, signedDistPlane } from '../geometry-core/primitives';
import { pointInConvex } from '../geometry-core/polyhedron';
import { classifyZero, isZero, type ZeroClass } from '../geometry-core/tolerance';
import type { Computed, ComputedMap, Fact, FactRel, GeoDoc, Id, LineVal, PlaneVal } from '../geometry-core/types';
import { angleBetween, centroid, cross, dist, dot, len, mid, norm, sub, type V3 } from '../geometry-core/vec3';

export type Certainty = 'construct' | 'exact' | 'tolerance' | 'near' | 'no';

export interface Relation {
    text: string;
    certainty: Certainty;
    detail: string;
}

export const CERTAINTY_TEXT: Record<Certainty, string> = {
    construct: 'Đảm bảo bởi phép dựng',
    exact: 'Suy ra từ tọa độ (sai số máy)',
    tolerance: 'Suy ra từ tọa độ (trong dung sai)',
    near: 'Chỉ đúng gần đúng — không kết luận',
    no: 'Không thỏa mãn'
};

const z2c = (z: ZeroClass): Certainty => (z === 'exact' ? 'exact' : z === 'tolerance' ? 'tolerance' : z === 'near' ? 'near' : 'no');
const f = (x: number) => fmtNum(x, 6);

function asLine(c: Computed): LineVal | null {
    if (c.k === 'line') return c;
    if (c.k === 'vector') return { k: 'line', kind: 'line', p: c.from, d: c.v };
    if (c.k === 'locus' && c.shape.type === 'line') return { k: 'line', kind: 'line', p: c.shape.p, d: c.shape.d };
    return null;
}
function asPlane(c: Computed): PlaneVal | null {
    if (c.k === 'plane') return c;
    if (c.k === 'locus' && c.shape.type === 'plane') return c.shape.plane;
    if ((c.k === 'polygon' || c.k === 'section') && c.pts.length >= 3) {
        const n = newell(c.pts);
        return makePlane(n, dot(n, c.pts[0]), centroid(c.pts), c.pts);
    }
    return null;
}

/** Phép dựng có trực tiếp đảm bảo quan hệ không (theo định nghĩa đối tượng). */
function constructed(doc: GeoDoc, a: Id, b: Id): string | null {
    const oa = doc.objects[a],
        ob = doc.objects[b];
    if (!oa || !ob) return null;
    for (const [x, y] of [
        [oa, ob],
        [ob, oa]
    ]) {
        const d = x.def;
        if (d.type === 'parallel' && d.ref === y.id) return `${x.name} được dựng song song với ${y.name}`;
        if (d.type === 'perpendicular' && d.ref === y.id) return `${x.name} được dựng vuông góc với ${y.name}`;
        if (d.type === 'planeParallel' && d.ref === y.id) return `${x.name} được dựng song song với ${y.name}`;
        if (d.type === 'planePerpLine' && d.line === y.id) return `${x.name} được dựng vuông góc với ${y.name}`;
        if (d.type === 'planePerpPlane' && (d.plane === y.id || d.line === y.id)) return `${x.name} được dựng ${d.plane === y.id ? 'vuông góc với' : 'chứa'} ${y.name}`;
        if (d.type === 'onPath' && d.path === y.id) return `${x.name} được dựng trên ${y.name}`;
        if (d.type === 'onSurface' && d.surf === y.id) return `${x.name} được dựng trên ${y.name}`;
        if ((d.type === 'plane3' && [d.a, d.b, d.c].includes(y.id)) || (d.type === 'polygon' && d.pts.includes(y.id))) return `${y.name} là điểm định nghĩa của ${x.name}`;
        if (d.type === 'through' && (d.a === y.id || d.b === y.id)) return `${y.name} là điểm định nghĩa của ${x.name}`;
        if (d.type === 'project' && d.target === y.id) return `${x.name} là hình chiếu lên ${y.name}`;
        if (d.type === 'intersect' && (d.a === y.id || d.b === y.id)) return `${x.name} là giao điểm thuộc ${y.name}`;
        if (d.type === 'midpoint' && y.def.type === 'through' && [y.def.a, y.def.b].includes(d.a) && [y.def.a, y.def.b].includes(d.b)) return `${x.name} là trung điểm của ${y.name}`;
    }
    return null;
}

export function relationOf(doc: GeoDoc, computed: ComputedMap, a: Id, b: Id): Relation[] {
    const ca = computed[a],
        cb = computed[b];
    const A = doc.objects[a]?.name ?? '?',
        B = doc.objects[b]?.name ?? '?';
    if (!ca || !cb || ca.k === 'undef' || cb.k === 'undef') return [{ text: 'Có đối tượng không xác định', certainty: 'no', detail: '' }];
    const cons = constructed(doc, a, b);
    const out: Relation[] = [];
    const push = (text: string, z: ZeroClass, detail: string, consText?: string | null) => out.push({ text, certainty: consText ? 'construct' : z2c(z), detail: consText ? `${consText}. ${detail}` : detail });

    // điểm – điểm
    if (ca.k === 'point' && cb.k === 'point') {
        const d = dist(ca.p, cb.p);
        const z = classifyZero(d, scaleOf(ca.p, cb.p));
        push(z === 'no' ? `${A} và ${B} phân biệt` : `${A} trùng ${B}`, z === 'no' ? 'exact' : z, `${A}${B} = ${f(d)}`);
        return out;
    }
    // điểm – đường / mặt / khối
    const [P, other, PN, ON, oid] = ca.k === 'point' ? [ca, cb, A, B, b] : cb.k === 'point' ? [cb, ca, B, A, a] : [null, null, '', '', ''];
    void oid;
    if (P && P.k === 'point' && other) {
        const l = asLine(other);
        const pl = asPlane(other);
        if (l) {
            const dd = len(cross(sub(P.p, l.p), l.d)) / len(l.d);
            const z = classifyZero(dd, scaleOf(P.p, l.p));
            push(z === 'no' ? `${PN} không thuộc ${ON}` : `${PN} thuộc đường thẳng ${ON}`, z, `d(${PN}, ${ON}) = ${f(dd)}`, z !== 'no' ? cons : null);
            if (z !== 'no' && l.kind === 'segment') {
                const t = dot(sub(P.p, l.p), l.d) / dot(l.d, l.d);
                out.push({ text: t >= -1e-9 && t <= 1 + 1e-9 ? `${PN} nằm trên đoạn ${ON}` : `${PN} nằm trên phần kéo dài của đoạn ${ON}`, certainty: z2c(z), detail: `tham số t = ${f(t)}` });
            }
            return out;
        }
        if (pl) {
            const dd = signedDistPlane(P.p, pl);
            const z = classifyZero(dd, scaleOf(P.p, pl.o));
            push(z === 'no' ? `${PN} không thuộc mặt phẳng ${ON}` : `${PN} thuộc mặt phẳng ${ON}`, z, `d(${PN}, ${ON}) = ${f(Math.abs(dd))}`, z !== 'no' ? cons : null);
            return out;
        }
        if (other.k === 'sphere') {
            const dd = dist(P.p, other.c) - other.r;
            const z = classifyZero(dd, other.r);
            push(z !== 'no' ? `${PN} nằm trên mặt cầu ${ON}` : dd < 0 ? `${PN} nằm trong mặt cầu ${ON}` : `${PN} nằm ngoài mặt cầu ${ON}`, z === 'no' ? 'exact' : z, `${PN}I − R = ${f(dd)}`);
            return out;
        }
        if (other.k === 'circle') {
            const dp = dot(other.n, sub(P.p, other.c));
            const dr = Math.hypot(dist(P.p, other.c) ** 2 - dp * dp) - other.r;
            const z = classifyZero(Math.abs(dp) + Math.abs(Math.sqrt(Math.max(0, dist(P.p, other.c) ** 2 - dp * dp)) - other.r), other.r);
            void dr;
            push(z === 'no' ? `${PN} không thuộc đường tròn ${ON}` : `${PN} thuộc đường tròn ${ON}`, z, '');
            return out;
        }
        if (other.k === 'solid' && other.poly && other.convex !== false) {
            const w = pointInConvex(other.poly, P.p);
            out.push({ text: w === 'inside' ? `${PN} nằm trong khối ${ON}` : w === 'boundary' ? `${PN} nằm trên mặt của khối ${ON}` : `${PN} nằm ngoài khối ${ON}`, certainty: 'exact', detail: 'Kiểm tra dấu theo từng mặt của khối lồi' });
            return out;
        }
    }
    // đường – đường
    const la = asLine(ca),
        lb = asLine(cb);
    if (la && lb) {
        const r = lineLine(la, lb);
        const s = scaleOf(la.p, lb.p);
        const crossN = len(cross(norm(la.d), norm(lb.d)));
        const dotN = Math.abs(dot(norm(la.d), norm(lb.d)));
        if (r.rel === 'coincide') push(`${A} trùng ${B}`, classifyZero(crossN), '|u × v| ≈ 0 và có điểm chung', cons);
        else if (r.rel === 'parallel') push(`${A} song song với ${B}`, classifyZero(crossN), `|[u, v]| = ${f(crossN)} (vectơ đơn vị), khoảng cách ${f(r.dist)}`, cons);
        else if (r.rel === 'intersect') {
            const skewMeasure = Math.abs(dot(sub(lb.p, la.p), norm(cross(la.d, lb.d))));
            push(`${A} cắt ${B}`, classifyZero(skewMeasure, s) === 'no' ? 'exact' : classifyZero(skewMeasure, s), `đồng phẳng: [u, v]·MN = ${f(skewMeasure)}`, cons);
        } else push(`${A} và ${B} chéo nhau`, 'exact', `khoảng cách ${f(r.dist)} > 0`);
        const zp = classifyZero(dotN);
        if (zp !== 'no') push(`${A} ⟂ ${B}`, zp, `u·v = ${f(dot(la.d, lb.d))}`, cons && cons.includes('vuông góc') ? cons : null);
        else if (r.rel === 'intersect' || r.rel === 'skew') out.push({ text: `Góc giữa ${A} và ${B} ≈ ${f((Math.acos(Math.min(1, dotN)) * 180) / Math.PI)}°`, certainty: 'exact', detail: '' });
        return out;
    }
    // đường – mặt
    const pa = asPlane(ca),
        pb = asPlane(cb);
    if ((la && pb) || (lb && pa)) {
        const l = (la ?? lb)!,
            P = (pa ?? pb)!;
        const LN = la ? A : B,
            PN2 = la ? B : A;
        const r = linePlane(l, P);
        const s = Math.abs(dot(norm(l.d), P.n));
        if (r.rel === 'inside') push(`${LN} nằm trong ${PN2}`, classifyZero(s), `u·n = ${f(s)} và có điểm chung`, cons);
        else if (r.rel === 'parallel') push(`${LN} song song với ${PN2}`, classifyZero(s), `u·n = ${f(s)}, khoảng cách ${f(r.dist)}`, cons);
        else push(`${LN} cắt ${PN2}`, 'exact', `giao điểm (${r.p.map((x) => f(x)).join('; ')})`);
        const zperp = classifyZero(len(cross(norm(l.d), P.n)));
        if (zperp !== 'no') push(`${LN} ⟂ ${PN2}`, zperp, `u ∥ n: |[u, n]| = ${f(len(cross(norm(l.d), P.n)))}`, cons && cons.includes('vuông góc') ? cons : null);
        else if (r.rel === 'intersect') out.push({ text: `Góc giữa ${LN} và ${PN2} ≈ ${f((Math.asin(Math.min(1, s)) * 180) / Math.PI)}°`, certainty: 'exact', detail: '' });
        return out;
    }
    // mặt – mặt
    if (pa && pb) {
        const r = planePlane(pa, pb);
        const crossN = len(cross(pa.n, pb.n));
        if (r.rel === 'coincide') push(`${A} trùng ${B}`, classifyZero(crossN), '', cons);
        else if (r.rel === 'parallel') push(`${A} song song với ${B}`, classifyZero(crossN), `|[n₁, n₂]| = ${f(crossN)}, khoảng cách ${f(r.dist)}`, cons);
        else push(`${A} cắt ${B}`, 'exact', 'theo một giao tuyến');
        const zp = classifyZero(dot(pa.n, pb.n));
        if (zp !== 'no') push(`${A} ⟂ ${B}`, zp, `n₁·n₂ = ${f(dot(pa.n, pb.n))}`, cons && cons.includes('vuông góc') ? cons : null);
        else if (r.rel === 'intersect') out.push({ text: `Góc giữa ${A} và ${B} ≈ ${f((Math.acos(Math.min(1, Math.abs(dot(pa.n, pb.n)))) * 180) / Math.PI)}°`, certainty: 'exact', detail: '' });
        return out;
    }
    // đoạn bằng nhau
    return [{ text: 'Chưa hỗ trợ kiểm tra quan hệ giữa hai loại đối tượng này', certainty: 'no', detail: '' }];
}

export function collinear(pts: V3[]): { certainty: Certainty; detail: string } {
    const [a, b, c] = pts;
    const cr = len(cross(sub(b, a), sub(c, a)));
    const s = scaleOf(a, b, c);
    return { certainty: z2c(classifyZero(cr, s * s)), detail: `|[AB, AC]| = ${f(cr)}` };
}

export function coplanar(pts: V3[]): { certainty: Certainty; detail: string } {
    const [a, b, c, d] = pts;
    const t = dot(cross(sub(b, a), sub(c, a)), sub(d, a));
    const s = scaleOf(a, b, c, d);
    return { certainty: z2c(classifyZero(t, s * s * s)), detail: `[AB, AC]·AD = ${f(t)}` };
}

// ------------------------------------------------------------------ kiểm tra giả thiết (facts)

export interface FactCheck {
    status: 'ok' | 'near' | 'broken' | 'missing' | 'info';
    detail: string;
}

export function findPoint(doc: GeoDoc, computed: ComputedMap, name: string): V3 | null {
    for (const id of doc.order) {
        const o = doc.objects[id];
        if (o && o.kind === 'point' && o.name === name) {
            const c = computed[id];
            if (c?.k === 'point') return c.p;
        }
    }
    return null;
}

export function checkFact(doc: GeoDoc, computed: ComputedMap, fact: Fact): FactCheck {
    const rel = fact.check;
    if (!rel || rel.rel === 'info') return { status: 'info', detail: 'Dữ kiện mô tả' };
    const pt = (n: string) => findPoint(doc, computed, n);
    const need = (names: string[]): V3[] | null => {
        const ps = names.map(pt);
        return ps.every(Boolean) ? (ps as V3[]) : null;
    };
    const res = (z: ZeroClass, detail: string): FactCheck => ({ status: z === 'exact' || z === 'tolerance' ? 'ok' : z === 'near' ? 'near' : 'broken', detail });
    // phép đo so với giá trị nêu trong đề
    const measured = (id: Id) => {
        const c = computed[id];
        return c?.k === 'measure' && c.result.ok ? c.result : null;
    };
    switch (rel.rel) {
        case 'all':
        case 'any': {
            const list = rel.of.map((r) => checkFact(doc, computed, { ...fact, check: r }));
            const rank = ['ok', 'info', 'near', 'missing', 'broken'];
            list.sort((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status));
            const pick = rel.rel === 'any' ? list[0] : list[list.length - 1];
            return pick ?? { status: 'info', detail: '' };
        }
        case 'value': {
            const r = measured(rel.id);
            if (!r) return { status: 'missing', detail: 'Phép đo chưa có kết quả' };
            if (rel.tol !== undefined) {
                // số làm tròn: giá trị đúng nằm trong nửa khoảng [v − tol; v + tol)
                const [d, eps] = [r.value - rel.value, 1e-9 * Math.max(1, Math.abs(rel.value))];
                return res(d >= -rel.tol - eps && d < rel.tol - eps ? 'tolerance' : 'no', `tính được ${r.dim === 0 && !r.pure ? `${f((r.value * 180) / Math.PI)}°` : f(r.value)}`);
            }
            return res(classifyZero(r.value - rel.value, Math.max(Math.abs(r.value), Math.abs(rel.value))), `tính được ${r.dim === 0 && !r.pure ? `${f((r.value * 180) / Math.PI)}°` : f(r.value)}`);
        }
        case 'sameValue': {
            const [x, y] = [measured(rel.a), measured(rel.b)];
            if (!x || !y) return { status: 'missing', detail: 'Phép đo chưa có kết quả' };
            const show = (r: typeof x) => (r.dim === 0 && !r.pure ? `${f((r.value * 180) / Math.PI)}°` : f(r.value));
            return res(classifyZero(x.value - y.value, Math.max(Math.abs(x.value), Math.abs(y.value))), `${show(x)} và ${show(y)}`);
        }
        case 'samePoint': {
            const [a, q] = [pt(rel.p), computed[rel.q]];
            if (!a || q?.k !== 'point') return { status: 'missing', detail: `Không tìm thấy điểm ${rel.p}` };
            return res(classifyZero(dist(a, q.p), scaleOf(a, q.p)), `lệch ${f(dist(a, q.p))}`);
        }
    }
    const names = factNames(rel);
    const ps = need(names);
    if (!ps) return { status: 'missing', detail: `Không tìm thấy điểm ${names.filter((n) => !pt(n)).join(', ')}` };
    const P = (n: string) => ps[names.indexOf(n)];
    switch (rel.rel) {
        case 'equalLen': {
            const ls = rel.segs.map(([a, b]) => dist(P(a), P(b)));
            const mx = Math.max(...ls),
                mn = Math.min(...ls);
            return res(classifyZero(mx - mn, mx), `độ dài: ${ls.map((x) => f(x)).join(', ')}`);
        }
        case 'len': {
            const l = dist(P(rel.seg[0]), P(rel.seg[1]));
            return res(classifyZero(l - rel.value, rel.value), `${rel.seg.join('')} = ${f(l)}`);
        }
        case 'ratio': {
            const [x, y] = [dist(P(rel.a[0]), P(rel.a[1])), dist(P(rel.b[0]), P(rel.b[1]))];
            return res(classifyZero(x - rel.k * y, Math.max(x, y)), `${rel.a.join('')} = ${f(x)}, ${rel.b.join('')} = ${f(y)}`);
        }
        case 'perp': {
            const u = sub(P(rel.a[1]), P(rel.a[0])),
                v = sub(P(rel.b[1]), P(rel.b[0]));
            const c = dot(u, v) / (len(u) * len(v));
            return res(classifyZero(c), `cos = ${f(c)} (tích vô hướng ${f(dot(u, v))})`);
        }
        case 'perpLinePlane': {
            const u = norm(sub(P(rel.line[1]), P(rel.line[0])));
            const [a, b, c] = rel.plane.map(P);
            const n = norm(cross(sub(b, a), sub(c, a)));
            return res(classifyZero(len(cross(u, n))), `|[u, n]| = ${f(len(cross(u, n)))}`);
        }
        case 'parallelLinePlane': {
            const u = norm(sub(P(rel.line[1]), P(rel.line[0])));
            const [a, b, c] = rel.plane.map(P);
            const n = norm(cross(sub(b, a), sub(c, a)));
            const h = dot(sub(P(rel.line[0]), a), n);
            const k = classifyZero(dot(u, n));
            // đường nằm trong mặt phẳng thì không song song
            if (k === 'exact' || k === 'tolerance') if (classifyZero(h, scaleOf(a, P(rel.line[0]))) !== 'no') return { status: 'broken', detail: 'đường thẳng nằm trong mặt phẳng' };
            return res(k, `u·n = ${f(dot(u, n))}`);
        }
        case 'parallel': {
            const u = norm(sub(P(rel.a[1]), P(rel.a[0]))),
                v = norm(sub(P(rel.b[1]), P(rel.b[0])));
            // hai đường trùng nhau thì không song song
            if (lineLine({ p: P(rel.a[0]), d: u }, { p: P(rel.b[0]), d: v }).rel === 'coincide') return { status: 'broken', detail: 'hai đường thẳng trùng nhau' };
            return res(classifyZero(len(cross(u, v))), `|[u, v]| = ${f(len(cross(u, v)))}`);
        }
        case 'parallelPlanes':
        case 'perpPlanes': {
            const [a, b, c] = rel.a.map(P),
                [d, e, g] = rel.b.map(P);
            const n1 = norm(cross(sub(b, a), sub(c, a))),
                n2 = norm(cross(sub(e, d), sub(g, d)));
            if (rel.rel === 'parallelPlanes' && isZero(len(cross(n1, n2))) && isZero(dot(sub(d, a), n1), scaleOf(a, d))) return { status: 'broken', detail: 'hai mặt phẳng trùng nhau' };
            if (rel.rel === 'parallelPlanes') return res(classifyZero(len(cross(n1, n2))), `|[n₁, n₂]| = ${f(len(cross(n1, n2)))}`);
            return res(classifyZero(dot(n1, n2)), `n₁·n₂ = ${f(dot(n1, n2))}`);
        }
        case 'coplanar': {
            const c = coplanar(rel.pts.slice(0, 4).map(P));
            return { status: c.certainty === 'no' ? 'broken' : c.certainty === 'near' ? 'near' : 'ok', detail: c.detail };
        }
        case 'angle': {
            const [a, o, b] = rel.pts.map(P);
            const ang = (angleBetween(sub(a, o), sub(b, o)) * 180) / Math.PI;
            return res(classifyZero((ang - rel.deg) / 180), `góc = ${f(ang)}°`);
        }
        case 'midpoint': {
            const m = P(rel.m),
                c = mid(P(rel.a), P(rel.b));
            return res(classifyZero(dist(m, c), scaleOf(m, c)), `lệch ${f(dist(m, c))}`);
        }
    }
    return { status: 'info', detail: '' };
}

export function factNames(rel: FactRel): string[] {
    const s = new Set<string>();
    const add = (...x: string[]) => x.forEach((n) => s.add(n));
    switch (rel.rel) {
        case 'equalLen':
            rel.segs.forEach(([a, b]) => add(a, b));
            break;
        case 'len':
            add(...rel.seg);
            break;
        case 'perp':
        case 'parallel':
        case 'ratio':
            add(...rel.a, ...rel.b);
            break;
        case 'samePoint':
            add(rel.p);
            break;
        case 'all':
        case 'any':
            for (const r of rel.of) add(...factNames(r));
            break;
        case 'perpLinePlane':
        case 'parallelLinePlane':
            add(...rel.line, ...rel.plane);
            break;
        case 'parallelPlanes':
        case 'perpPlanes':
            add(...rel.a, ...rel.b);
            break;
        case 'coplanar':
            add(...rel.pts);
            break;
        case 'angle':
            add(...rel.pts);
            break;
        case 'midpoint':
            add(rel.m, rel.a, rel.b);
            break;
    }
    return [...s];
}
