// Phòng thi. Đồng hồ theo giờ máy chủ; nhắc khi còn 15 và 5 phút; hết giờ tự nộp.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AlertTriangle, CheckCircle2, Clock, CloudOff, Loader2, LogIn, Send, X } from 'lucide-react';
import { ApiError, errorMessage, post } from '../../lib/api.ts';
import { cx, fmtClock, fmtDateTime } from '../../lib/format.ts';
import { Alert, Modal, PageLoading } from '../../components/ui.tsx';
import { ExamShell } from '../../exam/ExamShell.tsx';
import { isAnswered } from '../../exam/answers.tsx';
import { useAttemptSync, type SyncStatus } from '../../exam/useAttemptSync.ts';

const WARN_AT = [15 * 60_000, 5 * 60_000];

export default function ExamRoomPage() {
    const { attemptId = '' } = useParams();
    const nav = useNavigate();
    const toResult = useCallback(() => nav(`/ket-qua/${attemptId}`, { replace: true }), [nav, attemptId]);
    const s = useAttemptSync(attemptId, { onFinished: toResult });
    const [now, setNow] = useState(() => Date.now());
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitErr, setSubmitErr] = useState('');
    const [timeUp, setTimeUp] = useState(false);
    const [warning, setWarning] = useState<string | null>(null);
    const [otherTab, setOtherTab] = useState(false);
    const [leftNotice, setLeftNotice] = useState(false);
    const warned = useRef<Set<number>>(new Set());
    const autoSubmitted = useRef(false);

    // đồng hồ
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(t);
    }, []);
    const remaining = s.attempt ? s.attempt.deadlineAt - s.serverNow() : 0;
    void now;

    // các mốc đã qua khi mở trang thì không nhắc lại
    useEffect(() => {
        if (!s.attempt) return;
        const r = s.attempt.deadlineAt - s.serverNow();
        for (const w of WARN_AT) if (r <= w) warned.current.add(w);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.attempt?.id]);

    useEffect(() => {
        if (!s.attempt || timeUp) return;
        for (const w of WARN_AT) {
            if (remaining <= w && remaining > 0 && !warned.current.has(w)) {
                warned.current.add(w);
                setWarning(`Còn ${w / 60_000} phút làm bài. Hãy kiểm tra lại các câu chưa trả lời và các câu đã đánh dấu.`);
            }
        }
        if (remaining <= 0 && !autoSubmitted.current) {
            autoSubmitted.current = true;
            setConfirmOpen(false);
            setTimeUp(true);
        }
    }, [remaining, s.attempt, timeUp]);

    // hết giờ: nộp tự động, thử lại nếu mất mạng (máy chủ cũng tự chốt bài với các đáp án đã lưu)
    useEffect(() => {
        if (!timeUp) return;
        let stop = false;
        let delay = 1500;
        const attempt = async () => {
            try {
                await s.submit('timeout');
                if (!stop) toResult();
            } catch (e) {
                if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return setSubmitErr(errorMessage(e));
                if (!stop) {
                    setSubmitErr(e instanceof ApiError && e.isNetwork ? 'Mất kết nối — đang thử nộp lại…' : errorMessage(e));
                    setTimeout(attempt, delay);
                    delay = Math.min(delay * 2, 10000);
                }
            }
        };
        void attempt();
        return () => {
            stop = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [timeUp]);

    // rời trang khi còn thay đổi chưa lưu
    useEffect(() => {
        const h = (e: BeforeUnloadEvent) => {
            if (s.hasUnsynced()) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', h);
        return () => window.removeEventListener('beforeunload', h);
    }, [s]);

    // ghi nhận rời thẻ / cửa sổ (chỉ để quản trị viên tham khảo; thí sinh được báo trước ở trang hướng dẫn)
    useEffect(() => {
        if (!s.attempt) return;
        const h = () => {
            const type = document.visibilityState === 'hidden' ? 'focus_lost' : 'focus_returned';
            if (type === 'focus_returned') setLeftNotice(true);
            void post(`/api/attempts/${attemptId}/events`, { type }).catch(() => {});
        };
        document.addEventListener('visibilitychange', h);
        return () => document.removeEventListener('visibilitychange', h);
    }, [s.attempt, attemptId]);

    // cùng bài thi mở ở thẻ khác
    useEffect(() => {
        if (typeof BroadcastChannel === 'undefined') return;
        const ch = new BroadcastChannel(`vsat-attempt-${attemptId}`);
        ch.onmessage = (e) => {
            if (e.data === 'hello') {
                ch.postMessage('here');
                setOtherTab(true);
            }
            if (e.data === 'here') setOtherTab(true);
        };
        ch.postMessage('hello');
        return () => ch.close();
    }, [attemptId]);

    const counts = useMemo(() => {
        const qs = s.attempt?.questions ?? [];
        const answered = qs.filter((q) => isAnswered(s.answers[q.id]?.answer)).length;
        const flagged = qs.filter((q) => s.answers[q.id]?.flagged).length;
        return { total: qs.length, answered, unanswered: qs.length - answered, flagged };
    }, [s.attempt, s.answers]);

    if (s.loadError) {
        const e = s.loadError;
        return (
            <div className="mx-auto max-w-lg px-4 py-16">
                <Alert kind="error" title="Không mở được bài thi">
                    <p>{errorMessage(e)}</p>
                    <div className="mt-3 flex gap-2">
                        <button className="btn-secondary btn-sm" onClick={() => location.reload()}>
                            Thử lại
                        </button>
                        <Link to="/" className="btn-ghost btn-sm">
                            Về ngân hàng đề
                        </Link>
                    </div>
                </Alert>
            </div>
        );
    }
    if (!s.attempt) return <PageLoading label="Đang mở bài thi…" />;
    const a = s.attempt;

    const doSubmit = async () => {
        setSubmitting(true);
        setSubmitErr('');
        try {
            await s.submit('manual');
            toResult();
        } catch (e) {
            setSubmitErr(e instanceof ApiError && e.isNetwork ? 'Chưa nộp được vì mất kết nối. Bài làm vẫn được giữ trên máy này — hãy kiểm tra mạng rồi bấm nộp lại.' : errorMessage(e));
            setSubmitting(false);
        }
    };

    const low = remaining <= 5 * 60_000;
    const mid = remaining <= 15 * 60_000;
    const timer = (
        <div
            className={cx(
                'flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-base font-semibold tabular-nums sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xl',
                low ? 'border-red-300 bg-red-50 text-red-700' : mid ? 'border-flag-100 bg-flag-50 text-flag-600' : 'border-slate-200 bg-slate-50 text-navy-900'
            )}
            role="timer"
            aria-label={`Thời gian còn lại ${fmtClock(remaining)}`}
        >
            <Clock className="hidden size-4 shrink-0 min-[400px]:block" aria-hidden />
            {fmtClock(remaining)}
        </div>
    );

    const submitButton = (
        <button className="btn-primary h-10 w-full px-5 font-semibold tracking-wide lg:w-auto" onClick={() => setConfirmOpen(true)} disabled={timeUp}>
            <Send className="size-4" /> NỘP BÀI
        </button>
    );

    const submitButtonCompact = (
        <button className="btn-primary h-9 px-3 text-sm font-semibold tracking-wide sm:h-10 sm:px-4" onClick={() => setConfirmOpen(true)} disabled={timeUp}>
            <Send className="hidden size-4 sm:block" /> NỘP<span className="hidden sm:inline"> BÀI</span>
        </button>
    );

    const banner = (
        <>
            {warning && (
                <div className="flex items-center gap-3 border-b border-flag-100 bg-flag-50 px-4 py-2 text-sm text-flag-600" role="alert">
                    <AlertTriangle className="size-4 shrink-0" />
                    <span className="flex-1 font-medium">{warning}</span>
                    <button className="rounded p-1 hover:bg-flag-100" onClick={() => setWarning(null)} aria-label="Đóng thông báo">
                        <X className="size-4" />
                    </button>
                </div>
            )}
            {(s.status === 'offline' || s.status === 'error') && (
                <div className="flex items-center gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800" role="status">
                    <CloudOff className="size-4 shrink-0" />
                    <span className="flex-1">
                        {s.status === 'offline' ? 'Mất kết nối tới máy chủ.' : 'Chưa lưu được lên máy chủ.'} Có <b>{s.pendingCount}</b> thay đổi đang chờ đồng bộ — chúng được giữ tạm trên trình duyệt này và sẽ tự gửi lại. Đừng đóng trang.
                    </span>
                    <button className="btn-secondary btn-sm" onClick={s.flushNow}>
                        Thử lại ngay
                    </button>
                </div>
            )}
            {s.status === 'auth' && (
                <div className="flex items-center gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800" role="alert">
                    <LogIn className="size-4 shrink-0" />
                    <span className="flex-1">Phiên đăng nhập đã hết hạn. Thay đổi chưa lưu vẫn được giữ trên máy này; đăng nhập lại để tiếp tục (đồng hồ vẫn chạy).</span>
                    <Link className="btn-secondary btn-sm" to={`/dang-nhap?next=${encodeURIComponent(`/thi/${attemptId}`)}`}>
                        Đăng nhập lại
                    </Link>
                </div>
            )}
            {otherTab && (
                <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                    <AlertTriangle className="size-4 shrink-0" />
                    <span className="flex-1">Bài thi này đang mở ở một thẻ khác của trình duyệt. Chỉ làm bài ở một thẻ để tránh ghi đè đáp án.</span>
                    <button className="rounded p-1 hover:bg-amber-100" onClick={() => setOtherTab(false)} aria-label="Đóng">
                        <X className="size-4" />
                    </button>
                </div>
            )}
            {leftNotice && (
                <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
                    <AlertTriangle className="size-4 shrink-0 text-slate-400" />
                    <span className="flex-1">Bạn vừa rời khỏi trang thi. Hệ thống đã ghi nhận lần rời trang này.</span>
                    <button className="rounded p-1 hover:bg-slate-100" onClick={() => setLeftNotice(false)} aria-label="Đóng">
                        <X className="size-4" />
                    </button>
                </div>
            )}
        </>
    );

    return (
        <>
            <ExamShell
                title={a.exam.title}
                subtitle={[a.exam.subject, a.exam.examCode && `Mã đề ${a.exam.examCode}`].filter(Boolean).join(' · ')}
                modeLabel="ĐANG LÀM BÀI"
                questions={a.questions}
                answers={s.answers}
                current={s.current}
                onNavigate={s.navigate}
                onAnswer={timeUp ? undefined : s.setAnswer}
                onToggleFlag={timeUp ? undefined : s.toggleFlag}
                timer={timer}
                status={<SyncIndicator status={s.status} pending={s.pendingCount} lastSavedAt={s.lastSavedAt} />}
                submitButton={submitButton}
                submitButtonCompact={submitButtonCompact}
                banner={banner}
            />

            <Modal
                open={confirmOpen}
                onClose={() => !submitting && setConfirmOpen(false)}
                title="Xác nhận nộp bài"
                dismissible={!submitting}
                footer={
                    <>
                        <button className="btn-secondary" onClick={() => setConfirmOpen(false)} disabled={submitting} data-autofocus>
                            TIẾP TỤC LÀM BÀI
                        </button>
                        <button className="btn-primary" onClick={doSubmit} disabled={submitting}>
                            {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} XÁC NHẬN NỘP BÀI
                        </button>
                    </>
                }
            >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                        ['Tổng số câu', counts.total, 'text-navy-900'],
                        ['Đã trả lời', counts.answered, 'text-brand-700'],
                        ['Chưa trả lời', counts.unanswered, counts.unanswered ? 'text-red-700' : 'text-navy-900'],
                        ['Đánh dấu xem lại', counts.flagged, counts.flagged ? 'text-flag-600' : 'text-navy-900']
                    ].map(([k, v, c]) => (
                        <div key={k as string} className="rounded-md border border-slate-200 px-3 py-2.5 text-center">
                            <div className={cx('text-2xl font-semibold tabular-nums', c as string)}>{v}</div>
                            <div className="text-xs text-slate-500">{k}</div>
                        </div>
                    ))}
                </div>
                <p className="mt-4 text-sm text-slate-600">
                    Thời gian còn lại: <b className="font-mono tabular-nums">{fmtClock(remaining)}</b>. Sau khi nộp, bạn không thể sửa bài làm.
                </p>
                {counts.unanswered > 0 && (
                    <p className="mt-2 text-sm text-red-700">
                        Còn {counts.unanswered} câu chưa trả lời. Các câu bỏ trống được 0 điểm.
                    </p>
                )}
                {s.pendingCount > 0 && (
                    <p className="mt-2 text-sm text-amber-800">Có {s.pendingCount} thay đổi chưa đồng bộ — chúng sẽ được gửi kèm khi nộp bài.</p>
                )}
                {submitErr && (
                    <Alert kind="error" className="mt-3">
                        {submitErr}
                    </Alert>
                )}
            </Modal>

            <Modal open={timeUp} onClose={() => {}} title="Hết thời gian làm bài" dismissible={false}>
                <div className="flex items-start gap-3">
                    <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-brand-600" />
                    <div className="text-sm text-slate-700">
                        <p>Đã hết giờ lúc {fmtDateTime(a.deadlineAt)}. Hệ thống đang nộp bài của bạn với các đáp án đã lưu…</p>
                        {submitErr && <p className="mt-2 text-red-700">{submitErr}</p>}
                        <p className="mt-2 text-xs text-slate-500">Nếu mất mạng, máy chủ vẫn tự nộp bài với những đáp án đã lưu trước thời điểm hết giờ.</p>
                        {submitErr && (
                            <Link className="btn-secondary btn-sm mt-3" to={`/ket-qua/${attemptId}`}>
                                Mở trang kết quả
                            </Link>
                        )}
                    </div>
                </div>
            </Modal>
        </>
    );
}

function SyncIndicator({ status, pending, lastSavedAt }: { status: SyncStatus; pending: number; lastSavedAt: number | null }) {
    if (status === 'saving')
        return (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500" role="status">
                <Loader2 className="size-3.5 animate-spin" /> Đang lưu…
            </span>
        );
    if (status === 'offline' || status === 'error' || status === 'auth')
        return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700" role="status">
                <CloudOff className="size-3.5" /> {pending} thay đổi chưa đồng bộ
            </span>
        );
    return (
        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700" role="status">
            <CheckCircle2 className="size-3.5" /> {lastSavedAt ? `Đã lưu ${new Date(lastSavedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Đã đồng bộ'}
        </span>
    );
}
