import { Link } from 'react-router';
import { History } from 'lucide-react';
import type { MyAttemptItem } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { fmtDateTime, fmtScore } from '../../lib/format.ts';
import { EmptyState, ErrorBox, PageLoading } from '../../components/ui.tsx';

export default function HistoryPage() {
    const { data, error, loading, reload } = useAsync((s) => get<{ attempts: MyAttemptItem[] }>('/api/me/attempts', s), []);
    return (
        <div className="mx-auto max-w-5xl px-4 py-8">
            <h1 className="mb-5 text-2xl font-semibold text-navy-900">Lịch sử làm bài</h1>
            {loading ? (
                <PageLoading />
            ) : error ? (
                <ErrorBox message={error} onRetry={() => reload()} />
            ) : !data!.attempts.length ? (
                <div className="card">
                    <EmptyState icon={<History className="size-10" />} title="Bạn chưa làm đề nào">
                        <Link to="/" className="text-brand-700 underline">
                            Chọn đề trong ngân hàng đề
                        </Link>
                    </EmptyState>
                </div>
            ) : (
                <div className="card overflow-x-auto">
                    <table className="table-basic">
                        <thead>
                            <tr>
                                <th>Đề thi</th>
                                <th className="hidden sm:table-cell">Bắt đầu</th>
                                <th className="hidden md:table-cell">Nộp bài</th>
                                <th className="text-right">Điểm</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {data!.attempts.map((a) => {
                                const live = a.status === 'in_progress' && a.deadlineAt > Date.now();
                                return (
                                    <tr key={a.id}>
                                        <td>
                                            <div className="font-medium text-navy-900">{a.examTitle}</div>
                                            {a.examCode && <div className="text-xs text-slate-500">Mã đề {a.examCode}</div>}
                                        </td>
                                        <td className="hidden whitespace-nowrap text-slate-600 sm:table-cell">{fmtDateTime(a.startedAt)}</td>
                                        <td className="hidden whitespace-nowrap text-slate-600 md:table-cell">{a.submittedAt ? fmtDateTime(a.submittedAt) : live ? 'Đang làm' : 'Đang chốt bài'}</td>
                                        <td className="text-right font-semibold whitespace-nowrap tabular-nums">{a.score !== null ? `${fmtScore(a.score)} / ${fmtScore(a.maxScore)}` : '—'}</td>
                                        <td className="text-right">
                                            {live ? (
                                                <Link to={`/thi/${a.id}`} className="btn-primary btn-sm">
                                                    Tiếp tục
                                                </Link>
                                            ) : (
                                                <Link to={`/ket-qua/${a.id}`} className="btn-secondary btn-sm">
                                                    Kết quả
                                                </Link>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
