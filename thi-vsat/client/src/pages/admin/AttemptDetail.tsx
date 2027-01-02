import { Link, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { QUESTION_TYPE_LABEL, type AttemptReview } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime, fmtScore } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { ErrorBox, PageLoading, Stat } from '../../components/ui.tsx';
import { MathContent } from '../../components/MathContent.tsx';
import { AnswerInput } from '../../exam/answers.tsx';
import { OutcomeBadge } from '../candidate/Result.tsx';
import type { AdminAttemptItem } from './common.tsx';

const EVENT: Record<string, string> = {
    start: 'Bắt đầu làm bài',
    submit: 'Nộp bài',
    graded: 'Chấm điểm',
    focus_lost: 'Rời khỏi trang thi',
    focus_returned: 'Quay lại trang thi',
    reconnected: 'Có mạng trở lại',
    offline: 'Mất mạng',
    save_rejected_after_deadline: 'Từ chối thay đổi gửi sau giờ'
};

export default function AttemptDetail() {
    const { attemptId = '' } = useParams();
    const { data, error, loading, reload } = useAsync(
        (s) => get<{ attempt: AdminAttemptItem; events: { type: string; at: number; details: Record<string, unknown> }[]; review: AttemptReview | null }>(`/api/admin/attempts/${attemptId}`, s),
        [attemptId]
    );
    if (loading) return <PageLoading />;
    if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
    const { attempt: a, events, review } = data!;
    return (
        <div className="mx-auto max-w-5xl">
            <PageHeader
                back={
                    <Link to="/quan-tri/ket-qua" className="inline-flex items-center gap-1 text-slate-500 hover:text-navy-900">
                        <ArrowLeft className="size-4" /> Kết quả thi
                    </Link>
                }
                title={a.candidate.displayName}
                subtitle={`${a.candidate.username} · ${a.examTitle} (phiên bản ${a.versionNo})`}
            />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Điểm" value={a.score !== null ? `${fmtScore(a.score)}/${fmtScore(a.maxScore)}` : '—'} tone="brand" />
                <Stat label="Bắt đầu" value={<span className="text-base">{fmtDateTime(a.startedAt)}</span>} />
                <Stat label="Nộp bài" value={<span className="text-base">{a.submittedAt ? fmtDateTime(a.submittedAt) : 'Đang làm'}</span>} hint={a.submitReason === 'timeout' ? 'Tự nộp khi hết giờ' : a.submitReason === 'manual' ? 'Thí sinh bấm nộp' : undefined} />
                <Stat label="Số lần rời trang" value={a.focusLostCount} tone={a.focusLostCount ? 'warn' : 'default'} hint="Chỉ để tham khảo" />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_18rem]">
                <div className="space-y-4">
                    {review ? (
                        review.questions.map((q) => (
                            <article key={q.id} className="card">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
                                    <div className="font-semibold text-navy-900">
                                        {q.label || `Câu ${q.number}`}{' '}
                                        <span className="text-sm font-normal text-slate-500">
                                            · {QUESTION_TYPE_LABEL[q.type]} · {fmtScore(q.earned)}/{fmtScore(q.score)} điểm
                                        </span>
                                    </div>
                                    <OutcomeBadge o={q.outcome} />
                                </div>
                                <div className="px-5 py-4">
                                    <MathContent src={q.content} />
                                </div>
                                <div className="border-t border-slate-100 px-5 py-4">
                                    <AnswerInput q={q} value={q.yourAnswer} correct={q.correctAnswer} review />
                                </div>
                            </article>
                        ))
                    ) : (
                        <div className="card p-6 text-sm text-slate-500">Lượt thi chưa nộp — chi tiết bài làm sẽ có sau khi nộp.</div>
                    )}
                </div>
                <aside className="card h-fit p-4">
                    <div className="mb-3 text-sm font-semibold text-navy-900">Diễn biến</div>
                    <ol className="space-y-2.5 border-l border-slate-200 pl-4">
                        {events.map((e, i) => (
                            <li key={i} className="relative text-sm">
                                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-white bg-brand-500" />
                                <div className="font-medium text-slate-700">{EVENT[e.type] ?? e.type}</div>
                                <div className="text-xs text-slate-500">{new Date(e.at).toLocaleString('vi-VN')}</div>
                            </li>
                        ))}
                    </ol>
                </aside>
            </div>
        </div>
    );
}
