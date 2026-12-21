// Kịch bản trình chiếu: biến một dự án (hình + phép đo) thành các "cảnh" có thời lượng,
// mỗi cảnh vẽ dần một phần hình (cạnh đáy → đỉnh & cạnh bên → mặt) và hiện lời giải từng bước.
// Không bịa nội dung: chữ trong cảnh lấy từ đề bài, giả thiết của mẫu và kết quả của Geometry Engine.

import { answerHidden } from '../problems/exercise';
import { describe } from '../geometry-core/doc';
import type { ComputedMap, Fact, GeoDoc, Id } from '../geometry-core/types';
import { centroid, cross, dot, len, norm, sub, type V3 } from '../geometry-core/vec3';
import { factNames } from '../relations/relations';

export type BeatKind = 'draw' | 'pop' | 'fade' | 'label';

/** một chuyển động trong cảnh: các đối tượng `ids` hiện dần từ t0 tới t1 (giây, tính trong cảnh) */
export interface Beat {
    ids: Id[];
    kind: BeatKind;
    t0: number;
    t1: number;
}

/** lớp tô sáng vẽ chồng lên hình (không phải đối tượng của dự án) */
export type Highlight =
    | { type: 'seg'; a: V3; b: V3; t0: number }
    | { type: 'poly'; pts: V3[]; t0: number }
    | { type: 'right'; at: V3; u: V3; v: V3; t0: number };

export interface Shot {
    key: string;
    /** nhãn nhỏ phía trên tiêu đề ("Bước 2", "Câu 1"…) */
    kicker: string;
    title: string;
    /** đoạn văn (RichText, cho phép $…$) */
    text?: string;
    /** các dòng giả thiết / mô tả (RichText) */
    lines?: string[];
    /** phép đo trình bày trong cảnh: công thức, các bước, kết quả */
    measure?: Id;
    /** thời điểm hiện từng bước tính (giây, trong cảnh) */
    stepAt?: number[];
    /** thời điểm hiện kết quả */
    resultAt?: number;
    /** cảnh tổng kết: liệt kê các phép đo */
    summary?: Id[];
    /** đối tượng có mặt ngay từ đầu cảnh */
    show: Id[];
    beats: Beat[];
    highlights: Highlight[];
    /** thời lượng ở tốc độ 1× (giây) */
    dur: number;
}

const EPS = 1e-6;

function pointPos(computed: ComputedMap, id: Id): V3 | null {
    const c = computed[id];
    return c && c.k === 'point' ? c.p : null;
}

