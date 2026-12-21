import { beforeEach, describe, expect, it } from 'vitest';
import { recordTry, resetExercise, revealQuestion } from '../src/problems/exercise';
import { BANK, buildBankDoc } from '../src/problems/bank';
import { bankStatus, loadBankRecords, recordBankProgress } from '../src/problems/progress';

// localStorage tối giản cho môi trường kiểm thử
beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v),
        removeItem: (k: string) => void m.delete(k)
    };
});

describe('đánh dấu bài VD–VDC đã giải', () => {
    it('đang làm → đã giải; làm lại không xoá kết quả tốt nhất', () => {
        const item = BANK[0];
        let ex = buildBankDoc(item).exercise!;
        expect(bankStatus(loadBankRecords()[item.id])).toBe('new');
        ex = recordTry(ex, ex.questions[0], false);
        recordBankProgress(ex);
        expect(bankStatus(loadBankRecords()[item.id])).toBe('new');
        ex = recordTry(ex, ex.questions[0], true);
        recordBankProgress(ex);
        expect(bankStatus(loadBankRecords()[item.id])).toBe('progress');
        expect(loadBankRecords()[item.id].best).toBe(1);
        for (const q of ex.questions) ex = recordTry(ex, q, true);
        recordBankProgress(ex);
        expect(bankStatus(loadBankRecords()[item.id])).toBe('done');
        recordBankProgress(resetExercise(ex));
        expect(bankStatus(loadBankRecords()[item.id])).toBe('done');
    });

    it('chỉ mở lời giải thì không tính là đã giải', () => {
        const item = BANK[1];
        const ex = buildBankDoc(item).exercise!;
        recordBankProgress(revealQuestion(ex, ex.questions));
        const r = loadBankRecords()[item.id];
        expect(r.best).toBe(0);
        expect(bankStatus(r)).toBe('peeked');
    });

    it('dữ liệu hỏng trong bộ nhớ máy thì coi như chưa làm', () => {
        localStorage.setItem('mg3d:bank', '{hỏng');
        expect(loadBankRecords()).toEqual({});
        localStorage.setItem('mg3d:bank', JSON.stringify({ x: { best: 'a' } }));
        expect(loadBankRecords()).toEqual({});
    });
});
