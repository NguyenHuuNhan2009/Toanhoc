// Measurement Engine: khoảng cách, góc, độ dài, diện tích, thể tích, bán kính.
// Mỗi phép đo trả về: giá trị, công thức tổng quát, các bước thay số, dữ kiện đã dùng
// và các yếu tố phụ cần dựng (chân đường vuông góc, ký hiệu góc vuông, cung góc).
// Không làm tròn trong quá trình tính; chỉ làm tròn khi hiển thị.

import { fmtNum, recognize } from '../geometry-core/exact';
import { distPointConvex, faceArea, inscribedSphere, lateralArea, surfaceArea, volume } from '../geometry-core/polyhedron';
import {
    lineLine,
    linePlane,
    makePlane,
    newell,
    planePlane,
    polygonArea,
    projectPointLine,
    projectPointPlane,
    scaleOf,
    signedDistPlane,
    sphereThrough
} from '../geometry-core/primitives';
import { tolerance } from '../geometry-core/tolerance';
import { classifyPolygon } from '../sections/classify';
import type { Computed, GeoDoc, GeoObject, Id, LineVal, MeasureKind, PlaneVal, PolyhedronData, RoundData } from '../geometry-core/types';
import { add, addScaled, angleBetween, centroid, cross, dist, dot, len, mid, norm, scale, sub, type V3 } from '../geometry-core/vec3';

export interface MeasureAux {
    segments: { a: V3; b: V3; dashed?: boolean }[];
    points: { p: V3; label?: string }[];
    rightAngles: { at: V3; u: V3; v: V3 }[];
    arcs: { at: V3; u: V3; v: V3 }[];
}

export interface MeasureResult {
    ok: boolean;
    value: number;
    /** 0: góc (rad); 1: độ dài; 2: diện tích; 3: thể tích */
    dim: 0 | 1 | 2 | 3;
    label: string;
    title: string;
    formula: string;
    steps: string[];
    /** kết quả tính lại theo cách khác (LaTeX), để đối chiếu; không phải một bước của lời giải */
    check?: string;
    data: string[];
    aux: MeasureAux;
    note?: string;
    reason?: string;
    allowPi?: boolean;
    extra?: { label: string; value: number; dim: 0 | 1 | 2 | 3; trig?: boolean; allowPi?: boolean }[];
    /** kết quả là một số không có đơn vị (tỉ số), không phải góc */
    pure?: true;
    /** số chữ số thập phân mà đề yêu cầu làm tròn */
    round?: number;
    /** kết quả là phương trình hoặc tọa độ (LaTeX), không phải một số */
    tex?: string;
    /** đề hỏi giá trị lượng giác của góc (cos, sin, tan, cot) chứ không hỏi số đo */
    fn?: { name: 'cos' | 'sin' | 'tan' | 'cot'; value: number };
    /** chỗ đặt nhãn giá trị trong cảnh 3D */
    anchor?: V3;
}

export interface MeasureRef {
    id: Id;
    obj: GeoObject;
    c: Computed;
}

/** tên điểm đã dựng trùng với một vị trí (để lời giải gọi đúng tên điểm trên hình) */
export type NameAt = (p: V3) => string | undefined;
let nameAt: NameAt = () => undefined;
/** tên điểm đã có trong hình: điểm phụ của lời giải không được trùng (ví dụ đã có H là trung điểm AB) */
let usedNames = new Set<string>();
/** điểm cho bằng tọa độ (bài Oxyz) */
let coordNames = new Set<string>();
/** các khối đã tính được trong hình, để tính khối con theo khối lớn */
let solidsNow: () => MeasureRef[] = () => [];
/** tên cho điểm phụ: dùng tên điểm có sẵn ở đúng vị trí đó, nếu không thì chọn chữ chưa dùng */
function auxName(at: V3, prefs: string[]): { name: string; label?: string } {
    const n = nameAt(at);
    if (n) return { name: n };
    const pick = prefs.find((x) => !usedNames.has(x)) ?? prefs.map((x) => `${x}_1`).find((x) => !usedNames.has(x)) ?? prefs[0];
    usedNames.add(pick);
    return { name: pick, label: pick };
}

const emptyAux = (): MeasureAux => ({ segments: [], points: [], rightAngles: [], arcs: [] });

