import { Link, useParams } from 'react-router';
import { ArrowLeft, CheckCircle2, Clock, Eye, MinusCircle, RotateCcw, XCircle, CircleDashed, AlertTriangle } from 'lucide-react';
import { QUESTION_TYPE_LABEL, type AttemptResult, type QuestionOutcome } from '@shared/types.ts';
import { ApiError, get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { useAuth } from '../../lib/auth.tsx';
import { cx, fmtDateTime, fmtDuration, fmtPercent, fmtScore } from '../../lib/format.ts';
import { Alert, ErrorBox, PageLoading, Stat } from '../../components/ui.tsx';

export const OUTCOME: Record<QuestionOutcome, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
    correct: { label: 'Đúng', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700', icon: CheckCircle2 },
    partial: { label: 'Đúng một phần', cls: 'border-amber-200 bg-amber-50 text-amber-800', icon: MinusCircle },
    incorrect: { label: 'Sai', cls: 'border-red-200 bg-red-50 text-red-700', icon: XCircle },
    blank: { label: 'Bỏ trống', cls: 'border-slate-200 bg-slate-50 text-slate-600', icon: CircleDashed }
};

export function OutcomeBadge({ o }: { o: QuestionOutcome }) {
    const x = OUTCOME[o];
    return (
        <span className={cx('badge', x.cls)}>
            <x.icon className="size-3" /> {x.label}
        </span>
    );
}

export default function ResultPage() {
    const { attemptId = '' } = useParams();
    const { user } = useAuth();
    const { data: r, error, errorObj, loading, reload } = useAsync((s) => get<AttemptResult>(`/api/attempts/${attemptId}/result`, s), [attemptId]);
    if (loading) return <PageLoading label="Đang tải kết quả…" />;
    if (error) {
        if (errorObj instanceof ApiError && errorObj.code === 'NOT_SUBMITTED')
            return (
                <div className="mx-auto max-w-lg px-4 py-12">
                    <Alert kind="info" title="Bài thi chưa được nộp">
                        <Link to={`/thi/${attemptId}`} className="font-medium underline">
                            Quay lại phòng thi
                        </Link>
                    </Alert>
                </div>
            );
        return (
            <div className="mx-auto max-w-lg px-4 py-12">
                <ErrorBox message={error} onRetry={() => reload()} />
            </div>
        );
    }
    const res = r!;
    const pct = res.maxScore ? res.totalScore / res.maxScore : 0;
    return (
        <div className="mx-auto max-w-5xl px-4 py-8">
            <Link to={user?.role === 'admin' ? '/quan-tri/ket-qua' : '/lich-su'} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy-900">
                <ArrowLeft className="size-4" /> {user?.role === 'admin' ? 'Kết quả thi' : 'Lịch sử làm bài'}
            </Link>
            <div className="card overflow-hidden">
                <div className="flex flex-col gap-6 border-b border-slate-200 px-6 py-6 sm:flex-row sm:items-center">
                    <div className="relative mx-auto size-36 shrink-0 sm:mx-0">
                        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
                            <circle cx="60" cy="60" r="52" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                            <circle cx="60" cy="60" r="52" fill="none" stroke={pct >= 0.8 ? '#059669' : pct >= 0.5 ? '#1f63e0' : '#d9730a'} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${pct * 326.7} 326.7`} />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <div className="text-3xl font-bold text-navy-900 tabular-nums">{fmtScore(res.totalScore)}</div>
                            <div className="text-xs text-slate-500">/ {fmtScore(res.maxScore)} điểm</div>
                        </div>
                    </div>
                    <div className="min-w-0 flex-1 text-center sm:text-left">
                        <div className="text-xs font-medium tracking-wider text-slate-500 uppercase">Kết quả bài thi</div>
                        <h1 className="mt-1 text-xl font-semibold text-navy-900">{res.exam.title}</h1>
                        <div className="mt-1 text-sm text-slate-500">
                            {[res.exam.subject, res.exam.examCode && `Mã đề ${res.exam.examCode}`, `Nộp lúc ${fmtDateTime(res.submittedAt)}`].filter(Boolean).join(' · ')}
                        </div>
                        {res.submitReason === 'timeout' && (
                            <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                                <AlertTriangle className="size-3.5" /> Bài được nộp tự động khi hết giờ
                            </div>
                        )}
                        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                            {res.policy.allowReviewAnswers && (
                                <Link to={`/xem-lai/${attemptId}`} className="btn-primary">
                                    <Eye className="size-4" /> Xem lại bài làm
                                </Link>
                            )}
                            {res.policy.canRetake && (
                                <Link to={`/de/${res.exam.id}`} className="btn-secondary">
                                    <RotateCcw className="size-4" /> Làm lại
                                </Link>
                            )}
                            <Link to="/" className="btn-ghost">
                                Về ngân hàng đề
                            </Link>
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 sm:grid-cols-3 lg:grid-cols-6">
                    <Stat label="Câu đúng" value={res.correctCount} tone="good" />
                    <Stat label="Đúng một phần" value={res.partialCount} tone="warn" />
                    <Stat label="Câu sai" value={res.incorrectCount} tone="bad" />
                    <Stat label="Bỏ trống" value={res.blankCount} />
                    <Stat label="Hoàn thành" value={fmtPercent(res.answeredCount, res.totalQuestions)} hint={`${res.answeredCount}/${res.totalQuestions} câu`} tone="brand" />
                    <Stat
                        label="Thời gian làm"
                        value={<span className="text-lg">{fmtDuration(res.durationUsedSeconds)}</span>}
                        hint={
                            <span className="inline-flex items-center gap-1">
                                <Clock className="size-3" /> trên {fmtDuration(res.exam.durationSeconds)}
                            </span>
                        }
                    />
                </div>
            </div>

            <div className="card mt-6 overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-3 font-semibold text-navy-900">Chi tiết từng câu</div>
                <div className="overflow-x-auto">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Câu</th>
                                <th className="hidden md:table-cell">Phần</th>
                                <th className="hidden sm:table-cell">Dạng</th>
                                <th>Kết quả</th>
                                <th className="text-right">Điểm</th>
                            </tr>
                        </thead>
                        <tbody>
                            {res.questions.map((q) => (
                                <tr key={q.questionId}>
                                    <td className="font-medium whitespace-nowrap text-navy-900">{q.label || `Câu ${q.number}`}</td>
                                    <td className="hidden max-w-xs truncate text-slate-500 md:table-cell">{q.section}</td>
                                    <td className="hidden text-slate-600 sm:table-cell">{QUESTION_TYPE_LABEL[q.type]}</td>
                                    <td>
                                        <OutcomeBadge o={q.outcome} />
                                    </td>
                                    <td className="text-right tabular-nums">
                                        {fmtScore(q.earned)} / {fmtScore(q.max)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!res.policy.allowReviewAnswers && <div className="border-t border-slate-200 px-5 py-3 text-sm text-slate-500">Đề này không cho phép xem lại bài làm và đáp án.</div>}
            </div>
        </div>
    );
}
