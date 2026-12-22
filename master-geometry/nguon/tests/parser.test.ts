import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { buildProblem } from '../src/natural-language/build';
import { lengthValue, parseProblem, strip } from '../src/natural-language/parser';
import { editedParams, shownFacts } from '../src/natural-language/words';
import { BASE } from '../src/solids/bases';

function measures(src: string) {
    const P = parseProblem(src);
    const { doc, notes } = buildProblem(P);
    const { computed } = evaluateDoc(doc);
    const out: Record<string, number> = {};
    for (const id of doc.order) {
        const o = doc.objects[id];
        const c = computed[id];
        if (o.kind === 'measure' && c?.k === 'measure' && c.result.ok) out[o.name] = c.result.dim === 0 ? (c.result.value * 180) / Math.PI : c.result.value;
    }
    return { P, doc, computed, out, notes };
}

describe('Trợ lý nhập đề — đọc văn bản', () => {
    it('bỏ dấu giữ nguyên độ dài', () => {
        const s = 'Hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a';
        expect(strip(s).length).toBe(s.length);
        expect(strip('Đường')).toBe('Duong');
    });
    it('đọc biểu thức độ dài theo a', () => {
        expect(lengthValue('2a')).toBeCloseTo(2);
        expect(lengthValue('a√3')).toBeCloseTo(Math.sqrt(3));
        expect(lengthValue('a căn 2')).toBeCloseTo(Math.sqrt(2));
        expect(lengthValue('3a/2')).toBeCloseTo(1.5);
        expect(lengthValue('4,5 cm')).toBeCloseTo(4.5);
        expect(lengthValue('\\sqrt{2}a')).toBeCloseTo(Math.sqrt(2));
    });
});

