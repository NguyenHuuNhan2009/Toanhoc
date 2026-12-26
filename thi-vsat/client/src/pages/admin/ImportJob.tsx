import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { AlertTriangle, ArrowRight, CheckCircle2, Download, FileUp, Loader2, XCircle } from 'lucide-react';
import type { ImportJobView } from '@shared/types.ts';
import { get } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { cx, fmtBytes, fmtDateTime } from '../../lib/format.ts';
import { PageHeader } from '../../components/layouts.tsx';
import { Alert, ErrorBox, PageLoading, Stat } from '../../components/ui.tsx';
import { downloadUrl } from './common.tsx';

export function JobStatus({ status }: { status: ImportJobView['status'] }) {
    const m = {
        queued: ['Đang chờ', 'border-slate-200 bg-slate-50 text-slate-600'],
        processing: ['Đang xử lý', 'border-brand-200 bg-brand-50 text-brand-700'],
        done: ['Hoàn tất', 'border-emerald-200 bg-emerald-50 text-emerald-700'],
        failed: ['Thất bại', 'border-red-200 bg-red-50 text-red-700']
    }[status];
    return <span className={cx('badge', m[1])}>{m[0]}</span>;
}

export default function ImportJobPage() {
    const { jobId = '' } = useParams();
    const { data: job, error, loading, reload } = useAsync((s) => get<ImportJobView>(`/api/admin/imports/${jobId}`, s), [jobId]);
    const running = job && (job.status === 'queued' || job.status === 'processing');
    useEffect(() => {
        if (!running) return;
        const t = setInterval(() => void reload(true), 1000);
        return () => clearInterval(t);
    }, [running, reload]);

    if (loading && !job) return <PageLoading />;
    if (error && !job) return <ErrorBox message={error} onRetry={() => reload()} />;
    const j = job!;
    const KIND = { exam: 'Đề thi', answer: 'Đáp án', solution: 'Lời giải' };
    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader title="Nhận diện đề" subtitle={`Tải lên lúc ${fmtDateTime(j.createdAt)}`} actions={<JobStatus status={j.status} />} />
            <div className="card p-5">
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="inline-flex items-center gap-2 font-medium text-navy-900">
                        {running ? <Loader2 className="size-4 animate-spin text-brand-600" /> : j.status === 'done' ? <CheckCircle2 className="size-4 text-emerald-600" /> : <XCircle className="size-4 text-red-600" />}
                        {j.step}
                    </span>
                    <span className="tabular-nums text-slate-500">{Math.round(j.progress)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={cx('h-full rounded-full transition-[width]', j.status === 'failed' ? 'bg-red-500' : 'bg-brand-600')} style={{ width: `${j.progress}%` }} />
                </div>
                <ul className="mt-4 divide-y divide-slate-100 rounded-md border border-slate-200">
                    {j.files.map((f) => (
                        <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                            <span className="w-16 shrink-0 text-xs font-medium text-slate-500">{KIND[f.kind]}</span>
                            <span className="min-w-0 flex-1 truncate">{f.name}</span>
                            <span className="text-xs text-slate-500">{fmtBytes(f.size)}</span>
                            <button className="btn-ghost btn-sm" onClick={() => downloadUrl(`/api/admin/uploads/${f.id}/download`)} title="Tải file gốc">
                                <Download className="size-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            {j.status === 'failed' && (
                <Alert kind="error" className="mt-4" title="Không nhận diện được file">
                    <p>{j.error}</p>
                    <Link to="/quan-tri/tai-de" className="btn-secondary btn-sm mt-2">
                        <FileUp className="size-3.5" /> Tải file khác
                    </Link>
                </Alert>
            )}

            {j.status === 'done' && j.summary && (
                <>
                    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                        <Stat label="Câu hỏi" value={j.summary.questionCount} />
                        <Stat label="Có đáp án" value={j.summary.answeredCount} hint={`${j.summary.questionCount - j.summary.answeredCount} câu thiếu`} tone={j.summary.answeredCount === j.summary.questionCount ? 'good' : 'warn'} />
                        <Stat label="Lỗi cần sửa" value={j.summary.errorCount} tone={j.summary.errorCount ? 'bad' : 'default'} />
                        <Stat label="Cảnh báo" value={j.summary.warningCount} tone={j.summary.warningCount ? 'warn' : 'default'} hint={j.summary.ocrPages ? `${j.summary.ocrPages} trang qua OCR` : undefined} />
                    </div>
                    <div className="mt-4 flex flex-col gap-3 rounded-lg border border-brand-200 bg-brand-50 p-4 sm:flex-row sm:items-center">
                        <div className="flex-1 text-sm text-navy-800">
                            Đã tạo đề <b>bản nháp</b>. Hãy kiểm tra từng câu, sửa chỗ nhận diện sai, nhập đáp án còn thiếu và <b>xác nhận đáp án</b> — đề chỉ xuất bản được khi mọi câu đã được xác nhận.
                        </div>
                        {j.examId && (
                            <Link to={`/quan-tri/de-thi/${j.examId}`} className="btn-primary shrink-0">
                                Mở trình soạn đề <ArrowRight className="size-4" />
                            </Link>
                        )}
                    </div>
                </>
            )}

            {j.log.length > 0 && (
                <div className="card mt-4 overflow-hidden">
                    <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-navy-900">Nhật ký xử lý</div>
                    <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
                        {j.log.map((l, i) => (
                            <li key={i} className="flex gap-3 px-4 py-2">
                                <span className="shrink-0 text-xs text-slate-400 tabular-nums">{new Date(l.at).toLocaleTimeString('vi-VN')}</span>
                                {l.level === 'warn' ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" /> : l.level === 'error' ? <XCircle className="mt-0.5 size-3.5 shrink-0 text-red-600" /> : <span className="w-3.5 shrink-0" />}
                                <span className={l.level === 'error' ? 'text-red-700' : l.level === 'warn' ? 'text-amber-800' : 'text-slate-700'}>{l.message}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
