// Thao tác trên tài liệu hình học (thuần dữ liệu, không phụ thuộc giao diện):
// thêm đối tượng có tên tự động, dựng khối từ mẫu (kèm đỉnh, cạnh, đối tượng phụ, dữ kiện),
// chuyển sang chế độ tự do, xoá theo quan hệ phụ thuộc, mô tả bước dựng.

import { withLengthUnit } from '../solids/bases';
import { defaults, TEMPLATES, type AuxNames } from '../solids/templates';
import { evaluateDoc } from './evaluate';
import { fmtNum, rationalApprox } from './exact';
import { descendants } from './graph';
import { edges as polyEdges } from './polyhedron';
import type { AxisKey, Def, Fact, GeoDoc, GeoObject, Id, Kind, NumExpr, Shape2DKey, Style, PlaneKey } from './types';
import type { V3 } from './vec3';

export const COLORS = {
    point: '#1f2a44',
    line: '#2b3a5c',
    plane: '#7fa8c9',
    solid: '#8fb8de',
    polygon: '#8be0c3',
    section: '#a898e8',
    vector: '#e0719a',
    circle: '#3d8bd9',
    sphere: '#7fb4e8',
    locus: '#e39b3a',
    measure: '#7c6ce0',
    aux: '#7c6ce0'
};

export function defaultStyle(kind: Kind): Style {
    switch (kind) {
        case 'point':
            return { color: COLORS.point, size: 5, label: true };
        case 'segment':
        case 'line':
        case 'ray':
            return { color: COLORS.line, width: 1.6, label: false };
        case 'vector':
            return { color: COLORS.vector, width: 2, label: true };
        case 'plane':
            return { color: COLORS.plane, opacity: 0.16, label: true };
        case 'polygon':
            return { color: COLORS.polygon, opacity: 0.35, fill: true, label: false };
        case 'solid':
            return { color: COLORS.solid, opacity: 0.22, fill: true };
        case 'section':
            return { color: COLORS.section, opacity: 0.55, fill: true };
        case 'circle':
            return { color: COLORS.circle, width: 1.8 };
        case 'sphere':
            return { color: COLORS.sphere, opacity: 0.18 };
        case 'curve':
            return { color: COLORS.locus, width: 2 };
        case 'locus':
            return { color: COLORS.locus, width: 2.2, opacity: 0.25 };
        case 'measure':
            return { color: COLORS.measure, label: true };
        default:
            return {};
    }
}

// ------------------------------------------------------------------ đặt tên

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function usedNames(doc: GeoDoc): Set<string> {
    return new Set(Object.values(doc.objects).map((o) => o.name));
}

export function nextPointName(doc: GeoDoc, used = usedNames(doc)): string {
    for (const l of LETTERS) if (!used.has(l)) return l;
    for (let i = 1; ; i++) for (const l of LETTERS) if (!used.has(`${l}${i}`)) return `${l}${i}`;
}

export function uniqueName(base: string, used: Set<string>): string {
    if (!used.has(base)) return base;
    // A → A₁, A₂…; (P) → (P1)…
    const m = base.match(/^\((.*)\)$/);
    for (let i = 1; ; i++) {
        const cand = m ? `(${m[1]}${i})` : `${base}${i}`;
        if (!used.has(cand)) return cand;
    }
}

export function nextName(doc: GeoDoc, kind: Kind, used = usedNames(doc)): string {
    const seq = (list: string[], wrap = (s: string) => s) => {
        for (const s of list) if (!used.has(wrap(s))) return wrap(s);
        for (let i = 1; ; i++) for (const s of list) if (!used.has(wrap(`${s}${i}`))) return wrap(`${s}${i}`);
    };
    switch (kind) {
        case 'point':
            return nextPointName(doc, used);
        case 'line':
        case 'ray':
        case 'segment':
            return seq(['d', 'Δ', 'm', 'n']);
        case 'plane':
            return seq(['P', 'Q', 'R', 'α', 'β', 'γ'], (s) => `(${s})`);
        case 'vector':
            return seq(['u', 'v', 'w']);
        case 'circle':
            return seq(['C', 'T'], (s) => `(${s})`);
        case 'sphere':
            return seq(['S', 'S'], (s) => `(${s})`);
        case 'param':
            return seq(['t', 's', 'k', 'm']);
        case 'measure':
            return seq(['m']);
        case 'section':
            return seq(['Thiết diện ']);
        case 'locus':
            return seq(['Quỹ tích ']);
        case 'curve':
            return seq(['c']);
        case 'note':
            return seq(['Ghi chú ']);
        case 'polygon':
            return seq(['Đa giác ']);
        case 'solid':
            return seq(['Khối ']);
    }
}

