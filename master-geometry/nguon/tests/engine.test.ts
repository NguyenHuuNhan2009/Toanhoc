// Kiểm thử các thành phần của Geometry Engine: biểu thức, dạng chính xác, bao lồi,
// phép đo (khoảng cách chéo nhau, góc, nhị diện), khai triển, khối tròn xoay.
import { describe, expect, it } from 'vitest';
import { DocDraft } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { recognize } from '../src/geometry-core/exact';
import { evaluate, variablesOf } from '../src/geometry-core/expr';
import { clipConvex, convexHull, intersectConvex, surfaceArea, volume } from '../src/geometry-core/polyhedron';
import { makePlane } from '../src/geometry-core/primitives';
import type { Computed, PolyhedronData } from '../src/geometry-core/types';
import { roundSection } from '../src/sections/round';
import { flatNet, netAt, planNet } from '../src/solids/net';
import { template } from './helpers';

const M = (c: Computed) => {
    if (c.k !== 'measure') throw new Error(JSON.stringify(c));
    return c.result;
};

describe('Biểu thức', () => {
    it('phép toán, nhân ngầm, căn, hàm, dấu phẩy thập phân', () => {
        expect(evaluate('2+3*4')).toBe(14);
        expect(evaluate('2^3^2')).toBe(512);
        expect(evaluate('-2^2')).toBe(-4);
        expect(evaluate('2a', { a: 3 })).toBe(6);
        expect(evaluate('a√3', { a: 2 })).toBeCloseTo(2 * Math.sqrt(3), 14);
        expect(evaluate('3sqrt(2)/2')).toBeCloseTo((3 * Math.SQRT2) / 2, 14);
        expect(evaluate('2pi')).toBeCloseTo(2 * Math.PI, 14);
        expect(evaluate('cosd(60)')).toBeCloseTo(0.5, 14);
        expect(evaluate('2,5')).toBe(2.5);
        expect(evaluate('max(1, 4)')).toBe(4);
        expect(variablesOf('2t + s^2')).toEqual(['t', 's']);
        expect(() => evaluate('2 +')).toThrow();
        expect(() => evaluate('alert(1)')).toThrow();
    });
});

describe('Nhận dạng dạng chính xác', () => {
    it('căn, phân số, π', () => {
        expect(recognize(Math.sqrt(2) / 2)?.latex).toBe('\\dfrac{\\sqrt{2}}{2}');
        expect(recognize(2 * Math.sqrt(3))?.latex).toBe('2\\sqrt{3}');
        expect(recognize(0.75)?.latex).toBe('\\dfrac{3}{4}');
        expect(recognize(12 * Math.PI, { allowPi: true })?.latex).toBe('12\\pi');
        expect(recognize((4 / 3) * Math.PI * 27, { allowPi: true })?.latex).toBe('36\\pi');
        expect(recognize(Math.sqrt(6) / 6)?.latex).toBe('\\dfrac{\\sqrt{6}}{6}');
        expect(recognize((1 + Math.sqrt(5)) / 2)?.latex).toBe('\\dfrac{1 + \\sqrt{5}}{2}');
        expect(recognize(Math.E, { mixed: false })).toBeNull();
    });
});

describe('Bao lồi', () => {
    it('8 đỉnh lập phương (thêm điểm trong) → 6 mặt vuông, thể tích 1', () => {
        const pts: [number, number, number][] = [];
        for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) pts.push([x, y, z]);
        pts.push([0.5, 0.5, 0.5], [0.2, 0.7, 0.4]);
        const h = convexHull(pts) as PolyhedronData;
        expect(h.faces.length).toBe(6);
        expect(h.faces.every((f) => f.length === 4)).toBe(true);
        expect(volume(h)).toBeCloseTo(1, 12);
    });
    it('thập nhị diện đều có 12 mặt ngũ giác, nhị thập diện 20 mặt', () => {
        const d = template('dodecahedron', { a: 2 });
        const dc = d.c[d.solid];
        if (dc.k !== 'solid' || !dc.poly) throw new Error();
        expect(dc.poly.faces.length).toBe(12);
        expect(dc.poly.faces.every((f) => f.length === 5)).toBe(true);
        const i = template('icosahedron', { a: 2 });
        const ic = i.c[i.solid];
        if (ic.k !== 'solid' || !ic.poly) throw new Error();
        expect(ic.poly.faces.length).toBe(20);
        // V = 5(3+√5)/12 a³
        expect(volume(ic.poly)).toBeCloseTo(((5 * (3 + Math.sqrt(5))) / 12) * 8, 10);
    });
});

