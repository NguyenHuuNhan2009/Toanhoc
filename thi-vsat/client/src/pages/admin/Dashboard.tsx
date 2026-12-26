import { Link } from 'react-router';
import { ClipboardList, FileUp, Users } from 'lucide-react';
import type { ImportJobView } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime, fmtScore } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { EmptyState, ErrorBox, PageLoading, Stat } from '../../components/ui.tsx';
import type { AdminAttemptItem } from './common.tsx';
import { JobStatus } from './ImportJob.tsx';

interface Stats {
    exams: { total: number; published: number; draft: number; hidden: number; archived: number };
    attempts: { total: number; inProgress: number; submitted: number };
    candidates: number;
    recentAttempts: AdminAttemptItem[];
    recentImports: ImportJobView[];
}

export default function Dashboard() {
    const { data, error, loading, reload } = useAsync((s) => get<Stats>('/api/admin/stats', s), []);
    if (loading) return <PageLoading />;
    if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
    const d = data!;
    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Tổng quan"
                actions={
                    <>
                        <Link to="/quan-tri/tai-de" className="btn-primary">
                            <FileUp className="size-4" /> Tải đề lên
                        </Link>
                        <Link to="/quan-tri/de-thi" className="btn-secondary">
                            <ClipboardList className="size-4" /> Ngân hàng đề
                        </Link>
                    </>
                }
            />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Đề đã xuất bản" value={d.exams.published} hint={`${d.exams.total} đề · ${d.exams.draft} nháp · ${d.exams.hidden} ẩn`} tone="good" />
                <Stat label="Lượt thi" value={d.attempts.total} hint={`${d.attempts.submitted} đã nộp`} />
                <Stat label="Đang làm bài" value={d.attempts.inProgress} tone="brand" />
                <Stat label="Thí sinh" value={d.candidates} />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <section className="card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                        <h2 className="font-semibold text-navy-900">Lượt thi gần đây</h2>
                        <Link to="/quan-tri/ket-qua" className="text-sm text-brand-700 hover:underline">
                            Xem tất cả
                        </Link>
                    </div>
                    {d.recentAttempts.length ? (
                        <ul className="divide-y divide-slate-100">
                            {d.recentAttempts.map((a) => (
                                <li key={a.id}>
                                    <Link to={`/quan-tri/ket-qua/${a.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-sm font-medium text-slate-800">{a.candidate.displayName}</div>
                                            <div className="truncate text-xs text-slate-500">
                                                {a.examTitle} · {fmtDateTime(a.startedAt)}
                                            </div>
                                        </div>
                                        <div className="text-right text-sm font-semibold tabular-nums">
                                            {a.status === 'submitted' ? `${fmtScore(a.score)}/${fmtScore(a.maxScore)}` : <span className="text-brand-700">Đang làm</span>}
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState icon={<Users className="size-8" />} title="Chưa có lượt thi nào" />
                    )}
                </section>
                <section className="card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                        <h2 className="font-semibold text-navy-900">Lần tải đề gần đây</h2>
                        <Link to="/quan-tri/tai-de" className="text-sm text-brand-700 hover:underline">
                            Tải đề mới
                        </Link>
                    </div>
                    {d.recentImports.length ? (
                        <ul className="divide-y divide-slate-100">
                            {d.recentImports.map((j) => (
                                <li key={j.id}>
                                    <Link to={`/quan-tri/nhap/${j.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-sm font-medium text-slate-800">{j.files.map((f) => f.name).join(', ')}</div>
                                            <div className="text-xs text-slate-500">
                                                {fmtDateTime(j.createdAt)}
                                                {j.summary && ` · ${j.summary.questionCount} câu, ${j.summary.answeredCount} có đáp án`}
                                            </div>
                                        </div>
                                        <JobStatus status={j.status} />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState icon={<FileUp className="size-8" />} title="Chưa tải đề nào" />
                    )}
                </section>
            </div>
        </div>
    );
}
