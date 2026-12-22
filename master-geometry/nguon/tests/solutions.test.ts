import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import type { MeasureResult } from '../src/measurements/measure';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { answerLatex } from '../src/ui/format';

/** kết quả của từng câu hỏi trong đề */
function solve(text: string): MeasureResult[] {
    const B = buildProblem(parseProblem(text));
    const { computed } = evaluateDoc(B.doc);
    return B.answers.map((id) => {
        const c = id ? computed[id] : null;
        if (c?.k !== 'measure') throw new Error(`chưa tính được: ${text}`);
        return c.result;
    });
}

describe('lời giải thể tích khối con', () => {
    it('tỉ số thể tích với đúng tên điểm, rút gọn cạnh chung', () => {
        const [v] = solve('Cho hình chóp S.ABC có đáy ABC là tam giác vuông tại B, SA vuông góc với đáy, SA = AB = a, BC = a√2. Gọi H, K lần lượt là hình chiếu của A lên SB, SC. Tính thể tích khối chóp S.AHK.');
        expect(v.formula).toBe('\\dfrac{V_{S.AHK}}{V_{S.ABC}} = \\dfrac{SA}{SA} \\cdot \\dfrac{SH}{SB} \\cdot \\dfrac{SK}{SC}');
        expect(v.steps[0]).toBe('\\dfrac{V_{S.AHK}}{V_{S.ABC}} = \\dfrac{SH}{SB} \\cdot \\dfrac{SK}{SC} = \\dfrac{1}{2} \\cdot \\dfrac{1}{4} = \\dfrac{1}{8}');
        expect(v.steps[2]).toBe('V_{S.AHK} = \\dfrac{1}{8} \\cdot \\dfrac{\\sqrt{2}}{6} = \\dfrac{\\sqrt{2}}{48}');
        expect(v.value).toBeCloseTo(Math.SQRT2 / 48, 12);
    });

    it('đáy tứ giác: chia đôi theo đường chéo, đỉnh gọi theo thứ tự của tên khối', () => {
        const [v] = solve('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với đáy, SA = a. Gọi M, N lần lượt là hình chiếu của A lên SB, SD. Mặt phẳng (AMN) cắt SC tại K. Tính thể tích khối chóp S.AMKN.');
        expect(v.steps[0]).toContain('V_{S.AMK}');
        expect(v.steps[1]).toBe('V_{S.ABC} = \\dfrac{1}{2}\\,V_{S.ABCD} \\Rightarrow V_{S.AMK} = \\dfrac{1}{12}\\,V_{S.ABCD}');
        expect(v.steps).toContain('\\dfrac{V_{S.AMKN}}{V_{S.ABCD}} = \\dfrac{1}{12} + \\dfrac{1}{12} = \\dfrac{1}{6}');
        expect(v.value).toBeCloseTo(1 / 18, 12);
    });

    it('đề cho thể tích khối lớn: không nêu diện tích đáy minh họa', () => {
        const [v] = solve('Cho hình chóp S.ABCD có đáy ABCD là hình bình hành, thể tích bằng 48. Gọi M, N, P, Q lần lượt là trung điểm của SA, SB, SC, SD. Tính thể tích khối chóp S.MNPQ.');
        expect(v.steps).toContain('V_{S.ABCD} = 48');
        expect(v.steps.join(' ')).not.toMatch(/\{,\}\d{3}/);
        expect(v.value).toBeCloseTo(6, 9);
    });

    it('hỏi thẳng tỉ số: không cần thể tích của khối nào', () => {
        const [r] = solve('Cho hình chóp S.ABCD có đáy ABCD là hình bình hành. Gọi M là trung điểm của SC. Mặt phẳng (P) chứa AM và song song với BD cắt SB, SD lần lượt tại E, F. Tính tỉ số thể tích của khối chóp S.AEMF và khối chóp S.ABCD.');
        expect(r.pure).toBe(true);
        expect(r.value).toBeCloseTo(1 / 3, 9);
        expect(r.steps[r.steps.length - 1]).toBe('\\dfrac{V_{S.AEMF}}{V_{S.ABCD}} = \\dfrac{1}{6} + \\dfrac{1}{6} = \\dfrac{1}{3}');
    });

    it('khối chóp và lăng trụ: diện tích đáy, đường cao ghi theo tên điểm; phần tính lại để riêng', () => {
        const [v] = solve('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Tính thể tích khối chóp S.ABCD.');
        expect(v.steps).toEqual(['S_{ABCD} = 1', 'h = SA = \\sqrt{2}', 'V = \\tfrac13 \\cdot 1 \\cdot \\sqrt{2} = \\dfrac{\\sqrt{2}}{3}']);
        expect(v.check).toBe('V = \\dfrac{\\sqrt{2}}{3}');
        const [p] = solve("Cho lăng trụ đứng ABC.A'B'C' có đáy ABC là tam giác đều cạnh a, AA' = 2a. Tính thể tích khối lăng trụ.");
        expect(p.steps.slice(0, 2)).toEqual(['S_{ABC} = \\dfrac{\\sqrt{3}}{4}', "h = AA' = 2"]);
    });
});

describe('phương trình và khoảng cách trong Oxyz', () => {
    const T = 'Trong không gian Oxyz, cho A(1; 0; 0), B(0; 2; 0), C(0; 0; 3) và D(1; 2; 3).';
    it('phương trình mặt phẳng qua ba điểm: tích có hướng rồi rút gọn', () => {
        const [e, d] = solve(`${T} Viết phương trình mặt phẳng (ABC) và tính khoảng cách từ D đến mặt phẳng (ABC).`);
        expect(e.tex).toBe('6x + 3y + 2z - 6 = 0');
        expect(answerLatex(e, '')).toBe('(ABC):\\ {6x + 3y + 2z - 6 = 0}');
        expect(e.steps[1]).toBe('[\\overrightarrow{AB}, \\overrightarrow{AC}] = (6;\\ 3;\\ 2)');
        expect(d.steps[2]).toBe('d = \\dfrac{\\left|6 \\cdot 1 + 3 \\cdot 2 + 2 \\cdot 3 - 6\\right|}{\\sqrt{6^2 + 3^2 + 2^2}} = \\dfrac{12}{7}');
        expect(d.value).toBeCloseTo(12 / 7, 12);
    });
    it('thể tích tứ diện bằng tích hỗn tạp', () => {
        const [v] = solve(`${T} Tính thể tích khối tứ diện ABCD.`);
        expect(v.steps[2]).toBe('[\\overrightarrow{AB}, \\overrightarrow{AC}] \\cdot \\overrightarrow{AD} = 12');
        expect(v.value).toBeCloseTo(2, 12);
    });
    it('hệ số không nguyên thì chọn cách nhân gọn nhất', () => {
        const [d] = solve('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Tính khoảng cách từ A đến (SBD).');
        expect(d.steps[0]).toBe('(SBD):\\ 2x + 2y + \\sqrt{2}z = 0');
        expect(d.value).toBeCloseTo(Math.sqrt(10) / 5, 12);
    });
});
