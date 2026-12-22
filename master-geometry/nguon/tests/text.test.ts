import { describe, expect, it } from 'vitest';
import { approxAt, ITEM, itemName, lengthValue, normalizeStatement, readDegrees, readValue, roundDigits, skeleton, strip } from '../src/natural-language/text';

const items = (raw: string) => [...normalizeStatement(raw)].filter((c) => ITEM.test(c)).map(itemName);

describe('chuẩn hóa đề bài', () => {
    it('LaTeX và ký hiệu chép từ PDF về cùng một dạng', () => {
        expect(normalizeStatement('Cho hình chóp $S.ABCD$ có $SA \\perp (ABCD)$ và $SA = a\\sqrt{2}$.')).toBe('Cho hình chóp S.ABCD có SA ⊥ (ABCD) và SA = a√2.');
        expect(normalizeStatement('góc $\\widehat{BAC} = 60^\\circ$')).toContain('60°');
        expect(normalizeStatement('SA⟂(ABC), SA//BC, góc 45 độ')).toBe('SA ⊥ (ABC), SA ∥ BC, góc 45°');
        expect(normalizeStatement('mp(SBC) và hcn ABCD')).toBe('mặt phẳng (SBC) và hình chữ nhật ABCD');
        expect(normalizeStatement('Câu 12: Cho hình lập phương')).toBe('Cho hình lập phương');
        expect(normalizeStatement("lăng trụ ABC.A′B′C′")).toBe("lăng trụ ABC.A'B'C'");
    });

    it('khung chữ cùng độ dài với đề; tên điểm giữ chữ hoa, chữ thường bỏ dấu', () => {
        for (const raw of ['Ở hình chóp S.ABCD, đáy ABCD là hình vuông', 'Độ dài SC xấp xỉ 4,12 và góc khoảng 47°', 'Khoảng cách từ A đến (SBC) ≈ 1,5a']) {
            const s = normalizeStatement(raw);
            expect(skeleton(s)).toHaveLength(s.length);
        }
        expect(skeleton('Ở hình chóp S.ABCD')).toBe('o hinh chop S.ABCD');
        expect(strip('Đường')).toBe('Duong');
    });

    it('nhận các ý a) b) c), 1) 2), (I) (II) và bốn phương án A B C D', () => {
        expect(items('Cho tứ diện đều.\na) Tính thể tích.\nb) Tính khoảng cách.')).toEqual(['a', 'b']);
        expect(items('Cho tứ diện đều. 1) Tính thể tích. 2) Tính khoảng cách.')).toEqual(['1', '2']);
        expect(items('Xét các mệnh đề: (I) AB ⊥ CD. (II) AC ⊥ BD. (III) AD ⊥ BC.')).toEqual(['I', 'II', 'III']);
        expect(items('Khẳng định nào sau đây đúng? A. BC ⊥ (SAB). B. BC ⊥ (SAC). C. AC ⊥ (SBC). D. AB ⊥ (SAC).')).toEqual(['A', 'B', 'C', 'D']);
        // "(cạnh bằng a) và…" không phải ý a)
        expect(items('Cho hình vuông ABCD (cạnh bằng a) và điểm S.')).toEqual([]);
        // đáp số trắc nghiệm bị bỏ, không đọc thành dữ kiện
        expect(normalizeStatement('Thể tích khối chóp bằng A. a³/3. B. a³. C. 2a³. D. a³/6.')).toBe('Thể tích khối chóp bằng');
    });

    it('"xấp xỉ", "gần bằng", "≈" đọc như "bằng" và được ghi lại vị trí', () => {
        const S = 'Độ dài SC xấp xỉ 4,12';
        expect(skeleton(S)).toBe('do dai SC   bang 4,12');
        const spans = approxAt(S).map(([i, j]) => S.slice(i, j));
        expect(spans).toEqual(['xấp xỉ']);
        expect(approxAt('Góc khoảng 47° và khoảng cách từ A')).toHaveLength(1);
        expect(approxAt('Hai số gần bằng nhau')).toHaveLength(0);
    });

    it('yêu cầu làm tròn', () => {
        const d = (t: string) => roundDigits(strip(t).toLowerCase());
        expect(d('làm tròn đến hàng phần trăm')).toBe(2);
        expect(d('làm tròn đến hàng phần mười')).toBe(1);
        expect(d('làm tròn đến hàng phần chục nghìn')).toBe(4);
        expect(d('làm tròn đến chữ số thập phân thứ ba')).toBe(3);
        expect(d('làm tròn đến hai chữ số thập phân')).toBe(2);
        expect(d('làm tròn đến 0,01')).toBe(2);
        expect(d('làm tròn đến hàng đơn vị')).toBe(0);
        expect(d('làm tròn đến độ')).toBe(0);
        expect(d('làm tròn đến hàng chục')).toBe(-1);
        expect(d('làm tròn kết quả')).toBeNull();
    });
});

describe('đọc giá trị', () => {
    it('độ dài, thể tích theo a; bậc của a', () => {
        expect(lengthValue('(a√3)/2')).toBeCloseTo(Math.sqrt(3) / 2, 12);
        expect(lengthValue('√15a')).toBeCloseTo(Math.sqrt(15), 12);
        expect(lengthValue('a√(2+√3)')).toBeCloseTo(Math.sqrt(2 + Math.sqrt(3)), 12);
        const v = readValue('a³√2/3', 0, 'a', 3)!;
        expect(v.v).toBeCloseTo(Math.SQRT2 / 3, 12);
        expect(v.pow).toBe(3);
        expect(readValue('3πa²', 0)).toMatchObject({ pow: 2, pi: true });
    });
    it('dấu căn mất khi chép từ PDF chỉ được đoán khi chắc chắn', () => {
        expect(readValue('a 3.', 0)).toMatchObject({ lost: true });
        expect(readValue('a 3.', 0)!.v).toBeCloseTo(Math.sqrt(3), 12);
        // 4 là số chính phương: không phải căn bị mất
        expect(readValue('a 4.', 0)!.v).toBe(1);
    });
    it('số đo góc, kể cả khi mất dấu mũ', () => {
        expect(readDegrees('60°', 0)!.v).toBe(60);
        expect(readDegrees('600', 0)!.v).toBe(60);
        expect(readDegrees('π/3', 0)!.v).toBeCloseTo(60, 9);
        expect(readDegrees('200', 0)).toBeNull();
    });
});
