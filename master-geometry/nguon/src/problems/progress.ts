// Kết quả luyện tập từng bài VD–VDC, lưu ngay trên máy (localStorage) để đánh dấu trên thẻ ở trang đầu:
// "Đã giải" khi từng giải đúng hết các câu (không tính câu đã mở lời giải), "Đang làm x/y" khi mới giải được một phần.

import type { ExerciseInfo } from '../geometry-core/types';
import { exerciseProgress } from './exercise';

export interface BankRecord {
    /** số câu giải đúng nhiều nhất trong một lần làm */
    best: number;
    total: number;
    /** đã từng mở lời giải */
    peeked: boolean;
    /** lần làm gần nhất (ms) */
    at: number;
}

export type BankStatus = 'done' | 'progress' | 'peeked' | 'new';

const KEY = 'mg3d:bank';

export function loadBankRecords(): Record<string, BankRecord> {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<BankRecord>>;
        const out: Record<string, BankRecord> = {};
        for (const [id, r] of Object.entries(raw ?? {}))
            if (r && typeof r.best === 'number' && typeof r.total === 'number') out[id] = { best: r.best, total: r.total, peeked: !!r.peeked, at: typeof r.at === 'number' ? r.at : 0 };
        return out;
    } catch {
        return {};
    }
}

/** cập nhật kết quả sau mỗi lần trả lời / mở lời giải; không bao giờ làm giảm kết quả tốt nhất */
export function recordBankProgress(ex: ExerciseInfo, now = Date.now()): BankRecord {
    const all = loadBankRecords();
    const p = exerciseProgress(ex);
    const prev = all[ex.id];
    const rec: BankRecord = { best: Math.max(prev?.best ?? 0, p.solved), total: p.total, peeked: !!prev?.peeked || p.revealed > 0, at: now };
    all[ex.id] = rec;
    try {
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
        /* chế độ riêng tư / hết chỗ: bỏ qua, chỉ mất đánh dấu */
    }
    return rec;
}

export function bankStatus(r: BankRecord | undefined): BankStatus {
    if (!r) return 'new';
    if (r.total > 0 && r.best >= r.total) return 'done';
    if (r.best > 0) return 'progress';
    return r.peeked ? 'peeked' : 'new';
}
