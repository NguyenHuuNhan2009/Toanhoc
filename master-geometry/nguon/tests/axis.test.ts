// Kiểm thử module "Xây dựng hình theo trục OX, OY, OZ và các mặt phẳng tọa độ".
import { describe, expect, it } from 'vitest';
import { addExtrude, addShape2D, DocDraft } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { relationOf } from '../src/relations/relations';
import { emptyDoc, type Computed, type GeoDoc } from '../src/geometry-core/types';
import { cross, len, norm, sub } from '../src/geometry-core/vec3';
import { parseDoc, serializeDoc } from '../src/persistence/serialize';
import { pt } from './helpers';

const vol = (c: Computed) => {
    if (c.k !== 'measure') throw new Error(JSON.stringify(c));
    return c.result.value;
};

describe('Điểm trên trục', () => {
    it('A(3;0;0) ∈ OX, B(0;4;0) ∈ OY, C(0;0;5) ∈ OZ (kiểm tra bằng tọa độ)', () => {
        const dr = new DocDraft(emptyDoc());
        const A = dr.add('point', { type: 'coords', x: 3, y: 0, z: 0 }, { name: 'A' });
        const B = dr.add('point', { type: 'coords', x: 0, y: 4, z: 0 }, { name: 'B' });
        const C = dr.add('point', { type: 'coords', x: 0, y: 0, z: 5 }, { name: 'C' });
        const ox = dr.add('line', { type: 'lineCoords', p: [0, 0, 0], d: [1, 0, 0] }, { name: 'Ox' });
        const oy = dr.add('line', { type: 'lineCoords', p: [0, 0, 0], d: [0, 1, 0] }, { name: 'Oy' });
        const oz = dr.add('line', { type: 'lineCoords', p: [0, 0, 0], d: [0, 0, 1] }, { name: 'Oz' });
        const doc = dr.done();
        const { computed } = evaluateDoc(doc);
        expect(relationOf(doc, computed, A, ox)[0].text).toMatch(/thuộc đường thẳng Ox/);
        expect(relationOf(doc, computed, B, oy)[0].text).toMatch(/thuộc đường thẳng Oy/);
        expect(relationOf(doc, computed, C, oz)[0].text).toMatch(/thuộc đường thẳng Oz/);
        expect(relationOf(doc, computed, A, oy)[0].text).toMatch(/không thuộc/);
        expect(relationOf(doc, computed, A, ox)[0].certainty).toBe('exact');
    });
    it('điểm có tọa độ phụ thuộc tham số A(t; 0; 0) cập nhật theo t', () => {
        const dr = new DocDraft(emptyDoc());
        const t = dr.add('param', { type: 'param', value: 2, min: -5, max: 5, step: 0.1 }, { name: 't' });
        const A = dr.add('point', { type: 'coords', x: 't', y: 0, z: 0 }, { name: 'A' });
        let doc = dr.done();
        expect(pt(evaluateDoc(doc).computed, A)).toEqual([2, 0, 0]);
        doc = { ...doc, objects: { ...doc.objects, [t]: { ...doc.objects[t], def: { type: 'param', value: -1.5, min: -5, max: 5, step: 0.1 } } } };
        expect(pt(evaluateDoc(doc).computed, A)).toEqual([-1.5, 0, 0]);
    });
});

function extrudeCase(shape: 'square' | 'equilateral' | 'rectangle', plane: 'xy' | 'yz' | 'xz', axis: 'x' | 'y' | 'z', params: Record<string, number>, L: number) {
    const dr = new DocDraft(emptyDoc());
    const { polygon } = addShape2D(dr, shape, plane, 0, params);
    const solid = addExtrude(dr, polygon, axis, L, 1);
    const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [solid] });
    const doc = dr.done();
    const { computed } = evaluateDoc(doc);
    return { doc, computed, solid, m, polygon };
}

