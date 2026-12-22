// Dựng tài liệu hình học từ dữ kiện đã đọc (và người dùng đã duyệt).
// Mọi đối tượng là phép dựng thật (trung điểm, hình chiếu, giao điểm…), không đặt tọa độ "cho đẹp".

import { addTemplateSolid, COLORS, DocDraft } from '../geometry-core/doc';
import { evaluateDoc } from '../geometry-core/evaluate';
import { emptyDoc, type Def, type Fact, type FactRel, type GeoDoc, type Id, type MeasureKind } from '../geometry-core/types';
import { cross, dist, len, sub, type V3 } from '../geometry-core/vec3';
import { DISC } from './facts';
import { defaults, TEMPLATES } from '../solids/templates';
import { measureName } from '../tools/tools';
import { UNSURE } from '../relations/goals';
import { checkFact } from '../relations/relations';
import { isLn, isPl, isPt, type Eq, type Geo, type PConstruction, type PPlaneDef, type ParsedProblem, type PProof, type PQuestion, type PRef } from './problem';
import { namesOf } from './solve';
import { editedParams, questionText, shownFacts } from './words';

export interface BuildResult {
    doc: GeoDoc;
    select: Id[];
    notes: string[];
    /** phép đo trả lời từng câu hỏi (cùng thứ tự với questions; null nếu câu đó không tạo phép đo) */
    answers: (Id | null)[];
    /** câu nào, mệnh đề nào có kết quả phụ thuộc số liệu minh họa */
    unsure: boolean[];
    unsureGoals: boolean[];
    /** điều cần chứng minh, mệnh đề đúng/sai (cùng thứ tự với proofs) và cách kiểm tra trên hình */
    goals: Fact[];
}

const AUX = { color: COLORS.aux };
const PREFIX: Record<string, string> = { used: '', derived: 'Suy ra: ', illustrative: 'Minh họa (đề chưa cho): ', unsupported: 'Chưa dùng: ', info: '' };

export function buildProblem(P: ParsedProblem): BuildResult {
    return build(P, dependsOnIllustration(P));
}

interface Unsure {
    answers: boolean[];
    goals: boolean[];
}

/**
 * Câu hỏi, mệnh đề nào có kết quả đổi theo các giá trị minh họa (đề không cho): dựng lại với giá trị minh họa khác rồi so sánh.
 * Người dùng đã tự chỉnh tham số thì số liệu là của họ, không cần nhắc nữa.
 */
export function dependsOnIllustration(P: ParsedProblem): Unsure {
    const { alt } = P;
    if (!alt || (!P.questions.length && !P.proofs.length) || editedParams(P).length) return { answers: P.questions.map(() => false), goals: P.proofs.map(() => false) };
    const values = (p: ParsedProblem) => {
        const b = build(p, { answers: [], goals: [] });
        const { computed } = evaluateDoc(b.doc);
        return {
            answers: b.answers.map((id) => {
                const c = id ? computed[id] : undefined;
                return c?.k === 'measure' && c.result.ok ? c.result.value : null;
            }),
            goals: b.goals.map((g) => checkFact(b.doc, computed, g).status)
        };
    };
    const a = values(P),
        b = values({ ...P, template: alt.template, params: alt.params, labels: alt.labels, names: alt.names, constructions: alt.constructions });
    return {
        answers: a.answers.map((x, i) => (x === null || b.answers[i] === null ? false : Math.abs(x - b.answers[i]!) > 1e-6 * Math.max(1, Math.abs(x)))),
        goals: a.goals.map((x, i) => x !== b.goals[i])
    };
}

