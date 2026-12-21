// Kiểm thử bắt buộc A–L (mục 17 của đặc tả) cho các phép toán cốt lõi.
import { describe, expect, it } from 'vitest';
import { DocDraft, freeSolid } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { recognize } from '../src/geometry-core/exact';
import { edges, sectionConvex, volume } from '../src/geometry-core/polyhedron';
import { plane3 } from '../src/geometry-core/primitives';
import type { Computed, GeoDoc, PlaneVal } from '../src/geometry-core/types';
import { dist, dot, len, sub, cross, norm } from '../src/geometry-core/vec3';
import { verifyLocus } from '../src/locus/analytic';
import { parseDoc, serializeDoc } from '../src/persistence/serialize';
import { checkFact } from '../src/relations/relations';
import { build, pt, template } from './helpers';

const solidOf = (c: Computed) => {
    if (c.k !== 'solid' || !c.poly) throw new Error('không phải khối đa diện');
    return c.poly;
};
const measure = (c: Computed) => {
    if (c.k !== 'measure') throw new Error('không phải phép đo: ' + JSON.stringify(c));
    return c.result;
};

describe('TEST A — Tứ diện đều', () => {
    const { doc, c, solid } = template('tetra-regular', { a: 4 });
    const P = solidOf(c[solid]);
    it('có 4 đỉnh, 6 cạnh, 4 mặt', () => {
        expect(P.pts.length).toBe(4);
        expect(edges(P).length).toBe(6);
        expect(P.faces.length).toBe(4);
    });
    it('sáu cạnh bằng nhau và bằng 4', () => {
        for (const [a, b] of edges(P)) expect(dist(P.pts[a], P.pts[b])).toBeCloseTo(4, 12);
    });
    it('dữ kiện của mẫu được kiểm tra lại bằng tọa độ', () => {
        const facts = doc.facts.filter((f) => f.check && f.check.rel !== 'info');
        expect(facts.length).toBeGreaterThan(0);
        for (const f of facts) expect(checkFact(doc, c, f).status).toBe('ok');
    });
    it('đổi cạnh vẫn giữ tứ diện đều (ràng buộc được bảo toàn)', () => {
        const { c: c2, solid: s2 } = template('tetra-regular', { a: 7.5 });
        const Q = solidOf(c2[s2]);
        for (const [a, b] of edges(Q)) expect(dist(Q.pts[a], Q.pts[b])).toBeCloseTo(7.5, 12);
    });
    it('thể tích = a³√2/12', () => expect(volume(P)).toBeCloseTo((64 * Math.SQRT2) / 12, 12));
});

describe('TEST B — Tứ diện vuông', () => {
    const { c, id } = template('tetra-trirect', { a: 3, b: 4, c: 5, lbl: 1 });
    const A = pt(c, id('A')),
        B = pt(c, id('B')),
        C = pt(c, id('C')),
        D = pt(c, id('D'));
    it('các cặp vectơ cạnh tại A có tích vô hướng bằng 0', () => {
        expect(dot(sub(B, A), sub(C, A))).toBe(0);
        expect(dot(sub(C, A), sub(D, A))).toBe(0);
        expect(dot(sub(D, A), sub(B, A))).toBe(0);
    });
});

