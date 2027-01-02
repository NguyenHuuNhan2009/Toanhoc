import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AlertTriangle, ArrowLeft, Clock, Eye, FileText, Play, RotateCcw, Save, Timer, Wifi } from 'lucide-react';
import { QUESTION_TYPE_LABEL, type PublicExamInfo } from '@shared/types.ts';
import { ApiError, errorMessage, get, post } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { useAuth } from '../../lib/auth.tsx';
import { fmtMinutes, fmtScore } from '../../lib/format.ts';
import { Alert, ErrorBox, PageLoading } from '../../components/ui.tsx';

interface Mine {
    activeAttemptId: string | null;
    submittedCount: number;
    lastAttemptId: string | null;
    canStart: boolean;
}

export function InstructionPage() {
    const { examId = '' } = useParams();
    const { user } = useAuth();
    const nav = useNavigate();
    const { data, error, errorObj, loading, reload } = useAsync((s) => get<{ exam: PublicExamInfo; mine: Mine | null }>(`/api/exams/${examId}`, s), [examId, user?.id]);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');

    if (loading) return <PageLoading />;
    if (error)
        return (
            <div className="mx-auto max-w-3xl px-4 py-10">
                {errorObj instanceof ApiError && errorObj.status === 404 ? (
                    <Alert kind="warning" title="Đề thi không tồn tại hoặc đã ngừng mở">
                        <Link to="/" className="font-medium underline">
                            Về ngân hàng đề
                        </Link>
                    </Alert>
                ) : (
                    <ErrorBox message={error} onRetry={() => reload()} />
                )}
            </div>
        );
    const { exam, mine } = data!;

    const start = async () => {
        setErr('');
        setBusy(true);
        try {
            const r = await post<{ attemptId: string }>(`/api/exams/${examId}/attempts`);
            nav(`/thi/${r.attemptId}`);
        } catch (e) {
            setErr(errorMessage(e));
            setBusy(false);
            void reload(true);
        }
    };

    const rules = [
        { icon: Timer, text: 'Đồng hồ đếm ngược chỉ bắt đầu khi bạn bấm “Bắt đầu làm bài”. Thời gian do máy chủ tính, tải lại trang không làm dừng hay đặt lại đồng hồ.' },
        { icon: Save, text: 'Mỗi lần chọn hoặc nhập đáp án đều được lưu tự động. Trạng thái lưu hiển thị ở đầu trang thi.' },
        { icon: Wifi, text: 'Nếu mất mạng, thay đổi được giữ tạm trên trình duyệt này và gửi lại khi có mạng. Thay đổi gửi tới máy chủ sau khi hết giờ sẽ không được tính.' },
        { icon: Clock, text: 'Hệ thống nhắc khi còn 15 phút và 5 phút. Hết giờ, bài được nộp tự động với các đáp án đã lưu.' },
        { icon: Eye, text: 'Hệ thống ghi lại số lần bạn chuyển sang thẻ/cửa sổ khác trong lúc làm bài để quản trị viên tham khảo.' },
        { icon: AlertTriangle, text: 'Không mở cùng một bài thi trên nhiều thẻ hoặc thiết bị cùng lúc.' }
    ];

    return (
        <div className="mx-auto max-w-4xl px-4 py-8">
            <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy-900">
                <ArrowLeft className="size-4" /> Ngân hàng đề
            </Link>
            <div className="card overflow-hidden">
                <div className="border-b border-slate-200 bg-navy-900 px-6 py-5 text-white">
                    <div className="text-xs font-medium tracking-wider text-navy-200 uppercase">Hướng dẫn làm bài</div>
                    <h1 className="mt-1 text-xl font-semibold sm:text-2xl">{exam.title}</h1>
                    {exam.description && <p className="mt-1 text-sm text-navy-100">{exam.description}</p>}
                </div>
                <div className="grid gap-px bg-slate-200 sm:grid-cols-4">
                    {[
                        ['Môn thi', exam.subject || '—'],
                        ['Mã đề', exam.examCode || '—'],
                        ['Thời gian', fmtMinutes(exam.durationSeconds)],
                        ['Số câu / Thang điểm', `${exam.totalQuestions} câu · ${fmtScore(exam.totalScore)} điểm`]
                    ].map(([k, v]) => (
                        <div key={k} className="bg-white px-5 py-3">
                            <div className="text-xs text-slate-500">{k}</div>
                            <div className="font-semibold text-navy-900">{v}</div>
                        </div>
                    ))}
                </div>
                <div className="space-y-6 px-6 py-6">
                    {exam.sections.length > 0 && (
                        <section>
                            <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">Cấu trúc đề</h2>
                            <div className="overflow-x-auto">
                                <table className="table-basic">
                                    <thead>
                                        <tr>
                                            <th>Phần</th>
                                            <th>Dạng câu hỏi</th>
                                            <th className="text-right">Số câu</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {exam.sections.map((s, i) => (
                                            <tr key={i}>
                                                <td>{s.title || `Phần ${i + 1}`}</td>
                                                <td>{s.type === 'mixed' ? 'Nhiều dạng' : QUESTION_TYPE_LABEL[s.type]}</td>
                                                <td className="text-right tabular-nums">{s.count}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
                    {exam.settings.instructions && (
                        <section>
                            <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">Hướng dẫn của đề</h2>
                            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-slate-700">{exam.settings.instructions}</div>
                        </section>
                    )}
                    <section>
                        <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">Quy định phòng thi</h2>
                        <ul className="space-y-2.5">
                            {rules.map((r, i) => (
                                <li key={i} className="flex gap-3 text-sm text-slate-700">
                                    <r.icon className="mt-0.5 size-4 shrink-0 text-brand-600" />
                                    <span>{r.text}</span>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-3 text-xs text-slate-500">
                            Sau khi nộp: {exam.settings.allowReviewAnswers ? 'được xem lại bài làm' : 'không xem lại bài làm'}
                            {exam.settings.allowReviewAnswers && (exam.settings.allowViewCorrect ? ', có đáp án đúng' : ', không hiện đáp án đúng')}
                            {exam.settings.allowReviewAnswers && exam.settings.allowViewExplanation && ', có lời giải'}
                            {'. '}
                            {exam.settings.allowRetake ? (exam.settings.maxAttempts ? `Được làm tối đa ${exam.settings.maxAttempts} lần.` : 'Được làm lại nhiều lần.') : 'Chỉ được làm một lần.'}
                        </p>
                    </section>

                    {err && <Alert kind="error">{err}</Alert>}

                    <div className="flex flex-col items-stretch gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                        {!user ? (
                            <>
                                <span className="text-sm text-slate-600">Bạn cần đăng nhập bằng tài khoản thí sinh để làm bài.</span>
                                <Link to={`/dang-nhap?next=${encodeURIComponent(`/de/${examId}`)}`} className="btn-navy px-6 py-2.5">
                                    Đăng nhập để làm bài
                                </Link>
                            </>
                        ) : user.role === 'admin' ? (
                            <>
                                <span className="text-sm text-slate-600">Tài khoản quản trị không làm bài thi. Dùng chế độ xem trước để kiểm tra giao diện đề.</span>
                                <Link to={`/quan-tri/de-thi/${examId}/xem-truoc`} className="btn-secondary">
                                    <Eye className="size-4" /> Xem trước đề
                                </Link>
                            </>
                        ) : mine?.activeAttemptId ? (
                            <>
                                <span className="text-sm text-slate-600">Bạn có một lượt làm bài chưa nộp. Thời gian vẫn đang được tính.</span>
                                <Link to={`/thi/${mine.activeAttemptId}`} className="btn-primary px-6 py-2.5 text-base">
                                    <Play className="size-4" /> TIẾP TỤC LÀM BÀI
                                </Link>
                            </>
                        ) : !mine?.canStart ? (
                            <>
                                <span className="text-sm text-slate-600">Bạn đã dùng hết số lượt làm đề này.</span>
                                {mine?.lastAttemptId && (
                                    <Link to={`/ket-qua/${mine.lastAttemptId}`} className="btn-secondary">
                                        Xem kết quả
                                    </Link>
                                )}
                            </>
                        ) : (
                            <>
                                <span className="text-sm text-slate-600">
                                    {mine?.submittedCount ? (
                                        <span className="inline-flex items-center gap-1.5">
                                            <RotateCcw className="size-4" /> Bạn đã làm đề này {mine.submittedCount} lần.{' '}
                                            {mine.lastAttemptId && (
                                                <Link to={`/ket-qua/${mine.lastAttemptId}`} className="text-brand-700 underline">
                                                    Kết quả gần nhất
                                                </Link>
                                            )}
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5">
                                            <FileText className="size-4" /> Đọc kỹ hướng dẫn trước khi bắt đầu.
                                        </span>
                                    )}
                                </span>
                                <button className="btn-primary px-6 py-2.5 text-base" onClick={start} disabled={busy}>
                                    <Play className="size-4" /> {busy ? 'Đang tạo lượt thi…' : mine?.submittedCount ? 'LÀM LẠI' : 'BẮT ĐẦU LÀM BÀI'}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
