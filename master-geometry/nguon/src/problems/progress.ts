// Kết quả luyện tập từng bài VD–VDC, lưu ngay trên máy (localStorage) để đánh dấu trên thẻ ở trang đầu:
// "Đã giải" khi từng giải đúng hết các câu (không tính câu đã mở lời giải), "Đang làm x/y" khi mới giải được một phần.
// Bản ghi nhớ cả dự án của lần làm gần nhất để thẻ bài đang làm dở mở lại đúng lần làm đó.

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
    /** mã dự án (IndexedDB) của lần làm gần nhất */
    project?: string;
}

export type BankStatus = 'done' | 'progress' | 'peeked' | 'new';

const KEY = 'mg3d:bank';

export function loadBankRecords(): Record<string, BankRecord> {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<BankRecord>>;
        const out: Record<string, BankRecord> = {};
        for (const [id, r] of Object.entries(raw ?? {}))
            if (r && typeof r.best === 'number' && typeof r.total === 'number')
                out[id] = { best: r.best, total: r.total, peeked: !!r.peeked, at: typeof r.at === 'number' ? r.at : 0, ...(typeof r.project === 'string' ? { project: r.project } : {}) };
        return out;
    } catch {
        return {};
    }
}

/** cập nhật kết quả sau mỗi lần trả lời / mở lời giải (project: dự án đang làm); không bao giờ làm giảm kết quả tốt nhất */
export function recordBankProgress(ex: ExerciseInfo, project?: string | null, now = Date.now()): BankRecord {
    const all = loadBankRecords();
    const p = exerciseProgress(ex);
    const prev = all[ex.id];
    const proj = project ?? prev?.project;
    const rec: BankRecord = { best: Math.max(prev?.best ?? 0, p.solved), total: p.total, peeked: !!prev?.peeked || p.revealed > 0, at: now, ...(proj ? { project: proj } : {}) };
    all[ex.id] = rec;
    try {
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
        /* chế độ riêng tư / hết chỗ: bỏ qua, chỉ mất đánh dấu */
    }
    return rec;
}

/** dự án nên mở lại khi bấm thẻ bài: lần làm dở gần nhất; bài đã giải xong thì làm lại từ đầu */
export function resumeProjectId(r: BankRecord | undefined): string | undefined {
    return r?.project && bankStatus(r) !== 'done' ? r.project : undefined;
}

export function bankStatus(r: BankRecord | undefined): BankStatus {
    if (!r) return 'new';
    if (r.total > 0 && r.best >= r.total) return 'done';
    if (r.best > 0) return 'progress';
    return r.peeked ? 'peeked' : 'new';
}