/** tên điểm xuất hiện trong một dòng giả thiết ($…$ hoặc quan hệ kiểm tra) */
function namesOfFact(f: Fact): Set<string> {
    if (f.check) return new Set(factNames(f.check));
    const out = new Set<string>();
    for (const m of f.text.matchAll(/\$([^$]+)\$/g)) for (const n of m[1].replace(/\\[a-zA-Z]+/g, ' ').matchAll(/[A-Z][′']*/g)) out.add(n[0].replace(/′/g, "'"));
    return out;
}

const norm2 = (s: string) =>
    s
        .replace(/\$/g, '')
        .replace(/^(Đáy|đáy)\s+/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

/** bỏ các dòng trùng ý (một dòng chứa trọn dòng kia) */
function dedupe(lines: string[]): string[] {
    const out: string[] = [];
    for (const l of lines) {
        const n = norm2(l);
        if (out.some((o) => norm2(o).includes(n) || n.includes(norm2(o)))) continue;
        out.push(l);
    }
    return out;
}

/** sắp các điểm đồng phẳng theo góc quanh tâm (để tô đa giác) */
export function orderPlanar(pts: V3[]): V3[] {
    if (pts.length < 3) return pts;
    const c = centroid(pts);
    let n: V3 = [0, 0, 0];
    for (let i = 0; i < pts.length && len(n) < EPS; i++) for (let j = i + 1; j < pts.length && len(n) < EPS; j++) n = cross(sub(pts[i], c), sub(pts[j], c));
    if (len(n) < EPS) return pts;
    n = norm(n);
    const e1 = norm(sub(pts[0], c));
    const e2 = cross(n, e1);
    return [...pts].sort((p, q) => Math.atan2(dot(sub(p, c), e2), dot(sub(p, c), e1)) - Math.atan2(dot(sub(q, c), e2), dot(sub(q, c), e1)));
}

interface Ctx {
    doc: GeoDoc;
    computed: ComputedMap;
    /** điểm có tên trong dự án → tọa độ */
    named: Map<string, V3>;
}

function namedPoints(doc: GeoDoc, computed: ComputedMap): Map<string, V3> {
    const m = new Map<string, V3>();
    for (const id of doc.order) {
        const o = doc.objects[id];
        const p = o?.kind === 'point' ? pointPos(computed, id) : null;
        if (p && o.name && !m.has(o.name)) m.set(o.name, p);
    }
    return m;
}

/** đa giác của mặt phẳng: các điểm có tên nằm trên mặt phẳng (n·x = c) */
function planePolygon(ctx: Ctx, n: V3, c: number, scaleR: number): V3[] {
    const pts = [...ctx.named.values()].filter((p) => Math.abs(dot(n, p) - c) < 1e-6 * Math.max(1, scaleR));
    return pts.length >= 3 ? orderPlanar(pts) : [];
}

/** tô sáng cho một dòng giả thiết có quan hệ kiểm tra được */
function factHighlights(ctx: Ctx, f: Fact, t0: number): Highlight[] {
    const P = (n: string) => ctx.named.get(n);
    const r = f.check;
    if (!r) return [];
    const out: Highlight[] = [];
    if (r.rel === 'perpLinePlane') {
        const [a, b] = r.line.map(P);
        const pl = r.plane.map(P);
        if (!a || !b || pl.some((x) => !x)) return [];
        const [p0, p1, p2] = pl as V3[];
        const n = norm(cross(sub(p1, p0), sub(p2, p0)));
        const c = dot(n, p0);
        const onPlane = (p: V3) => Math.abs(dot(n, p) - c) < 1e-6;
        const foot = onPlane(a) ? a : onPlane(b) ? b : null;
        const poly = planePolygon(ctx, n, c, 10);
        if (poly.length) out.push({ type: 'poly', pts: poly, t0 });
        out.push({ type: 'seg', a, b, t0 });
        if (foot) {
            const other = foot === a ? b : a;
            const q = poly.find((p) => len(sub(p, foot)) > 1e-6) ?? pl.find((p) => p && len(sub(p, foot)) > 1e-6);
            if (q) out.push({ type: 'right', at: foot, u: norm(sub(other, foot)), v: norm(sub(q, foot)), t0: t0 + 0.3 });
        }
    } else if (r.rel === 'perp') {
        const [a0, a1] = r.a.map(P);
        const [b0, b1] = r.b.map(P);
        if (!a0 || !a1 || !b0 || !b1) return [];
        out.push({ type: 'seg', a: a0, b: a1, t0 }, { type: 'seg', a: b0, b: b1, t0 });
        const shared = [a0, a1].find((p) => len(sub(p, b0)) < 1e-9 || len(sub(p, b1)) < 1e-9);
        if (shared) {
            const ua = len(sub(a0, shared)) < 1e-9 ? a1 : a0;
            const ub = len(sub(b0, shared)) < 1e-9 ? b1 : b0;
            out.push({ type: 'right', at: shared, u: norm(sub(ua, shared)), v: norm(sub(ub, shared)), t0: t0 + 0.3 });
        }
    } else if (r.rel === 'len') {
        const [a, b] = r.seg.map(P);
        if (a && b) out.push({ type: 'seg', a, b, t0 });
    } else if (r.rel === 'equalLen') {
        for (const [x, y] of r.segs) {
            const a = P(x),
                b = P(y);
            if (a && b) out.push({ type: 'seg', a, b, t0 });
        }
    }
    return out;
}

function segEnds(ctx: Ctx, id: Id): [V3, V3] | null {
    const c = ctx.computed[id];
    return c && c.k === 'line' && c.a && c.b ? [c.a, c.b] : null;
}

/** hai cảnh dựng một khối đa diện có cạnh riêng: đáy, rồi phần còn lại */
function solidShots(ctx: Ctx, solid: Id, stepNo: () => number): { shots: Shot[]; used: Id[] } | null {
    const { doc, computed } = ctx;
    const sc = computed[solid];
    if (!sc || sc.k !== 'solid' || !sc.poly) return null;
    const members = doc.order.filter((id) => doc.objects[id]?.group === solid);
    const vertices = members.filter((id) => doc.objects[id].kind === 'point' && pointPos(computed, id));
    const segs = members.filter((id) => doc.objects[id].kind === 'segment' && segEnds(ctx, id));
    if (vertices.length < 3 || segs.length < 3) return null;

    const pos = new Map(vertices.map((id) => [id, pointPos(computed, id)!]));
    const zs = [...pos.values()].map((p) => p[2]);
    const zmin = Math.min(...zs);
    const span = Math.max(1, Math.max(...zs) - zmin);
    const atBottom = (p: V3) => Math.abs(p[2] - zmin) < 1e-6 * span;
    const near = (p: V3, q: V3) => len(sub(p, q)) < 1e-9;
    const vertexAt = (p: V3) => vertices.find((v) => near(pos.get(v)!, p));

    let baseVerts = vertices.filter((v) => atBottom(pos.get(v)!));
    if (baseVerts.length < 3) {
        // không có mặt nằm ngang: lấy mặt có trọng tâm thấp nhất
        const faces = sc.poly.faces.map((f) => f.map((i) => sc.poly!.pts[i]));
        faces.sort((a, b) => centroid(a)[2] - centroid(b)[2]);
        baseVerts = faces[0].map((p) => vertexAt(p)).filter((v): v is Id => !!v);
    }
    const baseSet = new Set(baseVerts);
    const ends = (id: Id) => segEnds(ctx, id)!.map((p) => vertexAt(p));
    const baseSegs = segs.filter((id) => ends(id).every((v) => v && baseSet.has(v)));
    if (baseSegs.length < 3) return null;

    // đi vòng quanh đáy, bắt đầu từ đỉnh có tên nhỏ nhất (thường là A)
    const name = (v: Id) => doc.objects[v].name;
    const chain: Id[] = [];
    const segOrder: Id[] = [];
    let cur = [...baseVerts].sort((a, b) => name(a).localeCompare(name(b)))[0];
    const left = new Set(baseSegs);
    chain.push(cur);
    while (left.size) {
        const next = [...left].filter((s) => ends(s).includes(cur)).sort((a, b) => name(ends(a).find((v) => v !== cur)!).localeCompare(name(ends(b).find((v) => v !== cur)!)))[0];
        if (!next) break;
        left.delete(next);
        segOrder.push(next);
        const other = ends(next).find((v) => v !== cur)!;
        if (other !== chain[0]) chain.push(other);
        cur = other;
    }
    segOrder.push(...left);
    for (const v of baseVerts) if (!chain.includes(v)) chain.push(v);

    const baseNames = new Set(chain.map(name));
    const baseLabel = chain.map(name).join('');
    const templateFacts = doc.facts.filter((f) => f.of === solid && f.source !== 'problem');
    const baseFacts = templateFacts.filter((f) => [...namesOfFact(f)].every((n) => baseNames.has(n)));
    const restFacts = templateFacts.filter((f) => !baseFacts.includes(f));

    // cảnh 1: đáy
    const b: Beat[] = [];
    let t = 0.5;
    chain.forEach((v, i) => {
        b.push({ ids: [v], kind: 'pop', t0: t, t1: t + 0.35 });
        if (segOrder[i]) b.push({ ids: [segOrder[i]], kind: 'draw', t0: t + 0.15, t1: t + 0.7 });
        t += 0.55;
    });
    for (const s of segOrder.slice(chain.length)) {
        b.push({ ids: [s], kind: 'draw', t0: t, t1: t + 0.5 });
        t += 0.4;
    }
    const baseLines = dedupe(baseFacts.map((f) => f.text)).slice(0, 3);
    const hl1: Highlight[] = [];
    let th = t + 0.4;
    for (const f of baseFacts.filter((f) => f.check?.rel === 'perp').slice(0, 2)) {
        hl1.push(...factHighlights(ctx, f, th));
        th += 0.6;
    }
    const s1: Shot = {
        key: `${solid}:base`,
        kicker: `Bước ${stepNo()}`,
        title: `Dựng đáy ${baseLabel}`,
        lines: baseLines.length ? baseLines : undefined,
        show: [solid],
        beats: b,
        highlights: hl1,
        dur: Math.max(t + 2.2, th + 1.6)
    };

    // cảnh 2: các đỉnh còn lại, cạnh còn lại, rồi hiện mặt
    const restVerts = vertices.filter((v) => !baseSet.has(v)).sort((a, b) => pos.get(a)![2] - pos.get(b)![2] || name(a).localeCompare(name(b)));
    const zKey = (id: Id) => {
        const [p, q] = segEnds(ctx, id)!;
        return [Math.min(p[2], q[2]), Math.max(p[2], q[2])];
    };
    const restSegs = segs
        .filter((s) => !baseSegs.includes(s))
        .sort((a, b) => {
            const [a0, a1] = zKey(a),
                [b0, b1] = zKey(b);
            return a0 - b0 || a1 - b1 || doc.objects[a].name.localeCompare(doc.objects[b].name);
        });
    const b2: Beat[] = [];
    t = 0.5;
    for (const v of restVerts) {
        b2.push({ ids: [v], kind: 'pop', t0: t, t1: t + 0.4 });
        t += 0.35;
    }
    t += 0.15;
    for (const s of restSegs) {
        b2.push({ ids: [s], kind: 'draw', t0: t, t1: t + 0.6 });
        t += 0.32;
    }
    t += 0.4;
    b2.push({ ids: [solid], kind: 'fade', t0: t, t1: t + 1.0 });
    t += 1.0;
    const hl2: Highlight[] = [];
    th = t - 0.6;
    const shownFacts = restFacts.filter((f) => f.check && ['perpLinePlane', 'perp', 'len'].includes(f.check.rel)).slice(0, 3);
    for (const f of shownFacts) {
        hl2.push(...factHighlights(ctx, f, th));
        th += 0.9;
    }
    const apexNames = restVerts.map(name);
    const title = restVerts.length === 1 ? `Dựng đỉnh ${apexNames[0]} và các cạnh bên` : restVerts.length > 1 ? `Dựng ${apexNames.join(', ')} và các cạnh còn lại` : 'Dựng các cạnh còn lại';
    const restLines = dedupe(restFacts.map((f) => f.text)).slice(0, 3);
    const s2: Shot = {
        key: `${solid}:rest`,
        kicker: `Bước ${stepNo()}`,
        title,
        lines: restLines.length ? restLines : undefined,
        show: [],
        beats: b2,
        highlights: hl2,
        dur: Math.max(t + 2.0, th + 1.8)
    };
    return { shots: [s1, s2], used: [solid, ...members] };
}

/** tô sáng các đối tượng mà phép đo tham chiếu */
function refHighlights(ctx: Ctx, refs: Id[], t0: number, R: number): Highlight[] {
    const out: Highlight[] = [];
    for (const id of refs) {
        const c = ctx.computed[id];
        if (!c) continue;
        if (c.k === 'line' && c.a && c.b) out.push({ type: 'seg', a: c.a, b: c.b, t0 });
        else if (c.k === 'plane') {
            const poly = planePolygon(ctx, c.n, c.c, R);
            if (poly.length) out.push({ type: 'poly', pts: poly, t0 });
        } else if (c.k === 'polygon' || c.k === 'section') {
            if (c.pts.length >= 3) out.push({ type: 'poly', pts: c.pts, t0 });
        }
    }
    return out;
}

export function buildScript(doc: GeoDoc, computed: ComputedMap): Shot[] {
    const ctx: Ctx = { doc, computed, named: namedPoints(doc, computed) };
    const shots: Shot[] = [];
    let step = 0;
    const stepNo = () => ++step;
    let qNo = 0;

    const problem = doc.problem?.trim();
    shots.push({
        key: 'intro',
        kicker: problem ? 'Đề bài' : 'Trình chiếu',
        title: doc.name,
        text: problem || 'Cùng dựng hình từng bước và xem lời giải.',
        show: [],
        beats: [],
        highlights: [],
        dur: problem ? Math.min(10, Math.max(4.5, 2.5 + problem.length / 45)) : 3
    });

    const used = new Set<Id>();
    let generic: Id[] = [];
    const flushGeneric = () => {
        if (!generic.length) return;
        for (let i = 0; i < generic.length; i += 3) {
            const part = generic.slice(i, i + 3);
            const beats: Beat[] = [];
            let t = 0.5;
            for (const id of part) {
                const k = doc.objects[id].kind;
                const members = doc.order.filter((m) => doc.objects[m]?.group === id);
                if (k === 'point') beats.push({ ids: [id], kind: 'pop', t0: t, t1: t + 0.45 });
                else {
                    beats.push({ ids: [id, ...members], kind: 'draw', t0: t, t1: t + 0.9 });
                    beats.push({ ids: [id, ...members], kind: 'fade', t0: t + 0.5, t1: t + 1.3 });
                    beats.push({ ids: members, kind: 'pop', t0: t, t1: t + 0.5 });
                }
                t += 1.1;
            }
            shots.push({
                key: `gen:${part[0]}`,
                kicker: `Bước ${stepNo()}`,
                title: 'Dựng thêm',
                lines: part.map((id) => describe(doc, doc.objects[id])),
                show: [],
                beats,
                highlights: [],
                dur: t + 2.2
            });
        }
        generic = [];
    };

    const R = (() => {
        let m = 1;
        for (const p of ctx.named.values()) m = Math.max(m, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
        return m;
    })();

    for (const id of doc.order) {
        if (used.has(id)) continue;
        const o = doc.objects[id];
        if (!o) continue;
        if (o.kind === 'solid') {
            const r = solidShots(ctx, id, stepNo);
            if (r) {
                flushGeneric();
                shots.push(...r.shots);
                r.used.forEach((x) => used.add(x));
                continue;
            }
        }
        if (o.kind === 'measure') {
            const c = computed[id];
            if (!o.visible || !c || c.k !== 'measure' || !c.result.ok || answerHidden(doc, id)) continue;
            flushGeneric();
            used.add(id);
            const r = c.result;
            const refs = o.def.type === 'measure' ? o.def.refs : [];
            const n = r.steps.length;
            const stepAt = r.steps.map((_, i) => 2.0 + i * 2.4);
            const resultAt = 2.2 + n * 2.4;
            shots.push({
                key: `m:${id}`,
                kicker: `Câu ${++qNo}`,
                title: r.title,
                measure: id,
                stepAt,
                resultAt,
                show: [],
                beats: [
                    { ids: [id], kind: 'draw', t0: 0.9, t1: 2.2 },
                    { ids: [id], kind: 'pop', t0: 1.0, t1: 1.6 },
                    { ids: [id], kind: 'label', t0: resultAt, t1: resultAt + 0.5 }
                ],
                highlights: refHighlights(ctx, refs, 0.3, R),
                dur: resultAt + 3.4
            });
            continue;
        }
        // phần tử con của khối/đối tượng khác, đỉnh, đối tượng ẩn: đi theo đối tượng chủ
        if (!o.visible || o.aux || o.def.type === 'vertex' || (o.group && doc.objects[o.group])) continue;
        if (o.kind === 'param') continue;
        generic.push(id);
        used.add(id);
    }
    flushGeneric();

    const measures = doc.order.filter((id) => doc.objects[id]?.kind === 'measure' && doc.objects[id].visible && !answerHidden(doc, id) && computed[id]?.k === 'measure' && (computed[id] as { result: { ok: boolean } }).result.ok);
    if (shots.length > 1)
        shots.push({
            key: 'summary',
            kicker: 'Tổng kết',
            title: measures.length ? 'Kết quả' : 'Hình đã dựng xong',
            text: measures.length ? undefined : 'Xoay hình để quan sát hoặc quay lại phòng dựng để tính thêm.',
            summary: measures,
            show: [],
            beats: [],
            highlights: [],
            dur: 7
        });
    return shots;
}

/** thời điểm bắt đầu của từng cảnh và tổng thời lượng */
export function timeline(shots: Shot[]): { starts: number[]; total: number } {
    const starts: number[] = [];
    let t = 0;
    for (const s of shots) {
        starts.push(t);
        t += s.dur;
    }
    return { starts, total: t };
}

/** mọi đối tượng đã có mặt tính tới hết cảnh k */
export function visibleThrough(shots: Shot[], k: number, doc: GeoDoc): Set<Id> {
    const ids = new Set<Id>();
    for (let i = 0; i <= k && i < shots.length; i++) {
        for (const id of shots[i].show) ids.add(id);
        for (const b of shots[i].beats) for (const id of b.ids) ids.add(id);
    }
    // đối tượng ẩn (mặt phẳng phụ của phép đo…) đi kèm khi phép đo tham chiếu tới
    for (const id of [...ids]) {
        const d = doc.objects[id]?.def;
        if (d?.type === 'measure') for (const r of d.refs) ids.add(r);
    }
    return ids;
}