describe('Phép đo trên hình lập phương cạnh 1', () => {
    const { doc, id, solid } = template('cube', { a: 1 });
    const dr = new DocDraft(doc);
    const AC1 = dr.segment(id('A'), id("C'"));
    const BD = dr.segment(id('B'), id('D'));
    const dSkew = dr.add('measure', { type: 'measure', what: 'distance', refs: [AC1, BD] });
    const ang = dr.add('measure', { type: 'measure', what: 'angle', refs: [AC1, BD] });
    const ABCD = dr.add('plane', { type: 'plane3', a: id('A'), b: id('B'), c: id('C') });
    const angLP = dr.add('measure', { type: 'measure', what: 'angle', refs: [AC1, ABCD] });
    const sa = dr.add('measure', { type: 'measure', what: 'surface', refs: [solid] });
    const { computed } = evaluateDoc(dr.done());
    it("khoảng cách giữa AC' và BD (chéo nhau) = 1/√6", () => {
        expect(M(computed[dSkew]).value).toBeCloseTo(1 / Math.sqrt(6), 12);
        expect(recognize(M(computed[dSkew]).value)?.latex).toBe('\\dfrac{\\sqrt{6}}{6}');
    });
    it("góc giữa AC' và BD bằng 90°", () => expect((M(computed[ang]).value * 180) / Math.PI).toBeCloseTo(90, 10));
    it("góc giữa AC' và (ABCD): tan = 1/√2", () => expect(Math.tan(M(computed[angLP]).value)).toBeCloseTo(1 / Math.SQRT2, 12));
    it('diện tích toàn phần = 6', () => expect(M(computed[sa]).value).toBeCloseTo(6, 12));
});

describe('Góc trong hình chóp', () => {
    it('S.ABCD đáy vuông cạnh a, SA ⟂ đáy, SA = a√2: góc giữa SC và (ABCD) = 45°', () => {
        const { doc, id } = template('pyramid', { base: 5, a: 2, foot: 1, h: 2 * Math.SQRT2 });
        const dr = new DocDraft(doc);
        const pl = dr.add('plane', { type: 'plane3', a: id('A'), b: id('B'), c: id('C') });
        const m = dr.add('measure', { type: 'measure', what: 'angle', refs: [id('SC'), pl] });
        const { computed } = evaluateDoc(dr.done());
        expect((M(computed[m]).value * 180) / Math.PI).toBeCloseTo(45, 10);
    });
    it('chóp tứ giác đều cạnh 2, cao 1: góc giữa (SBC) và (ABCD) = 45°; nhị diện [S, BC, A] = 135°?', () => {
        const { doc, id } = template('pyramid', { base: 5, a: 2, foot: 0, h: 1 });
        const dr = new DocDraft(doc);
        const p1 = dr.add('plane', { type: 'plane3', a: id('S'), b: id('B'), c: id('C') });
        const p2 = dr.add('plane', { type: 'plane3', a: id('A'), b: id('B'), c: id('C') });
        const m = dr.add('measure', { type: 'measure', what: 'angle', refs: [p1, p2] });
        const dh = dr.add('measure', { type: 'measure', what: 'dihedral', refs: [id('B'), id('C'), id('S'), id('A')] });
        const { computed } = evaluateDoc(dr.done());
        expect((M(computed[m]).value * 180) / Math.PI).toBeCloseTo(45, 10);
        // góc nhị diện giữa nửa mặt phẳng chứa S và nửa mặt phẳng chứa A (đáy) = 45°
        expect((M(computed[dh]).value * 180) / Math.PI).toBeCloseTo(45, 10);
    });
});

