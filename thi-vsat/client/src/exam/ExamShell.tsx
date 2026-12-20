// Bố cục phòng thi dùng chung cho thi thật và xem trước:
// thanh đầu (logo, tên đề | trạng thái | đồng hồ + NỘP BÀI), vùng câu hỏi, bảng danh sách câu, thanh điều khiển.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Flag, LayoutGrid, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { QUESTION_TYPE_LABEL, type AnswerValue, type PublicQuestion } from '@shared/types.ts';
import { MathContent } from '../components/MathContent.tsx';
import { LogoMark } from '../components/Logo.tsx';
import { cx, fmtScore } from '../lib/format.ts';
import { AnswerInput, isAnswered, isComplete } from './answers.tsx';

export interface ShellAnswer {
    answer: AnswerValue | null;
    flagged: boolean;
}

export interface ExamShellProps {
    title: string;
    subtitle?: string;
    modeLabel: string;
    modeTone?: 'live' | 'preview';
    questions: PublicQuestion[];
    answers: Record<string, ShellAnswer>;
    current: number;
    onNavigate: (i: number) => void;
    onAnswer?: (qid: string, v: AnswerValue | null) => void;
    onToggleFlag?: (qid: string) => void;
    timer: ReactNode;
    status?: ReactNode;
    submitButton: ReactNode;
    /** nút nộp bài gọn cho thanh đầu trên màn hình nhỏ (< lg) */
    submitButtonCompact?: ReactNode;
    banner?: ReactNode;
}