describe('TEST C — Hình chóp S.ABCD đáy vuông cạnh 4, chiều cao 5', () => {
    const { doc, c, id, solid } = template('pyramid', { base: 5, a: 4, h: 5, foot: 0 });
    it('chân đường cao O là tâm hình vuông và SO ⟂ (ABCD)', () => {
        const O = pt(c, id('O')),
            S = pt(c, id('S'));
        const A = pt(c, id('A')),
            Cc = pt(c, id('C'));
        expect(dist(O, [(A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2, 0])).toBeLessThan(1e-12);
        expect(dist(S, O)).toBeCloseTo(5, 12);
        expect(dot(sub(S, O), sub(pt(c, id('B')), A))).toBeCloseTo(0, 12);
    });
    it('thể tích = 80/3 và nhận dạng được dạng phân số', () => {
        const dr = new DocDraft(doc);
        const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [solid] });
        const { computed } = evaluateDoc(dr.done());
        const r = measure(computed[m]);
        expect(r.value).toBeCloseTo(80 / 3, 12);
        expect(recognize(r.value)?.latex).toBe('\\dfrac{80}{3}');
        expect(r.formula).toContain('\\tfrac13');
    });
    it('các cạnh bên bằng nhau (hình chóp đều)', () => {
        const S = pt(c, id('S'));
        const l = ['A', 'B', 'C', 'D'].map((n) => dist(S, pt(c, id(n))));
        for (const x of l) expect(x).toBeCloseTo(l[0], 12);
    });
});

describe('TEST D — Lăng trụ đứng tam giác', () => {
    const { c, id } = template('prism', { base: 4, a: 4, b: 3, ang: 70, lat: 0, h: 6 });
    const [A, B, C, A1, B1, C1] = ['A', 'B', 'C', "A'", "B'", "C'"].map((n) => pt(c, id(n)));
    it('cạnh bên vuông góc với mặt đáy', () => {
        const n = cross(sub(B, A), sub(C, A));
        for (const [p, q] of [
            [A, A1],
            [B, B1],
            [C, C1]
        ])
            expect(len(cross(norm(sub(q, p)), norm(n)))).toBeLessThan(1e-12);
    });
    it('hai đáy song song và bằng nhau', () => {
        const n1 = norm(cross(sub(B, A), sub(C, A))),
            n2 = norm(cross(sub(B1, A1), sub(C1, A1)));
        expect(len(cross(n1, n2))).toBeLessThan(1e-12);
        expect(dist(A, B)).toBeCloseTo(dist(A1, B1), 12);
        expect(dist(B, C)).toBeCloseTo(dist(B1, C1), 12);
        expect(dist(C, A)).toBeCloseTo(dist(C1, A1), 12);
    });
});

describe('TEST E — Hình hộp chữ nhật', () => {
    const { c, id } = template('cuboid', { a: 3, b: 4, c: 5 });
    it('đường chéo không gian = √(a² + b² + c²) = 5√2', () => {
        const d = dist(pt(c, id('A')), pt(c, id("C'")));
        expect(d).toBeCloseTo(Math.sqrt(50), 12);
        expect(recognize(d)?.latex).toBe('5\\sqrt{2}');
    });
});

describe('TEST F — Điểm phụ thuộc', () => {
    it('M là trung điểm AB, kéo A và B thì M cập nhật chính xác', () => {
        const dr = new DocDraft({ version: 1, name: 't', objects: {}, order: [], nextId: 1, facts: [], settings: { tolerance: 1e-9, unitSymbol: '', origin: null, mode: 'constraint', decimals: 3, angleUnit: 'deg' } });
        const A = dr.add('point', { type: 'free', p: [0, 0, 0] });
        const B = dr.add('point', { type: 'free', p: [2, 4, 6] });
        const M = dr.add('point', { type: 'midpoint', a: A, b: B });
        let doc = dr.done();
        expect(pt(evaluateDoc(doc).computed, M)).toEqual([1, 2, 3]);
        doc = { ...doc, objects: { ...doc.objects, [A]: { ...doc.objects[A], def: { type: 'free', p: [-3, 1, 2] } } } };
        doc = { ...doc, objects: { ...doc.objects, [B]: { ...doc.objects[B], def: { type: 'free', p: [5, 7, -2] } } } };
        expect(pt(evaluateDoc(doc).computed, M)).toEqual([1, 4, 0]);
    });
    it('phát hiện chu trình phụ thuộc thay vì cập nhật vô hạn', () => {
        const dr = new DocDraft({ version: 1, name: 't', objects: {}, order: [], nextId: 1, facts: [], settings: { tolerance: 1e-9, unitSymbol: '', origin: null, mode: 'constraint', decimals: 3, angleUnit: 'deg' } });
        const A = dr.add('point', { type: 'free', p: [0, 0, 0] });
        const B = dr.add('point', { type: 'free', p: [1, 0, 0] });
        const M = dr.add('point', { type: 'midpoint', a: A, b: B });
        const doc = dr.done();
        doc.objects[A] = { ...doc.objects[A], def: { type: 'midpoint', a: M, b: B } };
        const r = evaluateDoc(doc);
        expect(r.cycle.sort()).toEqual([A, M].sort());
        expect(r.computed[A].k).toBe('undef');
    });
});