// ------------------------------------------------------------------ bản nháp chỉnh sửa

export class DocDraft {
    doc: GeoDoc;
    used: Set<string>;
    created: Id[] = [];
    constructor(src: GeoDoc) {
        this.doc = { ...src, objects: { ...src.objects }, order: [...src.order], facts: [...src.facts], settings: { ...src.settings } };
        this.used = usedNames(this.doc);
    }
    add(kind: Kind, def: Def, opts: { name?: string; style?: Style; aux?: boolean; group?: Id; visible?: boolean; caption?: string } = {}): Id {
        const id = `o${this.doc.nextId++}`;
        const name = opts.name ? uniqueName(opts.name, this.used) : nextName(this.doc, kind, this.used);
        this.used.add(name);
        const obj: GeoObject = {
            id,
            name,
            kind,
            def,
            style: { ...defaultStyle(kind), ...(opts.style ?? {}) },
            visible: opts.visible ?? true,
            aux: opts.aux,
            group: opts.group,
            caption: opts.caption
        };
        this.doc.objects[id] = obj;
        this.doc.order.push(id);
        this.created.push(id);
        return id;
    }
    set(id: Id, patch: Partial<GeoObject>) {
        const o = this.doc.objects[id];
        if (!o) return;
        if (patch.name && patch.name !== o.name) {
            this.used.delete(o.name);
            patch = { ...patch, name: uniqueName(patch.name, this.used) };
            this.used.add(patch.name!);
        }
        this.doc.objects[id] = { ...o, ...patch, style: { ...o.style, ...(patch.style ?? {}) } };
    }
    byName(name: string): Id | undefined {
        for (const id of this.doc.order) if (this.doc.objects[id]?.name === name) return id;
        return undefined;
    }
    /** Tìm đoạn thẳng đã có nối hai điểm (không phân biệt chiều) */
    segmentBetween(a: Id, b: Id): Id | undefined {
        for (const id of this.doc.order) {
            const o = this.doc.objects[id];
            if (o?.kind === 'segment' && o.def.type === 'through' && ((o.def.a === a && o.def.b === b) || (o.def.a === b && o.def.b === a))) return id;
        }
        return undefined;
    }
    segment(a: Id, b: Id, opts: { group?: Id; aux?: boolean; style?: Style } = {}): Id {
        const ex = this.segmentBetween(a, b);
        if (ex) return ex;
        const na = this.doc.objects[a].name,
            nb = this.doc.objects[b].name;
        return this.add('segment', { type: 'through', a, b }, { name: na + nb, ...opts });
    }
    remove(ids: Id[]) {
        const all = new Set(ids);
        for (const d of descendants(this.doc, ids)) all.add(d);
        // đối tượng thuộc nhóm của đối tượng bị xoá
        let grew = true;
        while (grew) {
            grew = false;
            for (const id of this.doc.order) {
                const o = this.doc.objects[id];
                if (o?.group && all.has(o.group) && !all.has(id)) {
                    all.add(id);
                    grew = true;
                }
            }
            for (const d of descendants(this.doc, [...all])) if (!all.has(d)) {
                all.add(d);
                grew = true;
            }
        }
        for (const id of all) {
            const o = this.doc.objects[id];
            if (o) this.used.delete(o.name);
            delete this.doc.objects[id];
        }
        this.doc.order = this.doc.order.filter((id) => !all.has(id));
        this.doc.facts = this.doc.facts.filter((f) => !f.of || !all.has(f.of));
        return [...all];
    }
    done(): GeoDoc {
        return this.doc;
    }
}

