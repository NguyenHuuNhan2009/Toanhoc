// Dựng tài liệu hình học từ dữ kiện đã đọc (và người dùng đã duyệt).
// Mọi đối tượng là phép dựng thật (trung điểm, hình chiếu, giao điểm…), không đặt tọa độ "cho đẹp".

import { addTemplateSolid, DocDraft } from '../geometry-core/doc';
import { emptyDoc, type Fact, type GeoDoc, type Id } from '../geometry-core/types';
import { TEMPLATES, defaults } from '../solids/templates';
import { measureName } from '../tools/tools';
import type { MeasureKind } from '../geometry-core/types';
import type { ParsedProblem, PRef } from './parser';

export interface BuildResult {
    doc: GeoDoc;
    select: Id[];
    notes: string[];
}

const STATUS_PREFIX: Record<string, string> = { used: '', derived: 'Suy ra: ', illustrative: 'Minh họa (đề chưa cho): ', unsupported: 'Chưa hỗ trợ: ', info: '' };

export function buildProblem(P: ParsedProblem): BuildResult {
    const dr = new DocDraft(emptyDoc(P.title));
    dr.doc.settings.unitSymbol = P.unit;
    dr.doc.problem = P.raw;
    const notes: string[] = [];
    const select: Id[] = [];
    let solid: Id | null = null;
    let baseNames: string[] = [];
    let allNames: string[] = [];

    // ---- khối chính
    if (P.template && TEMPLATES[P.template]) {
        const T = TEMPLATES[P.template];
        const p = { ...defaults(T), ...P.params };
        const r = addTemplateSolid(dr, P.template, p);
        solid = r.solid;
        const labels = T.labels(p);
        allNames = labels.map((l) => dr.doc.objects[r.vertices[l]]?.name ?? l);
        if (P.template === 'pyramid') baseNames = allNames.slice(1);
        else if (['prism', 'cube', 'cuboid', 'frustum'].includes(P.template)) baseNames = allNames.slice(0, allNames.length / 2);
        else if (P.template.startsWith('tetra')) baseNames = allNames.slice(0, 3);
        select.push(solid);
    }

    // ---- điểm tọa độ
    const coordIds: Id[] = [];
    for (const c of P.constructions) {
        if (c.kind !== 'coords') continue;
        if (dr.byName(c.name)) continue;
        coordIds.push(dr.add('point', { type: 'coords', x: c.x, y: c.y, z: c.z }, { name: c.name }));
    }
    if (!solid && coordIds.length >= 4) {
        const h = dr.add('solid', { type: 'hull', pts: coordIds.slice(0, 8) }, { name: coordIds.slice(0, 8).map((id) => dr.doc.objects[id].name).join('') });
        select.push(h);
        solid = h;
        // cạnh của tứ diện (bốn điểm)
        if (coordIds.length === 4) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) dr.segment(coordIds[i], coordIds[j], { group: h });
        baseNames = coordIds.slice(0, 3).map((id) => dr.doc.objects[id].name);
    } else if (!solid && coordIds.length === 3) {
        const pg = dr.add('polygon', { type: 'polygon', pts: coordIds }, { name: `Tam giác ${coordIds.map((id) => dr.doc.objects[id].name).join('')}` });
        for (let i = 0; i < 3; i++) dr.segment(coordIds[i], coordIds[(i + 1) % 3]);
        select.push(pg);
        baseNames = coordIds.map((id) => dr.doc.objects[id].name);
    } else if (!solid && coordIds.length === 2) dr.segment(coordIds[0], coordIds[1]);

    for (const pl of P.planes) dr.add('plane', { type: 'planeEq', a: pl.eq[0], b: pl.eq[1], c: pl.eq[2], d: pl.eq[3] }, { name: pl.name });

    // ---- tra cứu
    const pt = (n: string): Id | null => {
        const id = dr.byName(n);
        if (id && dr.doc.objects[id].kind === 'point') return id;
        notes.push(`Không tìm thấy điểm ${n} trong hình`);
        return null;
    };
    const planeCache = new Map<string, Id>();
    const planeOf = (names: string[], visible = false): Id | null => {
        const ids = names.map(pt);
        if (ids.some((x) => !x) || ids.length < 3) return null;
        const key = [...names].sort().join(',');
        if (planeCache.has(key)) return planeCache.get(key)!;
        const id = dr.add('plane', { type: 'plane3', a: ids[0]!, b: ids[1]!, c: ids[2]! }, { name: `(${names.join('')})`, visible, aux: !visible });
        planeCache.set(key, id);
        return id;
    };
    const lineOf = (a: string, b: string): Id | null => {
        const A = pt(a),
            B = pt(b);
        if (!A || !B || A === B) return null;
        return dr.segment(A, B, { style: dr.segmentBetween(A, B) ? undefined : { color: '#7c6ce0' } });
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
                if (baseNames.length < 3) {
                    notes.push('Không xác định được mặt đáy');
                    return null;
                }
                return planeOf(baseNames);
            case 'solid':
                return solidRef(r.name);
        }
    };
    const solidRef = (name: string): Id | null => {
        const ex = dr.byName(name);
        if (ex && dr.doc.objects[ex].kind === 'solid') return ex;
        if (solid && dr.doc.objects[solid].name.replace(/[.\s]/g, '') === name.replace(/[.\s]/g, '')) return solid;
        // khối con: bao lồi của các điểm có tên (ví dụ S.AMN, MABC)
        const ns = name.replace('.', '').match(/[A-Z]'?\d?/g) ?? [];
        if (ns.length >= 4) {
            const ids = ns.map((n) => dr.byName(n)).filter((x): x is Id => !!x);
            if (ids.length === ns.length) return dr.add('solid', { type: 'hull', pts: ids }, { name, style: { color: '#c7b8f5', opacity: 0.35 } });
        }
        return solid;
    };

    // ---- phép dựng điểm
    for (const c of P.constructions) {
        if (c.kind === 'coords') continue;
        if (dr.byName(c.name) && c.kind === 'center') continue;
        if (dr.byName(c.name)) {
            notes.push(`Tên ${c.name} đã có trong hình — điểm mới được đổi tên`);
        }
        switch (c.kind) {
            case 'midpoint': {
                const a = pt(c.a),
                    b = pt(c.b);
                if (a && b) select.push(dr.add('point', { type: 'midpoint', a, b }, { name: c.name, style: { color: '#7c6ce0' } }));
                break;
            }
            case 'centroid': {
                const ids = c.pts.map(pt);
                if (ids.every(Boolean)) select.push(dr.add('point', { type: 'centroid', pts: ids as Id[] }, { name: c.name, style: { color: '#7c6ce0' } }));
                break;
            }
            case 'center': {
                const ids = (c.of ? (c.of.match(/[A-Z]'?/g) ?? []) : baseNames).map(pt);
                if (ids.length >= 3 && ids.every(Boolean)) select.push(dr.add('point', { type: 'centroid', pts: ids as Id[] }, { name: c.name, style: { color: '#7c6ce0' } }));
                break;
            }
            case 'project': {
                const p = pt(c.p);
                const tg = resolve(c.target);
                if (p && tg) {
                    const H = dr.add('point', { type: 'project', p, target: tg }, { name: c.name, style: { color: '#7c6ce0' } });
                    dr.segment(p, H, { style: { color: '#7c6ce0', dashed: true } });
                    select.push(H);
                }
                break;
            }
            case 'intersect': {
                const l1 = lineOf(c.l1[0], c.l1[1]),
                    l2 = lineOf(c.l2[0], c.l2[1]);
                if (l1 && l2) select.push(dr.add('point', { type: 'intersect', a: l1, b: l2 }, { name: c.name, style: { color: '#7c6ce0' } }));
                break;
            }
            case 'ratio': {
                const a = pt(c.a),
                    b = pt(c.b);
                if (a && b) select.push(dr.add('point', { type: 'ratio', a, b, k: Math.round(c.k * 1e9) / 1e9 }, { name: c.name, style: { color: '#7c6ce0' } }));
                break;
            }
        }
    }

    const measure = (what: MeasureKind, refs: Id[], caption: string, opts?: Record<string, unknown>) =>
        dr.add('measure', { type: 'measure', what, refs, ...(opts ? { opts } : {}) }, { name: measureName(dr, what, refs), caption });

    // ---- câu hỏi → phép đo
    for (const q of P.questions) {
        switch (q.kind) {
            case 'distance':
            case 'angle': {
                const a = resolve(q.a),
                    b = resolve(q.b);
                if (a && b) measure(q.kind, [a, b], q.text);
                else notes.push(`Chưa dựng được: ${q.text}`);
                break;
            }
            case 'volume': {
                const s = q.of ? resolve(q.of) : solid;
                if (s) measure('volume', [s], q.text);
                break;
            }
            case 'surface':
                if (solid) measure('surface', [solid], q.text);
                break;
            case 'length': {
                const l = lineOf(q.a, q.b);
                if (l) measure('length', [l], q.text);
                break;
            }
            case 'section': {
                const pl = resolve(q.plane);
                if (pl && solid) {
                    const sec = dr.add('section', { type: 'section', solid, plane: pl }, { caption: q.text });
                    measure('area', [sec], `Diện tích ${dr.doc.objects[sec].name.toLowerCase()}`);
                }
                break;
            }
            case 'circumsphere':
                if (solid) measure('radius', [solid], q.text, { which: 'circum' });
                break;
            case 'planeEq': {
                const pl = resolve(q.plane);
                if (pl) dr.set(pl, { visible: true, aux: false, caption: `${q.text} — xem tab Tọa độ` });
                break;
            }
        }
    }

    // ---- dữ kiện của đề (để Inspector hiển thị nguồn gốc)
    const facts: Fact[] = P.facts.map((f) => ({ text: `${STATUS_PREFIX[f.status] ?? ''}${f.text}${f.note ? ` — ${f.note}` : ''}`, source: 'problem' }));
    dr.doc.facts.push(...facts);
    return { doc: dr.done(), select, notes: [...new Set(notes)] };
}