describe('TEST G — Thiết diện', () => {
    it('cắt chóp đều S.ABCD bởi mặt phẳng qua trung điểm SA, SB, SC: hình vuông cạnh 2, đỉnh sắp đúng thứ tự', () => {
        const { doc, id, solid } = template('pyramid', { base: 5, a: 4, h: 5, foot: 0 });
        const dr = new DocDraft(doc);
        const M = dr.add('point', { type: 'midpoint', a: id('S'), b: id('A') });
        const N = dr.add('point', { type: 'midpoint', a: id('S'), b: id('B') });
        const P = dr.add('point', { type: 'midpoint', a: id('S'), b: id('C') });
        const pl = dr.add('plane', { type: 'plane3', a: M, b: N, c: P });
        const sec = dr.add('section', { type: 'section', solid, plane: pl });
        const area = dr.add('measure', { type: 'measure', what: 'area', refs: [sec] });
        const { computed } = evaluateDoc(dr.done());
        const s = computed[sec];
        if (s.k !== 'section') throw new Error();
        expect(s.status).toBe('ok');
        expect(s.pts.length).toBe(4);
        // đa giác lồi: các cạnh liên tiếp quay cùng chiều
        const n = cross(sub(s.pts[1], s.pts[0]), sub(s.pts[2], s.pts[1]));
        for (let i = 0; i < 4; i++) {
            const a = s.pts[i],
                b = s.pts[(i + 1) % 4],
                c = s.pts[(i + 2) % 4];
            expect(dot(cross(sub(b, a), sub(c, b)), n)).toBeGreaterThan(0);
            expect(dist(a, b)).toBeCloseTo(2, 12);
        }
        expect(measure(computed[area]).value).toBeCloseTo(4, 12);
    });
    it('mặt phẳng qua M (trung điểm SA), N (trung điểm SB) và C cho thiết diện tứ giác', () => {
        const { doc, id, solid } = template('pyramid', { base: 5, a: 4, h: 5, foot: 0 });
        const dr = new DocDraft(doc);
        const M = dr.add('point', { type: 'midpoint', a: id('S'), b: id('A') });
        const N = dr.add('point', { type: 'midpoint', a: id('S'), b: id('B') });
        const pl = dr.add('plane', { type: 'plane3', a: M, b: N, c: id('C') });
        const sec = dr.add('section', { type: 'section', solid, plane: pl });
        const { computed } = evaluateDoc(dr.done());
        const s = computed[sec];
        if (s.k !== 'section') throw new Error();
        expect(s.pts.length).toBe(4); // M, N, C, D
        const C = pt(computed, id('C')),
            D = pt(computed, id('D'));
        expect(s.pts.some((p) => dist(p, C) < 1e-9)).toBe(true);
        expect(s.pts.some((p) => dist(p, D) < 1e-9)).toBe(true);
    });
    it('trường hợp suy biến: mặt phẳng chỉ chạm một đỉnh', () => {
        const { c, solid } = template('tetra-regular', { a: 4 });
        const P = solidOf(c[solid]);
        const top = P.pts[3];
        const plane: PlaneVal = { k: 'plane', n: [0, 0, 1], c: top[2], o: top, e1: [1, 0, 0], e2: [0, 1, 0] };
        expect(sectionConvex(P, plane).status).toBe('vertex');
    });
});