// ------------------------------------------------------------------ khối từ mẫu

export interface TemplateResult {
    solid: Id;
    vertices: Record<string, Id>;
}

/**
 * Dựng khối theo mẫu. labels: tên các đỉnh theo đề (cùng thứ tự với mẫu); names: tên chân đường cao / tâm đáy (H, O, G)
 * và tên khối ("solid": ABCD khi hình chóp là một tứ diện).
 */
export function addTemplateSolid(dr: DocDraft, key: string, params: Record<string, number>, opts: { labels?: string[]; names?: AuxNames } = {}): TemplateResult {
    const T = TEMPLATES[key];
    if (!T) throw new Error(`Không có mẫu ${key}`);
    const p = { ...defaults(T), ...params };
    const own = T.labels(p);
    const labels = opts.labels?.length === own.length && new Set(opts.labels).size === own.length ? opts.labels : own;
    const names = opts.names && Object.keys(opts.names).length ? opts.names : undefined;
    const out = T.build(p);
    const nameBase = names?.solid ?? solidName(key, labels);
    const solid = dr.add('solid', { type: 'template', key, params: p, labels, ...(names ? { names } : {}) }, { name: nameBase, caption: withLengthUnit(dr.doc.settings.unitSymbol, () => T.describe(p, labels, names)) });
    const vertices: Record<string, Id> = {};
    labels.forEach((lab, i) => {
        const id = dr.add('point', { type: 'vertex', of: solid, index: i }, { name: lab, group: solid });
        vertices[lab] = id;
    });
    // tên thật sau khi tránh trùng
    const real = (lab: string) => (vertices[lab] ? dr.doc.objects[vertices[lab]].name : lab);
    if (out.faces) {
        for (const [a, b] of polyEdges({ pts: out.pts, faces: out.faces })) dr.segment(vertices[labels[a]], vertices[labels[b]], { group: solid });
    } else if (out.round) {
        // trục / chiều cao của khối tròn xoay
        if (labels.length >= 2 && out.round.shape !== 'sphere' && out.round.shape !== 'hemisphere') dr.segment(vertices[labels[0]], vertices[labels[1]], { group: solid, style: { dashed: true } });
        if (out.round.shape === 'sphere' || out.round.shape === 'hemisphere') dr.segment(vertices[labels[0]], vertices[labels[1]], { group: solid, style: { dashed: true } });
        else if (labels.length >= 3) dr.segment(vertices[labels[0]], vertices[labels[2]], { group: solid, style: { dashed: true } });
        if (out.round.shape === 'cone' && labels.length >= 3) dr.segment(vertices[labels[1]], vertices[labels[2]], { group: solid });
        if ((out.round.shape === 'cylinder' || out.round.shape === 'frustum') && labels.length >= 4) dr.segment(vertices[labels[2]], vertices[labels[3]], { group: solid });
    }
    // đối tượng phụ (chân đường cao, giao điểm đường chéo…) — đều là phép dựng thật
    for (const ax of T.aux?.(p, labels, names) ?? []) {
        const V = (lab: string) => vertices[lab] ?? dr.byName(lab)!;
        if (ax.op === 'segment') {
            const a = V(ax.a),
                b = V(ax.b);
            if (a && b) dr.segment(a, b, { group: solid, style: { color: COLORS.aux } });
        } else if (ax.op === 'foot') {
            const plane = dr.add('plane', { type: 'plane3', a: V(ax.plane[0]), b: V(ax.plane[1]), c: V(ax.plane[2]) }, { name: `(${ax.plane.map(real).join('')})`, visible: false, group: solid, aux: true });
            const H = dr.add('point', { type: 'project', p: V(ax.from), target: plane }, { name: ax.name, group: solid, style: { color: COLORS.aux } });
            vertices[ax.name] = H;
            dr.segment(V(ax.from), H, { group: solid, style: { color: COLORS.aux } });
        } else if (ax.op === 'diagInter') {
            const d1 = dr.segment(V(ax.d1[0]), V(ax.d1[1]), { group: solid, style: { color: COLORS.aux } });
            const d2 = dr.segment(V(ax.d2[0]), V(ax.d2[1]), { group: solid, style: { color: COLORS.aux } });
            const O = dr.add('point', { type: 'intersect', a: d1, b: d2 }, { name: ax.name, group: solid, style: { color: COLORS.aux } });
            vertices[ax.name] = O;
        } else if (ax.op === 'midpoint') {
            const M = dr.add('point', { type: 'midpoint', a: V(ax.a), b: V(ax.b) }, { name: ax.name, group: solid, style: { color: COLORS.aux } });
            vertices[ax.name] = M;
            if (ax.segFrom) dr.segment(V(ax.segFrom), M, { group: solid, style: { color: COLORS.aux } });
        }
    }
    // dữ kiện (giả thiết) của mẫu — dùng tên thật
    const renamed = labels.map(real);
    const facts = withLengthUnit(dr.doc.settings.unitSymbol, () => T.facts(p, renamed, names)).map((f) => ({ ...f, of: solid }));
    dr.doc.facts.push(...facts);
    return { solid, vertices };
}