export function ExamShell(p: ExamShellProps) {
    const [panelOpen, setPanelOpen] = useState(false);
    const q = p.questions[p.current];
    const st = q ? p.answers[q.id] : undefined;
    const total = p.questions.length;
    const answered = useMemo(() => p.questions.filter((x) => isAnswered(p.answers[x.id]?.answer)).length, [p.questions, p.answers]);

    // phím ← → để chuyển câu (khi không gõ trong ô nhập)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null;
            if (e.key === 'Escape' && panelOpen) {
                setPanelOpen(false);
                return;
            }
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.key === 'ArrowLeft' && p.current > 0) p.onNavigate(p.current - 1);
            if (e.key === 'ArrowRight' && p.current < total - 1) p.onNavigate(p.current + 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [p, total, panelOpen]);

    const go = (i: number) => {
        p.onNavigate(i);
        setPanelOpen(false);
        document.getElementById('question-scroll')?.scrollTo({ top: 0 });
    };

    const navigator = (
        <Navigator
            questions={p.questions}
            answers={p.answers}
            current={p.current}
            onPick={go}
            answered={answered}
            status={p.status}
            footer={<div className="lg:hidden">{p.submitButton}</div>}
        />
    );

    return (
        <div className="flex h-dvh flex-col bg-slate-100">
            {/* Thanh đầu */}
            <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 shadow-card sm:h-16 sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <LogoMark className="hidden sm:block" />
                    <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-navy-900 sm:text-base" title={p.title}>
                            {p.title}
                        </div>
                        {p.subtitle && <div className="truncate text-xs text-slate-500">{p.subtitle}</div>}
                    </div>
                </div>
                <div className="hidden shrink-0 md:block">
                    <span
                        className={cx(
                            'rounded-full border px-3 py-1 text-xs font-semibold tracking-wider',
                            p.modeTone === 'preview' ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-brand-200 bg-brand-50 text-brand-700'
                        )}
                    >
                        {p.modeLabel}
                    </span>
                </div>
                <div className="flex flex-1 items-center justify-end gap-2 sm:gap-4">
                    <div className="hidden xl:block">{p.status}</div>
                    {p.timer}
                    <div className="hidden lg:block">{p.submitButton}</div>
                    {p.submitButtonCompact && <div className="lg:hidden">{p.submitButtonCompact}</div>}
                </div>
            </header>
            {p.banner}

            <div className="flex min-h-0 flex-1">
                <main className="flex min-w-0 flex-1 flex-col">
                    <div id="question-scroll" className="flex-1 overflow-y-auto">
                        <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6">
                            {q ? (
                                <article className="card" aria-labelledby={`qh-${q.id}`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-6">
                                        <div className="flex flex-wrap items-baseline gap-x-2">
                                            <h2 id={`qh-${q.id}`} className="text-lg font-semibold text-navy-900">
                                                {q.label || `Câu ${q.number}`}
                                            </h2>
                                            {q.label && q.label !== `Câu ${q.number}` && (
                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500" title="Số thứ tự trong bảng câu hỏi">
                                                    ô số {q.number}
                                                </span>
                                            )}
                                            <span className="text-sm text-slate-500">({fmtScore(q.score)} điểm)</span>
                                            {st?.flagged && (
                                                <span className="badge border-flag-100 bg-flag-50 text-flag-600">
                                                    <Flag className="size-3" /> Đánh dấu xem lại
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-slate-500">
                                            {q.section && <span className="hidden max-w-[16rem] truncate sm:inline" title={q.section}>{q.section}</span>}
                                            <span className="badge border-slate-200 bg-slate-50 text-slate-600">{QUESTION_TYPE_LABEL[q.type]}</span>
                                        </div>
                                    </div>
                                    <div className="px-4 py-4 text-[15px] text-slate-800 sm:px-6 sm:py-5 sm:text-base">
                                        <MathContent src={q.content} />
                                    </div>
                                    <div className="border-t border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
                                        <AnswerInput key={q.id} q={q} value={st?.answer ?? null} onChange={p.onAnswer ? (v) => p.onAnswer!(q.id, v) : undefined} />
                                        {isAnswered(st?.answer) && !isComplete(q, st?.answer) && (
                                            <p className="mt-3 text-xs text-amber-700">Bạn chưa trả lời hết các ý của câu này.</p>
                                        )}
                                    </div>
                                </article>
                            ) : (
                                <div className="card p-10 text-center text-slate-500">Đề không có câu hỏi.</div>
                            )}
                        </div>
                    </div>

                    {/* Thanh điều khiển */}
                    <nav className="shrink-0 border-t border-slate-200 bg-white px-3 py-2.5 sm:px-6" aria-label="Điều hướng câu hỏi">
                        <div className="mx-auto flex max-w-4xl items-center gap-2">
                            <button className="btn-secondary h-10 px-3 sm:px-4" onClick={() => go(p.current - 1)} disabled={p.current <= 0}>
                                <ChevronLeft className="size-4" />
                                <span className="hidden sm:inline">CÂU TRƯỚC</span>
                            </button>
                            <button
                                className={cx('btn h-10 flex-1 px-3 sm:flex-none sm:px-4', st?.flagged ? 'border-flag-500 bg-flag-500 text-white hover:bg-flag-600' : 'border-flag-500 bg-white text-flag-600 hover:bg-flag-50')}
                                onClick={() => q && p.onToggleFlag?.(q.id)}
                                disabled={!q || !p.onToggleFlag}
                                aria-pressed={!!st?.flagged}
                            >
                                <Flag className="size-4" />
                                <span className="truncate">{st?.flagged ? 'BỎ ĐÁNH DẤU' : 'ĐÁNH DẤU XEM LẠI'}</span>
                            </button>
                            <button className="btn-secondary h-10 px-3 lg:hidden" onClick={() => setPanelOpen(true)} aria-label="Danh sách câu hỏi">
                                <LayoutGrid className="size-4" />
                                <span className="tabular-nums">
                                    {p.current + 1}/{total}
                                </span>
                            </button>
                            <div className="hidden flex-1 text-center text-sm text-slate-500 tabular-nums sm:block lg:block">
                                Câu {p.current + 1} / {total}
                            </div>
                            <button className="btn-navy h-10 px-3 sm:px-4" onClick={() => go(p.current + 1)} disabled={p.current >= total - 1}>
                                <span className="hidden sm:inline">CÂU TIẾP THEO</span>
                                <ChevronRight className="size-4" />
                            </button>
                        </div>
                    </nav>
                </main>

                {/* Bảng câu hỏi: cột phải trên máy tính */}
                <aside className="hidden w-72 shrink-0 border-l border-slate-200 bg-white lg:flex xl:w-80">{navigator}</aside>
            </div>

            {/* Máy tính bảng: ngăn kéo bên phải; điện thoại: bảng trượt từ dưới lên */}
            <AnimatePresence>
                {panelOpen && (
                    <div className="fixed inset-0 z-40 lg:hidden">
                        <motion.div className="absolute inset-0 bg-navy-950/40" onClick={() => setPanelOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
                        <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Danh sách câu hỏi"
                            className="absolute inset-x-0 bottom-0 flex max-h-[78dvh] flex-col rounded-t-xl bg-white shadow-pop md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-80 md:rounded-none"
                            initial={{ y: 40, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 40, opacity: 0 }}
                            transition={{ duration: 0.16 }}
                        >
                            <button className="absolute top-2.5 right-2.5 z-10 rounded p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => setPanelOpen(false)} aria-label="Đóng">
                                <X className="size-5" />
                            </button>
                            {navigator}
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

function Navigator({
    questions,
    answers,
    current,
    onPick,
    answered,
    status,
    footer
}: {
    questions: PublicQuestion[];
    answers: Record<string, ShellAnswer>;
    current: number;
    onPick: (i: number) => void;
    answered: number;
    status?: ReactNode;
    footer?: ReactNode;
}) {
    const groups = useMemo(() => {
        const out: { title: string; items: { q: PublicQuestion; i: number }[] }[] = [];
        questions.forEach((q, i) => {
            const last = out[out.length - 1];
            if (last && last.title === q.section) last.items.push({ q, i });
            else out.push({ title: q.section, items: [{ q, i }] });
        });
        return out;
    }, [questions]);
    const flagged = questions.filter((q) => answers[q.id]?.flagged).length;
    return (
        <div className="flex min-h-0 w-full flex-col">
            <div className="border-b border-slate-200 px-4 py-3">
                <div className="text-sm font-semibold text-navy-900">Danh sách câu hỏi</div>
                <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                    <span>
                        Đã làm <b className="text-navy-900 tabular-nums">{answered}</b>/{questions.length}
                    </span>
                    {flagged > 0 && (
                        <span>
                            Đánh dấu <b className="text-flag-600 tabular-nums">{flagged}</b>
                        </span>
                    )}
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
                {groups.map((g, gi) => (
                    <div key={gi} className="mb-4 last:mb-0">
                        {groups.length > 1 && g.title && <div className="mb-2 text-xs font-semibold text-slate-500">{g.title}</div>}
                        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-5">
                            {g.items.map(({ q, i }) => {
                                const s = answers[q.id];
                                const isCur = i === current;
                                const done = isAnswered(s?.answer);
                                const flag = !!s?.flagged;
                                return (
                                    <button
                                        key={q.id}
                                        onClick={() => onPick(i)}
                                        aria-current={isCur ? 'step' : undefined}
                                        aria-label={`Câu ${q.number}${q.label && q.label !== `Câu ${q.number}` ? ` (${q.label}${q.section ? `, ${q.section}` : ''})` : ''}${done ? ', đã trả lời' : ', chưa trả lời'}${flag ? ', đã đánh dấu' : ''}`}
                                        className={cx(
                                            'relative h-9 rounded-md border text-sm font-semibold tabular-nums transition-colors',
                                            isCur
                                                ? 'border-navy-900 bg-navy-900 text-white'
                                                : flag
                                                  ? 'border-flag-500 bg-flag-500 text-white'
                                                  : done
                                                    ? 'border-brand-600 bg-brand-600 text-white'
                                                    : 'border-slate-300 bg-slate-100 text-slate-600 hover:border-slate-400'
                                        )}
                                    >
                                        {q.number}
                                        {isCur && flag && <span className="absolute -top-1 -right-1 size-2.5 rounded-full border border-white bg-flag-500" />}
                                        {!isCur && flag && done && <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-white" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
            <div className="border-t border-slate-200 px-4 py-3">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-600">
                    <Legend className="border-slate-300 bg-slate-100" label="Chưa trả lời" />
                    <Legend className="border-brand-600 bg-brand-600" label="Đã trả lời" />
                    <Legend className="border-flag-500 bg-flag-500" label="Đánh dấu xem lại" />
                    <Legend className="border-navy-900 bg-navy-900" label="Câu đang xem" />
                </div>
                {status && <div className="mt-3 xl:hidden">{status}</div>}
                {footer && <div className="mt-3">{footer}</div>}
            </div>
        </div>
    );
}

function Legend({ className, label }: { className: string; label: string }) {
    return (
        <span className="inline-flex items-center gap-2">
            <span className={cx('size-3.5 rounded border', className)} />
            {label}
        </span>
    );
}
