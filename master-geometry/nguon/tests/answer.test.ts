import { describe, expect, it } from 'vitest';
import { checkAnswer, inputHint, parseExpr } from '../src/problems/answer';

const S = (value: number, dim: 0 | 1 | 2 | 3, unit = 'a') => ({ value, dim, unit });
const deg = (d: number) => (d * Math.PI) / 180;

describe('đọc biểu thức đáp số', () => {
    it('căn, phân số, đơn vị', () => {
        expect(parseExpr('a√10/5')!.value).toBeCloseTo(Math.sqrt(10) / 5, 12);
        expect(parseExpr('a√10/5')!.power).toBe(1);
        expect(parseExpr('3a³√3/8')!.value).toBeCloseTo((3 * Math.sqrt(3)) / 8, 12);
        expect(parseExpr('3a³√3/8')!.power).toBe(3);
        expect(parseExpr('a^3*sqrt(2)/3')!.value).toBeCloseTo(Math.sqrt(2) / 3, 12);
        expect(parseExpr('\\dfrac{a\\sqrt{21}}{7}')!.value).toBeCloseTo(Math.sqrt(21) / 7, 12);
        expect(parseExpr('\\frac{\\sqrt{2}}{\\frac{3}{2}}')!.value).toBeCloseTo((2 * Math.sqrt(2)) / 3, 12);
        expect(parseExpr('(√6)/4 a')!.value).toBeCloseTo(Math.sqrt(6) / 4, 12);
        expect(parseExpr('căn(3)/2')!.value).toBeCloseTo(Math.sqrt(3) / 2, 12);
        expect(parseExpr('0,6547a')!.value).toBeCloseTo(0.6547, 12);
        expect(parseExpr('2√(a²+a²)')!.power).toBe(1);
        expect(parseExpr('π/4')!.flags.pi).toBe(true);
    });
    it('không đọc được thì trả null, không đoán', () => {
        expect(parseExpr('a√')).toBeNull();
        expect(parseExpr('(a+1')).toBeNull();
        expect(parseExpr('a + a²')).toBeNull();
        expect(parseExpr('x/2')).toBeNull();
        expect(parseExpr('1,2,3')).toBeNull();
    });
});

describe('chấm đáp số', () => {
    const d = S(Math.sqrt(10) / 5, 1);
    it('độ dài: dạng chính xác, gần đúng, thiếu đơn vị, sai đơn vị', () => {
        expect(checkAnswer('a√10/5', d).status).toBe('correct');
        expect(checkAnswer('d = \\dfrac{a\\sqrt{10}}{5}', d).status).toBe('correct');
        expect(checkAnswer('√10a/5', d).status).toBe('correct');
        expect(checkAnswer('0,63a', d).status).toBe('correct');
        expect(checkAnswer('0.6325a', d).status).toBe('correct');
        expect(checkAnswer('0,6a', d).status).toBe('close');
        const v = checkAnswer('√10/5', d);
        expect(v.status).toBe('correct');
        expect(v.note).toMatch(/đơn vị/);
        expect(checkAnswer('a²√10/5', d).status).toBe('wrong');
        expect(checkAnswer('a√10/4', d).status).toBe('wrong');
        expect(checkAnswer('a√3/2', S(Math.sqrt(3) / 2, 1)).status).toBe('correct');
        expect(checkAnswer('a√3/2', S(Math.sqrt(3) / 2 * 1.01, 1)).status).toBe('close');
    });
    it('thể tích và diện tích', () => {
        expect(checkAnswer('a³√2/3', S(Math.sqrt(2) / 3, 3)).status).toBe('correct');
        expect(checkAnswer('a^3 sqrt2 / 3', S(Math.sqrt(2) / 3, 3)).status).toBe('correct');
        expect(checkAnswer('(3√3/4)a²', S((3 * Math.sqrt(3)) / 4, 2)).status).toBe('correct');
        expect(checkAnswer('a³/9', S(1 / 9, 3)).status).toBe('correct');
        expect(checkAnswer('a³/9', S(1 / 9, 2)).status).toBe('wrong');
    });
    it('góc tròn độ', () => {
        const s = S(deg(60), 0);
        expect(checkAnswer('60°', s).status).toBe('correct');
        expect(checkAnswer('60', s).status).toBe('correct');
        expect(checkAnswer('60 độ', s).status).toBe('correct');
        expect(checkAnswer('π/3', s).status).toBe('correct');
        expect(checkAnswer('\\dfrac{\\pi}{3}', s).status).toBe('correct');
        expect(checkAnswer('cos φ = 1/2', s).status).toBe('correct');
        expect(checkAnswer('tan(φ) = √3', s).status).toBe('correct');
        expect(checkAnswer('45°', s).status).toBe('wrong');
        expect(checkAnswer('60,5', s).status).toBe('close');
    });
    it('góc không tròn độ: tan/cos chính xác hoặc số đo làm tròn', () => {
        const phi = Math.atan(Math.sqrt(3) / 2); // ≈ 40,893°
        const s = S(phi, 0);
        expect(checkAnswer('tan φ = √3/2', s).status).toBe('correct');
        expect(checkAnswer('\\tan\\varphi = \\dfrac{\\sqrt{3}}{2}', s).status).toBe('correct');
        expect(checkAnswer('cos = 2√7/7', s).status).toBe('correct');
        expect(checkAnswer('sin φ = √21/7', s).status).toBe('correct');
        expect(checkAnswer('arctan(√3/2)', s).status).toBe('correct');
        expect(checkAnswer('40,9°', s).status).toBe('correct');
        expect(checkAnswer('40,89', s).status).toBe('correct');
        expect(checkAnswer('41°', s).status).toBe('close');
        expect(checkAnswer('40,7°', s).status).toBe('close');
        expect(checkAnswer('tan φ = 2/√3', s).status).toBe('wrong');
        expect(checkAnswer('tan φ = a', s).status).toBe('invalid');
    });
    it('nhập trống / không đọc được', () => {
        expect(checkAnswer('  ', d).status).toBe('empty');
        const v = checkAnswer('a√10/(5', d);
        expect(v.status).toBe('invalid');
        expect(v.message).toMatch(/Chưa đọc được/);
        expect(checkAnswer('tan φ = 1', d).status).toBe('invalid');
    });
    it('gợi ý cách nhập theo loại câu hỏi', () => {
        expect(inputHint(S(deg(45), 0))).toMatch(/45°/);
        expect(inputHint(S(0.7, 0))).toMatch(/tan/);
        expect(inputHint(S(1, 3))).toMatch(/a³/);
    });
});