export function solidName(key: string, labels: string[]): string {
    const T = TEMPLATES[key];
    if (!T) return 'Khối';
    if (key === 'pyramid') return `${labels[0]}.${labels.slice(1).join('')}`;
    if (['prism', 'cube', 'cuboid', 'box-vectors', 'range-box', 'frustum', 'prism-trunc'].includes(key)) {
        const n = labels.length / 2;
        return `${labels.slice(0, n).join('')}.${labels.slice(n).join('')}`;
    }
    if (key.startsWith('tetra')) return labels.join('');
    if (key === 'house') return 'Khối ghép';
    return T.name;
}

/** Cập nhật tham số mẫu. Nếu số đỉnh thay đổi → dựng lại khối (các đối tượng phụ thuộc sẽ bị xoá). */
export function updateTemplate(doc: GeoDoc, solidId: Id, params: Record<string, number>): { doc: GeoDoc; rebuilt: boolean; removed: number } {
    const o = doc.objects[solidId];
    if (!o || o.def.type !== 'template') return { doc, rebuilt: false, removed: 0 };
    const T = TEMPLATES[o.def.key];
    const p = { ...defaults(T), ...o.def.params, ...params };
    const newLabels = T.labels(p);
    const oldDef = o.def;
    const structural = T.params.some((s) => s.structural && p[s.key] !== oldDef.params[s.key]);
    const sameCount = newLabels.length === oldDef.labels.length;
    // tên đỉnh theo đề được giữ khi số đỉnh không đổi
    const labels = sameCount && T.labels({ ...defaults(T), ...oldDef.params }).join() === newLabels.join() ? oldDef.labels : newLabels;
    const auxOf = (q: Record<string, number>, L: string[]) => JSON.stringify(T.aux?.(q, L, oldDef.names) ?? []);
    const auxChanged = auxOf(p, labels) !== auxOf({ ...defaults(T), ...oldDef.params }, oldDef.labels);
    if (sameCount && !structural && !auxChanged) {
        const dr = new DocDraft(doc);
        dr.set(solidId, { def: { ...oldDef, params: p }, caption: withLengthUnit(doc.settings.unitSymbol, () => T.describe(p, oldDef.labels, oldDef.names)) });
        // cập nhật dữ kiện của mẫu
        const names = oldDef.labels.map((_, i) => {
            const vid = dr.doc.order.find((id) => {
                const d = dr.doc.objects[id]?.def;
                return d?.type === 'vertex' && d.of === solidId && d.index === i;
            });
            return vid ? dr.doc.objects[vid].name : oldDef.labels[i];
        });
        dr.doc.facts = [...dr.doc.facts.filter((f) => f.of !== solidId), ...withLengthUnit(doc.settings.unitSymbol, () => T.facts(p, names, oldDef.names)).map((f: Fact) => ({ ...f, of: solidId }))];
        return { doc: dr.done(), rebuilt: false, removed: 0 };
    }
    // dựng lại
    const dr = new DocDraft(doc);
    const removed = dr.remove([solidId]);
    addTemplateSolid(dr, oldDef.key, p, { labels, names: sameCount ? oldDef.names : undefined });
    return { doc: dr.done(), rebuilt: true, removed: removed.length };
}