describe('TEST H — Khoảng cách từ điểm đến mặt phẳng', () => {
    it('tứ diện vuông O.ABC (OA = OB = OC = 1): d(O, (ABC)) = 1/√3, hình chiếu H(1/3; 1/3; 1/3)', () => {
        const { doc, id } = template('tetra-trirect', { a: 1, b: 1, c: 1, lbl: 0 });
        const dr = new DocDraft(doc);
        const pl = dr.add('plane', { type: 'plane3', a: id('A'), b: id('B'), c: id('C') });
        const H = dr.add('point', { type: 'project', p: id('O'), target: pl });
        const m = dr.add('measure', { type: 'measure', what: 'distance', refs: [id('O'), pl] });
        const { computed } = evaluateDoc(dr.done());
        const r = measure(computed[m]);
        expect(r.value).toBeCloseTo(1 / Math.sqrt(3), 12);
        expect(recognize(r.value)?.latex).toBe('\\dfrac{\\sqrt{3}}{3}');
        const h = pt(computed, H);
        for (const x of h) expect(x).toBeCloseTo(1 / 3, 12);
        expect(r.aux.rightAngles.length).toBe(1);
    });
});

describe('TEST I — Quỹ tích', () => {
    it('M thỏa MA = MB trong mặt phẳng (Oxy) là đường trung trực của AB', () => {
        const { doc, c, id } = build((d) => {
            const A = d.add('point', { type: 'free', p: [1, 0, 0] }, { name: 'A' });
            const B = d.add('point', { type: 'free', p: [3, 2, 0] }, { name: 'B' });
            const P = d.add('plane', { type: 'axisPlane', axis: 'z', k: 0 }, { name: '(Oxy)' });
            d.add('locus', { type: 'locusCond', cond: { kind: 'equidistantPoints', a: A, b: B, inPlane: P } }, { name: 'L' });
        });
        const L = c[id('L')];
        if (L.k !== 'locus') throw new Error(JSON.stringify(L));
        expect(L.sampled).toBe(false);
        expect(L.shape.type).toBe('line');
        if (L.shape.type !== 'line') return;
        // qua trung điểm (2; 1; 0), vuông góc AB, nằm trong Oxy
        const m: [number, number, number] = [2, 1, 0];
        expect(len(cross(sub(m, L.shape.p), L.shape.d))).toBeLessThan(1e-12);
        expect(dot(L.shape.d, [2, 2, 0])).toBeCloseTo(0, 12);
        expect(L.shape.d[2]).toBeCloseTo(0, 12);
        const lc = doc.objects[id('L')].def;
        if (lc.type !== 'locusCond') throw new Error();
        const v = verifyLocus(lc.cond, L.shape, { point: (i) => pt(c, i), plane: (i) => c[i] as PlaneVal, line: () => { throw new Error(); }, num: (e) => Number(e) });
        expect(v.maxErr).toBeLessThan(1e-12);
    });
    it('vệt lấy mẫu được ghi rõ là lấy mẫu', () => {
        const { c, id } = build((d) => {
            const A = d.add('point', { type: 'free', p: [0, 0, 0] }, { name: 'A' });
            const B = d.add('point', { type: 'free', p: [4, 0, 0] }, { name: 'B' });
            const s = d.add('segment', { type: 'through', a: A, b: B }, { name: 'AB' });
            const M = d.add('point', { type: 'onPath', path: s, t: 0.3 }, { name: 'M' });
            const C = d.add('point', { type: 'free', p: [0, 4, 0] }, { name: 'C' });
            const I = d.add('point', { type: 'midpoint', a: M, b: C }, { name: 'I' });
            d.add('locus', { type: 'locusTrace', point: I, driver: M, samples: 50 }, { name: 'T' });
        });
        const T = c[id('T')];
        if (T.k !== 'locus') throw new Error(JSON.stringify(T));
        expect(T.sampled).toBe(true);
        if (T.shape.type !== 'polyline') throw new Error();
        expect(T.shape.pts.length).toBe(51);
        expect(T.shape.pts[0]).toEqual([0, 2, 0]);
        expect(T.shape.pts[50]).toEqual([2, 2, 0]);
    });
});

