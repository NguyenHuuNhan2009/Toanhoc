import { describe, expect, it } from 'vitest';
import { parseProblem } from '../src/natural-language/parser';
import { markedLines } from '../src/ui/ReadStatement';

/** các cụm được tô trong đề, theo loại */
const marks = (s: string) => {
    const { read } = parseProblem(s);
    const of = (k: string) => read!.marks.filter((m) => m.kind === k).map((m) => read!.text.slice(m.at, m.end));
    return { given: of('given'), ask: of('ask'), left: of('left'), read: read! };
};

describe('tô chỗ đã hiểu ngay trên đề bài', () => {
    it('dữ kiện, câu hỏi và chỗ chưa đọc được nằm đúng loại', () => {
        const m = marks('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng (ABCD) và SA = a√2. Tính góc giữa SC và (ABCD).');
        expect(m.given).toEqual(['hình chóp S.ABCD', 'đáy ABCD là hình vuông cạnh a', 'SA vuông góc với mặt phẳng (ABCD)', 'SA = a√2']);
        expect(m.ask).toEqual(['góc giữa SC và (ABCD)']);
        expect(m.left).toEqual([]);
    });

    it('các đoạn tô không chồng nhau và theo đúng thứ tự trong đề', () => {
        for (const s of [
            'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a√2. Các mệnh đề sau đúng hay sai? a) BC ⊥ (SAB). b) Góc giữa SC và (ABCD) bằng 45°.',
            'Cho lăng trụ đứng ABC.A\'B\'C\' có đáy là tam giác vuông cân tại B, AB = a, AA\' = 2a. Tính thể tích khối lăng trụ và khoảng cách giữa AB và B\'C.',
            'Cho hình nón có bán kính đáy bằng 3 và độ dài đường sinh bằng 5. Tính diện tích xung quanh của hình nón.'
        ]) {
            const { read } = marks(s);
            expect(read.marks.length).toBeGreaterThan(1);
            for (let i = 1; i < read.marks.length; i++) expect(read.marks[i].at).toBeGreaterThanOrEqual(read.marks[i - 1].end);
        }
    });

    it('mỗi ý của đề nằm trên một dòng riêng, giữ đủ chữ', () => {
        const { read } = marks('Cho hình lập phương ABCD.A\'B\'C\'D\' cạnh a. a) Tính khoảng cách từ A đến (BCD\'). b) Tính góc giữa AC\' và (ABCD).');
        const lines = markedLines(read);
        expect(lines.map((l) => l.item)).toEqual([undefined, 'a', 'b']);
        expect(lines[1].pieces.map((p) => p.text).join('')).toMatch(/khoảng cách từ A đến \(BCD'\)/);
        expect(lines[2].pieces.some((p) => p.kind === 'ask' && /góc giữa AC' và \(ABCD\)/.test(p.text))).toBe(true);
    });
});
