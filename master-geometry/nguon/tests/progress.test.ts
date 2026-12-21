import { beforeEach, describe, expect, it } from 'vitest';
import { recordTry, resetExercise, revealQuestion } from '../src/problems/exercise';
import { BANK, buildBankDoc } from '../src/problems/bank';
import { bankStatus, loadBankRecords, recordBankProgress, resumeProjectId } from '../src/problems/progress';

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

describe('mở lại bài đang làm dở', () => {
    it('nhớ dự án của lần làm gần nhất; bài đã giải xong thì làm lại từ đầu', () => {
        const item = BANK[2];
        let ex = buildBankDoc(item).exercise!;
        ex = recordTry(ex, ex.questions[0], false);
        recordBankProgress(ex, 'p1');
        expect(resumeProjectId(loadBankRecords()[item.id])).toBe('p1');
        // lần trả lời từ chỗ không có mã dự án (vd. mở qua liên kết chưa lưu) không xoá mã cũ
        ex = recordTry(ex, ex.questions[0], true);
        recordBankProgress(ex, null);
        expect(loadBankRecords()[item.id].project).toBe('p1');
        expect(resumeProjectId(loadBankRecords()[item.id])).toBe('p1');
        recordBankProgress(ex, 'p2');
        expect(resumeProjectId(loadBankRecords()[item.id])).toBe('p2');
        for (const q of ex.questions) ex = recordTry(ex, q, true);
        recordBankProgress(ex, 'p2');
        expect(bankStatus(loadBankRecords()[item.id])).toBe('done');
        expect(resumeProjectId(loadBankRecords()[item.id])).toBeUndefined();
        expect(resumeProjectId(undefined)).toBeUndefined();
    });
});