describe('Khối tròn xoay', () => {
    it('thể tích nón r = 3, h = 4 là 12π; diện tích xung quanh 15π', () => {
        const { doc, solid } = template('cone', { r: 3, h: 4 });
        const dr = new DocDraft(doc);
        const v = dr.add('measure', { type: 'measure', what: 'volume', refs: [solid] });
        const s = dr.add('measure', { type: 'measure', what: 'surface', refs: [solid] });
        const { computed } = evaluateDoc(dr.done());
        expect(recognize(M(computed[v]).value, { allowPi: true })?.latex).toBe('12\\pi');
        expect(M(computed[s]).extra?.[0].value).toBeCloseTo(15 * Math.PI, 12);
    });
    it('thiết diện: cầu → đường tròn chính xác; trụ xiên → elip chính xác', () => {
        const sph = roundSection({ shape: 'sphere', c: [0, 0, 0], axis: [0, 0, 1], h: 0, r0: 5, r1: 5 }, makePlane([0, 0, 1], 3, [0, 0, 3]));
        expect(sph.curve?.kind).toBe('circle');
        expect(sph.curve?.area).toBeCloseTo(16 * Math.PI, 12);
        const n: [number, number, number] = [0, Math.sin(0.3), Math.cos(0.3)];
        const cyl = roundSection({ shape: 'cylinder', c: [0, 0, 0], axis: [0, 0, 1], h: 10, r0: 1, r1: 1 }, makePlane(n, 5 * Math.cos(0.3), [0, 0, 5]));
        expect(cyl.curve?.kind).toBe('ellipse');
        expect(cyl.curve?.area).toBeCloseTo(Math.PI / Math.cos(0.3), 10);
    });
});

describe('Cắt khối và khai triển', () => {
    it('cắt lập phương cạnh 2 bởi mặt phẳng qua tâm → hai phần thể tích 4', () => {
        const { c, solid } = template('cube', { a: 2 });
        const s = c[solid];
        if (s.k !== 'solid' || !s.poly) throw new Error();
        const pl = makePlane([1, 1, 1], 3, [1, 1, 1]);
        const a = clipConvex(s.poly, pl, 1)!,
            b = clipConvex(s.poly, pl, -1)!;
        expect(volume(a)).toBeCloseTo(4, 10);
        expect(volume(b)).toBeCloseTo(4, 10);
        const inter = intersectConvex(s.poly, { ...s.poly, pts: s.poly.pts.map((p) => [p[0] + 1, p[1] + 1, p[2] + 1]) })!;
        expect(volume(inter)).toBeCloseTo(1, 10);
    });
    it('khai triển hình chóp và lập phương: diện tích bảo toàn, không chồng lấn, gấp lại về đúng khối', () => {
        for (const [key, params] of [
            ['cube', { a: 2 }],
            ['pyramid', { base: 5, a: 4, h: 3 }],
            ['prism', { base: 0, a: 3, h: 4 }]
        ] as [string, Record<string, number>][]) {
            const { c, solid } = template(key, params);
            const s = c[solid];
            if (s.k !== 'solid' || !s.poly) throw new Error();
            const plan = planNet(s.poly);
            const flat = flatNet(plan);
            expect(flat.overlap).toBe(false);
            const area2 = flat.polys.reduce((acc, pl) => {
                let a = 0;
                for (let i = 0; i < pl.length; i++) {
                    const p = pl[i],
                        q = pl[(i + 1) % pl.length];
                    a += p[0] * q[1] - q[0] * p[1];
                }
                return acc + Math.abs(a) / 2;
            }, 0);
            expect(area2).toBeCloseTo(surfaceArea(s.poly), 10);
            const folded = netAt(plan, 0);
            folded.forEach((f, fi) => f.forEach((p, k) => expect(Math.hypot(...p.map((x, j) => x - s.poly!.pts[s.poly!.faces[fi][k]][j]))).toBeLessThan(1e-12)));
        }
    });
});