/** Số → LaTeX: dạng chính xác nếu nhận dạng được, kèm giá trị gần đúng. */
export function nx(x: number, allowPi = false): string {
    const r = recognize(x, { allowPi, mixed: false });
    if (r) return r.latex;
    return fmtNum(x, 4).replace(',', '{,}');
}
/** tên đối tượng làm chỉ số dưới: "S.ABC" giữ nguyên, "Hình nón" → \text{nón} */
const low = (n: string) => (/^[\w.'′()]+$/.test(n) ? n : `\\text{${n.replace(/^(?:Hình|Khối) /, '')}}`);
/** tên khối giữa câu: "Hình nón" → "hình nón", hoặc "khối nón" khi nói về thể tích */
const lower = (n: string, as = 'hình') => n.replace(/^Hình /, `${as} `).replace(/^Bán cầu/, 'bán cầu');
const P3 = (p: V3) => {
    const s = p.map((x) => nx(x));
    const tall = s.some((x) => x.includes('frac'));
    return `${tall ? '\\left(' : '('}${s.join(';\\ ')}${tall ? '\\right)' : ')'}`;
};
const deg = (r: number) => (r * 180) / Math.PI;

function fail(title: string, reason: string): MeasureResult {
    return { ok: false, value: NaN, dim: 1, label: '', title, formula: '', steps: [], data: [], aux: emptyAux(), reason };
}

type Cat = 'point' | 'line' | 'plane' | 'sphere' | 'solid' | 'vector' | 'polygon' | 'circle' | 'section' | 'other';
function cat(c: Computed): Cat {
    switch (c.k) {
        case 'point':
            return 'point';
        case 'line':
            return 'line';
        case 'vector':
            return 'vector';
        case 'plane':
            return 'plane';
        case 'polygon':
            return 'polygon';
        case 'sphere':
            return 'sphere';
        case 'solid':
            return 'solid';
        case 'circle':
            return 'circle';
        case 'section':
            return 'section';
        case 'locus':
            if (c.shape.type === 'plane') return 'plane';
            if (c.shape.type === 'line') return 'line';
            if (c.shape.type === 'sphere') return 'sphere';
            return 'other';
        default:
            return 'other';
    }
}

function asLine(c: Computed): LineVal {
    if (c.k === 'line') return c;
    if (c.k === 'vector') return { k: 'line', kind: 'line', p: c.from, d: c.v };
    if (c.k === 'locus' && c.shape.type === 'line') return { k: 'line', kind: 'line', p: c.shape.p, d: c.shape.d };
    throw new Error('không phải đường thẳng');
}
function asPlane(c: Computed): PlaneVal {
    if (c.k === 'plane') return c;
    if (c.k === 'locus' && c.shape.type === 'plane') return c.shape.plane;
    if (c.k === 'polygon' || c.k === 'section') {
        const n = newell(c.pts);
        return makePlane(n, dot(n, c.pts[0]), centroid(c.pts), c.pts);
    }
    throw new Error('không phải mặt phẳng');
}
const isLineLike = (k: Cat) => k === 'line' || k === 'vector';
const isPlaneLike = (k: Cat) => k === 'plane' || k === 'polygon' || k === 'section';

/** hệ số a, b, c, d của ax + by + cz + d = 0, đưa về số nguyên nhỏ nếu nhận dạng được */
function planeCoefs(P: PlaneVal): number[] {
    let n = P.n,
        c = P.c;
    // chuẩn hóa để hệ số lớn nhất dương và cố gắng thành số nguyên nhỏ
    const m = [n[0], n[1], n[2]].reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
    if (m < 0) {
        n = scale(n, -1);
        c = -c;
    }
    let best: number[] | null = null;
    const nz = [n[0], n[1], n[2]].filter((x) => Math.abs(x) > 1e-12).map(Math.abs);
    const minC = Math.min(...nz);
    for (let k = 1; k <= 60 && !best; k++) {
        const s = k / minC;
        const co = [n[0] * s, n[1] * s, n[2] * s, -c * s];
        if (co.slice(0, 3).every((x) => Math.abs(x - Math.round(x)) < 1e-7)) {
            const dd = co[3];
            if (Math.abs(dd - Math.round(dd)) < 1e-7) best = co.map(Math.round);
            else {
                const r = recognize(dd, { mixed: false });
                if (r) best = [...co.slice(0, 3).map(Math.round), dd];
            }
        }
    }
    if (best) return best;
    // không quy về số nguyên được (√2x + √2y + z = 0): chọn cách nhân cho biểu thức ngắn nhất
    const raw = [n[0], n[1], n[2], -c];
    let pick = raw,
        cost = Infinity;
    for (const x of [1, ...raw.slice(0, 3)])
        for (let k = 1; k <= 6; k++) {
            if (Math.abs(x) < 1e-12) continue;
            const co = raw.map((y) => (y * k) / Math.abs(x));
            const tex = co.map((y) => (Math.abs(y) < 1e-12 ? '' : recognize(Math.abs(y), { mixed: false })?.latex));
            if (tex.some((t) => t === undefined)) continue;
            const w = tex.join('').length + k * 0.1;
            if (w < cost) [pick, cost] = [co, w];
        }
    return pick;
}

/** thay tọa độ vào công thức khoảng cách: |6·1 + 3·2 + 2·3 − 6| / √(6² + 3² + 2²) */
function substituted(P: PlaneVal, p: V3): string | null {
    const co = planeCoefs(P);
    if (![...co, ...p].every((x) => Math.abs(x) < 1e-12 || recognize(x, { mixed: false }))) return null;
    const wrap = (x: number) => (x < -1e-12 ? `\\left(${nx(x)}\\right)` : nx(x));
    const terms: string[] = [];
    co.slice(0, 3).forEach((k, i) => {
        if (Math.abs(k) < 1e-12) return;
        const one = Math.abs(Math.abs(k) - 1) < 1e-12;
        terms.push(`${k < 0 ? (terms.length ? '- ' : '-') : terms.length ? '+ ' : ''}${one ? '' : `${nx(Math.abs(k))} \\cdot `}${one && !terms.length && k > 0 ? nx(p[i]) : wrap(p[i])}`);
    });
    if (Math.abs(co[3]) > 1e-12) terms.push(`${co[3] < 0 ? '-' : '+'} ${nx(Math.abs(co[3]))}`);
    const squares = co.slice(0, 3).filter((k) => Math.abs(k) > 1e-12).map((k) => (k < 0 || !Number.isInteger(k) ? `\\left(${nx(k)}\\right)^2` : `${nx(k)}^2`));
    const small = (t: string) => t.replace(/\\dfrac/g, '\\tfrac');
    return `\\dfrac{\\left|${small(terms.join(' '))}\\right|}{\\sqrt{${small(squares.join(' + '))}}}`;
}

/** Phương trình mặt phẳng dạng ax + by + cz + d = 0 với hệ số gọn (nếu nhận dạng được). */
export function planeEquationLatex(P: PlaneVal): string {
    const co = planeCoefs(P);
    const terms: string[] = [];
    const vars = ['x', 'y', 'z'];
    co.slice(0, 3).forEach((a, i) => {
        if (Math.abs(a) < 1e-12) return;
        const s = a < 0 ? '-' : terms.length ? '+' : '';
        const abs = Math.abs(a);
        const coef = Math.abs(abs - 1) < 1e-12 ? '' : nx(abs);
        terms.push(`${s} ${coef}${vars[i]}`);
    });
    const d = co[3];
    if (Math.abs(d) > 1e-12) terms.push(`${d < 0 ? '-' : '+'} ${nx(Math.abs(d))}`);
    return `${terms.join(' ').trim()} = 0`;
}

// ------------------------------------------------------------------ KHOẢNG CÁCH

function distanceMeasure(a: MeasureRef, b: MeasureRef): MeasureResult {
    let ka = cat(a.c),
        kb = cat(b.c);
    // sắp xếp: điểm < đường < mặt
    const rank = (k: Cat) => (k === 'point' ? 0 : isLineLike(k) ? 1 : isPlaneLike(k) ? 2 : 3);
    if (rank(kb) < rank(ka)) {
        [a, b] = [b, a];
        [ka, kb] = [kb, ka];
    }
    const A = a.obj.name,
        B = b.obj.name;
    const aux = emptyAux();
    const title = `Khoảng cách giữa ${A} và ${B}`;
    if (ka === 'point' && kb === 'point') {
        const p = (a.c as { p: V3 }).p,
            q = (b.c as { p: V3 }).p;
        const v = dist(p, q);
        aux.segments.push({ a: p, b: q });
        return {
            ok: true,
            value: v,
            dim: 1,
            label: `${A}${B}`,
            title: `Độ dài ${A}${B}`,
            formula: `${A}${B} = \\sqrt{(x_${B} - x_${A})^2 + (y_${B} - y_${A})^2 + (z_${B} - z_${A})^2}`,
            steps: [`${A}${P3(p)},\\ ${B}${P3(q)}`, `${A}${B} = \\sqrt{(${nx(q[0] - p[0])})^2 + (${nx(q[1] - p[1])})^2 + (${nx(q[2] - p[2])})^2} = ${nx(v)}`],
            data: [`Tọa độ ${A}, ${B}`],
            aux,
            anchor: mid(p, q)
        };
    }
    if (ka === 'point' && isLineLike(kb)) {
        const p = (a.c as { p: V3 }).p;
        const l = asLine(b.c);
        const h = projectPointLine(p, l);
        const v = dist(p, h);
        if (v <= tolerance.eps * scaleOf(p)) return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: `${A} thuộc đường thẳng ${B} nên khoảng cách bằng 0` };
        aux.segments.push({ a: p, b: h });
        const hn = auxName(h, ['H', 'E', 'F', 'K']);
        aux.points.push({ p: h, label: hn.label });
        aux.rightAngles.push({ at: h, u: norm(sub(p, h)), v: norm(l.d) });
        if (l.kind === 'segment' && l.a && l.b) {
            const t = dot(sub(h, l.a), l.d) / dot(l.d, l.d);
            if (t < 0 || t > 1) aux.segments.push({ a: t < 0 ? l.a : l.b, b: h, dashed: true });
        }
        const M = l.p;
        const cr = cross(sub(p, M), l.d);
        return {
            ok: true,
            value: v,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách từ ${A} đến đường thẳng ${B}`,
            formula: `d(${A}, ${B}) = ${A}${hn.name} = \\dfrac{\\left|[\\overrightarrow{M${A}}, \\vec u]\\right|}{|\\vec u|}`,
            steps: [
                `M${P3(M)} \\in ${B},\\ \\vec u = ${P3(l.d)}`,
                `[\\overrightarrow{M${A}}, \\vec u] = ${P3(cr)}`,
                `d = \\dfrac{${nx(len(cr))}}{${nx(len(l.d))}} = ${nx(v)}`,
                `\\text{Chân đường vuông góc } ${hn.name}${P3(h)}`
            ],
            data: [`Tọa độ ${A}`, `Đường thẳng ${B}`],
            aux,
            anchor: mid(p, h)
        };
    }
    if (ka === 'point' && isPlaneLike(kb)) {
        const p = (a.c as { p: V3 }).p;
        const P = asPlane(b.c);
        const sd = signedDistPlane(p, P);
        const h = projectPointPlane(p, P);
        const v = Math.abs(sd);
        if (v <= tolerance.eps * scaleOf(p)) return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: `${A} thuộc mặt phẳng ${B} nên khoảng cách bằng 0` };
        aux.segments.push({ a: p, b: h });
        const hn = auxName(h, ['H', 'E', 'F', 'K']);
        aux.points.push({ p: h, label: hn.label });
        aux.rightAngles.push({ at: h, u: norm(sub(p, h)), v: P.e1 });
        // nếu chân đường vuông góc nằm ngoài đa giác (mặt của khối) → kéo dài nét đứt tới mặt
        if (P.pts && P.pts.length >= 3) {
            const c0 = centroid(P.pts);
            aux.segments.push({ a: c0, b: h, dashed: true });
        }
        const eq = planeEquationLatex(P);
        return {
            ok: true,
            value: v,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách từ ${A} đến mặt phẳng ${B}`,
            formula: `d(${A}, (P)) = \\dfrac{|ax_0 + by_0 + cz_0 + d|}{\\sqrt{a^2 + b^2 + c^2}}`,
            steps: [`${B}:\\ ${eq}`, `${A}${P3(p)}`, `d = ${[substituted(P, p), nx(v)].filter(Boolean).join(' = ')}`, `\\text{Hình chiếu vuông góc } ${hn.name}${P3(h)}`],
            data: [`Tọa độ ${A}`, `Phương trình mặt phẳng ${B}`],
            aux,
            anchor: mid(p, h)
        };
    }
    if (isLineLike(ka) && isLineLike(kb)) {
        const l1 = asLine(a.c),
            l2 = asLine(b.c);
        const r = lineLine(l1, l2);
        if (r.rel === 'intersect' || r.rel === 'coincide')
            return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: r.rel === 'intersect' ? `${A} và ${B} cắt nhau nên khoảng cách bằng 0` : `${A} và ${B} trùng nhau` };
        if (r.rel === 'parallel') {
            const h = projectPointLine(l2.p, l1);
            aux.segments.push({ a: l2.p, b: h });
            aux.rightAngles.push({ at: h, u: norm(sub(l2.p, h)), v: norm(l1.d) });
            return {
                ok: true,
                value: r.dist,
                dim: 1,
                label: `d(${A}, ${B})`,
                title: `Khoảng cách giữa hai đường thẳng song song ${A}, ${B}`,
                formula: `d(${A}, ${B}) = d(M, ${A}),\\ M \\in ${B}`,
                steps: [`M${P3(l2.p)} \\in ${B}`, `d = ${nx(r.dist)}`],
                data: [`${A} \\parallel ${B}`],
                aux,
                anchor: mid(l2.p, h)
            };
        }
        const n = cross(l1.d, l2.d);
        const w = sub(l2.p, l1.p);
        aux.segments.push({ a: r.pa, b: r.pb });
        const ia = auxName(r.pa, ['I', 'E', 'M']),
            jb = auxName(r.pb, ['J', 'F', 'N']);
        aux.points.push({ p: r.pa, label: ia.label }, { p: r.pb, label: jb.label });
        aux.rightAngles.push({ at: r.pa, u: norm(sub(r.pb, r.pa)), v: norm(l1.d) }, { at: r.pb, u: norm(sub(r.pa, r.pb)), v: norm(l2.d) });
        // kéo dài nét đứt nếu chân vuông góc chung nằm ngoài đoạn
        for (const [l, q] of [
            [l1, r.pa],
            [l2, r.pb]
        ] as [LineVal, V3][]) {
            if (l.kind === 'segment' && l.a && l.b) {
                const t = dot(sub(q, l.a), l.d) / dot(l.d, l.d);
                if (t < 0 || t > 1) aux.segments.push({ a: t < 0 ? l.a : l.b, b: q, dashed: true });
            }
        }
        return {
            ok: true,
            value: r.dist,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách giữa hai đường thẳng chéo nhau ${A} và ${B}`,
            formula: `d(${A}, ${B}) = \\dfrac{\\left|[\\vec u, \\vec v] \\cdot \\overrightarrow{MN}\\right|}{\\left|[\\vec u, \\vec v]\\right|}`,
            steps: [
                `\\vec u = ${P3(l1.d)},\\ \\vec v = ${P3(l2.d)}`,
                `[\\vec u, \\vec v] = ${P3(n)},\\ \\overrightarrow{MN} = ${P3(w)}`,
                `d = \\dfrac{${nx(Math.abs(dot(n, w)))}}{${nx(len(n))}} = ${nx(r.dist)}`,
                `\\text{Đoạn vuông góc chung } ${ia.name}${jb.name},\\ ${ia.name}${P3(r.pa)},\\ ${jb.name}${P3(r.pb)}`
            ],
            data: [`${A}, ${B} chéo nhau`],
            aux,
            anchor: mid(r.pa, r.pb)
        };
    }
    if (isLineLike(ka) && isPlaneLike(kb)) {
        const l = asLine(a.c),
            P = asPlane(b.c);
        const r = linePlane(l, P);
        if (r.rel !== 'parallel') return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: r.rel === 'inside' ? `${A} nằm trong ${B}` : `${A} cắt ${B} nên khoảng cách bằng 0` };
        const h = projectPointPlane(l.p, P);
        aux.segments.push({ a: l.p, b: h });
        aux.rightAngles.push({ at: h, u: norm(sub(l.p, h)), v: norm(l.d) });
        return {
            ok: true,
            value: r.dist,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách giữa đường thẳng ${A} và mặt phẳng ${B} song song`,
            formula: `d(${A}, ${B}) = d(M, ${B}),\\ M \\in ${A}`,
            steps: [`M${P3(l.p)} \\in ${A}`, `${B}: ${planeEquationLatex(P)}`, `d = ${nx(r.dist)}`],
            data: [`${A} \\parallel ${B}`],
            aux,
            anchor: mid(l.p, h)
        };
    }
    if (isPlaneLike(ka) && isPlaneLike(kb)) {
        const P = asPlane(a.c),
            Q = asPlane(b.c);
        const r = planePlane(P, Q);
        if (r.rel !== 'parallel') return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: r.rel === 'coincide' ? 'Hai mặt phẳng trùng nhau' : 'Hai mặt phẳng cắt nhau nên khoảng cách bằng 0' };
        const h = projectPointPlane(P.o, Q);
        aux.segments.push({ a: P.o, b: h });
        aux.rightAngles.push({ at: h, u: norm(sub(P.o, h)), v: Q.e1 });
        return {
            ok: true,
            value: r.dist,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách giữa hai mặt phẳng song song ${A}, ${B}`,
            formula: `d(${A}, ${B}) = d(M, ${B}),\\ M \\in ${A}`,
            steps: [`${A}: ${planeEquationLatex(P)}`, `${B}: ${planeEquationLatex(Q)}`, `d = ${nx(r.dist)}`],
            data: [`${A} \\parallel ${B}`],
            aux,
            anchor: mid(P.o, h)
        };
    }
    if (ka === 'point' && kb === 'sphere') {
        const p = (a.c as { p: V3 }).p;
        const s = b.c.k === 'sphere' ? b.c : ((b.c as { shape: { c: V3; r: number } }).shape as { c: V3; r: number });
        const dc = dist(p, s.c);
        const v = Math.abs(dc - s.r);
        const q = dc > 1e-12 ? addScaled(s.c, norm(sub(p, s.c)), s.r) : addScaled(s.c, [0, 0, 1], s.r);
        aux.segments.push({ a: p, b: q });
        return {
            ok: true,
            value: v,
            dim: 1,
            label: `d(${A}, ${B})`,
            title: `Khoảng cách từ ${A} đến mặt cầu ${B}`,
            formula: `d = \\left| ${A}I - R \\right|`,
            steps: [`${A}I = ${nx(dc)},\\ R = ${nx(s.r)}`, `d = ${nx(v)}`],
            data: [],
            aux,
            note: dc < s.r ? `${A} nằm trong mặt cầu` : dc - s.r <= 1e-9 ? `${A} nằm trên mặt cầu` : `${A} nằm ngoài mặt cầu`,
            anchor: mid(p, q)
        };
    }
    if (ka === 'point' && kb === 'solid') {
        const p = (a.c as { p: V3 }).p;
        const s = b.c as Extract<Computed, { k: 'solid' }>;
        if (!s.poly || s.convex === false) return fail(title, 'Chỉ hỗ trợ khoảng cách từ điểm đến khối đa diện lồi');
        const r = distPointConvex(s.poly, p);
        if (r.where !== 'outside') return { ok: true, value: 0, dim: 1, label: `d(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: r.where === 'inside' ? `${A} nằm trong khối` : `${A} nằm trên mặt khối` };
        aux.segments.push({ a: p, b: r.q });
        return { ok: true, value: r.d, dim: 1, label: `d(${A}, ${B})`, title: `Khoảng cách từ ${A} đến khối ${B}`, formula: `d = \\min_{X \\in ${B}} ${A}X`, steps: [`d = ${nx(r.d)}`], data: [], aux, anchor: mid(p, r.q) };
    }
    return fail(title, 'Chưa hỗ trợ khoảng cách giữa hai loại đối tượng này');
}