/** Chuyển khối mẫu (hoặc khối kéo đùn) sang khối đa diện có đỉnh tự do: tháo bỏ ràng buộc. */
export function freeSolid(doc: GeoDoc, solidId: Id): GeoDoc {
    const o = doc.objects[solidId];
    if (!o || o.kind !== 'solid') return doc;
    const { computed } = evaluateDoc(doc);
    const c = computed[solidId];
    if (!c || c.k !== 'solid' || !c.poly) return doc;
    const dr = new DocDraft(doc);
    const vertexIds: Id[] = [];
    const n = c.poly.pts.length;
    for (let i = 0; i < n; i++) {
        let vid = dr.doc.order.find((id) => {
            const d = dr.doc.objects[id]?.def;
            return d?.type === 'vertex' && d.of === solidId && d.index === i;
        });
        if (!vid && o.def.type === 'extrude') vid = o.def.vertexIds[i];
        if (!vid) vid = dr.add('point', { type: 'free', p: c.poly.pts[i] }, { group: solidId });
        const vo = dr.doc.objects[vid];
        if (vo.def.type === 'vertex') dr.set(vid, { def: { type: 'free', p: c.poly.pts[i] } });
        vertexIds.push(vid);
    }
    dr.set(solidId, { def: { type: 'polyhedron', vertices: vertexIds, faces: c.poly.faces, bases: c.poly.bases, meta: c.poly.meta, from: o.def.type === 'template' ? o.def.key : o.def.type } });
    // dữ kiện vẫn được giữ để cảnh báo khi bị phá vỡ
    dr.doc.facts = dr.doc.facts.map((f) => (f.of === solidId && f.source === 'template' ? { ...f, source: 'template' } : f));
    return dr.done();
}

// ------------------------------------------------------------------ dựng theo trục (module Oxyz)

export function addShape2D(dr: DocDraft, shape: Shape2DKey, plane: PlaneKey, k: NumExpr, params: Record<string, number>, origin: [number, number] = [0, 0]): { polygon: Id; vertices: Id[] } {
    const count = shape === 'square' || shape === 'rectangle' ? 4 : shape === 'regular' ? Math.max(3, Math.round(params.n ?? 6)) : shape === 'circle' ? 0 : 3;
    const labels: string[] = [];
    const used = new Set(dr.used);
    for (let i = 0; i < count; i++) {
        const nm = nextPointName(dr.doc, used);
        used.add(nm);
        labels.push(nm);
    }
    const planeName = plane === 'xy' ? 'Oxy' : plane === 'yz' ? 'Oyz' : 'Oxz';
    const shapeName: Record<Shape2DKey, string> = { square: 'Hình vuông', rectangle: 'Hình chữ nhật', triangle: 'Tam giác', rightTriangle: 'Tam giác vuông', equilateral: 'Tam giác đều', regular: 'Đa giác đều', circle: 'Hình tròn' };
    const poly = dr.add('polygon', { type: 'shape2d', shape, plane, k, params, origin, labels }, { name: count ? labels.join('') : uniqueName('Hình tròn', dr.used), caption: `${shapeName[shape]} trên mặt phẳng ${planeName}${typeof k === 'number' && k === 0 ? '' : ` (song song, ${plane === 'xy' ? 'z' : plane === 'yz' ? 'x' : 'y'} = ${k})`}` });
    const vertices: Id[] = [];
    for (let i = 0; i < count; i++) vertices.push(dr.add('point', { type: 'vertex', of: poly, index: i }, { name: labels[i], group: poly }));
    return { polygon: poly, vertices };
}