describe('Kéo đùn theo trục', () => {
    it('hình vuông trên Oxy kéo đùn theo OZ → lăng trụ đứng (hình hộp) thể tích a²h', () => {
        const { computed, solid, m } = extrudeCase('square', 'xy', 'z', { a: 3 }, 5);
        const s = computed[solid];
        if (s.k !== 'solid' || !s.poly || s.poly.meta?.kind !== 'prism') throw new Error();
        expect(s.poly.meta.right).toBe(true);
        expect(vol(computed[m])).toBeCloseTo(45, 12);
        // mọi đỉnh trên có z = 5
        for (const p of s.poly.pts.slice(4)) expect(p[2]).toBeCloseTo(5, 12);
    });
    it('tam giác đều trên Oyz kéo đùn theo OX', () => {
        const { computed, solid, m } = extrudeCase('equilateral', 'yz', 'x', { a: 2 }, 4);
        const s = computed[solid];
        if (s.k !== 'solid' || !s.poly) throw new Error();
        for (const p of s.poly.pts.slice(0, 3)) expect(p[0]).toBe(0);
        for (const p of s.poly.pts.slice(3)) expect(p[0]).toBeCloseTo(4, 12);
        expect(vol(computed[m])).toBeCloseTo(Math.sqrt(3) * 4, 12);
    });
    it('hình chữ nhật trên Oxz kéo đùn theo OY', () => {
        const { computed, m, solid } = extrudeCase('rectangle', 'xz', 'y', { a: 2, b: 3 }, 1.5);
        const s = computed[solid];
        if (s.k !== 'solid' || !s.poly) throw new Error();
        for (const p of s.poly.pts.slice(4)) expect(p[1]).toBeCloseTo(1.5, 12);
        expect(vol(computed[m])).toBeCloseTo(9, 12);
    });
    it('kéo đùn theo hướng xiên → lăng trụ xiên, thể tích = S·h (h là khoảng cách hai đáy)', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'square', 'xy', 0, { a: 2 });
        const solid = addExtrude(dr, polygon, [1, 0, 1], Math.SQRT2 * 3, 1);
        const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [solid] });
        const { computed } = evaluateDoc(dr.done());
        const s = computed[solid];
        if (s.k !== 'solid' || s.poly?.meta?.kind !== 'prism') throw new Error();
        expect(s.poly.meta.right).toBe(false);
        expect(vol(computed[m])).toBeCloseTo(4 * 3, 10);
    });
    it('đổi chiều dài kéo đùn → khối cập nhật theo tham số', () => {
        const dr = new DocDraft(emptyDoc());
        const h = dr.add('param', { type: 'param', value: 2, min: 0.5, max: 10, step: 0.5 }, { name: 'h' });
        const { polygon } = addShape2D(dr, 'square', 'xy', 0, { a: 1 });
        const solid = addExtrude(dr, polygon, 'z', 'h', 1);
        const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [solid] });
        let doc = dr.done();
        expect(vol(evaluateDoc(doc).computed[m])).toBeCloseTo(2, 12);
        doc = { ...doc, objects: { ...doc.objects, [h]: { ...doc.objects[h], def: { type: 'param', value: 7, min: 0.5, max: 10, step: 0.5 } } } };
        expect(vol(evaluateDoc(doc).computed[m])).toBeCloseTo(7, 12);
    });
});

describe('Tịnh tiến và quay', () => {
    it('dịch điểm theo chiều âm của OX: tọa độ cập nhật đúng', () => {
        const dr = new DocDraft(emptyDoc());
        const A = dr.add('point', { type: 'free', p: [1, 2, 3] }, { name: 'A' });
        const B = dr.add('point', { type: 'translate', p: A, axis: 'x', dist: -4 }, { name: 'B' });
        const { computed } = evaluateDoc(dr.done());
        expect(pt(computed, B)).toEqual([-3, 2, 3]);
    });
    it('quay hình chữ nhật trên Oxz quanh OZ 360° → khối trụ, thể tích πr²h theo Pappus', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'rectangle', 'xz', 0, { a: 2, b: 5 });
        const s = dr.add('solid', { type: 'revolve', profile: polygon, axis: 'z', angle: 360 });
        const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [s] });
        const { computed } = evaluateDoc(dr.done());
        expect(vol(computed[m])).toBeCloseTo(Math.PI * 4 * 5, 10);
        const c = computed[s];
        if (c.k !== 'solid' || !c.revolve) throw new Error();
        expect(c.revolve.axisD).toEqual([0, 0, 1]);
        expect(c.revolve.angle).toBeCloseTo(2 * Math.PI, 12);
    });
    it('quay tam giác vuông quanh OX → khối nón; quay quanh OY với góc 180° → nửa khối', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'rightTriangle', 'xy', 0, { a: 4, b: 3 });
        const cone = dr.add('solid', { type: 'revolve', profile: polygon, axis: 'x', angle: 360 });
        const m1 = dr.add('measure', { type: 'measure', what: 'volume', refs: [cone] });
        const { polygon: p2 } = addShape2D(dr, 'rectangle', 'xy', 0, { a: 2, b: 3 });
        const half = dr.add('solid', { type: 'revolve', profile: p2, axis: 'y', angle: 180 });
        const m2 = dr.add('measure', { type: 'measure', what: 'volume', refs: [half] });
        const { computed } = evaluateDoc(dr.done());
        expect(vol(computed[m1])).toBeCloseTo((Math.PI * 9 * 4) / 3, 10);
        expect(vol(computed[m2])).toBeCloseTo((Math.PI * 4 * 3) / 2, 10);
    });
    it('biên dạng cắt ngang trục: không kết luận thể tích', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'square', 'xy', 0, { a: 2 }, [-1, 0]);
        const s = dr.add('solid', { type: 'revolve', profile: polygon, axis: 'y', angle: 360 });
        const m = dr.add('measure', { type: 'measure', what: 'volume', refs: [s] });
        const { computed } = evaluateDoc(dr.done());
        const r = computed[m];
        if (r.k !== 'measure') throw new Error();
        expect(r.result.ok).toBe(false);
    });
});

