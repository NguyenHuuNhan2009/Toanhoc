import type { ExamStatus } from '@shared/types.ts';
import { EXAM_STATUS_LABEL } from '@shared/types.ts';
import { cx } from '../../lib/format.ts';

export function StatusBadge({ status }: { status: ExamStatus }) {
    const cls = {
        draft: 'border-slate-300 bg-slate-50 text-slate-600',
        published: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        hidden: 'border-amber-200 bg-amber-50 text-amber-800',
        archived: 'border-slate-300 bg-slate-100 text-slate-500'
    }[status];
    return <span className={cx('badge', cls)}>{EXAM_STATUS_LABEL[status]}</span>;
}

export interface AdminAttemptItem {
    id: string;
    examId: string;
    examTitle: string;
    examCode: string;
    versionNo: number;
    candidate: { id: string; username: string; displayName: string };
    status: 'in_progress' | 'submitted';
    startedAt: number;
    deadlineAt: number;
    submittedAt: number | null;
    submitReason: 'manual' | 'timeout' | null;
    score: number | null;
    maxScore: number | null;
    focusLostCount: number;
}

export function downloadUrl(url: string) {
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
}
