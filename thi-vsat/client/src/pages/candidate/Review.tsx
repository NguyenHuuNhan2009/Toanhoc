import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, BookOpenCheck, Lock } from 'lucide-react';
import { QUESTION_TYPE_LABEL, type AttemptReview, type QuestionOutcome } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { cx, fmtScore } from '../../lib/format.ts';
import { ErrorBox, PageLoading } from '../../components/ui.tsx';
import { MathContent } from '../../components/MathContent.tsx';
import { AnswerInput, ReviewLegend } from '../../exam/answers.tsx';
import { OutcomeBadge } from './Result.tsx';

const FILTERS: { k: 'all' | QuestionOutcome; label: string }[] = [
    { k: 'all', label: 'Tất cả' },
    { k: 'incorrect', label: 'Sai' },
    { k: 'partial', label: 'Đúng một phần' },
    { k: 'blank', label: 'Bỏ trống' },
    { k: 'correct', label: 'Đúng' }
];

const DOT: Record<QuestionOutcome, string> = {
    correct: 'border-emerald-600 bg-emerald-600 text-white',
    partial: 'border-amber-500 bg-amber-500 text-white',
    incorrect: 'border-red-500 bg-red-500 text-white',
    blank: 'border-slate-300 bg-slate-100 text-slate-600'
};

export default function ReviewPage() {
    const { attemptId = '' } = useParams();
    const { data, error, loading, reload } = useAsync((s) => get<AttemptReview>(`/api/attempts/${attemptId}/review`, s), [attemptId]);
    const [filter, setFilter] = useState<'all' | QuestionOutcome>('all');
    const list = useMemo(() => (data?.questions ?? []).filter((q) => filter === 'all' || q.outcome === filter), [data, filter]);
    if (loading) return <PageLoading />;
    if (error)
        return (
            <div className="mx-auto max-w-lg px-4 py-12">
                <ErrorBox message={error} onRetry={() => reload()} />
                <Link to={`/ket-qua/${attemptId}`} className="btn-secondary mt-4">
                    Về trang kết quả
                </Link>
            </div>
        );
    const r = data!;
    return (
        <div className="mx-auto max-w-6xl px-4 py-8">
            <Link to={`/ket-qua/${attemptId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy-900">
                <ArrowLeft className="size-4" /> Kết quả
            </Link>
            <h1 className="text-xl font-semibold text-navy-900">Xem lại bài làm</h1>
            <p className="mt-1 text-sm text-slate-500">{r.exam.title}</p>
            {!r.policy.allowViewCorrect && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-600">
                    <Lock className="size-4" /> Đề này không hiển thị đáp án đúng; bạn chỉ xem được bài làm và kết quả từng câu.
                </p>
            )}
            <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_16rem]">
                <div className="space-y-4">
                    <ReviewLegend showCorrect={r.policy.allowViewCorrect} />
                    <div className="flex flex-wrap gap-1.5">
                        {FILTERS.map((f) => (
                            <button
                                key={f.k}
                                onClick={() => setFilter(f.k)}
                                className={cx('rounded-full border px-3 py-1 text-sm', filter === f.k ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}
                            >
                                {f.label}
                                <span className="ml-1 opacity-70">({f.k === 'all' ? r.questions.length : r.questions.filter((q) => q.outcome === f.k).length})</span>
                            </button>
                        ))}
                    </div>
                    {list.map((q) => (
                        <article key={q.id} id={`q-${q.id}`} className="card scroll-mt-20">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
                                <div className="flex items-baseline gap-2">
                                    <h2 className="font-semibold text-navy-900">{q.label || `Câu ${q.number}`}</h2>
                                    <span className="text-sm text-slate-500">
                                        {fmtScore(q.earned)} / {fmtScore(q.score)} điểm
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="badge border-slate-200 bg-slate-50 text-slate-600">{QUESTION_TYPE_LABEL[q.type]}</span>
                                    <OutcomeBadge o={q.outcome} />
                                </div>
                            </div>
                            <div className="px-5 py-4">
                                <MathContent src={q.content} />
                            </div>
                            <div className="border-t border-slate-100 px-5 py-4">
                                <AnswerInput q={q} value={q.yourAnswer} correct={q.correctAnswer} review />
                                {q.acceptedAnswers.length > 0 && <p className="mt-2 text-sm text-slate-500">Cũng chấp nhận: {q.acceptedAnswers.join('; ')}</p>}
                            </div>
                            {q.explanation && (
                                <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                                    <div className="mb-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800">
                                        <BookOpenCheck className="size-4" /> Lời giải
                                    </div>
                                    <MathContent src={q.explanation} className="text-sm" />
                                </div>
                            )}
                        </article>
                    ))}
                    {list.length === 0 && <div className="card p-8 text-center text-sm text-slate-500">Không có câu nào trong mục này.</div>}
                </div>
                <aside className="hidden lg:block">
                    <div className="card sticky top-20 p-4">
                        <div className="mb-3 text-sm font-semibold text-navy-900">Bản đồ kết quả</div>
                        <div className="grid grid-cols-5 gap-1.5">
                            {r.questions.map((q) => (
                                <a key={q.id} href={`#q-${q.id}`} onClick={() => setFilter('all')} className={cx('flex h-9 items-center justify-center rounded-md border text-sm font-semibold tabular-nums', DOT[q.outcome])}>
                                    {q.number}
                                </a>
                            ))}
                        </div>
                        <div className="mt-3 grid gap-1 text-xs text-slate-600">
                            {(['correct', 'partial', 'incorrect', 'blank'] as const).map((o) => (
                                <span key={o} className="inline-flex items-center gap-2">
                                    <span className={cx('size-3 rounded border', DOT[o])} /> {FILTERS.find((f) => f.k === o)!.label}
                                </span>
                            ))}
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}