describe('TEST J — Lưu dự án', () => {
    it('lưu và mở lại: toàn bộ đối tượng, ràng buộc, tham số được phục hồi', () => {
        const { doc, solid, id } = template('prism', { base: 0, a: 3, lat: 2, h: 4 });
        const dr = new DocDraft(doc);
        const t = dr.add('param', { type: 'param', value: 0.25, min: 0, max: 1, step: 0.01 }, { name: 't' });
        const M = dr.add('point', { type: 'ratio', a: id('A'), b: id("B'"), k: 't' }, { name: 'M' });
        const d2 = dr.done();
        const json = serializeDoc(d2);
        const back = parseDoc(json) as GeoDoc;
        expect('error' in back).toBe(false);
        expect(Object.keys(back.objects).sort()).toEqual(Object.keys(d2.objects).sort());
        expect(back.facts.length).toBe(d2.facts.length);
        expect(back.objects[solid].def).toEqual(d2.objects[solid].def);
        const a = evaluateDoc(d2).computed,
            b = evaluateDoc(back).computed;
        expect(pt(b, M)).toEqual(pt(a, M));
        expect(b[t]).toEqual({ k: 'param', value: 0.25 });
    });
    it('từ chối tệp có chu trình hoặc phép dựng lạ', () => {
        expect('error' in (parseDoc('{"version":1,"objects":{"o1":{"id":"o1","name":"A","kind":"point","def":{"type":"hack"}}},"order":["o1"]}') as object)).toBe(true);
        expect('error' in (parseDoc('không phải json') as object)).toBe(true);
    });
});

describe('TEST K — Dữ kiện không hợp lệ', () => {
    it('ba điểm thẳng hàng không xác định mặt phẳng duy nhất', () => {
        const r = plane3([0, 0, 0], [1, 1, 1], [2, 2, 2]);
        expect('err' in r).toBe(true);
        const { c, id } = build((d) => {
            const A = d.add('point', { type: 'free', p: [0, 0, 0] });
            const B = d.add('point', { type: 'free', p: [1, 2, 3] });
            const C = d.add('point', { type: 'free', p: [2, 4, 6] });
            d.add('plane', { type: 'plane3', a: A, b: B, c: C }, { name: '(P)' });
        });
        const P = c[id('(P)')];
        expect(P.k).toBe('undef');
        if (P.k === 'undef') expect(P.reason).toMatch(/thẳng hàng/);
    });
    it('sáu cạnh không tạo thành tứ diện bị báo lỗi', () => {
        const { c, solid } = template('tetra-edges', { ab: 1, ac: 1, ad: 1, bc: 1, bd: 1, cd: 5 });
        expect(c[solid].k).toBe('undef');
    });
});

describe('Chế độ tự do', () => {
    it('chuyển khối mẫu sang tự do: đỉnh thành điểm tự do, dữ kiện bị phá vỡ được phát hiện', () => {
        const { doc, solid, id } = template('tetra-regular', { a: 4 });
        let d2 = freeSolid(doc, solid);
        expect(d2.objects[solid].def.type).toBe('polyhedron');
        const D = id('D');
        expect(d2.objects[D].def.type).toBe('free');
        d2 = { ...d2, objects: { ...d2.objects, [D]: { ...d2.objects[D], def: { type: 'free', p: [0.5, 0.2, 5] } } } };
        const { computed } = evaluateDoc(d2);
        const eq = d2.facts.find((f) => f.check?.rel === 'equalLen')!;
        expect(checkFact(d2, computed, eq).status).toBe('broken');
    });
});