// ------------------------------------------------------------------ GÓC

function trigExtra(phi: number): MeasureResult['extra'] {
    const out: NonNullable<MeasureResult['extra']> = [
        { label: '\\cos', value: Math.cos(phi), dim: 0, trig: true },
        { label: '\\sin', value: Math.sin(phi), dim: 0, trig: true }
    ];
    if (Math.abs(Math.cos(phi)) > 1e-12) out.push({ label: '\\tan', value: Math.tan(phi), dim: 0, trig: true });
    return out;
}

function angleMeasure(a: MeasureRef, b: MeasureRef): MeasureResult {
    let ka = cat(a.c),
        kb = cat(b.c);
    const rank = (k: Cat) => (k === 'vector' ? 0 : isLineLike(k) ? 1 : isPlaneLike(k) ? 2 : 3);
    if (rank(kb) < rank(ka)) {
        [a, b] = [b, a];
        [ka, kb] = [kb, ka];
    }
    const A = a.obj.name,
        B = b.obj.name;
    const aux = emptyAux();
    const title = `Góc giữa ${A} và ${B}`;
    if (ka === 'vector' && kb === 'vector') {
        const u = (a.c as { v: V3 }).v,
            v = (b.c as { v: V3 }).v;
        if (len(u) < 1e-14 || len(v) < 1e-14) return fail(title, 'Có vectơ bằng 0: góc không xác định');
        const phi = angleBetween(u, v);
        const from = (a.c as { from: V3 }).from;
        aux.arcs.push({ at: from, u: norm(u), v: norm(v) });
        return {
            ok: true,
            value: phi,
            dim: 0,
            label: `(\\vec{${A}}, \\vec{${B}})`,
            title: `Góc giữa hai vectơ ${A}, ${B}`,
            formula: `\\cos(\\vec u, \\vec v) = \\dfrac{\\vec u \\cdot \\vec v}{|\\vec u|\\,|\\vec v|}`,
            steps: [`\\vec u \\cdot \\vec v = ${nx(dot(u, v))},\\ |\\vec u| = ${nx(len(u))},\\ |\\vec v| = ${nx(len(v))}`, `\\cos = ${nx(dot(u, v) / (len(u) * len(v)))}`],
            data: [],
            aux,
            extra: trigExtra(phi),
            anchor: from
        };
    }
    if (isLineLike(ka) && isLineLike(kb)) {
        const l1 = asLine(a.c),
            l2 = asLine(b.c);
        const c = Math.abs(dot(l1.d, l2.d)) / (len(l1.d) * len(l2.d));
        const phi = Math.acos(Math.min(1, c));
        const r = lineLine(l1, l2);
        const at = r.rel === 'intersect' ? r.p : r.rel === 'skew' ? r.pa : l1.p;
        if (r.rel === 'skew') {
            aux.segments.push({ a: addScaled(at, norm(l2.d), -len(l2.d) * 0.5), b: addScaled(at, norm(l2.d), len(l2.d) * 0.5), dashed: true });
        }
        const u = norm(l1.d);
        let v = norm(l2.d);
        if (dot(u, v) < 0) v = scale(v, -1);
        if (phi > 1e-9) aux.arcs.push({ at, u, v });
        return {
            ok: true,
            value: phi,
            dim: 0,
            label: `(${A}, ${B})`,
            title: `Góc giữa hai đường thẳng ${A}, ${B}`,
            formula: `\\cos\\varphi = \\dfrac{|\\vec u \\cdot \\vec v|}{|\\vec u|\\,|\\vec v|},\\ 0^\\circ \\le \\varphi \\le 90^\\circ`,
            steps: [`\\vec u = ${P3(l1.d)},\\ \\vec v = ${P3(l2.d)}`, `\\cos\\varphi = \\dfrac{${nx(Math.abs(dot(l1.d, l2.d)))}}{${nx(len(l1.d) * len(l2.d))}} = ${nx(c)}`],
            data: [r.rel === 'skew' ? `${A}, ${B} chéo nhau: tịnh tiến ${B} tới cắt ${A}` : r.rel === 'parallel' ? `${A} ∥ ${B}` : `${A} cắt ${B}`],
            aux,
            note: Math.abs(c) < 1e-12 ? `${A} ⟂ ${B}` : undefined,
            extra: trigExtra(phi),
            anchor: at
        };
    }
    if (isLineLike(ka) && isPlaneLike(kb)) {
        const l = asLine(a.c),
            P = asPlane(b.c);
        const s = Math.abs(dot(norm(l.d), P.n));
        const phi = Math.asin(Math.min(1, s));
        const r = linePlane(l, P);
        if (r.rel === 'intersect') {
            const O = r.p;
            // lấy điểm khác O trên đường (ưu tiên đầu mút xa O)
            const cands = [l.a, l.b, addScaled(O, l.d, 1)].filter(Boolean) as V3[];
            let M = cands[0];
            for (const q of cands) if (dist(q, O) > dist(M, O)) M = q;
            const H = projectPointPlane(M, P);
            const nO = nameAt(O),
                nM = nameAt(M),
                nH = nameAt(H);
            const hAux = nH ? null : auxName(H, ['H', 'E', 'F', 'K']);
            const hName = nH ?? hAux!.name;
            const oName = nO ?? 'O';
            const projStep =
                nM && dist(O, H) > 1e-9
                    ? `\\text{Hình chiếu của } ${A} \\text{ lên } ${B} \\text{ là } ${oName}${hName} \\Rightarrow \\varphi = \\widehat{${nM}${oName}${hName}}`
                    : `\\text{Góc giữa } ${A} \\text{ và hình chiếu của nó trên } ${B}`;
            const projData = nM
                ? `${hName} là hình chiếu vuông góc của ${nM} lên ${B}${nO ? `; ${A} cắt ${B} tại ${nO}` : ''}`
                : `${hName} là hình chiếu vuông góc của một điểm của ${A} lên ${B}`;
            aux.points.push({ p: O }, { p: H, label: hAux?.label });
            aux.segments.push({ a: M, b: H, dashed: false });
            if (dist(O, H) > 1e-9) {
                aux.segments.push({ a: O, b: H });
                aux.rightAngles.push({ at: H, u: norm(sub(M, H)), v: norm(sub(O, H)) });
                aux.arcs.push({ at: O, u: norm(sub(M, O)), v: norm(sub(H, O)) });
            }
            return {
                ok: true,
                value: phi,
                dim: 0,
                label: `(${A}, ${B})`,
                title: `Góc giữa đường thẳng ${A} và mặt phẳng ${B}`,
                formula: `\\sin\\varphi = \\dfrac{|\\vec u \\cdot \\vec n|}{|\\vec u|\\,|\\vec n|}`,
                steps: [`\\vec u = ${P3(l.d)},\\ ${B}: ${planeEquationLatex(P)}`, `\\sin\\varphi = ${nx(s)}`, projStep],
                data: [projData],
                aux,
                note: Math.abs(s - 1) < 1e-12 ? `${A} ⟂ ${B}` : undefined,
                extra: trigExtra(phi),
                anchor: O
            };
        }
        return {
            ok: true,
            value: 0,
            dim: 0,
            label: `(${A}, ${B})`,
            title,
            formula: '',
            steps: [],
            data: [],
            aux,
            note: r.rel === 'inside' ? `${A} nằm trong ${B}: góc bằng 0°` : `${A} song song với ${B}: góc bằng 0°`
        };
    }
    if (isPlaneLike(ka) && isPlaneLike(kb)) {
        const P = asPlane(a.c),
            Q = asPlane(b.c);
        const c = Math.abs(dot(P.n, Q.n));
        const phi = Math.acos(Math.min(1, c));
        const r = planePlane(P, Q);
        if (r.rel === 'intersect') {
            // điểm M trên giao tuyến gần "nội dung" của hai mặt
            const cp = P.pts?.length ? centroid(P.pts) : P.o,
                cq = Q.pts?.length ? centroid(Q.pts) : Q.o;
            const M = projectPointLine(mid(cp, cq), { p: r.p, d: r.d });
            let w1 = norm(cross(P.n, r.d)),
                w2 = norm(cross(Q.n, r.d));
            if (dot(w1, sub(cp, M)) < 0) w1 = scale(w1, -1);
            if (dot(w2, sub(cq, M)) < 0) w2 = scale(w2, -1);
            const L = Math.max(1, dist(cp, M), dist(cq, M)) * 0.8;
            aux.segments.push({ a: addScaled(M, r.d, -L), b: addScaled(M, r.d, L), dashed: true });
            aux.segments.push({ a: M, b: addScaled(M, w1, L) }, { a: M, b: addScaled(M, w2, L) });
            aux.rightAngles.push({ at: M, u: w1, v: r.d }, { at: M, u: w2, v: r.d });
            let v2 = w2;
            if (dot(w1, w2) < 0) v2 = scale(w2, -1);
            if (phi > 1e-9) aux.arcs.push({ at: M, u: w1, v: v2 });
            return {
                ok: true,
                value: phi,
                dim: 0,
                label: `(${A}, ${B})`,
                title: `Góc giữa hai mặt phẳng ${A} và ${B}`,
                formula: `\\cos\\varphi = \\dfrac{|\\vec{n_1} \\cdot \\vec{n_2}|}{|\\vec{n_1}|\\,|\\vec{n_2}|}`,
                steps: [`${A}: ${planeEquationLatex(P)}`, `${B}: ${planeEquationLatex(Q)}`, `\\cos\\varphi = ${nx(c)}`, `\\text{Hai đường (nét phụ) cùng vuông góc với giao tuyến tại một điểm}`],
                data: ['Giao tuyến của hai mặt phẳng'],
                aux,
                note: c < 1e-12 ? `${A} ⟂ ${B}` : undefined,
                extra: trigExtra(phi),
                anchor: M
            };
        }
        return { ok: true, value: 0, dim: 0, label: `(${A}, ${B})`, title, formula: '', steps: [], data: [], aux, note: r.rel === 'coincide' ? 'Hai mặt phẳng trùng nhau' : 'Hai mặt phẳng song song: góc bằng 0°' };
    }
    return fail(title, 'Chưa hỗ trợ góc giữa hai loại đối tượng này');
}