describe('Trợ lý nhập đề — dựng và đo', () => {
    it('chóp tứ giác đều: cạnh đáy a, cạnh bên 2a → thể tích a³√14/6', () => {
        const { P, out } = measures('Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a, cạnh bên bằng 2a. Tính thể tích khối chóp S.ABCD.');
        expect(P.template).toBe('pyramid');
        expect(P.params.base).toBe(BASE.SQUARE);
        expect(P.params.h).toBeCloseTo(Math.sqrt(4 - 0.5));
        const v = Object.values(out)[0];
        expect(v).toBeCloseTo(Math.sqrt(14) / 6, 9);
    });

    it('SA ⊥ đáy, đáy vuông cạnh a, SA = a√2: góc SC và đáy = 45°, d(A,(SBD))', () => {
        const { P, out } = measures('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng đáy và SA = a√2. Tính góc giữa SC và mặt phẳng (ABCD). Tính khoảng cách từ A đến mặt phẳng (SBD).');
        expect(P.params.foot).toBe(1);
        expect(P.params.h).toBeCloseTo(Math.SQRT2);
        const vals = Object.values(out);
        expect(vals[0]).toBeCloseTo(45, 9);
        // 1/d² = 1/SA² + 1/AB² + 1/AD² = 1/2 + 1 + 1 → d = √(2/5)
        expect(vals[1]).toBeCloseTo(Math.sqrt(2 / 5), 9);
    });

    it('góc giữa cạnh bên và đáy suy ra chiều cao', () => {
        const { P } = measures('Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, SA vuông góc với đáy, góc giữa SB và mặt đáy bằng 60 độ.');
        expect(P.params.foot).toBe(1);
        expect(P.params.h).toBeCloseTo(Math.sqrt(3), 9);
        expect(P.facts.some((f) => f.status === 'derived')).toBe(true);
    });

    it('mặt bên (SAB) đều và vuông góc đáy → chân đường cao trung điểm AB, h = a√3/2', () => {
        const { P } = measures('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy.');
        expect(P.params.foot).toBe(2);
        expect(P.params.h).toBeCloseTo(Math.sqrt(3) / 2, 9);
    });

    it('lập phương: khoảng cách hai đường chéo nhau', () => {
        const { P, out } = measures("Cho hình lập phương ABCD.A'B'C'D' cạnh a. Tính khoảng cách giữa hai đường thẳng AC' và BD.");
        expect(P.template).toBe('cube');
        expect(Object.values(out)[0]).toBeCloseTo(1 / Math.sqrt(6), 9);
    });

    it('lăng trụ đứng tam giác đều có trung điểm và góc', () => {
        const { out, doc } = measures("Cho lăng trụ đứng ABC.A'B'C' có đáy là tam giác đều cạnh a, AA' = a√3. Gọi M là trung điểm của BC. Tính góc giữa A'M và mặt phẳng (ABC).");
        expect(Object.values(doc.objects).some((o) => o.name === 'M' && o.def.type === 'midpoint')).toBe(true);
        // AM = a√3/2, tan = √3 / (√3/2) = 2
        expect(Math.tan((Object.values(out)[0] * Math.PI) / 180)).toBeCloseTo(2, 9);
    });

    it('lăng trụ xiên: A\' chiếu xuống trọng tâm, cạnh bên → chiều cao', () => {
        const { P } = measures("Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu vuông góc của A' lên mặt phẳng (ABC) là trọng tâm tam giác ABC, AA' = 2a.");
        expect(P.params.lat).toBe(2);
        // AG = a/√3 → h = √(4 − 1/3)
        expect(P.params.h).toBeCloseTo(Math.sqrt(4 - 1 / 3), 6);
    });

    it('hình nón: bán kính và đường sinh → chiều cao; thể tích', () => {
        const { P, out } = measures('Cho hình nón có bán kính đáy r = 3 và đường sinh l = 5. Tính thể tích khối nón.');
        expect(P.template).toBe('cone');
        expect(P.params.h).toBeCloseTo(4);
        expect(Object.values(out)[0]).toBeCloseTo(12 * Math.PI, 9);
    });

    it('trụ có thiết diện qua trục là hình vuông cạnh 2a', () => {
        const { P } = measures('Một hình trụ có thiết diện qua trục là hình vuông cạnh 2a. Tính thể tích khối trụ.');
        expect(P.params.r).toBeCloseTo(1);
        expect(P.params.h).toBeCloseTo(2);
    });

    it('điểm chia theo tỉ số và thể tích khối con', () => {
        const { doc, out } = measures('Cho tứ diện đều ABCD cạnh a. Gọi M thuộc cạnh AB sao cho AM = 2MB. Tính thể tích khối tứ diện MBCD.');
        const M = Object.values(doc.objects).find((o) => o.name === 'M')!;
        expect(M.def.type).toBe('ratio');
        if (M.def.type === 'ratio') expect(Number(M.def.k)).toBeCloseTo(2 / 3, 9);
        // V(MBCD) = (1/3)·V(ABCD) = (1/3)·√2/12
        expect(Object.values(out)[0]).toBeCloseTo(Math.SQRT2 / 36, 9);
    });

    it('tọa độ Oxyz: bốn điểm → tứ diện, khoảng cách tới mặt phẳng', () => {
        const { P, out } = measures('Trong không gian Oxyz cho A(1;0;0), B(0;2;0), C(0;0;3), D(1;2;3). Tính khoảng cách từ D đến mặt phẳng (ABC).');
        expect(P.recognized).toBe(true);
        // (ABC): 6x + 3y + 2z = 6 → d = |6+6+6−6|/7 = 12/7
        expect(Object.values(out)[0]).toBeCloseTo(12 / 7, 9);
    });

    it('thiếu dữ kiện: đánh dấu minh họa, không bịa', () => {
        const { P } = measures('Cho hình chóp S.ABCD có đáy là hình chữ nhật, SA vuông góc với đáy.');
        expect(P.facts.filter((f) => f.status === 'illustrative').length).toBeGreaterThan(0);
    });

    it('đề không cho độ dài nào: đặt một cạnh bằng a và ghi rõ các số minh họa', () => {
        const P = parseProblem('Cho hình chóp S.ABC. Gọi M là trung điểm của SA.');
        expect(P.facts.some((f) => f.status === 'info' && f.text.startsWith('Đặt AB = a'))).toBe(true);
        expect(P.facts.filter((f) => f.status === 'illustrative').length).toBeGreaterThan(1);
        expect(P.unit).toBe('a');
    });

    it('dữ kiện mâu thuẫn: chỉ ra đúng câu gây mâu thuẫn, các dữ kiện còn lại vẫn đúng', () => {
        const P = parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a, SC = 5a. Tính thể tích khối chóp.');
        const bad = P.facts.filter((f) => f.status === 'unsupported');
        expect(bad.map((f) => f.text)).toEqual(['SC = 5a']);
        expect(bad[0].note).toMatch(/mâu thuẫn/i);
        expect(P.params.h).toBeCloseTo(1, 9);
    });

    it('người dùng đổi số liệu trước khi dựng: ghi rõ số nào đã chỉnh, không giữ dòng suy ra cũ', () => {
        const P = parseProblem('Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a, cạnh bên bằng 2a. Tính thể tích khối chóp.');
        expect(editedParams(P)).toEqual([]);
        const Q = { ...P, params: { ...P.params, h: 2 } };
        expect(editedParams(Q).map((s) => s.key)).toEqual(['h']);
        const shown = shownFacts(Q).map((f) => f.text);
        expect(shown.some((t) => t.startsWith('Bạn đã chỉnh:') && t.endsWith('= 2a'))).toBe(true);
        expect(shownFacts(Q).filter((f) => f.param && f.status !== 'info')).toEqual([]);
        // sửa về đúng số cũ thì coi như chưa sửa
        expect(editedParams({ ...P, params: { ...P.params } })).toEqual([]);
    });

    it('đơn vị cm, m: kết quả ghi đúng đơn vị của đề', () => {
        const { P, doc, out } = measures('Cho hình chóp S.ABCD có đáy là hình vuông cạnh 3 cm, SA vuông góc với đáy, SA = 4 cm. Tính thể tích khối chóp.');
        expect(P.unit).toBe('cm');
        expect(doc.settings.unitSymbol).toBe('cm');
        expect(Object.values(out)[0]).toBeCloseTo(12, 9);
    });

    it('văn bản không nhận dạng được → cảnh báo', () => {
        const P = parseProblem('xin chào');
        expect(P.recognized).toBe(false);
        expect(P.warnings.length).toBe(1);
    });
});