function build(P: ParsedProblem, unsure: Unsure): BuildResult {
    const dr = new DocDraft(emptyDoc(P.title));
    dr.doc.settings.unitSymbol = P.unit;
    dr.doc.problem = P.raw;
    const notes: string[] = [];
    const select: Id[] = [];
    let solid: Id | null = null;
    let labels: string[] = [];
    let base: string[] = [];
    let apex: string | null = null;

    // ---- khối chính
    if (P.template && TEMPLATES[P.template]) {
        const T = TEMPLATES[P.template];
        const p = { ...defaults(T), ...P.params };
        const r = addTemplateSolid(dr, P.template, p, { labels: P.labels, names: P.names });
        solid = r.solid;
        const d = dr.doc.objects[solid].def as Extract<Def, { type: 'template' }>;
        labels = d.labels;
        if (P.template === 'tetra-regular') [base, apex] = [labels.slice(0, 3), labels[3]];
        else if (P.template === 'pyramid' || P.template.startsWith('tetra')) [base, apex] = [labels.slice(1), labels[0]];
        else if (['prism', 'cube', 'cuboid', 'frustum'].includes(P.template)) [base, apex] = [labels.slice(0, labels.length / 2), labels[labels.length / 2]];
        select.push(solid);
    }

    // ---- điểm tọa độ
    const coordIds: Id[] = [];
    for (const c of P.constructions) if (c.kind === 'coords' && !dr.byName(c.name)) coordIds.push(dr.add('point', { type: 'coords', x: c.x, y: c.y, z: c.z }, { name: c.name }));
    if (!solid && coordIds.length) {
        const names = coordIds.map((id) => dr.doc.objects[id].name);
        labels = names;
        if (coordIds.length >= 4 && spatial(coordIds.slice(0, 8))) {
            solid = dr.add('solid', { type: 'hull', pts: coordIds.slice(0, 8) }, { name: names.slice(0, 8).join('') });
            select.push(solid);
            // cạnh của tứ diện (bốn điểm)
            if (coordIds.length === 4) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) dr.segment(coordIds[i], coordIds[j], { group: solid });
            [base, apex] = [names.slice(0, 3), names[3]];
        } else if (coordIds.length === 3) {
            select.push(dr.add('polygon', { type: 'polygon', pts: coordIds }, { name: `Tam giác ${names.join('')}` }));
            for (let i = 0; i < 3; i++) dr.segment(coordIds[i], coordIds[(i + 1) % 3]);
            base = names;
        } else if (coordIds.length === 2) dr.segment(coordIds[0], coordIds[1]);
    }
    for (const pl of P.planes) dr.add('plane', { type: 'planeEq', a: pl.eq[0], b: pl.eq[1], c: pl.eq[2], d: pl.eq[3] }, { name: pl.name });

    // ---- vị trí hiện tại của các điểm (để không vẽ trùng nét, không chọn ba điểm thẳng hàng làm mặt phẳng)
    function place(): (id: Id) => V3 | null {
        const { computed } = evaluateDoc(dr.doc);
        return (id) => {
            const c = computed[id];
            return c?.k === 'point' ? c.p : null;
        };
    }
    function spatial(ids: Id[]): boolean {
        const at = place();
        const q = ids.map(at);
        if (q.some((x) => !x)) return false;
        const p = q as V3[];
        let best = 0;
        for (let i = 1; i < p.length; i++) for (let j = i + 1; j < p.length; j++) for (let k = j + 1; k < p.length; k++) best = Math.max(best, Math.abs(dot3(sub(p[i], p[0]), cross(sub(p[j], p[0]), sub(p[k], p[0])))));
        return best > 1e-9;
    }
    /** đoạn ab đã nằm trên một đoạn có sẵn */
    function drawn(a: Id, b: Id): boolean {
        const at = place();
        const [p, q] = [at(a), at(b)];
        if (!p || !q) return false;
        const on = (x: V3, u: V3, v: V3) => Math.abs(dist(x, u) + dist(x, v) - dist(u, v)) < 1e-9 * Math.max(1, dist(u, v));
        return dr.doc.order.some((id) => {
            const o = dr.doc.objects[id];
            if (o?.kind !== 'segment' || !o.visible || o.def.type !== 'through') return false;
            const [u, v] = [at(o.def.a), at(o.def.b)];
            return !!u && !!v && on(p, u, v) && on(q, u, v);
        });
    }

    // ---- tra cứu theo tên
    const pt = (n: string): Id | null => {
        const id = dr.byName(n);
        if (id && dr.doc.objects[id].kind === 'point') return id;
        notes.push(`Hình chưa có điểm ${n}`);
        return null;
    };
    const pts = (names: string[]): Id[] | null => {
        const ids = names.map(pt);
        return ids.every(Boolean) ? (ids as Id[]) : null;
    };
    /** nối hai điểm nếu trên hình chưa có nét nào */
    let quiet = false;
    const link = (a: Id, b: Id, dashed = false) => {
        if (!quiet && a !== b && !dr.segmentBetween(a, b) && !drawn(a, b)) dr.segment(a, b, { style: { ...AUX, ...(dashed ? { dashed: true } : {}) } });
    };
    const lineOf = (a: string, b: string): Id | null => {
        const [A, B] = [pt(a), pt(b)];
        if (!A || !B || A === B) return null;
        return dr.segment(A, B, { style: AUX });
    };
    const planes = new Map<string, Id>();
    const planeOf = (names: string[]): Id | null => {
        const ids = pts(names);
        if (!ids || ids.length < 3) return null;
        const key = [...names].sort().join(',');
        const hit = planes.get(key);
        if (hit) return hit;
        const label = `(${names.join('')})`;
        // mẫu khối có thể đã tạo sẵn mặt phẳng cùng tên: dùng lại, tránh tên "(ABC1)"
        const same = dr.byName(label);
        if (same && dr.doc.objects[same].kind === 'plane') {
            planes.set(key, same);
            return same;
        }
        const at = place();
        let [i, j, k] = [0, 1, 2];
        if (ids.length > 3) {
            const q = ids.map(at);
            const flat = (x: V3 | null, y: V3 | null, z: V3 | null) => !x || !y || !z || len(cross(sub(y, x), sub(z, x))) < 1e-9 * dist(x, y) * dist(x, z);
            for (k = 2; k < ids.length - 1 && flat(q[i], q[j], q[k]); k++);
        }
        const id = dr.add('plane', { type: 'plane3', a: ids[i], b: ids[j], c: ids[k] }, { name: label, visible: false, aux: true });
        planes.set(key, id);
        // mặt phẳng cắt ngang khối, ví dụ (SBD), (AMN): vẽ các cạnh còn thiếu để thấy được mặt phẳng
        if (names.length === 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) link(ids[a], ids[b]);
        return id;
    };
    /** hình nón, hình trụ: trục nối tâm đáy với đỉnh (tâm đáy kia) */
    const isDisc = P.template === 'cone' || P.template === 'cylinder';
    const axis = (): Id | null => lineOf(labels[0], labels[1]);
    let disc: Id | null = null;
    const baseRef = (): Id | null => {
        if (base.length >= 3) return planeOf(base);
        if (isDisc) {
            // có dây cung AB của đáy thì gọi mặt đáy là (OAB)
            const B = P.constructions.find((c) => c.kind === 'turn' && c.p === labels[2] && c.deg !== 180);
            if (B) return planeOf([labels[0], labels[2], B.name]);
            const l = axis();
            return (disc ??= l && dr.add('plane', { type: 'planePerpLine', p: dr.byName(labels[0])!, line: l }, { name: `(${labels[0]})`, visible: false, aux: true }));
        }
        notes.push('Không xác định được mặt đáy');
        return null;
    };
    const named = (name: string): Id | null => {
        const id = dr.byName(name);
        if (id && dr.doc.objects[id].kind === 'plane') return id;
        const d = P.planeDefs.find((x) => x.name === name);
        const made = d ? planeDef(d.def, name) : null;
        if (!made) notes.push(`Chưa xác định được mặt phẳng ${name}`);
        return made;
    };
    const resolve = (r: PRef): Id | null => {
        switch (r.type) {
            case 'point':
                return pt(r.name);
            case 'line':
                return lineOf(r.a, r.b);
            case 'plane':
                return planeOf(r.pts);
            case 'base':
                return baseRef();
            case 'solid':
                return solidRef(r.name);
            case 'named':
                return named(r.name);
        }
    };
    /** đường phụ qua điểm p song song với ab */
    const parallelTo = (p: Id, ab: [string, string]): Id | null => {
        const l = lineOf(ab[0], ab[1]);
        return l && dr.add('line', { type: 'parallel', p, ref: l }, { visible: false, aux: true });
    };
    function planeDef(d: PPlaneDef, name: string): Id | null {
        const add = (def: Def) => dr.add('plane', def, { name });
        switch (d.kind) {
            case 'points': {
                const ids = pts(d.pts);
                return ids && ids.length >= 3 ? add({ type: 'plane3', a: ids[0], b: ids[1], c: ids[2] }) : null;
            }
            case 'perpLine': {
                const p = pt(d.p),
                    l = lineOf(d.line[0], d.line[1]);
                return p && l && add({ type: 'planePerpLine', p, line: l });
            }
            case 'parallel': {
                const p = pt(d.p),
                    q = resolve(d.plane);
                return p && q && add({ type: 'planeParallel', p, ref: q });
            }
            case 'lineParallel': {
                const p = pt(d.line[0]),
                    l = lineOf(d.line[0], d.line[1]);
                const m = p && parallelTo(p, d.par);
                return l && m && add({ type: 'plane2Lines', a: l, b: m });
            }
            case 'pointParallel': {
                const p = pt(d.p);
                const l = p && parallelTo(p, d.l1),
                    m = p && parallelTo(p, d.l2);
                return l && m && add({ type: 'plane2Lines', a: l, b: m });
            }
            case 'linePerp': {
                const l = lineOf(d.line[0], d.line[1]),
                    q = resolve(d.plane);
                return l && q && add({ type: 'planePerpPlane', line: l, plane: q });
            }
        }
    }
    const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
    function solidRef(name: string): Id | null {
        const ns = namesOf(name);
        if (ns.length < 4 || sameSet(ns, labels)) return solid;
        const ex = dr.byName(name);
        if (ex && dr.doc.objects[ex].kind === 'solid') return ex;
        // khối con: bao lồi của các điểm có tên (ví dụ S.AMN, MABC)
        const ids = pts(ns);
        return ids && dr.add('solid', { type: 'hull', pts: ids }, { name, style: { color: '#c7b8f5', opacity: 0.35 } });
    }

    // ---- phép dựng điểm
    const point = (name: string, def: Def): Id => {
        const id = dr.add('point', def, { name, style: AUX });
        select.push(id);
        return id;
    };
    const construct = (c: PConstruction) => {
        switch (c.kind) {
            case 'midpoint': {
                const [a, b] = [pt(c.a), pt(c.b)];
                if (!a || !b) return;
                link(a, b);
                return point(c.name, { type: 'midpoint', a, b });
            }
            case 'ratio': {
                const [a, b] = [pt(c.a), pt(c.b)];
                if (!a || !b) return;
                link(a, b);
                const M = point(c.name, { type: 'ratio', a, b, k: Math.round(c.k * 1e12) / 1e12 });
                if (c.k > 1) link(b, M, true);
                if (c.k < 0) link(a, M, true);
                return M;
            }
            case 'centroid': {
                const ids = pts(c.pts);
                return ids && point(c.name, { type: 'centroid', pts: ids });
            }
            case 'triCenter': {
                const ids = pts(c.pts);
                return ids && point(c.name, { type: 'triCenter', which: c.which, a: ids[0], b: ids[1], c: ids[2] });
            }
            case 'center': {
                const ns = c.of ? namesOf(c.of) : base;
                if (ns.length > 4 && solid && sameSet(ns, labels)) return point(c.name, { type: 'centerOf', obj: solid });
                const ids = pts(ns);
                if (!ids || ids.length < 3) return;
                if (ids.length === 4) {
                    const [d1, d2] = [dr.segment(ids[0], ids[2], { style: AUX }), dr.segment(ids[1], ids[3], { style: AUX })];
                    return point(c.name, { type: 'intersect', a: d1, b: d2 });
                }
                return point(c.name, { type: 'centroid', pts: ids });
            }
            case 'project': {
                const p = pt(c.p),
                    t = resolve(c.target);
                if (!p || !t) return;
                const H = point(c.name, { type: 'project', p, target: t });
                link(p, H);
                // chân đường vuông góc nằm ngoài đoạn thẳng: kéo dài bằng nét đứt
                if (c.target.type === 'line') {
                    const at = place();
                    const [h, a, b] = [H, pt(c.target.a)!, pt(c.target.b)!].map(at);
                    if (h && a && b) {
                        const k = dot3(sub(h, a), sub(b, a)) / dot3(sub(b, a), sub(b, a));
                        if (k < -1e-9) link(pt(c.target.a)!, H, true);
                        if (k > 1 + 1e-9) link(pt(c.target.b)!, H, true);
                    }
                }
                return H;
            }
            case 'intersect': {
                const [l1, l2] = [lineOf(c.l1[0], c.l1[1]), lineOf(c.l2[0], c.l2[1])];
                return l1 && l2 && point(c.name, { type: 'intersect', a: l1, b: l2 });
            }
            case 'linePlane': {
                const l = lineOf(c.l[0], c.l[1]),
                    q = resolve(c.plane);
                return l && q && point(c.name, { type: 'intersect', a: l, b: q });
            }
            case 'reflect': {
                const p = pt(c.p),
                    t = resolve(c.across);
                if (!p || !t) return;
                const R = point(c.name, { type: 'reflect', p, across: t });
                link(p, R, true);
                return R;
            }
            case 'turn': {
                const p = pt(c.p),
                    l = axis();
                return p && l && point(c.name, { type: 'rotate', p, axis: l, angle: Math.round(c.deg * 1e10) / 1e10 });
            }
            case 'lift': {
                const p = pt(c.p);
                if (!p) return;
                const H = point(c.name, { type: 'translate', p, axis: 'z', dist: c.d });
                link(p, H);
                return H;
            }
            case 'ring': {
                const [o, h, pl] = [pt(c.o), pt(c.h), named(c.plane)];
                if (!o || !h || !pl || !solid) return;
                const k = dr.add('circle', { type: 'spherePlane', sphere: solid, plane: pl }, { name: ['(C)', '(T)', '(K)', '(L)'].find((n) => !dr.byName(n)) ?? '(C)', style: AUX });
                select.push(k);
                const M = point(c.name, { type: 'onPath', path: k, t: 0 });
                link(h, M);
                link(o, M);
                return M;
            }
            case 'shift': {
                const [p, a, b] = [pt(c.p), pt(c.from), pt(c.to)];
                if (!p || !a || !b) return;
                const vec = dr.add('vector', { type: 'vec2', a, b }, { name: `${c.from}${c.to}`, visible: false, aux: true });
                const M = point(c.name, { type: 'translate', p, vec });
                link(p, M);
                return M;
            }
        }
    };
    /** đa giác qua các điểm có tên, dùng lại nếu đã vẽ */
    const polygon = (names: string[]): Id | null => {
        const ids = pts(names);
        if (!ids || ids.length < 3) return null;
        const ex = dr.byName(names.join(''));
        if (ex && dr.doc.objects[ex].kind === 'polygon') return ex;
        ids.forEach((id, k) => link(id, ids[(k + 1) % ids.length]));
        return dr.add('polygon', { type: 'polygon', pts: ids }, { name: names.join('') });
    };
    for (const c of P.constructions) {
        // tâm đáy, chân đường cao… do mẫu khối dựng sẵn
        if (c.kind === 'coords' || dr.byName(c.name)) continue;
        construct(c);
    }
    for (const f of P.faces ?? []) polygon(f);
    for (const d of P.planeDefs) {
        const id = named(d.name);
        // thiết diện đã tô: không cần tô thêm cả mặt phẳng
        if (id && d.def.kind === 'points' && (P.faces ?? []).some((f) => (d.def as { pts: string[] }).pts.every((x) => f.includes(x)))) dr.set(id, { visible: false, aux: true });
    }

    // ---- câu hỏi → phép đo
    const measure = (what: MeasureKind, refs: Id[], q: PQuestion, i: number, opts?: Record<string, unknown>): Id =>
        dr.add('measure', { type: 'measure', what, refs, ...(opts || q.round !== undefined ? { opts: { ...opts, ...(q.round !== undefined ? { round: q.round } : {}) } } : {}) }, { name: measureName(dr, what, refs, opts), caption: up(unsure.answers[i] ? `${q.text} (${UNSURE})` : q.text) });
    /** mặt cầu ngoại tiếp hoặc nội tiếp của một khối */
    const sphereOf = (s: Id, which: 'circum' | 'in'): Id | null => {
        const o = dr.doc.objects[s];
        const names = ['(S)', '(T)', '(C)', '(K)'];
        const opts = { name: names.find((n) => !dr.byName(n) && !dr.byName(n[1])) ?? '(S)', caption: `Mặt cầu ${which === 'in' ? 'nội' : 'ngoại'} tiếp ${o.name}` };
        const round = P.template && ['cone', 'cylinder', 'cone-frustum'].includes(P.template) && s === solid;
        if (!round) {
            if (which === 'in') return dr.add('sphere', { type: 'insphere', solid: s }, opts);
            const v = o.def.type === 'hull' ? o.def.pts : pts(labels);
            return v && dr.add('sphere', { type: 'circumsphere', pts: v }, opts);
        }
        // khối tròn xoay: tâm mặt cầu nằm trên trục, tìm trong thiết diện qua trục
        const hide = { visible: false, aux: true };
        const O = dr.byName(labels[0])!;
        const I = ['I', 'J', 'K', 'E'].find((n) => !dr.byName(n)) ?? 'I';
        if (P.template === 'cone') {
            const [S, A] = [dr.byName(labels[1])!, dr.byName(labels[2])!];
            const B = dr.add('point', { type: 'reflect', p: A, across: O }, { name: 'B', ...hide });
            const c = point(I, { type: 'triCenter', which, a: S, b: A, c: B });
            return dr.add('sphere', { type: 'sphereCP', center: c, p: which === 'in' ? O : S }, opts);
        }
        if (P.template === 'cylinder') {
            const p = { ...defaults(TEMPLATES.cylinder), ...P.params };
            if (which === 'in' && Math.abs(p.h - 2 * p.r) > 1e-9 * p.h) {
                notes.push('Hình trụ này không có mặt cầu nội tiếp (chiều cao khác đường kính đáy)');
                return null;
            }
            const c = point(I, { type: 'midpoint', a: O, b: dr.byName(labels[1])! });
            return dr.add('sphere', { type: 'sphereCP', center: c, p: which === 'in' ? O : dr.byName(labels[2])! }, opts);
        }
        return null;
    };
    const answer = (q: PQuestion, i: number): Id | null => {
        const fn = 'fn' in q && q.fn ? { fn: q.fn } : undefined;
        switch (q.kind) {
            case 'distance':
            case 'angle': {
                const [a, b] = [resolve(q.a), resolve(q.b)];
                return a && b && measure(q.kind, [a, b], q, i, fn);
            }
            case 'angle3': {
                const ids = pts(q.pts);
                if (!ids) return null;
                link(ids[0], ids[1]);
                link(ids[1], ids[2]);
                return measure('angle3', ids, q, i, fn);
            }
            case 'dihedral': {
                const ids = pts([...q.edge, q.p, q.q]);
                if (!ids) return null;
                link(ids[0], ids[1]);
                for (const x of ids.slice(2)) for (const e of ids.slice(0, 2)) link(x, e);
                return measure('dihedral', ids, q, i, fn);
            }
            case 'volume': {
                const s = q.of ? resolve(q.of) : solid;
                return s && measure('volume', [s], q, i);
            }
            case 'ratio': {
                const [a, b] = [q.a ? resolve(q.a) : solid, q.b ? resolve(q.b) : solid];
                return a && b && a !== b ? measure('ratio', [a, b], q, i) : null;
            }
            case 'surface':
                return solid && measure('surface', [solid], q, i, q.which === 'lateral' ? { which: 'lateral' } : undefined);
            case 'area': {
                const pg = polygon(q.pts);
                return pg && measure('area', [pg], q, i);
            }
            case 'length': {
                const l = lineOf(q.a, q.b);
                return l && measure('length', [l], q, i);
            }
            case 'height': {
                if (P.template && ['cone', 'cylinder', 'cone-frustum'].includes(P.template)) {
                    const l = lineOf(labels[0], labels[1]);
                    return l && measure('length', [l], q, i);
                }
                const [a, b] = [apex ? pt(apex) : null, baseRef()];
                return a && b && measure('distance', [a, b], q, i);
            }
            case 'section': {
                const pl = resolve(q.plane);
                if (!pl || !solid) return null;
                // thiết diện thay cho mặt phẳng: không cần tô thêm cả mặt phẳng
                dr.set(pl, { visible: false, aux: true });
                const sec = dr.add('section', { type: 'section', solid, plane: pl }, { name: `Thiết diện ${dr.doc.objects[pl].name}`, caption: q.text });
                return measure('area', [sec], q, i);
            }
            case 'sphere': {
                const s = q.of ? resolve(q.of) : solid;
                const ball = s && sphereOf(s, q.which);
                if (!s || !ball) return null;
                if (q.what === 'area') return measure('area', [ball], q, i);
                if (q.what === 'volume') return measure('volume', [ball], q, i);
                const round = dr.doc.objects[ball].def.type === 'sphereCP';
                return measure('radius', [round ? ball : s], q, i, round ? undefined : { which: q.which });
            }
            case 'planeEq': {
                const pl = resolve(q.plane);
                if (!pl) return null;
                dr.set(pl, { visible: true, aux: false });
                return measure('equation', [pl], q, i);
            }
        }
    };
    // ---- điều cần chứng minh, mệnh đề: quan hệ kiểm tra được trên hình; nêu giá trị thì đo rồi so sánh
    const refOf = (g: Geo): PRef => (isPt(g) ? { type: 'point', name: g.p } : isLn(g) ? { type: 'line', a: g.l[0], b: g.l[1] } : g.pl.includes(DISC) ? { type: 'base' } : { type: 'plane', pts: g.pl });
    const asked = (q: Omit<PQuestion, 'text'>, label: string | undefined): Id | null => {
        const text = questionText(q as PQuestion, P.title);
        return answer({ ...q, text: label ? `${label}) ${text}` : text } as PQuestion, -1);
    };
    const same = (two: [PQuestion, PQuestion], label: string | undefined): FactRel | null => {
        const [a, b] = two.map((q) => asked(q, label));
        return a && b ? { rel: 'sameValue', a, b } : null;
    };
    const anyOf = (list: (FactRel | null)[][]): FactRel | null => {
        const ok = list.filter((x): x is FactRel[] => x.length > 0 && x.every(Boolean)).map((x): FactRel => (x.length > 1 ? { rel: 'all', of: x } : x[0]));
        return ok.length ? { rel: 'any', of: ok } : null;
    };
    function check(e: Eq, p: PProof): FactRel | null {
        const rad = (deg: number) => (deg * Math.PI) / 180;
        const fn = p.fn ? { fn: p.fn } : {};
        const value = (q: Omit<PQuestion, 'text'> & { kind: PQuestion['kind'] }, v: number): FactRel | null => {
            const id = asked(q, p.label);
            return id ? { rel: 'value', id, value: v, ...(p.tol !== undefined ? { tol: 'deg' in e ? rad(p.tol) : p.tol } : {}) } : null;
        };
        const draw = (...segs: [string, string][]) => segs.every(([a, b]) => lineOf(a, b));
        switch (e.k) {
            case 'perp':
            case 'par':
                for (const g of [e.a, e.b]) if (!isPt(g) && !resolve(refOf(g))) return null;
                return relation(e.k, e.a, e.b);
            case 'len':
                return value({ kind: 'length', a: e.s[0], b: e.s[1] } as never, e.v);
            case 'rel':
                return draw(e.s, e.u) ? (e.r === 1 ? { rel: 'equalLen', segs: [e.s, e.u] } : { rel: 'ratio', a: e.s, b: e.u, k: e.r }) : null;
            case 'angle3':
                if (e.deg === 90) return draw([e.p[0], e.p[1]], [e.p[1], e.p[2]]) ? { rel: 'angle', pts: e.p, deg: 90 } : null;
                return value({ kind: 'angle3', pts: e.p, ...fn } as never, rad(e.deg));
            case 'angle':
                return value({ kind: 'angle', a: refOf(e.a), b: refOf(e.b), ...fn } as never, rad(e.deg));
            case 'dihedral':
                return value({ kind: 'dihedral', edge: e.e, p: e.p, q: e.q, ...fn } as never, rad(e.deg));
            case 'dist':
                return value({ kind: 'distance', a: refOf(e.a), b: refOf(e.b) } as never, e.v);
            case 'vol':
                return value({ kind: 'volume', of: e.pts ? { type: 'solid', name: e.pts.join('') } : null } as never, e.v);
            case 'volRatio': {
                const of = (x: string[] | null) => (x ? { type: 'solid', name: x.join('') } : null);
                return value({ kind: 'ratio', a: of(e.a), b: of(e.b) } as never, e.r);
            }
            case 'area':
                return value({ kind: 'area', pts: e.pts } as never, e.v);
            case 'surface':
                return value({ kind: 'surface', which: e.which } as never, e.v);
            case 'circumR':
                return value({ kind: 'sphere', which: 'circum', what: 'radius', of: null } as never, e.v);
            case 'param':
                return e.key === 'h' ? value({ kind: 'height' } as never, e.v) : null;
            case 'is': {
                if (!pt(e.name)) return null;
                if (e.c.kind === 'midpoint') return draw([e.c.a, e.c.b]) ? { rel: 'midpoint', m: e.name, a: e.c.a, b: e.c.b } : null;
                // dựng ngầm điểm theo định nghĩa rồi xem có trùng không
                quiet = true;
                const n = select.length;
                const id = construct({ ...e.c, name: `${e.name}*` });
                select.splice(n);
                quiet = false;
                if (!id) return null;
                dr.set(id, { visible: false, aux: true });
                return { rel: 'samePoint', p: e.name, q: id };
            }
            default:
                return null;
        }
    }

    const answers = P.questions.map((q, i) => {
        const id = answer(q, i);
        if (!id) notes.push(`Chưa dựng được: ${q.text}`);
        return id;
    });
    // ---- dữ kiện của đề (Inspector hiển thị nguồn gốc và kiểm tra lại bằng tọa độ)
    // dòng ghi giá trị một tham số khối gắn với khối: sửa khối thì dòng đó được bỏ
    const facts: Fact[] = shownFacts(P).map((f) => ({ text: `${PREFIX[f.status] ?? ''}${f.text}${f.note ? ` — ${f.note}` : ''}`, source: 'problem', ...(f.param && solid ? { of: solid } : {}) }));
    const goals: Fact[] = P.proofs.map((p, i) => {
        const rels = p.same ? [same(p.same, p.label)] : [...p.eqs.map((e) => check(e, p)), ...(p.alts ? [anyOf(p.alts.map((x) => x.map((e) => check(e, p))))] : [])];
        const ok = rels.length > 0 && rels.every((r): r is FactRel => !!r);
        const tail = unsure.goals[i] ? ` (${UNSURE.replace('đáp số', 'kết quả')})` : '';
        return {
            text: `${p.label ? `${p.label}) ${p.text}` : `Cần chứng minh: ${p.text}`}${tail}`,
            source: 'problem',
            goal: p.label ? 'claim' : 'proof',
            ...(ok ? { check: rels.length > 1 ? { rel: 'all', of: rels } : rels[0] } : {})
        };
    });
    dr.doc.facts.push(...facts, ...goals);
    return { doc: dr.done(), select, notes: [...new Set(notes)], answers, unsure: unsure.answers, goals, unsureGoals: unsure.goals };
}

/** viết hoa chữ đầu, trừ nhãn mệnh đề: "b) Góc giữa…" */
const up = (s: string) => (/^\S{1,3}\) /.test(s) ? s : s && s[0].toUpperCase() + s.slice(1));
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** vuông góc, song song → quan hệ kiểm tra được bằng tọa độ */
function relation(rel: 'perp' | 'par', a: Geo, b: Geo): FactRel | null {
    const three = (g: Geo) => (isPl(g) ? (g.pl.slice(0, 3) as [string, string, string]) : null);
    if (isLn(a) && isLn(b)) return { rel: rel === 'perp' ? 'perp' : 'parallel', a: a.l, b: b.l };
    const [l, p] = isLn(a) ? [a.l, three(b)] : isLn(b) ? [b.l, three(a)] : [null, null];
    if (l && p) return { rel: rel === 'perp' ? 'perpLinePlane' : 'parallelLinePlane', line: l, plane: p };
    const [x, y] = [three(a), three(b)];
    if (x && y) return { rel: rel === 'perp' ? 'perpPlanes' : 'parallelPlanes', a: x, b: y };
    return null;
}