function angle3(refs: MeasureRef[]): MeasureResult {
    const [a, o, b] = refs;
    const pa = (a.c as { p: V3 }).p,
        po = (o.c as { p: V3 }).p,
        pb = (b.c as { p: V3 }).p;
    const u = sub(pa, po),
        v = sub(pb, po);
    const title = `Góc ${a.obj.name}${o.obj.name}${b.obj.name}`;
    if (len(u) < 1e-12 || len(v) < 1e-12) return fail(title, 'Có hai điểm trùng nhau: góc không xác định');
    const phi = angleBetween(u, v);
    const aux = emptyAux();
    if (Math.abs(phi - Math.PI / 2) < 1e-9) aux.rightAngles.push({ at: po, u: norm(u), v: norm(v) });
    else aux.arcs.push({ at: po, u: norm(u), v: norm(v) });
    const N = `\\widehat{${a.obj.name}${o.obj.name}${b.obj.name}}`;
    return {
        ok: true,
        value: phi,
        dim: 0,
        label: N,
        title,
        formula: `\\cos ${N} = \\dfrac{\\overrightarrow{${o.obj.name}${a.obj.name}} \\cdot \\overrightarrow{${o.obj.name}${b.obj.name}}}{${o.obj.name}${a.obj.name} \\cdot ${o.obj.name}${b.obj.name}}`,
        steps: [`\\cos ${N} = \\dfrac{${nx(dot(u, v))}}{${nx(len(u) * len(v))}} = ${nx(dot(u, v) / (len(u) * len(v)))}`],
        data: [],
        aux,
        extra: trigExtra(phi),
        anchor: po
    };
}

function dihedral(refs: MeasureRef[]): MeasureResult {
    const [ra, rb, rc, rd] = refs;
    const A = (ra.c as { p: V3 }).p,
        B = (rb.c as { p: V3 }).p,
        C = (rc.c as { p: V3 }).p,
        D = (rd.c as { p: V3 }).p;
    const n = [ra, rb, rc, rd].map((r) => r.obj.name);
    const title = `Góc nhị diện [${n[2]}, ${n[0]}${n[1]}, ${n[3]}]`;
    const e = sub(B, A);
    if (len(e) < 1e-12) return fail(title, 'Cạnh của nhị diện suy biến');
    const eu = norm(e);
    const perp = (X: V3) => {
        const w = sub(X, A);
        return sub(w, scale(eu, dot(w, eu)));
    };
    const w1 = perp(C),
        w2 = perp(D);
    if (len(w1) < 1e-12 || len(w2) < 1e-12) return fail(title, 'Một điểm nằm trên cạnh của nhị diện: nửa mặt phẳng không xác định');
    const phi = angleBetween(w1, w2);
    const M = projectPointLine(C, { p: A, d: e });
    const aux = emptyAux();
    const L = Math.max(len(w1), len(w2)) * 0.7;
    aux.segments.push({ a: M, b: addScaled(M, norm(w1), L) }, { a: M, b: addScaled(M, norm(w2), L) });
    aux.rightAngles.push({ at: M, u: norm(w1), v: eu }, { at: M, u: norm(w2), v: eu });
    aux.arcs.push({ at: M, u: norm(w1), v: norm(w2) });
    return {
        ok: true,
        value: phi,
        dim: 0,
        label: `[${n[2]}, ${n[0]}${n[1]}, ${n[3]}]`,
        title,
        formula: '\\varphi = (\\vec{w_1}, \\vec{w_2}),\\ \\vec{w_i} \\perp \\text{cạnh, nằm trong từng nửa mặt phẳng}',
        steps: [`\\vec{w_1} = ${P3(w1)},\\ \\vec{w_2} = ${P3(w2)}`, `\\cos\\varphi = ${nx(dot(w1, w2) / (len(w1) * len(w2)))}`],
        data: [`Cạnh ${n[0]}${n[1]}, hai nửa mặt phẳng chứa ${n[2]} và ${n[3]}`],
        aux,
        extra: trigExtra(phi),
        anchor: M
    };
}

// ------------------------------------------------------------------ ĐỘ DÀI, DIỆN TÍCH

function lengthMeasure(r: MeasureRef): MeasureResult {
    const N = r.obj.name;
    const c = r.c;
    const aux = emptyAux();
    if (c.k === 'line' && c.kind === 'segment') {
        return { ok: true, value: len(c.d), dim: 1, label: N, title: `Độ dài đoạn ${N}`, formula: `${N} = |\\overrightarrow{${N}}|`, steps: [`${N} = ${nx(len(c.d))}`], data: [], aux, anchor: mid(c.a!, c.b!) };
    }
    if (c.k === 'vector') return { ok: true, value: len(c.v), dim: 1, label: `|\\vec{${N}}|`, title: `Độ dài vectơ ${N}`, formula: '|\\vec u| = \\sqrt{x^2 + y^2 + z^2}', steps: [`|\\vec{${N}}| = \\sqrt{${nx(c.v[0])}^2 + ${nx(c.v[1])}^2 + ${nx(c.v[2])}^2} = ${nx(len(c.v))}`], data: [], aux, anchor: add(c.from, scale(c.v, 0.5)) };
    if (c.k === 'circle') return { ok: true, value: 2 * Math.PI * c.r, dim: 1, label: `C_{${N}}`, title: `Chu vi đường tròn ${N}`, formula: 'C = 2\\pi r', steps: [`C = 2\\pi \\cdot ${nx(c.r)} = ${nx(2 * Math.PI * c.r, true)}`], data: [], aux, allowPi: true, anchor: c.c };
    if (c.k === 'polygon' || c.k === 'section') {
        let p = 0;
        for (let i = 0; i < c.pts.length; i++) p += dist(c.pts[i], c.pts[(i + 1) % c.pts.length]);
        return { ok: true, value: p, dim: 1, label: `P_{${N}}`, title: `Chu vi ${N}`, formula: 'P = \\sum \\text{độ dài các cạnh}', steps: [`P = ${nx(p)}`], data: [], aux, anchor: centroid(c.pts) };
    }
    return fail(`Độ dài ${N}`, 'Đối tượng này không có độ dài');
}

