// Xem trước đề như thí sinh thấy (bản nháp hiện tại). Không tạo lượt thi, không lưu gì.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Clock, LogOut } from 'lucide-react';
import type { AnswerValue, PublicQuestion } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtClock } from '../../lib/format.ts';
import { ErrorBox, PageLoading } from '../../components/ui.tsx';
import { ExamShell, type ShellAnswer } from '../../exam/ExamShell.tsx';

export default function PreviewPage() {
    const { examId = '' } = useParams();
    const { data, error, loading, reload } = useAsync(
        (s) => get<{ exam: { id: string; title: string; subject: string; examCode: string; durationSeconds: number; totalScore: number }; questions: PublicQuestion[] }>(`/api/admin/exams/${examId}/preview`, s),
        [examId]
    );
    const [answers, setAnswers] = useState<Record<string, ShellAnswer>>({});
    const [current, setCurrent] = useState(0);
    if (loading) return <PageLoading />;
    if (error)
        return (
            <div className="mx-auto max-w-lg p-8">
                <ErrorBox message={error} onRetry={() => reload()} />
            </div>
        );
    const { exam, questions } = data!;
    return (
        <ExamShell
            title={exam.title}
            subtitle={[exam.subject, exam.examCode && `Mã đề ${exam.examCode}`, 'Bản nháp hiện tại'].filter(Boolean).join(' · ')}
            modeLabel="XEM TRƯỚC"
            modeTone="preview"
            questions={questions}
            answers={answers}
            current={current}
            onNavigate={setCurrent}
            onAnswer={(qid: string, v: AnswerValue | null) => setAnswers((a) => ({ ...a, [qid]: { answer: v, flagged: a[qid]?.flagged ?? false } }))}
            onToggleFlag={(qid: string) => setAnswers((a) => ({ ...a, [qid]: { answer: a[qid]?.answer ?? null, flagged: !a[qid]?.flagged } }))}
            timer={
                <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-lg font-semibold text-slate-500 tabular-nums" title="Đồng hồ không chạy ở chế độ xem trước">
                    <Clock className="size-4" /> {fmtClock(exam.durationSeconds * 1000)}
                </div>
            }
            status={<span className="text-xs text-amber-700">Chế độ xem trước — không lưu bài làm</span>}
            submitButton={
                <Link to={`/quan-tri/de-thi/${examId}`} className="btn-secondary h-10 w-full lg:w-auto">
                    <LogOut className="size-4" /> Thoát xem trước
                </Link>
            }
            banner={<div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">Đây là bản xem trước của quản trị viên: lựa chọn không được lưu, đồng hồ không chạy, không có đáp án.</div>}
        />
    );
}
