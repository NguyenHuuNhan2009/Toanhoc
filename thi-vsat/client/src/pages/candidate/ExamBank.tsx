import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Clock, FileText, Search, Award, BookOpen } from 'lucide-react';
import type { ExamListItem } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtMinutes, fmtScore } from '../../lib/format.ts';
import { EmptyState, ErrorBox, PageLoading } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth.tsx';

export function ExamBankPage() {
    const { user } = useAuth();
    const { data, error, loading, reload } = useAsync((s) => get<{ exams: ExamListItem[] }>('/api/exams', s), []);
    const [q, setQ] = useState('');
    const [subject, setSubject] = useState('');
    const subjects = useMemo(() => [...new Set((data?.exams ?? []).map((e) => e.subject).filter(Boolean))].sort(), [data]);
    const list = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return (data?.exams ?? []).filter(
            (e) => (!subject || e.subject === subject) && (!needle || `${e.title} ${e.examCode} ${e.subject}`.toLowerCase().includes(needle))
        );
    }, [data, q, subject]);

    return (
        <div className="mx-auto max-w-6xl px-4 py-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-navy-900">Ngân hàng đề thi thử</h1>
                    <p className="mt-1 text-sm text-slate-600">Chọn một đề để xem hướng dẫn. Thời gian chỉ bắt đầu tính khi bạn bấm “Bắt đầu làm bài”.</p>
                </div>
                {!user && (
                    <p className="text-sm text-slate-600">
                        <Link to="/dang-nhap" className="font-medium text-brand-700 hover:underline">
                            Đăng nhập
                        </Link>{' '}
                        để làm bài và lưu kết quả.
                    </p>
                )}
            </div>
            <div className="mb-5 flex flex-col gap-2 sm:flex-row">
                <label className="relative flex-1">
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
                    <input className="input pl-9" placeholder="Tìm theo tên đề, mã đề…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm đề" />
                </label>
                {subjects.length > 1 && (
                    <select className="input sm:w-48" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Lọc theo môn">
                        <option value="">Tất cả các môn</option>
                        {subjects.map((s) => (
                            <option key={s}>{s}</option>
                        ))}
                    </select>
                )}
            </div>
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : list.length === 0 ? (
                <div className="card">
                    <EmptyState icon={<BookOpen className="size-10" />} title={data?.exams.length ? 'Không có đề phù hợp' : 'Chưa có đề thi nào được xuất bản'}>
                        {data?.exams.length ? 'Thử từ khoá khác.' : 'Đề sẽ xuất hiện tại đây khi quản trị viên tải lên, kiểm tra đáp án và xuất bản.'}
                    </EmptyState>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((e) => (
                        <Link key={e.id} to={`/de/${e.id}`} className="card group flex flex-col p-5 transition-colors hover:border-brand-300">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                                {e.subject && <span className="badge border-navy-100 bg-navy-50 text-navy-700">{e.subject}</span>}
                                {e.examCode && <span className="badge border-slate-200 bg-slate-50 text-slate-600">Mã đề {e.examCode}</span>}
                            </div>
                            <h2 className="line-clamp-2 font-semibold text-navy-900 group-hover:text-brand-700">{e.title}</h2>
                            {e.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{e.description}</p>}
                            <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-sm text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <Clock className="size-4 text-slate-400" /> {fmtMinutes(e.durationSeconds)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <FileText className="size-4 text-slate-400" /> {e.totalQuestions} câu
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Award className="size-4 text-slate-400" /> {fmtScore(e.totalScore)} điểm
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
