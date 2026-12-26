// Trình soạn đề: danh sách câu (trạng thái kiểm tra / xác nhận), sửa câu, cài đặt đề, trang gốc, phiên bản, xuất bản.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AlertTriangle, ArrowLeft, CheckCircle2, Copy, Download, Eye, Plus, Rocket, ShieldCheck, XCircle } from 'lucide-react';
import { contentToPlain } from '@shared/content.ts';
import { DEFAULT_EXAM_SETTINGS, QUESTION_TYPE_LABEL, type AdminExam, type ExamSettings, type QuestionType } from '@shared/types.ts';
import { ApiError, errorMessage, get, patch, post } from '../../lib/api.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { cx, fmtDateTime, fmtMinutes, fmtScore } from '../../lib/format.ts';
import { Alert, ErrorBox, Modal, PageLoading, Toggle } from '../../components/ui.tsx';
import { useToast } from '../../components/toast.tsx';
import { mediaUrl } from '../../lib/api.ts';
import { StatusBadge, downloadUrl } from './common.tsx';
import { QuestionEditor, defaultOptions } from './QuestionEditor.tsx';

type Tab = 'questions' | 'settings' | 'pages' | 'versions';
type Filter = 'all' | 'attention' | 'unverified';

export default function EditorPage() {
    const { examId = '' } = useParams();
    const nav = useNavigate();
    const toast = useToast();
    const { data: exam, setData, error, loading, reload } = useAsync((s) => get<AdminExam>(`/api/admin/exams/${examId}`, s), [examId]);
    const [tab, setTab] = useState<Tab>('questions');
    const [selId, setSelId] = useState<string | null>(null);
    const [filter, setFilter] = useState<Filter>('all');
    const [dirty, setDirty] = useState(false);
    const [publishOpen, setPublishOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [scoreOpen, setScoreOpen] = useState(false);

    const refresh = useCallback(async () => {
        const e = await get<AdminExam>(`/api/admin/exams/${examId}`);
        setData(e);
    }, [examId, setData]);

    useEffect(() => {
        if (exam && (!selId || !exam.questions.some((q) => q.id === selId))) setSelId(exam.questions[0]?.id ?? null);
    }, [exam, selId]);

    const list = useMemo(
        () =>
            (exam?.questions ?? []).filter((q) =>
                filter === 'all' ? true : filter === 'unverified' ? !q.answerKey.verifiedAt : q.issues.length > 0 || !q.answerKey.verifiedAt
            ),
        [exam, filter]
    );

    if (loading && !exam) return <PageLoading />;
    if (error && !exam) return <ErrorBox message={error} onRetry={() => reload()} />;
    const e = exam!;
    const sel = e.questions.find((q) => q.id === selId) ?? null;
    const selIndex = sel ? e.questions.indexOf(sel) : -1;
    const verifiedCount = e.questions.filter((q) => q.answerKey.verifiedAt).length;
    const errorCount = e.questions.filter((q) => q.issues.some((i) => i.severity === 'error')).length;

    const choose = (id: string) => {
        if (id === selId) return;
        if (dirty && !confirm('Câu hiện tại có thay đổi chưa lưu. Bỏ các thay đổi đó?')) return;
        setDirty(false);
        setSelId(id);
        window.scrollTo({ top: 0 });
    };
    const act = async (fn: () => Promise<unknown>, msg: string) => {
        try {
            await fn();
            toast(msg);
            await refresh();
        } catch (err) {
            toast(errorMessage(err), 'error');
        }
    };
    const move = (dir: -1 | 1) => {
        if (!sel) return;
        const order = e.questions.map((q) => q.id);
        const i = order.indexOf(sel.id);
        const j = i + dir;
        if (j < 0 || j >= order.length) return;
        [order[i], order[j]] = [order[j], order[i]];
        void act(() => post(`/api/admin/exams/${e.id}/reorder`, { order }), 'Đã đổi thứ tự.');
    };
    const addQuestion = async (type: QuestionType) => {
        setAddOpen(false);
        const last = e.questions[e.questions.length - 1];
        try {
            const r = await post<{ id: string }>(`/api/admin/exams/${e.id}/questions`, {
                type,
                number: last && last.section === (last?.section ?? '') ? last.number + 1 : 1,
                section: last?.section ?? '',
                content: '',
                options: defaultOptions(type),
                score: last?.type === type ? last.score : null
            });
            await refresh();
            setDirty(false);
            setSelId(r.id);
            setTab('questions');
        } catch (err) {
            toast(errorMessage(err), 'error');
        }
    };

    return (
        <div className="mx-auto max-w-7xl">
            <div className="mb-2 text-sm">
                <Link to="/quan-tri/de-thi" className="inline-flex items-center gap-1 text-slate-500 hover:text-navy-900">
                    <ArrowLeft className="size-4" /> Ngân hàng đề
                </Link>
            </div>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-xl font-semibold text-navy-900 sm:text-2xl">{e.title}</h1>
                        <StatusBadge status={e.status} />
                        {e.currentVersionNo && <span className="badge border-slate-200 bg-white text-slate-600">Phiên bản {e.currentVersionNo}</span>}
                    </div>
                    <div className="mt-1 text-sm text-slate-500">
                        {e.totalQuestions} câu · {fmtScore(e.totalScore)} điểm · {fmtMinutes(e.durationSeconds)} · đã xác nhận {verifiedCount}/{e.questions.length}
                        {e.hasUnpublishedChanges && e.currentVersionNo && <span className="ml-1 text-amber-700">· có thay đổi chưa xuất bản</span>}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link to={`/quan-tri/de-thi/${e.id}/xem-truoc`} className="btn-secondary">
                        <Eye className="size-4" /> Xem trước
                    </Link>
                    <button
                        className="btn-secondary"
                        onClick={() =>
                            act(async () => {
                                const r = await post<{ id: string }>(`/api/admin/exams/${e.id}/duplicate`);
                                nav(`/quan-tri/de-thi/${r.id}`);
                            }, 'Đã nhân bản đề.')
                        }
                    >
                        <Copy className="size-4" /> Nhân bản
                    </button>
                    {e.attemptCount > 0 && (
                        <button className="btn-secondary" onClick={() => downloadUrl(`/api/admin/exams/${e.id}/results.csv`)}>
                            <Download className="size-4" /> Bảng điểm CSV
                        </button>
                    )}
                    <button className="btn-primary" onClick={() => setPublishOpen(true)} disabled={e.status === 'archived'}>
                        <Rocket className="size-4" /> {e.currentVersionNo ? 'Xuất bản lại' : 'Xuất bản'}
                    </button>
                </div>
            </div>

            <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200">
                {(
                    [
                        ['questions', `Câu hỏi (${e.questions.length})`],
                        ['settings', 'Thông tin & cài đặt'],
                        ['pages', `Trang gốc (${e.sourcePages.length})`],
                        ['versions', `Phiên bản (${e.versions.length})`]
                    ] as [Tab, string][]
                ).map(([k, label]) => (
                    <button
                        key={k}
                        onClick={() => setTab(k)}
                        className={cx('-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap', tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-navy-900')}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {tab === 'questions' && (
                <div className="grid gap-5 lg:grid-cols-[19rem_1fr]">
                    <aside className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
                        <div className="card flex h-full max-h-[60vh] flex-col overflow-hidden lg:max-h-none">
                            <div className="space-y-2 border-b border-slate-200 p-3">
                                <div className="flex gap-1">
                                    {(
                                        [
                                            ['all', 'Tất cả'],
                                            ['attention', 'Cần xem'],
                                            ['unverified', 'Chưa xác nhận']
                                        ] as [Filter, string][]
                                    ).map(([k, l]) => (
                                        <button key={k} onClick={() => setFilter(k)} className={cx('flex-1 rounded px-2 py-1 text-xs font-medium', filter === k ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
                                            {l}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex gap-1">
                                    <button className="btn-secondary btn-sm flex-1" onClick={() => setAddOpen(true)} disabled={e.status === 'archived'}>
                                        <Plus className="size-3.5" /> Thêm câu
                                    </button>
                                    <button className="btn-secondary btn-sm flex-1" onClick={() => setScoreOpen(true)} disabled={e.status === 'archived' || !e.questions.length}>
                                        Đặt điểm
                                    </button>
                                </div>
                                <button
                                    className="btn-secondary btn-sm w-full"
                                    disabled={e.status === 'archived' || verifiedCount === e.questions.length}
                                    onClick={() =>
                                        act(async () => {
                                            const r = await post<{ verified: number; skipped: number }>(`/api/admin/exams/${e.id}/verify-all`, { includeWarnings: false });
                                            if (r.skipped) toast(`${r.skipped} câu còn lỗi hoặc cảnh báo — cần kiểm tra và xác nhận từng câu.`, 'warning');
                                        }, 'Đã xác nhận các câu không có lỗi/cảnh báo.')
                                    }
                                    title="Chỉ xác nhận những câu đã có đáp án và không có lỗi hay cảnh báo nào"
                                >
                                    <ShieldCheck className="size-3.5" /> Xác nhận các câu không có cảnh báo
                                </button>
                            </div>
                            <ul className="flex-1 overflow-y-auto">
                                {list.map((q) => {
                                    const hasErr = q.issues.some((i) => i.severity === 'error');
                                    const hasWarn = q.issues.some((i) => i.severity === 'warning');
                                    const ok = !!q.answerKey.verifiedAt;
                                    return (
                                        <li key={q.id}>
                                            <button onClick={() => choose(q.id)} className={cx('flex w-full items-start gap-2.5 border-b border-slate-100 px-3 py-2.5 text-left', q.id === selId ? 'bg-brand-50' : 'hover:bg-slate-50')}>
                                                <span className="mt-0.5">
                                                    {hasErr ? <XCircle className="size-4 text-red-600" /> : ok ? <CheckCircle2 className="size-4 text-emerald-600" /> : <AlertTriangle className={cx('size-4', hasWarn ? 'text-amber-600' : 'text-slate-400')} />}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex items-baseline justify-between gap-2">
                                                        <span className="text-sm font-semibold text-navy-900">{q.label || `Câu ${q.number}`}</span>
                                                        <span className="text-xs text-slate-500 tabular-nums">{q.score === null ? <span className="text-red-600">? đ</span> : `${fmtScore(q.score)} đ`}</span>
                                                    </span>
                                                    <span className="block truncate text-xs text-slate-500">{contentToPlain(q.content, 70) || '(chưa có nội dung)'}</span>
                                                    <span className="text-[11px] text-slate-400">{QUESTION_TYPE_LABEL[q.type]}</span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                                {!list.length && <li className="p-6 text-center text-sm text-slate-500">{e.questions.length ? 'Không có câu nào trong mục này.' : 'Đề chưa có câu hỏi.'}</li>}
                            </ul>
                            <div className="border-t border-slate-200 px-3 py-2 text-[11px] text-slate-500">
                                <CheckCircle2 className="inline size-3 text-emerald-600" /> đã xác nhận · <AlertTriangle className="inline size-3 text-amber-600" /> cần kiểm tra · <XCircle className="inline size-3 text-red-600" /> lỗi chặn xuất bản
                                {errorCount > 0 && <div className="mt-0.5 text-red-700">{errorCount} câu còn lỗi</div>}
                            </div>
                        </div>
                    </aside>
                    <div className="min-w-0">
                        {sel ? (
                            <QuestionEditor
                                key={sel.id}
                                exam={e}
                                q={sel}
                                index={selIndex}
                                onChanged={refresh}
                                onDirty={setDirty}
                                onMove={move}
                                onDeleted={() => {
                                    setDirty(false);
                                    setSelId(null);
                                }}
                            />
                        ) : (
                            <div className="card p-10 text-center text-sm text-slate-500">Chọn hoặc thêm một câu hỏi.</div>
                        )}
                    </div>
                </div>
            )}

            {tab === 'settings' && <SettingsForm exam={e} onSaved={refresh} />}
            {tab === 'pages' && <SourcePages exam={e} />}
            {tab === 'versions' && <Versions exam={e} />}

            <PublishModal open={publishOpen} onClose={() => setPublishOpen(false)} exam={e} onDone={refresh} />

            <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Thêm câu hỏi" size="sm">
                <div className="grid gap-2">
                    {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((t) => (
                        <button key={t} className="btn-secondary justify-start" onClick={() => addQuestion(t)}>
                            <Plus className="size-4" /> {QUESTION_TYPE_LABEL[t]}
                        </button>
                    ))}
                </div>
            </Modal>
            <BulkScoreModal open={scoreOpen} onClose={() => setScoreOpen(false)} exam={e} onDone={refresh} />
        </div>
    );
}

function BulkScoreModal({ open, onClose, exam, onDone }: { open: boolean; onClose: () => void; exam: AdminExam; onDone: () => Promise<void> }) {
    const toast = useToast();
    const groups = useMemo(() => {
        const m = new Map<string, string[]>();
        for (const q of exam.questions) {
            const k = `${q.section || 'Không có phần'}|${q.type}`;
            m.set(k, [...(m.get(k) ?? []), q.id]);
        }
        return [...m.entries()].map(([k, ids]) => ({ key: k, section: k.split('|')[0], type: k.split('|')[1] as QuestionType, ids }));
    }, [exam]);
    const [pick, setPick] = useState('');
    const [score, setScore] = useState('');
    const submit = async () => {
        const g = groups.find((x) => x.key === pick);
        const ids = g ? g.ids : exam.questions.map((q) => q.id);
        const n = Number(score.replace(',', '.'));
        if (!Number.isFinite(n) || n < 0) return toast('Điểm không hợp lệ.', 'error');
        try {
            await post(`/api/admin/exams/${exam.id}/bulk-score`, { questionIds: ids, score: n });
            toast(`Đã đặt ${score} điểm cho ${ids.length} câu. Các câu này cần xác nhận lại.`);
            onClose();
            await onDone();
        } catch (e) {
            toast(errorMessage(e), 'error');
        }
    };
    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Đặt điểm hàng loạt"
            footer={
                <>
                    <button className="btn-secondary" onClick={onClose}>
                        Huỷ
                    </button>
                    <button className="btn-primary" onClick={submit} disabled={!score.trim()}>
                        Áp dụng
                    </button>
                </>
            }
        >
            <p className="mb-3 text-sm text-slate-600">Điểm mỗi câu phải theo đúng quy định của đề. Hệ thống không tự chia đều điểm.</p>
            <label className="label">Áp dụng cho</label>
            <select className="input mb-3" value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Tất cả {exam.questions.length} câu</option>
                {groups.map((g) => (
                    <option key={g.key} value={g.key}>
                        {g.section} — {QUESTION_TYPE_LABEL[g.type]} ({g.ids.length} câu)
                    </option>
                ))}
            </select>
            <label className="label">Điểm mỗi câu</label>
            <input className="input w-40" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} placeholder="0,25" />
        </Modal>
    );
}

function PublishModal({ open, onClose, exam, onDone }: { open: boolean; onClose: () => void; exam: AdminExam; onDone: () => Promise<void> }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    const [problems, setProblems] = useState<string[] | null>(null);
    useEffect(() => {
        if (open) setProblems(null);
    }, [open]);
    const list = problems ?? exam.publishCheck.problems;
    const ok = problems ? problems.length === 0 : exam.publishCheck.ok;
    const publish = async () => {
        setBusy(true);
        try {
            const r = await post<{ versionNo: number }>(`/api/admin/exams/${exam.id}/publish`);
            toast(`Đã xuất bản phiên bản ${r.versionNo}.`);
            onClose();
            await onDone();
        } catch (e) {
            if (e instanceof ApiError && Array.isArray((e.details as { problems?: string[] })?.problems)) setProblems((e.details as { problems: string[] }).problems);
            else toast(errorMessage(e), 'error');
        } finally {
            setBusy(false);
        }
    };
    return (
        <Modal
            open={open}
            onClose={onClose}
            title={exam.currentVersionNo ? `Xuất bản phiên bản ${exam.currentVersionNo + 1}` : 'Xuất bản đề'}
            footer={
                <>
                    <button className="btn-secondary" onClick={onClose}>
                        Đóng
                    </button>
                    <button className="btn-primary" onClick={publish} disabled={!ok || busy}>
                        <Rocket className="size-4" /> Xuất bản
                    </button>
                </>
            }
        >
            {ok ? (
                <div className="space-y-3 text-sm text-slate-700">
                    <Alert kind="success" title="Đề đã sẵn sàng">
                        Mọi câu đã có nội dung, điểm và đáp án đã được xác nhận.
                    </Alert>
                    <ul className="list-disc space-y-1 pl-5">
                        <li>
                            {exam.questions.length} câu · {fmtScore(exam.questions.reduce((t, q) => t + (q.score ?? 0), 0))} điểm · {fmtMinutes(exam.durationSeconds)}.
                        </li>
                        <li>Thí sinh thấy đề trong ngân hàng đề ngay sau khi xuất bản.</li>
                        {exam.currentVersionNo && <li>Lượt thi đang làm dở vẫn dùng phiên bản cũ; kết quả đã chấm không thay đổi.</li>}
                    </ul>
                </div>
            ) : (
                <div className="space-y-3">
                    <Alert kind="warning" title="Chưa thể xuất bản">
                        Sửa các mục sau rồi thử lại. Đề vẫn được lưu dạng nháp.
                    </Alert>
                    <ul className="max-h-72 space-y-1.5 overflow-y-auto text-sm">
                        {list.map((p, i) => (
                            <li key={i} className="flex gap-2 text-slate-700">
                                <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" /> {p}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Modal>
    );
}

function SettingsForm({ exam, onSaved }: { exam: AdminExam; onSaved: () => Promise<void> }) {
    const toast = useToast();
    const init = () => ({
        title: exam.title,
        subject: exam.subject,
        examCode: exam.examCode,
        description: exam.description,
        minutes: exam.durationSeconds ? String(Math.round(exam.durationSeconds / 60)) : '',
        settings: { ...DEFAULT_EXAM_SETTINGS, ...exam.settings } as ExamSettings
    });
    const [f, setF] = useState(init);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    useEffect(() => setF(init()), [exam]); // eslint-disable-line react-hooks/exhaustive-deps
    const s = f.settings;
    const set = (patchS: Partial<ExamSettings>) => setF({ ...f, settings: { ...s, ...patchS } });
    const save = async () => {
        setErr('');
        const minutes = Number(f.minutes);
        if (!Number.isFinite(minutes) || minutes < 1) return setErr('Nhập thời gian làm bài (phút).');
        setBusy(true);
        try {
            await patch(`/api/admin/exams/${exam.id}`, { title: f.title, subject: f.subject, examCode: f.examCode, description: f.description, durationSeconds: Math.round(minutes * 60), settings: s });
            toast(exam.currentVersionNo ? 'Đã lưu. Xuất bản lại để thí sinh thấy thay đổi.' : 'Đã lưu cài đặt.');
            await onSaved();
        } catch (e) {
            setErr(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="grid max-w-4xl gap-5">
            {err && <Alert kind="error">{err}</Alert>}
            <section className="card grid gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <label className="label">Tên đề</label>
                    <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
                </div>
                <div>
                    <label className="label">Môn</label>
                    <input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
                </div>
                <div>
                    <label className="label">Mã đề</label>
                    <input className="input" value={f.examCode} onChange={(e) => setF({ ...f, examCode: e.target.value })} />
                </div>
                <div>
                    <label className="label">Thời gian làm bài (phút)</label>
                    <input className={cx('input', !f.minutes && 'border-red-300')} type="number" min={1} max={1440} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                    <label className="label">Mô tả ngắn</label>
                    <textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                    <label className="label">Hướng dẫn làm bài (hiện ở trang hướng dẫn)</label>
                    <textarea className="input" rows={5} value={s.instructions} onChange={(e) => set({ instructions: e.target.value })} placeholder="Cấu trúc đề, cách tính điểm, quy định riêng…" />
                </div>
            </section>
            <section className="card grid gap-4 p-5">
                <h3 className="font-semibold text-navy-900">Sau khi nộp bài</h3>
                <Toggle checked={s.allowReviewAnswers} onChange={(v) => set({ allowReviewAnswers: v })} label="Cho xem lại bài làm" hint="Thí sinh xem lại câu hỏi, lựa chọn của mình và kết quả từng câu." />
                <div className="grid gap-3 pl-12">
                    <Toggle checked={s.allowViewCorrect} onChange={(v) => set({ allowViewCorrect: v })} disabled={!s.allowReviewAnswers} label="Hiện đáp án đúng" />
                    <Toggle checked={s.allowViewExplanation} onChange={(v) => set({ allowViewExplanation: v })} disabled={!s.allowReviewAnswers} label="Hiện lời giải" />
                </div>
                <Toggle checked={s.allowRetake} onChange={(v) => set({ allowRetake: v })} label="Cho làm lại" />
                {s.allowRetake && (
                    <div className="pl-12">
                        <label className="label">Số lần làm tối đa (0 = không giới hạn)</label>
                        <input className="input w-32" type="number" min={0} max={100} value={s.maxAttempts} onChange={(e) => set({ maxAttempts: Math.max(0, Number(e.target.value) || 0) })} />
                    </div>
                )}
            </section>
            <section className="card grid gap-3 p-5 sm:grid-cols-2">
                <h3 className="font-semibold text-navy-900 sm:col-span-2">Làm tròn tổng điểm</h3>
                <div>
                    <label className="label">Số chữ số thập phân</label>
                    <input className="input w-32" type="number" min={0} max={4} value={s.rounding.decimals} onChange={(e) => set({ rounding: { ...s.rounding, decimals: Math.min(4, Math.max(0, Number(e.target.value) || 0)) } })} />
                </div>
                <div>
                    <label className="label">Cách làm tròn</label>
                    <select className="input" value={s.rounding.mode} onChange={(e) => set({ rounding: { ...s.rounding, mode: e.target.value as ExamSettings['rounding']['mode'] } })}>
                        <option value="half_up">Làm tròn (≥ 5 lên)</option>
                        <option value="floor">Làm tròn xuống</option>
                        <option value="ceil">Làm tròn lên</option>
                        <option value="none">Không làm tròn</option>
                    </select>
                </div>
            </section>
            <div className="flex justify-end">
                <button className="btn-primary px-5" onClick={save} disabled={busy || exam.status === 'archived'}>
                    Lưu cài đặt
                </button>
            </div>
        </div>
    );
}

function SourcePages({ exam }: { exam: AdminExam }) {
    if (!exam.sourcePages.length) return <div className="card p-8 text-center text-sm text-slate-500">Đề này không có trang gốc (nhập từ TXT/JSON hoặc soạn tay).</div>;
    return (
        <div>
            <p className="mb-4 text-sm text-slate-600">Ảnh các trang của file đề gốc để đối chiếu khi sửa. Trong trình sửa câu hỏi, dùng “Cắt từ trang gốc” để lấy hình vẽ, bảng biến thiên… từ các trang này.</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {exam.sourcePages.map((p) => (
                    <a key={p.mediaId} href={mediaUrl(p.mediaId)} target="_blank" rel="noreferrer" className="card overflow-hidden hover:border-brand-300">
                        <img src={mediaUrl(p.mediaId)} alt={`Trang ${p.page}`} loading="lazy" className="aspect-[3/4] w-full bg-slate-100 object-contain object-top" />
                        <div className="border-t border-slate-200 px-3 py-2 text-xs text-slate-600">
                            {p.uploadName} · trang {p.page}
                        </div>
                    </a>
                ))}
            </div>
        </div>
    );
}

function Versions({ exam }: { exam: AdminExam }) {
    if (!exam.versions.length) return <div className="card p-8 text-center text-sm text-slate-500">Đề chưa được xuất bản lần nào.</div>;
    return (
        <div className="card max-w-4xl overflow-x-auto">
            <table className="table-basic">
                <thead>
                    <tr>
                        <th>Phiên bản</th>
                        <th>Xuất bản lúc</th>
                        <th className="hidden sm:table-cell">Người xuất bản</th>
                        <th className="text-right">Số câu</th>
                        <th className="text-right">Lượt thi</th>
                    </tr>
                </thead>
                <tbody>
                    {exam.versions.map((v) => (
                        <tr key={v.id}>
                            <td className="font-medium">
                                {v.versionNo}
                                {v.versionNo === exam.currentVersionNo && <span className="badge ml-2 border-emerald-200 bg-emerald-50 text-emerald-700">Hiện hành</span>}
                            </td>
                            <td>{fmtDateTime(v.createdAt)}</td>
                            <td className="hidden sm:table-cell">{v.createdByName ?? '—'}</td>
                            <td className="text-right tabular-nums">
                                {v.questionCount} · {fmtScore(v.totalScore)}đ
                            </td>
                            <td className="text-right tabular-nums">
                                <Link to={`/quan-tri/ket-qua?examId=${exam.id}`} className="text-brand-700 hover:underline">
                                    {v.attemptCount}
                                </Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">Mỗi lần xuất bản tạo một bản chụp riêng (câu hỏi + đáp án). Bài làm luôn được chấm theo phiên bản thí sinh đã làm.</p>
        </div>
    );
}
