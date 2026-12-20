import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Download, Search } from 'lucide-react';
import type { AdminExamListItem } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime, fmtScore } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { EmptyState, ErrorBox, PageLoading } from '../../components/ui.tsx';
import { downloadUrl, type AdminAttemptItem } from './common.tsx';

export default function AttemptsPage() {
    const [sp, setSp] = useSearchParams();
    const examId = sp.get('examId') ?? '';
    const status = sp.get('status') ?? '';
    const [q, setQ] = useState(sp.get('q') ?? '');
    const exams = useAsync((s) => get<{ exams: AdminExamListItem[] }>('/api/admin/exams', s), []);
    const { data, error, loading, reload } = useAsync(
        (s) => get<{ attempts: AdminAttemptItem[] }>(`/api/admin/attempts?${new URLSearchParams({ examId, status, q: sp.get('q') ?? '' })}`, s),
        [examId, status, sp.get('q')]
    );
    const set = (k: string, v: string) => {
        const n = new URLSearchParams(sp);
        if (v) n.set(k, v);
        else n.delete(k);
        setSp(n, { replace: true });
    };
    return (
        <div className="mx-auto max-w-6xl">
            <PageHeader
                title="Kết quả thi"
                subtitle="Mọi lượt thi của thí sinh. Chọn một đề để xuất bảng điểm CSV."
                actions={
                    examId && (
                        <button className="btn-secondary" onClick={() => downloadUrl(`/api/admin/exams/${examId}/results.csv`)}>
                            <Download className="size-4" /> Xuất CSV
                        </button>
                    )
                }
            />
            <div className="mb-4 flex flex-col gap-2 md:flex-row">
                <select className="input md:w-80" value={examId} onChange={(e) => set('examId', e.target.value)}>
                    <option value="">Tất cả đề thi</option>
                    {exams.data?.exams.map((e) => (
                        <option key={e.id} value={e.id}>
                            {e.title}
                            {e.examCode ? ` (${e.examCode})` : ''}
                        </option>
                    ))}
                </select>
                <select className="input md:w-44" value={status} onChange={(e) => set('status', e.target.value)}>
                    <option value="">Mọi trạng thái</option>
                    <option value="in_progress">Đang làm</option>
                    <option value="submitted">Đã nộp</option>
                </select>
                <form
                    className="relative flex-1"
                    onSubmit={(e) => {
                        e.preventDefault();
                        set('q', q.trim());
                    }}
                >
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
                    <input className="input pl-9" placeholder="Tìm thí sinh (Enter)" value={q} onChange={(e) => setQ(e.target.value)} />
                </form>
            </div>
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : !data!.attempts.length ? (
                <div className="card">
                    <EmptyState title="Chưa có lượt thi phù hợp" />
                </div>
            ) : (
                <div className="card overflow-x-auto">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Thí sinh</th>
                                <th>Đề thi</th>
                                <th className="hidden md:table-cell">Bắt đầu</th>
                                <th className="hidden lg:table-cell">Nộp</th>
                                <th className="hidden sm:table-cell text-right">Rời trang</th>
                                <th className="text-right">Điểm</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data!.attempts.map((a) => (
                                <tr key={a.id} className="hover:bg-slate-50">
                                    <td>
                                        <Link to={`/quan-tri/ket-qua/${a.id}`} className="font-medium text-navy-900 hover:underline">
                                            {a.candidate.displayName}
                                        </Link>
                                        <div className="text-xs text-slate-500">{a.candidate.username}</div>
                                    </td>
                                    <td>
                                        <div className="max-w-xs truncate">{a.examTitle}</div>
                                        <div className="text-xs text-slate-500">Phiên bản {a.versionNo}</div>
                                    </td>
                                    <td className="hidden whitespace-nowrap text-slate-600 md:table-cell">{fmtDateTime(a.startedAt)}</td>
                                    <td className="hidden whitespace-nowrap text-slate-600 lg:table-cell">
                                        {a.submittedAt ? (
                                            <>
                                                {fmtDateTime(a.submittedAt)}
                                                {a.submitReason === 'timeout' && <span className="ml-1 text-xs text-amber-700">(hết giờ)</span>}
                                            </>
                                        ) : (
                                            <span className="text-brand-700">Đang làm</span>
                                        )}
                                    </td>
                                    <td className="hidden text-right tabular-nums sm:table-cell">{a.focusLostCount}</td>
                                    <td className="text-right font-semibold whitespace-nowrap tabular-nums">{a.score !== null ? `${fmtScore(a.score)} / ${fmtScore(a.maxScore)}` : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
