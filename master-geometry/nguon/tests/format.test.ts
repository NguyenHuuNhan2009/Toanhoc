import { describe, expect, it } from 'vitest';
import { lenText, withLengthUnit, fmt } from '../src/solids/bases';
import { parseProblem } from '../src/natural-language/parser';
import { buildProblem } from '../src/natural-language/build';
import { splitTexText, texFix } from '../src/ui/Katex';
import { recognize, withUnit } from '../src/geometry-core/exact';
import { evaluateDoc } from '../src/geometry-core/evaluate';

describe('định dạng độ dài theo đơn vị', () => {
    it('dạng gọn p·√n/q', () => {
        expect(lenText(Math.SQRT2, 'a')).toBe('a√2');
        expect(lenText(1.5, 'a')).toBe('3a/2');
        expect(lenText(2, 'a')).toBe('2a');
        expect(lenText(1, 'a')).toBe('a');
        expect(lenText(Math.sqrt(3) / 2, '')).toBe('√3/2');
        expect(lenText(1.5, '')).toBe('1,5');
        expect(lenText(4, '')).toBe('4');
        expect(lenText(2, 'cm')).toBe('2 cm');
        expect(lenText(Math.PI, '')).toBe('3,142');
    });
    it('fmt dùng đơn vị đang đặt và trả lại như cũ sau đó', () => {
        expect(withLengthUnit('a', () => fmt(2 * Math.sqrt(3)))).toBe('2a√3');
        expect(fmt(2 * Math.sqrt(3))).toBe('2√3');
    });
    it('giả thiết của mẫu theo đơn vị a khi dựng từ đề', () => {
        const P = parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2.');
        const { doc } = buildProblem(P);
        const texts = doc.facts.filter((f) => f.source !== 'problem').map((f) => f.text);
        expect(texts.some((t) => t.includes('SA = a√2'))).toBe(true);
        expect(texts.some((t) => /hình vuông cạnh a\b/.test(t))).toBe(true);
    });
});

describe('hiển thị công thức', () => {
    it('số thập phân và căn trong $…$', () => {
        expect(texFix('SA = 1,5')).toBe('SA = 1{,}5');
        expect(texFix('SA = a√2')).toBe('SA = a\\sqrt{2}');
    });
    it('tách \\text{…} cấp ngoài để xuống dòng', () => {
        const parts = splitTexText('\\text{Góc giữa } SC \\text{ và } (ABCD)');
        expect(parts.map((p) => p.tex)).toEqual([false, true, false, true]);
        expect(parts[0].s).toBe('Góc giữa ');
        // \text bên trong \frac không bị tách
        expect(splitTexText('\\frac{\\text{a}}{2}')).toEqual([{ tex: true, s: '\\frac{\\text{a}}{2}' }]);
    });
});

describe('nhãn kết quả theo đơn vị', () => {
    const t = (x: number, dim: number, pi = false) => withUnit(recognize(x, { allowPi: pi, mixed: true })!, 'a', dim).text;
    it('đặt đơn vị đúng chỗ', () => {
        expect(t(Math.sqrt(10) / 5, 1)).toBe('a√10/5');
        expect(t(Math.SQRT2 / 3, 3)).toBe('a³√2/3');
        expect(t(1.5, 1)).toBe('3a/2');
        expect(t(2 * Math.sqrt(3), 1)).toBe('2a√3');
        expect(t(Math.PI / 3, 3, true)).toBe('πa³/3');
        expect(t(1, 2)).toBe('a²');
        expect(t(1 / 9, 3)).toBe('a³/9');
        expect(t(1 / 2, 1)).toBe('a/2');
    });
    it('lời giải góc SC với (ABCD) gọi đúng tên điểm trên hình', () => {
        const P = parseProblem('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD).');
        const { doc } = buildProblem(P);
        const ev = evaluateDoc(doc);
        const m = Object.values(ev.computed).find((c) => c.k === 'measure' && c.result.title.startsWith('Góc giữa đường thẳng'));
        expect(m && m.k === 'measure' && m.result.steps.join(' ')).toContain('\\widehat{SCA}');
        expect(m && m.k === 'measure' && m.result.data[0]).toContain('A là hình chiếu vuông góc của S');
    });
});
