import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { BANK, buildBankDoc } from '../src/problems/bank';
import { parseDoc } from '../src/persistence/serialize';

const s2 = Math.SQRT2,
    s3 = Math.sqrt(3),
    s6 = Math.sqrt(6),
    deg = Math.PI / 180;

/** đáp số tính tay (a = 1; góc tính bằng radian) theo thứ tự câu hỏi */
const EXPECT: Record<string, number[]> = {
    'mat-ben-vuong-day': [s3 / 6, Math.sqrt(21) / 7, Math.atan(s3 / 2)],
    'cau-mat-ben-deu': [Math.sqrt(21) / 6, Math.atan(s3 / Math.sqrt(5))],
    'goc-canh-ben-day': [s6 / 3, Math.sqrt(42) / 7, s6 / 4],
    'goc-hai-mat-ben': [60 * deg, s3 / 3, 60 * deg],
    'tu-dien-vuong': [6 / 7, 1, Math.acos(2 / 7)],
    'lang-tru-dung-goc-mat': [(3 * s3) / 8, 3 / 4, 60 * deg],
    'lang-tru-xien-nguoc': [s3 / 12, s3 / 4, 30 * deg],
    'lang-tru-xien-trung-diem': [3 / 8, s6 / 4, 45 * deg],
    'lap-phuong-goc-khoang-cach': [Math.atan(1 / s2), s3 / 3, Math.atan(s2)],
    'lap-phuong-luc-giac': [(3 * s3) / 4, s3 / 2],
    'ti-so-the-tich': [1 / 9, 1 / 3, s6 / 6],
    'cau-tam-giac-vuong': [s2, (2 * Math.sqrt(5)) / 5, s3 / 3],
    'canh-ben-bang-nhau': [1 / 2, 60 * deg, s3 / 2],
    'tu-dien-deu': [s2 / 2, 90 * deg, s2 / 12, s6 / 4],
    'chop-tu-giac-deu': [s6 / 6, Math.sqrt(42) / 14, s6 / 3],
    'day-hinh-thang-vuong': [Math.atan(1 / s2), s6 / 3, s6 / 6, 1 / 2],
    'lang-tru-deu-hai-duong-cheo': [60 * deg, s2 / 3, Math.sqrt(30) / 6]
};

describe('ngân hàng bài VD–VDC', () => {
    it('có đủ đáp số tính tay cho mọi bài, mã bài không trùng', () => {
        expect(new Set(BANK.map((b) => b.id)).size).toBe(BANK.length);
        expect(Object.keys(EXPECT).sort()).toEqual(BANK.map((b) => b.id).sort());
        expect(BANK.filter((b) => b.level === 'VDC').length).toBeGreaterThanOrEqual(6);
    });

    for (const item of BANK) {
        it(`${item.id}: lõi hình học tính đúng mọi câu`, () => {
            const doc = buildBankDoc(item);
            const { computed } = evaluateDoc(doc);
            const ex = doc.exercise!;
            expect(ex.hidden.length).toBe(EXPECT[item.id].length);
            const got = ex.hidden.map((id) => {
                const c = computed[id];
                if (c?.k !== 'measure') throw new Error(`${id} không phải phép đo`);
                expect(c.result.ok, `${item.id} · ${doc.objects[id].caption}: ${c.result.reason ?? ''}`).toBe(true);
                return c.result.value;
            });
            got.forEach((v, i) => expect(v, `${item.id} · câu ${i + 1} (${doc.objects[ex.hidden[i]].caption})`).toBeCloseTo(EXPECT[item.id][i], 9));
            // mọi đối tượng đều tính được
            for (const id of doc.order) expect(computed[id]?.k, `${item.id}: ${doc.objects[id].name}`).not.toBe('error');
        });
    }

    it('thông tin bài tập đi qua lưu / mở tệp', () => {
        const doc = buildBankDoc(BANK[0]);
        const back = parseDoc(JSON.stringify(doc));
        if ('error' in back) throw new Error(back.error);
        expect(back.exercise?.level).toBe('VD');
        expect(back.exercise?.hidden).toEqual(doc.exercise?.hidden);
        expect(back.problem).toBe(BANK[0].statement);
    });
});