function areaMeasure(r: MeasureRef): MeasureResult {
    const isSec = r.obj.kind === 'section';
    const N = isSec ? r.obj.name.replace(/^Thiết diện\s*/, '') || r.obj.name.trim() : r.obj.name;
    // thiết diện: kí hiệu S_td như sách giáo khoa, tên mặt cắt nằm ở tiêu đề
    const SL = isSec ? 'S_{\\text{td}}' : `S_{${low(N)}}`;
    const secTitle = isSec ? `Diện tích thiết diện${N && N !== 'Thiết diện' ? ` ${N.startsWith('(') ? `cắt bởi mặt phẳng ${N}` : N}` : ''}` : '';
    const c = r.c;
    const aux = emptyAux();
    if (c.k === 'polygon' || (c.k === 'section' && c.pts.length >= 3 && !c.curve)) {
        const pts = c.pts;
        const A = polygonArea(pts);
        if (pts.length === 3) {
            const cr = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
            // tên thật của ba đỉnh; thiết diện thì đỉnh không có tên: gọi hai cạnh chung đỉnh là u, v
            const v = /^([A-Z][\d'′]*)([A-Z][\d'′]*)([A-Z][\d'′]*)$/.exec(N);
            const uv = v ? `\\overrightarrow{${v[1]}${v[2]}}, \\overrightarrow{${v[1]}${v[3]}}`.replace(/′/g, "'") : '\\vec u, \\vec v';
            return {
                ok: true,
                value: A,
                dim: 2,
                label: SL,
                title: isSec ? secTitle : `Diện tích tam giác ${N}`,
                formula: `S = \\tfrac12 \\left|[${uv}]\\right|`,
                steps: [...(isSec ? [`\\text{Thiết diện là ${classifyPolygon(pts)}}`] : []), `[${uv}] = ${P3(cr)}`, `S = \\tfrac12 \\cdot ${nx(len(cr))} = ${nx(A)}`],
                data: [],
                aux,
                anchor: centroid(pts)
            };
        }
        return {
            ok: true,
            value: A,
            dim: 2,
            label: SL,
            title: isSec ? secTitle : `Diện tích đa giác ${N}`,
            formula: 'S = \\tfrac12 \\left| \\sum_i \\overrightarrow{OP_i} \\times \\overrightarrow{OP_{i+1}} \\right| \\ \\text{(công thức Newell)}',
            steps: isSec ? [`\\text{Thiết diện là ${classifyPolygon(pts)} (${pts.length} đỉnh)}`, `S = ${nx(A)}`] : [`S = ${nx(A)}`],
            data: [`${pts.length} đỉnh`],
            aux,
            note: c.k === 'polygon' && !c.planar ? 'Các đỉnh không đồng phẳng: diện tích chỉ có nghĩa với đa giác phẳng' : undefined,
            anchor: centroid(pts)
        };
    }
    if (c.k === 'section' && c.curve) {
        return {
            ok: true,
            value: c.curve.area,
            dim: 2,
            label: SL,
            title: secTitle,
            formula: c.curve.kind === 'circle' ? 'S = \\pi r^2' : c.curve.kind === 'ellipse' ? 'S = \\pi a b' : c.curve.kind === 'rect' ? 'S = \\text{dài} \\times \\text{rộng}' : 'S \\approx \\text{diện tích đa giác lấy mẫu}',
            steps: [`S ${c.curve.exact ? '=' : '\\approx'} ${nx(c.curve.area, true)}`],
            data: [c.curve.name],
            aux,
            allowPi: c.curve.exact,
            note: c.curve.exact ? undefined : 'Giá trị GẦN ĐÚNG (biên được lấy mẫu)',
            anchor: centroid(c.pts)
        };
    }
    if (c.k === 'circle') return { ok: true, value: Math.PI * c.r * c.r, dim: 2, label: `S_{${low(N)}}`, title: `Diện tích hình tròn ${N}`, formula: 'S = \\pi r^2', steps: [`S = \\pi \\cdot ${nx(c.r)}^2 = ${nx(Math.PI * c.r * c.r, true)}`], data: [], aux, allowPi: true, anchor: c.c };
    if (c.k === 'sphere') return { ok: true, value: 4 * Math.PI * c.r * c.r, dim: 2, label: `S_{${low(N)}}`, title: `Diện tích mặt cầu ${N}`, formula: 'S = 4\\pi R^2', steps: [`S = 4\\pi \\cdot ${nx(c.r)}^2 = ${nx(4 * Math.PI * c.r * c.r, true)}`], data: [], aux, allowPi: true, anchor: c.c };
    if (c.k === 'solid') return surfaceMeasure(r);
    return fail(`Diện tích ${N}`, 'Đối tượng này không có diện tích');
}

function roundSurface(R: RoundData): { lateral: number; total: number; formula: string; steps: string[] } {
    const { r0, r1, h } = R;
    switch (R.shape) {
        case 'cylinder':
            return { lateral: 2 * Math.PI * r0 * h, total: 2 * Math.PI * r0 * h + 2 * Math.PI * r0 * r0, formula: 'S_{xq} = 2\\pi r h,\\ S_{tp} = 2\\pi r h + 2\\pi r^2', steps: [`r = ${nx(r0)},\\ h = ${nx(h)}`] };
        case 'cone': {
            const l = Math.hypot(r0, h);
            return { lateral: Math.PI * r0 * l, total: Math.PI * r0 * l + Math.PI * r0 * r0, formula: 'S_{xq} = \\pi r l,\\ l = \\sqrt{r^2 + h^2},\\ S_{tp} = \\pi r l + \\pi r^2', steps: [`r = ${nx(r0)},\\ h = ${nx(h)},\\ l = ${nx(l)}`] };
        }
        case 'frustum': {
            const l = Math.hypot(r0 - r1, h);
            return { lateral: Math.PI * (r0 + r1) * l, total: Math.PI * (r0 + r1) * l + Math.PI * (r0 * r0 + r1 * r1), formula: 'S_{xq} = \\pi (R + r) l,\\ l = \\sqrt{(R - r)^2 + h^2},\\ S_{tp} = S_{xq} + \\pi (R^2 + r^2)', steps: [`R = ${nx(r0)},\\ r = ${nx(r1)},\\ l = ${nx(l)}`] };
        }
        case 'sphere':
            return { lateral: 4 * Math.PI * r0 * r0, total: 4 * Math.PI * r0 * r0, formula: 'S = 4\\pi R^2', steps: [`R = ${nx(r0)}`] };
        case 'hemisphere':
            return { lateral: 2 * Math.PI * r0 * r0, total: 3 * Math.PI * r0 * r0, formula: 'S_{\\text{mặt cong}} = 2\\pi R^2,\\ S_{tp} = 3\\pi R^2', steps: [`R = ${nx(r0)}`] };
        case 'tube':
            return { lateral: 2 * Math.PI * (r0 + r1) * h, total: 2 * Math.PI * (r0 + r1) * h + 2 * Math.PI * (r0 * r0 - r1 * r1), formula: 'S_{tp} = 2\\pi (R + r) h + 2\\pi (R^2 - r^2)', steps: [`R = ${nx(r0)},\\ r = ${nx(r1)},\\ h = ${nx(h)}`] };
    }
}

function surfaceMeasure(r: MeasureRef): MeasureResult {
    const N = r.obj.name;
    const c = r.c as Extract<Computed, { k: 'solid' }>;
    const aux = emptyAux();
    if (c.round) {
        const s = roundSurface(c.round);
        // mặt cầu chỉ có một diện tích: không chia xung quanh, toàn phần
        if (c.round.shape === 'sphere')
            return { ok: true, value: s.total, dim: 2, label: 'S', title: `Diện tích ${/cầu/.test(N) ? N[0].toLowerCase() + N.slice(1) : `mặt cầu ${N}`}`, formula: s.formula, steps: [...s.steps, `S = ${nx(s.total, true)}`], data: [], aux, allowPi: true, anchor: c.round.c };
        return {
            ok: true,
            value: s.total,
            dim: 2,
            label: `S_{tp}`,
            title: `Diện tích toàn phần ${lower(N)}`,
            formula: s.formula,
            steps: [...s.steps, `S_{xq} = ${nx(s.lateral, true)},\\ S_{tp} = ${nx(s.total, true)}`],
            data: [],
            aux,
            allowPi: true,
            extra: [{ label: 'S_{xq}', value: s.lateral, dim: 2, allowPi: true }],
            anchor: c.round.c
        };
    }
    if (c.revolve) {
        if (c.revolve.lateral === undefined) return fail(`Diện tích ${N}`, c.revolve.note);
        return { ok: true, value: c.revolve.lateral, dim: 2, label: 'S', title: `Diện tích mặt tròn xoay ${N}`, formula: 'S = \\theta \\sum_i \\bar r_i \\ell_i \\ \\text{(định lý Pappus)}', steps: [`S = ${nx(c.revolve.lateral, true)}`], data: [c.revolve.note], aux, allowPi: true, note: 'Không tính các cạnh nằm trên trục quay' };
    }
    const P = c.poly ?? null;
    if (!P) return fail(`Diện tích ${N}`, 'Chưa hỗ trợ diện tích cho khối này');
    const total = surfaceArea(P);
    const lat = lateralArea(P);
    const faces = P.faces.map((_, i) => faceArea(P, i));
    return {
        ok: true,
        value: total,
        dim: 2,
        label: 'S_{tp}',
        title: `Diện tích toàn phần ${lower(N)}`,
        formula: 'S_{tp} = \\sum S_{\\text{mặt}},\\ S_{xq} = S_{tp} - S_{\\text{đáy}}',
        steps: [`${P.faces.length}\\ \\text{mặt: } ${faces.map((x) => nx(x)).join(' + ')}`, `S_{tp} = ${nx(total)}`, P.bases?.length ? `S_{xq} = ${nx(lat)}` : '\\text{(không phân biệt mặt đáy)}'],
        data: [],
        aux,
        extra: P.bases?.length ? [{ label: 'S_{xq}', value: lat, dim: 2 }] : undefined,
        anchor: centroid(P.pts)
    };
}

/** đề chỉ hỏi diện tích xung quanh: lấy S_xq làm kết quả chính, S_tp thành kết quả phụ */
function lateralOnly(r: MeasureResult, N: string): MeasureResult {
    const xq = r.extra?.find((x) => x.label === 'S_{xq}');
    if (!r.ok || !xq) return r;
    return { ...r, value: xq.value, label: 'S_{xq}', title: `Diện tích xung quanh ${lower(N)}`, extra: [{ label: 'S_{tp}', value: r.value, dim: 2, allowPi: r.allowPi }] };
}

// ------------------------------------------------------------------ THỂ TÍCH

function roundVolume(R: RoundData): { v: number; formula: string; steps: string } {
    const { r0, r1, h } = R;
    switch (R.shape) {
        case 'cylinder':
            return { v: Math.PI * r0 * r0 * h, formula: 'V = \\pi r^2 h', steps: `V = \\pi \\cdot ${nx(r0)}^2 \\cdot ${nx(h)}` };
        case 'cone':
            return { v: (Math.PI * r0 * r0 * h) / 3, formula: 'V = \\tfrac13 \\pi r^2 h', steps: `V = \\tfrac13 \\pi \\cdot ${nx(r0)}^2 \\cdot ${nx(h)}` };
        case 'frustum':
            return { v: (Math.PI * h * (r0 * r0 + r0 * r1 + r1 * r1)) / 3, formula: 'V = \\tfrac13 \\pi h (R^2 + Rr + r^2)', steps: `V = \\tfrac13 \\pi \\cdot ${nx(h)} (${nx(r0)}^2 + ${nx(r0)}\\cdot${nx(r1)} + ${nx(r1)}^2)` };
        case 'sphere':
            return { v: (4 / 3) * Math.PI * r0 ** 3, formula: 'V = \\tfrac43 \\pi R^3', steps: `V = \\tfrac43 \\pi \\cdot ${nx(r0)}^3` };
        case 'hemisphere':
            return { v: (2 / 3) * Math.PI * r0 ** 3, formula: 'V = \\tfrac23 \\pi R^3', steps: `V = \\tfrac23 \\pi \\cdot ${nx(r0)}^3` };
        case 'tube':
            return { v: Math.PI * (r0 * r0 - r1 * r1) * h, formula: 'V = \\pi (R^2 - r^2) h', steps: `V = \\pi (${nx(r0)}^2 - ${nx(r1)}^2) \\cdot ${nx(h)}` };
    }
}

/** tứ diện cho bằng tọa độ: V = ⅙ |[AB, AC] · AD| */
function tetraByVectors(P: PolyhedronData, N: string, [a, b, c, d]: string[]): MeasureResult {
    const [A, B, C, D] = P.pts;
    const w = cross(sub(B, A), sub(C, A));
    const t = dot(w, sub(D, A));
    const v = (x: string) => `\\overrightarrow{${a}${x}}`;
    return {
        ok: true,
        value: Math.abs(t) / 6,
        dim: 3,
        label: `V_{${low(N)}}`,
        title: `Thể tích khối tứ diện ${N}`,
        formula: `V = \\tfrac16 \\left| [${v(b)}, ${v(c)}] \\cdot ${v(d)} \\right|`,
        steps: [
            `${v(b)} = ${P3(sub(B, A))},\\ ${v(c)} = ${P3(sub(C, A))},\\ ${v(d)} = ${P3(sub(D, A))}`,
            `[${v(b)}, ${v(c)}] = ${P3(w)}`,
            `[${v(b)}, ${v(c)}] \\cdot ${v(d)} = ${nx(t)}`,
            `V = \\tfrac16 \\cdot ${nx(Math.abs(t))} = ${nx(Math.abs(t) / 6)}`
        ],
        data: ['Tọa độ bốn đỉnh'],
        aux: emptyAux(),
        anchor: centroid(P.pts)
    };
}

/** V = ⅓ · S đáy · h, viết theo tên đỉnh trên hình */
function pyramidVolume(P: PolyhedronData, top: number, baseIdx: number[], N: string, title: string, check: string): MeasureResult {
    const aux = emptyAux();
    const bp = baseIdx.map((i) => P.pts[i]);
    const S = polygonArea(bp);
    const n = newell(bp);
    const pl = makePlane(n, dot(n, bp[0]), centroid(bp), bp);
    const apex = P.pts[top];
    const h = Math.abs(signedDistPlane(apex, pl));
    const H = projectPointPlane(apex, pl);
    aux.segments.push({ a: apex, b: H });
    aux.rightAngles.push({ at: H, u: norm(sub(apex, H)), v: pl.e1 });
    const names = bp.map((p) => nameAt(p));
    const face = names.every(Boolean) ? names.join('') : '';
    const [an, hn] = [nameAt(apex), nameAt(H)];
    const SB = face ? `S_{${face}}` : 'S_{\\text{đáy}}';
    const height = an && hn ? `${an}${hn}` : an && face ? `d(${an}, (${face}))` : 'd(\\text{đỉnh}, \\text{đáy})';
    return {
        ok: true,
        value: (S * h) / 3,
        dim: 3,
        label: `V_{${low(N)}}`,
        title,
        formula: 'V = \\tfrac13 \\cdot S_{\\text{đáy}} \\cdot h',
        steps: [`${SB} = ${nx(S)}`, `h = ${height} = ${nx(h)}`, `V = \\tfrac13 \\cdot ${nx(S)} \\cdot ${nx(h)} = ${nx((S * h) / 3)}`],
        check,
        data: ['Diện tích đáy', 'Chiều cao'],
        aux,
        extra: [
            { label: 'S_{\\text{đáy}}', value: S, dim: 2 },
            { label: 'h', value: h, dim: 1 }
        ],
        anchor: centroid(P.pts)
    };
}

// ------------------------------------------------------------------ tỉ số thể tích

interface Split {
    /** V(khối nhỏ) = ratio · V(khối lớn) */
    ratio: number;
    formula: string;
    steps: string[];
}
/** đi vòng quanh một mặt theo thứ tự đọc tên khối: S.MNPQ → M, N, P, Q */
function inOrder(face: number[] | undefined): number[] | undefined {
    if (!face) return undefined;
    const i = face.indexOf(Math.min(...face));
    const r = [...face.slice(i), ...face.slice(0, i)];
    return r[1] <= r[r.length - 1] ? r : [r[0], ...r.slice(1).reverse()];
}
const dfrac = (a: string, b: string) => `\\dfrac{${a}}{${b}}`;

/**
 * Khối nhỏ có chung đỉnh S với khối lớn, các đỉnh còn lại nằm trên các tia từ S tới đỉnh của khối lớn:
 * V(S.XYZ) / V(S.ABC) = SX/SA · SY/SB · SZ/SC. Đáy tứ giác thì chia đôi theo một đường chéo.
 */
function splitBy(small: MeasureRef, big: MeasureRef): Split | null {
    const [p, q] = [small.c, big.c].map((c) => (c.k === 'solid' ? c.poly : undefined));
    if (!p || !q || p.pts.length < 4 || p.pts.length > 5) return null;
    const named = (P: PolyhedronData) => P.pts.map((at) => ({ at, n: nameAt(at) ?? '' }));
    const [xs, as] = [named(p), named(q)];
    if (![...xs, ...as].every((x) => x.n)) return null;
    const total = volume(q);
    const [Vs, Vb] = [small, big].map((r) => `V_{${low(r.obj.name)}}`);
    for (let i = 0; i < xs.length; i++) {
        const s = xs[i];
        if (!as.some((a) => dist(a.at, s.at) < 1e-7)) continue;
        const rest = xs.length === 4 ? xs.filter((x) => x !== s) : inOrder(p.faces.find((f) => f.length === 4 && !f.includes(i)))?.map((k) => xs[k]);
        if (!rest) continue;
        const pairs = rest.flatMap((x) => {
            const w = sub(x.at, s.at);
            const a = as.find((y) => {
                const u = sub(y.at, s.at);
                return len(u) > 1e-7 && len(cross(u, w)) < 1e-7 * len(u) * Math.max(1, len(w)) && dot(u, w) > 0;
            });
            return a ? [{ x, a, k: len(w) / len(sub(a.at, s.at)) }] : [];
        });
        if (pairs.length < rest.length || new Set(pairs.map((y) => y.a)).size < pairs.length || pairs.every((y) => Math.abs(y.k - 1) < 1e-9)) continue;
        const parts = (pairs.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]).map((t) => {
            const y = t.map((k) => pairs[k]);
            const [a, b, c] = y.map((z) => sub(z.a.at, s.at));
            const moved = y.filter((z) => Math.abs(z.k - 1) > 1e-9);
            return {
                y,
                moved,
                k: y.reduce((m, z) => m * z.k, 1),
                w: Math.abs(dot(cross(a, b), c)) / 6 / total,
                sn: pairs.length === 3 ? Vs : `V_{${s.n}.${y.map((z) => z.x.n).join('')}}`,
                bn: as.length === 4 ? Vb : `V_{${s.n}.${y.map((z) => z.a.n).join('')}}`
            };
        });
        const ratio = parts.reduce((m, t) => m + t.w * t.k, 0);
        if (!(total > 0) || parts.some((t) => t.w < 1e-12) || Math.abs(ratio - volume(p) / total) > 1e-9) continue;
        const seg = (z: { x: { n: string }; a: { n: string } }) => dfrac(s.n + z.x.n, s.n + z.a.n);
        const steps = parts.flatMap((t) => {
            const list = t.moved.length ? t.moved : t.y;
            const nums = list.map((z) => nx(z.k)).join(' \\cdot ');
            const line = `${dfrac(t.sn, t.bn)} = ${list.map(seg).join(' \\cdot ')} = ${nums}${list.length > 1 ? ` = ${nx(t.k)}` : ''}`;
            const same = Math.abs(t.k - 1) < 1e-9;
            return [...(same ? [] : [line]), ...(as.length > 4 ? [`${t.bn} = ${nx(t.w)}\\,${Vb}${same ? '' : ` \\Rightarrow ${t.sn} = ${nx(t.w * t.k)}\\,${Vb}`}`] : [])];
        });
        if (parts.length > 1) steps.push(`${dfrac(Vs, Vb)} = ${parts.map((t) => nx(t.w * t.k)).join(' + ')} = ${nx(ratio)}`);
        return { ratio, formula: `${dfrac(parts[0].sn, parts[0].bn)} = ${parts[0].y.map(seg).join(' \\cdot ')}`, steps };
    }
    return null;
}

/** thể tích khối con (S.AMN…) theo thể tích khối đã có trên hình */
function volumeBySplit(r: MeasureRef): MeasureResult | null {
    if (r.obj.def.type !== 'hull') return null;
    for (const big of solidsNow()) {
        if (big.id === r.id || big.obj.def.type === 'hull') continue;
        const t = splitBy(r, big);
        const v = t && volumeMeasure(big);
        if (!t || !v?.ok) continue;
        const [N, B] = [r.obj.name, big.obj.name];
        const [Vs, Vb] = [N, B].map((n) => `V_{${low(n)}}`);
        // đề cho thẳng thể tích khối lớn thì diện tích đáy, chiều cao chỉ là số minh họa: không nêu
        const line = v.steps.find((x) => x.startsWith('V = ') && !/\{,\}\d{3}/.test(x));
        const pts = (r.c as { poly: PolyhedronData }).poly.pts;
        return {
            ok: true,
            value: t.ratio * v.value,
            dim: 3,
            label: Vs,
            title: pts.length === 4 && !/\./.test(N) ? `Thể tích khối tứ diện ${N}` : `Thể tích khối chóp ${N}`,
            formula: t.formula,
            steps: [...t.steps, line ? `${Vb}${line.slice(1)}` : `${Vb} = ${nx(v.value)}`, `${Vs} = ${nx(t.ratio)} \\cdot ${nx(v.value)} = ${nx(t.ratio * v.value)}`],
            data: [`Thể tích khối ${B}`, 'Tỉ số các đoạn thẳng trên cạnh chung đỉnh'],
            aux: emptyAux(),
            extra: [{ label: Vb, value: v.value, dim: 3 }],
            anchor: centroid(pts)
        };
    }
    return null;
}

function polyVolume(P: PolyhedronData, N: string): MeasureResult {
    const V = volume(P);
    const aux = emptyAux();
    const m = P.meta ?? { kind: 'poly' };
    const check = `V = ${nx(V)}`;
    const base = (idx: number[]) => idx.map((i) => P.pts[i]);
    // khối dựng từ các điểm (S.AMN, S.AMKN…): bốn đỉnh là tứ diện; các đỉnh còn lại đồng phẳng là hình chóp
    if (P.pts.length === 4 && m.kind !== 'pyramid') {
        const named = P.pts.map((p) => nameAt(p));
        if (named.every((n) => n && coordNames.has(n))) return tetraByVectors(P, N, named as string[]);
        // đỉnh nào có chân đường cao đã có tên trên hình thì tính theo đỉnh đó
        const foot = [0, 1, 2, 3].find((v) => {
            const bp = base([0, 1, 2, 3].filter((i) => i !== v));
            const n = newell(bp);
            return !!nameAt(projectPointPlane(P.pts[v], makePlane(n, dot(n, bp[0]), bp[0])));
        });
        const v = foot ?? 0;
        return pyramidVolume(P, v, [0, 1, 2, 3].filter((i) => i !== v), N, /\./.test(N) ? `Thể tích khối chóp ${N}` : `Thể tích khối tứ diện ${N}`, check);
    }
    if (m.kind === 'poly') {
        for (let v = 0; v < P.pts.length; v++) {
            const f = P.faces.find((f) => f.length === P.pts.length - 1 && !f.includes(v));
            if (f) return pyramidVolume(P, v, inOrder(f)!, N, `Thể tích khối chóp ${N}`, check);
        }
    }
    if (m.kind === 'pyramid') return pyramidVolume(P, m.apex, m.base, N, `Thể tích khối chóp ${N}`, check);
    if (m.kind === 'prism' || m.kind === 'box') {
        const bottom = m.kind === 'prism' ? m.bottom : [0, 1, 2, 3];
        const top = m.kind === 'prism' ? m.top : [4, 5, 6, 7];
        const bp = base(bottom);
        const S = polygonArea(bp);
        const n = newell(bp);
        const pl = makePlane(n, dot(n, bp[0]), centroid(bp), bp);
        const h = Math.abs(signedDistPlane(P.pts[top[0]], pl));
        if (m.kind === 'box') {
            return {
                ok: true,
                value: m.a * m.b * m.c,
                dim: 3,
                label: `V_{${low(N)}}`,
                title: `Thể tích khối hộp chữ nhật ${N}`,
                formula: 'V = a \\cdot b \\cdot c',
                steps: [`V = ${nx(m.a)} \\cdot ${nx(m.b)} \\cdot ${nx(m.c)} = ${nx(m.a * m.b * m.c)}`],
                check,
                data: ['Ba kích thước'],
                aux,
                anchor: centroid(P.pts)
            };
        }
        const H = projectPointPlane(P.pts[top[0]], pl);
        // tên đáy và đường cao trên hình: S(ABC), h = AA' hoặc A'H
        const names = bp.map((p) => nameAt(p));
        const face = names.every(Boolean) ? names.join('') : '';
        const SB = face ? `S_{${face}}` : 'S_{\\text{đáy}}';
        const [tn, hn] = [nameAt(P.pts[top[0]]), nameAt(H)];
        const height = tn && hn ? (m.right ? `${hn}${tn}` : `${tn}${hn}`) : tn && face ? `d(${tn}, (${face}))` : '';
        if (!m.right) {
            aux.segments.push({ a: P.pts[top[0]], b: H });
            aux.rightAngles.push({ at: H, u: norm(sub(P.pts[top[0]], H)), v: pl.e1 });
        }
        return {
            ok: true,
            value: S * h,
            dim: 3,
            label: `V_{${low(N)}}`,
            title: `Thể tích khối lăng trụ ${N}`,
            formula: 'V = S_{\\text{đáy}} \\cdot h',
            steps: [`${SB} = ${nx(S)}`, `h = ${height ? `${height} = ` : ''}${nx(h)}`, `V = ${nx(S)} \\cdot ${nx(h)} = ${nx(S * h)}`],
            check,
            data: ['Diện tích đáy', 'Chiều cao'],
            aux,
            extra: [
                { label: 'S_{\\text{đáy}}', value: S, dim: 2 },
                { label: 'h', value: h, dim: 1 }
            ],
            anchor: centroid(P.pts)
        };
    }
    if (m.kind === 'frustum') {
        const bp = base(m.bottom),
            tp = base(m.top);
        const S1 = polygonArea(bp),
            S2 = polygonArea(tp);
        const n = newell(bp);
        const pl = makePlane(n, dot(n, bp[0]), centroid(bp), bp);
        const h = Math.abs(signedDistPlane(tp[0], pl));
        const v = (h / 3) * (S1 + S2 + Math.sqrt(S1 * S2));
        return {
            ok: true,
            value: v,
            dim: 3,
            label: `V_{${low(N)}}`,
            title: `Thể tích khối chóp cụt ${N}`,
            formula: "V = \\tfrac h3 \\left(S + S' + \\sqrt{S S'}\\right)",
            steps: [`S = ${nx(S1)},\\ S' = ${nx(S2)},\\ h = ${nx(h)}`, `V = ${nx(v)}`],
            check,
            data: ['Diện tích hai đáy', 'Chiều cao'],
            aux,
            anchor: centroid(P.pts)
        };
    }
    if (m.kind === 'truncPrism') {
        const bp = base(m.bottom);
        const S = polygonArea(bp);
        const hs = m.top.map((i, k) => dist(P.pts[i], P.pts[m.bottom[k]]));
        const v = (S * (hs[0] + hs[1] + hs[2])) / 3;
        return {
            ok: true,
            value: v,
            dim: 3,
            label: `V_{${low(N)}}`,
            title: `Thể tích khối lăng trụ đứng cụt ${N}`,
            formula: "V = S_{ABC} \\cdot \\dfrac{AA' + BB' + CC'}{3}",
            steps: [`S = ${nx(S)},\\ AA' = ${nx(hs[0])},\\ BB' = ${nx(hs[1])},\\ CC' = ${nx(hs[2])}`, `V = ${nx(v)}`],
            check,
            data: [],
            aux,
            anchor: centroid(P.pts)
        };
    }
    return {
        ok: true,
        value: V,
        dim: 3,
        label: `V_{${low(N)}}`,
        title: `Thể tích khối đa diện ${N}`,
        formula: 'V = \\tfrac16 \\left|\\sum_{\\text{mặt}} \\sum_k [\\overrightarrow{OP_0}, \\overrightarrow{OP_k}] \\cdot \\overrightarrow{OP_{k+1}}\\right|',
        steps: [`\\text{Chia khối thành các tứ diện chung một đỉnh rồi cộng thể tích}`, `V = ${nx(V)}`],
        data: [`${P.faces.length} mặt, ${P.pts.length} đỉnh`],
        aux,
        anchor: centroid(P.pts)
    };
}

function volumeMeasure(r: MeasureRef): MeasureResult {
    const N = r.obj.name;
    const c = r.c;
    if (c.k === 'sphere') {
        const v = (4 / 3) * Math.PI * c.r ** 3;
        return { ok: true, value: v, dim: 3, label: `V_{${low(N)}}`, title: `Thể tích khối cầu ${N}`, formula: 'V = \\tfrac43 \\pi R^3', steps: [`V = ${nx(v, true)}`], data: [], aux: emptyAux(), allowPi: true, anchor: c.c };
    }
    if (c.k !== 'solid') return fail(`Thể tích ${N}`, 'Đối tượng này không phải là khối');
    if (c.round) {
        const rv = roundVolume(c.round);
        return { ok: true, value: rv.v, dim: 3, label: `V_{${low(N)}}`, title: `Thể tích ${lower(N, 'khối')}`, formula: rv.formula, steps: [`${rv.steps} = ${nx(rv.v, true)}`], data: [], aux: emptyAux(), allowPi: true, anchor: c.round.c };
    }
    if (c.revolve) {
        if (c.revolve.volume === undefined) return fail(`Thể tích ${N}`, c.revolve.note);
        return {
            ok: true,
            value: c.revolve.volume,
            dim: 3,
            label: `V_{${low(N)}}`,
            title: `Thể tích khối tròn xoay ${N}`,
            formula: 'V = \\theta \\cdot d \\cdot S \\ \\text{(định lý Pappus thứ hai)}',
            steps: [`\\theta = ${nx(c.revolve.angle, true)}`, `V = ${nx(c.revolve.volume, true)}`],
            data: [c.revolve.note],
            aux: emptyAux(),
            allowPi: true
        };
    }
    if (c.parts) {
        const vs = c.parts.map(volume);
        const tot = vs.reduce((a, b) => a + b, 0) - (c.overlap ?? 0);
        return {
            ok: true,
            value: tot,
            dim: 3,
            label: `V_{${low(N)}}`,
            title: `Thể tích khối ghép ${N}`,
            formula: 'V = \\sum V_i - V_{\\text{chung}}',
            steps: [`${vs.map((x) => nx(x)).join(' + ')}${c.overlap ? ` - ${nx(c.overlap)}` : ''} = ${nx(tot)}`],
            data: [c.note ?? ''],
            aux: emptyAux()
        };
    }
    if (c.poly) {
        if (c.convex === false) {
            const res = polyVolume({ ...c.poly, meta: { kind: 'poly' } }, N);
            res.note = 'Khối không lồi: thể tích tính theo định lý Gauss (đúng khi các mặt không tự cắt)';
            return res;
        }
        return volumeBySplit(r) ?? polyVolume(c.poly, N);
    }
    return fail(`Thể tích ${N}`, 'Chưa hỗ trợ thể tích cho khối này');
}

function radiusMeasure(r: MeasureRef, which: string): MeasureResult {
    const N = r.obj.name;
    const c = r.c;
    if (c.k === 'circle' || c.k === 'sphere') return { ok: true, value: c.r, dim: 1, label: `R_{${N}}`, title: `Bán kính ${N}`, formula: '', steps: [`R = ${nx(c.r)}`], data: [], aux: emptyAux(), anchor: c.c };
    if (c.k === 'solid' && c.poly) {
        const P = c.poly;
        if (which === 'in') {
            const q = inscribedSphere(P);
            if ('err' in q) return fail(`Bán kính mặt cầu nội tiếp ${N}`, q.err);
            const V = volume(P),
                S = surfaceArea(P);
            const ax = emptyAux();
            ax.points.push({ p: q.c, label: auxName(q.c, ['I', 'J', 'K']).label });
            return { ok: true, value: (3 * V) / S, dim: 1, label: 'r', title: `Bán kính mặt cầu nội tiếp ${N}`, formula: 'r = \\dfrac{3V}{S_{tp}}', steps: [`V = ${nx(V)},\\ S_{tp} = ${nx(S)}`, `r = ${nx((3 * V) / S)}`], data: ['Tâm cách đều mọi mặt'], aux: ax, anchor: q.c };
        }
        const s = sphereThrough(P.pts);
        if ('err' in s) return fail(`Bán kính mặt cầu ngoại tiếp ${N}`, s.err);
        const aux = emptyAux();
        const ic = auxName(s.c, ['I', 'J', 'K']);
        aux.points.push({ p: s.c, label: ic.label });
        aux.segments.push({ a: s.c, b: P.pts[0], dashed: true });
        return { ok: true, value: s.r, dim: 1, label: 'R', title: `Bán kính mặt cầu ngoại tiếp ${N}`, formula: `${ic.name}A = ${ic.name}B = ${ic.name}C = \\dots = R`, steps: [`${ic.name}${P3(s.c)}`, `R = ${nx(s.r)}`], data: ['Tâm cách đều mọi đỉnh'], aux, anchor: s.c };
    }
    return fail(`Bán kính ${N}`, 'Đối tượng này không có bán kính');
}

/** (x - 1), x, (x + 2) */
const shift = (v: string, x: number) => (Math.abs(x) < 1e-12 ? v : `(${v} ${x < 0 ? '+' : '-'} ${nx(Math.abs(x))})`);
const signed = (x: number, first = false) => `${x < 0 ? (first ? '-' : ' - ') : first ? '' : ' + '}${nx(Math.abs(x))}`;

/** phương trình mặt phẳng, đường thẳng, mặt cầu; tọa độ điểm */
function equationMeasure(r: MeasureRef, doc: GeoDoc): MeasureResult {
    const N = r.obj.name.replace(/′/g, "'");
    const c = r.c;
    const base = { ok: true, value: 0, dim: 0 as const, pure: true as const, data: [], aux: emptyAux() };
    const nameOf = (id: Id) => (doc.objects[id]?.name ?? '').replace(/′/g, "'");
    if (c.k === 'point') return { ...base, label: '', title: `Tọa độ điểm ${N}`, formula: '', steps: [], tex: `${N}${P3(c.p)}`, anchor: c.p };
    if (isPlaneLike(cat(c))) {
        const P = asPlane(c);
        const co = planeCoefs(P);
        const n = co.slice(0, 3) as V3;
        const d = r.obj.def;
        const steps: string[] = [];
        let at: { name: string; p: V3 } = { name: 'M', p: P.o };
        if (d.type === 'plane3' && P.pts && P.pts.length === 3) {
            const [A, B, C] = [d.a, d.b, d.c].map(nameOf);
            const [a, b, q] = P.pts;
            const w = cross(sub(b, a), sub(q, a));
            at = { name: A, p: a };
            steps.push(`\\overrightarrow{${A}${B}} = ${P3(sub(b, a))},\\ \\overrightarrow{${A}${C}} = ${P3(sub(q, a))}`, `[\\overrightarrow{${A}${B}}, \\overrightarrow{${A}${C}}] = ${P3(w)}`);
        }
        steps.push(`\\text{Vectơ pháp tuyến } \\vec n = ${P3(n)},\\ \\text{đi qua } ${at.name}${P3(at.p)}`);
        const terms = n.map((k, i) => (Math.abs(k) < 1e-12 ? '' : `${k < 0 ? '-' : '+'} ${Math.abs(Math.abs(k) - 1) < 1e-12 ? '' : nx(Math.abs(k))}${shift('xyz'[i], at.p[i])}`)).filter(Boolean);
        steps.push(`${terms.join(' ').replace(/^\+ /, '').replace(/^- /, '-')} = 0`);
        return { ...base, label: N, title: `Phương trình mặt phẳng ${N}`, formula: 'a(x - x_0) + b(y - y_0) + c(z - z_0) = 0,\\quad \\vec n = (a;\\ b;\\ c)', steps, tex: planeEquationLatex(P), anchor: P.o };
    }
    if (isLineLike(cat(c))) {
        const l = asLine(c);
        // vectơ chỉ phương với hệ số gọn
        const m = Math.min(...l.d.filter((x) => Math.abs(x) > 1e-12).map(Math.abs));
        let u = l.d;
        for (let k = 1; k <= 60; k++) {
            const w = scale(l.d, k / m);
            if (w.every((x) => Math.abs(x - Math.round(x)) < 1e-7)) {
                u = w.map(Math.round) as V3;
                break;
            }
        }
        const row = (v: string, x: number, k: number) => `${v} = ${Math.abs(x) < 1e-12 && Math.abs(k) > 1e-12 ? '' : nx(x)}${Math.abs(k) < 1e-12 ? '' : `${signed(k, Math.abs(x) < 1e-12).replace(/(^|[ -])1$/, '$1')}t`}`;
        const canon = u.every((k) => Math.abs(k) > 1e-12) ? [`\\text{Dạng chính tắc: } ${u.map((k, i) => `\\dfrac{${shift('xyz'[i], l.p[i]).replace(/^\((.*)\)$/, '$1')}}{${nx(k)}}`).join(' = ')}`] : [];
        return {
            ...base,
            label: N,
            title: `Phương trình đường thẳng ${N}`,
            formula: '\\begin{cases} x = x_0 + at \\\\ y = y_0 + bt \\\\ z = z_0 + ct \\end{cases}',
            steps: [`\\text{Vectơ chỉ phương } \\vec u = ${P3(u)},\\ \\text{đi qua } ${P3(l.p)}`, ...canon],
            tex: `\\begin{cases} ${row('x', l.p[0], u[0])} \\\\ ${row('y', l.p[1], u[1])} \\\\ ${row('z', l.p[2], u[2])} \\end{cases}`,
            anchor: l.p
        };
    }
    if (c.k === 'sphere') {
        const sq = (v: string, x: number) => `${shift(v, x)}^2`;
        return {
            ...base,
            label: N,
            title: `Phương trình mặt cầu ${N}`,
            formula: '(x - a)^2 + (y - b)^2 + (z - c)^2 = R^2',
            steps: [`\\text{Tâm } I${P3(c.c)}`, `R = ${nx(c.r)}`],
            tex: `${sq('x', c.c[0])} + ${sq('y', c.c[1])} + ${sq('z', c.c[2])} = ${nx(c.r * c.r)}`,
            anchor: c.c
        };
    }
    return fail(`Phương trình ${N}`, 'Chỉ viết phương trình cho mặt phẳng, đường thẳng và mặt cầu');
}

/** tỉ số thể tích của hai khối */
function ratioMeasure(a: MeasureRef, b: MeasureRef): MeasureResult {
    const [A, B] = [a.obj.name, b.obj.name];
    const title = `Tỉ số thể tích ${A} và ${B}`;
    const [x, y] = [volumeMeasure(a), volumeMeasure(b)];
    for (const r of [x, y]) if (!r.ok) return fail(title, r.reason ?? 'Chưa tính được thể tích');
    if (!(y.value > 0)) return fail(title, `Thể tích ${B} bằng 0`);
    const value = x.value / y.value;
    const allowPi = x.allowPi || y.allowPi;
    const [la, lb] = [`V_{${low(A)}}`, `V_{${low(B)}}`];
    const direct = splitBy(a, b);
    const inverse = direct ? null : splitBy(b, a);
    if (direct || inverse)
        return {
            ok: true,
            value,
            dim: 0,
            pure: true,
            label: dfrac(la, lb),
            title,
            formula: (direct ?? inverse)!.formula,
            steps: [...(direct ?? inverse)!.steps, ...(inverse ? [`${dfrac(la, lb)} = ${nx(value)}`] : [])],
            data: ['Hai khối chung một đỉnh, các đỉnh còn lại nằm trên các cạnh qua đỉnh đó'],
            aux: emptyAux(),
            ...(x.anchor ? { anchor: x.anchor } : {})
        };
    return {
        ok: true,
        value,
        dim: 0,
        pure: true,
        label: `\\dfrac{${la}}{${lb}}`,
        title,
        formula: `\\dfrac{${la}}{${lb}}`,
        steps: [`${la} = ${nx(x.value, allowPi)}`, `${lb} = ${nx(y.value, allowPi)}`, `\\dfrac{${la}}{${lb}} = ${nx(value)}`],
        data: ['Hai thể tích tính theo cùng một đơn vị'],
        aux: emptyAux(),
        ...(x.anchor ? { anchor: x.anchor } : {})
    };
}

export function computeMeasure(what: MeasureKind, refs: MeasureRef[], doc: GeoDoc, opts?: Record<string, unknown>, names?: NameAt, solids?: () => MeasureRef[]): MeasureResult {
    solidsNow = solids ?? (() => []);
    coordNames = new Set(Object.values(doc.objects ?? {}).filter((o) => o.kind === 'point' && o.def.type === 'coords').map((o) => o.name));
    const r = measureOf(what, refs, doc, opts, names);
    return r.ok && typeof opts?.round === 'number' ? { ...r, round: opts.round } : r;
}

function measureOf(what: MeasureKind, refs: MeasureRef[], _doc: GeoDoc, opts?: Record<string, unknown>, names?: NameAt): MeasureResult {
    nameAt = names ?? (() => undefined);
    usedNames = new Set(Object.values(_doc.objects ?? {}).filter((o) => o.kind === 'point').map((o) => o.name));
    const trig = (r: MeasureResult): MeasureResult => {
        const fn = opts?.fn as NonNullable<MeasureResult['fn']>['name'] | undefined;
        if (!r.ok || !fn) return r;
        const v = { cos: Math.cos(r.value), sin: Math.sin(r.value), tan: Math.tan(r.value), cot: 1 / Math.tan(r.value) }[fn];
        return Number.isFinite(v) && Math.abs(v) < 1e12 ? { ...r, fn: { name: fn, value: Math.abs(v) < 1e-14 ? 0 : v } } : r;
    };
    try {
        switch (what) {
            case 'distance':
                if (refs.length !== 2) return fail('Khoảng cách', 'Cần chọn hai đối tượng');
                return distanceMeasure(refs[0], refs[1]);
            case 'angle':
                if (refs.length !== 2) return fail('Góc', 'Cần chọn hai đối tượng');
                return trig(angleMeasure(refs[0], refs[1]));
            case 'angle3':
                if (refs.length !== 3) return fail('Góc', 'Cần chọn ba điểm');
                return trig(angle3(refs));
            case 'dihedral':
                if (refs.length !== 4) return fail('Góc nhị diện', 'Cần bốn điểm: hai đầu cạnh và một điểm trên mỗi mặt');
                return trig(dihedral(refs));
            case 'length':
                return lengthMeasure(refs[0]);
            case 'area':
                return areaMeasure(refs[0]);
            case 'surface':
                return opts?.which === 'lateral' ? lateralOnly(surfaceMeasure(refs[0]), refs[0].obj.name) : surfaceMeasure(refs[0]);
            case 'volume':
                return volumeMeasure(refs[0]);
            case 'radius':
                return radiusMeasure(refs[0], String(opts?.which ?? 'circum'));
            case 'ratio':
                if (refs.length !== 2) return fail('Tỉ số thể tích', 'Cần chọn hai khối');
                return ratioMeasure(refs[0], refs[1]);
            case 'equation':
                return equationMeasure(refs[0], _doc);
        }
    } catch (e) {
        return fail('Phép đo', e instanceof Error ? e.message : String(e));
    }
}

export const radToDeg = deg;