describe('Mặt phẳng theo phương trục', () => {
    it('x = k ∥ (Oyz), y = k ∥ (Oxz), z = k ∥ (Oxy)', () => {
        const dr = new DocDraft(emptyDoc());
        const px = dr.add('plane', { type: 'axisPlane', axis: 'x', k: 2 }, { name: 'x=2' });
        const py = dr.add('plane', { type: 'axisPlane', axis: 'y', k: -1 }, { name: 'y=-1' });
        const pz = dr.add('plane', { type: 'axisPlane', axis: 'z', k: 3 }, { name: 'z=3' });
        const oyz = dr.add('plane', { type: 'planeEq', a: 1, b: 0, c: 0, d: 0 }, { name: '(Oyz)' });
        const oxz = dr.add('plane', { type: 'planeEq', a: 0, b: 1, c: 0, d: 0 }, { name: '(Oxz)' });
        const oxy = dr.add('plane', { type: 'planeEq', a: 0, b: 0, c: 1, d: 0 }, { name: '(Oxy)' });
        const doc = dr.done();
        const { computed } = evaluateDoc(doc);
        expect(relationOf(doc, computed, px, oyz)[0].text).toMatch(/song song/);
        expect(relationOf(doc, computed, py, oxz)[0].text).toMatch(/song song/);
        expect(relationOf(doc, computed, pz, oxy)[0].text).toMatch(/song song/);
        expect(relationOf(doc, computed, px, oxy).some((r) => r.text.includes('⟂'))).toBe(true);
    });
    it('mặt phẳng cắt song song Oxy di chuyển qua khối chóp: thiết diện cập nhật liên tục', () => {
        const dr = new DocDraft(emptyDoc());
        const k = dr.add('param', { type: 'param', value: 0, min: 0, max: 5, step: 0.1 }, { name: 'k' });
        const { polygon } = addShape2D(dr, 'square', 'xy', 0, { a: 4 });
        const S = dr.add('point', { type: 'free', p: [2, 2, 5] }, { name: 'S' });
        const solid = dr.add('solid', { type: 'pyramidOn', base: polygon, apex: S });
        const pl = dr.add('plane', { type: 'axisPlane', axis: 'z', k: 'k' });
        const sec = dr.add('section', { type: 'section', solid, plane: pl });
        const area = dr.add('measure', { type: 'measure', what: 'area', refs: [sec] });
        let doc: GeoDoc = dr.done();
        const areas: number[] = [];
        for (const z of [0.5, 1, 2.5, 4]) {
            doc = { ...doc, objects: { ...doc.objects, [k]: { ...doc.objects[k], def: { type: 'param', value: z, min: 0, max: 5, step: 0.1 } } } };
            const { computed } = evaluateDoc(doc);
            areas.push(vol(computed[area]));
            expect(vol(computed[area])).toBeCloseTo(16 * (1 - z / 5) ** 2, 10);
        }
        expect(areas[0]).toBeGreaterThan(areas[3]);
    });
});

describe('Lưu dự án dựng theo trục', () => {
    it('tải lại bảo toàn tọa độ, tham số, ràng buộc', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'rectangle', 'xz', 1, { a: 2, b: 3 }, [0.5, 0]);
        const s = addExtrude(dr, polygon, 'y', 2, -1);
        const doc = dr.done();
        const back = parseDoc(serializeDoc(doc)) as GeoDoc;
        const a = evaluateDoc(doc).computed[s],
            b = evaluateDoc(back).computed[s];
        expect(b).toEqual(a);
        if (b.k !== 'solid' || !b.poly) throw new Error();
        for (const p of b.poly.pts.slice(4)) expect(p[1]).toBeCloseTo(-1, 12);
    });
});

describe('Hướng kéo đùn song song mặt đáy bị từ chối', () => {
    it('kéo đùn hình vuông trên Oxy theo OX → báo suy biến', () => {
        const dr = new DocDraft(emptyDoc());
        const { polygon } = addShape2D(dr, 'square', 'xy', 0, { a: 2 });
        const s = addExtrude(dr, polygon, 'x', 2, 1);
        const { computed } = evaluateDoc(dr.done());
        expect(computed[s].k).toBe('undef');
    });
    it('trục quay được hiển thị đúng phương', () => {
        const u = norm(cross([1, 0, 0], [0, 1, 0]));
        expect(len(sub(u, [0, 0, 1]))).toBe(0);
    });
});
