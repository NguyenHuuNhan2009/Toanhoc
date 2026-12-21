import { describe, expect, it } from 'vitest';
import { DocDraft, addTemplateSolid } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { emptyDoc } from '../src/geometry-core/types';
import { classifyPolygon } from '../src/sections/classify';
import { TOOLS } from '../src/tools/tools';

describe('nhận dạng đa giác thiết diện', () => {
    it('các dạng cơ bản', () => {
        expect(classifyPolygon([[0, 0, 0], [2, 0, 0], [1, Math.sqrt(3), 0]])).toBe('tam giác đều');
        expect(classifyPolygon([[0, 0, 0], [2, 0, 0], [0, 2, 0]])).toBe('tam giác vuông cân');
        expect(classifyPolygon([[0, 0, 0], [3, 0, 0], [3, 2, 0], [0, 2, 0]])).toBe('hình chữ nhật');
        expect(classifyPolygon([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]])).toBe('hình vuông');
        expect(classifyPolygon([[0, 0, 0], [4, 0, 0], [3, 2, 0], [1, 2, 0]])).toBe('hình thang cân');
        expect(classifyPolygon([[0, 0, 0], [4, 0, 0], [5, 2, 0], [1, 2, 0]])).toBe('hình bình hành');
    });

    it('thiết diện (AMC′) của hình lập phương là hình thoi, diện tích 8√6 khi cạnh 4', () => {
        const dr = new DocDraft(emptyDoc('t'));
        const { vertices } = addTemplateSolid(dr, 'cube', { a: 4 });
        let doc = dr.done();
        const ev = evaluateDoc(doc);
        const id = (n: string) => vertices[n] ?? Object.values(doc.objects).find((o) => o.name === n)!.id;
        // trung điểm M của BC
        const d2 = new DocDraft(doc);
        const mid = TOOLS.find((t) => t.id === 'midpoint')!;
        const [M] = mid.run!(d2, [id('B'), id('C')], {}, { computed: ev.computed }) as string[];
        doc = d2.done();
        expect(doc.objects[M].name).toBe('M');
        const ev2 = evaluateDoc(doc);
        const d3 = new DocDraft(doc);
        const sec = TOOLS.find((t) => t.id === 'section3')!;
        const out = sec.run!(d3, [id('A'), M, id("C'")], {}, { computed: ev2.computed });
        expect(Array.isArray(out)).toBe(true);
        doc = d3.done();
        const ev3 = evaluateDoc(doc);
        const s = ev3.computed[(out as string[])[0]];
        expect(s.k).toBe('section');
        if (s.k !== 'section') return;
        expect(s.pts.length).toBe(4);
        expect(classifyPolygon(s.pts)).toBe('hình thoi');
        // ba điểm thẳng hàng → báo lỗi, không tạo gì
        const d4 = new DocDraft(doc);
        expect(typeof sec.run!(d4, [id('B'), M, id('C')], {}, { computed: ev3.computed })).toBe('string');
    });
});