export function addExtrude(dr: DocDraft, base: Id, dir: AxisKey | V3 | Id, length: NumExpr, sign: 1 | -1): Id {
    const bo = dr.doc.objects[base];
    let baseIds: Id[] = [];
    if (bo.def.type === 'polygon') baseIds = bo.def.pts;
    else if (bo.def.type === 'shape2d') baseIds = dr.doc.order.filter((id) => {
        const d = dr.doc.objects[id]?.def;
        return d?.type === 'vertex' && d.of === base;
    });
    const n = baseIds.length;
    const solid = dr.add('solid', { type: 'extrude', base, dir, length, sign, vertexIds: [] }, { name: `Lăng trụ ${bo.name}`, caption: `Kéo đùn ${bo.name} theo ${typeof dir === 'string' && ['x', 'y', 'z'].includes(dir) ? 'O' + dir.toUpperCase() : 'vectơ'} (${sign > 0 ? 'chiều dương' : 'chiều âm'}), độ dài ${length}` });
    const top: Id[] = [];
    for (let i = 0; i < n; i++) {
        const nm = dr.doc.objects[baseIds[i]].name + "'";
        top.push(dr.add('point', { type: 'vertex', of: solid, index: n + i }, { name: nm, group: solid }));
    }
    dr.set(solid, { def: { type: 'extrude', base, dir, length, sign, vertexIds: [...baseIds, ...top] } });
    for (let i = 0; i < n; i++) {
        dr.segment(baseIds[i], top[i], { group: solid });
        dr.segment(top[i], top[(i + 1) % n], { group: solid });
        dr.segment(baseIds[i], baseIds[(i + 1) % n], { group: solid });
    }
    return solid;
}

// ------------------------------------------------------------------ mô tả bước dựng

/** "SB/3", "2SB/3", "SB", "0,35·SB" */
function part(k: number, seg: string): string {
    const r = rationalApprox(k, 12);
    if (!r || Math.abs(r[0] / r[1] - k) > 1e-9) return `${fmtNum(k, 3)}·${seg}`;
    const [p, q] = r;
    return `${p === 1 ? '' : p}${seg}${q === 1 ? '' : `/${q}`}`;
}

export function describe(doc: GeoDoc, o: GeoObject): string {
    const N = (id: Id | string | undefined) => (id && doc.objects[id as Id] ? doc.objects[id as Id].name : id === 'x' ? 'Ox' : id === 'y' ? 'Oy' : id === 'z' ? 'Oz' : id === 'xy' ? '(Oxy)' : id === 'yz' ? '(Oyz)' : id === 'xz' ? '(Oxz)' : String(id ?? '?'));
    const d = o.def;
    if (o.caption) return o.caption;
    const f = (x: NumExpr) => (typeof x === 'number' ? String(Math.round(x * 1000) / 1000).replace('.', ',') : x);
    switch (d.type) {
        case 'param':
            return `Tham số ${o.name} = ${f(d.value)} (từ ${f(d.min)} đến ${f(d.max)})`;
        case 'free':
            return `Điểm ${o.name}(${d.p.map(f).join('; ')})`;
        case 'coords':
            return `Điểm ${o.name}(${f(d.x)}; ${f(d.y)}; ${f(d.z)})`;
        case 'vertex':
            return `${o.name} là đỉnh của ${N(d.of)}`;
        case 'midpoint':
            return `${o.name} là trung điểm của ${N(d.a)}${N(d.b)}`;
        case 'ratio': {
            const [A, AB] = [N(d.a), `${N(d.a)}${N(d.b)}`];
            const k = d.k;
            if (typeof k !== 'number') return `${o.name} thuộc ${AB} với ${A}${o.name} = ${k}·${AB}`;
            return `${o.name} thuộc ${k < 0 ? `tia đối của tia ${AB}` : k > 1 ? `tia ${AB}` : AB} với ${A}${o.name} = ${part(Math.abs(k), AB)}`;
        }
        case 'centroid':
            return `${o.name} là trọng tâm của ${d.pts.map(N).join('')}`;
        case 'triCenter':
            return `${o.name} là ${d.which === 'circum' ? 'tâm đường tròn ngoại tiếp' : d.which === 'in' ? 'tâm đường tròn nội tiếp' : 'trực tâm'} tam giác ${N(d.a)}${N(d.b)}${N(d.c)}`;
        case 'onPath':
            return `${o.name} là điểm di động trên ${N(d.path)}${d.expr ? ` (tham số ${d.expr})` : ''}`;
        case 'onSurface':
            return `${o.name} là điểm trên ${N(d.surf)}`;
        case 'project':
            return `${o.name} là hình chiếu vuông góc của ${N(d.p)} lên ${N(d.target)}`;
        case 'reflect':
            return `${o.name} đối xứng với ${N(d.p)} qua ${N(d.across)}`;
        case 'intersect':
            return `${o.name} là giao điểm của ${N(d.a)} và ${N(d.b)}`;
        case 'intersect3':
            return `${o.name} là giao điểm của ba mặt phẳng ${N(d.a)}, ${N(d.b)}, ${N(d.c)}`;
        case 'translate':
            return `${o.name} là ảnh của ${N(d.p)} qua phép tịnh tiến ${d.vec ? 'theo vectơ ' + N(d.vec) : `theo ${N(typeof d.axis === 'string' ? d.axis : undefined)} một đoạn ${f(d.dist ?? 0)}`}`;
        case 'rotate':
            return `${o.name} là ảnh của ${N(d.p)} qua phép quay quanh ${N(d.axis)} góc ${f(d.angle)}°`;
        case 'centerOf':
            return `${o.name} là tâm của ${N(d.obj)}`;
        case 'through':
            if (o.kind !== 'line' && o.name === `${N(d.a)}${N(d.b)}`) return `${o.kind === 'segment' ? 'Đoạn thẳng' : 'Tia'} ${o.name}`;
            return `${o.kind === 'segment' ? 'Đoạn thẳng' : o.kind === 'ray' ? 'Tia' : 'Đường thẳng'} ${o.name} qua ${N(d.a)} và ${N(d.b)}`;
        case 'parallel':
            return `${o.name} qua ${N(d.p)} và song song với ${N(d.ref)}`;
        case 'perpendicular':
            return `${o.name} qua ${N(d.p)} và vuông góc với ${N(d.ref)}`;
        case 'commonPerp':
            return `${o.name} là đoạn vuông góc chung của ${N(d.a)} và ${N(d.b)}`;
        case 'planeInter':
            return `${o.name} là giao tuyến của ${N(d.a)} và ${N(d.b)}`;
        case 'lineCoords':
            return `Đường thẳng ${o.name} qua (${d.p.map(f).join('; ')}), chỉ phương (${d.d.map(f).join('; ')})`;
        case 'triLine':
            return `${o.name} là đường ${d.which === 'median' ? 'trung tuyến' : d.which === 'altitude' ? 'cao' : 'phân giác'} từ ${N(d.a)} của tam giác ${N(d.a)}${N(d.b)}${N(d.c)}`;
        case 'projectLine':
            return `${o.name} là hình chiếu của ${N(d.line)} lên ${N(d.plane)}`;
        case 'vec2':
            return `Vectơ ${o.name} = vectơ ${N(d.a)}${N(d.b)}`;
        case 'vecCoords':
            return `Vectơ ${o.name} = (${d.v.map(f).join('; ')})`;
        case 'vecOp':
            return `Vectơ ${o.name} = ${d.op === 'scale' ? `${f(d.k ?? 1)}·${N(d.u)}` : `${N(d.u)} ${d.op === 'add' ? '+' : d.op === 'sub' ? '−' : '×'} ${N(d.v)}`}`;
        case 'plane3':
            return `Mặt phẳng ${o.name} qua ${N(d.a)}, ${N(d.b)}, ${N(d.c)}`;
        case 'planeLinePoint':
            return `Mặt phẳng ${o.name} chứa ${N(d.line)} và ${N(d.p)}`;
        case 'plane2Lines':
            return `Mặt phẳng ${o.name} chứa ${N(d.a)} và ${N(d.b)}`;
        case 'planeParallel':
            return `Mặt phẳng ${o.name} qua ${N(d.p)}, song song với ${N(d.ref)}`;
        case 'planePerpLine':
            return `Mặt phẳng ${o.name} qua ${N(d.p)}, vuông góc với ${N(d.line)}`;
        case 'planePerpPlane':
            return `Mặt phẳng ${o.name} chứa ${N(d.line)}, vuông góc với ${N(d.plane)}`;
        case 'bisectorPlane':
            return `Mặt phẳng trung trực ${o.name} của đoạn ${N(d.a)}${N(d.b)}`;
        case 'dihedralBisector':
            return `Mặt phẳng phân giác ${o.name} của góc giữa ${N(d.a)} và ${N(d.b)}`;
        case 'planeEq':
            return `Mặt phẳng ${o.name}: ${f(d.a)}x + ${f(d.b)}y + ${f(d.c)}z + ${f(d.d)} = 0`;
        case 'axisPlane':
            return `Mặt phẳng ${o.name}: ${d.axis} = ${f(d.k)}`;
        case 'polygon':
            return `Đa giác ${d.pts.map(N).join('')}`;
        case 'shape2d':
            return `Hình phẳng ${o.name}`;
        case 'circle3':
            return `Đường tròn ${o.name} qua ${N(d.a)}, ${N(d.b)}, ${N(d.c)}`;
        case 'circleCNR':
            return `Đường tròn ${o.name} tâm ${N(d.center)}, bán kính ${f(d.r)}`;
        case 'triCircle':
            return `Đường tròn ${d.which === 'circum' ? 'ngoại' : 'nội'} tiếp tam giác ${N(d.a)}${N(d.b)}${N(d.c)}`;
        case 'spherePlane':
            return `Đường tròn ${o.name} = ${N(d.sphere)} ∩ ${N(d.plane)}`;
        case 'sphereCR':
            return `Mặt cầu ${o.name} tâm ${N(d.center)}, bán kính ${f(d.r)}`;
        case 'sphereCP':
            return `Mặt cầu ${o.name} tâm ${N(d.center)} qua ${N(d.p)}`;
        case 'circumsphere':
            return `Mặt cầu ${o.name} qua ${d.pts.map(N).join(', ')}`;
        case 'insphere':
            return `Mặt cầu nội tiếp ${N(d.solid)}`;
        case 'template':
            return `Khối ${o.name}`;
        case 'polyhedron':
            return `Khối đa diện ${o.name} (đỉnh tự do)`;
        case 'hull':
            // khối con đọc từ đề (S.AMN, MBCD…): tên khối đã nói đủ
            return /^Bao lồi/.test(o.name) ? `Bao lồi của ${d.pts.map(N).join(', ')}` : `${d.pts.length === 4 ? 'Khối tứ diện' : 'Khối'} ${o.name}`;
        case 'extrude':
            return `Kéo đùn ${N(d.base)}`;
        case 'pyramidOn':
            return `Hình chóp đỉnh ${N(d.apex)}, đáy ${N(d.base)}`;
        case 'revolve':
            return `Quay ${N(d.profile)} quanh ${N(d.axis)} góc ${f(d.angle)}°`;
        case 'clip':
            return `Phần của ${N(d.solid)} ở ${d.side > 0 ? 'một' : 'phía còn lại'} phía của ${N(d.plane)}`;
        case 'compose':
            return `Khối ghép từ ${d.parts.map(N).join(', ')}`;
        case 'curveParam':
            return `Đường cong (${d.x}; ${d.y}; ${d.z}), ${d.varName} ∈ [${f(d.t0)}; ${f(d.t1)}]`;
        case 'section':
            return `Thiết diện của ${N(d.solid)} cắt bởi ${N(d.plane)}`;
        case 'locusTrace':
            return `Vệt của ${N(d.point)} khi ${N(d.driver)} di chuyển`;
        case 'locusCond':
            return `Quỹ tích điểm M theo điều kiện`;
        case 'measure':
            return `Phép đo: ${d.what} của ${d.refs.map(N).join(', ')}`;
        case 'note':
            return d.text;
    }
}
